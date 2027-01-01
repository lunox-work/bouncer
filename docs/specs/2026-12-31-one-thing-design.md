# One thing: what your agent decided

Status: built on 2026-12-31, not released. Follows
[the hook does the check](2026-12-31-simple-hook-design.md).

## Why

The README sold two products, a list of decisions and a verdict from hidden
tests, in 217 lines. Each item on the list was a question, an answer and an
alternative to read. Installing took two prompts and a plugin. Someone who sees
Bouncer once should get it in one line and have it with one more.

## What changes

1. **One promise.** The README is one screen about the list. The verdict moves
   to `docs/VERDICT.md` and works as before.
2. **One short line an item.** `bouncer id --short` asks for the pick as what
   happens, in one plain sentence, as you would say it to a friend who does not code:
   "Shipping is never added to the total". The agent still gets the question and the usual
   alternative behind each line. The
   heading is "4 things your agent didn't tell you".
3. **One command.** `npx @lunox-work/bouncer on` stands alone: the text the
   agent is handed says how to stop the lists and how to get a verdict, so it
   needs no skill.

4. **In a terminal the hook shows the list itself.** Seen in a real terminal
   (Claude Code 2.1.332), the list the agent was handed came out twice: first
   under "Stop hook says:", with every instruction meant for the agent, then
   as the agent's message. `suppressOutput` does not hide it. Now the list is
   the hook's `systemMessage`, with an orange heading, and the agent gets what
   is behind it with the person's next message, through UserPromptSubmit, which
   prints nothing. That also saves the turn in which the agent repeated it.

## Decisions

- **The IDEs and the desktop app keep the old way.** There a `systemMessage`
  has "Stop says:" before every line, and what the agent is handed is not in
  the stream they draw from. Told apart by `CLAUDE_CODE_ENTRYPOINT`.

- **Plain words, no concept.** "Decisions", then "guesses", and counts of how
  many were told, were tried and dropped: a reader had to work them out. The
  README follows VibeWise and Council: a short slogan, one sentence on what it
  is, how to get it, then an example from an app anyone can picture.
- **All the untold picks are shown, never a "top three".** Ranking them did no
  better than chance.
- **A copied hook runs the newest version** and is then brought up to date by
  it (`bin/hook-copy.mjs`), since no plugin update reaches it. An update never
  makes a copy where there is none. The plugin's hook keeps its own version.
- **Told means told since the person's last message,** not only in the agent's
  last one.
- **It is slower.** On one small change the session took 11 and 13 s without
  the new fields, and 17 to 27 s with both. With the final wording, six lists
  took 15 to 25 s (`short-list.json` in bouncer-evidence). A check past 100 s still says
  nothing.
