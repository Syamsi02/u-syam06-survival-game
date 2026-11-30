// Emberfall — the island: terrain tiles, gatherable resources, campfires and shelters.
import { clamp, dist, makeRng } from './rng.js';

export const TILE = 48;
export const WORLD_W = 48; // tiles
export const WORLD_H = 30; // tiles
export const WORLD_PX_W = WORLD_W * TILE;
export const WORLD_PX_H = WORLD_H * TILE;

// Terrain codes: 0 grass, 1 deep grass, 2 dirt, 3 water, 4 stone ground.
export function buildWorld(seed) {
  const rng = makeRng(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  // Base: rolling grass with dirt patches, from two smoothed noise fields.
  const field = [];
  for (let y = 0; y < WORLD_H; y++) {
    field[y] = [];
    for (let x = 0; x < WORLD_W; x++) field[y][x] = rng.next();
  }
  const smooth = (f) => {
    const out = [];
    for (let y = 0; y < WORLD_H; y++) {
      out[y] = [];
      for (let x = 0; x < WORLD_W; x++) {
        let sum = 0;
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const xx = clamp(x + dx, 0, WORLD_W - 1);
            const yy = clamp(y + dy, 0, WORLD_H - 1);
            sum += f[yy][xx];
            n++;
          }
        }
        out[y][x] = sum / n;
      }
    }
    return out;
  };
  let s = smooth(smooth(field));
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const v = s[y][x];
      let t = 0;
      if (v > 0.62) t = 1;
      else if (v < 0.34) t = 2;
      tiles[y * WORLD_W + x] = t;
    }
  }
  // One pond, placed away from the centre spawn, carved as an ellipse of water.
  const px = rng.int(6, WORLD_W - 7);
  const py = rng.int(4, WORLD_H - 5);
  const prx = rng.int(3, 5);
  const pry = rng.int(2, 4);
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const dx = (x - px) / prx;
      const dy = (y - py) / pry;
      if (dx * dx + dy * dy <= 1) tiles[y * WORLD_W + x] = 3;
    }
  }
  // Stone ground ring around the pond's shore.
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      if (tiles[y * WORLD_W + x] !== 3) continue;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= WORLD_W || yy >= WORLD_H) continue;
          if (tiles[yy * WORLD_W + xx] === 0) tiles[yy * WORLD_W + xx] = 4;
        }
      }
    }
  }

  const tileAt = (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return 3;
    return tiles[ty * WORLD_W + tx];
  };
  const walkable = (px, py) => tileAt(Math.floor(px / TILE), Math.floor(py / TILE)) !== 3;

  // Speckles for the grass, fixed per tile so the ground does not shimmer.
  const speckles = [];
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const dots = [];
      const n = rng.int(2, 5);
      for (let i = 0; i < n; i++) {
        dots.push([rng.range(4, TILE - 4), rng.range(4, TILE - 4), rng.range(1, 2.4)]);
      }
      speckles.push(dots);
    }
  }

  const resources = [];
  const spawn = { x: (WORLD_W / 2) * TILE, y: (WORLD_H / 2) * TILE };
  const farFromSpawn = (x, y, d) => dist(x, y, spawn.x, spawn.y) > d;
  const place = (kind, count, minSpawnDist) => {
    let tries = 0;
    let made = 0;
    while (made < count && tries < count * 30) {
      tries++;
      const x = rng.range(TILE * 1.5, WORLD_PX_W - TILE * 1.5);
      const y = rng.range(TILE * 1.5, WORLD_PX_H - TILE * 1.5);
      if (!walkable(x, y)) continue;
      if (!farFromSpawn(x, y, minSpawnDist)) continue;
      if (resources.some((r) => dist(r.x, r.y, x, y) < 46)) continue;
      const base = { kind, x, y, bob: rng.range(0, Math.PI * 2) };
      if (kind === 'tree') Object.assign(base, { hits: 3, maxHits: 3, pine: rng.chance(0.5), size: rng.range(0.85, 1.2) });
      if (kind === 'rock') Object.assign(base, { hits: 3, maxHits: 3, size: rng.range(0.8, 1.25) });
      if (kind === 'bush') Object.assign(base, { hits: 1, maxHits: 1, size: rng.range(0.85, 1.15) });
      if (kind === 'grass') Object.assign(base, { hits: 1, maxHits: 1, size: rng.range(0.8, 1.2) });
      resources.push(base);
      made++;
    }
  };
  place('tree', 64, 90);
  place('rock', 30, 90);
  place('bush', 26, 90);
  place('grass', 58, 70);

  return {
    tiles,
    tileAt,
    walkable,
    speckles,
    resources,
    campfires: [],
    shelters: [],
    spawn,
    pond: { x: px * TILE, y: py * TILE },
  };
}

export function nearestResource(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const r of world.resources) {
    const d = dist(r.x, r.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

export function nearestCampfire(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const f of world.campfires) {
    const d = dist(f.x, f.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best;
}

export function nearShelter(world, x, y, maxDist) {
  return world.shelters.some((s) => dist(s.x, s.y, x, y) < maxDist);
}
