// Maze generation and graph queries. Cells carry a wall bitmask:
// north 1, east 2, south 4, west 8. A set bit means the wall stands.
import { randInt, shuffle } from './random.js';

export const DIRS = [
  { dx: 0, dy: -1, bit: 1, opp: 4, name: 'north' },
  { dx: 1, dy: 0, bit: 2, opp: 8, name: 'east' },
  { dx: 0, dy: 1, bit: 4, opp: 1, name: 'south' },
  { dx: -1, dy: 0, bit: 8, opp: 2, name: 'west' },
];

export function key(x, y) {
  return x + ',' + y;
}

export function generateMaze(cols, rows, rng, braid) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  seen[(rows - 1) * cols] = 1;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!seen[ny * cols + nx]) options.push(d);
    }
    if (!options.length) {
      stack.pop();
      continue;
    }
    const d = options[randInt(rng, options.length)];
    const nx = cur.x + d.dx;
    const ny = cur.y + d.dy;
    walls[cur.y * cols + cur.x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opp;
    seen[ny * cols + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
  // Braiding: knock extra holes at some dead ends so the maze has loops.
  // Wrong turns still cost time and steps, but rarely end in a pure trap.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (degree(walls, cols, x, y) !== 1) continue;
      if (rng() > braid) continue;
      const closed = DIRS.filter((d) => {
        const nx = x + d.dx;
        const ny = y + d.dy;
        return nx >= 0 && ny >= 0 && nx < cols && ny < rows &&
          (walls[y * cols + x] & d.bit) !== 0;
      });
      if (!closed.length) continue;
      const d = closed[randInt(rng, closed.length)];
      walls[y * cols + x] &= ~d.bit;
      walls[(y + d.dy) * cols + (x + d.dx)] &= ~d.opp;
    }
  }
  return { cols, rows, walls };
}

export function degree(walls, cols, x, y) {
  const w = walls[y * cols + x];
  let n = 0;
  for (const d of DIRS) if ((w & d.bit) === 0) n++;
  return n;
}

export function openNeighbors(maze, x, y) {
  const w = maze.walls[y * maze.cols + x];
  const out = [];
  for (const d of DIRS) {
    if ((w & d.bit) !== 0) continue;
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

// Breadth-first distances from a start cell. blocked(x, y) may veto cells,
// which is how closed sluice gates reroute auto-walk and crab patrols.
export function bfs(maze, sx, sy, blocked) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const prev = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [sy * maze.cols + sx];
  dist[sy * maze.cols + sx] = 0;
  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const x = idx % maze.cols;
    const y = (idx / maze.cols) | 0;
    for (const n of openNeighbors(maze, x, y)) {
      const ni = n.y * maze.cols + n.x;
      if (dist[ni] !== -1) continue;
      if (blocked && blocked(n.x, n.y)) continue;
      dist[ni] = dist[idx] + 1;
      prev[ni] = idx;
      queue.push(ni);
    }
  }
  return { dist, prev };
}

export function pathTo(maze, search, tx, ty) {
  const target = ty * maze.cols + tx;
  if (search.dist[target] < 0) return null;
  const cells = [];
  let idx = target;
  while (idx !== -1) {
    cells.push({ x: idx % maze.cols, y: (idx / maze.cols) | 0 });
    idx = search.prev[idx];
  }
  cells.reverse();
  return cells;
}

export function farthestCell(maze, dist) {
  let best = 0;
  for (let i = 1; i < dist.length; i++) {
    if (dist[i] > dist[best]) best = i;
  }
  return { x: best % maze.cols, y: (best / maze.cols) | 0, dist: dist[best] };
}

export function shuffledCells(maze, rng) {
  const cells = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) cells.push({ x, y });
  }
  return shuffle(rng, cells);
}
