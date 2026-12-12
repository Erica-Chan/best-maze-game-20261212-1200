// Maze generation and route-finding.
// A recursive-backtracker grows a perfect maze (exactly one route between
// any two cells), then we knock a few extra loops open and turn other walls
// into tide gates. Gates split into two families, A (cyan) and B (coral):
// when the tide flips, A shuts as B opens, so the short way keeps moving.

import { DIRS, DIR_BY_NAME } from './config.js';
import { shuffle } from './random.js';

export const cellKey = (x, y) => `${x},${y}`;

// Canonical key for the edge between a cell and its neighbour in `dir`.
export function edgeKey(x, y, dirName) {
  const d = DIR_BY_NAME[dirName];
  const nx = x + d.dx, ny = y + d.dy;
  return x < nx || (x === nx && y < ny) ? `${x},${y}|${nx},${ny}` : `${nx},${ny}|${x},${y}`;
}

export function generateMaze(rng, spec) {
  const { w, h } = spec;
  const cells = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      cells.push({ x, y, walls: { N: true, E: true, S: true, W: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : cells[y * w + x]);

  // Recursive backtracker (iterative, so big reefs cannot blow the stack).
  const stack = [at(0, h - 1)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map((d) => ({ d, next: at(cur.x + d.dx, cur.y + d.dy) }))
      .filter(({ next }) => next && !next.seen);
    if (!options.length) { stack.pop(); continue; }
    const { d, next } = options[Math.floor(rng() * options.length)];
    cur.walls[d.name] = false;
    next.walls[d.opp] = false;
    next.seen = true;
    stack.push(next);
  }

  // Candidate walls to knock through: interior edges that are still shut.
  const shut = [];
  for (const c of cells) {
    for (const d of DIRS) {
      const n = at(c.x + d.dx, c.y + d.dy);
      if (n && c.walls[d.name] && (d.name === 'E' || d.name === 'S')) {
        shut.push({ x: c.x, y: c.y, dir: d.name });
      }
    }
  }
  const shuffled = shuffle(rng, shut);

  // Plain loops first: permanent shortcuts that make wrong turns cheaper.
  let knocked = 0;
  for (const e of shuffled) {
    if (knocked >= spec.loops) break;
    const a = at(e.x, e.y), d = DIR_BY_NAME[e.dir], b = at(e.x + d.dx, e.y + d.dy);
    if (a.walls[e.dir]) { a.walls[e.dir] = false; b.walls[d.opp] = false; knocked++; }
  }

  // Then tide gates on walls that remain: half family A, half family B,
  // spread out so no two gates share a cell if we can help it.
  const gates = new Map(); // edgeKey -> {x,y,dir,family}
  const gateCells = new Set();
  for (const e of shuffled) {
    if (gates.size >= spec.gates) break;
    const a = at(e.x, e.y), d = DIR_BY_NAME[e.dir], b = at(e.x + d.dx, e.y + d.dy);
    if (!a.walls[e.dir]) continue;
    if (gateCells.has(cellKey(a.x, a.y)) && gateCells.has(cellKey(b.x, b.y))) continue;
    const family = gates.size % 2 === 0 ? 'A' : 'B';
    gates.set(edgeKey(e.x, e.y, e.dir), { x: e.x, y: e.y, dir: e.dir, family });
    gateCells.add(cellKey(a.x, a.y)); gateCells.add(cellKey(b.x, b.y));
  }

  return { w, h, cells, gates, at };
}

// Is the edge from (x,y) in `dirName` passable in this tide phase?
// Phase 0: A gates open, B shut. Phase 1: the reverse.
export function isOpen(maze, x, y, dirName, phase) {
  const cell = maze.at(x, y);
  if (!cell) return false;
  const d = DIR_BY_NAME[dirName];
  if (!maze.at(x + d.dx, y + d.dy)) return false;
  if (!cell.walls[dirName]) return true;
  const gate = maze.gates.get(edgeKey(x, y, dirName));
  if (!gate) return false;
  return (gate.family === 'A') === (phase === 0);
}

export function openNeighbours(maze, x, y, phase) {
  return DIRS
    .filter((d) => isOpen(maze, x, y, d.name, phase))
    .map((d) => ({ x: x + d.dx, y: y + d.dy, dir: d.name }));
}

// Breadth-first distances from a cell, honouring the current tide.
export function distances(maze, sx, sy, phase) {
  const dist = new Map([[cellKey(sx, sy), 0]]);
  const queue = [{ x: sx, y: sy }];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    const cd = dist.get(cellKey(cur.x, cur.y));
    for (const n of openNeighbours(maze, cur.x, cur.y, phase)) {
      const k = cellKey(n.x, n.y);
      if (!dist.has(k)) { dist.set(k, cd + 1); queue.push(n); }
    }
  }
  return dist;
}

// Shortest route as a list of cells (excluding the start), or null.
export function bfsPath(maze, sx, sy, tx, ty, phase) {
  if (sx === tx && sy === ty) return [];
  const prev = new Map([[cellKey(sx, sy), null]]);
  const queue = [{ x: sx, y: sy }];
  for (let i = 0; i < queue.length; i++) {
    const cur = queue[i];
    if (cur.x === tx && cur.y === ty) break;
    for (const n of openNeighbours(maze, cur.x, cur.y, phase)) {
      const k = cellKey(n.x, n.y);
      if (!prev.has(k)) { prev.set(k, cur); queue.push(n); }
    }
  }
  if (!prev.has(cellKey(tx, ty))) return null;
  const path = [];
  let cur = { x: tx, y: ty };
  while (cur && !(cur.x === sx && cur.y === sy)) {
    path.push(cur);
    cur = prev.get(cellKey(cur.x, cur.y));
  }
  return path.reverse();
}

// Pick `count` cells far from the start and far from each other — good
// hiding spots for keys, and a worthy spot for the exit beacon.
export function farCells(maze, sx, sy, count, rng, exclude = []) {
  const dist = distances(maze, sx, sy, 0);
  const banned = new Set(exclude.map((c) => cellKey(c.x, c.y)));
  const ranked = [...dist.entries()]
    .filter(([k]) => !banned.has(k))
    .map(([k, d]) => { const [x, y] = k.split(',').map(Number); return { x, y, d }; })
    .sort((a, b) => b.d - a.d);
  const picked = [];
  for (const cand of ranked) {
    if (picked.length >= count) break;
    if (picked.every((p) => Math.abs(p.x - cand.x) + Math.abs(p.y - cand.y) >= 6)) {
      picked.push(cand);
    }
  }
  // Top up from the far end if the spread rule was too strict.
  for (const cand of ranked) {
    if (picked.length >= count) break;
    if (!picked.some((p) => p.x === cand.x && p.y === cand.y)) picked.push(cand);
  }
  return shuffle(rng, picked);
}
