// Emberfall — tuning numbers for the whole game. One place, so a balance
// change never means hunting through the update loop.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1900, tile: 52 };
export const STEP = 1 / 60;

// A full day in seconds of play: long enough to gather, short enough that
// night always feels near. Night is when the cold and the wisps come.
export const DAY_LENGTH = 85;
export const NIGHT_LENGTH = 55;
export const NIGHTS_TO_WIN = 5;

export const PLAYER = {
  radius: 16,
  speed: 205,
  sprintSpeed: 285,
  sprintStamina: 40, // stamina per second while sprinting
  staminaRegen: 22,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  maxStamina: 100,
  hungerPerSecond: 0.42, // ~4 minutes of food from a full belly
  hungerNightExtra: 0.25,
  warmthNightDrain: 1.8, // per second away from fire at night
  warmthRainDrain: 1.0,
  warmthFireGain: 14,
  coldDamage: 3, // health per second while frozen (warmth 0)
  starveDamage: 2, // health per second while hunger 0
  gatherRange: 96,
  attackRange: 78,
  attackArc: 1.9, // radians of the swing
  attackCooldown: 0.42,
  gatherCooldown: 0.5,
};

export const WOLF = {
  radius: 17,
  speed: 132,
  chaseSpeed: 196,
  sight: 240,
  hp: 34,
  bite: 8,
  biteCooldown: 1.1,
  meatDrop: 2,
};

export const WISP = {
  radius: 13,
  speed: 108,
  chaseSpeed: 168,
  sight: 380,
  hp: 16,
  touch: 5,
  touchCooldown: 0.9,
  fireDamage: 9, // per second while inside a campfire's light
};

export const NODE = {
  treeHp: 3,
  rockHp: 3,
  bushHp: 2,
  grassHp: 1,
  herbHp: 1,
  respawnSeconds: 70,
};

export const FIRE = { lightRadius: 230, cookRadius: 120, warmthRadius: 260 };
export const TORCH = { lightRadius: 150 };
export const BEACON = { lightRadius: 320 };

export const BEST_KEY = 'emberfall-best-nights';
