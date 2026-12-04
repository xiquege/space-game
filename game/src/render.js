// Farlight Survey — everything you see.
// One file, one job: draw the sector, the ship, the HUD, the minimap and
// every screen (title, shop, pause, end) on the canvas. No game logic here.

import {
  BELT_INNER,
  BELT_OUTER,
  DOCK_RANGE,
  MISSION_DAYS,
  PRICES,
  SHIP,
  UPGRADES,
  VIEW_H,
  VIEW_W,
  WORLD_RADIUS,
} from "./config.js";
import {
  atlasCount,
  atlasTotal,
  dockedAt,
  maxFuel,
  maxHull,
  scanRange,
  scanTargetAt,
} from "./game.js";
import { findSite } from "./world.js";

const ZOOM = 1;

export function worldToScreen(g, x, y) {
  return {
    x: (x - g.cam.x) * ZOOM + VIEW_W / 2,
    y: (y - g.cam.y) * ZOOM + VIEW_H / 2,
  };
}

export function screenToWorld(g, sx, sy) {
  return {
    x: (sx - VIEW_W / 2) / ZOOM + g.cam.x,
    y: (sy - VIEW_H / 2) / ZOOM + g.cam.y,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, bg = "rgba(255,255,255,0.15)") {
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fill;
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 0) {
    roundRect(ctx, x, y, fw, h, h / 2);
    ctx.fill();
  }
}

export function render(ctx, g, time) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = "#05070f";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (g.screen === "title") {
    drawTitle(ctx, g, time);
    return;
  }
  drawSector(ctx, g, time);
  drawShip(ctx, g, time);
  drawHud(ctx, g, time);
  if (g.screen === "shop") drawShop(ctx, g);
  if (g.screen === "paused") drawPaused(ctx, g);
  if (g.screen === "end") drawEnd(ctx, g);
}

// --- The sector ---------------------------------------------------------------

function drawSector(ctx, g, time) {
  const { sector, ship } = g;

  // Background stars, with a slow twinkle.
  for (const s of sector.stars) {
    const p = worldToScreen(g, s.x, s.y);
    if (p.x < -4 || p.x > VIEW_W + 4 || p.y < -4 || p.y > VIEW_H + 4) continue;
    const a = 0.45 + 0.4 * Math.sin(time * 1.3 + s.twinkle);
    ctx.globalAlpha = a;
    ctx.fillStyle = s.tint;
    ctx.fillRect(p.x, p.y, s.size, s.size);
  }
  ctx.globalAlpha = 1;

  // Orbit guides, faint, so routes read at a glance.
  ctx.strokeStyle = "rgba(140,170,255,0.10)";
  ctx.lineWidth = 1;
  for (const w of sector.worlds) {
    const c = worldToScreen(g, 0, 0);
    ctx.beginPath();
    ctx.arc(c.x, c.y, w.orbit * ZOOM, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Belt ring.
  ctx.strokeStyle = "rgba(180,190,205,0.14)";
  ctx.beginPath();
  ctx.arc(...Object.values(worldToScreen(g, 0, 0)), ((BELT_INNER + BELT_OUTER) / 2) * ZOOM, 0, Math.PI * 2);
  ctx.stroke();

  // The star: layered glow, hot core.
  const star = worldToScreen(g, 0, 0);
  const glow = ctx.createRadialGradient(star.x, star.y, 10, star.x, star.y, 260);
  glow.addColorStop(0, "rgba(255,214,120,0.55)");
  glow.addColorStop(0.4, "rgba(255,160,60,0.18)");
  glow.addColorStop(1, "rgba(255,140,40,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(star.x, star.y, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffd97a";
  ctx.beginPath();
  ctx.arc(star.x, star.y, sector.starRadius * ZOOM, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff3c0";
  ctx.beginPath();
  ctx.arc(star.x, star.y, sector.starRadius * 0.72 * ZOOM, 0, Math.PI * 2);
  ctx.fill();

  // Belt rocks.
  ctx.fillStyle = "#7d838e";
  for (const r of sector.rocks) {
    const p = worldToScreen(g, r.x, r.y);
    if (p.x < -20 || p.x > VIEW_W + 20 || p.y < -20 || p.y > VIEW_H + 20) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(r.rot);
    ctx.beginPath();
    ctx.moveTo(-r.size, -r.size * 0.5);
    ctx.lineTo(0, -r.size);
    ctx.lineTo(r.size, -r.size * 0.4);
    ctx.lineTo(r.size * 0.7, r.size * 0.7);
    ctx.lineTo(-r.size * 0.6, r.size * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Worlds.
  for (const w of sector.worlds) drawWorld(ctx, g, w, time);

  // Sites: station, derelict, comet, monolith.
  for (const s of sector.sites) drawSite(ctx, g, s, time);

  // Nav target: a line from the ship and a pulsing marker.
  if (g.navTarget) {
    const t = g.navTarget;
    const pos =
      t.kind === "world"
        ? sector.worlds.find((w) => w.id === t.id)
        : sector.sites.find((s) => s.id === t.id);
    if (pos) {
      const a = worldToScreen(g, ship.x, ship.y);
      const b = worldToScreen(g, pos.x, pos.y);
      ctx.strokeStyle = "rgba(120,220,255,0.45)";
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      const pulse = 14 + 4 * Math.sin(time * 4);
      ctx.strokeStyle = "#78dcff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, (pos.size || 30) + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
  }

  // Scan ring around the target while a scan runs.
  if (g.scan) {
    const t =
      g.scan.kind === "world"
        ? sector.worlds.find((w) => w.id === g.scan.id)
        : sector.sites.find((s) => s.id === g.scan.id);
    if (t) {
      const p = worldToScreen(g, t.x, t.y);
      const r = (t.size + 26) * ZOOM;
      ctx.strokeStyle = "rgba(120,255,170,0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * g.scan.progress);
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = "#7dffaa";
      ctx.font = "bold 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`SCANNING ${Math.floor(g.scan.progress * 100)}%`, p.x, p.y - r - 10);
    }
  }
}

function drawWorld(ctx, g, w, time) {
  const p = worldToScreen(g, w.x, w.y);
  if (p.x < -140 || p.x > VIEW_W + 140 || p.y < -140 || p.y > VIEW_H + 140) return;
  const r = w.size * ZOOM;

  // Atmosphere halo.
  const halo = ctx.createRadialGradient(p.x, p.y, r * 0.8, p.x, p.y, r * 1.6);
  halo.addColorStop(0, w.accent + "44");
  halo.addColorStop(1, w.accent + "00");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Body.
  ctx.fillStyle = w.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface marks: craters, bands, seas.
  for (const m of w.marks) {
    if (m.band) {
      ctx.strokeStyle = "rgba(255,240,200,0.55)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,240,200,0.25)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.9, r * 0.5, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 1;
      continue;
    }
    const mx = p.x + m.dx * r;
    const my = p.y + m.dy * r;
    ctx.fillStyle = m.shade === "dark" ? "rgba(0,0,0,0.25)" : "rgba(255,255,255,0.20)";
    ctx.beginPath();
    ctx.arc(mx, my, Math.max(2, m.size * r), 0, Math.PI * 2);
    ctx.fill();
  }

  // Surveyed worlds wear a green survey tick.
  if (w.surveyed) {
    ctx.strokeStyle = "#7dffaa";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#7dffaa";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✓ SURVEYED", p.x, p.y + r + 22);
    ctx.lineWidth = 1;
  }

  // Name, always readable.
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(w.name, p.x, p.y - r - 8);
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText(w.kind, p.x, p.y + r + (w.surveyed ? 36 : 16));
}

function drawSite(ctx, g, s, time) {
  const p = worldToScreen(g, s.x, s.y);
  if (p.x < -120 || p.x > VIEW_W + 120 || p.y < -120 || p.y > VIEW_H + 120) return;
  const r = s.size * ZOOM;

  if (s.id === "station") {
    // Meridian Station: ring with spokes, blinking dock lights.
    ctx.strokeStyle = "#dfe6f2";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - r, p.y);
    ctx.lineTo(p.x + r, p.y);
    ctx.moveTo(p.x, p.y - r);
    ctx.lineTo(p.x, p.y + r);
    ctx.stroke();
    ctx.fillStyle = "#8fb8ff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fill();
    const blink = Math.sin(time * 3) > 0;
    if (blink) {
      ctx.fillStyle = "#7dffaa";
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + time * 0.2;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Dock ring.
    ctx.strokeStyle = "rgba(125,255,170,0.5)";
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, DOCK_RANGE * ZOOM, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
  } else if (s.id === "halcyon") {
    // Derelict: a broken hull, tilted, dim.
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(0.5);
    ctx.fillStyle = "#9a9aa8";
    ctx.fillRect(-16, -5, 32, 10);
    ctx.fillStyle = "#6a6a78";
    ctx.fillRect(6, -3, 12, 6);
    ctx.strokeStyle = "rgba(255,120,90,0.7)";
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(24, -4);
    ctx.moveTo(18, 0);
    ctx.lineTo(24, 4);
    ctx.stroke();
    ctx.restore();
  } else if (s.id === "asha") {
    // Comet: bright head, streaming tail.
    const tail = ctx.createLinearGradient(p.x, p.y, p.x - 90, p.y + 50);
    tail.addColorStop(0, "rgba(190,232,255,0.8)");
    tail.addColorStop(1, "rgba(190,232,255,0)");
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - 90, p.y + 34);
    ctx.lineTo(p.x - 90, p.y + 66);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#dff4ff";
    ctx.beginPath();
    ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.id === "monolith") {
    // First Light: a dark slab with a golden seam that breathes.
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.8);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.2);
    ctx.fillStyle = "#1a1a22";
    ctx.fillRect(-7, -20, 14, 40);
    ctx.fillStyle = `rgba(232,210,122,${0.5 + pulse * 0.5})`;
    ctx.fillRect(-1.5, -20, 3, 40);
    ctx.restore();
    const glow = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 60);
    glow.addColorStop(0, `rgba(232,210,122,${0.25 + pulse * 0.25})`);
    glow.addColorStop(1, "rgba(232,210,122,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 60, 0, Math.PI * 2);
    ctx.fill();
  }

  if (s.visited) {
    ctx.fillStyle = "#7dffaa";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("✓ VISITED", p.x, p.y + r + 20);
  }
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(s.name, p.x, p.y - r - 8);
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText(s.kind, p.x, p.y + r + (s.visited ? 34 : 14));
}

// --- The ship -----------------------------------------------------------------

function drawShip(ctx, g, time) {
  const { ship } = g;
  const p = worldToScreen(g, ship.x, ship.y);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle);

  // Engine flame, flickering while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    const flame = ctx.createLinearGradient(-10, 0, -10 - flick - 12, 0);
    flame.addColorStop(0, "rgba(255,220,120,0.95)");
    flame.addColorStop(1, "rgba(255,120,40,0)");
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-10 - flick - 12, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a swept dart the eye knows at once.
  ctx.fillStyle = ship.hitFlash > 0 ? "#ff9a8a" : "#e8ecf4";
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#3f7fd0";
  ctx.beginPath();
  ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Heat warning ring when the star is cooking the hull.
  if (ship.heatFlash > 0) {
    ctx.strokeStyle = `rgba(255,90,40,${ship.heatFlash})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 1;
  }
}

// --- HUD ----------------------------------------------------------------------

function drawHud(ctx, g, time) {
  // Top-left: the ship's vitals.
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(5,10,20,0.55)";
  roundRect(ctx, 12, 12, 268, 118, 10);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.fillText(`◈ ${Math.floor(g.credits)} cr`, 24, 36);
  ctx.font = "12px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillText("FUEL", 24, 60);
  bar(ctx, 70, 50, 150, 10, g.ship.fuel / maxFuel(g), g.ship.fuel < maxFuel(g) * 0.25 ? "#ff6a4d" : "#ffb347");
  ctx.fillText(`${Math.floor(g.ship.fuel)} / ${maxFuel(g)}`, 228, 60);
  ctx.fillText("HULL", 24, 82);
  bar(ctx, 70, 72, 150, 10, g.ship.hull / maxHull(g), g.ship.hull < 35 ? "#ff6a4d" : "#7dffaa");
  ctx.fillText(`${Math.floor(g.ship.hull)} / ${maxHull(g)}`, 228, 82);
  ctx.fillText(
    `DAY ${Math.floor(g.day)} / ${MISSION_DAYS}`,
    24,
    106,
  );
  ctx.fillText(
    `ORE ${g.cargo.ore}  BIO ${g.cargo.bio}  CRY ${g.cargo.crystal}  DATA ${Math.floor(g.unsoldData)} cr`,
    24,
    122,
  );

  // Top-right: the Atlas — the mission itself.
  ctx.fillStyle = "rgba(5,10,20,0.55)";
  roundRect(ctx, VIEW_W - 292, 12, 280, 64, 10);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(`ATLAS ${atlasCount(g)} / ${atlasTotal()}`, VIEW_W - 24, 36);
  ctx.font = "12px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillText("Survey all 8 worlds + find First Light", VIEW_W - 24, 58);
  bar(ctx, VIEW_W - 268, 64, 244, 6, atlasCount(g) / atlasTotal(), "#7dffaa");

  // Bottom-left: the discovery log — what was found.
  const entries = g.log.slice(-4);
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(5,10,20,0.55)";
  const logH = 26 + entries.length * 18;
  roundRect(ctx, 12, VIEW_H - 12 - logH, 560, logH, 10);
  ctx.fill();
  ctx.fillStyle = "#8fd0ff";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.fillText("▸ SHIP'S LOG", 24, VIEW_H - 12 - logH + 18);
  ctx.font = "12px system-ui, sans-serif";
  entries.forEach((e, i) => {
    ctx.fillStyle = i === entries.length - 1 ? "#ffffff" : "rgba(255,255,255,0.65)";
    ctx.fillText(`Day ${e.day} — ${e.text}`, 24, VIEW_H - 12 - logH + 38 + i * 18, 536);
  });

  drawMinimap(ctx, g);

  // Center prompt: what to do next, right where the eye is.
  if (g.messageT > 0 && g.message) {
    ctx.textAlign = "center";
    ctx.font = "bold 16px system-ui, sans-serif";
    const w = ctx.measureText(g.message).width + 32;
    ctx.fillStyle = "rgba(5,10,20,0.65)";
    roundRect(ctx, VIEW_W / 2 - w / 2, 92, w, 34, 17);
    ctx.fill();
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText(g.message, VIEW_W / 2, 115);
  }

  // Context hints at the bottom centre.
  if (g.screen === "playing") {
    const target = scanTargetAt(g);
    let hint = "W thrust · A/D turn · S brake · Click a world to plot a course · P pause";
    if (g.scan) hint = "Scanning… hold E steady";
    else if (target) hint = `In range of ${target.name} — hold E to scan`;
    else if (dockedAt(g)) hint = "Docked — shop open";
    else if (g.ship.fuel <= 0) hint = "Out of fuel — press B for a distress tow (120 cr)";
    ctx.textAlign = "center";
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillText(hint, VIEW_W / 2, VIEW_H - 16);
  }
}

function drawMinimap(ctx, g) {
  const size = 190;
  const x0 = VIEW_W - size - 12;
  const y0 = VIEW_H - size - 12;
  const scale = size / (WORLD_RADIUS * 2 + 400);
  const toMap = (x, y) => ({ x: x0 + size / 2 + x * scale, y: y0 + size / 2 + y * scale });

  ctx.fillStyle = "rgba(5,10,20,0.55)";
  roundRect(ctx, x0 - 6, y0 - 6, size + 12, size + 12, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(140,170,255,0.35)";
  ctx.beginPath();
  const c = toMap(0, 0);
  ctx.arc(c.x, c.y, WORLD_RADIUS * scale, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#ffd97a";
  ctx.beginPath();
  ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const w of g.sector.worlds) {
    const p = toMap(w.x, w.y);
    ctx.fillStyle = w.surveyed ? "#7dffaa" : w.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, w.surveyed ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of g.sector.sites) {
    const p = toMap(s.x, s.y);
    ctx.fillStyle = s.id === "station" ? "#ffffff" : "#e8d27a";
    ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  }
  const ship = toMap(g.ship.x, g.ship.y);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 6.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "11px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("SECTOR MAP", x0, y0 - 10);
}

// --- Screens ------------------------------------------------------------------

function drawTitle(ctx, g, time) {
  // A slow drift across the sector behind the title.
  g.cam.x = Math.cos(time * 0.02) * 900;
  g.cam.y = Math.sin(time * 0.015) * 600;
  drawSector(ctx, g, time);
  ctx.fillStyle = "rgba(3,6,14,0.45)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe9a8";
  ctx.font = "bold 64px system-ui, sans-serif";
  ctx.fillText("FARLIGHT SURVEY", VIEW_W / 2, 220);
  ctx.fillStyle = "#ffffff";
  ctx.font = "22px system-ui, sans-serif";
  ctx.fillText("Chart the unmapped Reach. Bring the Atlas home.", VIEW_W / 2, 262);

  ctx.fillStyle = "rgba(5,10,20,0.6)";
  roundRect(ctx, VIEW_W / 2 - 330, 310, 660, 190, 12);
  ctx.fill();
  ctx.fillStyle = "#dfe8ff";
  ctx.font = "16px system-ui, sans-serif";
  const lines = [
    "W / ↑ thrust      A / D turn      S brake      E scan      B distress tow",
    "Click a world to plot a course — the autopilot flies, you pay the fuel.",
    "Survey all 8 worlds and find the First Light before Day 30 ends.",
    "Sell data at Meridian Station. Fuel, repairs and upgrades cost credits.",
    "The belt bites. The star burns. The far worlds pay best.",
  ];
  lines.forEach((l, i) => ctx.fillText(l, VIEW_W / 2, 348 + i * 30));

  const pulse = 0.6 + 0.4 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(125,255,170,${pulse})`;
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.fillText("PRESS ENTER OR CLICK TO LAUNCH", VIEW_W / 2, 580);
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = "14px system-ui, sans-serif";
  ctx.fillText("A complete space exploration game — no libraries, no network, one canvas.", VIEW_W / 2, 620);
}

function drawShop(ctx, g) {
  ctx.fillStyle = "rgba(3,6,14,0.6)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x0 = VIEW_W / 2 - 320;
  const y0 = 100;
  const w = 640;
  ctx.fillStyle = "#0a1226";
  roundRect(ctx, x0, y0, w, 560, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(140,170,255,0.35)";
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 26px system-ui, sans-serif";
  ctx.fillText("MERIDIAN STATION", x0 + 28, y0 + 44);
  ctx.font = "15px system-ui, sans-serif";
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText(`Credits: ${Math.floor(g.credits)} cr    Fuel ${Math.floor(g.ship.fuel)}/${maxFuel(g)}    Hull ${Math.floor(g.ship.hull)}/${maxHull(g)}`, x0 + 28, y0 + 72);
  ctx.font = "13px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.fillText("Click a row or press its key to buy — U undocks and launches", x0 + 28, y0 + 94);

  g.shopRows = [];
  let y = y0 + 104;
  const row = (label, detail, price, action, key) => {
    const affordable = g.credits >= price;
    ctx.fillStyle = affordable ? "rgba(255,255,255,0.07)" : "rgba(255,255,255,0.03)";
    roundRect(ctx, x0 + 20, y, w - 40, 52, 8);
    ctx.fill();
    ctx.fillStyle = affordable ? "#ffffff" : "rgba(255,255,255,0.45)";
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText(`${key}  ${label}`, x0 + 36, y + 22);
    ctx.font = "13px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.fillText(detail, x0 + 36, y + 41);
    ctx.textAlign = "right";
    ctx.fillStyle = affordable ? "#7dffaa" : "#ff8a7a";
    ctx.font = "bold 16px system-ui, sans-serif";
    ctx.fillText(price === 0 ? "FREE" : `${price} cr`, x0 + w - 36, y + 30);
    ctx.textAlign = "left";
    g.shopRows.push({ x: x0 + 20, y, w: w - 40, h: 52, action });
    y += 58;
  };

  const fuelCost = Math.ceil((maxFuel(g) - g.ship.fuel) * PRICES.fuelPerUnit);
  row("Refuel to full", "Top the tanks up at station rates.", fuelCost, "fuel", "F");
  const repairCost = Math.ceil((maxHull(g) - g.ship.hull) * PRICES.repairPerHull);
  row("Repair hull", "Patch every dent and scorch mark.", repairCost, "repair", "R");
  UPGRADES.forEach((u, i) => {
    const owned = g.upgrades.has(u.id);
    row(
      owned ? `${u.name} — INSTALLED` : u.name,
      u.desc,
      owned ? 0 : u.cost,
      owned ? null : `upgrade:${u.id}`,
      String(i + 1),
    );
  });

  const uy = y + 8;
  g.shopRows.push({ x: x0 + 20, y: uy, w: w - 40, h: 34, action: "undock" });
  ctx.fillStyle = "rgba(125,255,170,0.15)";
  roundRect(ctx, x0 + 20, uy, w - 40, 34, 8);
  ctx.fill();
  ctx.fillStyle = "#7dffaa";
  ctx.font = "bold 15px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("U — UNDOCK AND FLY", VIEW_W / 2, uy + 23);
}

function drawPaused(ctx, g) {
  ctx.fillStyle = "rgba(3,6,14,0.55)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 40px system-ui, sans-serif";
  ctx.fillText("PAUSED", VIEW_W / 2, VIEW_H / 2 - 10);
  ctx.font = "16px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillText("P to resume · R to restart · Esc for the title screen", VIEW_W / 2, VIEW_H / 2 + 30);
}

function drawEnd(ctx, g) {
  ctx.fillStyle = "rgba(3,6,14,0.72)";
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = "center";
  const win = g.endReason === "win";
  ctx.fillStyle = win ? "#7dffaa" : "#ff8a7a";
  ctx.font = "bold 52px system-ui, sans-serif";
  ctx.fillText(
    win ? "ATLAS COMPLETE" : g.endReason === "destroyed" ? "SHIP LOST" : "TIME'S UP",
    VIEW_W / 2,
    150,
  );
  ctx.fillStyle = "#ffffff";
  ctx.font = "20px system-ui, sans-serif";
  ctx.fillText(
    win
      ? "The Farlight Reach is charted. The Guild sings your name."
      : g.endReason === "destroyed"
        ? "The Kestrel is gone. The Reach keeps its secrets — for now."
        : "Day 30 ended with the Atlas unfinished.",
    VIEW_W / 2,
    192,
  );

  ctx.fillStyle = "rgba(5,10,20,0.6)";
  roundRect(ctx, VIEW_W / 2 - 330, 230, 660, 260, 12);
  ctx.fill();
  ctx.textAlign = "left";
  ctx.fillStyle = "#dfe8ff";
  ctx.font = "17px system-ui, sans-serif";
  const rows = [
    ["Worlds surveyed", `${g.stats.surveyed} / 8`],
    ["Discoveries logged", `${g.stats.discoveries}`],
    ["Credits earned", `${g.stats.earned} cr`],
    ["Fuel burned", `${Math.floor(g.stats.fuelBurned)} units`],
    ["Days used", `${Math.min(MISSION_DAYS, Math.floor(g.day))} / ${MISSION_DAYS}`],
    ["Final score", `${g.score}`],
  ];
  rows.forEach((r, i) => {
    ctx.fillText(r[0], VIEW_W / 2 - 300, 272 + i * 36);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffe9a8";
    ctx.fillText(r[1], VIEW_W / 2 + 300, 272 + i * 36);
    ctx.textAlign = "left";
    ctx.fillStyle = "#dfe8ff";
  });

  // The log's last finds, so the ending shows what was found.
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.font = "14px system-ui, sans-serif";
  const finds = g.log.slice(-3);
  finds.forEach((e, i) => {
    ctx.fillText(`Day ${e.day} — ${e.text}`, VIEW_W / 2, 530 + i * 22, 900);
  });

  const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 300);
  ctx.fillStyle = `rgba(125,255,170,${pulse})`;
  ctx.font = "bold 20px system-ui, sans-serif";
  ctx.fillText("PRESS R TO FLY AGAIN", VIEW_W / 2, 640);
}
