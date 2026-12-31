# The hook does the check

Status: built on 2026-12-31.
Since then: [one thing](2026-12-31-one-thing-design.md) made each item one short
line, gave the check what the agent wrote since the last message, and has the hook
show the list itself in a terminal, where the agent's copy came with its
instructions in view.

## Why

In 0.8.7 the Stop hook asked the agent to run the ID check: quote the person's
request, run `npx ... bouncer id`, copy the list out. That call can stop for a
permission prompt, the agent can reword the request, and the list ended
without saying how to answer it. There was also a lot to learn first: five
hook settings, over twenty commands and a 13 KB skill. VibeWise
(nykooi1/vibe-wise) is one command and a silent hook with no settings; Council
(chaseai-yt/council) is one skill spoken to in plain words.

## What changes

1. **The hook runs the check.** It takes the person's own words from the
   session's transcript (their messages and their answers to the agent's
   questions, nothing the agent wrote), finds the checkout from the files the
   agent edited, and runs `bouncer id --json` at this version. The agent gets
   the finished list and shows it. Same cost and same moments as before.
2. **Nothing to learn.** The person prompts as they always do. The list has no
   numbers and no commands: each item is a question, what the agent did and the
   alternative, and it ends "Want any of these different? Just say so." They
   answer in their own words or carry on. The first list on a machine also
   says where it comes from and that they can tell the agent to stop it.
3. **Commands are the agent's.** The skill maps what a person would say anyway
   to a command and never teaches one. In a terminal, `bouncer on` and `bouncer
   off` are short names, `bouncer help` shows four commands and `bouncer help
   --all` the rest.
4. **A one-page skill.** The steps of a verdict move to `references/verdict-steps.md`.

## Decisions

- **The agent shows the list, not the hook.** A Stop hook's `systemMessage`
  reaches the person with `Stop says:` before every line (Claude Code
  2.1.332). `additionalContext` continues the turn, so the agent shows the
  list and knows it when the person answers. `decision: "block"` does the same but
  also raises a hook error notice; only `ask` still uses it.
- **A check that fails says nothing** and is not tried again until the next
  large change. `bouncer offer status` says what went wrong last.
- **An empty list costs no model turn:** one line from the hook.
- **What the agent already said is left out.** In both trial runs its own
  message named several picks and the list repeated them below. The ID session
  gets that message (`bouncer id --told`) and marks each pick it plainly names;
  when unsure it doesn't. Checked by hand on three small tasks (Sonnet 5.5,
  2026-12-31, five lists): the 26 picks it marked were all in the message, one
  of them loosely; with the message "Done." it marked 0 of 32. The hook hides the marked ones. The kept list stays
  whole for a verdict, and nothing is ranked.
- **Under 10 changed lines in a session, no list yet.** On 160 local sessions
  the hook would have fired in, 32 first did below that. Small changes add up.
- **npx runs from Bouncer's own folder,** not the checkout: no one approves
  this call, and a project's `.npmrc` could point it at another registry.
- **The plugin stays `bouncer-verify`:** the Claude plugin directory holds
  `bouncer` for another publisher.

## Not covered

A decision the person approved by answering "yes" to a message of the agent's
is not in their own words, so it can come up in the list.
