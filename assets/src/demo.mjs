// Draws the README's animation (assets/demo.webp): Bouncer at work in Claude
// Code's terminal, drawn as a recorded session looked there (2.1.332): the
// line while it checks, "Stop says:" and the list in grey under an orange
// heading. The words are from a session with Claude Sonnet on 2026-12-31, in
// an empty repository: the two prompts, the four lines of the list and the
// token counts are its own, the seconds are its 22 at work and 23 checking,
// the agent's two messages are cut short. The zoom
// and the light on the line being answered are ours.
// Needs Playwright and img2webp (libwebp):
//   PLAYWRIGHT=<dir containing node_modules/playwright> node assets/src/demo.mjs [--at <ms>[,<ms>] <folder>]
// --at saves those moments as PNGs instead, to look at.
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(path.join(process.env.PLAYWRIGHT ?? process.cwd(), "package.json"))("playwright");
const data = (file, type) => `data:${type};base64,${readFileSync(path.join(here, file)).toString("base64")}`;
const font = (family, file, weight) => `@font-face{font-family:"${family}";font-weight:${weight};src:url("${data(`fonts/${file}.woff2`, "font/woff2")}")}`;

const W = 1280, H = 800, STEP = 1000 / 30, END = 21_600;
const ASK = "add a checkout function that adds up the cart and takes a discount code";
const REPLY = "don't let people check out with an empty cart";
const ITEMS = ["Extra spaces before or after a code are ignored.", "A blank code is treated as if no code was given.", "An empty cart costs 0.", "Anything that isn't a list of items gives an error."];
const PICK = 2; // the one they answer

// When each part comes, in ms.
const T = { type: 600, sent: 3500, work: 3750, said: 6300, check: 6900, list: 8700, item: 330, close: 10_500, reply: 13_300, replied: 15_500, work2: 15_750, said2: 17_500 };
// The tokens and seconds are the session's own.
const WORK = [{ from: T.work, to: T.said, tokens: 1788, seconds: 22 }, { from: T.work2, to: T.said2, tokens: 315, seconds: 6 }];

const html = `<!doctype html><meta charset="utf-8"><style>
${font("DM Mono", "dm-mono-latin-400-normal", 400)}${font("DM Mono", "dm-mono-latin-500-normal", 500)}${font("DM Sans", "dm-sans-latin-500-normal", 500)}
*{box-sizing:border-box;margin:0}
html,body{background:transparent}
body{width:${W}px;height:${H}px;overflow:hidden;font:400 23px/36px "DM Mono";color:#f2f0ea}
.win{position:absolute;inset:0;background:#1a1a19;border-radius:18px;overflow:hidden;border:1.5px solid #3b3a37}
.bar{position:absolute;left:0;right:0;top:0;height:46px;background:#262624;border-bottom:1.5px solid #33322f;display:flex;align-items:center;justify-content:center;font:500 17px "DM Sans";color:#a8a49a;z-index:3}
.bar i{position:absolute;top:16px;width:13px;height:13px;border-radius:50%}
.stage{position:absolute;left:0;right:0;top:46px;bottom:0;transform-origin:0 0}
.view{position:absolute;left:0;right:0;top:0;bottom:142px;overflow:hidden}
.flow{position:absolute;left:44px;right:44px;top:0;padding:26px 0 14px}
.head{display:flex;gap:20px;align-items:center;margin-bottom:26px;line-height:32px;color:#8d8980}
.head b{font-weight:500;color:#f2f0ea}
.you{background:#32312e;border-radius:6px;margin:0 -14px 22px;padding:5px 14px;white-space:pre}
.you s,.in s{text-decoration:none;color:#8d8980}
.row{position:relative;padding-left:30px;margin-bottom:22px}
.row>u{position:absolute;left:2px;top:12.5px;width:12px;height:12px;border-radius:50%;background:#f2f0ea}
.row tt{font:inherit;color:#b1b9f9}
.row h2{font:500 23px/36px "DM Mono";margin-bottom:14px}
.row li{list-style:none;position:relative;padding:1px 12px 1px 26px;margin-left:-4px;width:fit-content;border-radius:7px}
.row li:before{content:"-";position:absolute;left:4px}
.row p{margin-top:14px}
.list{margin-top:-22px;color:#a8a8a8}
.list>u{all:unset;position:absolute;left:4px;top:-1px;font:400 21px/36px Menlo}
.list h2{color:#d7875f;margin-bottom:14px}
.done{color:#a8a8a8;margin-bottom:22px;white-space:pre}
.done b{display:inline-block;width:30px;font:400 25px/36px Menlo}
.spin{position:absolute;left:44px;white-space:pre;color:#d97757}
.spin b{display:inline-block;width:30px;font:400 25px/36px Menlo}
.spin em{font-style:normal;color:#8d8980}
.spin i{font-style:normal;color:#d5d1c7}
.foot{position:absolute;left:0;right:0;bottom:0;height:142px;background:#1a1a19}
.in{position:absolute;left:0;right:0;top:20px;height:66px;border:solid #55534d;border-width:1.5px 0;padding:14px 44px;white-space:pre}
.in u{display:inline-block;width:12px;height:27px;background:#f2f0ea;vertical-align:-5px}
.mode{position:absolute;left:44px;top:96px;font-size:19px;color:#af87ff}
.mode em{font-style:normal;color:#8d8980}
</style><body><div class="win">
<div class="bar">${[["#ed6a5e", 18], ["#f4bf4f", 40], ["#61c554", 62]].map(([c, x]) => `<i style="background:${c};left:${x}px"></i>`).join("")}shop — claude</div>
<div class="stage"><div class="view"><div class="flow">
<div class="head">${mascot()}<div><b>Claude Code</b><br>~/shop</div></div>
<div class="you" data-at="${T.sent}"><s>❯ </s>${ASK}</div>
<div class="row dim" data-at="${T.said}"><u></u>I added <tt>checkout()</tt> in <tt>checkout.js</tt>.</div>
<div class="row list" data-at="${T.list}"><u>⎿</u>Stop says:<h2>Bouncer: 4 things your agent didn't tell you:</h2>${ITEMS.map((s, i) => `<li data-at="${T.list + 300 + i * T.item}" data-item="${i}">${s}</li>`).join("")}<p data-at="${T.close}">Want to change any? Just say so.</p></div>
<div class="done" data-at="${T.close + 250}"><b>✻︎</b>Worked for 45s</div>
<div class="you" data-at="${T.replied}"><s>❯ </s>${REPLY}</div>
<div class="row" data-at="${T.said2}"><u></u>Done. An empty cart can't be checked out anymore.</div>
</div><div class="spin"><b></b><span></span></div></div>
<div class="foot"><div class="in"><s>❯ </s><span id="in"></span></div><div class="mode">⏵⏵ accept edits on <em>(shift+tab to cycle)</em></div></div>
</div></div>`;

/** Claude Code's own little figure, as its terminal draws it. */
function mascot() {
  const rows = ["  ########  ", "  # #### #  ", "############", "  ########  ", "   # ## #   "];
  const px = rows.flatMap((row, y) => [...row].map((c, x) => (c === "#" ? `<rect x="${x * 7}" y="${y * 12}" width="7.3" height="12.3"/>` : ""))).join("");
  return `<svg width="84" height="60" viewBox="0 0 84 60" fill="#d97757">${px}</svg>`;
}

/** When each letter is typed: quicker inside a word, a breath after it. The same every time. */
function strokes(text, from, to) {
  let seed = 7;
  const gaps = [...text].map((c) => ((seed = (seed * 16807) % 2147483647), 0.55 + (seed % 1000) / 1100 + (c === " " ? 0.75 : 0)));
  const all = gaps.reduce((a, b) => a + b, 0);
  let at = from;
  return gaps.map((g) => (at += (g / all) * (to - from)));
}
const TYPED = { ask: strokes(ASK, T.type, T.sent - 380), reply: strokes(REPLY, T.reply, T.replied - 380) };

/** In the page: draws moment `t`. Everything is laid out from the start, so only opacity, text and offsets change. */
function draw({ t, T, ASK, REPLY, END, WORK, TYPED, PICK }) {
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const smooth = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
  const settle = (p) => 1 - (1 - p) ** 4;
  const span = (from, ms) => clamp((t - from) / ms);
  const $ = (s) => document.querySelector(s);
  const kids = [...document.querySelectorAll(".flow > *")];
  for (const el of document.querySelectorAll("[data-at]")) {
    const p = span(el.dataset.at, 320);
    el.style.opacity = settle(p);
    el.style.transform = p < 1 ? `translateY(${((1 - settle(p)) * 14).toFixed(2)}px)` : "";
  }

  // What they are typing, and the block cursor, which only blinks at rest.
  const line = t < T.sent ? [ASK, TYPED.ask] : t < T.replied ? [REPLY, TYPED.reply] : ["", []];
  const n = line[1].filter((at) => at <= t).length;
  const typing = n > 0 && t - line[1][n - 1] < 400;
  $("#in").innerHTML = `${line[0].slice(0, n)}<u style="opacity:${typing || Math.floor(t / 530) % 2 === 0 ? 1 : 0}"></u>`;

  // While they answer, the line they answer stays lit and the rest steps back.
  const focus = smooth(span(T.reply - 500, 400)) * (1 - smooth(span(T.replied, 400)));
  for (const li of document.querySelectorAll("[data-item]")) {
    const mine = Number(li.dataset.item) === PICK;
    if (mine) li.style.color = `rgb(${[168 + 74 * focus, 168 + 72 * focus, 168 + 66 * focus].map(Math.round)})`;
    li.style.background = mine ? `rgba(217,119,87,${(0.34 * focus).toFixed(3)})` : "";
    if (!mine) li.style.opacity = Math.min(Number(li.style.opacity), 1 - 0.55 * focus);
  }

  // The chat moves up to make room for the newest part.
  const view = $(".view").clientHeight;
  const bottom = (el) => el.offsetTop + el.offsetHeight + 22;
  let y = 0;
  let end = bottom(kids[0]);
  const reach = (to, at) => { y += (Math.max(y, to - view) - y) * smooth(span(at - 60, 460)); };
  for (const el of kids) {
    if (!el.dataset.at) continue;
    reach(bottom(el), Number(el.dataset.at));
    if (t >= el.dataset.at) end = bottom(el);
  }
  $(".flow").style.transform = `translateY(${-y.toFixed(2)}px)`;

  // The spinner: its glyph turns, tokens and seconds count up.
  const work = WORK.find((w) => t >= w.from && t < w.to);
  const check = t >= T.check && t < T.list;
  const spin = $(".spin");
  spin.style.opacity = work ? settle(span(work.from, 200)) : check ? settle(span(T.check, 200)) : 0;
  if (work || check) {
    spin.style.top = `${(end - y).toFixed(2)}px`;
    const turn = [..."·✢✳✶✻✽✻✶✳✢"];
    $(".spin b").textContent = `${turn[Math.floor(t / 110) % turn.length]}\uFE0E`;
    if (work) {
      const p = clamp((Math.floor(t / 66) * 66 - work.from) / (work.to - work.from - 150));
      const tokens = Math.round(p ** 1.3 * work.tokens);
      $(".spin span").innerHTML = `Working… <em>(${Math.max(1, Math.round(p * work.seconds))}s · ↓ ${tokens < 1000 ? tokens : `${(tokens / 1000).toFixed(1)}k`} tokens)</em>`;
    } else $(".spin span").innerHTML = `Working… <em>(<i>Bouncer is checking what your agent didn't tell you…</i> · ${22 + Math.floor(span(T.check, T.list - T.check) * 23)}s)</em>`;
  }

  // A slow push in on the list, and back out as the answer is sent.
  const zoom = smooth(span(T.list - 100, 1100)) * (1 - smooth(span(T.replied - 100, 900)));
  $(".stage").style.transform = `scale(${(1 + 0.13 * zoom).toFixed(4)})`;
  $(".stage").style.transformOrigin = "0 100%";
  const out = smooth(span(END - 350, 350));
  $(".flow").style.opacity = 1 - out;
}

const args = process.argv.slice(2);
const stills = args[0] === "--at" ? args[1].split(",").map(Number) : null;
const browser = await chromium.launch();
const open = async () => {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  return page;
};
const shoot = async (page, t) => {
  await page.evaluate(draw, { t, T, ASK, REPLY, END, WORK, TYPED, PICK });
  return page.screenshot({ type: "png", omitBackground: true });
};
if (stills) {
  const page = await open();
  for (const t of stills) writeFileSync(path.join(args[2], `${t}.png`), await shoot(page, t));
  await browser.close();
} else {
  const count = Math.round(END / STEP);
  const shots = new Array(count);
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    const page = await open();
    while (next < count) { const i = next++; shots[i] = await shoot(page, i * STEP); }
  }));
  await browser.close();
  const dir = mkdtempSync(path.join(tmpdir(), "bouncer-demo-"));
  const frames = [];
  shots.forEach((png, i) => {
    const hash = createHash("sha256").update(png).digest("hex");
    const ms = Math.round((i + 1) * STEP) - Math.round(i * STEP);
    if (frames.at(-1)?.hash === hash) frames.at(-1).ms += ms;
    else { const file = path.join(dir, `${i}.png`); writeFileSync(file, png); frames.push({ hash, file, ms }); }
  });
  const to = path.join(here, "..", "demo.webp");
  const list = path.join(dir, "frames.txt");
  writeFileSync(list, ["-loop 0 -min_size", ...frames.map((f) => `-lossless -m 4 -d ${f.ms} ${f.file}`), `-o ${to}`].join("\n"));
  const made = spawnSync("img2webp", [list], { encoding: "utf8" });
  rmSync(dir, { recursive: true });
  if (made.status !== 0) throw new Error(made.stderr || String(made.error));
  console.log(`assets/demo.webp: ${frames.length} frames, ${(END / 1000).toFixed(1)} s`);
}
