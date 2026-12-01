#!/usr/bin/env node
// Builds the HTML pages the "agent working" cards are screenshotted from.
// The lines come from tools/worklog.json: real command lines and real output from the
// session that built this repository. Nothing here invents a log line.
//
//   node tools/work-cards.mjs
//
// Writes <out>/work/html/*.html and <out>/work/pages.txt for tools/capture.mjs.

import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "..", "out");
const DIR = resolve(OUT, "work", "html");
mkdirSync(DIR, { recursive: true });

const cards = JSON.parse(readFileSync(resolve(ROOT, "tools/worklog.json"), "utf8"));

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ACCENT = "#b8ff3c";

const shell = body => `<!doctype html>
<html><head><meta charset="utf-8"><title>card</title>
<style>
  *{box-sizing:border-box}
  html,body{margin:0;width:1920px;height:1080px;overflow:hidden;background:#07080b;
    font-family:"Liberation Sans","Helvetica Neue",Arial,sans-serif;color:#eef2f7}
  .grid{position:fixed;inset:0;
    background-image:linear-gradient(rgba(255,255,255,.028) 1px,transparent 1px),
                     linear-gradient(90deg,rgba(255,255,255,.028) 1px,transparent 1px);
    background-size:120px 120px}
  .top{position:fixed;left:96px;right:96px;top:64px;display:flex;justify-content:space-between;
    font-family:"DejaVu Sans Mono",monospace;font-size:15px;letter-spacing:.22em;color:#6b7484}
  .top b{color:#9aa3b2;font-weight:400}
  .rule{position:fixed;left:96px;right:96px;top:96px;height:1px;background:rgba(255,255,255,.09)}
  .foot{position:fixed;left:96px;right:96px;bottom:56px;display:flex;justify-content:space-between;
    font-family:"DejaVu Sans Mono",monospace;font-size:15px;letter-spacing:.14em;color:#5b6472}
  .foot .dot{display:inline-block;width:9px;height:9px;background:${ACCENT};margin-right:12px;vertical-align:1px}
</style></head>
<body><div class="grid"></div>
<div class="top"><div><b>ONE PROMPT</b> &nbsp;→&nbsp; ONE GAME &nbsp;→&nbsp; ONE VIDEO</div>
  <div>MAKE.FUN · $100 BOUNTY · 2026-12-01</div></div>
<div class="rule"></div>
${body}
<div class="foot"><div><span class="dot"></span>AGENT SESSION · one-prompt-game</div><div>1920×1080 · 60 FPS</div></div>
</body></html>`;

function promptCard(c) {
  const words = c.text;
  return shell(`
  <div style="position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:1420px">
    <div style="font-family:'DejaVu Sans Mono',monospace;font-size:17px;letter-spacing:.34em;color:${ACCENT};margin-bottom:34px">
      ▍ PROMPT
    </div>
    <div style="font-size:82px;line-height:1.16;font-weight:700;letter-spacing:-1.2px;color:#f3f6fa">
      ${esc(words)}<span style="display:inline-block;width:26px;height:74px;background:${ACCENT};margin-left:10px;vertical-align:-10px"></span>
    </div>
    <div style="margin-top:44px;font-family:'DejaVu Sans Mono',monospace;font-size:19px;letter-spacing:.16em;color:#7b8494">
      ${esc(c.sub)}
    </div>
  </div>`);
}

function terminalCard(c) {
  const lines = [];
  lines.push(`<div class="ln"><span class="ps">$</span> <span class="cmd">${esc(c.cmd)}</span></div>`);
  for (const l of c.out) {
    lines.push(`<div class="ln out">${esc(l) || "&nbsp;"}</div>`);
  }
  return shell(`
  <div style="position:fixed;left:50%;top:232px;transform:translateX(-50%);
       width:1640px;height:700px;background:#0c0f15;border:1px solid #1d232f;border-radius:14px;
       box-shadow:0 40px 120px rgba(0,0,0,.6);overflow:hidden">
    <div style="height:52px;display:flex;align-items:center;gap:9px;padding:0 22px;
         border-bottom:1px solid #1a202b;background:#0a0d12">
      <span style="width:12px;height:12px;border-radius:50%;background:#ff5f57"></span>
      <span style="width:12px;height:12px;border-radius:50%;background:#febc2e"></span>
      <span style="width:12px;height:12px;border-radius:50%;background:#28c840"></span>
      <span style="margin-left:18px;font-family:'DejaVu Sans Mono',monospace;font-size:14px;color:#5f6878;letter-spacing:.08em">
        agent — ~/makefun/gamepost/one-prompt-game</span>
      <span style="margin-left:auto;font-family:'DejaVu Sans Mono',monospace;font-size:13px;color:#3f4756;letter-spacing:.14em">
        ${esc(c.tag || "")}</span>
    </div>
    <div style="height:646px;padding:0 40px;display:flex;flex-direction:column;justify-content:center;
         font-family:'DejaVu Sans Mono',monospace;font-size:25px;line-height:1.62">
      <style>
        .ln{white-space:pre-wrap;word-break:break-all}
        .ps{color:${ACCENT}}
        .cmd{color:#eef2f7}
        .out{color:#93a0b4;padding-left:30px}
      </style>
      ${lines.join("\n")}
    </div>
  </div>
  <div style="position:fixed;left:50%;transform:translateX(-50%);bottom:104px;
       font-family:'DejaVu Sans Mono',monospace;font-size:17px;letter-spacing:.12em;color:#6f7889">
    ${esc(c.note || "")}</div>`);
}

const pages = [];
for (const c of cards) {
  const html = c.kind === "prompt" ? promptCard(c) : terminalCard(c);
  writeFileSync(resolve(DIR, c.id + ".html"), html);
  pages.push(c.id);
}
writeFileSync(resolve(OUT, "work", "pages.txt"), pages.join("\n") + "\n");
console.log(`wrote ${pages.length} work pages: ${pages.join(", ")}`);
