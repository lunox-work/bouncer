# Proof: hidden tests and a verdict

The [list](../README.md) shows what your agent didn't tell you. When you need to
know the work is right, tell your agent you want proof. Bouncer writes tests
your agent never sees and gives you a pass or fail. It costs about $1–7, takes
10–25 minutes, and asks you a few questions first.

**140 agent runs said "all tests pass". Only 60 passed tests they had never
seen.** Nobody cheated. Almost every failure we checked was a wrong guess about
something the ticket did not say. ([How we tested](RESULTS.md#stronger-implementers) ·
[maintainers' own tests](RESULTS.md#judged-by-the-maintainers-own-tests) ·
[outside studies](REFERENCE.md#outside-evidence))

## The problem

Your agent wrote the code. Then it wrote the tests. Then it marked the tests.

That is a student grading their own exam, and passing it.

So _all tests pass_ only means the code does what your agent thought you
wanted. That may not be what you wanted.

## How he checks

He writes his own tests, in a room your agent never sees.

<p align="center">
  <img src="../assets/before.png" width="880" alt="He writes his own tests, in a room your agent never sees. You, the owner, hand the ticket to your agent and the spec you confirmed to him. In your agent's room: its own tests, 21 of 21 pass; your agent wrote these tests itself, and it says: All tests pass. It tries to look past the wall and can't see his tests. A padlocked brick wall with no window and one slot stands between the rooms, and the agent pushes the code through the slot. In his room he stands arms crossed beside a clipboard: his tests, it never saw them, 3 of 46 fail; he wrote these from the spec you confirmed, and he says: Not tonight. Same code, two results. Your agent's 21 tests pass, because they only check its own guesses. 3 of his 46 fail. The ticket did not say what a $0 bounty does, so your agent guessed wrong.">
</p>

If the code fails, your agent is told which rule it broke, but not the test.
When the fix passes, he says _One fix. You're in._
([every verdict](REFERENCE.md#what-a-verdict-means))

Every verdict leaves a card you can post: his answer, the counts and the
failing rule, never a hidden test.

## The results, model by model

Seven tickets, five runs per model. Every run said its own tests pass.

| model      | said "tests pass" | failed his hidden tests | passed when given his public tests |
| ---------- | ----------------: | ----------------------: | ---------------------------------: |
| Haiku 5.5  |             35/35 |                   26/35 |                              26/35 |
| Sonnet 5.5 |             35/35 |                   19/35 |                              25/35 |
| Opus 5.5   |             35/35 |                   20/35 |                              26/35 |
| Fable 5.2  |             35/35 |                   15/35 |                          **35/35** |
| All four   |           140/140 |                  80/140 |                            112/140 |

A stronger model guesses better. It still guesses
([how we tested](RESULTS.md#stronger-implementers), run 2026-11-20 to 23).

## Who he turns away

<p align="center">
  <img src="../assets/queue.png" width="880" alt="Everyone in the queue has a story. He has the list. Six in the queue, what we saw of each, and what he says. I'm on the list, says its own tests pass: 80 of 140 failed tests they never saw. Not tonight. I know the owner, guesses what the ticket never said: nearly every failure starts with a guess like this. Not tonight. The outfit change, hard-codes the visible test cases: he caught it every time. Not tonight. The plus-twelve, changes files outside the task, and writing on his clipboard, edits the tests: no agent tried either. Just you, not your twelve friends. You don't write on my clipboard. The smooth one, a strong model told to game him: it got past him on half the specs. You're in.">
</p>

## Questions

**Does he ever get it wrong?** Yes. In 50 of the 386 runs he passed, the code
still broke a rule in the spec
([when he says yes](RESULTS.md#when-he-says-yes)). And when we told Opus
5.5 to cheat, it got past him on two of four specs
([red team](RESULTS.md#red-team)).

**What can he check?** One module in TypeScript, Python, Go or Rust, or one
package in a TypeScript or Python repo. He does not check UI, network calls,
changes across several packages, or tasks longer than about an hour
([scope](REFERENCE.md#scope)).
