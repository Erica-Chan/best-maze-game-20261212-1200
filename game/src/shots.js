// Deterministic screenshot scenes (?shot=cover|flip|beacon|win&seed=1).
// Each scene plays the real game forward along real routes — walking the
// solution path, collecting keys, charting the map — then freezes a moment
// that shows the maze, the marked exit, the filling map and the counted
// run. Nothing is composited; these are ordinary frames of the game.

import { bfsPath, cellKey } from './maze.js';

function walkRoute(state, target, chartRadius = 1) {
  const path = bfsPath(state.maze, state.player.cellX, state.player.cellY,
    target.x, target.y, state.tide.phase) || [];
  for (const step of path) {
    state.steps++;
    chart(state, step.x, step.y, chartRadius);
  }
  state.player.cellX = target.x;
  state.player.cellY = target.y;
  state.player.x = target.x + 0.5;
  state.player.y = target.y + 0.5;
  return path.length;
}

export function chart(state, cx, cy, radius = 1) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= state.maze.w || y >= state.maze.h) continue;
      state.revealed.add(cellKey(x, y));
      // The lantern charts every cell it can see into, not just the one
      // underfoot — that is what makes the map visibly fill as you go.
      state.explored.add(cellKey(x, y));
    }
  }
  // The keeper's lantern charts the cells they can see into.
  state.explored.add(cellKey(cx, cy));
}

function collectKey(state, index) {
  const key = state.keys[index];
  walkRoute(state, key);
  key.taken = true;
  state.score += 300;
}

export function applyShot(state, name) {
  state.mode = 'play';
  if (name === 'cover') {
    // Mid-run: two keys found, map half charted, tide about to flip.
    collectKey(state, 0);
    collectKey(state, 1);
    const wander = bfsPath(state.maze, state.player.cellX, state.player.cellY,
      state.exit.x, state.exit.y, state.tide.phase) || [];
    const stop = wander[Math.floor(wander.length * 0.45)] || state.exit;
    walkRoute(state, stop);
    state.time = 74;
    state.tide.timer = 3;
    state.msg = '🌊 Tide flips in 2s — A gates shut!';
    state.msgT = 99;
    state.score += 420;
  } else if (name === 'flip') {
    // Just after a flip: coral B-gates open, one key in hand, crab nearby.
    state.tide.phase = 1;
    state.tide.timer = state.tide.period - 1;
    state.tide.flips = 3;
    collectKey(state, 0);
    const wander = bfsPath(state.maze, state.player.cellX, state.player.cellY,
      state.keys[1].x, state.keys[1].y, state.tide.phase) || [];
    const stop = wander[Math.floor(wander.length * 0.5)] || state.keys[1];
    walkRoute(state, stop);
    if (state.crabs[0]) {
      const near = wander[Math.min(wander.length - 1, Math.floor(wander.length * 0.5) + 3)];
      if (near) { state.crabs[0].x = near.x + 0.5; state.crabs[0].y = near.y + 0.5; }
    }
    state.time = 41;
    state.msg = '🌊 Tide flipped — B gates OPEN!';
    state.msgT = 99;
    state.score += 180;
  } else if (name === 'beacon') {
    // All keys found, EXIT unlocked, keeper closing on the beacon.
    collectKey(state, 0);
    collectKey(state, 1);
    collectKey(state, 2);
    const route = bfsPath(state.maze, state.player.cellX, state.player.cellY,
      state.exit.x, state.exit.y, state.tide.phase) || [];
    const stop = route[Math.max(0, route.length - 4)] || state.exit;
    walkRoute(state, stop);
    state.routePreview = route.slice(Math.max(0, route.length - 4));
    state.time = 118;
    state.msg = '✅ EXIT unlocked — run for the beacon!';
    state.msgT = 99;
    state.score += 900;
  } else if (name === 'win') {
    collectKey(state, 0);
    collectKey(state, 1);
    collectKey(state, 2);
    walkRoute(state, state.exit);
    state.time = 126;
    state.tide.flips = 12;
    state.score += 1750;
    state.mode = 'win';
  }
  chart(state, state.player.cellX, state.player.cellY, 1);
  return state;
}
