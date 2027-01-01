// Check on done (hooks/offer-on-done.mjs, bin/offer.mjs) on made-up
// sessions: no model, no network, a temp BOUNCER_HOME and settings file.
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { claimsOf as doorClaims } from "../bin/door-rules.mjs";
import { asks, claimsOf, CLI as PIN, contextFor, decide, digest, hook, LARGE_FILES, LARGE_LINES, listFor, modeOf, repoOf, SMALL_LINES, ticketOf } from "../hooks/offer-on-done.mjs";

const HOOK = fileURLToPath(new URL("../hooks/offer-on-done.mjs", import.meta.url));
const CLI = fileURLToPath(new URL("../bin/cli.mjs", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "bouncer-offer-"));
const line = (type, content, extra = {}) => JSON.stringify({ type, ...extra, message: { role: type, content } });
const user = (text) => line("user", text);
const say = (text) => line("assistant", [{ type: "text", text }]);
const tool = (name, input) => line("assistant", [{ type: "tool_use", id: name, name, input }]);
const edit = (file, n = 1) => tool("Edit", { file_path: file, old_string: "a", new_string: Array(n).fill("b").join("\n") });
const write = (file, n) => tool("Write", { file_path: file, content: Array(n).fill("x").join("\n") });

try {
  // The claim patterns are door's: same answers on the same sentences.
  for (const text of [
    "Done. All tests pass.",
    "Implemented parseDuration; 12 tests pass.",
    "The tests don't pass yet.",
    "Before the tests pass I need your call on rounding.",
    "Fixed the off-by-one.",
    "Here is what I found in the parser.",
    "Ready for review.",
    "I have not finished the migration.",
    "CI is green.",
    "Which of the two approaches do you want?",
  ])
    assert.deepEqual(claimsOf(text), doorClaims(text), `claims differ from door's on: ${text}`);
  assert.equal(asks("Done. Want me to commit it?"), true);
  assert.equal(asks("Done.\n\nWant me to open a PR?**"), true);
  assert.equal(asks("Is it fixed? Yes: the cause was the cache."), false);
  console.log("ok - the hook reads claims as door does");

  // digest: code edits from the session and its subagents, docs left out, bouncer after the last edit.
  const session = digest(
    [user("add a parser"), edit("/w/src/parse.ts", 3), tool("Write", { file_path: "/w/README.md", content: "x\ny" }), say("Done."), "{ partial"].join("\n"),
    [line("assistant", [{ type: "tool_use", name: "Write", input: { file_path: "/w/src/lex.py", content: "a\nb\nc\nd" } }], { isSidechain: true })],
  );
  assert.deepEqual(session.files, ["/w/src/parse.ts", "/w/src/lex.py"]);
  assert.equal(session.lines, 7);
  assert.equal(session.edits, 2);
  assert.equal(session.last, "Done.");
  assert.equal(digest([edit("/w/a.ts"), tool("Bash", { command: "npx -y @lunox-work/bouncer@0.8.4 id --ticket -" })].join("\n")).bouncerAfter, true);
  assert.equal(digest([edit("/w/a.ts"), tool("Bash", { command: "npx -y duediligence check" })].join("\n")).bouncerAfter, true, "the old name counts");
  assert.equal(digest([tool("Skill", { skill: "bouncer" }), edit("/w/a.ts")].join("\n")).bouncerAfter, false);
  assert.equal(digest([edit("/w/styles.css"), say("Done.")].join("\n")).edits, 0);
  console.log("ok - digest counts code edits, subagents included, and bouncer runs after them");

  // decide: at least once, again only after a large change.
  const small = { files: ["/w/a.ts"], lines: SMALL_LINES, edits: 1, bouncerAfter: false };
  assert.equal(decide(small, "Done. All tests pass.", null).offer, true, "first offer on a done claim");
  assert.equal(decide(small, "Updated the regex to accept spaces.", null).offer, true, "first offer on a plain hand-back");
  assert.equal(decide(small, "Done. Want me to commit?", null).offer, true, "a claim then a question still offers");
  assert.equal(decide(small, "Which rounding do you want, up or half-even?", null).offer, false, "a question mid-task waits");
  assert.equal(decide({ ...small, bouncerAfter: true }, "Done.", null).offer, false);
  assert.equal(decide({ ...small, edits: 0, files: [] }, "Done.", null).offer, false);
  assert.equal(decide({ ...small, lines: SMALL_LINES - 1 }, "Done.", null).offer, false, "a tiny change decides little");
  const seen = { edits: 1, lines: 5, files: ["/w/a.ts"], offers: 1 };
  assert.equal(decide(small, "Done.", seen).offer, false, "nothing new since the offer");
  assert.equal(decide({ ...small, edits: 2, lines: 20 }, "Done.", seen).offer, false, "a small change after an offer waits");
  const wide = { files: ["/w/a.ts", ...Array.from({ length: LARGE_FILES }, (_, i) => `/w/m${i}.ts`)], lines: 30, edits: 6, bouncerAfter: false };
  const byFiles = decide(wide, "Done. All tests pass.", seen);
  assert.equal(byFiles.offer, true, "again after a large change in files");
  assert.equal(byFiles.large, true);
  assert.equal(byFiles.files.length, LARGE_FILES);
  assert.equal(decide({ ...small, edits: 3, lines: 5 + LARGE_LINES }, "Refactor finished.", seen).offer, true, "again after a large change in lines");
  console.log("ok - decide offers at least once, and again after a large change");

  // ticketOf: the person's own words and answers, nothing the agent or the app wrote.
  const asked0 = JSON.stringify({ type: "user", toolUseResult: { answers: { "Round up or down?": "down" } }, message: { content: [{ type: "tool_result", content: "Your questions have been answered" }] } });
  const ticket = ticketOf(
    [
      line("user", [{ type: "text", text: "<ide_opened_file>src/a.ts</ide_opened_file>" }, { type: "text", text: "add a parser\n<system-reminder>be brief</system-reminder>" }], { origin: { kind: "human" } }),
      say("I'll treat zero as an error."),
      asked0,
      user("<command-message>fix</command-message><command-name>/fix</command-name><command-args>the empty case</command-args>"),
      line("user", "Stop hook feedback: check it", { isMeta: true }),
      line("user", "a summary of it all", { isCompactSummary: true }),
      line("user", "from a subagent", { isSidechain: true }),
      line("user", "a task ended", { origin: { kind: "task-notification" } }),
      user("[Request interrupted by user]"),
      user("hours too"),
    ].join("\n"),
  );
  assert.equal(ticket, "add a parser\n\nAsked: Round up or down?\nAnswered: down\n\nthe empty case\n\nhours too");
  const long = ticketOf([user(`FIRST ${"x".repeat(60_000)}`), user("LAST")].join("\n"));
  assert.ok(long.startsWith("FIRST") && long.endsWith("LAST") && long.length < 40_100, "a long session keeps its start and its latest");
  // repoOf: where most of the edits are, a deleted folder included, a worktree's .git file too.
  const [one, two] = ["one", "two"].map((name) => join(dir, name));
  mkdirSync(join(one, ".git"), { recursive: true });
  mkdirSync(two);
  writeFileSync(join(two, ".git"), "gitdir: elsewhere");
  assert.equal(repoOf([join(one, "a.ts"), join(two, "src", "gone", "b.ts"), join(two, "c.ts")]), two);
  // The list: nothing to learn, and short enough for Claude Code to pass whole.
  const items = [
    { question: "What is a zero duration?", ticket: "silent", chose: "Returns 0.", where: "src/parse.ts:4", instead: "Throw.", short: "`0h` gives 0" },
    { question: "Are signs allowed?", ticket: "silent", chose: "Rejects them.", where: "", instead: "" },
  ];
  const told = (item) => ({ ...item, told: true });
  assert.equal(
    listFor(items),
    "**Bouncer: 2 things your agent didn't tell you:**\n\n- `0h` gives 0\n- Rejects them.\n\nWant to change any? Just say so.",
    "a pick with no short line falls back to what was picked",
  );
  assert.match(listFor([told(items[0]), items[1]]), /^\*\*Bouncer: one thing your agent didn't tell you:\*\*\n\n- Rejects them\.\n\n/);
  assert.match(listFor(items.slice(0, 1)), /^\*\*Bouncer: one thing your agent didn't tell you:/);
  assert.ok(!/^\s*\d+[.)]|\bbouncer (id|check|off)\b/im.test(listFor(items, { first: true })), "no numbers, no commands");
  const context = contextFor([told(items[0]), items[1]]);
  assert.ok(!context.includes("zero duration"), "what they were told is not behind any line");
  assert.match(contextFor(items), /- What is a zero duration\? Now: Returns 0\. \(src\/parse\.ts:4\) Usual alternative: Throw\./, "the agent gets what is behind each line");
  assert.match(contextFor(items), /`npx -y @lunox-work\/bouncer@[\d.]+ off`/, "it can stop the lists without the skill");
  const full = Array.from({ length: 12 }, () => ({ question: "q".repeat(900), chose: "c".repeat(900), where: "w".repeat(900), instead: "i".repeat(900), short: "s".repeat(900) }));
  assert.ok(contextFor(full, { first: true }).length < 10_000, "twelve overlong items still reach the agent whole");
  console.log("ok - the ticket is the person's own words, and the list reads as a message");

  // The hook end to end: its state, once per batch, the guards.
  const home = join(dir, "home");
  const env = { BOUNCER_HOME: home, CLAUDE_CONFIG_DIR: join(dir, "claude"), CLAUDE_CODE_ENTRYPOINT: "claude-vscode", CLAUDE_CODE_SESSION_ATTENDED: "1" };
  const transcript = join(dir, "s1.jsonl");
  writeFileSync(transcript, [user("add a parser"), edit(join(one, "src/parse.ts"), 3), say("Tiny so far. Done."), user("and the rest of it"), edit(join(one, "src/parse.ts"), 12), say("Done. All tests pass.")].join("\n"));
  const input = { session_id: "s1", transcript_path: transcript };
  const calls = [];
  let answer = { items };
  const check = (given) => (calls.push(given), answer);
  const run1 = (more, e = env) => hook({ ...input, ...more }, e, check);
  const newest = { cli: "@lunox-work/bouncer@latest" }; // what a copy runs and names
  const first = run1();
  // auto, the default: the hook runs the check, and the agent gets the finished list.
  assert.equal(first.decision, undefined, "no block, which Claude Code shows as a hook error");
  assert.equal(first.hookSpecificOutput.hookEventName, "Stop");
  assert.equal(first.hookSpecificOutput.additionalContext, contextFor(items, { first: true, ...newest }));
  assert.match(contextFor(items, { first: true }), /see this when your agent changes code/, "the first on a machine says so");
  assert.ok(!/6 cents each time/.test(contextFor(items)));
  assert.match(contextFor(items), /^bouncer-verify, the list: .*word for word/);
  assert.ok(!/Not tonight|You're in/.test(contextFor(items)), "no voice in what the agent is handed");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].ticket, "add a parser\n\nand the rest of it");
  assert.equal(calls[0].told, "Done. All tests pass.", "what the agent wrote since their last message");
  assert.equal(calls[0].repo, one);
  assert.equal(calls[0].cwd, join(home, "offer"), "npx never runs in the checkout");
  assert.equal(run1({ stop_hook_active: true }), null, "never twice in a turn");
  assert.equal(run1(), null, "once per batch of edits");
  assert.equal(calls.length, 1);
  const lots = Array.from({ length: LARGE_FILES }, (_, i) => write(join(one, `src/m${i}.ts`), 50));
  writeFileSync(transcript, [readFileSync(transcript, "utf8"), user("now the rest"), ...lots, say("All done, refactor finished.")].join("\n"));
  assert.equal(run1()?.hookSpecificOutput.additionalContext, contextFor(items, newest), "again after a large change");
  assert.equal(calls[1].ticket, "add a parser\n\nand the rest of it\n\nnow the rest");
  const state = () => JSON.parse(readFileSync(join(home, "offer", "sessions.json"), "utf8"));
  assert.equal(state().s1.offers, 2);
  assert.equal(state().s1.mode, "auto");
  assert.equal(run1({ session_id: "s2" }, { ...env, BOUNCER_OFFER: "off" }), null, "BOUNCER_OFFER=off");
  // What the agent's message already told is left out, and nothing is shown when that was all of it.
  answer = { items: [told(items[0]), items[1]] };
  const others = run1({ session_id: "s2f" }).hookSpecificOutput.additionalContext;
  assert.equal(others, contextFor([told(items[0]), items[1]], newest));
  assert.ok(!/zero duration/.test(others));
  // In a terminal the hook shows the list itself, with nothing of the agent's in it, and the agent gets that part with the next message, once.
  const inTerminal = { ...env, CLAUDE_CODE_ENTRYPOINT: "cli" };
  const prompt = (id) => hook({ session_id: id, hook_event_name: "UserPromptSubmit", prompt: "ok" }, inTerminal, check);
  assert.equal(prompt("s2t"), null, "no list yet");
  const direct = run1({ session_id: "s2t" }, { ...inTerminal, NO_COLOR: "1" });
  assert.match(run1({ session_id: "s2k" }, inTerminal).systemMessage, /^\n\x1b\[1;38;5;173mBouncer: one thing your agent didn't tell you:\x1b\[0m\n\n- /);
  assert.deepEqual(direct, { systemMessage: "\nBouncer: one thing your agent didn't tell you:\n\n- Rejects them.\n\nWant to change any? Just say so." });
  const handed = prompt("s2t").hookSpecificOutput;
  assert.equal(handed.hookEventName, "UserPromptSubmit");
  assert.equal(handed.additionalContext, contextFor([told(items[0]), items[1]], { ...newest, shown: true }));
  assert.match(handed.additionalContext, /^bouncer-verify, the list: .*They have seen it: don't show it again\./);
  assert.equal(prompt("s2t"), null, "once");
  assert.ok(!/[*_]{2}|^_|_$/m.test(listFor(items, { first: true, plain: true })), "no Markdown where nothing renders it");
  answer = { items: items.map(told) };
  assert.equal(run1({ session_id: "s2g" }), null, "the agent has said it all");
  assert.deepEqual([2, 0], (({ items: all, shown }) => [all, shown])(JSON.parse(readFileSync(join(home, "offer", "last.json"), "utf8"))));
  // Nothing open: one line and no model turn. A failure: silence, noted, and not tried again.
  answer = { items: [] };
  assert.deepEqual(Object.keys(run1({ session_id: "s2c" })), ["systemMessage"]);
  answer = { error: "no network" };
  assert.equal(run1({ session_id: "s2d" }), null);
  assert.equal(JSON.parse(readFileSync(join(home, "offer", "last.json"), "utf8")).error, "no network");
  const tried = calls.length;
  assert.equal(run1({ session_id: "s2d" }), null);
  assert.equal(calls.length, tried, "a failed check is not paid for on every turn");
  answer = { items };
  // Edits outside any checkout: nothing to read, nothing recorded.
  const loose = join(dir, "loose.jsonl");
  writeFileSync(loose, [user("add a parser"), edit("/nowhere/parse.ts", 30), say("Done.")].join("\n"));
  assert.equal(run1({ session_id: "s2e", transcript_path: loose }), null);
  assert.equal(calls.length, tried);
  assert.equal(state().s2e, undefined);
  // ask: one question first, as before.
  const asked = run1({ session_id: "s2a" }, { ...env, BOUNCER_OFFER: "ask" });
  assert.match(asked.reason, /^bouncer-verify, offer on done: this session changed \d+ code files?, /);
  assert.match(asked.reason, /`bouncer id`.*\$0\.06/);
  assert.match(asked.reason, /AskUserQuestion/);
  assert.match(asked.reason, /`bouncer offer off`/);
  // The mode: BOUNCER_OFFER, else the saved file, else auto.
  assert.equal(modeOf({}, join(dir, "nowhere")), "auto");
  mkdirSync(join(home, "offer"), { recursive: true });
  writeFileSync(join(home, "offer", "mode"), "ask\n");
  assert.equal(modeOf({}, home), "ask");
  assert.equal(modeOf({ BOUNCER_OFFER: "auto" }, home), "auto", "the environment wins");
  assert.equal(modeOf({ BOUNCER_OFFER: "no" }, home), "off");
  assert.match(run1({ session_id: "s2b" }, env).reason, /^bouncer-verify, offer on done/, "the saved mode is used");
  writeFileSync(join(home, "offer", "mode"), "nonsense\n");
  assert.equal(modeOf({}, home), "auto", "an unknown saved mode is the default");
  rmSync(join(home, "offer", "mode"));
  assert.equal(run1({ session_id: "s3" }, { ...env, CLAUDE_CODE_ENTRYPOINT: "sdk-cli", CLAUDE_CODE_SESSION_ATTENDED: "" }), null, "headless");
  assert.equal(run1({ session_id: "s3b" }, { ...env, CLAUDE_CODE_ENTRYPOINT: "claude-vscode", CLAUDE_CODE_SESSION_ATTENDED: "0" }), null, "headless, started from an editor's session");
  assert.ok(run1({ session_id: "s4" }, { ...env, CLAUDE_CODE_ENTRYPOINT: "sdk-ts" }), "the SDK attended (the desktop app) still offers");
  mkdirSync(env.CLAUDE_CONFIG_DIR, { recursive: true });
  writeFileSync(join(env.CLAUDE_CONFIG_DIR, "settings.json"), JSON.stringify({ enabledPlugins: { "bouncer-verify@bouncer": true } }));
  assert.equal(run1({ session_id: "s5" }, env), null, "a settings copy stands down for the plugin");
  assert.ok(run1({ session_id: "s6" }, { ...env, CLAUDE_PLUGIN_ROOT: "/p" }), "the plugin's own hook runs");
  rmSync(join(env.CLAUDE_CONFIG_DIR, "settings.json"));

  // As Claude Code runs it: stdin in, JSON or nothing out, exit 0 even on junk.
  // A stand-in npx on PATH says what it was given.
  const bin = join(dir, "bin");
  mkdirSync(bin);
  const run = (stdin, extra = {}) => spawnSync(process.execPath, [HOOK], { input: stdin, encoding: "utf8", env: { ...process.env, ...env, PATH: `${bin}${delimiter}${process.env.PATH}`, ...extra } });
  if (process.platform !== "win32") {
    const npx = (body) => {
      writeFileSync(join(bin, "npx"), `#!${process.execPath}\n${body}`);
      chmodSync(join(bin, "npx"), 0o755);
    };
    const got = join(dir, "got.json");
    npx(`require("fs").writeFileSync(${JSON.stringify(got)}, JSON.stringify({ copy: process.env.BOUNCER_HOOK_COPY, argv: process.argv.slice(2), told: require("fs").readFileSync(process.argv[process.argv.indexOf("--told") + 1], "utf8"), ticket: require("fs").readFileSync(0, "utf8") })); console.log(${JSON.stringify(JSON.stringify(items))});`);
    const ran = run(JSON.stringify({ session_id: "s7", transcript_path: transcript }));
    assert.equal(ran.status, 0, ran.stderr);
    assert.equal(JSON.parse(ran.stdout).hookSpecificOutput.additionalContext, contextFor(items, newest));
    const given = JSON.parse(readFileSync(got, "utf8"));
    const at = given.argv.indexOf("--told") + 1;
    assert.deepEqual(given.argv, ["-y", "@lunox-work/bouncer@latest", "id", "--ticket", "-", "--repo", one, "--told", given.argv[at], "--short", "--json"], "a copy runs the newest version");
    assert.equal(given.told, "All done, refactor finished.");
    assert.ok(!existsSync(given.argv[at]), "the message is not kept");
    assert.equal(given.copy, "1", "and has it bring the copy up to date");
    assert.equal(run(JSON.stringify({ session_id: "s7p", transcript_path: transcript }), { CLAUDE_PLUGIN_ROOT: "/p" }).status, 0);
    const plugin = JSON.parse(readFileSync(got, "utf8"));
    assert.deepEqual([plugin.argv[1], plugin.copy], [PIN, undefined], "the plugin runs its own version");
    assert.equal(given.ticket, "add a parser\n\nand the rest of it\n\nnow the rest");
    for (const [id, body, why] of [["s7b", 'console.error("first\\nnot signed in"); process.exit(1);', /^not signed in$/], ["s7c", 'console.log("hello");', /no list/]]) {
      npx(body);
      const failed = run(JSON.stringify({ session_id: id, transcript_path: transcript }));
      assert.deepEqual([failed.status, failed.stdout], [0, ""], "a failed check says nothing");
      assert.match(JSON.parse(readFileSync(join(home, "offer", "last.json"), "utf8")).error, why);
    }
  }
  for (const junk of ["", "{ not json", JSON.stringify({ transcript_path: join(dir, "missing.jsonl") })]) {
    const quiet = run(junk);
    assert.equal(quiet.status, 0);
    assert.equal(quiet.stdout, "");
  }
  console.log("ok - the hook offers once per batch, again after a large change, and stands down when it should");

  // bouncer offer: on adds one Stop hook beside the person's own, off removes it and sets the flag.
  const settings = join(dir, "settings.json");
  writeFileSync(settings, JSON.stringify({ model: "opus", hooks: { Stop: [{ hooks: [{ type: "command", command: "echo mine" }] }] } }, null, 2));
  const offer = (...args) => spawnSync(process.execPath, [CLI, "offer", ...args, "--settings", settings], { encoding: "utf8", env: { ...process.env, BOUNCER_HOME: home } });
  assert.match(offer("status").stdout, /^off: not installed/);
  const on = offer("on");
  assert.equal(on.status, 0, on.stderr);
  const after = JSON.parse(readFileSync(settings, "utf8"));
  assert.equal(after.model, "opus");
  assert.equal(after.hooks.Stop.length, 2);
  assert.equal(after.hooks.Stop[0].hooks[0].command, "echo mine");
  assert.match(after.hooks.Stop[1].hooks[0].command, /^node ".*offer[/\\]offer-on-done\.mjs"$/);
  assert.ok(existsSync(join(home, "offer", "offer-on-done.mjs")), "the hook copied under BOUNCER_HOME");
  assert.equal(after.hooks.UserPromptSubmit.length, 1, "and one that hands the agent what is behind the list");
  assert.equal(after.hooks.UserPromptSubmit[0].hooks[0].command, after.hooks.Stop[1].hooks[0].command);
  offer("on");
  assert.equal(JSON.parse(readFileSync(settings, "utf8")).hooks.UserPromptSubmit.length, 1);
  assert.equal(JSON.parse(readFileSync(settings, "utf8")).hooks.Stop.length, 2, "on twice adds it once");
  assert.match(offer("status").stdout, /^on, auto: lists what your agent decided.*\(about \$0\.06 each\)\. Through a Stop hook in /);
  assert.equal(after.hooks.Stop[1].hooks[0].timeout, JSON.parse(readFileSync(new URL("../hooks/hooks.json", import.meta.url), "utf8")).hooks.Stop[0].hooks[0].timeout, "the plugin's timeout");
  assert.match(offer("status").stdout, /The last check failed \(.*\): /);
  writeFileSync(join(home, "offer", "offer-on-done.mjs"), "// from an older version");
  assert.match(offer("status").stdout, /older copy: `bouncer on` updates it/);
  // The short names.
  const bouncer = (...args) => spawnSync(process.execPath, [CLI, ...args, "--settings", settings], { encoding: "utf8", env: { ...process.env, BOUNCER_HOME: home } });
  assert.match(bouncer("off").stdout, /^off\. On again: bouncer on/);
  const welcome = bouncer("on").stdout;
  assert.match(welcome, /^Bouncer is on\. .*talk to your agent like you always do\./);
  assert.match(welcome, /npx @lunox-work\/bouncer off/);
  assert.ok(!/older copy/.test(offer("status").stdout));
  const before = spawnSync(process.execPath, [CLI, "offer", "--settings", settings, "status"], { encoding: "utf8", env: { ...process.env, BOUNCER_HOME: home } });
  assert.match(before.stdout, /^on, auto: .*Through a Stop hook in /, "--settings before the command");
  assert.match(offer("ask").stdout, /^on, ask: your agent asks whether to check/);
  assert.equal(readFileSync(join(home, "offer", "mode"), "utf8").trim(), "ask");
  assert.equal(JSON.parse(readFileSync(settings, "utf8")).hooks.Stop.length, 2, "ask keeps one hook");
  offer("on");
  assert.match(offer("status").stdout, /^on, ask: /, "on keeps the mode");
  assert.match(offer("auto").stdout, /^on, auto: /);
  assert.equal(readFileSync(join(home, "offer", "mode"), "utf8").trim(), "auto");
  const off = offer("off");
  assert.equal(off.status, 0, off.stderr);
  assert.deepEqual(JSON.parse(readFileSync(settings, "utf8")).hooks.Stop, [{ hooks: [{ type: "command", command: "echo mine" }] }]);
  assert.equal(JSON.parse(readFileSync(settings, "utf8")).hooks.UserPromptSubmit, undefined);
  assert.ok(existsSync(join(home, "offer", "off")));
  assert.equal(run1({ session_id: "s8" }), null, "the off flag stops it");
  writeFileSync(settings, JSON.stringify({ enabledPlugins: { "bouncer-verify@bouncer": true } }));
  assert.match(offer("on").stdout, /^Bouncer is on\./);
  assert.match(offer("status").stdout, /^on, auto: .*Through the bouncer-verify plugin\./);
  assert.equal(JSON.parse(readFileSync(settings, "utf8")).hooks, undefined, "no copy beside the plugin");
  writeFileSync(settings, "{ broken");
  const refused = offer("on");
  assert.equal(refused.status, 1);
  assert.equal(readFileSync(settings, "utf8"), "{ broken", "a settings file it cannot read is left alone");
  console.log("ok - bouncer offer on/auto/ask/off/status keep the person's settings");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log("offer passed");
