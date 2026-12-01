#!/usr/bin/env node
// Capture real frames of the game (and of the work cards) with headless Chrome.
//   node tools/capture.mjs            # game frames + work cards
//   node tools/capture.mjs game       # game frames only
//   node tools/capture.mjs work       # work cards only
//
// Every game frame is a deterministic seek: game/index.html?t=<ms>&demo=1 replays the
// same seeded run to that millisecond, so the stills stitch into motion.

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = resolve(ROOT, "..", "out");
const FRAMES = resolve(OUT, "frames");
const WORK = resolve(OUT, "work");
const PORT = 9411 + (process.pid % 200);
const W = 1920, H = 1080;
const CHROME = process.env.CHROME || "google-chrome";

mkdirSync(FRAMES, { recursive: true });
mkdirSync(WORK, { recursive: true });

// one run, one screenshot a second: title, the run, the crash
const RUN_END = 31500;
const GAME_FRAMES = [
  { name: "g000", t: 500, title: true },
  ...Array.from({ length: 24 }, (_, i) => ({ name: "g" + String(i + 1).padStart(3, "0"), t: (i + 1) * 1000 })),
  { name: "g025", t: RUN_END },
];

const sleep = ms => new Promise(r => setTimeout(r, ms));

function launch() {
  const child = spawn(CHROME, [
    "--headless=new", "--no-sandbox", "--use-gl=swiftshader", "--hide-scrollbars",
    "--mute-audio", "--disable-background-timer-throttling",
    `--remote-debugging-port=${PORT}`, `--window-size=${W},${H}`, "about:blank",
  ], { stdio: "ignore" });
  return child;
}

async function endpoint() {
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      const page = list.find(t => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch { /* not up yet */ }
    await sleep(100);
  }
  throw new Error("chrome did not expose a debugging port");
}

async function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else events.push(m);
  };
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const send = (method, params = {}) => new Promise(res => {
    const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params }));
  });
  return { ws, send, events };
}

async function main() {
  const mode = process.argv[2] || "all";
  const chrome = launch();
  const cdp = await connect(await endpoint());
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: W, height: H, deviceScaleFactor: 1, mobile: false,
  });

  const shot = async (url, file) => {
    cdp.events.length = 0;
    await cdp.send("Page.navigate", { url });
    // wait for the load event, then for one painted frame
    for (let i = 0; i < 60; i++) {
      if (cdp.events.some(e => e.method === "Page.loadEventFired")) break;
      await sleep(50);
    }
    await cdp.send("Runtime.evaluate", {
      expression: "new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))",
      awaitPromise: true,
    });
    const res = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    if (!res.result || !res.result.data) throw new Error("screenshot failed for " + url);
    const buf = Buffer.from(res.result.data, "base64");
    writeFileSync(file, buf);
    return createHash("sha256").update(buf).digest("hex");
  };

  let gameCount = 0, workCount = 0;

  if (mode === "game" || mode === "all") {
    for (const f of GAME_FRAMES) {
      const url = "file://" + resolve(ROOT, "game/index.html") +
        `?t=${f.t}&demo=1` + (f.title ? "&title=1" : "");
      const h = await shot(url, resolve(FRAMES, f.name + ".png"));
      // a blank capture is a bug, not a frame: the game always paints a dark ground
      const px = await cdp.send("Runtime.evaluate", {
        expression: `(() => { const c = document.getElementById('c');
          const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
          let lit = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i+1] + d[i+2] > 40) lit++;
          return lit; })()`,
        returnByValue: true,
      });
      const lit = px.result?.result?.value ?? 0;
      if (lit < 2000) throw new Error(`frame ${f.name} looks blank (${lit} lit pixels)`);
      gameCount++;
      console.log(`${f.name}.png  t=${f.t}ms  lit=${lit}  ${h.slice(0, 12)}`);
    }
  }

  if (mode === "work" || mode === "all") {
    const dir = resolve(WORK, "html");
    if (existsSync(dir)) {
      const pages = readFileSync(resolve(WORK, "pages.txt"), "utf8").split("\n").filter(Boolean);
      for (const p of pages) {
        const h = await shot("file://" + resolve(dir, p + ".html"), resolve(FRAMES, p + ".png"));
        workCount++;
        console.log(`${p}.png  ${h.slice(0, 12)}`);
      }
    } else {
      console.log("work cards not built yet (run: node tools/work-cards.mjs)");
    }
  }

  // determinism proof: the same t twice, byte for byte
  if (mode === "game" || mode === "all") {
    const a = await shot("file://" + resolve(ROOT, "game/index.html") + "?t=14000&demo=1", resolve(OUT, "check-a.png"));
    const b = await shot("file://" + resolve(ROOT, "game/index.html") + "?t=14000&demo=1", resolve(OUT, "check-b.png"));
    console.log(a === b ? "deterministic: t=14000 identical twice" : "NON-DETERMINISTIC: t=14000 differs");
    if (a !== b) process.exitCode = 1;
  }

  console.log(`captured ${gameCount} game frames, ${workCount} work frames into ${FRAMES}`);
  cdp.ws.close();
  chrome.kill("SIGKILL");
}

main().catch(err => { console.error("capture failed:", err.message); process.exit(1); });
