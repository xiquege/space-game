// Farlight Survey — the sector.
// One file, one job: build the Reach from a seed (star, worlds on their
// orbits, the station, the anomalies, the asteroid belt, background stars)
// and advance the orbits a step at a time.

import {
  BELT_INNER,
  BELT_OUTER,
  BELT_ROCKS,
  SITE_DEFS,
  STAR_RADIUS,
  WORLD_DEFS,
  WORLD_RADIUS,
} from "./config.js";
import { makeRng, range } from "./random.js";

// Build a whole sector. The same seed always builds the same sector.
export function buildSector(seed) {
  const rng = makeRng(seed);

  // Background stars: fixed points in the sector, drawn as a starfield.
  const stars = [];
  for (let i = 0; i < 520; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * (WORLD_RADIUS + 400);
    stars.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      size: range(rng, 0.6, 2.2),
      twinkle: range(rng, 0, Math.PI * 2),
      tint: rng() < 0.12 ? "#ffd9a0" : rng() < 0.24 ? "#a8c8ff" : "#ffffff",
    });
  }

  // Worlds ride slow circular orbits so the map is alive, not static.
  // Orbital speed falls with distance, like the real thing.
  const worlds = WORLD_DEFS.map((def, i) => {
    const angle = rng() * Math.PI * 2;
    const speed = 0.02 / Math.sqrt(def.orbit / 1000) * (i % 2 === 0 ? 1 : -1);
    return {
      ...def,
      angle,
      orbitSpeed: speed,
      surveyed: false,
      bonusFound: false,
      bonus: null,
      x: Math.cos(angle) * def.orbit,
      y: Math.sin(angle) * def.orbit,
      // Each world's look: craters, bands or seas, seeded per world.
      marks: makeSurfaceMarks(rng, def),
    };
  });

  const sites = SITE_DEFS.map((def) => ({ ...def, visited: false }));

  // The belt: rocks on near-circular paths between the two radii.
  const rocks = [];
  for (let i = 0; i < BELT_ROCKS; i++) {
    const angle = rng() * Math.PI * 2;
    const orbit = range(rng, BELT_INNER, BELT_OUTER);
    rocks.push({
      angle,
      orbit,
      speed: (0.014 + rng() * 0.01) * (rng() < 0.5 ? 1 : -1),
      size: range(rng, 5, 15),
      spin: range(rng, -0.6, 0.6),
      rot: rng() * Math.PI * 2,
      x: Math.cos(angle) * orbit,
      y: Math.sin(angle) * orbit,
    });
  }

  return { seed, stars, worlds, sites, rocks, starRadius: STAR_RADIUS };
}

// A world's surface marks: crater dots for rocky worlds, bands for the gas
// giant, speckles for the rest. Pure decoration, seeded per world.
function makeSurfaceMarks(rng, def) {
  const marks = [];
  const count = def.ringed ? 0 : 6 + Math.floor(rng() * 6);
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * 0.72;
    marks.push({
      dx: Math.cos(a) * r,
      dy: Math.sin(a) * r,
      size: range(rng, 0.08, 0.22),
      shade: rng() < 0.5 ? "dark" : "light",
    });
  }
  if (def.ringed) {
    marks.push({ band: true });
  }
  return marks;
}

// Advance the sector one step (dt seconds): worlds and rocks orbit.
export function stepSector(sector, dt) {
  for (const w of sector.worlds) {
    w.angle += w.orbitSpeed * dt;
    w.x = Math.cos(w.angle) * w.orbit;
    w.y = Math.sin(w.angle) * w.orbit;
  }
  for (const r of sector.rocks) {
    r.angle += r.speed * dt;
    r.rot += r.spin * dt;
    r.x = Math.cos(r.angle) * r.orbit;
    r.y = Math.sin(r.angle) * r.orbit;
  }
}

export function findWorld(sector, id) {
  return sector.worlds.find((w) => w.id === id);
}

export function findSite(sector, id) {
  return sector.sites.find((s) => s.id === id);
}

// Distance from a point to the nearest belt rock, for collision checks.
export function nearestRock(sector, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const r of sector.rocks) {
    const dx = r.x - x;
    const dy = r.y - y;
    const d = Math.hypot(dx, dy) - r.size;
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return { rock: best, gap: bestD };
}
