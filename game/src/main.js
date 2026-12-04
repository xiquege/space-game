// Farlight Survey — bootstrap and fixed-step loop.
// One file, one job: wire the canvas, input, audio and game together, run
// the loop, and route clicks and action keys to the right screen.

import { VIEW_H, VIEW_W } from "./config.js";
import {
  buyFuel,
  buyRepair,
  buyUpgrade,
  fireBeacon,
  newGame,
  say,
  undock,
  update,
} from "./game.js";
import { createInput } from "./input.js";
import { render, screenToWorld } from "./render.js";
import { applyShot } from "./shots.js";
import { setMuted, setThrust, sfx } from "./audio.js";

const canvas = document.getElementById("game");
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext("2d");

const params = new URLSearchParams(window.location.search);
const seed = params.get("seed") || "farlight-1";
const shot = params.get("shot");

const input = createInput(canvas);
let g = newGame(seed);
if (shot) applyShot(g, shot);

// Test hook: lets an automated play-test read (never write) live state.
window.__farlight = { get state() { return g; } };

let last = performance.now();
let time = 0;
let scanTickT = 0;

function startGame() {
  g = newGame(seed);
  g.screen = "playing";
  addLog0();
  sfx.dock();
}

// First log lines for a fresh mission.
function addLog0() {
  g.log.push({ day: 1, text: "Day 1 — launched from Meridian Station. The Reach is yours." });
  g.log.push({ day: 1, text: "Survey the 8 worlds. Find the First Light. Be home by Day 30." });
}

// Click a world or site to plot a course; click the station to fly home.
function pickTarget(wx, wy) {
  let best = null;
  let bestEdge = 45; // clicks must land within 45 units of a body's edge
  for (const w of g.sector.worlds) {
    const edge = Math.hypot(w.x - wx, w.y - wy) - w.size;
    if (edge < bestEdge) {
      bestEdge = edge;
      best = { kind: "world", id: w.id, name: w.name };
    }
  }
  for (const s of g.sector.sites) {
    const edge = Math.hypot(s.x - wx, s.y - wy) - s.size;
    if (edge < bestEdge) {
      bestEdge = edge;
      best = { kind: "site", id: s.id, name: s.name };
    }
  }
  return best;
}

function handleClick(x, y) {
  if (g.screen === "title") {
    startGame();
    return;
  }
  if (g.screen === "end") {
    startGame();
    return;
  }
  if (g.screen === "shop") {
    for (const row of g.shopRows) {
      if (x >= row.x && x <= row.x + row.w && y >= row.y && y <= row.y + row.h) {
        shopAction(row.action);
        return;
      }
    }
    return;
  }
  if (g.screen !== "playing") return;
  const w = screenToWorld(g, x, y);
  const target = pickTarget(w.x, w.y);
  if (target) {
    g.navTarget = target;
    say(g, `Course plotted — ${target.name}`, 2);
    sfx.click();
  }
}

function shopAction(action) {
  if (!action) return;
  if (action === "undock") {
    undock(g);
    sfx.dock();
    return;
  }
  let msg = "";
  if (action === "fuel") msg = buyFuel(g);
  else if (action === "repair") msg = buyRepair(g);
  else if (action.startsWith("upgrade:")) msg = buyUpgrade(g, action.slice(8));
  if (msg) {
    say(g, msg, 3);
    if (msg.includes("Not enough")) sfx.deny();
    else sfx.buy();
  }
}

function handleAction(code) {
  if (code === "KeyM") {
    g.muted = !g.muted;
    setMuted(g.muted);
    say(g, g.muted ? "Sound muted" : "Sound on", 1.5);
    return;
  }
  // The shop owns its keys: R repairs here, it does not restart.
  if (g.screen === "shop") {
    if (code === "KeyU" || code === "Escape") {
      undock(g);
      sfx.dock();
    } else if (code === "KeyF") shopAction("fuel");
    else if (code === "KeyR") shopAction("repair");
    else if (code.startsWith("Digit")) {
      const i = Number(code.slice(5)) - 1;
      const ups = ["tank", "scanner", "drive", "hull", "scoop"];
      if (ups[i]) shopAction(`upgrade:${ups[i]}`);
    }
    return;
  }
  if (code === "KeyR") {
    if (g.screen === "playing" || g.screen === "paused" || g.screen === "end") {
      startGame();
    }
    return;
  }
  if (g.screen === "title") {
    if (code === "Enter") startGame();
    return;
  }
  if (g.screen === "end") {
    if (code === "Enter") startGame();
    return;
  }
  if (g.screen === "paused") {
    if (code === "KeyP" || code === "Escape") {
      g.screen = "playing";
      input.clear();
    }
    return;
  }
  // Playing.
  if (code === "KeyP" || code === "Escape") {
    g.screen = "paused";
    setThrust(false);
    input.clear();
  } else if (code === "KeyB") {
    fireBeacon(g);
    sfx.beacon();
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;

  for (const code of input.takePressed()) handleAction(code);
  for (const c of input.takeClicks()) handleClick(c.x, c.y);

  if (g.screen === "playing") {
    const prevScreen = g.screen;
    const prevScan = g.scan ? g.scan.progress : 0;
    const prevSurveyed = g.stats.surveyed;
    const prevDiscoveries = g.stats.discoveries;
    const prevDocked = g.docked;
    update(g, input.snapshot(), dt);
    // The play screenshot poses a scan in progress; the update clears it
    // (no key is held), so re-pose it every frame while the shot is live.
    if (shot === "play" && g.screen === "playing" && !g.scan) {
      g.scan = { kind: "world", id: "keth", progress: 0.62 };
    }
    // Sound follows what just happened.
    const snap = input.snapshot();
    setThrust(snap.thrust && g.ship.fuel > 0 && g.screen === "playing");
    if (g.scan && g.scan.progress > prevScan) {
      scanTickT += dt;
      if (scanTickT > 0.3) {
        scanTickT = 0;
        sfx.scanTick();
      }
    }
    if (g.stats.surveyed > prevSurveyed || g.stats.discoveries > prevDiscoveries) {
      sfx.scanDone();
      if (g.stats.discoveries > prevDiscoveries) sfx.discovery();
    }
    if (g.docked && !prevDocked) sfx.dock();
    if (g.screen === "end" && prevScreen === "playing") {
      setThrust(false);
      if (g.endReason === "win") sfx.win();
      else sfx.lose();
    }
  } else {
    setThrust(false);
  }

  render(ctx, g, time);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
