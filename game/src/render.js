// Emberfall — every pixel the game draws: island, camp, wolves, lantern light, HUD, screens.
import { TILE, WORLD_W, WORLD_H } from './world.js';
import { clamp } from './rng.js';

const GRASS = ['#5d8a3c', '#547e37', '#659544', '#4f7a33'];
const DEEP = ['#46682c', '#3f6128'];
const DIRT = ['#8a6b45', '#7d6240'];
const STONE = ['#8d8d94', '#83838a'];
const WATER = ['#2f6f8f', '#2a6582'];

function tileColor(world, tx, ty, rngPick) {
  const t = world.tileAt(tx, ty);
  if (t === 1) return DEEP[rngPick % DEEP.length];
  if (t === 2) return DIRT[rngPick % DIRT.length];
  if (t === 3) return WATER[rngPick % WATER.length];
  if (t === 4) return STONE[rngPick % STONE.length];
  return GRASS[rngPick % GRASS.length];
}

export function drawWorld(g, world, cam, time, t) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE));
  const y0 = Math.max(0, Math.floor(cam.y / TILE));
  const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + cam.w) / TILE));
  const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + cam.h) / TILE));
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const sx = tx * TILE - cam.x;
      const sy = ty * TILE - cam.y;
      g.fillStyle = tileColor(world, tx, ty, (tx * 7 + ty * 13) % 4);
      g.fillRect(sx, sy, TILE + 1, TILE + 1);
      const dots = world.speckles[ty * WORLD_W + tx];
      const terrain = world.tileAt(tx, ty);
      if (terrain === 0 || terrain === 1) {
        g.fillStyle = terrain === 0 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.05)';
        for (const [dx, dy, r] of dots) {
          g.beginPath();
          g.arc(sx + dx, sy + dy, r, 0, Math.PI * 2);
          g.fill();
        }
      }
      if (terrain === 3) {
        g.strokeStyle = 'rgba(255,255,255,0.16)';
        g.lineWidth = 1.5;
        const wob = Math.sin(t * 1.4 + tx * 1.7 + ty) * 3;
        g.beginPath();
        g.moveTo(sx + 8, sy + TILE / 2 + wob);
        g.lineTo(sx + TILE - 8, sy + TILE / 2 + wob);
        g.stroke();
      }
    }
  }
}

function drawTree(g, x, y, size, pine, hits, maxHits) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.fillStyle = '#6b4a2b';
  g.fillRect(-4, -6, 8, 16);
  if (pine) {
    g.fillStyle = '#2c5a26';
    for (let i = 0; i < 3; i++) {
      const w = 34 - i * 9;
      const yy = -10 - i * 14;
      g.beginPath();
      g.moveTo(0, yy - 14);
      g.lineTo(-w / 2, yy + 8);
      g.lineTo(w / 2, yy + 8);
      g.closePath();
      g.fill();
    }
  } else {
    g.fillStyle = '#3f7a2e';
    g.beginPath();
    g.arc(-12, -22, 13, 0, Math.PI * 2);
    g.arc(10, -26, 14, 0, Math.PI * 2);
    g.arc(0, -34, 15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#598c3a';
    g.beginPath();
    g.arc(-6, -28, 9, 0, Math.PI * 2);
    g.fill();
  }
  if (hits < maxHits) {
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(-14, -52, 28, 5);
    g.fillStyle = '#ffd23e';
    g.fillRect(-14, -52, (28 * hits) / maxHits, 5);
  }
  g.restore();
}

function drawRock(g, x, y, size, hits, maxHits) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.fillStyle = '#7e7e86';
  g.beginPath();
  g.moveTo(-16, 8);
  g.lineTo(-12, -12);
  g.lineTo(4, -16);
  g.lineTo(17, -4);
  g.lineTo(14, 8);
  g.closePath();
  g.fill();
  g.fillStyle = '#9a9aa2';
  g.beginPath();
  g.moveTo(-12, -12);
  g.lineTo(4, -16);
  g.lineTo(10, -8);
  g.lineTo(-4, -4);
  g.closePath();
  g.fill();
  if (hits < maxHits) {
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(-14, -24, 28, 5);
    g.fillStyle = '#ffd23e';
    g.fillRect(-14, -24, (28 * hits) / maxHits, 5);
  }
  g.restore();
}

function drawBush(g, x, y, size, t, bob) {
  g.save();
  g.translate(x, y + Math.sin(t * 2 + bob) * 1.5);
  g.scale(size, size);
  g.fillStyle = '#2e6b24';
  g.beginPath();
  g.arc(-9, -4, 10, 0, Math.PI * 2);
  g.arc(8, -6, 11, 0, Math.PI * 2);
  g.arc(0, -12, 10, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#c0392b';
  for (const [bx, by] of [[-11, -8], [4, -14], [10, -4], [-2, -2]]) {
    g.beginPath();
    g.arc(bx, by, 3, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function drawGrassTuft(g, x, y, size, t, bob) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  g.strokeStyle = '#7fae4e';
  g.lineWidth = 2.5;
  g.lineCap = 'round';
  const sway = Math.sin(t * 1.8 + bob) * 2;
  for (const [ox, h] of [[-8, 14], [-3, 18], [3, 16], [8, 13]]) {
    g.beginPath();
    g.moveTo(ox, 0);
    g.quadraticCurveTo(ox + sway, -h / 2, ox + sway * 1.6, -h);
    g.stroke();
  }
  g.restore();
}

export function drawCampfire(g, f, t) {
  const flick = Math.sin(t * 11 + f.x) * 2 + Math.sin(t * 23 + f.y) * 1.2;
  g.save();
  g.translate(f.x, f.y);
  g.fillStyle = '#6e6e76';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.beginPath();
    g.arc(Math.cos(a) * 13, Math.sin(a) * 6, 5, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#5a3a22';
  g.save();
  g.rotate(0.5);
  g.fillRect(-13, -3, 26, 5);
  g.restore();
  g.save();
  g.rotate(-0.5);
  g.fillRect(-13, -3, 26, 5);
  g.restore();
  if (f.fuel > 0) {
    const h = 20 + flick;
    g.fillStyle = '#ff7b1c';
    g.beginPath();
    g.moveTo(0, -h - 8);
    g.quadraticCurveTo(10, -h / 2, 6, 0);
    g.quadraticCurveTo(0, 4, -6, 0);
    g.quadraticCurveTo(-10, -h / 2, 0, -h - 8);
    g.fill();
    g.fillStyle = '#ffd23e';
    g.beginPath();
    g.moveTo(0, -h * 0.55);
    g.quadraticCurveTo(6, -h * 0.25, 3, 0);
    g.quadraticCurveTo(0, 3, -3, 0);
    g.quadraticCurveTo(-6, -h * 0.25, 0, -h * 0.55);
    g.fill();
  }
  g.restore();
}

function drawShelter(g, s) {
  g.save();
  g.translate(s.x, s.y);
  g.fillStyle = '#a98052';
  g.beginPath();
  g.moveTo(-26, 6);
  g.lineTo(0, -26);
  g.lineTo(26, 6);
  g.closePath();
  g.fill();
  g.fillStyle = '#7a5a34';
  g.beginPath();
  g.moveTo(-12, 6);
  g.lineTo(0, -14);
  g.lineTo(12, 6);
  g.closePath();
  g.fill();
  g.fillStyle = '#4a3320';
  g.beginPath();
  g.moveTo(-6, 6);
  g.lineTo(0, -6);
  g.lineTo(6, 6);
  g.closePath();
  g.fill();
  g.restore();
}

export function drawWolf(g, w, t) {
  if (w.fade <= 0) return;
  g.save();
  g.globalAlpha = w.fade;
  g.translate(w.x, w.y);
  const run = Math.sin(t * 14) * 3;
  g.fillStyle = w.flash > 0 ? '#d8d8d8' : '#6f6f78';
  g.beginPath();
  g.ellipse(0, 0, 17, 10, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(14, -6, 8, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(10, -13);
  g.lineTo(13, -20);
  g.lineTo(17, -13);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(17, -13);
  g.lineTo(20, -20);
  g.lineTo(23, -12);
  g.closePath();
  g.fill();
  g.fillStyle = '#8a8a92';
  g.beginPath();
  g.moveTo(28, -6);
  g.lineTo(34, -2);
  g.lineTo(28, 0);
  g.closePath();
  g.fill();
  g.strokeStyle = '#5a5a62';
  g.lineWidth = 3;
  for (const [lx, ly] of [[-10, 8], [10, 8]]) {
    g.beginPath();
    g.moveTo(lx, 4);
    g.lineTo(lx + run * 0.4, 12);
    g.stroke();
  }
  g.fillStyle = 'rgba(255,207,61,0.35)';
  g.beginPath();
  g.arc(17, -8, 5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffcf3d';
  g.beginPath();
  g.arc(17, -8, 2.5, 0, Math.PI * 2);
  g.fill();
  if (w.hp < w.maxHp) {
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(-16, -28, 32, 5);
    g.fillStyle = '#e5484d';
    g.fillRect(-16, -28, (32 * Math.max(0, w.hp)) / w.maxHp, 5);
  }
  g.restore();
}

export function drawPlayer(g, p, t) {
  g.save();
  g.translate(p.x, p.y);
  if (p.invuln > 0 && Math.floor(t * 12) % 2 === 0) g.globalAlpha = 0.45;
  const bob = p.moving ? Math.sin(t * 12) * 2 : Math.sin(t * 2.5) * 0.8;
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.ellipse(0, 12, 13, 5, 0, 0, Math.PI * 2);
  g.fill();
  g.translate(0, bob);
  // Cloak and hood.
  g.fillStyle = '#4a6741';
  g.beginPath();
  g.moveTo(-11, 12);
  g.quadraticCurveTo(-13, -6, 0, -10);
  g.quadraticCurveTo(13, -6, 11, 12);
  g.closePath();
  g.fill();
  g.fillStyle = '#3a5233';
  g.beginPath();
  g.arc(0, -8, 8.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e8b98a';
  g.beginPath();
  g.arc(0, -7, 5.5, 0, Math.PI * 2);
  g.fill();
  // Lantern in the left hand, glowing warm.
  const la = p.aim ?? p.face;
  const lx = Math.cos(la) * 14;
  const ly = Math.sin(la) * 14;
  g.strokeStyle = '#8a6b45';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(lx, ly);
  g.stroke();
  g.fillStyle = '#2b2b2b';
  g.fillRect(lx - 3.5, ly - 6, 7, 11);
  g.fillStyle = '#ffd76a';
  g.fillRect(lx - 2, ly - 4, 4, 7);
  // Axe swing arc.
  if (p.swing > 0) {
    const prog = 1 - p.swing / 0.28;
    const a0 = (p.aim ?? p.face) - 1.2 + prog * 2.4;
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, 34, a0 - 0.5, a0 + 0.5);
    g.stroke();
    g.fillStyle = '#b9bec7';
    const ax = Math.cos(a0) * 34;
    const ay = Math.sin(a0) * 34;
    g.save();
    g.translate(ax, ay);
    g.rotate(a0);
    g.fillRect(-2, -8, 4, 16);
    g.restore();
  }
  g.restore();
}

let nightCanvas = null;

export function drawNight(g, cam, darkness, player, campfires, t) {
  if (darkness <= 0.02) return;
  // The dark is painted on an offscreen canvas first: holes are cut out of the
  // dark layer only, so the lit world underneath stays visible. Cutting holes
  // straight on the main canvas would erase the world itself.
  if (!nightCanvas) {
    nightCanvas = document.createElement('canvas');
    nightCanvas.width = cam.w;
    nightCanvas.height = cam.h;
  }
  const n = nightCanvas.getContext('2d');
  n.clearRect(0, 0, cam.w, cam.h);
  n.globalCompositeOperation = 'source-over';
  n.fillStyle = `rgba(8, 12, 38, ${0.62 * darkness})`;
  n.fillRect(0, 0, cam.w, cam.h);
  n.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r) => {
    const grad = n.createRadialGradient(x, y, 8, x, y, r);
    grad.addColorStop(0, 'rgba(0,0,0,0.95)');
    grad.addColorStop(0.7, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    n.fillStyle = grad;
    n.beginPath();
    n.arc(x, y, r, 0, Math.PI * 2);
    n.fill();
  };
  hole(player.x - cam.x, player.y - cam.y, 150 + Math.sin(t * 3) * 5);
  for (const f of campfires) {
    if (f.fuel > 0) hole(f.x - cam.x, f.y - cam.y, 130 + Math.sin(t * 7 + f.x) * 6);
  }
  g.save();
  g.drawImage(nightCanvas, 0, 0);
  g.restore();
}

export function drawHud(g, s, W, H) {
  const p = s.player;
  g.save();
  // Top bar.
  g.fillStyle = 'rgba(10,14,10,0.72)';
  g.fillRect(0, 0, W, 46);
  g.fillStyle = '#f2e9d8';
  g.font = 'bold 17px system-ui, sans-serif';
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.fillText(`Day ${s.day} / 5`, 14, 24);
  // Time dial: sun arc across the bar.
  const frac = s.dayFrac;
  const sunX = 150 + frac * 220;
  const sunY = 34 - Math.sin(frac * Math.PI) * 16;
  g.strokeStyle = 'rgba(242,233,216,0.5)';
  g.lineWidth = 2;
  g.beginPath();
  g.arc(260, 34, 55, Math.PI, 0);
  g.stroke();
  if (s.isNight) {
    g.fillStyle = '#e8e4c8';
    g.beginPath();
    g.arc(sunX, sunY, 9, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(10,14,10,0.72)';
    g.beginPath();
    g.arc(sunX + 4, sunY - 2, 8, 0, Math.PI * 2);
    g.fill();
  } else {
    g.fillStyle = '#ffd23e';
    g.beginPath();
    g.arc(sunX, sunY, 10, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#f2e9d8';
  g.font = '13px system-ui, sans-serif';
  g.fillText(s.isNight ? 'Night — wolves hunt' : 'Daylight — gather and build', 400, 24);
  // Health and hunger bars, top right.
  const bar = (x, y, w, frac, color, label) => {
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(x, y, w, 16);
    g.fillStyle = color;
    g.fillRect(x + 2, y + 2, (w - 4) * clamp(frac, 0, 1), 12);
    g.fillStyle = '#fff';
    g.font = 'bold 11px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(label, x + w / 2, y + 8.5);
    g.textAlign = 'left';
  };
  bar(W - 470, 8, 200, p.hp / p.maxHp, '#e5484d', `HP ${Math.ceil(p.hp)}`);
  bar(W - 250, 8, 200, p.hunger / p.maxHunger, '#e8912d', `Hunger ${Math.ceil(p.hunger)}`);
  g.fillStyle = '#f2e9d8';
  g.font = '13px system-ui, sans-serif';
  g.fillText(`Wolves slain ${p.wolvesSlain} · Gathered ${p.gathered} · Built ${p.built}`, W - 470, 38);
  // Inventory slots, bottom centre.
  const items = [
    ['Wood', p.inv.wood, '#8a5a2b'],
    ['Stone', p.inv.stone, '#8d8d94'],
    ['Berries', p.inv.berry, '#c0392b'],
    ['Fiber', p.inv.fiber, '#7fae4e'],
    ['Meat', p.inv.meat, '#b06a4a'],
  ];
  const slotW = 86;
  const total = items.length * slotW + (items.length - 1) * 8;
  let ix = (W - total) / 2;
  const iy = H - 52;
  g.font = 'bold 12px system-ui, sans-serif';
  items.forEach(([name, count, color], i) => {
    g.fillStyle = i === s.selected ? 'rgba(255,210,62,0.35)' : 'rgba(10,14,10,0.72)';
    g.fillRect(ix, iy, slotW, 40);
    g.strokeStyle = i === s.selected ? '#ffd23e' : 'rgba(242,233,216,0.4)';
    g.lineWidth = i === s.selected ? 2 : 1;
    g.strokeRect(ix + 0.5, iy + 0.5, slotW - 1, 39);
    g.fillStyle = color;
    g.beginPath();
    g.arc(ix + 16, iy + 20, 8, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f2e9d8';
    g.textAlign = 'left';
    g.fillText(name, ix + 30, iy + 15);
    g.font = 'bold 14px system-ui, sans-serif';
    g.fillText(String(count), ix + 30, iy + 32);
    g.font = 'bold 12px system-ui, sans-serif';
    ix += slotW + 8;
  });
  // Hints, bottom left.
  g.fillStyle = 'rgba(10,14,10,0.6)';
  g.fillRect(10, H - 88, 330, 28);
  g.fillStyle = '#e8e0cc';
  g.font = '12px system-ui, sans-serif';
  g.fillText('WASD move · Hold click gather / attack · E eat · B campfire · N shelter', 18, H - 73);
  // Toast message.
  if (s.toast && s.toastT > 0) {
    g.fillStyle = 'rgba(10,14,10,0.75)';
    const tw = g.measureText(s.toast).width + 28;
    g.fillRect((W - tw) / 2, 58, tw, 30);
    g.fillStyle = '#ffd23e';
    g.font = 'bold 14px system-ui, sans-serif';
    g.textAlign = 'center';
    g.fillText(s.toast, W / 2, 74);
    g.textAlign = 'left';
  }
  g.restore();
}

export function drawScreen(g, s, W, H, t) {
  g.save();
  if (s.phase === 'title') {
    g.fillStyle = 'rgba(8,12,8,0.82)';
    g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    g.fillStyle = '#ffb347';
    g.font = 'bold 64px Georgia, serif';
    g.fillText('EMBERFALL', W / 2, H / 2 - 130);
    g.fillStyle = '#f2e9d8';
    g.font = '22px Georgia, serif';
    g.fillText('Survive the Long Night', W / 2, H / 2 - 92);
    g.font = '15px system-ui, sans-serif';
    g.fillStyle = '#cfc6ae';
    const lines = [
      'You wake on a strange island as the sun climbs. Gather wood, stone, berries and fiber.',
      'Build a campfire before dark — wolves hunt at night, and hunger never sleeps.',
      'Eat berries and meat, keep your fire fed, and live to see the dawn of day 5.',
      '',
      'WASD / arrows — move      Mouse — gather, chop, attack      E — eat berry      Q — eat meat',
      'B — build campfire (5 wood + 3 stone)      N — build shelter (8 wood + 4 fiber)      F — feed fire',
      'P — pause      M — mute',
    ];
    lines.forEach((line, i) => g.fillText(line, W / 2, H / 2 - 52 + i * 24));
    g.fillStyle = '#ffd23e';
    g.font = 'bold 20px system-ui, sans-serif';
    const blink = Math.sin(t * 4) > -0.2;
    if (blink) g.fillText('Click or press Enter to begin', W / 2, H / 2 + 130);
    g.textAlign = 'left';
  } else if (s.phase === 'over') {
    g.fillStyle = 'rgba(20,4,4,0.84)';
    g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    g.fillStyle = '#e5484d';
    g.font = 'bold 52px Georgia, serif';
    g.fillText('The night took you', W / 2, H / 2 - 70);
    g.fillStyle = '#f2e9d8';
    g.font = '18px system-ui, sans-serif';
    g.fillText(`You survived ${s.day - 1} day${s.day - 1 === 1 ? '' : 's'} · gathered ${s.player.gathered} · built ${s.player.built} · wolves slain ${s.player.wolvesSlain}`, W / 2, H / 2 - 28);
    g.fillStyle = '#ffd23e';
    g.font = 'bold 18px system-ui, sans-serif';
    if (Math.sin(t * 4) > -0.2) g.fillText('Press R to try again', W / 2, H / 2 + 20);
    g.textAlign = 'left';
  } else if (s.phase === 'win') {
    g.fillStyle = 'rgba(8,20,8,0.84)';
    g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    g.fillStyle = '#ffd23e';
    g.font = 'bold 52px Georgia, serif';
    g.fillText('You survived the Long Night', W / 2, H / 2 - 70);
    g.fillStyle = '#f2e9d8';
    g.font = '18px system-ui, sans-serif';
    g.fillText(`Five dawns. The island is yours now · gathered ${s.player.gathered} · built ${s.player.built} · wolves slain ${s.player.wolvesSlain}`, W / 2, H / 2 - 28);
    g.fillStyle = '#ffd23e';
    g.font = 'bold 18px system-ui, sans-serif';
    if (Math.sin(t * 4) > -0.2) g.fillText('Press R to play again', W / 2, H / 2 + 20);
    g.textAlign = 'left';
  } else if (s.phase === 'paused') {
    g.fillStyle = 'rgba(8,12,8,0.6)';
    g.fillRect(0, 0, W, H);
    g.textAlign = 'center';
    g.fillStyle = '#f2e9d8';
    g.font = 'bold 40px Georgia, serif';
    g.fillText('Paused', W / 2, H / 2 - 10);
    g.font = '16px system-ui, sans-serif';
    g.fillText('Press P to resume', W / 2, H / 2 + 30);
    g.textAlign = 'left';
  }
  g.restore();
}

export { drawTree, drawRock, drawBush, drawGrassTuft, drawShelter };
