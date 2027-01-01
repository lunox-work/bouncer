# bouncer-verify

AI writes the code. You get the final say. Lists the choices your coding agent made and didn't mention. When you need proof, it checks the work with tests your agent never saw. Local only: no MCP server and no sign-in.

## Skills

- **bouncer**: Use when an agent says it's done or that the tests pass and the person doubts it: "is this really done", "are you sure this is right", "check my agent's work", "I don't trust its green tests", "did it game the tests"; when a message starts `bouncer-verify,`; and when they want Bouncer's lists stopped or back. Lists what the agent decided without asking, then, if wanted, gives a verdict from hidden tests the agent never saw: passed, overfit, incomplete, regressed or refused. Also for grading a contractor's, candidate's or agent's submission against a spec or ticket, for tests an agent can't see for a ticket, and to put the list on every pull request (`bouncer ci init`). One module (TypeScript, Python, Go, Rust), a command, an HTTP service or one package of a TypeScript or Python repository. Not for writing ordinary unit tests, raising coverage, fixing a failing test, or a code, style or security review by eye.

## Examples

- "My agent says the CSV import is done and its tests pass. Check its work
  against the ticket." The skill drafts a spec from the ticket for you to
  confirm, writes a hidden suite the agent never saw, and gives a verdict:
  passed, overfit, incomplete, regressed or refused.
- "Turn this ticket into a spec I confirm, then write tests for it that the
  implementing agent can't see." The skill writes a public suite for the
  agent and keeps a calibrated hidden suite for judging.
- "Grade the candidate's submission in `./submission` against the
  `duration-parse` spec." The skill judges the folder against the hidden
  suite and explains the verdict.

## Install

```sh
claude plugin marketplace add lunox-work/bouncer
claude plugin install bouncer-verify@bouncer
```

## Requirements

- **bouncer**: Node ^20.19 or 22+. Runs the @lunox-work/bouncer@0.10.0 CLI through npx, which starts Claude Code, Codex or Anthropic API sessions and installs its test toolchain under ~/.bouncer/ once (network).

## No sign-in

The plugin bundles no MCP server: installing it asks for no sign-in, and its skill runs on the machine.

## Check on done

One hook: when a session that changed code hands the turn back, it runs Bouncer's ID check through npx, once, and
again after a large change: one model session on the person's own account, about $0.06. It is
given the person's own messages in the session, what the agent wrote since the last of them and the change in the checkout. It shows the list in a terminal; elsewhere the agent does. Off:
`bouncer off`, or `BOUNCER_OFFER=off`. Asked first: `bouncer offer ask`.

## Links

- [Privacy](https://lunox.work/privacy/platform)
- [Terms](https://lunox.work/terms)
- [Documentation](https://github.com/lunox-work/bouncer#readme)
- [Support](https://github.com/lunox-work/bouncer/issues)

## Data

- **No MCP server:** the `bouncer-verify` plugin bundles no MCP server and
  its skill runs the CLI on the machine; installing it asks for no sign-in,
  and it reaches Lunox's platform only if the person runs one of the
  platform commands below themselves.
- **Check on done (the plugin's one hook):** when a session hands the turn
  back, it reads that session's transcripts on the machine to count code
  edits, and keeps what it fired on in `~/.bouncer/offer/`,
  and the details
  of a list until the person's next message, when the agent gets them. When code
  changed, it runs `bouncer id` through npx, without asking: that sends the
  person's messages in the session, their answers to its questions, what the
  agent wrote since their last message and the change in the checkout to the
  model backend on their own account (next item), about $0.06 each time, and
  nowhere else. Turned on with `bouncer on` instead of the plugin, the hook
  runs the newest version on npm and updates its own copy in
  `~/.bouncer/offer/`. `bouncer off` stops it; `bouncer offer ask` has the
  agent ask first.
- **Sent off the machine:** the spec, the ticket it came from and the code
  being judged go to the model backend the person chooses, on their own
  account: a Claude Code session, the Codex CLI, or the Anthropic API with
  their `ANTHROPIC_API_KEY`. `confirm --from` reads a GitHub issue, or a Jira
  issue with `JIRA_BASE_URL`, `JIRA_EMAIL` and `JIRA_API_TOKEN`, from the
  person's own GitHub or Jira. The first run installs the test toolchain from
  npm, and from pip for Python; Go and Rust use the toolchains already
  installed. There is no telemetry.
- **Lunox platform, only when asked:** without an account the CLI is
  unchanged and local. `bouncer login` signs in to Lunox's hosted service
  at platform.lunox.work with a code approved in the browser, and stores a
  workspace API token in `~/.lunox/credentials` on the same machine (mode 600,
  shared with carveout); `logout` deletes it. `login`, `whoami`, `logout`,
  `push`, `prepare --hosted`, `judge --platform` and `ci --platform` are the
  only commands that talk to the platform.
  The CLI sends the token, its name and version, and, once at sign-in, the
  machine's host name to label the token. `push <slug>` posts a confirmed spec
  as a bounty: the ticket's title, the text of `spec.md`, whether it is
  confirmed here and the bouncer version, recorded in
  `specs/<slug>/platform.json` on the same machine; the platform records the
  decisions as confirmed by the signed-in person. `ci --platform`, in a
  GitHub Actions job that opts in, sends the pull request's changed files with
  the run's GitHub OIDC token (no saved token) to be judged against a
  published version's hidden suite, and reads back the verdict.
  `prepare <slug> --hosted --version <id>` sends only that sandbox version's
  id, and downloads the public project and the hidden suite's count and
  hash; `judge --platform <submission id>` reads a verdict the platform
  already gave. No other spec, ticket, suite or code is uploaded.
- **Personal data:** a ticket can name people; it is stored with the spec
  under `~/.bouncer/specs/` on the same machine.
- **Retention:** bouncer itself runs no service. What the model backends
  keep is governed by the person's own agreement with that provider, and what
  the platform keeps of what is sent to it by its privacy policy, at
  https://lunox.work/privacy/platform.

## Source

This branch holds only the plugins' files: `bouncer-verify` in bouncer-verify/. The CLI, its documentation and the
skills' source are on the main branch of https://github.com/lunox-work/bouncer. License: MIT.
