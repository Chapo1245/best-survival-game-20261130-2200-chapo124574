// Everything the eye sees: the island, the survivor and the creatures,
// the campfire light in the dark, and the HUD in the same wood-and-ember
// art as the world. One canvas, drawn fresh every frame.
import { VIEW, WORLD, FIRE, TORCH, BEACON } from './config.js';
import { tileAt, tileKindName, isNight, daylight, KIND_TREE, KIND_ROCK, KIND_BUSH, KIND_GRASS, KIND_HERB, STRUCT_CAMPFIRE, STRUCT_WALL, STRUCT_BEACON } from './world.js';
import { ITEMS, HOTBAR, packCount } from './crafting.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const TILE_COLORS = {
  grass: ['#5d8a46', '#547f3f', '#65934c', '#4f7a3c'],
  dirt: ['#8a6b45', '#7d603d'],
  sand: ['#c9b078', '#bfa668'],
  water: ['#3f7d9e', '#37718f'],
  flower: ['#5d8a46', '#547f3f'],
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  // The night is painted on its own canvas, so the light holes punched
  // through it can never erase the world underneath.
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = VIEW.width;
  lightCanvas.height = VIEW.height;
  return { canvas, ctx, lightCanvas, camX: 0, camY: 0, shake: 0 };
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(12, 16, 12, 0.72)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#2a2f26';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  if (text !== undefined) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
  }
}

function drawTree(ctx, x, y, size, sway, hp, maxHp) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(sway) * 0.03);
  ctx.scale(size, size);
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(-4, -6, 8, 16);
  ctx.fillStyle = '#2f6b2e';
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.lineTo(17, -8);
  ctx.lineTo(-17, -8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a7d38';
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(13, -4);
  ctx.lineTo(-13, -4);
  ctx.closePath();
  ctx.fill();
  if (hp < maxHp) {
    ctx.fillStyle = '#222';
    ctx.fillRect(-12, -52, 24, 4);
    ctx.fillStyle = '#e8a94e';
    ctx.fillRect(-12, -52, 24 * (hp / maxHp), 4);
  }
  ctx.restore();
}

function drawRock(ctx, x, y, size, hp, maxHp) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = '#8b939e';
  ctx.beginPath();
  ctx.moveTo(-16, 8);
  ctx.lineTo(-12, -10);
  ctx.lineTo(2, -16);
  ctx.lineTo(16, -4);
  ctx.lineTo(14, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#aab2bd';
  ctx.beginPath();
  ctx.moveTo(-12, -10);
  ctx.lineTo(2, -16);
  ctx.lineTo(10, -8);
  ctx.lineTo(-4, -2);
  ctx.closePath();
  ctx.fill();
  if (hp < maxHp) {
    ctx.fillStyle = '#222';
    ctx.fillRect(-12, -24, 24, 4);
    ctx.fillStyle = '#e8a94e';
    ctx.fillRect(-12, -24, 24 * (hp / maxHp), 4);
  }
  ctx.restore();
}

function drawBush(ctx, x, y, size, hp, maxHp) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = '#3f7a34';
  ctx.beginPath();
  ctx.arc(-8, 0, 9, 0, Math.PI * 2);
  ctx.arc(6, -3, 10, 0, Math.PI * 2);
  ctx.arc(0, 4, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c94f6d';
  for (const [bx, by] of [[-8, -2], [6, -6], [2, 4], [-2, -8]]) {
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (hp < maxHp) {
    ctx.fillStyle = '#222';
    ctx.fillRect(-12, -18, 24, 4);
    ctx.fillStyle = '#e8a94e';
    ctx.fillRect(-12, -18, 24 * (hp / maxHp), 4);
  }
  ctx.restore();
}

function drawGrassTuft(ctx, x, y, sway) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#c9b458';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 4, 0);
    ctx.quadraticCurveTo(i * 4 + Math.sin(sway + i) * 3, -10, i * 5 + Math.sin(sway + i) * 5, -16);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHerb(ctx, x, y, sway) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = '#7ec98a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(Math.sin(sway) * 4, -10, 0, -18);
  ctx.stroke();
  ctx.fillStyle = '#dfe9ff';
  ctx.beginPath();
  ctx.arc(0, -20, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(0, -20, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCampfire(ctx, s, time) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = '#7a7d84';
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 12, Math.sin(a) * 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-12, 8);
  ctx.lineTo(12, -6);
  ctx.moveTo(12, 8);
  ctx.lineTo(-12, -6);
  ctx.stroke();
  if (s.lit) {
    const flick = 1 + Math.sin(time * 9 + s.x) * 0.15 + Math.sin(time * 23) * 0.08;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(0, -26 * flick);
    ctx.quadraticCurveTo(10, -8, 6, 2);
    ctx.quadraticCurveTo(0, 6, -6, 2);
    ctx.quadraticCurveTo(-10, -8, 0, -26 * flick);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(0, -16 * flick);
    ctx.quadraticCurveTo(6, -4, 3, 2);
    ctx.quadraticCurveTo(0, 5, -3, 2);
    ctx.quadraticCurveTo(-6, -4, 0, -16 * flick);
    ctx.fill();
  }
  ctx.restore();
}

function drawWall(ctx, s) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = '#8a6b3f';
  ctx.fillRect(-26, -14, 52, 26);
  ctx.fillStyle = '#a37c46';
  ctx.fillRect(-26, -14, 52, 6);
  ctx.strokeStyle = '#5d4423';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i += 1) {
    ctx.beginPath();
    ctx.moveTo(i * 17, -14);
    ctx.lineTo(i * 17, 12);
    ctx.stroke();
  }
  if (s.hp < s.maxHp) {
    ctx.fillStyle = '#222';
    ctx.fillRect(-26, -22, 52, 5);
    ctx.fillStyle = '#e05a4e';
    ctx.fillRect(-26, -22, 52 * (s.hp / s.maxHp), 5);
  }
  ctx.restore();
}

function drawBeacon(ctx, s, time) {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(-5, -52, 10, 56);
  ctx.fillStyle = '#8a6b3f';
  ctx.beginPath();
  ctx.moveTo(-20, -46);
  ctx.lineTo(20, -46);
  ctx.lineTo(12, -30);
  ctx.lineTo(-12, -30);
  ctx.closePath();
  ctx.fill();
  if (s.lit) {
    const flick = 1 + Math.sin(time * 7) * 0.12;
    const grad = ctx.createRadialGradient(0, -58, 2, 0, -58, 60 * flick);
    grad.addColorStop(0, 'rgba(255, 210, 62, 0.95)');
    grad.addColorStop(0.4, 'rgba(255, 157, 46, 0.55)');
    grad.addColorStop(1, 'rgba(255, 157, 46, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -58, 60 * flick, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(0, -58, 12, 0, Math.PI * 2);
    ctx.fill();
    // Smoke rising to the rescue ship.
    ctx.fillStyle = 'rgba(220, 220, 220, 0.35)';
    for (let i = 0; i < 3; i += 1) {
      const yy = -80 - ((time * 22 + i * 34) % 90);
      const xx = Math.sin(time * 1.5 + i * 2) * 8;
      ctx.beginPath();
      ctx.arc(xx, yy, 7 + i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#4a4a4a';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('UNLIT', 0, -62);
  }
  ctx.restore();
}

function drawPlayer(ctx, p, time, torchLit, axeEquipped) {
  ctx.save();
  ctx.translate(p.x, p.y);
  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = p.moving ? Math.sin(time * 11) * 2 : 0;
  ctx.translate(0, bob);
  // Cloak (ember-orange, the survivor's own colour)
  ctx.fillStyle = '#c96a2e';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(12, 10);
  ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a4a1e';
  ctx.fillRect(-12, 6, 24, 5);
  // Head + hood
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -18, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c96a2e';
  ctx.beginPath();
  ctx.arc(0, -20, 10, Math.PI, 0);
  ctx.fill();
  // Axe swing arc
  if (p.swing > 0) {
    const a = p.swingAngle - 1.1 + p.swing * 2.2;
    ctx.save();
    ctx.rotate(a);
    ctx.strokeStyle = '#b08d57';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(30, 0);
    ctx.stroke();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(30, -8);
    ctx.lineTo(40, 0);
    ctx.lineTo(30, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (axeEquipped) {
    ctx.save();
    ctx.rotate(p.angle + 0.7);
    ctx.strokeStyle = '#b08d57';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(8, 6);
    ctx.lineTo(22, 6);
    ctx.stroke();
    ctx.restore();
  }
  // Torch glow in hand
  if (torchLit) {
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.arc(13, -4, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.hurtTimer > 0) {
    ctx.globalAlpha = 0.45 * p.hurtTimer;
    ctx.fillStyle = '#e05a4e';
    ctx.beginPath();
    ctx.arc(0, -8, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawWolf(ctx, w, time) {
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(w.angle);
  const run = w.state === 'chase' ? Math.sin(time * 14) * 3 : 0;
  ctx.fillStyle = '#6e6e78';
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head, ears, tail
  ctx.beginPath();
  ctx.arc(20, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, -8);
  ctx.lineTo(19, -15);
  ctx.lineTo(22, -7);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.quadraticCurveTo(-28, -6 + run, -30, 2 + run);
  ctx.quadraticCurveTo(-24, 6, -18, 4);
  ctx.fill();
  // Legs
  ctx.fillStyle = '#565660';
  for (const [lx, ly] of [[-10, 6], [10, 6], [-10, -8], [10, -8]]) {
    ctx.fillRect(lx - 2, ly, 4, 8 + (w.state === 'chase' ? run : 0));
  }
  // Eye: red when hunting, amber when roaming
  ctx.fillStyle = w.state === 'chase' ? '#ff3b30' : '#e8a94e';
  ctx.beginPath();
  ctx.arc(23, -3, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (w.hurtTimer > 0) {
    ctx.globalAlpha = 0.5 * w.hurtTimer;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (w.hp < w.maxHp) {
    ctx.fillStyle = '#222';
    ctx.fillRect(w.x - 18, w.y - 30, 36, 5);
    ctx.fillStyle = '#e05a4e';
    ctx.fillRect(w.x - 18, w.y - 30, 36 * (w.hp / w.maxHp), 5);
  }
}

function drawWisp(ctx, w, time) {
  ctx.save();
  ctx.translate(w.x, w.y + Math.sin(time * 3 + w.bob) * 5);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
  glow.addColorStop(0, 'rgba(150, 120, 255, 0.8)');
  glow.addColorStop(1, 'rgba(150, 120, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8f7bff';
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9bdff';
  ctx.beginPath();
  ctx.arc(0, -2, 6, 0, Math.PI * 2);
  ctx.fill();
  // Hollow eyes
  ctx.fillStyle = '#1a1030';
  ctx.beginPath();
  ctx.arc(-4, -2, 2, 0, Math.PI * 2);
  ctx.arc(4, -2, 2, 0, Math.PI * 2);
  ctx.fill();
  // Wavy tail
  ctx.strokeStyle = 'rgba(143, 123, 255, 0.7)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.quadraticCurveTo(Math.sin(time * 5) * 6, 18, 0, 26);
  ctx.stroke();
  ctx.restore();
  if (w.hp < w.maxHp) {
    ctx.fillStyle = '#222';
    ctx.fillRect(w.x - 14, w.y - 30, 28, 4);
    ctx.fillStyle = '#b79cff';
    ctx.fillRect(w.x - 14, w.y - 30, 28 * (w.hp / w.maxHp), 4);
  }
}

function drawHotbar(ctx, state) {
  const slotW = 64;
  const slotH = 56;
  const total = slotW * HOTBAR.length + 8 * (HOTBAR.length - 1);
  let x = (VIEW.width - total) / 2;
  const y = VIEW.height - slotH - 14;
  ctx.textAlign = 'center';
  for (let i = 0; i < HOTBAR.length; i += 1) {
    const item = HOTBAR[i];
    const selected = state.selectedSlot === i;
    ctx.fillStyle = selected ? 'rgba(232, 169, 78, 0.9)' : 'rgba(12, 16, 12, 0.78)';
    ctx.fillRect(x, y, slotW, slotH);
    ctx.strokeStyle = selected ? '#ffd23e' : 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = selected ? 3 : 1;
    ctx.strokeRect(x + 1, y + 1, slotW - 2, slotH - 2);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(ITEMS[item].emoji, x + slotW / 2, y + 26);
    const count = packCount(state.pack, item);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(String(count), x + slotW - 12, y + slotH - 10);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.fillText(`[${i + 1}]`, x + 12, y + slotH - 10);
    x += slotW + 8;
  }
}

function drawPackRow(ctx, state) {
  const items = ['wood', 'stone', 'fiber', 'berry', 'herb', 'meat', 'meal'];
  let x = 16;
  const y = 118;
  ctx.font = 'bold 13px system-ui, sans-serif';
  for (const item of items) {
    const count = packCount(state.pack, item);
    if (count <= 0) continue;
    ctx.fillStyle = 'rgba(12, 16, 12, 0.66)';
    const label = `${ITEMS[item].emoji} ${count}`;
    const w = ctx.measureText(label).width + 14;
    ctx.fillRect(x, y, w, 24);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 7, y + 13);
    x += w + 6;
  }
}

function drawObjective(ctx, state, night) {
  const beacon = state.world.structures.find((s) => s.kind === STRUCT_BEACON);
  let text;
  if (state.won) text = '✓ Rescued! The ship saw your beacon.';
  else if (beacon && beacon.lit) text = `Beacon lit — survive until dawn of Night ${state.world.day}!`;
  else if (beacon) text = 'Beacon built — light it with your torch (stand close, press E)';
  else text = `Survive ${5} nights — build the Signal Beacon (B to craft)`;
  ctx.fillStyle = 'rgba(12, 16, 12, 0.66)';
  ctx.font = 'bold 14px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 20;
  ctx.fillRect(VIEW.width - w - 16, 16, w, 30);
  ctx.fillStyle = night ? '#c9bdff' : '#ffd23e';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, VIEW.width - 26, 32);
}

function drawCraftMenu(ctx, state) {
  const { RECIPES, craftBlockReason } = state.craftApi;
  ctx.fillStyle = 'rgba(8, 10, 8, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const panelW = 560;
  const panelH = 560;
  const px = (VIEW.width - panelW) / 2;
  const py = (VIEW.height - panelH) / 2;
  ctx.fillStyle = '#1d241a';
  ctx.fillRect(px, py, panelW, panelH);
  ctx.strokeStyle = '#e8a94e';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, panelW, panelH);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Craft & Build  —  press B to close', px + 20, py + 34);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fillText('Click a recipe to make it. Structures rise beside you.', px + 20, py + 56);

  const rows = [];
  let y = py + 72;
  for (const recipe of RECIPES) {
    const reason = craftBlockReason(recipe, state.pack, state.world, state.player.x, state.player.y);
    const can = reason === '';
    const h = 50;
    ctx.fillStyle = can ? 'rgba(232, 169, 78, 0.16)' : 'rgba(255, 255, 255, 0.05)';
    ctx.fillRect(px + 16, y, panelW - 32, h);
    ctx.strokeStyle = can ? '#e8a94e' : 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 16, y, panelW - 32, h);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(recipe.icon, px + 30, y + 32);
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(recipe.name, px + 66, y + 20);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.fillText(recipe.desc, px + 66, y + 38);
    const cost = Object.entries(recipe.cost)
      .map(([item, n]) => `${ITEMS[item].emoji}${n}`)
      .join('  ');
    ctx.textAlign = 'right';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = can ? '#ffd23e' : '#e05a4e';
    ctx.fillText(can ? cost : reason, px + panelW - 30, y + 27);
    ctx.textAlign = 'left';
    rows.push({ x: px + 16, y, w: panelW - 32, h, recipe });
    y += h + 6;
  }
  state.craftRows = rows;
}

function drawRain(ctx, state) {
  if (state.world.rain < 0.05) return;
  ctx.save();
  ctx.strokeStyle = `rgba(180, 200, 220, ${0.35 * state.world.rain})`;
  ctx.lineWidth = 1;
  const t = state.time * 900;
  for (let i = 0; i < 90; i += 1) {
    const x = ((i * 137 + t) % (VIEW.width + 40)) - 20;
    const y = (i * 211 + t * 1.7) % (VIEW.height + 40) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
    ctx.stroke();
  }
  ctx.restore();
}

function drawLighting(ctx, state, renderer) {
  const world = state.world;
  const night = isNight(world);
  const light = daylight(world);
  const darkness = night ? 0.62 : (1 - light) * 0.25;
  if (darkness <= 0.02 && world.lightning <= 0) return;
  // Paint the dark on the lighting canvas, punch warm holes through it,
  // then lay it over the world: the holes reveal the lit ground, never
  // erase it.
  const lctx = renderer.lightCanvas.getContext('2d');
  lctx.clearRect(0, 0, VIEW.width, VIEW.height);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(8, 10, 26, ${Math.max(0, darkness - world.lightning * 2)})`;
  lctx.fillRect(0, 0, VIEW.width, VIEW.height);
  lctx.globalCompositeOperation = 'destination-out';
  const holes = [];
  for (const s of world.structures) {
    if (s.kind === STRUCT_CAMPFIRE && s.lit) holes.push([s.x - renderer.camX, s.y - renderer.camY, FIRE.lightRadius]);
    if (s.kind === STRUCT_BEACON && s.lit) holes.push([s.x - renderer.camX, s.y - renderer.camY, BEACON.lightRadius]);
  }
  if (state.torchLit) holes.push([state.player.x - renderer.camX, state.player.y - renderer.camY, TORCH.lightRadius]);
  for (const [hx, hy, hr] of holes) {
    const grad = lctx.createRadialGradient(hx, hy, 10, hx, hy, hr);
    grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    lctx.fillStyle = grad;
    lctx.beginPath();
    lctx.arc(hx, hy, hr, 0, Math.PI * 2);
    lctx.fill();
  }
  ctx.drawImage(renderer.lightCanvas, 0, 0);
  // Lightning flash over everything, briefly.
  if (world.lightning > 0) {
    ctx.fillStyle = `rgba(230, 235, 255, ${world.lightning * 1.6})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function drawHud(ctx, state) {
  const p = state.player;
  const world = state.world;
  const night = isNight(world);
  // Day / night clock
  const clockX = 16;
  const clockY = 16;
  ctx.fillStyle = 'rgba(12, 16, 12, 0.72)';
  ctx.fillRect(clockX - 2, clockY - 2, 216, 26);
  ctx.fillStyle = night ? '#1a1430' : '#2e5d8a';
  ctx.fillRect(clockX, clockY, 216, 22);
  const dayPart = Math.min(1, world.clock / (85 / world.cycleLength));
  const frac = night
    ? 0.5 + 0.5 * ((world.clock - 85 / world.cycleLength) / (1 - 85 / world.cycleLength))
    : 0.5 * dayPart;
  ctx.fillStyle = night ? '#c9bdff' : '#ffd23e';
  ctx.fillRect(clockX, clockY, 216 * frac, 22);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${night ? '🌙 Night' : '☀️ Day'} ${world.day}  —  ${night ? 'wisps hunt' : 'gather while you can'}`, clockX + 9, clockY + 13);
  ctx.fillStyle = '#fff';
  ctx.fillText(`${night ? '🌙 Night' : '☀️ Day'} ${world.day}  —  ${night ? 'wisps hunt' : 'gather while you can'}`, clockX + 8, clockY + 12);
  if (world.weather === 'rain') {
    ctx.textAlign = 'right';
    ctx.fillText('🌧 Rain — cold bites', VIEW.width - 16, 60);
    ctx.textAlign = 'left';
  }

  bar(ctx, 16, 48, 240, 18, p.health / 100, '#e05a4e', '♥ Health', `${Math.ceil(p.health)}`);
  bar(ctx, 16, 70, 240, 18, p.hunger / 100, '#e8a94e', '🍖 Hunger', `${Math.ceil(p.hunger)}`);
  bar(ctx, 16, 92, 240, 18, p.warmth / 100, '#e88a2e', '🔥 Warmth', `${Math.ceil(p.warmth)}`);
  drawPackRow(ctx, state);
  drawObjective(ctx, state, night);
  drawHotbar(ctx, state);

  // Message line
  if (state.message && state.messageTimer > 0) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(state.message).width + 24;
    ctx.fillStyle = 'rgba(12, 16, 12, 0.75)';
    ctx.fillRect((VIEW.width - w) / 2, VIEW.height - 92, w, 28);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(state.message, VIEW.width / 2, VIEW.height - 77);
  }
  // Controls hint, first minute only
  if (state.time < 45 && state.screen === SCREEN_PLAY) {
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillText('WASD move · Click / Space gather & fight · 1-5 hotbar · E use · B craft · Shift sprint · P pause', VIEW.width / 2, VIEW.height - 108);
  }
  // Low-stat warnings
  if (p.hunger < 25) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText('⚠ You are starving — eat berries or a cooked meal (keys 3-4)', VIEW.width / 2, 150);
  }
  if (p.warmth < 25 && night) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText('⚠ Freezing — get to your campfire!', VIEW.width / 2, 172);
  }
}

function drawTitle(ctx, state) {
  ctx.fillStyle = '#141a12';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Ember sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#2b1a12');
  grad.addColorStop(0.55, '#59331c');
  grad.addColorStop(1, '#141a12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ff9d2e';
  ctx.beginPath();
  ctx.arc(VIEW.width / 2, 210, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(VIEW.width / 2, 210, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('EMBERFALL', VIEW.width / 2, 120);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd9a0';
  ctx.fillText('Survive the Ashen Wilds — five nights, one beacon, and the dark that hunts.', VIEW.width / 2, 330);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  const lines = [
    'Gather wood, stone, fiber and food by day. Build a campfire, walls and tools.',
    'At night the wisps rise and the cold bites — stay near your fire.',
    'Wolves hunt at any hour. Their meat cooks into a warm meal.',
    'Build the Signal Beacon, light it, and live to see the rescue dawn.',
    '',
    'WASD move · Mouse click / Space gather & fight · 1-5 hotbar · E use · B craft · Shift sprint',
    '',
    'Click or press Enter to begin',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 380 + i * 28));
  if (state.bestNights > 0) {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`Best so far: survived ${state.bestNights} night${state.bestNights === 1 ? '' : 's'}`, VIEW.width / 2, 380 + lines.length * 28 + 8);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8, 10, 8, 0.7)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Paused', VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Press P or Esc to keep surviving', VIEW.width / 2, VIEW.height / 2 + 30);
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(10, 4, 4, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('The wilds took you', VIEW.width / 2, VIEW.height / 2 - 60);
  ctx.fillStyle = '#fff';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(`You survived ${state.world.day - 1} night${state.world.day - 1 === 1 ? '' : 's'} on the Ashen Wilds.`, VIEW.width / 2, VIEW.height / 2 - 10);
  ctx.fillText('Gather more, build a fire sooner, and never let hunger reach zero.', VIEW.width / 2, VIEW.height / 2 + 24);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press Enter to try again', VIEW.width / 2, VIEW.height / 2 + 70);
}

function drawWin(ctx, state) {
  ctx.fillStyle = 'rgba(12, 20, 12, 0.82)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RESCUED!', VIEW.width / 2, VIEW.height / 2 - 70);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Your beacon burned through five nights, and at dawn the ship came.', VIEW.width / 2, VIEW.height / 2 - 20);
  ctx.fillText(`Nights survived: ${state.world.day - 1}  ·  Wood gathered: ${state.stats.wood}  ·  Wolves driven off: ${state.stats.wolves}`, VIEW.width / 2, VIEW.height / 2 + 16);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press Enter to play again', VIEW.width / 2, VIEW.height / 2 + 62);
}

/** Paint the whole frame for the current screen. */
export function render(renderer, state) {
  const { ctx } = renderer;
  const world = state.world;
  const p = state.player;
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);

  if (state.screen === SCREEN_TITLE) {
    drawTitle(ctx, state);
    return;
  }

  // Camera follows the player, clamped to the island.
  const shakeX = renderer.shake > 0 ? (Math.random() - 0.5) * renderer.shake : 0;
  const shakeY = renderer.shake > 0 ? (Math.random() - 0.5) * renderer.shake : 0;
  renderer.camX = Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2 + shakeX));
  renderer.camY = Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2 + shakeY));
  if (renderer.shake > 0) renderer.shake = Math.max(0, renderer.shake - 0.6);

  ctx.save();
  ctx.translate(-renderer.camX, -renderer.camY);

  // Ground tiles
  const x0 = Math.max(0, Math.floor(renderer.camX / WORLD.tile));
  const y0 = Math.max(0, Math.floor(renderer.camY / WORLD.tile));
  const x1 = Math.min(world.cols - 1, Math.ceil((renderer.camX + VIEW.width) / WORLD.tile));
  const y1 = Math.min(world.rows - 1, Math.ceil((renderer.camY + VIEW.height) / WORLD.tile));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const tile = world.tiles[ty * world.cols + tx];
      const kind = tileKindName(tile);
      const variants = TILE_COLORS[kind];
      const v = variants[(tx * 7 + ty * 13) % variants.length];
      ctx.fillStyle = v;
      ctx.fillRect(tx * WORLD.tile, ty * WORLD.tile, WORLD.tile, WORLD.tile);
      if (kind === 'flower') {
        ctx.fillStyle = '#e8a94e';
        ctx.beginPath();
        ctx.arc(tx * WORLD.tile + 14, ty * WORLD.tile + 18, 3, 0, Math.PI * 2);
        ctx.arc(tx * WORLD.tile + 34, ty * WORLD.tile + 32, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#c94f6d';
        ctx.beginPath();
        ctx.arc(tx * WORLD.tile + 30, ty * WORLD.tile + 12, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      if (kind === 'water') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(tx * WORLD.tile + 8, ty * WORLD.tile + 26 + Math.sin(state.time * 2 + tx) * 2);
        ctx.lineTo(tx * WORLD.tile + 40, ty * WORLD.tile + 26 + Math.sin(state.time * 2 + tx) * 2);
        ctx.stroke();
      }
    }
  }

  // Pond shore ring
  ctx.strokeStyle = '#c9b078';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(world.pond.x, world.pond.y, world.pond.r + 4, 0, Math.PI * 2);
  ctx.stroke();

  // Structures under the player, nodes above the ground.
  const drawables = [];
  for (const s of world.structures) drawables.push({ y: s.y, draw: () => {
    if (s.kind === STRUCT_CAMPFIRE) drawCampfire(ctx, s, state.time);
    else if (s.kind === STRUCT_WALL) drawWall(ctx, s);
    else if (s.kind === STRUCT_BEACON) drawBeacon(ctx, s, state.time);
  } });
  for (const node of world.nodes) {
    if (node.gone) continue;
    drawables.push({ y: node.y, draw: () => {
      if (node.kind === KIND_TREE) drawTree(ctx, node.x, node.y, node.size, node.sway + state.time * 0.6, node.hp, node.maxHp);
      else if (node.kind === KIND_ROCK) drawRock(ctx, node.x, node.y, node.size, node.hp, node.maxHp);
      else if (node.kind === KIND_BUSH) drawBush(ctx, node.x, node.y, node.size, node.hp, node.maxHp);
      else if (node.kind === KIND_GRASS) drawGrassTuft(ctx, node.x, node.y, node.sway + state.time);
      else if (node.kind === KIND_HERB) drawHerb(ctx, node.x, node.y, node.sway + state.time * 1.4);
    } });
  }
  for (const c of state.creatures) {
    drawables.push({ y: c.y, draw: () => {
      if (c.kind === 'wolf') drawWolf(ctx, c, state.time);
      else drawWisp(ctx, c, state.time);
    } });
  }
  drawables.push({ y: p.y, draw: () => drawPlayer(ctx, p, state.time, state.torchLit, state.axeEquipped) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Particles
  for (const part of state.particles) {
    ctx.globalAlpha = Math.max(0, part.life / part.maxLife);
    ctx.fillStyle = part.color;
    ctx.beginPath();
    ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating damage / pickup numbers
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // Night darkness + firelight, rain, then the HUD on top.
  drawLighting(ctx, state, renderer);
  drawRain(ctx, state);
  drawHud(ctx, state);

  if (state.craftOpen) drawCraftMenu(ctx, state);
  if (state.screen === SCREEN_PAUSED) drawPaused(ctx);
  if (state.screen === SCREEN_OVER) drawOver(ctx, state);
  if (state.screen === SCREEN_WIN) drawWin(ctx, state);
}

