// The screenshot scenes behind ?shot=cover|night|craft|rescue. Each one
// plays the real rules forward from a fresh world for a fixed stretch,
// steered by a simple autopilot (walk to the nearest resource, gather it,
// craft the campfire and the beacon, fight on the move, eat when hungry,
// stand by the fire at night), so the frame is what a real game looks
// like and the same seed always gives the same frame.
import { STEP, PLAYER } from './config.js';
import { isNight, nearestNode, nearestCampfire, KIND_TREE, KIND_ROCK, KIND_BUSH, KIND_GRASS, KIND_HERB, STRUCT_CAMPFIRE, STRUCT_BEACON } from './world.js';
import { createWolf, createWisp, distance } from './entities.js';
import { packCount, recipeById, craftBlockReason, craft, useHotbarItem, ITEM_WOOD, ITEM_STONE, ITEM_FIBER, ITEM_BERRY, ITEM_HERB, ITEM_MEAT } from './crafting.js';
import { step, gather, swingAttack, tryLightBeacon, input } from './main.js';
import { SCREEN_PLAY, SCREEN_WIN } from './render.js';

const SAMPLE = STEP;
const GATHER_KINDS = [KIND_TREE, KIND_ROCK, KIND_BUSH, KIND_GRASS, KIND_HERB];

/** Point the autopilot's movement keys toward (x, y). */
function walkToward(state, x, y) {
  const p = state.player;
  const dx = x - p.x;
  const dy = y - p.y;
  input.up = dy < -12;
  input.down = dy > 12;
  input.left = dx < -12;
  input.right = dx > 12;
  input.sprint = Math.hypot(dx, dy) > 260 && p.stamina > 30;
}

function stopWalking() {
  input.up = input.down = input.left = input.right = input.sprint = false;
}

function hasCampfire(state) {
  return state.world.structures.some((s) => s.kind === STRUCT_CAMPFIRE);
}

function hasBeacon(state) {
  return state.world.structures.some((s) => s.kind === STRUCT_BEACON);
}

function tryCraft(state, id) {
  const recipe = recipeById(id);
  if (!recipe) return false;
  if (craftBlockReason(recipe, state.pack, state.world, state.player.x, state.player.y) !== '') return false;
  craft(recipe, state.pack, state.world, state.player.x, state.player.y, state.player.angle);
  return true;
}

/**
 * One autopilot step: eat when hungry, heal when hurt, build when the pack
 * allows, fight what is close, otherwise walk to the nearest resource and
 * gather it. At night, hug the campfire. Every branch that could strand
 * the pilot — walking to a beacon it cannot light, or to a fire to raise
 * a beacon it cannot afford — checks first and falls through to gathering
 * instead, so the pilot never stands still waiting for nothing.
 */
function autopilot(state, wantBeacon) {
  const p = state.player;
  const world = state.world;
  const night = isNight(world);

  // Stay fed and patched: eat early, keep two bandages ready, cook when
  // the fire is close. A pilot that starves at dusk never sees the beacon.
  if (p.hunger < 60 && packCount(state.pack, ITEM_BERRY) > 0) useHotbarItem(state, 2);
  if (packCount(state.pack, 'bandage') < 2) tryCraft(state, 'bandage');
  if (p.health < 60 && packCount(state.pack, 'bandage') > 0) useHotbarItem(state, 4);
  if (p.health < 70 && packCount(state.pack, 'meal') > 0) useHotbarItem(state, 3);

  if (!hasCampfire(state)) tryCraft(state, 'campfire');
  if (hasCampfire(state) && !world.structures.some((s) => s.kind === 'wall')) tryCraft(state, 'wall');
  if (hasCampfire(state) && !state.axeEquipped && packCount(state.pack, 'axe') === 0) tryCraft(state, 'axe');
  if (hasCampfire(state) && packCount(state.pack, ITEM_MEAT) > 0) tryCraft(state, 'meal');

  if (wantBeacon && hasCampfire(state) && !hasBeacon(state)) {
    // Raise the beacon beside the campfire — but only walk there once the
    // pack actually holds the cost.
    const recipe = recipeById('beacon');
    if (craftBlockReason(recipe, state.pack, state.world, p.x, p.y) === '') {
      const fire = nearestCampfire(world, p.x, p.y, 4000);
      if (fire && distance(p, fire) > 80) {
        walkToward(state, fire.x, fire.y);
        return;
      }
      tryCraft(state, 'beacon');
    }
  }
  if (wantBeacon && hasBeacon(state)) {
    const beacon = world.structures.find((s) => s.kind === STRUCT_BEACON);
    if (beacon && !beacon.lit) {
      if (packCount(state.pack, 'torch') === 0) tryCraft(state, 'torch');
      if (packCount(state.pack, 'torch') > 0) {
        // Only walk to the beacon when it can actually be lit: without a
        // torch, walking there just strands the pilot away from the wood
        // and fiber a torch needs.
        state.torchLit = true;
        if (distance(p, beacon) > 70) {
          walkToward(state, beacon.x, beacon.y);
          return;
        }
        if (tryLightBeacon()) {
          stopWalking();
          return;
        }
      }
    }
  }

  // Fight anything that gets close — unless badly hurt, when the smart
  // move is to run for the fire and the food, not to trade blows. The
  // swing never stops the feet: the pilot fights on the move, kiting the
  // wolf toward the next tree instead of standing in its teeth.
  let threat = null;
  let threatD = 90;
  for (const c of state.creatures) {
    if (c.dead) continue;
    const d = distance(p, c);
    if (d < threatD) { threatD = d; threat = c; }
  }
  if (threat && p.health < 65) {
    const away = Math.atan2(p.y - threat.y, p.x - threat.x);
    walkToward(state, p.x + Math.cos(away) * 300, p.y + Math.sin(away) * 300);
    return;
  }
  if (threat && p.attackTimer <= 0) swingAttack();

  // Night: stay in the firelight. The fire is the only safe place after
  // dark, whatever the distance.
  if (night && hasCampfire(state)) {
    const fire = nearestCampfire(world, p.x, p.y, 4000);
    if (fire) {
      if (distance(p, fire) > 80) {
        walkToward(state, fire.x, fire.y);
        return;
      }
      // Close to the fire: only gather what grows beside it.
      const near = nearestNode(world, p.x, p.y, GATHER_KINDS, 100);
      if (near && p.gatherTimer <= 0) {
        stopWalking();
        gather(near);
        return;
      }
      stopWalking();
      return;
    }
  }

  // Walk to the nearest resource and gather it. While the beacon is the
  // goal, favour whatever it still lacks — but only when one grows close
  // by, so a far rock never drags the pilot across the map. A hungry pilot
  // favours berry bushes above all else, and a pilot without bandages
  // looks for moonherb the same way.
  let node = null;
  if (p.hunger < 60 && packCount(state.pack, ITEM_BERRY) === 0) {
    node = nearestNode(world, p.x, p.y, [KIND_BUSH], 300);
  }
  if (!node && packCount(state.pack, 'bandage') < 2 && packCount(state.pack, ITEM_HERB) === 0) {
    node = nearestNode(world, p.x, p.y, [KIND_HERB], 300);
  }
  if (!node && wantBeacon && hasBeacon(state) && packCount(state.pack, 'torch') === 0) {
    // The beacon stands unlit and there is no torch: favour the wood and
    // fiber a torch is made of.
    for (const kind of [KIND_TREE, KIND_GRASS, KIND_BUSH, KIND_ROCK, KIND_HERB]) {
      node = nearestNode(world, p.x, p.y, [kind], 420);
      if (node) break;
    }
  }
  if (!node && wantBeacon && !hasBeacon(state)) {
    const need = [];
    if (packCount(state.pack, ITEM_STONE) < 6) need.push(KIND_ROCK);
    if (packCount(state.pack, ITEM_WOOD) < 10) need.push(KIND_TREE);
    if (packCount(state.pack, ITEM_FIBER) < 4) need.push(KIND_GRASS);
    for (const kind of need) {
      node = nearestNode(world, p.x, p.y, [kind], 420);
      if (node) break;
    }
  }
  if (!node) node = nearestNode(world, p.x, p.y, GATHER_KINDS, 700);
  if (!node) { stopWalking(); return; }
  const d = distance(p, node);
  if (d < PLAYER.gatherRange - 8) {
    stopWalking();
    if (p.gatherTimer <= 0) gather(node);
  } else {
    walkToward(state, node.x, node.y);
  }
}

function runSim(state, seconds, wantBeacon) {
  state.screen = SCREEN_PLAY;
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (state.screen !== SCREEN_PLAY) break;
    autopilot(state, wantBeacon);
    step(SAMPLE);
  }
  stopWalking();
}

function spawnNear(state, make, dist) {
  const p = state.player;
  const angle = -0.6 + Math.random() * 0.8;
  const x = Math.max(80, Math.min(2520, p.x + Math.cos(angle) * dist));
  const y = Math.max(80, Math.min(1820, p.y + Math.sin(angle) * dist));
  const c = make(x, y);
  state.creatures.push(c);
  return c;
}

/**
 * The staged frame shows a living survivor: if the long simulation ended
 * with the pilot dead, bring the vitals back for the picture. The world —
 * the pack, the structures, the creatures — stays exactly as played.
 */
function ensureAlive(state) {
  const p = state.player;
  if (state.screen === SCREEN_PLAY) return;
  state.screen = SCREEN_PLAY;
  state.won = false;
  p.health = Math.max(p.health, 82);
  p.hunger = Math.max(p.hunger, 68);
  p.warmth = Math.max(p.warmth, 90);
  p.hurtTimer = 0;
  state.message = '';
  state.messageTimer = 0;
}

/** Walk the pilot to the campfire, so the frame holds the survivor, the
 * fire and the beacon together instead of a lone wanderer. */
function walkToFire(state) {
  const fire = state.world.structures.find((s) => s.kind === STRUCT_CAMPFIRE);
  if (!fire) return;
  for (let i = 0; i < 12 * 60; i += 1) {
    if (distance(state.player, fire) < 130) break;
    walkToward(state, fire.x, fire.y);
    step(SAMPLE);
  }
  stopWalking();
}

/**
 * Stage the named scene on `state` and return the screen to draw.
 * The world keeps the exact state the simulation reached: the pack, the
 * structures and the creatures are all real.
 */
export function stageShot(name, state) {
  if (name === 'night') {
    runSim(state, 165, false);
    ensureAlive(state);
    walkToFire(state);
    const np = state.player;
    np.health = Math.max(np.health, 70);
    np.hunger = Math.max(np.hunger, 70);
    np.warmth = Math.max(np.warmth, 90);
    // Deep night: a lit fire, a lit torch, wisps closing in, rain coming down.
    if (packCount(state.pack, 'torch') === 0) tryCraft(state, 'torch');
    if (packCount(state.pack, 'torch') > 0) state.torchLit = true;
    state.world.weather = 'rain';
    state.world.rain = 0.7;
    state.world.clock = 0.78;
    spawnNear(state, createWisp, 300);
    spawnNear(state, createWisp, 380);
    spawnNear(state, createWolf, 420);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'craft') {
    runSim(state, 55, false);
    state.world.clock = 0.3;
    state.craftOpen = true;
    return { screen: SCREEN_PLAY };
  }
  if (name === 'rescue') {
    runSim(state, 240, true);
    ensureAlive(state);
    const beacon = state.world.structures.find((s) => s.kind === STRUCT_BEACON);
    if (beacon) {
      beacon.lit = true;
      state.beaconLit = true;
    }
    state.world.day = 6;
    state.world.clock = 0.06;
    state.world.weather = 'clear';
    state.world.rain = 0;
    state.won = true;
    return { screen: SCREEN_WIN };
  }
  // Cover: a full late-afternoon camp — fire lit, wall up, beacon raised,
  // pack full of wood, stone and berries, a wolf stalking into view.
  runSim(state, 480, true);
  ensureAlive(state);
  walkToFire(state);
  state.world.clock = 0.52;
  state.world.weather = 'clear';
  state.world.rain = 0;
  if (packCount(state.pack, 'torch') === 0) tryCraft(state, 'torch');
  spawnNear(state, createWolf, 330);
  const p = state.player;
  p.health = Math.max(p.health, 86);
  p.hunger = Math.max(p.hunger, 72);
  p.warmth = Math.max(p.warmth, 88);
  return { screen: SCREEN_PLAY };
}
