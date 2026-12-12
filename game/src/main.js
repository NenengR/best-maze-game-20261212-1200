// Tideglass Keeper main loop: movement, creatures, gates, pickups, scoring
// and state changes. Drawing lives in render.js, input in input.js.
import { DEPTHS, TUNING } from './config.js';
import { bfs, key, pathTo } from './maze.js';
import {
  buildDepth, exploreFraction, gateAt, gateState, isPool, revealAround,
} from './world.js';
import { createInput } from './input.js';
import { ensureAudio, isMuted, setMuted, sfx } from './audio.js';
import { buttonRects, draw, fmtTime, mazeGeometry, pointToCell, cellCenter } from './render.js';
import { seedFromUrl, shotFromUrl } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const baseSeed = seedFromUrl(window.location.search);
const shot = shotFromUrl(window.location.search);

const game = {
  state: 'title',
  world: null,
  seed: baseSeed,
  runCount: 0,
  now: 0,
  time: 0,
  depthTime: 0,
  steps: 0,
  depthSteps: 0,
  score: 0,
  depthScore: 0,
  keysHeld: 0,
  chartsHeld: 0,
  depthCharts: 0,
  message: '',
  messageUntil: 0,
  hint: 'Collect the tide keys, unlock the EXIT, beat par.',
  compass: null,
  compassReadyAt: 0,
  invuln: 0,
  flash: 0,
  bubbles: [],
  muted: false,
  rank: '',
  frozen: false,
  bumpAt: 0,
  lockedAt: 0,
};

function say(message, seconds) {
  game.message = message;
  game.messageUntil = game.now + (seconds || 3.2);
}

function addScore(points) {
  game.score += points;
  game.depthScore += points;
}

function startDepth(index) {
  game.world = buildDepth(DEPTHS[index], index, game.seed);
  game.keysHeld = 0;
  game.depthTime = 0;
  game.depthSteps = 0;
  game.depthScore = 0;
  game.depthCharts = 0;
  game.compass = null;
  game.compassReadyAt = 0;
  game.invuln = 0;
  say(DEPTHS[index].name + ': ' + DEPTHS[index].title +
    '. Find ' + DEPTHS[index].keys + ' tide keys.', 3.6);
}

function startRun() {
  game.time = 0;
  game.steps = 0;
  game.score = 0;
  game.chartsHeld = 0;
  game.rank = '';
  startDepth(0);
}

function restartDepth() {
  if (game.state !== 'playing' && game.state !== 'paused') return;
  game.time = Math.max(0, game.time - game.depthTime);
  game.steps = Math.max(0, game.steps - game.depthSteps);
  game.score = Math.max(0, game.score - game.depthScore);
  game.chartsHeld = Math.max(0, game.chartsHeld - game.depthCharts);
  const index = game.world.depthIndex;
  startDepth(index);
  game.state = 'playing';
  say('Depth restarted. The tide resets, the clock forgives.', 3);
}

function rankFor() {
  if (game.score >= 5200) return 'GRAND KEEPER';
  if (game.score >= 4300) return 'TIDE MASTER';
  if (game.score >= 3400) return 'BELL RINGER';
  if (game.score >= 2500) return 'LANTERN HAND';
  return 'DAMP APPRENTICE';
}

function burstBubbles(count) {
  const geo = mazeGeometry(game.world);
  const c = cellCenter(geo, game.world.exit.x, game.world.exit.y);
  for (let i = 0; i < count; i++) {
    game.bubbles.push({
      x: c.x + (Math.random() - 0.5) * geo.w * 0.7,
      y: geo.oy + geo.h - Math.random() * geo.h * 0.5,
      r: 4 + Math.random() * 11,
      vy: 34 + Math.random() * 55,
      life: 1.6 + Math.random() * 1.8,
    });
  }
}

function completeDepth() {
  const cfg = game.world.cfg;
  const bonus = 500 +
    Math.max(0, Math.round(cfg.parTime - game.depthTime)) * 5 +
    Math.max(0, cfg.parSteps - game.depthSteps) * 2;
  addScore(bonus);
  burstBubbles(46);
  if (game.world.depthIndex >= DEPTHS.length - 1) {
    game.state = 'win';
    game.rank = rankFor();
    sfx.win();
    say('The dome is lit in ' + fmtTime(game.time) + '.', 6);
  } else {
    game.state = 'depthDone';
    sfx.depthDone();
    say(cfg.name + ' clear. Bonus +' + bonus + '.', 5);
  }
}

function onEnterCell(x, y) {
  const world = game.world;
  revealAround(world, x, y);
  sfx.step(isPool(world, x, y));
  for (const item of world.keys) {
    if (!item.taken && item.x === x && item.y === y) {
      item.taken = true;
      game.keysHeld++;
      addScore(TUNING.keyScore);
      if (game.keysHeld >= world.keys.length) {
        sfx.unlock();
        say('All keys held. The EXIT beacon is open.', 4);
      } else {
        sfx.key();
        say('Tide key ' + game.keysHeld + ' of ' + world.keys.length +
          '. +' + TUNING.keyScore + ' points.', 3);
      }
    }
  }
  for (const item of world.charts) {
    if (!item.taken && item.x === x && item.y === y) {
      item.taken = true;
      game.chartsHeld++;
      game.depthCharts++;
      addScore(TUNING.chartScore);
      sfx.chart();
      say('Star chart recovered. +' + TUNING.chartScore + ' points.', 3);
    }
  }
  for (const bell of world.bells) {
    if (bell.x === x && bell.y === y && !bell.rung) {
      bell.rung = true;
      world.checkpoint = { x, y };
      addScore(TUNING.bellScore);
      sfx.bell();
      say('Checkpoint bell rung. Crabs send you back here.', 3.4);
    } else if (bell.x === x && bell.y === y) {
      world.checkpoint = { x, y };
    }
  }
  if (x === world.exit.x && y === world.exit.y) {
    if (game.keysHeld >= world.keys.length) {
      completeDepth();
    } else if (game.now - game.lockedAt > 1.2) {
      game.lockedAt = game.now;
      sfx.locked();
      say('The EXIT is sealed. ' + (world.keys.length - game.keysHeld) +
        ' tide key(s) still missing.', 3);
    }
  }
}

function canEnter(x, y) {
  const gate = gateAt(game.world, x, y);
  if (gate && !gateState(gate, game.now).open) return false;
  return true;
}

function tryMove(dx, dy) {
  const world = game.world;
  const p = world.player;
  if (p.moving || game.state !== 'playing') return false;
  const nx = p.cx + dx;
  const ny = p.cy + dy;
  if (nx < 0 || ny < 0 || nx >= world.maze.cols || ny >= world.maze.rows) return false;
  const walls = world.maze.walls[p.cy * world.maze.cols + p.cx];
  const bit = dy === -1 ? 1 : dx === 1 ? 2 : dy === 1 ? 4 : 8;
  if (walls & bit) {
    if (game.now - game.bumpAt > 0.3) {
      game.bumpAt = game.now;
      sfx.bump();
    }
    return false;
  }
  if (!canEnter(nx, ny)) {
    if (game.now - game.bumpAt > 0.3) {
      game.bumpAt = game.now;
      sfx.bump();
      say('Sluice shut. Watch the pips, or find another route.', 2.2);
    }
    return false;
  }
  p.tx = nx;
  p.ty = ny;
  p.moving = true;
  if (dx !== 0) p.face = dx;
  return true;
}

function updatePlayer(dt) {
  const world = game.world;
  const p = world.player;
  if (!p.moving) {
    if (world.autoPath.length) {
      const next = world.autoPath[0];
      if (tryMove(next.x - p.cx, next.y - p.cy)) world.autoPath.shift();
      else world.autoPath = [];
    } else {
      const dir = input.currentDir();
      if (dir) tryMove(dir.dx, dir.dy);
    }
    return;
  }
  const inPool = isPool(world, p.cx, p.cy) || isPool(world, p.tx, p.ty);
  const speed = inPool ? TUNING.poolSpeed : TUNING.playerSpeed;
  const dx = p.tx - p.px;
  const dy = p.ty - p.py;
  const dist = Math.hypot(dx, dy);
  const step = speed * dt;
  p.stepPhase += dt * speed;
  if (step >= dist) {
    p.px = p.tx;
    p.py = p.ty;
    p.cx = p.tx;
    p.cy = p.ty;
    p.moving = false;
    game.steps++;
    game.depthSteps++;
    onEnterCell(p.cx, p.cy);
  } else {
    p.px += (dx / dist) * step;
    p.py += (dy / dist) * step;
  }
}

function updateCrabs(dt) {
  const world = game.world;
  for (const crab of world.crabs) {
    crab.t += (TUNING.crabSpeed * dt) * crab.dir;
    while (crab.t > 1 || crab.t < 0) {
      if (crab.t > 1) {
        crab.seg++;
        crab.t -= 1;
        if (crab.seg >= crab.path.length - 1) {
          crab.seg = crab.path.length - 2;
          crab.dir = -1;
          crab.t = 1 - crab.t;
        }
      } else {
        crab.seg--;
        crab.t += 1;
        if (crab.seg < 0) {
          crab.seg = 0;
          crab.dir = 1;
          crab.t = -crab.t;
        }
      }
    }
    const a = crab.path[crab.seg];
    const b = crab.path[crab.seg + 1];
    crab.x = a.x + (b.x - a.x) * crab.t;
    crab.y = a.y + (b.y - a.y) * crab.t;
    const p = world.player;
    if (game.state === 'playing' && game.invuln <= 0 &&
        Math.hypot(crab.x - p.px, crab.y - p.py) < 0.45) {
      game.time += TUNING.crabPenalty;
      game.depthTime += TUNING.crabPenalty;
      game.flash = 1;
      game.invuln = 2.2;
      world.autoPath = [];
      p.cx = world.checkpoint.x;
      p.cy = world.checkpoint.y;
      p.px = p.cx;
      p.py = p.cy;
      p.tx = p.cx;
      p.ty = p.cy;
      p.moving = false;
      revealAround(world, p.cx, p.cy);
      sfx.crab();
      say('A sentry crab pinched you. Back to the bell, +' +
        TUNING.crabPenalty + 's.', 3.6);
    }
  }
}

function updateBubbles(dt) {
  for (const b of game.bubbles) {
    b.y -= b.vy * dt;
    b.x += Math.sin(game.now * 2 + b.r) * 12 * dt;
    b.life -= dt * 0.55;
  }
  game.bubbles = game.bubbles.filter((b) => b.life > 0 && b.y > -20);
  if ((game.state === 'playing' || game.state === 'title') &&
      Math.random() < dt * 2.2) {
    const geo = mazeGeometry(game.world);
    game.bubbles.push({
      x: geo.ox + Math.random() * geo.w,
      y: geo.oy + geo.h - 6,
      r: 2.5 + Math.random() * 5,
      vy: 22 + Math.random() * 30,
      life: 2.4,
    });
  }
}

function useCompass() {
  if (game.state !== 'playing') return;
  if (game.now < game.compassReadyAt) {
    say('Compass recharging: ' +
      Math.ceil(game.compassReadyAt - game.now) + 's.', 1.6);
    return;
  }
  const world = game.world;
  const p = world.player;
  let target = world.exit;
  let label = 'EXIT that way';
  if (game.keysHeld < world.keys.length) {
    let best = Infinity;
    for (const item of world.keys) {
      if (item.taken) continue;
      const d = Math.hypot(item.x - p.cx, item.y - p.cy);
      if (d < best) {
        best = d;
        target = item;
      }
    }
    label = 'Nearest key that way';
  }
  game.compass = {
    dx: target.x - p.cx,
    dy: target.y - p.cy,
    label,
    until: game.now + TUNING.compassShow,
  };
  game.compassReadyAt = game.now + TUNING.compassCooldown;
  game.time += TUNING.compassCost;
  game.depthTime += TUNING.compassCost;
  sfx.compass();
  say(label + '. Compass pulse cost +' + TUNING.compassCost + 's.', 2.4);
}

function toggleChalkAt(cell) {
  const k = key(cell.x, cell.y);
  if (game.world.chalk.has(k)) game.world.chalk.delete(k);
  else game.world.chalk.add(k);
  sfx.chalk();
}

function confirm() {
  ensureAudio();
  if (game.state === 'title') {
    game.state = 'playing';
    say('Find ' + game.world.keys.length + ' tide keys, then the EXIT.', 3.4);
  } else if (game.state === 'depthDone') {
    startDepth(game.world.depthIndex + 1);
    game.state = 'playing';
  } else if (game.state === 'win') {
    game.runCount++;
    game.seed = baseSeed + ':' + game.runCount;
    startRun();
    game.state = 'playing';
  } else if (game.state === 'paused') {
    game.state = 'playing';
  }
}

function autoWalkTo(cell) {
  const world = game.world;
  if (!world.explored.has(key(cell.x, cell.y))) {
    say('That corridor is still dark. Explore toward it first.', 2.4);
    return;
  }
  const p = world.player;
  const search = bfs(world.maze, p.cx, p.cy,
    (x, y) => !canEnter(x, y) && !(x === p.cx && y === p.cy));
  const path = pathTo(world.maze, search, cell.x, cell.y);
  if (!path || path.length < 2) {
    say('No open route there right now. A sluice may be shut.', 2.4);
    return;
  }
  world.autoPath = path.slice(1);
  say('Auto-walking ' + (path.length - 1) + ' steps. Any key takes over.', 2);
}

const input = createInput(canvas, {
  onDirection(dir) {
    ensureAudio();
    if (game.state === 'playing') {
      game.world.autoPath = [];
      tryMove(dir.dx, dir.dy);
    }
  },
  onCompass() {
    ensureAudio();
    useCompass();
  },
  onChalk() {
    if (game.state === 'playing') {
      toggleChalkAt({ x: game.world.player.cx, y: game.world.player.cy });
    }
  },
  onPause() {
    if (game.state === 'playing') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'playing';
  },
  onRestart() {
    restartDepth();
  },
  onMute() {
    game.muted = setMuted(!isMuted());
    say(game.muted ? 'Sound off.' : 'Sound on.', 1.6);
  },
  onConfirm() {
    confirm();
  },
  onClick(x, y) {
    ensureAudio();
    for (const b of buttonRects()) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (b.id === 'pause') {
          if (game.state === 'playing') game.state = 'paused';
          else if (game.state === 'paused') game.state = 'playing';
        } else if (b.id === 'compass') useCompass();
        else if (b.id === 'restart') restartDepth();
        else if (b.id === 'mute') {
          game.muted = setMuted(!isMuted());
          say(game.muted ? 'Sound off.' : 'Sound on.', 1.6);
        }
        return;
      }
    }
    if (game.state !== 'playing') {
      confirm();
      return;
    }
    const cell = pointToCell(game.world, x, y);
    if (cell) autoWalkTo(cell);
  },
  onRightClick(x, y) {
    if (game.state !== 'playing') return;
    const cell = pointToCell(game.world, x, y);
    if (cell) toggleChalkAt(cell);
  },
});

function applyShot(preset) {
  game.frozen = true;
  game.now = 12.34;
  game.time = preset.time;
  game.steps = preset.steps;
  game.score = preset.score;
  game.chartsHeld = preset.chartsTaken;
  startDepth(preset.depth);
  game.depthTime = Math.min(preset.time, DEPTHS[preset.depth].parTime);
  game.depthSteps = Math.min(preset.steps, DEPTHS[preset.depth].parSteps);
  const world = game.world;
  const frontier = exploreFraction(world, preset.explored);
  const byDist = (a, b) =>
    (Math.abs(a.x - world.start.x) + Math.abs(a.y - world.start.y)) -
    (Math.abs(b.x - world.start.x) + Math.abs(b.y - world.start.y));
  world.keys.slice().sort(byDist).slice(0, preset.keysTaken)
    .forEach((item) => { item.taken = true; });
  game.keysHeld = preset.keysTaken;
  world.charts.slice().sort(byDist).slice(0, preset.chartsTaken)
    .forEach((item) => { item.taken = true; });
  if (world.bells.length) {
    world.bells[0].rung = true;
    world.checkpoint = { x: world.bells[0].x, y: world.bells[0].y };
  }
  const p = world.player;
  const spot = preset.playerAt === 'exit' ? world.exit
    : preset.playerAt === 'frontier' ? frontier : world.start;
  p.cx = spot.x;
  p.cy = spot.y;
  p.px = spot.x;
  p.py = spot.y;
  p.tx = spot.x;
  p.ty = spot.y;
  p.face = 1;
  revealAround(world, spot.x, spot.y);
  game.state = preset.state;
  if (preset.state === 'win') {
    game.rank = rankFor();
    burstBubbles(42);
    for (const b of game.bubbles) b.life = 2;
  }
  if (preset.state === 'playing') {
    const target = game.keysHeld < world.keys.length
      ? world.keys.find((item) => !item.taken) : world.exit;
    game.compass = {
      dx: target.x - p.cx,
      dy: target.y - p.cy,
      label: game.keysHeld < world.keys.length
        ? 'Nearest key that way' : 'EXIT that way',
      until: game.now + 99,
    };
  }
  say(preset.message, 999);
}

startRun();
if (shot) applyShot(shot.preset);

let last = performance.now();
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000);
  last = t;
  if (!game.frozen) {
    game.now += dt;
    if (game.state === 'playing') {
      game.time += dt;
      game.depthTime += dt;
      game.invuln = Math.max(0, game.invuln - dt);
      updatePlayer(dt);
    }
    if (game.state === 'playing' || game.state === 'title') updateCrabs(dt);
    game.flash = Math.max(0, game.flash - dt * 2.4);
    updateBubbles(dt);
  }
  draw(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Small handle for automated playtests; harmless in normal play.
window.__tideglass = { game, startRun, startDepth, useCompass };
