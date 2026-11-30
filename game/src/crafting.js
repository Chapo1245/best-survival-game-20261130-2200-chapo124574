// Items, the pack that holds them, and every recipe: what gathering
// turns into, and what crafting turns into. A recipe is a cost, a result,
// and the one rule that gates it (near a fire, a lit beacon, and so on).
import { STRUCT_CAMPFIRE, STRUCT_BEACON, nearestCampfire } from './world.js';
import { FIRE } from './config.js';

export const ITEM_WOOD = 'wood';
export const ITEM_STONE = 'stone';
export const ITEM_FIBER = 'fiber';
export const ITEM_BERRY = 'berry';
export const ITEM_HERB = 'herb';
export const ITEM_MEAT = 'meat';
export const ITEM_MEAL = 'meal';
export const ITEM_TORCH = 'torch';
export const ITEM_AXE = 'axe';
export const ITEM_BANDAGE = 'bandage';

export const ITEMS = {
  [ITEM_WOOD]: { name: 'Wood', color: '#a4713b', emoji: '🪵', desc: 'Chopped from pine trees.' },
  [ITEM_STONE]: { name: 'Stone', color: '#9aa3ad', emoji: '🪨', desc: 'Cracked out of grey boulders.' },
  [ITEM_FIBER]: { name: 'Fiber', color: '#c9b458', emoji: '🌾', desc: 'Tough grass, good for rope.' },
  [ITEM_BERRY]: { name: 'Berries', color: '#c94f6d', emoji: '🫐', desc: 'Sweet emberberries. +12 hunger.' },
  [ITEM_HERB]: { name: 'Moonherb', color: '#7ec98a', emoji: '🌿', desc: 'Pale herb. Heals in a bandage.' },
  [ITEM_MEAT]: { name: 'Raw Meat', color: '#d97b6c', emoji: '🍖', desc: 'Wolf meat. Cook it at a fire.' },
  [ITEM_MEAL]: { name: 'Cooked Meal', color: '#e8a94e', emoji: '🍲', desc: 'Warm food. +38 hunger, +6 health.' },
  [ITEM_TORCH]: { name: 'Torch', color: '#ff9d2e', emoji: '🔥', desc: 'Light for the dark. Keeps wisps shy.' },
  [ITEM_AXE]: { name: 'Stone Axe', color: '#b08d57', emoji: '🪓', desc: 'Gather twice as fast.' },
  [ITEM_BANDAGE]: { name: 'Bandage', color: '#e8e3d3', emoji: '🩹', desc: 'Wraps a wound. +30 health.' },
};

/** The hotbar: five slots the player picks with keys 1-5 or a click. */
export const HOTBAR = [ITEM_AXE, ITEM_TORCH, ITEM_BERRY, ITEM_MEAL, ITEM_BANDAGE];

export function createPack() {
  return {
    [ITEM_WOOD]: 0, [ITEM_STONE]: 0, [ITEM_FIBER]: 0, [ITEM_BERRY]: 0,
    [ITEM_HERB]: 0, [ITEM_MEAT]: 0, [ITEM_MEAL]: 0, [ITEM_TORCH]: 0,
    [ITEM_AXE]: 0, [ITEM_BANDAGE]: 0,
  };
}

export function packCount(pack, item) {
  return pack[item] ?? 0;
}

export function packAdd(pack, item, n) {
  pack[item] = (pack[item] ?? 0) + n;
}

export function packTake(pack, item, n) {
  if ((pack[item] ?? 0) < n) return false;
  pack[item] -= n;
  return true;
}

export function packTotal(pack) {
  return Object.values(pack).reduce((sum, n) => sum + n, 0);
}

// ---- Recipes ----
// cost: what the pack pays. makes: what appears. needsFire: cook only
// beside a lit campfire. place: build it in the world at the player's feet.
export const RECIPES = [
  {
    id: 'campfire', name: 'Campfire', icon: '🔥',
    cost: { [ITEM_WOOD]: 6, [ITEM_STONE]: 4 },
    desc: 'Warmth, light, and a place to cook. Wisps burn near it.',
    place: STRUCT_CAMPFIRE,
  },
  {
    id: 'wall', name: 'Wooden Wall', icon: '🪵',
    cost: { [ITEM_WOOD]: 5 },
    desc: 'A stout pine wall. Wolves chew through it instead of you.',
    place: 'wall',
  },
  {
    id: 'beacon', name: 'Signal Beacon', icon: '🗼',
    cost: { [ITEM_WOOD]: 10, [ITEM_STONE]: 6, [ITEM_FIBER]: 4 },
    desc: 'Stack it high and light it: the rescue ship sees the smoke.',
    place: STRUCT_BEACON,
  },
  {
    id: 'torch', name: 'Torch', icon: '🔦',
    cost: { [ITEM_WOOD]: 2, [ITEM_FIBER]: 2 },
    makes: { [ITEM_TORCH]: 1 },
    desc: 'Carry light into the night.',
  },
  {
    id: 'axe', name: 'Stone Axe', icon: '🪓',
    cost: { [ITEM_WOOD]: 3, [ITEM_STONE]: 2 },
    makes: { [ITEM_AXE]: 1 },
    desc: 'Gather wood and stone twice as fast.',
  },
  {
    id: 'meal', name: 'Cooked Meal', icon: '🍲',
    cost: { [ITEM_BERRY]: 2, [ITEM_MEAT]: 1 },
    makes: { [ITEM_MEAL]: 1 },
    needsFire: true,
    desc: 'Needs a campfire nearby. +38 hunger, +6 health.',
  },
  {
    id: 'roast', name: 'Roast Meat', icon: '🍖',
    cost: { [ITEM_MEAT]: 1 },
    makes: { [ITEM_MEAL]: 1 },
    needsFire: true,
    desc: 'Needs a campfire nearby. Plain but filling.',
  },
  {
    id: 'bandage', name: 'Bandage', icon: '🩹',
    cost: { [ITEM_FIBER]: 2, [ITEM_HERB]: 1 },
    makes: { [ITEM_BANDAGE]: 1 },
    desc: 'Wraps a wound. +30 health when used.',
  },
];

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id);
}

/** Why a recipe cannot be crafted right now, or '' when it can. */
export function craftBlockReason(recipe, pack, world, px, py) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if (packCount(pack, item) < n) return `Need ${n} ${ITEMS[item].name}`;
  }
  if (recipe.needsFire) {
    const fire = nearestCampfire(world, px, py, FIRE.cookRadius);
    if (!fire) return 'Need a lit campfire nearby';
  }
  if (recipe.id === 'beacon' && world.structures.some((s) => s.kind === STRUCT_BEACON)) {
    return 'Beacon already built';
  }
  return '';
}

/** Pay the cost and apply the result. Returns the placed structure or null. */
export function craft(recipe, pack, world, px, py, faceAngle) {
  for (const [item, n] of Object.entries(recipe.cost)) packTake(pack, item, n);
  if (recipe.makes) {
    for (const [item, n] of Object.entries(recipe.makes)) packAdd(pack, item, n);
    return null;
  }
  if (recipe.place) {
    const dist = recipe.place === 'wall' ? 52 : 46;
    const x = px + Math.cos(faceAngle) * dist;
    const y = py + Math.sin(faceAngle) * dist;
    const structure = {
      kind: recipe.place, x, y,
      hp: recipe.place === 'wall' ? 60 : 100,
      maxHp: recipe.place === 'wall' ? 60 : 100,
      lit: recipe.place === STRUCT_CAMPFIRE,
      built: 0,
    };
    world.structures.push(structure);
    return structure;
  }
  return null;
}

/** Use the selected hotbar item. Returns a note for the message line. */
export function useHotbarItem(state, slot) {
  const item = HOTBAR[slot];
  const pack = state.pack;
  const player = state.player;
  if (item === ITEM_AXE) {
    state.axeEquipped = !state.axeEquipped && packCount(pack, ITEM_AXE) > 0;
    return state.axeEquipped ? 'Stone axe ready — gathering is faster' : 'Axe stowed';
  }
  if (item === ITEM_TORCH) {
    if (packCount(pack, ITEM_TORCH) <= 0) return 'No torch — craft one (B)';
    state.torchLit = !state.torchLit;
    return state.torchLit ? 'Torch lit' : 'Torch doused';
  }
  if (item === ITEM_BERRY) {
    if (!packTake(pack, ITEM_BERRY, 1)) return 'No berries — pick the red bushes';
    player.hunger = Math.min(100, player.hunger + 12);
    return 'Ate berries (+12 hunger)';
  }
  if (item === ITEM_MEAL) {
    if (!packTake(pack, ITEM_MEAL, 1)) return 'No cooked meal — cook at a campfire (B)';
    player.hunger = Math.min(100, player.hunger + 38);
    player.health = Math.min(100, player.health + 6);
    return 'Ate a warm meal (+38 hunger, +6 health)';
  }
  if (item === ITEM_BANDAGE) {
    if (!packTake(pack, ITEM_BANDAGE, 1)) return 'No bandage — craft one (B)';
    if (player.health >= 100) { packAdd(pack, ITEM_BANDAGE, 1); return 'Already at full health'; }
    player.health = Math.min(100, player.health + 30);
    return 'Bandaged up (+30 health)';
  }
  return '';
}
