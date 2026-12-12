// The keeper and the crabs: smooth cell-to-cell movement with wall checks
// at every edge, so nobody ever clips through a wall or a shut tide gate.

import { CRAB_SPEED, PLAYER_SPEED } from './config.js';
import { isOpen, openNeighbours } from './maze.js';

export function makePlayer(start) {
  return {
    x: start.x + 0.5, y: start.y + 0.5, // in cell units
    cellX: start.x, cellY: start.y,
    facing: 'E', moving: false, walkPhase: 0, invuln: 0, stun: 0,
  };
}

// Try to move the player by (dx,dy) cells. Movement is axis-separated and
// an axis is refused when it would cross a wall or a shut gate, which is
// what makes sliding along a corridor feel forgiving instead of sticky.
export function movePlayer(state, dx, dy, dt) {
  const p = state.player;
  const phase = state.tide.phase;
  let moved = false;
  const tryAxis = (nx, ny) => {
    const fromX = Math.floor(p.x), fromY = Math.floor(p.y);
    const toX = Math.floor(nx), toY = Math.floor(ny);
    if (toX !== fromX) {
      const dir = toX > fromX ? 'E' : 'W';
      if (!isOpen(state.maze, fromX, fromY, dir, phase)) return false;
    }
    if (toY !== fromY) {
      const dir = toY > fromY ? 'S' : 'N';
      if (!isOpen(state.maze, fromX, fromY, dir, phase)) return false;
    }
    // Keep a small body radius inside the cell we are allowed to be in.
    p.x = Math.min(state.maze.w - 0.28, Math.max(0.28, nx));
    p.y = Math.min(state.maze.h - 0.28, Math.max(0.28, ny));
    return true;
  };
  if (dx !== 0) moved = tryAxis(p.x + dx * PLAYER_SPEED * dt, p.y) || moved;
  if (dy !== 0) moved = tryAxis(p.x, p.y + dy * PLAYER_SPEED * dt) || moved;
  p.moving = moved && (dx !== 0 || dy !== 0);
  if (p.moving) p.walkPhase += dt * 11;
  if (Math.abs(dx) > Math.abs(dy) && dx !== 0) p.facing = dx > 0 ? 'E' : 'W';
  else if (dy !== 0) p.facing = dy > 0 ? 'S' : 'N';
  return moved;
}

// Crabs wander the corridors: at each cell centre they pick a random open
// neighbour (preferring not to double back), so they patrol the whole reef
// and a corridor that was safe a minute ago may not be now.
export function makeCrabs(maze, spots) {
  return spots.map((s, i) => ({
    x: s.x + 0.5, y: s.y + 0.5, cellX: s.x, cellY: s.y,
    tx: s.x + 0.5, ty: s.y + 0.5, lastX: -1, lastY: -1,
    phase: i * 1.7, speed: CRAB_SPEED * (0.9 + i * 0.08),
  }));
}

export function updateCrabs(state, dt, rng) {
  for (const crab of state.crabs) {
    crab.phase += dt * 9;
    const dx = crab.tx - crab.x, dy = crab.ty - crab.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.03) {
      crab.cellX = Math.floor(crab.x); crab.cellY = Math.floor(crab.y);
      const options = openNeighbours(state.maze, crab.cellX, crab.cellY, state.tide.phase)
        .filter((n) => !(n.x === crab.lastX && n.y === crab.lastY));
      const pool = options.length ? options
        : openNeighbours(state.maze, crab.cellX, crab.cellY, state.tide.phase);
      if (pool.length) {
        const next = pool[Math.floor(rng() * pool.length)];
        crab.lastX = crab.cellX; crab.lastY = crab.cellY;
        crab.tx = next.x + 0.5; crab.ty = next.y + 0.5;
      }
    } else {
      const step = Math.min(dist, crab.speed * dt);
      crab.x += (dx / dist) * step;
      crab.y += (dy / dist) * step;
    }
  }
}

export function crabTouchingPlayer(state) {
  const p = state.player;
  if (p.invuln > 0) return null;
  return state.crabs.find((c) => Math.hypot(c.x - p.x, c.y - p.y) < 0.52) || null;
}

// If a gate shuts while the keeper stands on its edge, ease them back to
// the centre of the cell they came from instead of trapping them in a wall.
export function settleAfterFlip(state) {
  const p = state.player;
  p.x = Math.floor(p.x) + 0.5;
  p.y = Math.floor(p.y) + 0.5;
  state.path = [];
}
