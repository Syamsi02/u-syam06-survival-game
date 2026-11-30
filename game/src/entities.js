// Emberfall — the survivor and the wolves that hunt after dark.
import { angleTo, clamp, dist } from './rng.js';

export function makePlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    r: 16,
    speed: 175,
    hp: 100,
    maxHp: 100,
    hunger: 100,
    maxHunger: 100,
    face: -Math.PI / 2,
    swing: 0,
    swingCd: 0,
    hurt: 0,
    invuln: 0,
    moving: false,
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 },
    gathered: 0,
    built: 0,
    wolvesSlain: 0,
  };
}

export function makeWolf(x, y, day) {
  return {
    x,
    y,
    r: 15,
    hp: 30 + day * 4,
    maxHp: 30 + day * 4,
    speed: 118 + day * 4,
    biteCd: 0,
    flash: 0,
    dead: false,
    fade: 1,
    howled: false,
  };
}

export function updatePlayer(p, input, world, dt, onGather, onSwing) {
  let mx = 0;
  let my = 0;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) my -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) my += 1;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) mx -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) mx += 1;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    p.face = Math.atan2(my, mx);
    const nx = p.x + mx * p.speed * dt;
    const ny = p.y + my * p.speed * dt;
    if (world.walkable(nx, p.y)) p.x = nx;
    if (world.walkable(p.x, ny)) p.y = ny;
    p.x = clamp(p.x, 24, world.pxW - 24);
    p.y = clamp(p.y, 24, world.pxH - 24);
  }
  if (input.mouse.x !== null) {
    p.aim = Math.atan2(input.mouse.worldY - p.y, input.mouse.worldX - p.x);
  }
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.swing = Math.max(0, p.swing - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  p.hurt = Math.max(0, p.hurt - dt);
  if (input.mouse.down && p.swingCd <= 0) {
    p.swingCd = 0.45;
    p.swing = 0.28;
    onSwing(p.aim ?? p.face);
  }
  if (input.mouse.down) onGather(dt);
}

export function updateWolf(w, p, world, dt, onBite) {
  if (w.dead) {
    w.fade = Math.max(0, w.fade - dt * 1.5);
    return;
  }
  w.biteCd = Math.max(0, w.biteCd - dt);
  w.flash = Math.max(0, w.flash - dt);
  const d = dist(w.x, w.y, p.x, p.y);
  const a = angleTo(w.x, w.y, p.x, p.y);
  if (d > 26) {
    const step = Math.min(w.speed * dt, d - 26);
    const nx = w.x + Math.cos(a) * step;
    const ny = w.y + Math.sin(a) * step;
    if (world.walkable(nx, w.y)) w.x = nx;
    if (world.walkable(w.x, ny)) w.y = ny;
  } else if (w.biteCd <= 0 && p.invuln <= 0) {
    w.biteCd = 1.1;
    onBite(9);
  }
}

export function hurtWolf(w, dmg, fromAngle) {
  w.hp -= dmg;
  w.flash = 0.15;
  const kb = 26;
  w.x += Math.cos(fromAngle) * kb;
  w.y += Math.sin(fromAngle) * kb;
  if (w.hp <= 0) w.dead = true;
}
