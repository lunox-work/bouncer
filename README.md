<p align="center">
  <img src="assets/mark.png" width="160" alt="Bouncer: a huge, heavyset bald man in a black suit, black shades, arms crossed, an earpiece with a coiled tube running into his collar">
</p>

<h1 align="center">Bouncer</h1>

<p align="center">
  <strong>AI writes the code. You get the final say.</strong>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@lunox-work/bouncer"><img src="https://img.shields.io/npm/v/@lunox-work/bouncer?style=flat-square&color=111111&label=npm" alt="npm version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-111111?style=flat-square" alt="MIT license"></a>
</p>

Your coding agent makes a lot of small choices, and doesn't mention all of them.
Bouncer lists the ones it left out, so you can change what you don't like.

<p align="center">
  <img src="assets/demo.webp" width="880" alt="Animated drawing of a chat with Claude Code. Someone types: add a checkout function that adds up the cart and takes a discount code. Claude works, its token count ticking up to 1.8k, and says it added checkout(). Then Bouncer, a huge bald man in a black suit and shades, steps in beside the window, and his list appears. Bouncer: 4 things your agent didn't tell you. Extra spaces before or after a code are ignored. A blank code is treated as if no code was given. An empty cart costs 0. Anything that isn't a list of items gives an error. Want to change any? Just say so. The person replies: don't let people check out with an empty cart. Claude fixes it in 315 tokens and says: Done. An empty cart can't be checked out anymore. Bouncer nods.">
</p>

<p align="center"><sub>Drawn from a <a href="https://github.com/lunox-work/bouncer-evidence/blob/main/short-list.json">real session</a> with Claude Sonnet on 2026-12-31, shortened.</sub></p>

## Get started

For Claude Code, run this in your terminal:

```sh
npx @lunox-work/bouncer on
```

Start a new session and work like you always do. There are no commands to learn.

Using Codex, Cursor or something else? See [INSTALL.md](INSTALL.md).

## Good to know

- **It shows up by itself** when Claude changes code, and skips tiny changes.
  Nothing you want to change? Just carry on.
- **Each list costs about 6 cents** and takes about 20 seconds, on the Claude
  account you already use.
- **Your code goes only to that account.** Bouncer collects nothing
  ([privacy](PRIVACY.md)).
- **To turn it off,** tell Claude, or run `npx @lunox-work/bouncer off`.
- **Want proof that the code works?** Ask for it. Bouncer can test it with tests
  your agent never sees ([how that works](docs/VERDICT.md)).

## More

[Install](INSTALL.md) · [Reference](docs/REFERENCE.md) · [Test results](docs/RESULTS.md) · [For coding agents](AGENTS.md) · [MIT license](LICENSE)
