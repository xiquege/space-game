// Farlight Survey — the game itself.
// One file, one job: the state machine (title / playing / shop / paused /
// end), scanning, the economy, the discovery log, autopilot, docking, the
// distress beacon and the win/lose conditions. Drawing lives in render.js.

import {
  BONUS_DISCOVERIES,
  COMET_ICE_FUEL,
  DAY_SECONDS,
  DOCK_RANGE,
  HALCYON_BONUS,
  MISSION_DAYS,
  MONOLITH_BONUS,
  PRICES,
  ROCK_HIT_DAMAGE,
  ROCK_HIT_GRACE,
  SHIP,
  STAR_HEAT_DPS,
  STAR_HEAT_RADIUS,
  STAR_RADIUS,
  START,
  UPGRADES,
  WORLD_DEFS,
} from "./config.js";
import { buildSector, findSite, findWorld, nearestRock, stepSector } from "./world.js";
import { newShip, starHeat, stepShip } from "./physics.js";
import { hashSeed } from "./random.js";

export function newGame(seedText) {
  const seed = hashSeed(seedText || "farlight-1");
  const sector = buildSector(seed);
  const station = findSite(sector, "station");
  // Launch from just outside the station, on its far side from the star,
  // so the ship never spawns inside the dock ring or the star's heat.
  // The departure lane clears the dock ring, and a short grace period
  // keeps the launch from docking the ship straight back.
  const d = Math.hypot(station.x, station.y) || 1;
  const ship = newShip(
    station.x + (station.x / d) * 260,
    station.y + (station.y / d) * 260,
  );
  ship.fuel = START.fuel;
  ship.hull = START.hull;
  return {
    seedText: seedText || "farlight-1",
    seed,
    sector,
    ship,
    screen: "title",
    cam: { x: ship.x, y: ship.y },
    credits: START.credits,
    cargo: { ore: START.ore, bio: START.bio, crystal: START.crystal },
    unsoldData: 0,
    upgrades: new Set(),
    day: 1,
    timeInDay: 0,
    log: [],
    scan: null, // { kind: 'world'|'site', id, progress }
    navTarget: null, // { kind, id } the autopilot is flying to
    docked: false,
    dockGrace: 4, // seconds after launch during which docking is off
    endReason: null,
    score: 0,
    stats: { surveyed: 0, discoveries: 0, earned: 0, fuelBurned: 0, sold: 0 },
    rockGrace: 0,
    beaconUsed: 0,
    message: "",
    messageT: 0,
    shopRows: [], // hit rects the renderer fills in while the shop is open
    muted: false,
    flash: 0,
  };
}

export function maxFuel(g) {
  return SHIP.tank + (g.upgrades.has("tank") ? 80 : 0);
}

export function maxHull(g) {
  return SHIP.hull + (g.upgrades.has("hull") ? 40 : 0);
}

export function scanRange(g) {
  return SHIP.scanRange + (g.upgrades.has("scanner") ? 130 : 0);
}

export function atlasCount(g) {
  const worlds = g.sector.worlds.filter((w) => w.surveyed).length;
  const mono = findSite(g.sector, "monolith").visited ? 1 : 0;
  return worlds + mono;
}

export function atlasTotal() {
  return WORLD_DEFS.length + 1;
}

export function atlasComplete(g) {
  return atlasCount(g) >= atlasTotal();
}

export function addLog(g, text) {
  g.log.push({ day: Math.floor(g.day), text });
  if (g.log.length > 40) g.log.shift();
}

export function say(g, text, seconds = 2.5) {
  g.message = text;
  g.messageT = seconds;
}

// --- Scanning ------------------------------------------------------------

// What, if anything, can be scanned or investigated from here.
export function scanTargetAt(g) {
  const range = scanRange(g);
  for (const w of g.sector.worlds) {
    if (w.surveyed) continue;
    const d = Math.hypot(g.ship.x - w.x, g.ship.y - w.y);
    if (d < w.size + range) return { kind: "world", id: w.id, name: w.name, dist: d };
  }
  for (const s of g.sector.sites) {
    if (s.id === "station" || s.visited) continue;
    const d = Math.hypot(g.ship.x - s.x, g.ship.y - s.y);
    if (d < s.size + range) return { kind: "site", id: s.id, name: s.name, dist: d };
  }
  return null;
}

function completeScan(g, target) {
  if (target.kind === "world") {
    const w = findWorld(g.sector, target.id);
    w.surveyed = true;
    g.stats.surveyed += 1;
    g.unsoldData += w.value;
    const res = w.resource;
    if (res.type === "ore" || res.type === "bio" || res.type === "crystal") {
      g.cargo[res.type] += res.amount;
    }
    g.stats.discoveries += 1;
    addLog(g, `Surveyed ${w.name} — ${w.blurb} (+${w.value} cr data, +${res.amount} ${res.type})`);
    // One world in four hides a bonus discovery.
    if (!w.bonusFound && Math.random() < 0.3) {
      w.bonusFound = true;
      const bonus = BONUS_DISCOVERIES[Math.floor(Math.random() * BONUS_DISCOVERIES.length)];
      w.bonus = bonus;
      g.unsoldData += bonus.bonus;
      g.stats.discoveries += 1;
      addLog(g, `Discovery on ${w.name}: ${bonus.text} (+${bonus.bonus} cr)`);
    }
    say(g, `${w.name} surveyed — data secured`, 3);
  } else {
    const s = findSite(g.sector, target.id);
    s.visited = true;
    g.stats.discoveries += 1;
    if (s.id === "halcyon") {
      g.unsoldData += HALCYON_BONUS;
      addLog(g, `Boarded the SS Halcyon — her logs point to something old, far out. (+${HALCYON_BONUS} cr salvage)`);
      say(g, "Halcyon logs recovered — the First Light is real", 3.5);
    } else if (s.id === "asha") {
      g.ship.fuel = Math.min(maxFuel(g), g.ship.fuel + COMET_ICE_FUEL);
      addLog(g, `Comet Asha — cut ${COMET_ICE_FUEL} units of ice for the tanks.`);
      say(g, `Comet ice secured — +${COMET_ICE_FUEL} fuel`, 3);
    } else if (s.id === "monolith") {
      g.unsoldData += MONOLITH_BONUS;
      addLog(g, `First Light — a monolith older than the Guild. The Atlas is complete. (+${MONOLITH_BONUS} cr)`);
      say(g, "FIRST LIGHT FOUND", 4);
    }
  }
  if (atlasComplete(g)) endGame(g, "win");
}

// --- Docking and the shop -------------------------------------------------

export function dockedAt(g) {
  const st = findSite(g.sector, "station");
  return Math.hypot(g.ship.x - st.x, g.ship.y - st.y) < DOCK_RANGE;
}

export function dock(g) {
  g.docked = true;
  g.screen = "shop";
  g.scan = null;
  g.navTarget = null;
  // Selling happens the moment you dock: data and cargo become credits.
  let sold = 0;
  sold += g.unsoldData;
  g.unsoldData = 0;
  sold += g.cargo.ore * PRICES.ore;
  sold += g.cargo.bio * PRICES.bio;
  sold += g.cargo.crystal * PRICES.crystal;
  g.cargo = { ore: 0, bio: 0, crystal: 0 };
  if (sold > 0) {
    g.credits += sold;
    g.stats.earned += sold;
    g.stats.sold += sold;
    addLog(g, `Docked at Meridian Station — sold data and cargo for ${sold} cr.`);
  } else {
    addLog(g, "Docked at Meridian Station.");
  }
  say(g, "Docked — welcome home, surveyor", 3);
}

export function undock(g) {
  g.docked = false;
  g.screen = "playing";
  g.dockGrace = 4;
  const st = findSite(g.sector, "station");
  const d = Math.hypot(st.x, st.y) || 1;
  g.ship.x = st.x + (st.x / d) * 260;
  g.ship.y = st.y + (st.y / d) * 260;
  g.ship.vx = 0;
  g.ship.vy = 0;
  g.ship.angle = -Math.PI / 2;
}

export function buyFuel(g) {
  const need = maxFuel(g) - g.ship.fuel;
  if (need <= 0.5) return "Tanks already full.";
  const cost = Math.ceil(need * PRICES.fuelPerUnit);
  if (g.credits < cost) return "Not enough credits for a full tank.";
  g.credits -= cost;
  g.ship.fuel = maxFuel(g);
  return `Refuelled ${Math.round(need)} units for ${cost} cr.`;
}

export function buyRepair(g) {
  const need = maxHull(g) - g.ship.hull;
  if (need <= 0) return "Hull already at full strength.";
  const cost = Math.ceil(need * PRICES.repairPerHull);
  if (g.credits < cost) return "Not enough credits for a full repair.";
  g.credits -= cost;
  g.ship.hull = maxHull(g);
  return `Hull repaired for ${cost} cr.`;
}

export function buyUpgrade(g, id) {
  const up = UPGRADES.find((u) => u.id === id);
  if (!up) return "No such upgrade.";
  if (g.upgrades.has(id)) return `${up.name} already installed.`;
  if (g.credits < up.cost) return `Not enough credits — ${up.name} costs ${up.cost} cr.`;
  g.credits -= up.cost;
  g.upgrades.add(id);
  if (id === "hull") g.ship.hull = maxHull(g);
  if (id === "tank") g.ship.fuel = Math.min(maxFuel(g), g.ship.fuel + 80);
  addLog(g, `Installed ${up.name} (${up.cost} cr).`);
  return `${up.name} installed.`;
}

// --- Distress beacon -------------------------------------------------------

export function fireBeacon(g) {
  if (g.credits < PRICES.beaconCost) {
    say(g, "Distress beacon needs 120 cr — not enough.", 3);
    return;
  }
  const st = findSite(g.sector, "station");
  g.credits -= PRICES.beaconCost;
  g.day += PRICES.beaconDays;
  g.dockGrace = 4;
  const d = Math.hypot(st.x, st.y) || 1;
  g.ship.x = st.x + (st.x / d) * 260;
  g.ship.y = st.y + (st.y / d) * 260;
  g.ship.vx = 0;
  g.ship.vy = 0;
  g.ship.fuel = Math.min(maxFuel(g), 20);
  g.navTarget = null;
  g.scan = null;
  g.beaconUsed += 1;
  addLog(g, `Distress beacon fired — a tug towed the Kestrel home (-${PRICES.beaconCost} cr, -1 day).`);
  say(g, "Towed home by the station tug", 3);
  if (g.day > MISSION_DAYS) endGame(g, "time");
}

// --- End of mission ---------------------------------------------------------

function endGame(g, reason) {
  if (g.screen === "end") return;
  g.endReason = reason;
  g.screen = "end";
  g.scan = null;
  const daysLeft = Math.max(0, MISSION_DAYS - Math.floor(g.day));
  const discoveryScore = g.stats.discoveries * 25;
  g.score =
    g.credits + discoveryScore + (reason === "win" ? daysLeft * 10 + 200 : 0);
  if (reason === "win") {
    addLog(g, `ATLAS COMPLETE — the Farlight Reach is charted. Score ${g.score}.`);
  } else if (reason === "destroyed") {
    addLog(g, "The Kestrel was lost. The Guild recovers what it can.");
  } else {
    addLog(g, "Day 30 ended with the Atlas unfinished.");
  }
}

// --- Autopilot ---------------------------------------------------------------

// Steer toward the nav target: turn to face it, hold a cruise speed that
// fits the distance left, and brake to a stop on arrival. Returns the
// control overrides (or null when the pilot flies).
function autopilotControls(g) {
  if (!g.navTarget) return null;
  const t = targetPos(g, g.navTarget);
  if (!t) {
    g.navTarget = null;
    return null;
  }
  const dx = t.x - g.ship.x;
  const dy = t.y - g.ship.y;
  const dist = Math.hypot(dx, dy);
  const arrive = (t.size || 40) + 90;
  const speed = Math.hypot(g.ship.vx, g.ship.vy);
  const ctl = { thrust: false, rotateLeft: false, rotateRight: false, brake: false };

  // On arrival: kill velocity, then hand back control.
  if (dist < arrive) {
    if (speed < 25) g.navTarget = null;
    ctl.brake = true;
    return ctl;
  }

  const dirX = dx / dist;
  const dirY = dy / dist;
  const toward = g.ship.vx * dirX + g.ship.vy * dirY; // speed toward the target
  const want = Math.atan2(dy, dx);
  let diff = want - g.ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (diff > 0.12) ctl.rotateRight = true;
  else if (diff < -0.12) ctl.rotateLeft = true;

  // Cruise speed fits the distance left, so the ship arrives slow enough
  // to stop. Never burn fuel at full speed, and never thrust while flying
  // the wrong way — brake first.
  const cruise = Math.min(260, Math.max(90, dist * 0.55));
  if (toward > cruise || toward < -30) {
    ctl.brake = true;
  } else if (Math.abs(diff) < 0.25 && g.ship.fuel > 0) {
    ctl.thrust = true;
  }
  return ctl;
}

export function targetPos(g, target) {
  if (target.kind === "world") {
    const w = findWorld(g.sector, target.id);
    return w ? { x: w.x, y: w.y, size: w.size } : null;
  }
  const s = findSite(g.sector, target.id);
  return s ? { x: s.x, y: s.y, size: s.size } : null;
}

// --- Main update ---------------------------------------------------------------

export function update(g, input, dt) {
  if (g.screen !== "playing") return;
  g.messageT = Math.max(0, g.messageT - dt);
  g.rockGrace = Math.max(0, g.rockGrace - dt);

  // The mission clock never stops while you fly.
  g.timeInDay += dt;
  if (g.timeInDay >= DAY_SECONDS) {
    g.timeInDay -= DAY_SECONDS;
    g.day += 1;
    if (g.day > MISSION_DAYS) {
      endGame(g, "time");
      return;
    }
    if (Math.floor(g.day) % 5 === 0) {
      say(g, `Day ${Math.floor(g.day)} — ${MISSION_DAYS - Math.floor(g.day)} days left`, 2.5);
    }
  }

  stepSector(g.sector, dt);

  // Pilot input, or the autopilot when a course is plotted.
  const manual =
    input.thrust || input.rotateLeft || input.rotateRight || input.brake;
  if (manual) g.navTarget = null;
  const auto = manual ? null : autopilotControls(g);
  const ctl = auto ?? {
    thrust: input.thrust,
    rotateLeft: input.rotateLeft,
    rotateRight: input.rotateRight,
    brake: input.brake,
    drive: g.upgrades.has("drive"),
  };
  ctl.drive = g.upgrades.has("drive");
  const burned = stepShip(g.ship, ctl, dt);
  g.stats.fuelBurned += burned;

  // Fuel scooping at Keth: slow flight through the cloud tops fills the tanks.
  if (g.upgrades.has("scoop")) {
    const keth = findWorld(g.sector, "keth");
    const d = Math.hypot(g.ship.x - keth.x, g.ship.y - keth.y);
    const speed = Math.hypot(g.ship.vx, g.ship.vy);
    if (d < keth.size + 70 && speed < 150 && g.ship.fuel < maxFuel(g)) {
      g.ship.fuel = Math.min(maxFuel(g), g.ship.fuel + SHIP.scoopRate * dt);
      if (Math.random() < dt * 2) say(g, "Scooping hydrogen from Keth…", 1);
    }
  }

  // Asteroid belt: a rock hit costs hull and shoves the ship.
  if (g.rockGrace <= 0) {
    const { rock, gap } = nearestRock(g.sector, g.ship.x, g.ship.y);
    if (rock && gap < 14) {
      g.ship.hull -= ROCK_HIT_DAMAGE;
      g.rockGrace = ROCK_HIT_GRACE;
      g.ship.hitFlash = 0.5;
      const d = Math.max(1, Math.hypot(g.ship.x - rock.x, g.ship.y - rock.y));
      g.ship.vx += ((g.ship.x - rock.x) / d) * 130;
      g.ship.vy += ((g.ship.y - rock.y) / d) * 130;
      addLog(g, `Rock strike in the belt — hull -${ROCK_HIT_DAMAGE}.`);
      say(g, `Hull hit! -${ROCK_HIT_DAMAGE}`, 2);
      if (g.ship.hull <= 0) {
        g.ship.hull = 0;
        endGame(g, "destroyed");
        return;
      }
    }
  }

  // The star burns anything that flies too close.
  if (starHeat(g.ship)) {
    g.ship.hull -= STAR_HEAT_DPS * dt;
    g.ship.heatFlash = 0.4;
    if (Math.random() < dt) say(g, "Too close to the star — hull burning!", 1.5);
    if (g.ship.hull <= 0) {
      g.ship.hull = 0;
      endGame(g, "destroyed");
      return;
    }
  }

  // Scanning: hold E (or the scan button) near an unscanned target.
  const target = scanTargetAt(g);
  if (input.scan && target && !g.docked) {
    if (!g.scan || g.scan.id !== target.id) {
      g.scan = { kind: target.kind, id: target.id, progress: 0 };
    }
    g.scan.progress += dt / SHIP.scanTime;
    if (g.scan.progress >= 1) {
      completeScan(g, target);
      g.scan = null;
    }
  } else {
    g.scan = null;
  }

  // Docking: drift into the station's ring and the shop opens — but never
  // in the grace period right after a launch, undock or tow.
  g.dockGrace = Math.max(0, g.dockGrace - dt);
  if (!g.docked && g.dockGrace <= 0 && dockedAt(g)) dock(g);

  // Camera chases the ship, softly.
  const k = 1 - Math.exp(-4 * dt);
  g.cam.x += (g.ship.x - g.cam.x) * k;
  g.cam.y += (g.ship.y - g.cam.y) * k;

  // Out of fuel and adrift far from home: the beacon is the way back.
  if (g.ship.fuel <= 0 && !g.docked) {
    const st = findSite(g.sector, "station");
    const d = Math.hypot(g.ship.x - st.x, g.ship.y - st.y);
    const speed = Math.hypot(g.ship.vx, g.ship.vy);
    if (d > 500 && speed < 12 && g.messageT <= 0) {
      say(g, "Out of fuel and adrift — press B for a distress tow (120 cr, 1 day)", 4);
    }
  }
}
