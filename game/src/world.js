// The island itself: terrain tiles, the pond, every gatherable node, every
// structure the player builds, the weather, and the clock that turns the
// day into night. Nothing here draws or listens to input; it only holds
// the world and grows it.
import { WORLD, NODE, DAY_LENGTH, NIGHT_LENGTH } from './config.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_GRASS = 'grass';
export const KIND_HERB = 'herb';

export const STRUCT_CAMPFIRE = 'campfire';
export const STRUCT_WALL = 'wall';
export const STRUCT_BEACON = 'beacon';

export const EVENT_NONE = 0;
export const EVENT_NIGHT = 1 << 0;
export const EVENT_DAWN = 1 << 1;

const TILE_GRASS = 0;
const TILE_DIRT = 1;
const TILE_SAND = 2;
const TILE_WATER = 3;
const TILE_FLOWER = 4;

/** A gatherable thing standing in the world. */
function makeNode(kind, x, y, rng) {
  const hp = {
    [KIND_TREE]: NODE.treeHp,
    [KIND_ROCK]: NODE.rockHp,
    [KIND_BUSH]: NODE.bushHp,
    [KIND_GRASS]: NODE.grassHp,
    [KIND_HERB]: NODE.herbHp,
  }[kind];
  return {
    kind, x, y, hp, maxHp: hp,
    sway: rng.range(0, Math.PI * 2),
    size: kind === KIND_TREE ? rng.range(0.85, 1.25) : rng.range(0.8, 1.15),
    gone: false, respawn: 0,
  };
}

function farFromPond(x, y, pond) {
  const dx = x - pond.x;
  const dy = y - pond.y;
  return dx * dx + dy * dy > (pond.r + 70) * (pond.r + 70);
}

function scatter(rng, world, kind, count, pond, margin) {
  let placed = 0;
  let tries = 0;
  while (placed < count && tries < count * 30) {
    tries += 1;
    const x = rng.range(margin, WORLD.width - margin);
    const y = rng.range(margin, WORLD.height - margin);
    if (!farFromPond(x, y, pond)) continue;
    let clear = true;
    for (const other of world.nodes) {
      const dx = other.x - x;
      const dy = other.y - y;
      if (dx * dx + dy * dy < 62 * 62) { clear = false; break; }
    }
    if (!clear) continue;
    world.nodes.push(makeNode(kind, x, y, rng));
    placed += 1;
  }
}

export function createWorld(rng) {
  const cols = Math.ceil(WORLD.width / WORLD.tile);
  const rows = Math.ceil(WORLD.height / WORLD.tile);
  const pond = { x: WORLD.width * 0.72, y: WORLD.height * 0.3, r: 190 };

  // Paint the ground: grass with dirt clearings, flower meadows, sand and
  // water around the pond.
  const tiles = new Uint8Array(cols * rows);
  for (let ty = 0; ty < rows; ty += 1) {
    for (let tx = 0; tx < cols; tx += 1) {
      const cx = tx * WORLD.tile + WORLD.tile / 2;
      const cy = ty * WORLD.tile + WORLD.tile / 2;
      const dx = cx - pond.x;
      const dy = cy - pond.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      let tile = TILE_GRASS;
      if (d < pond.r) tile = TILE_WATER;
      else if (d < pond.r + 46) tile = TILE_SAND;
      else if (rng.chance(0.06)) tile = TILE_DIRT;
      else if (rng.chance(0.05)) tile = TILE_FLOWER;
      tiles[ty * cols + tx] = tile;
    }
  }

  const world = {
    rng, tiles, cols, rows, pond,
    nodes: [],
    structures: [],
    // Clock: time runs 0..1 across one day+night. 0 is dawn.
    clock: 0.08,
    day: 1,
    cycleLength: DAY_LENGTH + NIGHT_LENGTH,
    // Weather: clear, then a rain storm rolls in every couple of minutes.
    weather: 'clear',
    weatherTimer: rng.range(95, 150),
    rain: 0, // 0..1 strength, eases in and out
    lightning: 0, // flash timer, >0 while the sky is lit
    lightningTimer: rng.range(6, 14),
  };

  scatter(rng, world, KIND_TREE, 46, pond, 90);
  scatter(rng, world, KIND_ROCK, 26, pond, 90);
  scatter(rng, world, KIND_BUSH, 24, pond, 90);
  scatter(rng, world, KIND_GRASS, 60, pond, 70);
  scatter(rng, world, KIND_HERB, 14, pond, 90);
  return world;
}

/** 0..1 through the day: 0 = dawn, 0.5 = dusk, night is the second half. */
export function dayFraction(world) {
  return world.clock;
}

export function isNight(world) {
  return world.clock >= DAY_LENGTH / world.cycleLength;
}

export function daylight(world) {
  // 1 at noon, 0 in deep night; smooth at both edges so dawn and dusk glow.
  const f = world.clock;
  const dayEnd = DAY_LENGTH / world.cycleLength;
  if (f < dayEnd) {
    const t = f / dayEnd;
    return 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
  }
  const t = (f - dayEnd) / (1 - dayEnd);
  return 0.12 + 0.1 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)));
}

/** Advance the clock and the weather; returns event flags (dawn / night). */
export function stepWorld(world, dt) {
  let events = EVENT_NONE;
  const wasNight = isNight(world);
  world.clock += dt / world.cycleLength;
  if (world.clock >= 1) {
    world.clock -= 1;
    world.day += 1;
    events |= EVENT_DAWN;
  }
  if (!wasNight && isNight(world)) events |= EVENT_NIGHT;

  world.weatherTimer -= dt;
  if (world.weather === 'clear' && world.weatherTimer <= 0) {
    world.weather = 'rain';
    world.weatherTimer = world.rng.range(18, 28);
  } else if (world.weather === 'rain' && world.weatherTimer <= 0) {
    world.weather = 'clear';
    world.weatherTimer = world.rng.range(90, 160);
  }
  const targetRain = world.weather === 'rain' ? 1 : 0;
  world.rain += (targetRain - world.rain) * Math.min(1, dt * 0.5);
  if (world.rain > 0.05) {
    world.lightningTimer -= dt;
    if (world.lightningTimer <= 0) {
      world.lightning = 0.22;
      world.lightningTimer = world.rng.range(5, 13);
    }
  }
  if (world.lightning > 0) world.lightning -= dt;

  // Fallen nodes grow back after a while, so the island never runs dry.
  for (const node of world.nodes) {
    if (!node.gone) continue;
    node.respawn -= dt;
    if (node.respawn <= 0) {
      node.gone = false;
      node.hp = node.maxHp;
    }
  }
  return events;
}

export function tileAt(world, x, y) {
  const tx = Math.floor(x / WORLD.tile);
  const ty = Math.floor(y / WORLD.tile);
  if (tx < 0 || ty < 0 || tx >= world.cols || ty >= world.rows) return TILE_GRASS;
  return world.tiles[ty * world.cols + tx];
}

export function isWaterTile(tile) {
  return tile === TILE_WATER;
}

export function tileKindName(tile) {
  return ['grass', 'dirt', 'sand', 'water', 'flower'][tile] ?? 'grass';
}

/** The nearest standing node of any of `kinds` within `maxDist` of (x, y). */
export function nearestNode(world, x, y, kinds, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const node of world.nodes) {
    if (node.gone || !kinds.includes(node.kind)) continue;
    const dx = node.x - x;
    const dy = node.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = node; }
  }
  return best;
}

/** The nearest built structure within `maxDist` of (x, y). */
export function nearestStructure(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const s of world.structures) {
    const dx = s.x - x;
    const dy = s.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

/** The nearest lit campfire within `maxDist` — a wall nearby must never
 * hide the fire from the warmth, cooking and wisp checks. */
export function nearestCampfire(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist * maxDist;
  for (const s of world.structures) {
    if (s.kind !== STRUCT_CAMPFIRE || !s.lit) continue;
    const dx = s.x - x;
    const dy = s.y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}
