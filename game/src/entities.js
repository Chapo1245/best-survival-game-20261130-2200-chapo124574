// The living things: the survivor, the grey wolves that hunt by day, the
// wisps that rise at night, and the sparks and leaves that make a hit
// read. Each creature is a small bag of numbers; main.js moves them.
import { PLAYER, WOLF, WISP, WORLD } from './config.js';

export function createPlayer(x, y) {
  return {
    x, y, angle: -Math.PI / 2, moving: false, sprinting: false,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    warmth: PLAYER.maxWarmth,
    stamina: PLAYER.maxStamina,
    attackTimer: 0, gatherTimer: 0, hurtTimer: 0,
    swing: 0, // 0..1 through the axe swing, for the drawing
    swingAngle: 0,
    stepTimer: 0,
  };
}

export function createWolf(x, y) {
  return {
    kind: 'wolf', x, y, hp: WOLF.hp, maxHp: WOLF.hp,
    angle: 0, biteTimer: 0, state: 'roam',
    roamAngle: Math.random() * Math.PI * 2, roamTimer: 2,
    hurtTimer: 0, dead: false, targetWall: null,
  };
}

export function createWisp(x, y) {
  return {
    kind: 'wisp', x, y, hp: WISP.hp, maxHp: WISP.hp,
    angle: 0, touchTimer: 0, state: 'drift',
    driftAngle: Math.random() * Math.PI * 2, driftTimer: 2,
    bob: Math.random() * Math.PI * 2, hurtTimer: 0, dead: false,
  };
}

export function createParticles() {
  return [];
}

export function addParticles(list, x, y, color, count, speed, life, size) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    list.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      life: life * (0.6 + Math.random() * 0.7), maxLife: life,
      color, size: size * (0.6 + Math.random() * 0.8),
    });
  }
}

export function stepParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) { list.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2.2 * dt;
    p.vy *= 1 - 2.2 * dt;
  }
}

export function clampToWorld(e, radius) {
  e.x = Math.max(radius, Math.min(WORLD.width - radius, e.x));
  e.y = Math.max(radius, Math.min(WORLD.height - radius, e.y));
}

export function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function angleTo(a, b) {
  return Math.atan2(b.y - a.y, b.x - a.x);
}
