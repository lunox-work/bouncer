---
name: bouncer
description: >-
  Use when an agent says it's done or that the tests pass and the person
  doubts it: "is this really done", "are you sure this is right", "check my
  agent's work", "I don't trust its green tests", "did it game the tests";
  when a message starts `bouncer-verify,`; and when they want Bouncer's lists
  stopped or back. Lists what
  the agent decided without asking, then, if wanted, gives a verdict from
  hidden tests the agent never saw: passed, overfit, incomplete, regressed or
  refused. Also for grading a contractor's, candidate's or agent's submission
  against a spec or ticket, for tests an agent can't see for a ticket, and to
  put the list on every pull request (`bouncer ci init`). One module
  (TypeScript, Python, Go, Rust), a command, an HTTP service or one package of
  a TypeScript or Python repository. Not for writing ordinary unit tests,
  raising coverage, fixing a failing test, or a code, style or security review
  by eye.
license: MIT
compatibility: >-
  Node ^20.19 or 22+. Runs the @lunox-work/bouncer@0.10.0 CLI through npx, which starts
  Claude Code, Codex or Anthropic API sessions and installs its test toolchain
  under ~/.bouncer/ once (network).
---

# Bouncer

The person prompts as they always do. They never need a command, a keyword or
an item's number, so never teach them one: work out what they want and do it.

- **A `bouncer-verify,` message arrives:** do what it says.
- **They doubt the work** ("is this really done?", "are you sure?"): **the
  list**, about $0.06 and 20 seconds.
- **They answer the list,** in any words: change what they said, leave the rest.
- **They want proof, or a pass or fail:** **the verdict**. Say in one sentence
  that it takes 10–25 minutes and about $1–7, and start on their yes.
- **They want the lists stopped, or back:** `bouncer offer off`, `bouncer
  offer on`.

`bouncer <command>` here means `npx -y @lunox-work/bouncer@0.10.0 <command>
--voice`, the version this skill was written for. Nothing to install: npm
fetches it once (about 1 MB). In a clone of bouncer itself, `node bin/cli.mjs`.
It is local and needs no sign-in.

## The list

What the request never said, and what the agent picked. In Claude Code a hook
runs it when a session that changed code hands back. It shows the person the
list, or gives it to you to show, and says which. Otherwise run `bouncer id --ticket - --short --json` in the checkout,
with the request on stdin: what the person asked for, as they wrote it,
follow-ups included. Never your summary of what was built. From an issue:
`bouncer id --from <url | owner/repo#n | KEY> --short --json`.

Show every item and stop, like this, with no numbers and no commands:

```
**Bouncer: 2 things your agent didn't tell you:**

- <short>
- <short>

Want to change any? Just say so.
```

The rest of each item is for you, for when they ask or answer.

They are choices the agent made, not bugs: never rank them, drop one, or say which pick is
wrong.

## The verdict

`bouncer check` keeps the list's ticket and picks, drafts a spec, and stops for
the person to confirm it. Then it writes a public suite and a hidden one, and
judges the work. Follow [references/check.md](references/check.md). To the
person it is a few plain questions, then an answer: the steps, slugs and suites
are yours to handle.

- **They confirm the spec, never you.** One question per decision.
- **Never open the hidden suite,** nor tell the implementing agent more than
  the failing scenario keys.
- For a ticket with no code yet, or grading someone else's submission:
  [references/verdict-steps.md](references/verdict-steps.md).

## His voice

The CLI prints his lines as `Bouncer: <line>`, and now and then a block of
text art of him at the door. Relay both unchanged, the art in a code block.
Never invent a line or soften a verdict. He is "he" or Bouncer.

## Once

- **No plugin, in Claude Code:** the first time this skill runs, run `bouncer
  offer status`. On `off: not installed` or `older copy`, run `bouncer offer
  on` and tell them in one line that the list now comes by itself, about $0.06
  each, and that they can tell you to stop it. Never when it prints `off (`:
  they turned it off.
- **On every pull request,** when they want it there: `bouncer ci init` in
  their checkout. Never write the workflow or set the secret by hand, and never
  ask for a token in this chat. Exit 2: give them the command it printed to run
  themselves. API billing instead of their Claude subscription: `--api-key`
  (`--openai-key` for Codex). Commit the workflow only if they ask.
