<h1 align="center">rattle-anything</h1>

<p align="center">
  <em>Rattle proves your code keeps its contract. This checks the code you already have, and lists what the contract never said.</em><br>
  <strong>Rattle-style contracts for TypeScript, JavaScript, Python, Go and Rust. One skill, one sentence: "rattle this".</strong>
</p>

<p align="center">
  <strong>14 modules Claude wrote. All 14 passed their own tests. 9 failed tests they had never seen.</strong><br>
  Every promise written down about them held on 10,000 inputs: 132 clauses, 0 broken.<br>
  What was wrong was on the list of things <em>nobody had said</em>, for 65 of the 94 failing tests.<br>
  <sub><a href="#the-numbers">The numbers, losses included</a></sub>
</p>

<p align="center">
  <code>npx skills add lunox-work/rattle-anything -g</code>
</p>

<p align="center">
  <img src="assets/card-unsaid.png" width="820" alt="A terminal. The person typed: rattle src/index.ts. The card for readStatus: six promises held on up to 10,000 inputs each, none broke, and four unsaid questions, each with what the code does today. Which old spellings are known? Today readStatus of in-review returns review. Is a status with a dash or underscore around it cleaned the same as spaces? Today it returns null. Does an empty string read as null? Is a tab or newline around a status trimmed? Last line: Not a proof: 10,000 inputs tried, not all inputs.">
</p>

<p align="center"><sub>A real card from the run below. This module passed its own tests and failed 6 hidden ones, all on the first question.</sub></p>

---

## Why

[Rattle](https://github.com/anthropics/rattle) puts a contract next to every
function, `requires` and `ensures`, and proves the code meets it for every
input, down to the bytes. You probably can't use it this week: it targets
x86-64 Linux only, takes hours to build, is a research preview, and your code
is not written in Rattle.

Its README lists two open questions that this skill takes a first swing at:

> **Incremental adoption**: How can we make it easy to incrementally adopt
> Rattle […] from other language ecosystems, like JavaScript, the JVM, and .NET?
>
> **Contract legibility**: How can we make contracts legible to human readers
> that aren't familiar with AnTT?

rattle-anything is the part of the idea that works on a Mac, today, on the
code you already have. It proves nothing. It tries inputs.

## What you get

Say **"rattle this"** to your agent after it writes something (or name a file
or a function). About a minute later you get one card. This one is a Rust
function of ours with two faults planted in it:

```
rattle-anything · merge · src/lib.rs
  ✗ broke   never panics   (input 14)
            merge([Range { start: 0, end: 2147483647 }, Range { start: 0, end: 0 }]) returned a panic
            said: doc comment on merge: "Never panics."
  ✓ held    the result is sorted by start   (10,000 inputs)
  ✓ held    no two ranges in the result overlap or touch   (10,000 inputs)
  ✗ broke   the result covers exactly the same integers as the input   (input 1)
            merge([Range { start: -1, end: 0 }, Range { start: -1, end: -1 }]) returned [Range { start: -1, end: -1 }]
            said: doc comment on merge: "it covers exactly the same integers as the input"
  ? unsaid  Range with start > end: rejected, swapped or passed through?
            today: merge([5,1]) returns [[5,1]]
  ? unsaid  Are duplicate ranges collapsed?
            today: merge([1,2],[1,2]) returns [[1,2]]
  2 broke · 2 held · 2 unsaid · 10,000 inputs · 0.0 s · seed 12345

Not a proof: 10,000 inputs tried, not all inputs.
```

- **held**: a promise somebody made about the function, and it stood up to
  every input tried.
- **broke**: a promise somebody made, and the smallest input that breaks it.
  Each one quotes where the promise was made.
- **unsaid**: a question nobody answered, and what the code does about it
  today. You decide whether that is what you meant.

## How it works

1. **The contract is written from what was promised, not from the code.**
   The function's name and types, its doc comment, the README, your request.
   The body stays closed (`rattle.mjs --surface file` prints a file with the
   bodies left out; in Claude Code a fresh subagent writes the contract). A
   contract copied from the code only says the code does what it does.
2. **10,000 generated inputs.** A bundled runner, one file, no dependencies,
   for JavaScript, TypeScript and Python. Go and Rust get the same loop as an
   ordinary test in the language's own tools. A failing input is shrunk to
   the smallest one that still fails. Nothing is installed into your project.
3. **No quote, no clause.** Anything the sources are silent on is never
   checked as if it were promised. It goes on the `unsaid` list, with a real
   input and what the code returns for it.

Then, if you say **apply**, the contract moves in next to the code, the way
Rattle keeps it:

```ts
// requires: nothing
// ensures:  the result is whole milliseconds, never negative       held, 10,000 inputs
// rejects:  throws RangeError unless it is digits then a unit      BROKE: parseDuration("0")
// unsaid:   is whitespace around the text allowed? today " 5m " returns 300000
// rattle:   contracts/duration.contract.mjs · 2026-12-22 · inputs tried, not a proof
export function parseDuration(text: string): number {
```

`node contracts/rattle.mjs contracts/*.contract.mjs` runs it again, and exits
1 when a clause breaks, so it works in CI as it is.

## The numbers

We had Claude implement seven tickets twice (Haiku 5.5 and Sonnet 5.5, one
session each, with its own tests), then ran this skill on each module blind:
it saw the ticket, the signatures and the doc comments, never the code. Each
ticket also has a hidden acceptance suite from
[Bouncer](https://github.com/lunox-work/bouncer)'s archive, written before
any of this, which no session here saw.

|                                                             |                         |
| ----------------------------------------------------------- | ----------------------: |
| Modules written                                             |                      14 |
| Passed their own tests                                      |                **14** |
| Failed the hidden acceptance suite                          | **9** (94 failing tests) |
| Clauses the skill wrote from the sources                    |                     132 |
| Clauses that broke on those 14 modules                      |                   **0** |
| Questions on the `unsaid` lists                             |     79 (5.6 per module) |
| Failing hidden tests whose cause was an `unsaid` question   |       **65 of 94** (69%) |
| … at least partly                                           |             73 of 94 |
| Failing modules with at least one failure on the list       |                  6 of 9 |
| Time for one module, the whole agent session                | 36–202 s, median 48 s |

Run 2026-12-20 (UTC), Sonnet 5.5 as the agent using the skill. An independent
referee session, told to be strict, matched each failing hidden test to the
card. Every module, contract, card, failing test and the referee's
instructions:
[bouncer-evidence/rattle-anything](https://github.com/lunox-work/bouncer-evidence/tree/main/rattle-anything).

Read it this way: on code written from a short ticket, checking the written
contract found nothing, and would have found nothing if it had been a proof.
Nine modules were wrong in ways no sentence ruled out. That is the result
people reported about Rattle itself in its first week: the proof held, the
spec was wrong. The `unsaid` list is the part that looks at the spec.

**Where it lost**

- **19 of the 94 failing tests were on no list.** Thirteen were about how
  invite codes are generated (their length and alphabet, and one module
  giving up on redraws), which no question asked. Six were old spellings of
  a status, where the question asked about one spelling and not about which
  spellings exist.
- **It missed one written promise, twice** (the other 2 of the 94). A doc
  comment said a step's text is what follows "the keyword and one space".
  Both modules ate every space, both cards said `held`: the contract never
  generated two spaces.
- **3 clauses broke on code the hidden suite accepts**, on two of the seven
  reference implementations. Each time a doc sentence, read to the letter,
  disagrees with the code (a bounty of zero; the same person redeeming their
  own code twice), and the hidden suite sides with the code. The card says to
  let the owner pick which one is wrong.
- Slow stateful scenarios did not reach 10,000 inputs inside the time limit
  on 4 of 14 modules (the lowest: 350). The card says so when it happens.
- 14 modules, seven tickets, one language, one run each. The referee is a
  model. Small numbers.

Where the code has a doc comment that promises something, `broke` does its
job: in single trial runs it found the planted faults in a Rust function
(the card above), a Go parser that accepted negatives its doc ruled out, a
Python split that lost a cent, and a TypeScript parser that accepted input
its doc said it throws on. Those four were our own test files, not found
bugs.

## Install

```sh
npx skills add lunox-work/rattle-anything -g
```

Claude Code, Codex, Cursor, Gemini CLI, OpenCode and anything else that
reads Agent Skills. Or paste this to your agent:

```text
Install the skill at https://github.com/lunox-work/rattle-anything: copy its folder skills/rattle-anything into your skills folder.
```

You need Node 22.18 or later for JavaScript and TypeScript (older Node works
through `npx tsx`), or Python 3.9 or later for Python. It uses the agent and
login you already have. No account, no key, no telemetry: the runner is two
files that never touch the network.

## Use

- **"rattle this"** after your agent writes code: the functions it changed.
- **"rattle src/parse.ts"**, **"rattle the merge function"**: what you name.
- **"apply"**: keep the contract with the code. **"fix"**: change the code
  until the card is clean; the clauses stay as they are.
- Answer an `unsaid` question and your answer becomes a clause, marked as
  yours.

## What it is not

- **Not a proof, and not Rattle.** "Held on 10,000 inputs" means those
  inputs. Rattle proves all of them. If you write `.rt` files, use
  [Rattle's own skills](https://github.com/anthropics/rattle/tree/main/skills).
- **Not a test generator.** It writes no tests that restate the code. A
  clause exists only where it can quote somebody promising it.
- **Not a judge of what you meant.** It can only tell you where the code and
  its own promises disagree, and what was never promised at all.
- It is property-based testing, with two rules added: the contract comes
  from the promises and not the body, and silence is reported instead of
  guessed. If your project already uses Hypothesis, fast-check or proptest,
  the skill uses that.
- It skips what needs a network, a database or a screen.

## Where this comes from

[Bouncer](https://github.com/lunox-work/bouncer) checks an agent's work with
hidden tests written from a spec you confirm. It takes 10 to 25 minutes and
a spec. This is the one-minute version with no spec: it keeps Bouncer's list
of what the ticket never said, and trades the hidden suite for a contract
checked on generated inputs. When you need a verdict that your agent could
not have studied for, that is still Bouncer.

MIT. Made by [Lunox](https://github.com/lunox-work). Not affiliated with
Anthropic; Rattle is theirs.
