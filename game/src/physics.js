// Farlight Survey — ship physics.
// One file, one job: Newtonian flight. Thrust, drift, gravity, braking and
// collisions; nothing here knows about scores, logs or menus.

import { SHIP, STAR_HEAT_RADIUS, STAR_RADIUS } from "./config.js";

export function newShip(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2, // nose up, away from the station
    thrusting: false,
    fuel: 0,
    hull: 0,
    heatFlash: 0,
    hitFlash: 0,
  };
}

// One physics step (dt seconds). `ctl` carries the pilot's inputs and the
// ship's current upgrades; returns the fuel burned this step.
export function stepShip(ship, ctl, dt) {
  const accel = SHIP.thrustAccel * (ctl.drive ? 1.35 : 1);
  const burn = SHIP.fuelBurn * (ctl.drive ? 0.8 : 1);
  let burned = 0;

  if (ctl.rotateLeft) ship.angle -= SHIP.turnRate * dt;
  if (ctl.rotateRight) ship.angle += SHIP.turnRate * dt;

  ship.thrusting = false;
  if (ctl.thrust && ship.fuel > 0) {
    ship.thrusting = true;
    const use = Math.min(burn * dt, ship.fuel);
    burned = use;
    ship.fuel -= use;
    ship.vx += Math.cos(ship.angle) * accel * dt;
    ship.vy += Math.sin(ship.angle) * accel * dt;
  }

  if (ctl.brake) {
    const damp = Math.exp(-SHIP.brakeDamp * dt);
    ship.vx *= damp;
    ship.vy *= damp;
  }

  // The star pulls gently at anything that comes close — weak enough that
  // the direct lane from the inner worlds to the station stays flyable.
  const distStar = Math.hypot(ship.x, ship.y);
  const PULL_RANGE = 700;
  if (distStar < PULL_RANGE && distStar > 1) {
    const pull = 12 * (1 - distStar / PULL_RANGE);
    ship.vx += (-ship.x / distStar) * pull * dt;
    ship.vy += (-ship.y / distStar) * pull * dt;
  }

  // Faint drag keeps a coasting ship from drifting forever.
  const drag = Math.exp(-SHIP.driftDamp * dt);
  ship.vx *= drag;
  ship.vy *= drag;

  // Cap the speed so the ship never outruns its own camera.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The sector has an edge: bounce softly back inside it.
  const WORLD_RADIUS = 5200;
  const d = Math.hypot(ship.x, ship.y);
  if (d > WORLD_RADIUS) {
    const nx = ship.x / d;
    const ny = ship.y / d;
    ship.x = nx * WORLD_RADIUS;
    ship.y = ny * WORLD_RADIUS;
    const dot = ship.vx * nx + ship.vy * ny;
    if (dot > 0) {
      ship.vx -= dot * nx * 1.6;
      ship.vy -= dot * ny * 1.6;
    }
  }

  ship.heatFlash = Math.max(0, ship.heatFlash - dt);
  ship.hitFlash = Math.max(0, ship.hitFlash - dt);
  return burned;
}

// Heat damage per second when flying inside the star's burn radius.
export function starHeat(ship) {
  const d = Math.hypot(ship.x, ship.y);
  return d < STAR_HEAT_RADIUS + STAR_RADIUS ? 1 : 0;
}
