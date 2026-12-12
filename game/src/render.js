// All drawing: the flooded observatory maze, its creatures and gates, the
// HUD panel with the filling minimap, and the title, banner and win overlays.
import { FOOTER, MAZE_BOX, PALETTE as P, PANEL, TUNING, VIEW } from './config.js';
import { key } from './maze.js';
import { gateState } from './world.js';

export function fmtTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

export function mazeGeometry(world) {
  const cell = Math.floor(Math.min(
    MAZE_BOX.w / world.maze.cols, MAZE_BOX.h / world.maze.rows));
  const w = cell * world.maze.cols;
  const h = cell * world.maze.rows;
  return {
    cell,
    ox: MAZE_BOX.x + (MAZE_BOX.w - w) / 2,
    oy: MAZE_BOX.y + (MAZE_BOX.h - h) / 2,
    w, h,
  };
}

export function cellCenter(geo, x, y) {
  return { x: geo.ox + (x + 0.5) * geo.cell, y: geo.oy + (y + 0.5) * geo.cell };
}

export function pointToCell(world, px, py) {
  const geo = mazeGeometry(world);
  const x = Math.floor((px - geo.ox) / geo.cell);
  const y = Math.floor((py - geo.oy) / geo.cell);
  if (x < 0 || y < 0 || x >= world.maze.cols || y >= world.maze.rows) return null;
  return { x, y };
}

export function buttonRects() {
  const x = PANEL.x + 18;
  const w = (PANEL.w - 48) / 2;
  return [
    { id: 'pause', label: 'Pause  P', x, y: 468, w, h: 42 },
    { id: 'compass', label: 'Compass  Space', x: x + w + 12, y: 468, w, h: 42 },
    { id: 'restart', label: 'Restart  R', x, y: 520, w, h: 42 },
    { id: 'mute', label: 'Sound  M', x: x + w + 12, y: 520, w, h: 42 },
  ];
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = (weight || 700) + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = '600 ' + size + 'px "Segoe UI", system-ui, sans-serif';
  const words = str.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'left', 600);
      line = word;
      yy += lineH;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', 600);
  return yy;
}

function drawBackground(ctx, game) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#08303e');
  grad.addColorStop(1, P.abyss);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Faint clockwork gears turning behind the glass of the observatory.
  ctx.save();
  ctx.strokeStyle = 'rgba(127, 212, 200, 0.10)';
  ctx.lineWidth = 10;
  const gears = [[120, 660, 90], [1180, 60, 70], [640, -40, 110]];
  for (const [gx, gy, gr] of gears) {
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = game.now * 0.05 + (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * gr * 0.72, gy + Math.sin(a) * gr * 0.72);
      ctx.lineTo(gx + Math.cos(a) * gr * 1.12, gy + Math.sin(a) * gr * 1.12);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFloors(ctx, game, geo) {
  const { world } = game;
  for (let y = 0; y < world.maze.rows; y++) {
    for (let x = 0; x < world.maze.cols; x++) {
      const seen = world.explored.has(key(x, y));
      const px = geo.ox + x * geo.cell;
      const py = geo.oy + y * geo.cell;
      ctx.fillStyle = seen
        ? ((x + y) % 2 ? P.floor : P.floorAlt)
        : P.floorDim;
      ctx.fillRect(px, py, geo.cell, geo.cell);
      if (seen) {
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(px + 2, py + 2, geo.cell - 4, 3);
      }
      if (world.pools.has(key(x, y))) drawPool(ctx, game, geo, x, y, seen);
      if (world.chalk.has(key(x, y))) drawChalk(ctx, geo, x, y);
    }
  }
}

function drawPool(ctx, game, geo, x, y, seen) {
  const c = cellCenter(geo, x, y);
  const r = geo.cell * 0.42;
  ctx.save();
  ctx.globalAlpha = seen ? 0.92 : 0.45;
  ctx.fillStyle = P.poolDeep;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, r, r * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = P.pool;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y - 1, r * 0.82, r * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  const wob = Math.sin(game.now * 2.4 + x * 1.3 + y) * 2;
  ctx.beginPath();
  ctx.ellipse(c.x + wob, c.y, r * 0.45, r * 0.3, 0, 0.3, 2.6);
  ctx.stroke();
  ctx.restore();
}

function drawChalk(ctx, geo, x, y) {
  const c = cellCenter(geo, x, y);
  const r = geo.cell * 0.26;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(c.x - r, c.y - r);
  ctx.lineTo(c.x + r, c.y + r);
  ctx.moveTo(c.x + r, c.y - r);
  ctx.lineTo(c.x - r, c.y + r);
  ctx.stroke();
}

function drawWalls(ctx, game, geo) {
  const { world } = game;
  const lw = Math.max(5, geo.cell * 0.17);
  ctx.lineCap = 'round';
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? P.wall : P.wallEdge;
    ctx.lineWidth = pass === 0 ? lw : Math.max(2, lw * 0.34);
    const off = pass === 0 ? 0 : -lw * 0.22;
    ctx.beginPath();
    for (let y = 0; y < world.maze.rows; y++) {
      for (let x = 0; x < world.maze.cols; x++) {
        const w = world.maze.walls[y * world.maze.cols + x];
        const px = geo.ox + x * geo.cell;
        const py = geo.oy + y * geo.cell;
        if (w & 1) {
          ctx.moveTo(px, py + off);
          ctx.lineTo(px + geo.cell, py + off);
        }
        if (w & 8) {
          ctx.moveTo(px + off, py);
          ctx.lineTo(px + off, py + geo.cell);
        }
        if (y === world.maze.rows - 1 && (w & 4)) {
          ctx.moveTo(px, py + geo.cell + off);
          ctx.lineTo(px + geo.cell, py + geo.cell + off);
        }
        if (x === world.maze.cols - 1 && (w & 2)) {
          ctx.moveTo(px + geo.cell + off, py);
          ctx.lineTo(px + geo.cell + off, py + geo.cell);
        }
      }
    }
    ctx.stroke();
  }
}

function drawStar(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawExit(ctx, game, geo) {
  const { world } = game;
  const c = cellCenter(geo, world.exit.x, world.exit.y);
  const unlocked = game.keysHeld >= world.keys.length;
  const pulse = 1 + Math.sin(game.now * 3.2) * 0.08;
  const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, geo.cell * 1.15);
  glow.addColorStop(0, unlocked ? 'rgba(255,201,60,0.95)' : 'rgba(255,201,60,0.55)');
  glow.addColorStop(1, 'rgba(255,201,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c.x, c.y, geo.cell * 1.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = P.goldDeep;
  rr(ctx, c.x - geo.cell * 0.34, c.y - geo.cell * 0.4,
    geo.cell * 0.68, geo.cell * 0.8, geo.cell * 0.3);
  ctx.fill();
  ctx.fillStyle = unlocked ? '#fff7d6' : '#8a5a12';
  rr(ctx, c.x - geo.cell * 0.24, c.y - geo.cell * 0.3,
    geo.cell * 0.48, geo.cell * 0.62, geo.cell * 0.2);
  ctx.fill();
  drawStar(ctx, c.x, c.y - geo.cell * 0.02, geo.cell * 0.2 * pulse,
    unlocked ? P.goldDeep : P.gold);
  const missing = world.keys.length - game.keysHeld;
  const label = unlocked
    ? 'EXIT OPEN'
    : 'EXIT: ' + missing + (missing === 1 ? ' KEY' : ' KEYS');
  ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
  const tw = ctx.measureText(label).width + 18;
  const lx = Math.min(Math.max(c.x - tw / 2, geo.ox + 2), geo.ox + geo.w - tw - 2);
  const ly = Math.max(c.y - geo.cell * 0.95 - 13, geo.oy + 2);
  ctx.fillStyle = P.gold;
  rr(ctx, lx, ly, tw, 24, 12);
  ctx.fill();
  text(ctx, label, lx + tw / 2, ly + 13, 15, P.ink, 'center', 800);
}

function drawKeyItem(ctx, game, geo, item) {
  const c = cellCenter(geo, item.x, item.y);
  const bob = Math.sin(game.now * 3 + item.x) * 2;
  const seen = game.world.explored.has(key(item.x, item.y));
  ctx.save();
  ctx.globalAlpha = seen ? 1 : 0.5;
  ctx.translate(c.x, c.y + bob);
  ctx.rotate(-0.6);
  ctx.strokeStyle = P.goldDeep;
  ctx.lineWidth = Math.max(3, geo.cell * 0.11);
  ctx.beginPath();
  ctx.arc(-geo.cell * 0.16, 0, geo.cell * 0.17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = P.gold;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(geo.cell * 0.34, 0);
  ctx.moveTo(geo.cell * 0.24, 0);
  ctx.lineTo(geo.cell * 0.24, geo.cell * 0.16);
  ctx.moveTo(geo.cell * 0.34, 0);
  ctx.lineTo(geo.cell * 0.34, geo.cell * 0.2);
  ctx.stroke();
  ctx.restore();
}

function drawChart(ctx, game, geo, item) {
  const c = cellCenter(geo, item.x, item.y);
  const seen = game.world.explored.has(key(item.x, item.y));
  ctx.save();
  ctx.globalAlpha = seen ? 1 : 0.45;
  ctx.translate(c.x, c.y);
  ctx.rotate(0.2);
  ctx.fillStyle = P.chart;
  rr(ctx, -geo.cell * 0.3, -geo.cell * 0.24, geo.cell * 0.6, geo.cell * 0.48, 4);
  ctx.fill();
  ctx.strokeStyle = P.goldDeep;
  ctx.lineWidth = 2;
  ctx.stroke();
  drawStar(ctx, 0, 0, geo.cell * 0.16, P.goldDeep);
  ctx.restore();
}

function drawBell(ctx, game, geo, bell) {
  const c = cellCenter(geo, bell.x, bell.y);
  const seen = game.world.explored.has(key(bell.x, bell.y));
  ctx.save();
  ctx.globalAlpha = seen ? 1 : 0.45;
  if (bell.rung) {
    const glow = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, geo.cell * 0.8);
    glow.addColorStop(0, 'rgba(255,233,168,0.8)');
    glow.addColorStop(1, 'rgba(255,233,168,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(c.x, c.y, geo.cell * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5b3a12';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(c.x - geo.cell * 0.3, c.y + geo.cell * 0.34);
  ctx.lineTo(c.x - geo.cell * 0.3, c.y - geo.cell * 0.34);
  ctx.lineTo(c.x + geo.cell * 0.3, c.y - geo.cell * 0.34);
  ctx.lineTo(c.x + geo.cell * 0.3, c.y + geo.cell * 0.34);
  ctx.stroke();
  ctx.fillStyle = bell.rung ? P.gold : '#c9a24d';
  ctx.beginPath();
  ctx.arc(c.x, c.y - geo.cell * 0.08, geo.cell * 0.2, Math.PI, 0);
  ctx.lineTo(c.x + geo.cell * 0.26, c.y + geo.cell * 0.16);
  ctx.lineTo(c.x - geo.cell * 0.26, c.y + geo.cell * 0.16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = P.goldDeep;
  ctx.beginPath();
  ctx.arc(c.x, c.y + geo.cell * 0.22, geo.cell * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGate(ctx, game, geo, gate) {
  const c = cellCenter(geo, gate.x, gate.y);
  const st = gateState(gate, game.now);
  const s = geo.cell;
  ctx.save();
  ctx.fillStyle = '#123f4d';
  ctx.fillRect(c.x - s * 0.5, c.y - s * 0.5, s * 0.13, s);
  ctx.fillRect(c.x + s * 0.37, c.y - s * 0.5, s * 0.13, s);
  const drop = st.open ? 0.18 : 1;
  ctx.fillStyle = st.open ? '#7fd4c8' : P.coral;
  for (let i = -1; i <= 1; i++) {
    const bx = c.x + i * s * 0.24;
    ctx.fillRect(bx - s * 0.055, c.y - s * 0.5, s * 0.11, s * drop);
    if (!st.open) {
      ctx.beginPath();
      ctx.moveTo(bx - s * 0.055, c.y + s * 0.5);
      ctx.lineTo(bx + s * 0.055, c.y + s * 0.5);
      ctx.lineTo(bx, c.y + s * 0.62);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Countdown pips: three lit means plenty of time, one means hurry.
  const lit = Math.max(1, Math.ceil((st.untilFlip / TUNING.gatePeriod) * 3));
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lit ? (st.open ? '#7fd4c8' : P.coral) : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(c.x + (i - 1) * s * 0.22, c.y - s * 0.62, Math.max(3, s * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCrab(ctx, game, geo, crab) {
  const c = cellCenter(geo, crab.x, crab.y);
  const s = geo.cell;
  const wob = Math.sin(game.now * 9 + crab.wobble) * s * 0.03;
  ctx.save();
  ctx.translate(c.x, c.y + wob);
  ctx.strokeStyle = P.coralDeep;
  ctx.lineWidth = Math.max(2.5, s * 0.07);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const ly = (i - 1) * s * 0.16;
      ctx.beginPath();
      ctx.moveTo(side * s * 0.26, ly);
      ctx.lineTo(side * s * 0.46, ly + s * 0.18);
      ctx.stroke();
    }
    ctx.fillStyle = P.coral;
    ctx.beginPath();
    ctx.arc(side * s * 0.4, -s * 0.3, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.floor;
    ctx.beginPath();
    ctx.arc(side * s * 0.46, -s * 0.36, s * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = P.coral;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.34, s * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-s * 0.1, -s * 0.1, s * 0.16, s * 0.09, -0.4, 0, Math.PI * 2);
  ctx.fill();
  for (const side of [-1, 1]) {
    ctx.strokeStyle = P.coralDeep;
    ctx.beginPath();
    ctx.moveTo(side * s * 0.12, -s * 0.2);
    ctx.lineTo(side * s * 0.14, -s * 0.36);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(side * s * 0.14, -s * 0.38, s * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = P.ink;
    ctx.beginPath();
    ctx.arc(side * s * 0.14, -s * 0.38, s * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(ctx, game, geo) {
  const p = game.world.player;
  const c = cellCenter(geo, p.px, p.py);
  const s = geo.cell;
  if (game.invuln > 0 && Math.floor(game.now * 10) % 2 === 0 &&
      game.state === 'playing') return;
  const bob = p.moving ? Math.abs(Math.sin(p.stepPhase * 6)) * s * 0.06 : 0;
  ctx.save();
  ctx.translate(c.x, c.y - bob);
  ctx.fillStyle = 'rgba(4,22,29,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.38 + bob, s * 0.3, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  const glow = ctx.createRadialGradient(p.face * s * 0.34, -s * 0.05, 2,
    p.face * s * 0.34, -s * 0.05, s * 0.85);
  glow.addColorStop(0, 'rgba(255,233,168,0.85)');
  glow.addColorStop(1, 'rgba(255,233,168,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.face * s * 0.34, -s * 0.05, s * 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#146b7a';
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.44);
  ctx.quadraticCurveTo(s * 0.34, -s * 0.1, s * 0.3, s * 0.38);
  ctx.quadraticCurveTo(0, s * 0.48, -s * 0.3, s * 0.38);
  ctx.quadraticCurveTo(-s * 0.34, -s * 0.1, 0, -s * 0.44);
  ctx.fill();
  ctx.fillStyle = P.gold;
  ctx.fillRect(-s * 0.3, s * 0.3, s * 0.6, s * 0.08);
  ctx.fillStyle = '#ffe3c2';
  ctx.beginPath();
  ctx.arc(0, -s * 0.24, s * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0d4a57';
  ctx.beginPath();
  ctx.arc(0, -s * 0.3, s * 0.21, Math.PI * 1.02, Math.PI * 1.98);
  ctx.quadraticCurveTo(0, -s * 0.52, -s * 0.21, -s * 0.3);
  ctx.fill();
  ctx.fillStyle = P.ink;
  ctx.beginPath();
  ctx.arc(p.face * s * 0.06, -s * 0.23, s * 0.032, 0, Math.PI * 2);
  ctx.fill();
  const orb = ctx.createRadialGradient(
    p.face * s * 0.3, -s * 0.12, 1, p.face * s * 0.34, -s * 0.05, s * 0.2);
  orb.addColorStop(0, '#ffffff');
  orb.addColorStop(0.5, '#ffe9a8');
  orb.addColorStop(1, '#2e9cca');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(p.face * s * 0.34, -s * 0.05, s * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCompass(ctx, game, geo) {
  if (!game.compass || game.now > game.compass.until) return;
  const p = game.world.player;
  const c = cellCenter(geo, p.px, p.py);
  const a = Math.atan2(game.compass.dy, game.compass.dx);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(a);
  ctx.fillStyle = P.gold;
  ctx.strokeStyle = P.goldDeep;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(geo.cell * 1.25, 0);
  ctx.lineTo(geo.cell * 0.62, -geo.cell * 0.24);
  ctx.lineTo(geo.cell * 0.78, 0);
  ctx.lineTo(geo.cell * 0.62, geo.cell * 0.24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  const labelX = Math.min(Math.max(c.x, geo.ox + 92), geo.ox + geo.w - 92);
  const labelY = Math.max(c.y - geo.cell * 0.95, geo.oy + 14);
  ctx.font = '800 16px "Segoe UI", system-ui, sans-serif';
  const labelW = ctx.measureText(game.compass.label).width + 16;
  ctx.fillStyle = 'rgba(4,22,29,0.78)';
  rr(ctx, labelX - labelW / 2, labelY - 13, labelW, 26, 13);
  ctx.fill();
  text(ctx, game.compass.label, labelX, labelY + 1, 16, P.gold, 'center', 800);
}

function drawBubbles(ctx, game) {
  ctx.save();
  for (const b of game.bubbles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, b.life));
    ctx.strokeStyle = '#c9f2ff';
    ctx.fillStyle = 'rgba(160,225,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawMinimap(ctx, game) {
  const { world } = game;
  const box = { x: PANEL.x + 18, y: 232, w: PANEL.w - 36, h: 168 };
  ctx.fillStyle = '#06222b';
  rr(ctx, box.x - 4, box.y - 4, box.w + 8, box.h + 8, 10);
  ctx.fill();
  const cell = Math.min(box.w / world.maze.cols, box.h / world.maze.rows);
  const ox = box.x + (box.w - cell * world.maze.cols) / 2;
  const oy = box.y + (box.h - cell * world.maze.rows) / 2;
  for (let y = 0; y < world.maze.rows; y++) {
    for (let x = 0; x < world.maze.cols; x++) {
      const seen = world.explored.has(key(x, y));
      ctx.fillStyle = seen ? '#8fd8c8' : '#0e3742';
      ctx.fillRect(ox + x * cell + 0.5, oy + y * cell + 0.5, cell - 1, cell - 1);
    }
  }
  const dot = (x, y, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const bell of world.bells) dot(bell.x, bell.y, 3, bell.rung ? P.gold : '#c9a24d');
  for (const k of world.keys) if (!k.taken) dot(k.x, k.y, 4.5, P.gold);
  for (const c of world.charts) if (!c.taken) dot(c.x, c.y, 3.5, '#ffffff');
  drawStar(ctx, ox + (world.exit.x + 0.5) * cell,
    oy + (world.exit.y + 0.5) * cell, 8, P.gold);
  const p = world.player;
  dot(p.px, p.py, 6, '#ffffff');
  ctx.strokeStyle = P.coral;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(ox + (p.px + 0.5) * cell, oy + (p.py + 0.5) * cell, 6, 0, Math.PI * 2);
  ctx.stroke();
  const pct = Math.round((world.explored.size /
    (world.maze.cols * world.maze.rows)) * 100);
  text(ctx, 'MAP ' + pct + '% EXPLORED', box.x, box.y - 16, 15, P.muted, 'left', 800);
}

function drawPanel(ctx, game) {
  const { world } = game;
  ctx.fillStyle = P.panel;
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const x = PANEL.x + 18;
  text(ctx, 'TIDEGLASS KEEPER', x, 46, 21, P.cream, 'left', 800);
  text(ctx, world.cfg.name + ': ' + world.cfg.title, x, 74, 16, P.muted, 'left', 700);
  text(ctx, 'TIME', x, 100, 13, P.muted, 'left', 800);
  text(ctx, fmtTime(game.time), x, 128, 40, P.cream, 'left', 800);
  text(ctx, 'STEPS', PANEL.x + PANEL.w - 18, 100, 13, P.muted, 'right', 800);
  text(ctx, String(game.steps), PANEL.x + PANEL.w - 18, 128, 40, P.cream, 'right', 800);
  const keyLabel = 'KEYS ' + game.keysHeld + '/' + world.keys.length;
  text(ctx, keyLabel, x, 164, 19, P.gold, 'left', 800);
  for (let i = 0; i < world.keys.length; i++) {
    drawStar(ctx, x + 118 + i * 26, 164, 10,
      i < game.keysHeld ? P.gold : 'rgba(255,255,255,0.22)');
  }
  text(ctx, 'CHARTS ' + game.chartsHeld, PANEL.x + PANEL.w - 18, 164, 17,
    P.cream, 'right', 800);
  text(ctx, 'SCORE ' + game.score, x, 192, 17, P.cream, 'left', 800);
  text(ctx, 'PAR ' + fmtTime(world.cfg.parTime) + ' / ' + world.cfg.parSteps,
    PANEL.x + PANEL.w - 18, 192, 15, P.muted, 'right', 700);
  drawMinimap(ctx, game);
  const objective = game.keysHeld >= world.keys.length
    ? 'Exit is open. Reach the golden beacon.'
    : 'Find ' + (world.keys.length - game.keysHeld) +
      ' more tide key' + (world.keys.length - game.keysHeld === 1 ? '' : 's') +
      ', then reach the EXIT.';
  wrap(ctx, objective, x, 422, PANEL.w - 36, 16, P.cream, 21);
  for (const b of buttonRects()) {
    let label = b.label;
    if (b.id === 'mute') label = game.muted ? 'Sound off  M' : 'Sound on  M';
    if (b.id === 'pause') label = game.state === 'paused' ? 'Resume  P' : 'Pause  P';
    if (b.id === 'compass' && game.now < game.compassReadyAt) {
      label = 'Compass ' + Math.ceil(game.compassReadyAt - game.now) + 's';
    }
    ctx.fillStyle = '#11485a';
    rr(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.strokeStyle = P.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, 15, P.cream, 'center', 700);
  }
}

function drawFooter(ctx, game) {
  ctx.fillStyle = 'rgba(10,46,58,0.92)';
  rr(ctx, FOOTER.x, FOOTER.y, FOOTER.w, FOOTER.h, 16);
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const msg = game.now < game.messageUntil ? game.message : game.hint;
  text(ctx, msg, FOOTER.x + 22, FOOTER.y + 30, 20,
    game.now < game.messageUntil ? P.gold : P.cream, 'left', 800);
  text(ctx, 'WASD or arrows move   Click a lit cell: auto-walk   Space compass (+3s)   C chalk   P pause   R restart   M sound',
    FOOTER.x + 22, FOOTER.y + 64, 16, P.muted, 'left', 600);
  text(ctx, 'Bells are checkpoints. Crabs cost +' + TUNING.crabPenalty +
    's. Pools slow you. Sluice pips count down to a flip.',
    FOOTER.x + 22, FOOTER.y + 88, 15, P.muted, 'left', 600);
}

function overlayPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(4,22,29,0.88)';
  rr(ctx, x, y, w, h, 20);
  ctx.fill();
  ctx.strokeStyle = P.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawOverlays(ctx, game) {
  const cx = MAZE_BOX.x + MAZE_BOX.w / 2;
  if (game.state === 'title') {
    overlayPanel(ctx, cx - 330, 64, 660, 362);
    text(ctx, 'TIDEGLASS KEEPER', cx, 116, 44, P.cream, 'center', 800);
    text(ctx, 'A flooded clockwork observatory, three depths down.',
      cx, 154, 19, P.muted, 'center', 600);
    const lines = [
      'Collect every tide key to unlock the golden EXIT.',
      'Your map fills as the orb lights new corridors.',
      'Sluice gates cycle shut. Tide pools slow you down.',
      'Sentry crabs send you back to your last rung bell, +10s.',
      'Space: compass pulse for +3s.  C: chalk a dead end.',
      'Click any lit cell and the keeper walks there.',
    ];
    lines.forEach((line, i) =>
      text(ctx, line, cx, 194 + i * 30, 18, P.cream, 'center', 600));
    ctx.fillStyle = P.gold;
    rr(ctx, cx - 190, 368, 380, 44, 22);
    ctx.fill();
    text(ctx, 'Press Enter or click to dive', cx, 391, 20, P.ink, 'center', 800);
  } else if (game.state === 'paused') {
    overlayPanel(ctx, cx - 190, 238, 380, 130);
    text(ctx, 'PAUSED', cx, 282, 38, P.cream, 'center', 800);
    text(ctx, 'Press P or click Resume', cx, 326, 18, P.muted, 'center', 600);
  } else if (game.state === 'depthDone') {
    overlayPanel(ctx, cx - 300, 176, 600, 238);
    text(ctx, game.world.cfg.name + ' CLEAR', cx, 228, 40, P.gold, 'center', 800);
    text(ctx, 'Time ' + fmtTime(game.time) + '    Steps ' + game.steps +
      '    Score ' + game.score, cx, 278, 21, P.cream, 'center', 700);
    text(ctx, 'The water drops. A deeper gallery opens below.',
      cx, 316, 18, P.muted, 'center', 600);
    ctx.fillStyle = P.gold;
    rr(ctx, cx - 170, 344, 340, 44, 22);
    ctx.fill();
    text(ctx, 'Enter: descend deeper', cx, 367, 20, P.ink, 'center', 800);
  } else if (game.state === 'win') {
    overlayPanel(ctx, MAZE_BOX.x + 36, 84, 560, 438);
    const cx2 = MAZE_BOX.x + 36 + 280;
    text(ctx, 'THE DOME IS LIT', cx2, 140, 42, P.gold, 'center', 800);
    text(ctx, 'All three depths crossed. The tideglass sings.',
      cx2, 182, 18, P.muted, 'center', 600);
    const rows = [
      ['Total time', fmtTime(game.time)],
      ['Total steps', String(game.steps)],
      ['Star charts', game.chartsHeld + ' collected'],
      ['Final score', String(game.score)],
    ];
    rows.forEach((row, i) => {
      text(ctx, row[0], cx2 - 190, 238 + i * 40, 20, P.muted, 'left', 600);
      text(ctx, row[1], cx2 + 190, 238 + i * 40, 22, P.cream, 'right', 800);
    });
    text(ctx, 'RANK: ' + game.rank, cx2, 420, 30, P.gold, 'center', 800);
    ctx.fillStyle = P.gold;
    rr(ctx, cx2 - 170, 452, 340, 44, 22);
    ctx.fill();
    text(ctx, 'Enter: run it again', cx2, 475, 20, P.ink, 'center', 800);
  }
}

export function draw(ctx, game) {
  drawBackground(ctx, game);
  const geo = mazeGeometry(game.world);
  ctx.fillStyle = '#072a35';
  rr(ctx, geo.ox - 12, geo.oy - 12, geo.w + 24, geo.h + 24, 18);
  ctx.fill();
  ctx.strokeStyle = P.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  drawFloors(ctx, game, geo);
  for (const bell of game.world.bells) drawBell(ctx, game, geo, bell);
  for (const item of game.world.charts) if (!item.taken) drawChart(ctx, game, geo, item);
  for (const item of game.world.keys) if (!item.taken) drawKeyItem(ctx, game, geo, item);
  drawWalls(ctx, game, geo);
  drawExit(ctx, game, geo);
  for (const gate of game.world.gates) drawGate(ctx, game, geo, gate);
  for (const crab of game.world.crabs) drawCrab(ctx, game, geo, crab);
  drawPlayer(ctx, game, geo);
  drawCompass(ctx, game, geo);
  drawBubbles(ctx, game);
  if (game.flash > 0) {
    ctx.fillStyle = 'rgba(255,111,97,' + (game.flash * 0.35) + ')';
    ctx.fillRect(geo.ox, geo.oy, geo.w, geo.h);
  }
  drawPanel(ctx, game);
  drawFooter(ctx, game);
  drawOverlays(ctx, game);
}
