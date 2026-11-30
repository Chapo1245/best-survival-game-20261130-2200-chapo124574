// Boot and the one loop: input every frame, the world in fixed 1/60 s
// steps, the renderer painting what is there. Screens: title, play,
// paused, game over, win. ?seed=N fixes the island. ?shot=cover|night|
// craft|rescue (with &seed=N) stages that scene instead of running the
// loop, paints it, and sets window.__shotReady for a screenshot.
import { STEP, PLAYER, WOLF, WISP, FIRE, TORCH, BEACON, NIGHTS_TO_WIN, BEST_KEY, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createWorld, stepWorld, isNight, nearestNode, nearestStructure, nearestCampfire, tileAt, isWaterTile, EVENT_NIGHT, EVENT_DAWN, KIND_TREE, KIND_ROCK, KIND_BUSH, KIND_GRASS, KIND_HERB, STRUCT_CAMPFIRE, STRUCT_BEACON } from './world.js';
import { createPlayer, createWolf, createWisp, createParticles, addParticles, stepParticles, clampToWorld, distance, angleTo } from './entities.js';
import { createPack, packAdd, packCount, RECIPES, recipeById, craftBlockReason, craft, useHotbarItem, ITEM_WOOD, ITEM_STONE, ITEM_FIBER, ITEM_BERRY, ITEM_HERB, ITEM_MEAT, ITEM_MEAL, ITEM_TORCH, ITEM_AXE } from './crafting.js';
import { createInput, takePressed, takeHotbar, ACTION_USE, ACTION_CRAFT_MENU, ACTION_PAUSE, ACTION_CONFIRM, ACTION_MUTE } from './input.js';
import { createAudio, playChop, playPickup, playHurt, playGrowl, playCraft, playEat, playWin, playWisp, setFireSound } from './audio.js';
import { createRenderer, render, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const GATHER_KINDS = [KIND_TREE, KIND_ROCK, KIND_BUSH, KIND_GRASS, KIND_HERB];

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const audio = createAudio();
export const input = createInput(canvas);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best then lasts this visit only.
  }
}

function newState() {
  const rng = createRandom(seed);
  const world = createWorld(rng);
  const player = createPlayer(WORLD.width / 2, WORLD.height / 2 + 120);
  return {
    time: 0,
    screen: SCREEN_TITLE,
    world, player,
    rng,
    pack: createPack(),
    creatures: [],
    particles: createParticles(),
    floaters: [],
    selectedSlot: 0,
    axeEquipped: false,
    torchLit: false,
    craftOpen: false,
    craftRows: [],
    craftApi: { RECIPES, craftBlockReason },
    message: '',
    messageTimer: 0,
    bestNights: readBest(),
    won: false,
    beaconLit: false,
    stats: { wood: 0, stone: 0, wolves: 0, wisps: 0, nights: 0 },
    spawnTimer: 25,
    wispTimer: 3,
    wolfCount: 0,
  };
}

let state = newState();

function say(text) {
  state.message = text;
  state.messageTimer = 4;
  statusEl.textContent = text;
}

function addFloater(x, y, text, color) {
  state.floaters.push({ x, y, text, color, life: 1.1, maxLife: 1.1 });
  if (state.floaters.length > 24) state.floaters.shift();
}

function nodeYield(node) {
  if (node.kind === KIND_TREE) return [[ITEM_WOOD, state.axeEquipped ? 2 : 1]];
  if (node.kind === KIND_ROCK) return [[ITEM_STONE, state.axeEquipped ? 2 : 1]];
  if (node.kind === KIND_BUSH) return [[ITEM_BERRY, 3]];
  if (node.kind === KIND_GRASS) return [[ITEM_FIBER, 2]];
  if (node.kind === KIND_HERB) return [[ITEM_HERB, 1]];
  return [];
}

function gather(node) {
  const p = state.player;
  p.gatherTimer = PLAYER.gatherCooldown;
  p.swing = 1;
  p.swingAngle = angleTo(p, node);
  node.hp -= 1;
  playChop(audio);
  addParticles(state.particles, node.x, node.y - 10, node.kind === KIND_ROCK ? '#9aa3ad' : '#7ec850', 6, 90, 0.5, 3);
  if (node.hp > 0) return;
  node.gone = true;
  node.respawn = 70;
  const yields = nodeYield(node);
  for (const [item, n] of yields) {
    packAdd(state.pack, item, n);
    addFloater(node.x, node.y - 24, `+${n}`, '#ffd23e');
    if (item === ITEM_WOOD) state.stats.wood += n;
    if (item === ITEM_STONE) state.stats.stone += n;
  }
  playPickup(audio);
  say(`Gathered ${yields.map(([item, n]) => `${n} ${item}`).join(', ')}`);
}

function swingAttack() {
  const p = state.player;
  p.attackTimer = PLAYER.attackCooldown;
  p.swing = 1;
  // Aim at the nearest creature in range first (so a click near a wolf
  // fights the wolf); otherwise at the mouse in world space.
  let target = null;
  let targetD = PLAYER.attackRange + 40;
  for (const c of state.creatures) {
    if (c.dead) continue;
    const d = distance(p, c);
    if (d < targetD) { targetD = d; target = c; }
  }
  if (target) {
    p.swingAngle = angleTo(p, target);
  } else {
    const wx = input.mouseX + renderer.camX;
    const wy = input.mouseY + renderer.camY;
    p.swingAngle = Math.atan2(wy - p.y, wx - p.x);
  }
  p.angle = p.swingAngle;
  playChop(audio);
  let hitAnything = false;
  for (const c of state.creatures) {
    if (c.dead) continue;
    const d = distance(p, c);
    const range = PLAYER.attackRange + (c.kind === 'wolf' ? WOLF.radius : WISP.radius);
    if (d > range) continue;
    const a = Math.abs(((angleTo(p, c) - p.swingAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (a > PLAYER.attackArc / 2 + 0.35) continue;
    c.hp -= state.axeEquipped ? 14 : 9;
    c.hurtTimer = 0.35;
    hitAnything = true;
    addParticles(state.particles, c.x, c.y, '#e05a4e', 8, 130, 0.45, 3.5);
    addFloater(c.x, c.y - 22, `-${state.axeEquipped ? 14 : 9}`, '#ff8a7a');
    if (c.hp <= 0) killCreature(c);
  }
  if (!hitAnything) {
    // A swing at nothing still gathers a node in front of you.
    const node = nearestNode(state.world, p.x + Math.cos(p.swingAngle) * 40, p.y + Math.sin(p.swingAngle) * 40, GATHER_KINDS, PLAYER.gatherRange);
    if (node) gather(node);
  }
}

function killCreature(c) {
  c.dead = true;
  addParticles(state.particles, c.x, c.y, c.kind === 'wolf' ? '#6e6e78' : '#8f7bff', 16, 160, 0.7, 4);
  if (c.kind === 'wolf') {
    state.stats.wolves += 1;
    packAdd(state.pack, ITEM_MEAT, WOLF.meatDrop);
    say(`Wolf driven off — +${WOLF.meatDrop} raw meat (cook it at a fire)`);
  } else {
    state.stats.wisps += 1;
    packAdd(state.pack, ITEM_FIBER, 1);
    say('Wisp scattered — +1 fiber');
  }
}

function hurtPlayer(amount, source) {
  const p = state.player;
  if (state.screen !== SCREEN_PLAY || state.won) return;
  p.health -= amount;
  p.hurtTimer = 0.6;
  // A slow drain (cold, hunger) ticks every step: it hurts silently, with
  // no floater and no shake per tick, or the screen fills with pink dust.
  if (amount >= 1) {
    renderer.shake = 7;
    playHurt(audio);
    addFloater(p.x, p.y - 28, `-${Math.ceil(amount)}`, '#ff8a7a');
  }
  if (p.health <= 0) {
    p.health = 0;
    state.screen = SCREEN_OVER;
    if (state.world.day - 1 > state.bestNights) {
      state.bestNights = state.world.day - 1;
      saveBest(state.bestNights);
    }
    say(`The wilds took you — ${source}`);
  }
}

function spawnWolf() {
  const p = state.player;
  const angle = Math.random() * Math.PI * 2;
  const dist = 520 + Math.random() * 160;
  const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(angle) * dist));
  const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(angle) * dist));
  state.creatures.push(createWolf(x, y));
  state.wolfCount += 1;
  if (distance(p, { x, y }) < 420) playGrowl(audio);
}

function spawnWisp() {
  const p = state.player;
  const angle = Math.random() * Math.PI * 2;
  const dist = 460 + Math.random() * 140;
  const x = Math.max(60, Math.min(WORLD.width - 60, p.x + Math.cos(angle) * dist));
  const y = Math.max(60, Math.min(WORLD.height - 60, p.y + Math.sin(angle) * dist));
  state.creatures.push(createWisp(x, y));
  playWisp(audio);
}

function stepPlayer(dt) {
  const p = state.player;
  const world = state.world;
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const moving = mx !== 0 || my !== 0;
  p.moving = moving;
  if (moving) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    const wantSprint = input.sprint && p.stamina > 1 && p.hunger > 5;
    p.sprinting = wantSprint;
    const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.speed;
    p.x += mx * speed * dt;
    p.y += my * speed * dt;
    p.angle = Math.atan2(my, mx);
    if (wantSprint) p.stamina = Math.max(0, p.stamina - PLAYER.sprintStamina * dt);
    p.stepTimer += dt;
  } else {
    p.sprinting = false;
  }
  if (!p.sprinting) p.stamina = Math.min(PLAYER.maxStamina, p.stamina + PLAYER.staminaRegen * dt);
  clampToWorld(p, PLAYER.radius);
  // Water slows you and chills you; the pond is not a shortcut.
  if (isWaterTile(tileAt(world, p.x, p.y))) {
    p.x -= mx * PLAYER.speed * dt * 0.45;
    p.y -= my * PLAYER.speed * dt * 0.45;
    p.warmth = Math.max(0, p.warmth - 4 * dt);
  }
  p.attackTimer = Math.max(0, p.attackTimer - dt);
  p.gatherTimer = Math.max(0, p.gatherTimer - dt);
  p.hurtTimer = Math.max(0, p.hurtTimer - dt);
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 3.2);

  // Hunger always falls; faster at night. Starving hurts.
  const night = isNight(world);
  p.hunger = Math.max(0, p.hunger - (PLAYER.hungerPerSecond + (night ? PLAYER.hungerNightExtra : 0)) * dt);
  if (p.hunger <= 0) hurtPlayer(PLAYER.starveDamage * dt, 'starved');

  // Warmth: the night and the rain steal it; fire gives it back.
  const nearFire = nearestCampfire(world, p.x, p.y, FIRE.warmthRadius);
  const fireLit = Boolean(nearFire);
  if (fireLit || state.torchLit) {
    p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + PLAYER.warmthFireGain * dt);
  } else {
    let drain = 0;
    if (night) drain += PLAYER.warmthNightDrain;
    if (world.rain > 0.3) drain += PLAYER.warmthRainDrain * world.rain;
    p.warmth = Math.max(0, p.warmth - drain * dt);
  }
  if (p.warmth <= 0) hurtPlayer(PLAYER.coldDamage * dt, 'froze in the dark');
}

function stepCreatures(dt) {
  const p = state.player;
  const world = state.world;
  const night = isNight(world);
  for (const c of state.creatures) {
    if (c.dead) continue;
    c.hurtTimer = Math.max(0, c.hurtTimer - dt);
    const d = distance(p, c);
    if (c.kind === 'wolf') {
      c.biteTimer = Math.max(0, c.biteTimer - dt);
      if (d < WOLF.sight) {
        c.state = 'chase';
        // A wall between wolf and player gets chewed instead.
        const wall = nearestStructure(world, c.x, c.y, 60);
        if (wall && wall.kind === 'wall' && d < 240) {
          c.targetWall = wall;
          c.angle = angleTo(c, wall);
          wall.hp -= 12 * dt;
          if (wall.hp <= 0) {
            world.structures.splice(world.structures.indexOf(wall), 1);
            say('A wolf tore down your wall!');
          }
        } else {
          c.targetWall = null;
          c.angle = angleTo(c, p);
          const speed = WOLF.chaseSpeed;
          c.x += Math.cos(c.angle) * speed * dt;
          c.y += Math.sin(c.angle) * speed * dt;
        }
        if (d < WOLF.radius + PLAYER.radius + 6 && c.biteTimer <= 0) {
          c.biteTimer = WOLF.biteCooldown;
          hurtPlayer(WOLF.bite, 'a wolf');
        }
      } else {
        c.state = 'roam';
        c.roamTimer -= dt;
        if (c.roamTimer <= 0) {
          c.roamAngle = Math.random() * Math.PI * 2;
          c.roamTimer = 2 + Math.random() * 3;
        }
        c.angle = c.roamAngle;
        c.x += Math.cos(c.angle) * WOLF.speed * 0.45 * dt;
        c.y += Math.sin(c.angle) * WOLF.speed * 0.45 * dt;
      }
      clampToWorld(c, WOLF.radius);
    } else {
      // Wisp: drifts until it sees you, then closes in; fire burns it.
      c.touchTimer = Math.max(0, c.touchTimer - dt);
      const fire = nearestCampfire(world, c.x, c.y, FIRE.lightRadius);
      if (fire) {
        c.hp -= WISP.fireDamage * dt;
        addParticles(state.particles, c.x, c.y, '#ff9d2e', 2, 40, 0.3, 2.5);
        if (c.hp <= 0) { killCreature(c); continue; }
      }
      if (d < WISP.sight) {
        c.state = 'chase';
        c.angle = angleTo(c, p);
        const speed = state.torchLit ? WISP.chaseSpeed * 0.8 : WISP.chaseSpeed;
        c.x += Math.cos(c.angle) * speed * dt;
        c.y += Math.sin(c.angle) * speed * dt;
        if (d < WISP.radius + PLAYER.radius + 4 && c.touchTimer <= 0) {
          c.touchTimer = WISP.touchCooldown;
          hurtPlayer(WISP.touch, 'a wisp');
        }
      } else {
        c.state = 'drift';
        c.driftTimer -= dt;
        if (c.driftTimer <= 0) {
          c.driftAngle = Math.random() * Math.PI * 2;
          c.driftTimer = 2 + Math.random() * 3;
        }
        c.angle = c.driftAngle;
        c.x += Math.cos(c.angle) * WISP.speed * 0.4 * dt;
        c.y += Math.sin(c.angle) * WISP.speed * 0.4 * dt;
      }
      clampToWorld(c, WISP.radius);
    }
  }
  state.creatures = state.creatures.filter((c) => !c.dead);
}

function stepSpawns(dt) {
  const night = isNight(state.world);
  state.spawnTimer -= dt;
  if (state.spawnTimer <= 0) {
    const aliveWolves = state.creatures.filter((c) => c.kind === 'wolf').length;
    const maxWolves = night ? 3 : 2;
    if (aliveWolves < maxWolves) spawnWolf();
    state.spawnTimer = night ? 22 : 35;
  }
  if (night) {
    state.wispTimer -= dt;
    if (state.wispTimer <= 0) {
      const aliveWisps = state.creatures.filter((c) => c.kind === 'wisp').length;
      if (aliveWisps < 2 + Math.min(2, state.world.day)) spawnWisp();
      state.wispTimer = 10;
    }
  } else {
    // Dawn burns the wisps away.
    for (const c of state.creatures) {
      if (c.kind === 'wisp') {
        c.hp -= 20 * dt;
        if (c.hp <= 0) killCreature(c);
      }
    }
  }
}

function stepStructures(dt) {
  for (const s of state.world.structures) {
    if (s.kind === STRUCT_CAMPFIRE && s.lit) {
      // A campfire crackles and throws sparks; its light is the safe zone.
      if (Math.random() < dt * 6) {
        addParticles(state.particles, s.x + (Math.random() - 0.5) * 10, s.y - 8, '#ff9d2e', 1, 26, 0.9, 2.5);
      }
    }
  }
  const nearFire = nearestCampfire(state.world, state.player.x, state.player.y, FIRE.lightRadius);
  setFireSound(audio, Boolean(nearFire));
}

function tryLightBeacon() {
  const beacon = state.world.structures.find((s) => s.kind === STRUCT_BEACON);
  if (!beacon || beacon.lit) return false;
  const d = distance(state.player, beacon);
  if (d > 90) return false;
  if (!state.torchLit && packCount(state.pack, ITEM_TORCH) <= 0) {
    say('Need a lit torch to light the beacon — craft one (B)');
    return false;
  }
  beacon.lit = true;
  state.beaconLit = true;
  playCraft(audio);
  say('The beacon is lit! Survive until dawn — rescue is coming.');
  return true;
}

function checkWin() {
  if (state.won || state.screen !== SCREEN_PLAY) return;
  const beacon = state.world.structures.find((s) => s.kind === STRUCT_BEACON);
  if (beacon && beacon.lit && state.world.day > NIGHTS_TO_WIN && !isNight(state.world)) {
    state.won = true;
    state.screen = SCREEN_WIN;
    playWin(audio);
    if (NIGHTS_TO_WIN > state.bestNights) {
      state.bestNights = NIGHTS_TO_WIN;
      saveBest(NIGHTS_TO_WIN);
    }
  }
}

function step(dt) {
  state.time += dt;
  if (state.messageTimer > 0) state.messageTimer -= dt;
  stepParticles(state.particles, dt);
  for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
    const f = state.floaters[i];
    f.life -= dt;
    f.y -= 22 * dt;
    if (f.life <= 0) state.floaters.splice(i, 1);
  }
  if (state.screen !== SCREEN_PLAY) return;
  const events = stepWorld(state.world, dt);
  if (events & EVENT_NIGHT) {
    say(`Night ${state.world.day} falls — the wisps rise. Get to your fire!`);
    state.stats.nights += 1;
  }
  if (events & EVENT_DAWN) {
    say(`Dawn of day ${state.world.day} — you survived the night.`);
    if (state.world.day - 1 > state.bestNights) {
      state.bestNights = state.world.day - 1;
      saveBest(state.bestNights);
    }
  }
  stepPlayer(dt);
  stepCreatures(dt);
  stepSpawns(dt);
  stepStructures(dt);
  checkWin();
  if (state.screen === SCREEN_PLAY && state.player.health <= 0) state.screen = SCREEN_OVER;
}

function handleAction(action) {
  if (action === ACTION_MUTE) {
    audio.muted = !audio.muted;
    say(audio.muted ? 'Sound off' : 'Sound on');
    return;
  }
  if (state.screen === SCREEN_TITLE) {
    if (action === ACTION_CONFIRM) state.screen = SCREEN_PLAY;
    return;
  }
  if (state.screen === SCREEN_OVER || state.screen === SCREEN_WIN) {
    if (action === ACTION_CONFIRM) {
      state = newState();
      state.screen = SCREEN_PLAY;
    }
    return;
  }
  if (action === ACTION_PAUSE) {
    if (state.craftOpen) { state.craftOpen = false; return; }
    state.screen = state.screen === SCREEN_PAUSED ? SCREEN_PLAY : SCREEN_PAUSED;
    return;
  }
  if (state.screen !== SCREEN_PLAY) return;
  if (action === ACTION_CRAFT_MENU) {
    state.craftOpen = !state.craftOpen;
    return;
  }
  if (action === ACTION_CONFIRM) {
    // Space swings the axe, same as a mouse click.
    if (!state.craftOpen && state.player.attackTimer <= 0) swingAttack();
    return;
  }
  if (action === ACTION_USE) {
    if (state.craftOpen) return;
    // Lighting the beacon takes priority over eating when close to it.
    if (tryLightBeacon()) return;
    const note = useHotbarItem(state, state.selectedSlot);
    if (note) {
      say(note);
      if (note.startsWith('Ate') || note.startsWith('Bandaged')) playEat(audio);
    }
  }
}

function handleClick() {
  if (state.screen === SCREEN_TITLE) {
    state.screen = SCREEN_PLAY;
    return;
  }
  if (state.screen === SCREEN_OVER || state.screen === SCREEN_WIN) return;
  if (state.screen !== SCREEN_PLAY) return;
  if (state.craftOpen) {
    // Click a recipe row to craft it.
    for (const row of state.craftRows) {
      if (input.mouseX >= row.x && input.mouseX <= row.x + row.w && input.mouseY >= row.y && input.mouseY <= row.y + row.h) {
        const reason = craftBlockReason(row.recipe, state.pack, state.world, state.player.x, state.player.y);
        if (reason !== '') { say(reason); return; }
        const placed = craft(row.recipe, state.pack, state.world, state.player.x, state.player.y, state.player.angle);
        playCraft(audio);
        if (placed) {
          addParticles(state.particles, placed.x, placed.y, '#e8a94e', 14, 110, 0.6, 3.5);
          say(placed.kind === STRUCT_CAMPFIRE ? 'Campfire built — warmth and light' : placed.kind === STRUCT_BEACON ? 'Beacon raised — light it with your torch' : 'Wall raised');
        } else {
          say(`Crafted ${row.recipe.name}`);
        }
        return;
      }
    }
    return;
  }
  // Click in the world: swing at what is under the cursor.
  if (state.player.attackTimer <= 0) swingAttack();
}

let last = performance.now();
let mouseWasDown = false;

function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - last) / 1000);
  last = now;
  const pressed = takePressed(input);
  for (const action of pressed) handleAction(action);
  const slot = takeHotbar(input);
  if (slot >= 0) state.selectedSlot = slot;
  if (input.mouseDown && !mouseWasDown) handleClick();
  mouseWasDown = input.mouseDown;
  let acc = dt;
  while (acc > 0) {
    const h = Math.min(STEP, acc);
    step(h);
    acc -= h;
  }
  render(renderer, state);
  requestAnimationFrame(frame);
}

if (shot) {
  // A staged screenshot: play the real rules forward with the autopilot,
  // paint the frame, and tell the screenshot tool it is ready.
  const staged = stageShot(shot, state);
  state.screen = staged.screen;
  render(renderer, state);
  render(renderer, state);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}

// The screenshot stager drives these: it plays the real game forward.
export { step, gather, swingAttack, tryLightBeacon, say };
