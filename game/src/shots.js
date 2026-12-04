// Farlight Survey — deterministic screenshot scenes.
// One file, one job: given ?shot=start|play|end, pose the game exactly as
// the screenshot needs it (title screen, a mid-mission scan at the gas
// giant Keth, the completed Atlas). Screenshots are real renders of the
// game's own code, never edited.

import { addLog } from "./game.js";
import { findSite, findWorld } from "./world.js";

// Pose the game for a screenshot. Called once at boot when ?shot= is set.
export function applyShot(g, shot) {
  if (shot === "start") {
    g.screen = "title";
    return;
  }
  if (shot === "play") {
    poseMidMission(g);
    return;
  }
  if (shot === "end") {
    poseMissionComplete(g);
    return;
  }
}

// Day 6, three worlds surveyed, the Kestrel holding station off Keth with
// a scan two-thirds done, the log full of finds.
function poseMidMission(g) {
  const keth = findWorld(g.sector, "keth");
  for (const id of ["vessa", "tormund", "ilya"]) {
    const w = findWorld(g.sector, id);
    w.surveyed = true;
  }
  g.stats.surveyed = 3;
  g.stats.discoveries = 4;
  g.stats.earned = 380;
  g.stats.fuelBurned = 214;
  g.credits = 480;
  g.cargo = { ore: 6, bio: 5, crystal: 0 };
  g.unsoldData = 140;
  g.day = 6;
  g.timeInDay = 20;

  // Park the ship just off Keth's cloud tops, nose toward the planet.
  g.ship.x = keth.x + keth.size + 130;
  g.ship.y = keth.y - 60;
  g.ship.vx = 0;
  g.ship.vy = 0;
  g.ship.angle = Math.atan2(keth.y - g.ship.y, keth.x - g.ship.x);
  g.ship.fuel = 71;
  g.ship.hull = 92;
  g.cam.x = g.ship.x;
  g.cam.y = g.ship.y;
  g.scan = { kind: "world", id: "keth", progress: 0.62 };

  g.log.length = 0;
  addLog(g, "Surveyed Vessa — iron ridges under an ochre sky. (+90 cr data, +6 ore)");
  addLog(g, "Surveyed Tormund — dune seas hide silicon flats. (+110 cr data, +8 ore)");
  addLog(g, "Discovery on Ilya: alien flora with a chemistry no lab has seen. (+100 cr)");
  addLog(g, "Surveyed Ilya — something glows beneath the waves. (+140 cr data, +5 bio)");
  g.screen = "playing";
}

// The Atlas complete: every world surveyed, First Light found, Day 14.
function poseMissionComplete(g) {
  for (const w of g.sector.worlds) w.surveyed = true;
  for (const s of g.sector.sites) {
    if (s.id !== "station") s.visited = true;
  }
  g.stats.surveyed = 8;
  g.stats.discoveries = 12;
  g.stats.earned = 1850;
  g.stats.fuelBurned = 640;
  g.credits = 1240;
  g.day = 14;
  g.ship.fuel = 64;
  g.ship.hull = 88;
  const daysLeft = 30 - 14;
  g.score = 1240 + 12 * 25 + daysLeft * 10 + 200;
  g.endReason = "win";
  g.screen = "end";

  g.log.length = 0;
  addLog(g, "Surveyed Rill — lava rivers under a sulphur sky. (+260 cr data, +9 crystal)");
  addLog(g, "Boarded the SS Halcyon — her logs point to something old, far out. (+150 cr salvage)");
  addLog(g, "First Light — a monolith older than the Guild. The Atlas is complete. (+500 cr)");
  addLog(g, `ATLAS COMPLETE — the Farlight Reach is charted. Score ${g.score}.`);

  // Keep the sector behind the end panel readable: park the camera mid-sector.
  g.cam.x = 1200;
  g.cam.y = -800;
}
