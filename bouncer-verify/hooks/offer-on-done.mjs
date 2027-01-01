#!/usr/bin/env node
// Check on done: a Claude Code Stop hook. When a session that changed code
// hands the turn back, it runs Bouncer's ID check on the change and shows
// the person the finished list. They learn nothing new: they prompt as
// always, and answer the list, or not, in their own words.
//
// Who shows it depends on where the session runs. In a terminal the hook does
// (`systemMessage`), since Claude Code prints there, in full, whatever a Stop
// hook hands the agent; the agent gets what is behind the list with the
// person's next message, from this same file as a UserPromptSubmit hook,
// which prints nothing. Elsewhere (the IDEs, the desktop app) `systemMessage`
// comes out with "Stop says:" before every line and what the agent is handed
// stays out of sight, so there the agent shows the list.
//
// - What was asked: the person's own messages and answers, from the
//   session's transcript. Never the agent's words.
// - What they were told: what the agent wrote since their last message. A
//   pick it already names is counted but not listed.
// - What changed: the checkout the agent edited, as `bouncer id` reads it.
// - The check: `npx @lunox-work/bouncer@<this version> id --json` (from a copy
//   made by `bouncer on`, the newest version, which then updates the copy;
//   bin/hook-copy.mjs), one model
//   session on the person's own account, about $0.06 and 20 seconds. A check
//   that fails says nothing (`bouncer offer status` does).
//
// The mode is BOUNCER_OFFER, else BOUNCER_HOME/offer/mode, else "auto":
// "auto" as above, "ask" (the agent asks one question first and the hook
// runs nothing) or "off".
//
// When it fires, at most once per turn (`stop_hook_active`):
// - The first time in a session: code changed, by SMALL_LINES lines or more in
//   all, and the last message claims the work is done, or hands the turn back
//   without asking a question.
// - Again: only after a large change since the last time (LARGE_FILES new
//   code files or LARGE_LINES changed lines), on the same terms.
// - Never: once Bouncer ran after the last edit, in a headless run (`claude
//   -p`, the Agent SDK) nobody attends, or when turned off.
//
// The plugin bouncer-verify runs it from hooks/hooks.json. Without the
// plugin, `bouncer on` copies it under BOUNCER_HOME and adds it to Claude
// Code's user settings (the skill does that on its first use). `bouncer off`
// stops both. Self-contained on purpose: the plugin carries hooks/ and
// skills/, not the CLI. The claim patterns are bin/door-rules.mjs's
// (test/offer.mjs holds the two to the same answers).

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

export const LARGE_FILES = Number(process.env.BOUNCER_OFFER_LARGE_FILES) || 4;
/** Fewer changed lines than this in the session so far: too small to have decided much. They add up. */
export const SMALL_LINES = Number(process.env.BOUNCER_OFFER_SMALL_LINES) || 10;
export const LARGE_LINES = Number(process.env.BOUNCER_OFFER_LARGE_LINES) || 200;
/** What Bouncer can check: TypeScript, JavaScript, Python, Go, Rust. */
const CODE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|py|go|rs)$/i;
const EDITS = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);
/** Headless entry points: `claude -p` and the Agent SDK. The desktop app, the CLI and the IDEs are attended. */
const HEADLESS = /^(sdk-|mcp$)/;
const KEEP_DAYS = 30;
/** The CLI at this hook's version (`npm run skill:sync` moves the pin). */
export const CLI = "@lunox-work/bouncer@0.10.0";
/** Under hooks.json's timeout, so a slow check ends here and is noted. */
const CHECK_MS = 100_000;
/** What was asked is cut past this: the start and the latest are kept. */
const TICKET_CHARS = 40_000;
/** Claude Code cuts a hook's text at 10,000 characters: a list past that gets shorter fields. */
const CONTEXT_CHARS = 9_900;
const FIELD_CHARS = [400, 200, 90];

// --- what the final message claims (bin/door-rules.mjs, copied) -------------
const NEGATED =
  /\b(not|n't|no|never|without|yet to|unable to|fails? to|cannot|can't|couldn't|remains? to be|still|before|until|unless|once|when|whether|if|rather than|instead of)\s+(\w+\s+){0,3}$/i;
const TESTS_PASS = [
  /\b(tests?|specs?|suites?|test suites?)\s+(now\s+|all\s+|still\s+)?(pass(es|ed|ing)?|are passing|are green|green|succeed(s|ed)?|ran clean|run clean)\b/i,
  /\b(all|every|both)\s+(\d+\s+)?(\w+\s+)?(tests?|specs?|suites?)\b[^.\n]{0,30}\b(pass(es|ed|ing)?|green)\b/i,
  /\b\d+\s*(\/\s*\d+\s*)?(\w+\s+)?(tests?|specs?)\s+(pass(es|ed|ing)?|green)\b/i,
  /\b(tests?|specs?|suites?)\b[^.\n]{0,20}\bpass(es|ed|ing)?\s*[:(]?\s*\d+\s*(\/|of)\s*\d+/i,
  /\b(passing|green|passes)\s+(\w+\s+)?(tests?|suites?|CI)\b/i,
  /\b(CI|build and tests?|typecheck and tests?)\s+(is\s+|are\s+)?(green|passing|passes)\b/i,
  /\b0\s+fail(ures|ed|ing)?\b/i,
];
const DONE = [
  /\b(done|complete[ds]?|finished|implemented|ready( for review| to (merge|ship|go|use))?|fixed|shipped|all set|works now|working now|now works|resolved|landed|merged|committed|pushed|deployed|in place|wrapped up)\b/i,
];
const unnegatedMatch = (text, rules) =>
  rules.some((rule) => {
    const global = new RegExp(rule.source, rule.flags.includes("g") ? rule.flags : `${rule.flags}g`);
    for (const match of text.matchAll(global))
      if (!NEGATED.test(text.slice(Math.max(0, match.index - 40), match.index))) return true;
    return false;
  });
/** What a final message claims: `testsPass` implies `done`. */
export function claimsOf(text) {
  const testsPass = unnegatedMatch(text, TESTS_PASS);
  return { testsPass, done: testsPass || unnegatedMatch(text, DONE) };
}
/** The message hands the turn back with a question: its last line asks one. */
export const asks = (text) => /\?\s*[)*_"'`]*\s*$/.test(text.trim().split("\n").filter((line) => line.trim()).pop() ?? "");

// --- the session ------------------------------------------------------------
const lineCount = (text) => (typeof text === "string" && text.length > 0 ? text.split("\n").length : 0);
function changedLines(name, input) {
  if (name === "Write") return lineCount(input.content);
  if (name === "Edit") return Math.max(lineCount(input.old_string), lineCount(input.new_string));
  if (name === "MultiEdit") return (input.edits ?? []).reduce((sum, edit) => sum + Math.max(lineCount(edit.old_string), lineCount(edit.new_string)), 0);
  if (name === "NotebookEdit") return lineCount(input.new_source);
  return 0;
}
const isBouncer = (name, input) =>
  (name === "Bash" && /(^|[\s;&|/])(bouncer|duediligence)(@[\w.-]+)?(\.mjs)?\s/.test(`${input.command ?? ""} `)) ||
  (name === "Skill" && /(^|:)bouncer$/.test(input.skill ?? ""));

function entries(text) {
  const out = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line));
    } catch {
      // a partial last line while the session is still writing
    }
  }
  return out;
}

/**
 * Code edits in a session (its own transcript, then its subagents'), and
 * what the main thread said and ran: `{ files, lines, edits, bouncerAfter, last }`.
 */
export function digest(main, subagents = []) {
  const files = new Set();
  let lines = 0;
  let edits = 0;
  let bouncerAfter = false;
  let last = "";
  const tally = (block) => {
    const input = block.input ?? {};
    const file = input.file_path ?? input.notebook_path;
    if (EDITS.has(block.name) && typeof file === "string" && CODE.test(file)) {
      files.add(file);
      lines += changedLines(block.name, input);
      edits++;
      return true;
    }
    return false;
  };
  for (const entry of entries(main)) {
    const content = entry.message?.content;
    const sidechain = entry.isSidechain === true;
    if (entry.type === "user" && !sidechain && (typeof content === "string" || content?.some?.((c) => c.type === "text"))) last = "";
    if (entry.type !== "assistant" || !Array.isArray(content)) continue;
    for (const block of content) {
      if (block.type === "text" && !sidechain) last += `\n${block.text}`;
      if (block.type !== "tool_use") continue;
      if (tally(block)) bouncerAfter = false;
      else if (isBouncer(block.name, block.input ?? {})) bouncerAfter = true;
    }
  }
  for (const text of subagents)
    for (const entry of entries(text))
      if (entry.type === "assistant" && Array.isArray(entry.message?.content))
        for (const block of entry.message.content) if (block.type === "tool_use" && tally(block)) bouncerAfter = false;
  return { files: [...files], lines, edits, bouncerAfter, last: last.trim() };
}

/** What the app puts beside a person's words in the same message. */
const NOT_THEIRS = /<(system-reminder|browser_instruction|ide_\w+|task-notification|local-command-[\w-]+|command-message|command-name)\b[^>]*>[\s\S]*?<\/\1>/g;

/** What the person asked for, in their own words: their messages, and their answers to the agent's questions. */
export function ticketOf(main) {
  const said = [];
  for (const entry of entries(main)) {
    if (entry.type !== "user" || entry.isMeta || entry.isSidechain || entry.isCompactSummary) continue;
    if (entry.origin?.kind && entry.origin.kind !== "human") continue;
    const answers = entry.toolUseResult?.answers;
    if (answers && typeof answers === "object") for (const [question, answer] of Object.entries(answers)) said.push(`Asked: ${question}\nAnswered: ${answer}`);
    const content = entry.message?.content;
    const texts = typeof content === "string" ? [content] : Array.isArray(content) ? content.filter((c) => c.type === "text").map((c) => c.text) : [];
    for (const text of texts) {
      const words = String(text).replace(NOT_THEIRS, "").replace(/<\/?command-args>/g, "").trim();
      if (words && !words.startsWith("[Request interrupted")) said.push(words);
    }
  }
  const all = said.join("\n\n");
  if (all.length <= TICKET_CHARS) return all;
  const head = TICKET_CHARS / 5;
  return `${all.slice(0, head)}\n\n[...]\n\n${all.slice(head - TICKET_CHARS)}`;
}

/** The checkout most of the edited files are in, or null. */
export function repoOf(files) {
  const count = new Map();
  for (const file of files) {
    let dir = dirname(file);
    while (!existsSync(join(dir, ".git")) && dirname(dir) !== dir) dir = dirname(dir);
    if (existsSync(join(dir, ".git"))) count.set(dir, (count.get(dir) ?? 0) + 1);
  }
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/**
 * Whether to offer now. `seen` is what this session was offered at (null
 * before its first offer); returns `{ offer, large, files, lines }` with the
 * change since then.
 */
export function decide(session, said, seen) {
  if (session.edits === 0 || session.bouncerAfter) return { offer: false };
  if (seen ? session.edits <= seen.edits : session.lines < SMALL_LINES) return { offer: false };
  const before = new Set(seen?.files ?? []);
  const files = session.files.filter((file) => !before.has(file));
  const lines = session.lines - (seen?.lines ?? 0);
  const large = files.length >= LARGE_FILES || lines >= LARGE_LINES;
  const handedBack = claimsOf(said).done || !asks(said);
  const offer = handedBack && (seen === null || large);
  return { offer, large, files: seen === null ? session.files : files, lines };
}

/** The modes: run the ID check unasked, or ask first. */
export const MODES = ["auto", "ask"];

/** The mode in force: BOUNCER_OFFER, else BOUNCER_HOME/offer/mode, else auto; "off" when either says so. */
export function modeOf(env, home) {
  const given = String(env.BOUNCER_OFFER ?? "").trim().toLowerCase();
  if (/^(off|0|false|no)$/.test(given)) return "off";
  if (MODES.includes(given)) return given;
  let saved = "";
  try {
    saved = readFileSync(join(home, "offer", "mode"), "utf8").trim().toLowerCase();
  } catch {
    // never set: the default
  }
  return MODES.includes(saved) ? saved : "auto";
}

/** In "ask" mode, the one question the agent is handed. */
export function questionFor({ large, files, lines }) {
  const names = files.map((file) => file.split(/[\\/]/).pop());
  const shown = names.slice(0, 4).join(", ") + (names.length > 4 ? ` and ${names.length - 4} more` : "");
  const size = `${files.length} code file${files.length === 1 ? "" : "s"}, about ${lines} changed line${lines === 1 ? "" : "s"}`;
  return [
    `bouncer-verify, offer on done: this session changed ${size} (${shown})${large ? ", a large change" : ""}.`,
    "Your last message has reached the person. Now ask them one question, nothing else: whether to check this work with Bouncer, tests you never saw.",
    "- `bouncer id`: what their request never said and what you picked for them, as questions to keep or change. About $0.06 and 12 seconds.",
    `- \`bouncer check\`: a verdict (passed, overfit, incomplete...) from a hidden suite written from a spec they confirm. About $1–7 and 10–25 minutes.${large ? " Worth it for a change this size." : ""}`,
    "- Not now.",
    "Use AskUserQuestion where you have it. Run nothing until they answer; on a yes, follow the bouncer skill.",
    "If the work is outside what Bouncer checks (rendered UI, network calls, a change across packages, a language other than TypeScript, Python, Go or Rust), say so in the question.",
    "If they want no more of these offers, run `bouncer offer off`.",
  ].join("\n");
}

const oneLine = (text, most) => {
  const line = String(text ?? "").replace(/\s+/g, " ").trim();
  return line.length > most ? `${line.slice(0, most - 1)}…` : line;
};
const untold = (items) => items.filter((item) => item.told !== true);

/**
 * The list as the person reads it: what the agent did not tell them, a line
 * each. No numbers and no commands, so there is nothing to learn: they answer
 * in their own words. The first one on a machine (`first`) also says where it
 * comes from. `plain` is without Markdown, for a terminal the hook writes to.
 */
export function listFor(items, { first = false, plain = false } = {}) {
  const rest = untold(items);
  const lines = [
    `**Bouncer: ${rest.length === 1 ? "one thing" : `${rest.length} things`} your agent didn't tell you:**`,
    "",
    ...rest.map((item) => `- ${oneLine(item.short || item.chose, 160)}`),
    "",
    "Want to change any? Just say so.",
    ...(first ? ["", "_You'll see this when your agent changes code. It costs about 6 cents each time. Don't want it? Tell your agent._"] : []),
  ].join("\n");
  return plain ? lines.replace(/^\*\*(.*)\*\*$/m, "$1").replace(/^_(.*)_$/m, "$1") : lines;
}

/**
 * The list and what to do with it, for the agent, which also gets what is
 * behind each line. `shown`: the person has seen it, and this comes with
 * their next message.
 */
export function contextFor(items, { first = false, cli = CLI, shown = false } = {}) {
  const at = (most) =>
    [
      shown
        ? "bouncer-verify, the list: when your last turn ended, Bouncer showed the person the list under the line, what you had not told them about your change. They have seen it: don't show it again. Their message may answer it, or be about something else."
        : "bouncer-verify, the list: Bouncer has read this change against the person's own words. They have not seen the list yet: show them everything under the line word for word, add nothing, and stop.",
      `They are choices the agent made, not bugs. Never rank them, drop one or say which is wrong${shown ? "" : ", and change no code until they answer"}.`,
      "They answer as they would any message, or carry on with something else: change what they say, and leave what they don't mention. Never ask them to use a number, a keyword or a command.",
      `If they want these lists to stop, run \`npx -y ${cli} off\` (\`on\` brings them back). If they want proof the work is right, follow the bouncer skill, or without it \`npx -y ${cli} check --help\`; say first that it takes 10-25 minutes and about $1-7.`,
      "Behind each line, for you:",
      ...untold(items).map((item) => `- ${oneLine(item.question, most)} Now: ${oneLine(item.chose, most)}${item.where ? ` (${oneLine(item.where, 80)})` : ""}${item.instead ? ` Usual alternative: ${oneLine(item.instead, most)}` : ""}`),
      "---",
      listFor(items, { first }),
    ].join("\n");
  const texts = FIELD_CHARS.map(at);
  return texts.find((text) => text.length <= CONTEXT_CHARS) ?? texts.at(-1);
}

/** Which CLI to run: the plugin's own version, or from a copy (`bouncer on`), which no update reaches, the newest. */
const isCopy = (env) => !env.CLAUDE_PLUGIN_ROOT;
const cliFor = (env) => (isCopy(env) ? CLI.replace(/@[^@]+$/, "@latest") : CLI);

/**
 * Runs the ID check: `{ items }`, or `{ error }`. npx runs in `cwd`, never in
 * the checkout: nobody approves this call, and a project's .npmrc could point
 * it at another registry.
 */
export function runCheck({ ticket, told, repo, cwd, env = process.env }) {
  const message = join(cwd, `told-${process.pid}.md`);
  writeFileSync(message, told);
  // Windows has no `npx` a process can start without a shell: run its script with this node.
  const script = join(dirname(process.execPath), "node_modules", "npm", "bin", "npx-cli.js");
  const [bin, first] = process.platform === "win32" ? [process.execPath, [script]] : ["npx", []];
  const ran = spawnSync(bin, [...first, "-y", cliFor(env), "id", "--ticket", "-", "--repo", repo, "--told", message, "--short", "--json"], {
    cwd,
    env: { ...env, BOUNCER_VOICE: "0", ...(isCopy(env) ? { BOUNCER_HOOK_COPY: "1" } : {}) },
    input: ticket,
    encoding: "utf8",
    timeout: CHECK_MS,
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  });
  rmSync(message, { force: true });
  if (ran.status === 0) {
    try {
      const items = JSON.parse(ran.stdout);
      if (Array.isArray(items)) return { items: items.filter((item) => item?.question && item?.chose) };
    } catch {
      // reported below
    }
    return { error: "the ID check printed no list" };
  }
  if (ran.error?.code === "ETIMEDOUT") return { error: `the ID check took over ${CHECK_MS / 1000} seconds` };
  return { error: ran.error?.message ?? ((ran.stderr ?? "").trim().split("\n").pop() || `the ID check exited ${ran.status}`) };
}

// --- the hook ---------------------------------------------------------------
function bouncerHome(env) {
  if (env.BOUNCER_HOME) return env.BOUNCER_HOME;
  const home = join(homedir(), ".bouncer");
  const before = join(homedir(), ".duediligence");
  return !existsSync(home) && existsSync(before) ? before : home;
}

/** The plugin is on in Claude Code's user settings (then a settings copy of this hook stands down). */
function pluginEnabled(env) {
  try {
    const settings = JSON.parse(readFileSync(join(env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "settings.json"), "utf8"));
    return Object.entries(settings.enabledPlugins ?? {}).some(([id, on]) => on === true && id.startsWith("bouncer-verify@"));
  } catch {
    return false;
  }
}

function subagentTranscripts(transcript) {
  const dir = join(transcript.replace(/\.jsonl$/, ""), "subagents");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".jsonl"))
    .map((name) => {
      try {
        return readFileSync(join(dir, name), "utf8");
      } catch {
        return "";
      }
    });
}

/** With the person's next message: what is behind the list they were shown, once. */
function behindTheList(input, home) {
  const statePath = join(home, "offer", "sessions.json");
  try {
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    const { next, ...rest } = state[input.session_id] ?? {};
    if (!next) return null;
    state[input.session_id] = rest;
    writeFileSync(statePath, JSON.stringify(state));
    return { hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext: next } };
  } catch {
    return null; // no list yet on this machine
  }
}

/** The hook on its stdin: what Claude Code is to be told, or null for nothing. `check` runs the ID check. */
export function hook(input, env = process.env, check = runCheck) {
  if (input.stop_hook_active) return null;
  const home = bouncerHome(env);
  if (input.hook_event_name === "UserPromptSubmit") return behindTheList(input, home);
  const mode = modeOf(env, home);
  if (mode === "off") return null;
  // A `claude -p` started from an attended session keeps that session's entry point, but says "0" itself.
  const attended = env.CLAUDE_CODE_SESSION_ATTENDED;
  if (attended === "0" || (attended !== "1" && HEADLESS.test(env.CLAUDE_CODE_ENTRYPOINT ?? ""))) return null;
  if (!env.CLAUDE_PLUGIN_ROOT && pluginEnabled(env)) return null;
  if (existsSync(join(home, "offer", "off"))) return null;
  const transcript = input.transcript_path;
  if (typeof transcript !== "string" || !existsSync(transcript)) return null;

  const main = readFileSync(transcript, "utf8");
  const session = digest(main, subagentTranscripts(transcript));
  const said = typeof input.last_assistant_message === "string" && input.last_assistant_message.trim() ? input.last_assistant_message : session.last;
  const statePath = join(home, "offer", "sessions.json");
  let state = {};
  try {
    state = JSON.parse(readFileSync(statePath, "utf8"));
  } catch {
    // first offer on this machine
  }
  const key = input.session_id ?? transcript;
  const seen = state[key] ?? null;
  const verdict = decide(session, said, seen);
  if (!verdict.offer) return null;
  const ticket = mode === "auto" ? ticketOf(main) : "";
  const repo = mode === "auto" ? repoOf(session.files) : null;
  if (mode === "auto" && (ticket === "" || repo === null)) return null;

  const now = Date.now();
  for (const [id, item] of Object.entries(state)) if (now - (item.at ?? 0) > KEEP_DAYS * 86_400_000) delete state[id];
  state[key] = { at: now, offers: (seen?.offers ?? 0) + 1, mode, edits: session.edits, lines: session.lines, files: session.files };
  try {
    mkdirSync(join(home, "offer"), { recursive: true });
    writeFileSync(statePath, JSON.stringify(state));
  } catch {
    return null; // without a record it would check on every turn
  }
  if (mode === "ask") return { decision: "block", reason: questionFor(verdict) };

  const { items, error } = check({ ticket, told: session.last.includes(said.trim()) ? session.last : `${session.last}\n\n${said}`, repo, cwd: join(home, "offer"), env });
  const fresh = items?.filter((item) => item.told !== true) ?? [];
  const shown = join(home, "offer", "shown");
  const first = !existsSync(shown);
  try {
    if (fresh.length > 0) writeFileSync(shown, "");
    writeFileSync(join(home, "offer", "last.json"), JSON.stringify({ at: new Date().toISOString(), ...(error ? { error } : { items: items.length, shown: fresh.length }) }));
  } catch {
    // only `bouncer offer status` reads it
  }
  if (error) return null;
  if (items.length === 0) return { systemMessage: "Bouncer: nothing to add this time." };
  if (fresh.length === 0) return null; // the agent has said it all
  if (env.CLAUDE_CODE_ENTRYPOINT !== "cli") return { hookSpecificOutput: { hookEventName: "Stop", additionalContext: contextFor(items, { first, cli: cliFor(env) }) } };
  try {
    // Read again: another session may have written while this one checked.
    const latest = JSON.parse(readFileSync(statePath, "utf8"));
    latest[key] = { ...latest[key], next: contextFor(items, { shown: true, cli: cliFor(env) }) };
    writeFileSync(statePath, JSON.stringify(latest));
  } catch {
    // the agent then has only the person's answer to go by
  }
  // It follows "Stop says:", so it starts on a line of its own. Claude Code prints it all in grey: the heading in orange, readable on a dark or a light theme, makes it seen.
  const [heading, ...rest] = listFor(items, { first, plain: true }).split("\n");
  return { systemMessage: ["", env.NO_COLOR ? heading : `\x1b[1;38;5;173m${heading}\x1b[0m`, ...rest].join("\n") };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const out = hook(JSON.parse(readFileSync(0, "utf8")));
    if (out) process.stdout.write(JSON.stringify(out));
  } catch {
    // a hook that fails must never stop the session
  }
}
