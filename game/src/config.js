// Farlight Survey — tuning, world catalogue, upgrades and discoveries.
// One file, one job: every number the game balances on lives here.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// The sector is a disc of space centred on the star at (0, 0).
export const WORLD_RADIUS = 5200;
export const STAR_RADIUS = 150;

// Mission clock: one game day lasts this many real seconds of play.
export const MISSION_DAYS = 30;
export const DAY_SECONDS = 75;

// --- Ship ---------------------------------------------------------------
export const SHIP = {
  thrustAccel: 150, // units / s^2 while the main engine burns
  turnRate: 3.4, // radians / s
  brakeDamp: 1.1, // velocity damping per second while braking
  driftDamp: 0.02, // faint drag so a coasting ship eventually slows
  maxSpeed: 430,
  fuelBurn: 6, // fuel units per second of thrust
  tank: 100, // starting fuel capacity
  hull: 100, // starting hull
  scanRange: 170, // must be this close to a world to scan it
  scanTime: 2.6, // seconds of holding the scan to survey a world
  scoopRate: 26, // fuel per second while scooping a gas giant
};

// --- Economy ------------------------------------------------------------
export const PRICES = {
  fuelPerUnit: 0.5, // credits per unit of fuel at the station
  repairPerHull: 2, // credits per hull point repaired
  beaconCost: 120, // distress beacon: credits charged for a tow home
  beaconDays: 1, // ...and the days it costs
  ore: 6, // credits per unit of ore sold
  bio: 9, // credits per unit of bio samples sold
  crystal: 14, // credits per unit of crystals sold
};

// Upgrades sold at Meridian Station. Each may be bought once.
export const UPGRADES = [
  {
    id: "tank",
    name: "Tank Mk II",
    cost: 220,
    desc: "+80 fuel capacity. Longer legs between refuels.",
  },
  {
    id: "scanner",
    name: "Long-Range Scanner",
    cost: 180,
    desc: "+130 scan range. Survey worlds from further out.",
  },
  {
    id: "drive",
    name: "Ion Drive",
    cost: 300,
    desc: "+35% thrust, -20% fuel burn. A faster, thriftier ship.",
  },
  {
    id: "hull",
    name: "Hull Plating",
    cost: 240,
    desc: "+40 max hull and a full repair. Fly the belt with confidence.",
  },
  {
    id: "scoop",
    name: "Fuel Scoop",
    cost: 150,
    desc: "Skim fuel from gas giant Keth and comet ice. Never truly stranded.",
  },
];

// --- Worlds -------------------------------------------------------------
// orbit: distance from the star. size: draw radius. value: credits the
// survey data sells for. resource: what the world yields besides data.
export const WORLD_DEFS = [
  {
    id: "vessa",
    name: "Vessa",
    kind: "Rocky world",
    color: "#b0703c",
    accent: "#d99a5b",
    orbit: 620,
    size: 34,
    value: 90,
    resource: { type: "ore", amount: 6 },
    blurb: "Iron-rich ridges under a thin ochre sky.",
  },
  {
    id: "tormund",
    name: "Tormund",
    kind: "Desert world",
    color: "#c9a35a",
    accent: "#e8cf8a",
    orbit: 1050,
    size: 42,
    value: 110,
    resource: { type: "ore", amount: 8 },
    blurb: "Dune seas hide silicon flats worth a fortune.",
  },
  {
    id: "ilya",
    name: "Ilya",
    kind: "Ocean world",
    color: "#3f7fd0",
    accent: "#7fb8e8",
    orbit: 1500,
    size: 48,
    value: 140,
    resource: { type: "bio", amount: 5 },
    blurb: "One endless ocean. Something glows beneath the waves.",
  },
  {
    id: "keth",
    name: "Keth",
    kind: "Gas giant",
    color: "#d8a05a",
    accent: "#f0d0a0",
    orbit: 2050,
    size: 86,
    value: 160,
    resource: { type: "fuel", amount: 0 },
    ringed: true,
    blurb: "Banded clouds of hydrogen. A scoop's paradise.",
  },
  {
    id: "nara",
    name: "Nara",
    kind: "Jungle world",
    color: "#4da35a",
    accent: "#8fd07a",
    orbit: 2600,
    size: 52,
    value: 180,
    resource: { type: "bio", amount: 9 },
    blurb: "Canopy from pole to pole. The air itself is alive.",
  },
  {
    id: "belt",
    name: "The Shattered Belt",
    kind: "Asteroid field",
    color: "#8a8f98",
    accent: "#c0c5cc",
    orbit: 3100,
    size: 26,
    value: 150,
    resource: { type: "ore", amount: 12 },
    blurb: "A dead world's remains. Rich, and it bites.",
  },
  {
    id: "ostren",
    name: "Ostren",
    kind: "Ice world",
    color: "#a8d8e8",
    accent: "#e0f4fa",
    orbit: 3900,
    size: 44,
    value: 220,
    resource: { type: "crystal", amount: 6 },
    blurb: "Glaciers of frozen methane glitter like cut glass.",
  },
  {
    id: "rill",
    name: "Rill",
    kind: "Volcanic world",
    color: "#c0392b",
    accent: "#ff7a4d",
    orbit: 4600,
    size: 46,
    value: 260,
    resource: { type: "crystal", amount: 9 },
    blurb: "Lava rivers under a sulphur sky. The far prize.",
  },
];

// Sites that are not worlds: the station, the derelict, the comet and the
// First Light monolith. Each has a fixed place in the sector.
export const SITE_DEFS = [
  {
    id: "station",
    name: "Meridian Station",
    kind: "Home station",
    color: "#e8e8e8",
    x: 0,
    y: -650,
    size: 30,
    blurb: "Guild home. Fuel, repairs, upgrades — and a buyer for data.",
  },
  {
    id: "halcyon",
    name: "SS Halcyon",
    kind: "Derelict",
    color: "#9a9aa8",
    x: 1750,
    y: -1250,
    size: 22,
    blurb: "A survey ship lost fifty years ago. Her logs are intact.",
  },
  {
    id: "asha",
    name: "Comet Asha",
    kind: "Comet",
    color: "#bfe8ff",
    x: -2900,
    y: 2100,
    size: 20,
    blurb: "A wandering mountain of ice, rich and cold.",
  },
  {
    id: "monolith",
    name: "First Light",
    kind: "Monolith",
    color: "#e8d27a",
    x: 3400,
    y: 3300,
    size: 26,
    blurb: "Something older than the Guild waits in the dark.",
  },
];

// Bonus discoveries a survey can turn up (one per world, at most).
export const BONUS_DISCOVERIES = [
  { text: "Ancient ruins — a surveyor's dream, and a mystery.", bonus: 120 },
  { text: "Alien flora with a chemistry no lab has seen.", bonus: 100 },
  { text: "A crashed probe from the first expedition.", bonus: 90 },
  { text: "Buried vault of pre-Guild star charts.", bonus: 140 },
  { text: "A singing cave system — the recordings alone sell.", bonus: 110 },
  { text: "Fossil seas, and something that left footprints.", bonus: 130 },
];

export const MONOLITH_BONUS = 500;
export const HALCYON_BONUS = 150;
export const COMET_ICE_FUEL = 80;

// Asteroid belt: a ring of drifting rocks between these radii.
export const BELT_INNER = 2920;
export const BELT_OUTER = 3300;
export const BELT_ROCKS = 64;

// Collision with a rock costs this much hull, with a short grace period.
export const ROCK_HIT_DAMAGE = 8;
export const ROCK_HIT_GRACE = 1.2;

// Flying too close to the star burns the hull.
export const STAR_HEAT_RADIUS = 260;
export const STAR_HEAT_DPS = 6;

// Docking: how close to the station counts as docked.
export const DOCK_RANGE = 120;

// Starting loadout.
export const START = {
  credits: 120,
  fuel: 100,
  hull: 100,
  ore: 0,
  bio: 0,
  crystal: 0,
};
