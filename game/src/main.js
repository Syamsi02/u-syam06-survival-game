// Emberfall — game state, loop, input, day and night, gathering, building, wolves, shots.
import { buildWorld, nearestCampfire, nearestResource, nearShelter, WORLD_PX_W, WORLD_PX_H } from './world.js';
import { makePlayer, makeWolf, updatePlayer, updateWolf, hurtWolf } from './entities.js';
import { drawWorld, drawPlayer, drawWolf, drawNight, drawHud, drawScreen, drawTree, drawRock, drawBush, drawGrassTuft, drawCampfire, drawShelter } from './render.js';
import { clamp, dist, makeRng } from './rng.js';
import { sfx, unlockAudio, setMuted } from './audio.js';

const W = 1280;
const H = 720;
const DAY_LEN = 120; // seconds per day: 75 day, 45 night
const NIGHT_AT = 0.625; // fraction of the day cycle when night falls
const WIN_DAY = 5;

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotKind = params.get('shot');
const seedParam = Number(params.get('seed') || 1);

function freshState(seed) {
  const world = buildWorld(seed);
  world.pxW = WORLD_PX_W;
  world.pxH = WORLD_PX_H;
  return {
    seed,
    world,
    player: makePlayer(world.spawn),
    wolves: [],
    cam: { x: 0, y: 0, w: W, h: H },
    phase: 'title',
    day: 1,
    elapsed: 0,
    dayFrac: 0.08,
    isNight: false,
    darkness: 0,
    nightSpawned: false,
    gatherTarget: null,
    gatherProg: 0,
    selected: 0,
    toast: '',
    toastT: 0,
    t: 0,
    muted: false,
  };
}

let s = freshState((Math.random() * 1e9) | 0);

const input = {
  keys: new Set(),
  mouse: { x: null, y: null, worldX: 0, worldY: 0, down: false },
};

function say(text, seconds = 3) {
  s.toast = text;
  s.toastT = seconds;
}

function wolfCountFor(day) {
  return Math.min(1 + day, 5);
}

function spawnNightWolves() {
  const rng = makeRng((s.seed * 31 + s.day * 101) | 0);
  const n = wolfCountFor(s.day);
  for (let i = 0; i < n; i++) {
    const a = rng.range(0, Math.PI * 2);
    const d = rng.range(380, 560);
    const x = clamp(s.player.x + Math.cos(a) * d, 40, WORLD_PX_W - 40);
    const y = clamp(s.player.y + Math.sin(a) * d, 40, WORLD_PX_H - 40);
    const w = makeWolf(x, y, s.day);
    s.wolves.push(w);
  }
  sfx.howl();
  say('Night falls — wolves approach!', 4);
}

function dawnBreaks() {
  for (const w of s.wolves) w.dead = true;
  s.wolves = s.wolves.filter((w) => w.fade > 0);
  sfx.dawn();
  say(`Day ${s.day} — the sun returns`, 3);
}

function gameOver() {
  s.phase = 'over';
  sfx.gameover();
}

function victory() {
  s.phase = 'win';
  sfx.victory();
}

function restart() {
  const keepMuted = s.muted;
  s = freshState((Math.random() * 1e9) | 0);
  s.muted = keepMuted;
  s.phase = 'play';
}

const GATHER_TIME = { tree: 0.9, rock: 1.1, bush: 0.5, grass: 0.45 };
const GATHER_YIELD = { tree: ['wood', 3], rock: ['stone', 3], bush: ['berry', 3], grass: ['fiber', 2] };

function gatherTick(dt) {
  const p = s.player;
  const target = nearestResource(s.world, p.x, p.y, 108);
  if (!target) {
    s.gatherTarget = null;
    s.gatherProg = 0;
    return;
  }
  if (s.gatherTarget !== target) {
    s.gatherTarget = target;
    s.gatherProg = 0;
  }
  s.gatherProg += dt / GATHER_TIME[target.kind];
  if (Math.random() < dt * 6) {
    if (target.kind === 'rock') sfx.mine();
    else sfx.chop();
  }
  if (s.gatherProg >= 1) {
    const [key, amount] = GATHER_YIELD[target.kind];
    p.inv[key] += amount;
    p.gathered += amount;
    target.hits -= 1;
    sfx.pickup();
    if (target.hits <= 0) {
      const i = s.world.resources.indexOf(target);
      if (i >= 0) s.world.resources.splice(i, 1);
    }
    s.gatherTarget = null;
    s.gatherProg = 0;
  }
}

function swing(aim) {
  const p = s.player;
  for (const w of s.wolves) {
    if (w.dead) continue;
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > 118) continue;
    let da = Math.atan2(w.y - p.y, w.x - p.x) - aim;
    while (da > Math.PI) da -= Math.PI * 2;
    while (da < -Math.PI) da += Math.PI * 2;
    if (Math.abs(da) > 1.1) continue;
    hurtWolf(w, 13, aim);
    if (w.dead) {
      p.wolvesSlain += 1;
      p.inv.meat += 2;
      sfx.wolfDown();
      say('Wolf slain — +2 meat', 2);
    }
    return;
  }
}

function tryBuild(kind) {
  const p = s.player;
  if (kind === 'fire') {
    if (p.inv.wood < 5 || p.inv.stone < 3) {
      say('Campfire needs 5 wood + 3 stone', 2.5);
      return;
    }
    p.inv.wood -= 5;
    p.inv.stone -= 3;
    const fx = p.x + Math.cos(p.face) * 44;
    const fy = p.y + Math.sin(p.face) * 44;
    s.world.campfires.push({ x: clamp(fx, 30, WORLD_PX_W - 30), y: clamp(fy, 30, WORLD_PX_H - 30), fuel: 100 });
    p.built += 1;
    sfx.build();
    sfx.fire();
    say('Campfire built — rest near it to heal', 3);
  } else {
    if (p.inv.wood < 8 || p.inv.fiber < 4) {
      say('Shelter needs 8 wood + 4 fiber', 2.5);
      return;
    }
    p.inv.wood -= 8;
    p.inv.fiber -= 4;
    const sx = p.x - Math.cos(p.face) * 52;
    const sy = p.y - Math.sin(p.face) * 52;
    s.world.shelters.push({ x: clamp(sx, 40, WORLD_PX_W - 40), y: clamp(sy, 40, WORLD_PX_H - 40) });
    p.built += 1;
    sfx.build();
    say('Shelter built — rest near it to heal', 3);
  }
}

function tryFeedFire() {
  const p = s.player;
  const f = nearestCampfire(s.world, p.x, p.y, 130);
  if (!f) return;
  if (p.inv.wood < 1) {
    say('No wood to feed the fire', 2);
    return;
  }
  p.inv.wood -= 1;
  f.fuel = Math.min(100, f.fuel + 30);
  sfx.fire();
  say('The fire burns brighter', 2);
}

function eat(kind) {
  const p = s.player;
  if (kind === 'berry' && p.inv.berry > 0) {
    p.inv.berry -= 1;
    p.hunger = clamp(p.hunger + 25, 0, p.maxHunger);
    sfx.eat();
  } else if (kind === 'meat' && p.inv.meat > 0) {
    p.inv.meat -= 1;
    p.hunger = clamp(p.hunger + 45, 0, p.maxHunger);
    p.hp = clamp(p.hp + 5, 0, p.maxHp);
    sfx.eat();
  }
}

function update(dt) {
  const p = s.player;
  s.t += dt;
  s.elapsed += dt;
  const cycle = s.elapsed % DAY_LEN;
  s.dayFrac = cycle / DAY_LEN;
  s.day = Math.floor(s.elapsed / DAY_LEN) + 1;
  const wasNight = s.isNight;
  s.isNight = s.dayFrac >= NIGHT_AT;
  if (s.isNight && !wasNight && !s.nightSpawned) {
    s.nightSpawned = true;
    spawnNightWolves();
  }
  if (!s.isNight && wasNight) {
    s.nightSpawned = false;
    dawnBreaks();
  }
  if (s.day > WIN_DAY) {
    victory();
    return;
  }
  // Darkness ramps in over the first minutes of night and out before dawn.
  const nightFrac = s.isNight ? (s.dayFrac - NIGHT_AT) / (1 - NIGHT_AT) : 0;
  const targetDark = s.isNight ? Math.min(1, nightFrac * 4) : 0;
  s.darkness += (targetDark - s.darkness) * Math.min(1, dt * 1.5);
  // Hunger and health.
  p.hunger = Math.max(0, p.hunger - 0.45 * dt);
  const warm = nearestCampfire(s.world, p.x, p.y, 150)?.fuel > 0 || nearShelter(s.world, p.x, p.y, 130);
  if (warm && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 2.5 * dt);
  if (p.hunger <= 0) p.hp -= 2.5 * dt;
  if (p.hp <= 0) {
    p.hp = 0;
    gameOver();
    return;
  }
  // Campfire fuel burns down.
  for (const f of s.world.campfires) {
    if (f.fuel > 0) f.fuel = Math.max(0, f.fuel - 1.1 * dt);
  }
  updatePlayer(p, input, s.world, dt, gatherTick, swing);
  for (const w of s.wolves) {
    updateWolf(w, p, s.world, dt, (dmg) => {
      p.hp -= dmg;
      p.hurt = 0.4;
      p.invuln = 0.8;
      sfx.hurt();
      if (p.hp <= 0) {
        p.hp = 0;
        gameOver();
      }
    });
  }
  s.wolves = s.wolves.filter((w) => !(w.dead && w.fade <= 0));
  // Camera follows the player.
  s.cam.x = clamp(p.x - W / 2, 0, WORLD_PX_W - W);
  s.cam.y = clamp(p.y - H / 2, 0, WORLD_PX_H - H);
  if (s.toastT > 0) s.toastT -= dt;
}

function render() {
  const { world, cam } = s;
  g.clearRect(0, 0, W, H);
  g.save();
  drawWorld(g, world, cam, s.t, s.t);
  // Draw order: everything sorted by y so nearer things overlap farther ones.
  const drawables = [];
  for (const r of world.resources) drawables.push({ y: r.y, fn: () => {
    const sx = r.x - cam.x;
    const sy = r.y - cam.y;
    if (r.kind === 'tree') drawTree(g, sx, sy, r.size, r.pine, r.hits, r.maxHits);
    else if (r.kind === 'rock') drawRock(g, sx, sy, r.size, r.hits, r.maxHits);
    else if (r.kind === 'bush') drawBush(g, sx, sy, r.size, s.t, r.bob);
    else drawGrassTuft(g, sx, sy, r.size, s.t, r.bob);
  } });
  for (const f of world.campfires) drawables.push({ y: f.y, fn: () => drawCampfire(g, { x: f.x - cam.x, y: f.y - cam.y, fuel: f.fuel }, s.t) });
  for (const sh of world.shelters) drawables.push({ y: sh.y, fn: () => drawShelter(g, { x: sh.x - cam.x, y: sh.y - cam.y }) });
  for (const w of s.wolves) {
    if (w.fade <= 0) continue;
    drawables.push({ y: w.y, fn: () => {
      g.save();
      g.translate(-cam.x, -cam.y);
      drawWolf(g, w, s.t);
      g.restore();
    } });
  }
  drawables.push({ y: s.player.y, fn: () => {
    g.save();
    g.translate(-cam.x, -cam.y);
    drawPlayer(g, s.player, s.t);
    g.restore();
  } });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  // Gather progress ring around the target.
  if (s.gatherTarget && s.phase === 'play') {
    const r = s.gatherTarget;
    const sx = r.x - cam.x;
    const sy = r.y - cam.y;
    g.strokeStyle = 'rgba(255,210,62,0.95)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(sx, sy - 30, 16, -Math.PI / 2, -Math.PI / 2 + s.gatherProg * Math.PI * 2);
    g.stroke();
  }
  drawNight(g, cam, s.darkness, s.player, world.campfires, s.t);
  g.restore();
  if (s.phase === 'play' || s.phase === 'paused') drawHud(g, s, W, H);
  if (s.phase !== 'play') drawScreen(g, s, W, H, s.t);
}

// ---- input ----
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  unlockAudio();
  if (e.repeat) return;
  input.keys.add(e.code);
  if (s.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
    s.phase = 'play';
    say('Gather before dark — the first night comes fast', 4);
    return;
  }
  if ((s.phase === 'over' || s.phase === 'win') && e.code === 'KeyR') {
    restart();
    return;
  }
  if (s.phase === 'paused' && e.code === 'KeyP') {
    s.phase = 'play';
    return;
  }
  if (s.phase !== 'play') return;
  if (e.code === 'KeyP') s.phase = 'paused';
  else if (e.code === 'KeyM') {
    s.muted = !s.muted;
    setMuted(s.muted);
  } else if (e.code === 'KeyE') eat('berry');
  else if (e.code === 'KeyQ') eat('meat');
  else if (e.code === 'KeyB') tryBuild('fire');
  else if (e.code === 'KeyN') tryBuild('shelter');
  else if (e.code === 'KeyF') tryFeedFire();
  else if (e.code.startsWith('Digit')) {
    const n = Number(e.code.slice(5));
    if (n >= 1 && n <= 5) s.selected = n - 1;
  }
});
window.addEventListener('keyup', (e) => input.keys.delete(e.code));
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = W / rect.width;
  const scaleY = H / rect.height;
  input.mouse.x = (e.clientX - rect.left) * scaleX;
  input.mouse.y = (e.clientY - rect.top) * scaleY;
  input.mouse.worldX = input.mouse.x + s.cam.x;
  input.mouse.worldY = input.mouse.y + s.cam.y;
});
canvas.addEventListener('mousedown', (e) => {
  unlockAudio();
  input.mouse.down = true;
  if (s.phase === 'title') {
    s.phase = 'play';
    say('Gather before dark — the first night comes fast', 4);
  }
});
window.addEventListener('mouseup', () => {
  input.mouse.down = false;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---- deterministic shots: fixed scenes for the screenshots ----
function landNear(world, x, y) {
  // Nudge a placement onto walkable ground so fires and shelters never sit in the pond.
  for (let r = 0; r <= 160; r += 16) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
      const nx = x + Math.cos(a) * r;
      const ny = y + Math.sin(a) * r;
      if (world.walkable(nx, ny)) return { x: nx, y: ny };
    }
  }
  return { x, y };
}

function setupShot(kind) {
  const seed = seedParam;
  s = freshState(seed);
  s.phase = 'play';
  s.t = 13;
  const p = s.player;
  if (kind === 'start') {
    s.elapsed = 0.1 * DAY_LEN;
    s.dayFrac = 0.1;
    s.isNight = false;
    s.darkness = 0;
  } else if (kind === 'gather') {
    s.elapsed = DAY_LEN + 0.35 * DAY_LEN;
    s.day = 2;
    s.dayFrac = 0.35;
    p.inv = { wood: 6, stone: 4, berry: 5, fiber: 3, meat: 0 };
    p.gathered = 18;
    p.built = 1;
    const tree = s.world.resources.find((r) => r.kind === 'tree' && dist(r.x, r.y, p.x, p.y) < 260 && dist(r.x, r.y, p.x, p.y) > 60);
    if (tree) {
      p.x = tree.x - 62;
      p.y = tree.y + 8;
      p.face = 0;
      p.aim = 0;
      s.gatherTarget = tree;
      s.gatherProg = 0.62;
      tree.hits = 2;
    }
    const fireSpot = landNear(s.world, p.x + 150, p.y - 90);
    s.world.campfires.push({ x: fireSpot.x, y: fireSpot.y, fuel: 82 });
    const tentSpot = landNear(s.world, p.x + 210, p.y + 70);
    s.world.shelters.push({ x: tentSpot.x, y: tentSpot.y });
    s.cam.x = clamp(p.x - W / 2, 0, WORLD_PX_W - W);
    s.cam.y = clamp(p.y - H / 2, 0, WORLD_PX_H - H);
    say('Gathered wood, stone and berries — fire built', 30);
  } else if (kind === 'night') {
    s.elapsed = 2 * DAY_LEN + 0.8 * DAY_LEN;
    s.day = 3;
    s.dayFrac = 0.8;
    s.isNight = true;
    s.darkness = 0.85;
    p.hp = 62;
    p.hunger = 34;
    p.inv = { wood: 2, stone: 1, berry: 2, fiber: 1, meat: 1 };
    p.gathered = 31;
    p.built = 2;
    p.wolvesSlain = 1;
    const nightFire = landNear(s.world, p.x + 85, p.y - 65);
    s.world.campfires.push({ x: nightFire.x, y: nightFire.y, fuel: 64 });
    const spots = [[-110, -60], [130, 40], [-40, 130]];
    for (const [dx, dy] of spots) {
      s.wolves.push(makeWolf(p.x + dx, p.y + dy, 3));
    }
    s.cam.x = clamp(p.x - W / 2, 0, WORLD_PX_W - W);
    s.cam.y = clamp(p.y - H / 2, 0, WORLD_PX_H - H);
    say('Night falls — wolves approach!', 30);
  } else if (kind === 'end') {
    s.elapsed = 3 * DAY_LEN + 0.85 * DAY_LEN;
    s.day = 4;
    s.dayFrac = 0.85;
    s.isNight = true;
    s.darkness = 0.9;
    p.hp = 0;
    p.gathered = 21;
    p.built = 2;
    p.wolvesSlain = 3;
    s.phase = 'over';
    s.world.campfires.push({ x: p.x + 90, y: p.y - 70, fuel: 0 });
    s.cam.x = clamp(p.x - W / 2, 0, WORLD_PX_W - W);
    s.cam.y = clamp(p.y - H / 2, 0, WORLD_PX_H - H);
  } else {
    return false;
  }
  s.cam.x = clamp(p.x - W / 2, 0, WORLD_PX_W - W);
  s.cam.y = clamp(p.y - H / 2, 0, WORLD_PX_H - H);
  return true;
}

// ---- boot ----
if (shotKind && setupShot(shotKind)) {
  render();
  document.title = 'shot-ready';
} else {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (s.phase === 'play') update(dt);
    else s.t += dt;
    if (s.phase === 'paused' && input.keys.has('KeyP')) {
      // KeyP handled on keydown; nothing to do here.
    }
    render();
    requestAnimationFrame(loop);
  };
  // Keep the title screen alive behind the overlay so the game is visible at load.
  s.cam.x = clamp(s.player.x - W / 2, 0, WORLD_PX_W - W);
  s.cam.y = clamp(s.player.y - H / 2, 0, WORLD_PX_H - H);
  requestAnimationFrame(loop);
}
