// World building for one depth: maze, exit, keys, charts, bells, pools,
// sluice gates and sentry crabs, placed by graph distance so every depth
// asks for a real route instead of a straight stroll.
import { TUNING } from './config.js';
import { makeRng, shuffle } from './random.js';
import {
  bfs, degree, farthestCell, generateMaze, key, openNeighbors, pathTo,
  shuffledCells,
} from './maze.js';

function spreadPick(candidates, count, minGap) {
  const chosen = [];
  for (const c of candidates) {
    if (chosen.length >= count) break;
    let ok = true;
    for (const o of chosen) {
      if (Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < minGap) ok = false;
    }
    if (ok) chosen.push(c);
  }
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (!chosen.includes(c)) chosen.push(c);
  }
  return chosen;
}

export function gateState(gate, time) {
  const cycle = (time + gate.phase) % TUNING.gatePeriod;
  const open = cycle < TUNING.gateOpenFor;
  const untilFlip = open ? TUNING.gateOpenFor - cycle : TUNING.gatePeriod - cycle;
  return { open, untilFlip, cycle };
}

export function buildDepth(cfg, depthIndex, seed) {
  const rng = makeRng(seed + ':depth:' + depthIndex);
  const maze = generateMaze(cfg.cols, cfg.rows, rng, cfg.braid);
  const start = { x: 0, y: cfg.rows - 1 };
  const fromStart = bfs(maze, start.x, start.y, null);
  const exitInfo = farthestCell(maze, fromStart.dist);
  const exit = { x: exitInfo.x, y: exitInfo.y };
  const used = new Set([key(start.x, start.y), key(exit.x, exit.y)]);
  const distAt = (c) => fromStart.dist[c.y * cfg.cols + c.x];
  const free = (c) => !used.has(key(c.x, c.y));
  const claim = (cells) => cells.forEach((c) => used.add(key(c.x, c.y)));

  // Keys sit far out and far apart, so unlocking the exit means touring.
  const keyCands = shuffledCells(maze, rng)
    .filter((c) => free(c) && distAt(c) >= exitInfo.dist * 0.42)
    .sort((a, b) => distAt(b) - distAt(a));
  const keys = spreadPick(keyCands.slice(0, 40), cfg.keys, 7)
    .map((c) => ({ x: c.x, y: c.y, taken: false }));
  claim(keys);

  // Star charts hide in risky dead ends: optional score for brave detours.
  const chartCands = shuffledCells(maze, rng)
    .filter((c) => free(c) && degree(maze.walls, cfg.cols, c.x, c.y) === 1 &&
      distAt(c) > 8);
  const charts = spreadPick(chartCands, cfg.charts, 6)
    .map((c) => ({ x: c.x, y: c.y, taken: false }));
  claim(charts);

  // Checkpoint bells at middling distances: ring one, respawn there.
  const bellCands = shuffledCells(maze, rng)
    .filter((c) => free(c) && distAt(c) > exitInfo.dist * 0.25 &&
      distAt(c) < exitInfo.dist * 0.85);
  const bells = spreadPick(bellCands, cfg.bells, 8)
    .map((c) => ({ x: c.x, y: c.y, rung: false }));
  claim(bells);

  // Sluice gates occupy straight corridor cells and cycle open and shut.
  const gateCands = shuffledCells(maze, rng)
    .filter((c) => free(c) && degree(maze.walls, cfg.cols, c.x, c.y) === 2 &&
      distAt(c) > 6);
  const gates = spreadPick(gateCands, cfg.gates, 5)
    .map((c, i) => ({ x: c.x, y: c.y, phase: (i * 1.7 + rng() * 2) % TUNING.gatePeriod }));
  claim(gates);

  // Tide pools slow the keeper: shortcuts through water cost seconds.
  const poolCands = shuffledCells(maze, rng)
    .filter((c) => free(c) && degree(maze.walls, cfg.cols, c.x, c.y) >= 2 &&
      distAt(c) > 4);
  const pools = new Set(spreadPick(poolCands, cfg.pools, 3).map((c) => key(c.x, c.y)));
  claim([...pools].map((k) => {
    const parts = k.split(',');
    return { x: Number(parts[0]), y: Number(parts[1]) };
  }));

  // Sentry crabs patrol a fixed corridor route back and forth.
  const crabs = [];
  const anchors = shuffle(rng, shuffledCells(maze, rng)
    .filter((c) => distAt(c) > exitInfo.dist * 0.35));
  for (const anchor of anchors) {
    if (crabs.length >= cfg.crabs) break;
    if (crabs.some((c) => Math.abs(c.home.x - anchor.x) +
        Math.abs(c.home.y - anchor.y) < 8)) continue;
    const search = bfs(maze, anchor.x, anchor.y, null);
    const ends = shuffledCells(maze, rng).filter((c) => {
      const d = search.dist[c.y * cfg.cols + c.x];
      return d >= 6 && d <= 13;
    });
    if (!ends.length) continue;
    const path = pathTo(maze, search, ends[0].x, ends[0].y);
    if (!path || path.length < 5) continue;
    crabs.push({
      home: anchor, path, seg: 0, t: rng(), dir: 1,
      x: path[0].x, y: path[0].y, wobble: rng() * 6.28,
    });
  }

  const world = {
    cfg, depthIndex, maze, start, exit, keys, charts, bells, gates, pools,
    crabs,
    explored: new Set(),
    chalk: new Set(),
    checkpoint: { x: start.x, y: start.y },
    player: {
      cx: start.x, cy: start.y, px: start.x, py: start.y,
      tx: start.x, ty: start.y, moving: false, face: 1, stepPhase: 0,
    },
    autoPath: [],
  };
  revealAround(world, start.x, start.y);
  return world;
}

// The tideglass orb lights the keeper's cell and two steps beyond it;
// lit cells stay on the map for the rest of the depth.
export function revealAround(world, x, y) {
  let frontier = [{ x, y }];
  const seen = new Set([key(x, y)]);
  world.explored.add(key(x, y));
  for (let step = 0; step < 2; step++) {
    const next = [];
    for (const c of frontier) {
      for (const n of openNeighbors(world.maze, c.x, c.y)) {
        const k = key(n.x, n.y);
        if (seen.has(k)) continue;
        seen.add(k);
        world.explored.add(k);
        next.push(n);
      }
    }
    frontier = next;
  }
}

// Screenshot presets and testing: mark the nearest fraction of the maze as
// explored, in breadth-first order from the start, like a real run would.
export function exploreFraction(world, fraction) {
  const search = bfs(world.maze, world.start.x, world.start.y, null);
  const cells = [];
  for (let y = 0; y < world.maze.rows; y++) {
    for (let x = 0; x < world.maze.cols; x++) {
      cells.push({ x, y, d: search.dist[y * world.maze.cols + x] });
    }
  }
  cells.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
  const count = Math.floor(cells.length * fraction);
  for (let i = 0; i < count; i++) world.explored.add(key(cells[i].x, cells[i].y));
  return cells[Math.max(0, count - 1)];
}

export function gateAt(world, x, y) {
  return world.gates.find((g) => g.x === x && g.y === y) || null;
}

export function isPool(world, x, y) {
  return world.pools.has(key(x, y));
}
