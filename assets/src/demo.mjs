// Draws the README's animation (assets/demo.webp): Bouncer at work in a coding
// agent's chat. A drawing of a real session, shortened (Claude Sonnet,
// 2026-12-31, in an empty repository): the two prompts, the four lines of the
// list and the lines of code are that session's own words; the agent's two
// messages are cut short, and Bouncer standing by the window is ours.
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

const W = 1280, H = 800, STEP = 1000 / 30, END = 22_400;
const ASK = "add a checkout function that adds up the cart and takes a discount code";
const REPLY = "don't let people check out with an empty cart";
const SPARK = "M4.709 15.955l4.72-2.647.08-.23-.08-.128H9.2l-.79-.048-2.698-.073-2.339-.097-2.266-.122-.571-.121L0 11.784l.055-.352.48-.321.686.06 1.52.103 2.278.158 1.652.097 2.449.255h.389l.055-.157-.134-.098-.103-.097-2.358-1.596-2.552-1.688-1.336-.972-.724-.491-.364-.462-.158-1.008.656-.722.881.06.225.061.893.686 1.908 1.476 2.491 1.833.365.304.145-.103.019-.073-.164-.274-1.355-2.446-1.446-2.49-.644-1.032-.17-.619a2.97 2.97 0 01-.104-.729L6.283.134 6.696 0l.996.134.42.364.62 1.414 1.002 2.229 1.555 3.03.456.898.243.832.091.255h.158V9.01l.128-1.706.237-2.095.23-2.695.08-.76.376-.91.747-.492.584.28.48.685-.067.444-.286 1.851-.559 2.903-.364 1.942h.212l.243-.242.985-1.306 1.652-2.064.73-.82.85-.904.547-.431h1.033l.76 1.129-.34 1.166-1.064 1.347-.881 1.142-1.264 1.7-.79 1.36.073.11.188-.02 2.856-.606 1.543-.28 1.841-.315.833.388.091.395-.328.807-1.969.486-2.309.462-3.439.813-.042.03.049.061 1.549.146.662.036h1.622l3.02.225.79.522.474.638-.079.485-1.215.62-1.64-.389-3.829-.91-1.312-.329h-.182v.11l1.093 1.068 2.006 1.81 2.509 2.33.127.578-.322.455-.34-.049-2.205-1.657-.851-.747-1.926-1.62h-.128v.17l.444.649 2.345 3.521.122 1.08-.17.353-.608.213-.668-.122-1.374-1.925-1.415-2.167-1.143-1.943-.14.08-.674 7.254-.316.37-.729.28-.607-.461-.322-.747.322-1.476.389-1.924.315-1.53.286-1.9.17-.632-.012-.042-.14.018-1.434 1.967-2.18 2.945-1.726 1.845-.414.164-.717-.37.067-.662.401-.589 2.388-3.036 1.44-1.882.93-1.086-.006-.158h-.055L4.132 18.56l-1.13.146-.487-.456.061-.746.231-.243 1.908-1.312-.006.006z";
const spark = (size) => `<svg class="spark" width="${size}" height="${size}" viewBox="0 0 24 24"><path fill="#d97757" d="${SPARK}"/></svg>`;
const code = (lines, at, gap) => `<div class="code" data-at="${at}">${lines.map((line, i) => `<div data-at="${at + 120 + i * gap}"><b>+</b>${line.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</div>`).join("")}</div>`;
const step = (doing, done, at, until) => `<div class="step" data-at="${at}"><span data-until="${until}">${spark(20)}${doing}</span><span class="done" data-at="${until}"><i>✓</i>${done}</span></div>`;

// When each part comes, in ms.
const T = { type: 500, sent: 3300, edit: 4000, edited: 5700, said: 6000, check: 7300, list: 9000, reply: 14_000, replied: 16_100, edit2: 16_700, edited2: 17_800, said2: 18_100 };
const ITEMS = ["Extra spaces before or after a code are ignored.", "A blank code is treated as if no code was given.", "An empty cart costs 0.", "Anything that isn't a list of items gives an error."];

const html = `<!doctype html><meta charset="utf-8"><style>
${font("DM Sans", "dm-sans-latin-400-normal", 400)}${font("DM Sans", "dm-sans-latin-500-normal", 500)}${font("DM Mono", "dm-mono-latin-400-normal", 400)}${font("Space Grotesk", "space-grotesk-latin-600-normal", 600)}
*{box-sizing:border-box;margin:0}
body{width:${W}px;height:${H}px;overflow:hidden;background:linear-gradient(135deg,#f6eddc,#e6d5bb);font:400 23px/1.45 "DM Sans";color:#fbf8ef;position:relative}
.win{position:absolute;left:28px;top:24px;right:28px;bottom:26px;background:#1f1d1a;border-radius:14px;overflow:hidden;box-shadow:0 5px 0 #bfae93}
.bar{height:40px;background:#2d2a26;display:flex;align-items:center;justify-content:center;gap:8px;font-size:17px;font-weight:500;position:relative;z-index:3}
.bar i{position:absolute;top:14px;width:12px;height:12px;border-radius:50%}
.spark{flex:none}
.start{position:absolute;inset:40px 0 0;text-align:center;padding-top:170px}
.start h1{font:600 34px "Space Grotesk";margin:16px 0 26px}
.box{border:1.5px solid #57524a;background:#2a2824;border-radius:18px;height:66px;display:flex;align-items:center;padding:0 12px 0 22px;text-align:left}
.box p{flex:1;white-space:nowrap}
.box p.hint{color:#928b7e}
.box u{display:inline-block;width:2px;height:27px;background:#fbf8ef;vertical-align:-6px;margin-left:1px}
.go{width:42px;height:42px;border-radius:50%;background:#d97757;display:grid;place-items:center}
.start .box{width:880px;margin:0 auto}
.chat{position:absolute;inset:40px 0 0}
.view{position:absolute;left:52px;top:0;width:800px;bottom:98px;overflow:hidden}
.flow{position:absolute;left:0;right:0;top:0;padding:24px 0 20px}
.chat .box{position:absolute;left:52px;width:800px;bottom:20px}
.you{margin-left:auto;width:fit-content;max-width:640px;background:#3a3732;border-radius:18px;padding:11px 20px;margin-bottom:20px}
.step{position:relative;height:34px;margin-bottom:9px;color:#cfc8ba;font-size:21px}
.step span{position:absolute;left:0;top:0;display:flex;gap:11px;align-items:center;white-space:nowrap}
.step i{font-style:normal;color:#63d391;width:20px;text-align:center}
.step em{font-style:normal;color:#63d391}
.code{font:400 19px/1.65 "DM Mono";background:#12110f;border-radius:10px;padding:8px;margin-bottom:20px;white-space:pre}
.code div{background:#1c4531;border-radius:4px;padding:0 12px;margin-bottom:2px}
.long .code{font-size:16.5px;line-height:1.9}
.code b{font-weight:400;color:#63d391;margin-right:12px}
.say{margin-bottom:20px}
.say tt,.list tt{font:400 21px "DM Mono";background:#34312c;border-radius:6px;padding:2px 7px}
.list{border-left:4px solid #ffc93f;padding:2px 0 2px 22px;margin-bottom:22px}
.list h2{font:500 25px/1.4 "DM Sans";color:#ffc93f;margin-bottom:8px}
.list li{list-style:none;padding:3px 12px;margin-left:-12px;border-radius:8px;width:fit-content}
.list li:before{content:"•";color:#ffc93f;margin-right:12px}
.list p{margin-top:9px;color:#cfc8ba}
.man{position:absolute;right:26px;bottom:26px;width:366px;height:372px;overflow:hidden;border-bottom-right-radius:14px}
.man img{position:absolute;left:0;top:6px;width:366px}
</style><body>
<div class="win"><div class="bar">${[["#ed6a5e", 16], ["#f4bf4f", 36], ["#61c554", 56]].map(([c, x]) => `<i style="background:${c};left:${x}px"></i>`).join("")}${spark(18)}Claude Code</div>
<div class="start">${spark(54)}<h1>What should we build?</h1><div class="box"><p id="ask"></p><div class="go">${arrow()}</div></div></div>
<div class="chat"><div class="view"><div class="flow">
<div class="you" data-at="${T.sent}">${ASK}</div>
${step("Writing checkout.js…", "Wrote checkout.js <em>+36</em>", T.edit, T.edited)}
${code(["export function checkout(cart, code) {", "  let subtotal = 0;", "  for (const { price, qty = 1 } of cart) {", "    subtotal += price * qty;"], T.edit + 250, 230)}
<div class="say" data-at="${T.said}">I added <tt>checkout()</tt> in <tt>checkout.js</tt>.</div>
<div class="step" data-at="${T.check}" data-gone="${T.list}"><span>${spark(20)}Bouncer is checking what your agent didn't tell you…</span></div>
<div class="list" data-at="${T.list}" data-up="43"><h2>Bouncer: 4 things your agent didn't tell you:</h2>${ITEMS.map((s, i) => `<li data-at="${T.list + 450 + i * 480}"${i === 2 ? ' id="pick"' : ""}>${s}</li>`).join("")}<p data-at="${T.list + 2500}">Want to change any? Just say so.</p></div>
<div class="you" data-at="${T.replied}">${REPLY}</div>
${step("Editing checkout.js…", "Edited checkout.js <em>+1</em>", T.edit2, T.edited2)}
<div class="long" data-at="${T.edit2 + 200}">${code(["if (cart.length === 0) throw new Error('cannot check out an empty cart');"], T.edit2 + 200, 260)}</div>
<div class="say" data-at="${T.said2}">Done. An empty cart can't be checked out anymore.</div>
</div></div><div class="box"><p id="reply"></p><div class="go">${arrow()}</div></div></div></div>
<div class="man"><img src="${data("../mark.png", "image/png")}"></div>`;

function arrow() {
  return '<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 18V4M5 10l6-6 6 6"/></svg>';
}

/** In the page: draws moment `t`. Everything is laid out from the start, so only opacity, text and offsets change. */
function draw({ t, T, ASK, REPLY, END }) {
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
  const outward = (p) => 1 - (1 - p) ** 3;
  const $ = (s) => document.querySelector(s);
  const all = [...document.querySelectorAll("[data-at]")];
  for (const el of all) {
    const p = clamp((t - el.dataset.at) / 220);
    const gone = el.dataset.gone ? clamp((t - el.dataset.gone) / 120) : 0;
    el.style.opacity = Math.round(p * (1 - gone) * 20) / 20;
    el.style.transform = p < 1 && !el.classList.contains("done") ? `translateY(${Math.round((1 - outward(p)) * 10)}px)` : "";
  }
  for (const el of document.querySelectorAll("[data-until]")) el.style.opacity = t < el.dataset.until ? 1 : 0;
  for (const el of document.querySelectorAll(".flow .spark")) el.style.transform = `rotate(${Math.floor(t / 100) * 15}deg)`;
  // The list takes the place of the line that said it was being made.
  $(".list").style.marginTop = `-${$(".list").dataset.up}px`;

  const caret = (typing) => (typing || Math.floor(t / 530) % 2 === 0 ? "<u></u>" : '<u style="opacity:0"></u>');
  const typed = (el, text, from, to, hint) => {
    const n = Math.floor(clamp((t - from) / (to - from)) * text.length);
    el.className = n === 0 && hint ? "hint" : "";
    el.innerHTML = n === 0 && hint ? hint : text.slice(0, n) + caret(n > 0 && n < text.length);
  };
  typed($("#ask"), ASK, T.type, T.sent - 420);
  if (t < T.replied) typed($("#reply"), REPLY, T.reply, T.replied - 420, "Reply");
  else { $("#reply").className = "hint"; $("#reply").textContent = "Reply"; }
  const opened = clamp((t - T.sent) / 240);
  $(".start").style.opacity = 1 - opened;
  $(".chat").style.opacity = opened;

  // The line they answer, lit as they type.
  $("#pick").style.background = `rgba(255,201,63,${(Math.round(clamp((t - T.reply + 500) / 300) * (1 - clamp((t - T.replied - 300) / 300)) * 10) / 10) * 0.24})`;

  // The chat scrolls so that the newest part is in view.
  const view = $(".view").clientHeight;
  const rest = (el) => { let y = el.offsetHeight + 20; for (let e = el; e && !e.classList.contains("flow"); e = e.offsetParent) y += e.offsetTop; return y; };
  let y = 0;
  for (const el of document.querySelectorAll(".flow > *")) {
    const to = Math.max(y, rest(el) - view);
    y += (to - y) * ease(clamp((t - el.dataset.at + 120) / 420));
  }
  $(".flow").style.top = `${-Math.round(y)}px`;

  // Bouncer steps in as he checks, and nods when it is put right.
  const inn = outward(clamp((t - T.check) / 600));
  const nod = Math.sin(clamp((t - T.said2 - 350) / 420) * Math.PI);
  $(".man img").style.transform = `translateY(${Math.round((1 - inn) * 380 + nod * 9)}px)`;
  const out = clamp((t - END + 260) / 260);
  $(".chat").style.opacity = Math.min(opened, 1 - out);
  if (out > 0) $(".man img").style.transform = `translateY(${Math.round(outward(out) * 380)}px)`;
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
  await page.evaluate(draw, { t, T, ASK, REPLY, END });
  return page.screenshot({ type: "png" });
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
