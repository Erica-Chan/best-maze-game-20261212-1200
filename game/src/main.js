// Tideglass Maze — game glue: build a reef, walk it, flip the tide,
// collect the sun keys, dodge the crabs, reach the beacon, go deeper.

import { CRAB_TIME_PENALTY, KEYS_PER_LEVEL, START_HEARTS, VIEW, levelSpec } from './config.js';
import { bfsPath, cellKey, farCells, generateMaze } from './maze.js';
import { makeTide, tideWarning, updateTide } from './tide.js';
import { crabTouchingPlayer, makeCrabs, makePlayer, movePlayer, settleAfterFlip, updateCrabs } from './actors.js';
import { attachInput } from './input.js';
import { drawGame, exploredPct, pixelToCell } from './render.js';
import { applyShot, chart } from './shots.js';
import { SoundBank } from './audio.js';
import { mulberry32 } from './random.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w;
canvas.height = VIEW.h;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const sound = new SoundBank();
const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || 20261212;

function newLevel(level, carryScore = 0) {
  const spec = levelSpec(level);
  const rng = mulberry32(baseSeed + level * 7919);
  const maze = generateMaze(rng, spec);
  const start = { x: 0, y: spec.h - 1 };
  const spots = farCells(maze, start.x, start.y, KEYS_PER_LEVEL + 1 + spec.crabs, rng, [start]);
  const exit = spots[0];
  const keys = spots.slice(1, 1 + KEYS_PER_LEVEL).map((s) => ({ x: s.x, y: s.y, taken: false }));
  const crabSpots = spots.slice(1 + KEYS_PER_LEVEL);
  const state = {
    level, spec, maze, start, exit, keys,
    player: makePlayer(start),
    crabs: makeCrabs(maze, crabSpots),
    tide: makeTide(spec.tidePeriod),
    explored: new Set(), revealed: new Set(),
    time: 0, steps: 0, hearts: START_HEARTS, score: carryScore,
    mode: 'title', path: [], routePreview: [], particles: [], msg: '', msgT: 0,
    animT: 0, rng: mulberry32(baseSeed ^ (level * 104729)),
    lastCell: cellKey(start.x, start.y),
  };
  chart(state, start.x, start.y, 1);
  return state;
}

let state = newLevel(1);
const shot = params.get('shot');
if (shot) {
  if (shot === 'flip' || shot === 'beacon' || shot === 'win') state = newLevel(shot === 'flip' ? 2 : 1);
  applyShot(state, shot);
}

function announce(msg) {
  state.msg = msg;
  state.msgT = 3.2;
  if (statusEl) statusEl.textContent = msg;
}

function burst(x, y, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    state.particles.push({
      x, y, vx: Math.cos(a) * (1 + (i % 3) * 0.5), vy: Math.sin(a) * (1 + (i % 3) * 0.5) - 0.6,
      r: 3 + (i % 3), color, life: 0.7, maxLife: 0.7,
    });
  }
}

function startRun() {
  if (state.mode === 'title' || state.mode === 'pause') state.mode = 'play';
  else if (state.mode === 'win') { state = newLevel(state.level + 1, state.score); state.mode = 'play'; }
  else if (state.mode === 'over') { state = newLevel(state.level, 0); state.mode = 'play'; }
  sound.ensure();
}

const input = attachInput(canvas, {
  onManualMove() { state.path = []; if (state.mode === 'title') startRun(); },
  onConfirm() { startRun(); },
  onPause() {
    if (state.mode === 'play') state.mode = 'pause';
    else if (state.mode === 'pause') state.mode = 'play';
  },
  onRestart() { const lvl = state.level; state = newLevel(lvl, 0); state.mode = 'play'; },
  onMute() { sound.muted = !sound.muted; announce(sound.muted ? '🔇 Sound off' : '🔊 Sound on'); },
  onNext() { if (state.mode === 'win') startRun(); },
  onClick(px, py) {
    sound.ensure();
    if (state.mode !== 'play') { startRun(); return; }
    const cell = pixelToCell(state, px, py);
    if (!cell) return;
    const route = bfsPath(state.maze, state.player.cellX, state.player.cellY,
      cell.x, cell.y, state.tide.phase);
    if (route && route.length) {
      state.path = route;
      announce(`🧭 Routing ${route.length} steps — tide may reroute you!`);
    } else if (!route) {
      announce('🌊 No route through the shut gates — wait for the tide!');
      sound.bump();
    }
  },
});

function followPath(dt) {
  if (!state.path.length) return [0, 0];
  const next = state.path[0];
  const dx = next.x + 0.5 - state.player.x;
  const dy = next.y + 0.5 - state.player.y;
  if (Math.hypot(dx, dy) < 0.08) { state.path.shift(); return followPath(dt); }
  // If the tide shut the gate ahead, stop and say so instead of grinding.
  const len = Math.hypot(dx, dy);
  return [dx / len, dy / len];
}

function onEnterCell() {
  const p = state.player;
  p.cellX = Math.floor(p.x); p.cellY = Math.floor(p.y);
  const k = cellKey(p.cellX, p.cellY);
  if (k === state.lastCell) return;
  state.lastCell = k;
  state.steps++;
  chart(state, p.cellX, p.cellY, 1);
  sound.step();
  for (const key of state.keys) {
    if (!key.taken && key.x === p.cellX && key.y === p.cellY) {
      key.taken = true;
      state.score += 300;
      burst(p.x, p.y, '#ffc93c', 22);
      const left = state.keys.filter((kk) => !kk.taken).length;
      if (left === 0) { announce('🔓 All sun keys! EXIT beacon unlocked!'); sound.unlock(); }
      else { announce(`🔑 Sun key! ${left} to go`); sound.key(); }
    }
  }
  if (p.cellX === state.exit.x && p.cellY === state.exit.y) {
    if (state.keys.every((kk) => kk.taken)) winLevel();
    else {
      announce(`🔒 Locked — ${state.keys.filter((kk) => !kk.taken).length} sun keys still hide in the reef`);
      sound.bump();
    }
  }
}

function winLevel() {
  const timeBonus = Math.max(0, 600 - Math.floor(state.time) * 2);
  const chartBonus = exploredPct(state) * 5;
  state.score += 500 + timeBonus + chartBonus;
  state.mode = 'win';
  burst(state.player.x, state.player.y, '#3ddc84', 36);
  sound.win();
  announce(`🏆 Beacon reached in ${Math.floor(state.time)}s, ${state.steps} steps!`);
}

function crabPinch(crab) {
  state.hearts--;
  state.time += CRAB_TIME_PENALTY;
  state.player.invuln = 2;
  state.player.stun = 0.35;
  state.path = [];
  burst(state.player.x, state.player.y, '#ff4757', 18);
  // The crab scuttles off to a far corner so one pinch is not a chain.
  crab.x = state.maze.w - 0.5; crab.y = 0.5;
  crab.tx = crab.x; crab.ty = crab.y;
  if (state.hearts <= 0) {
    state.mode = 'over';
    sound.lose();
    announce('🦀 Pinched out! The crabs keep this reef.');
  } else {
    announce(`🦀 Pinch! −1 heart, +${CRAB_TIME_PENALTY}s`);
    sound.pinch();
  }
}

function update(dt) {
  state.animT += dt;
  if (state.msgT > 0) state.msgT -= dt;
  for (const pt of state.particles) {
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 2.2 * dt; pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  if (state.mode !== 'play') return;

  state.time += dt;
  if (state.player.invuln > 0) state.player.invuln -= dt;

  if (tideWarning(state.tide) && !state.tide.warned) {
    state.tide.warned = true;
    sound.tideWarn();
  }
  if (updateTide(state.tide, dt)) {
    settleAfterFlip(state);
    const open = state.tide.phase === 0 ? 'A' : 'B';
    announce(`🌊 Tide flipped — ${open} gates OPEN, ${open === 'A' ? 'B' : 'A'} gates shut!`);
    sound.tideFlip();
  }

  let [dx, dy] = input.direction();
  if (dx === 0 && dy === 0) [dx, dy] = followPath(dt);
  if (state.player.stun > 0) { state.player.stun -= dt; dx = 0; dy = 0; }
  if (dx !== 0 || dy !== 0) {
    const beforeX = state.player.x, beforeY = state.player.y;
    movePlayer(state, dx, dy, dt);
    if (state.player.x === beforeX && state.player.y === beforeY && state.path.length) {
      state.path = [];
      announce('🌊 Gate shut on your route — rerouting is on you!');
    }
    onEnterCell();
  } else {
    state.player.moving = false;
  }

  updateCrabs(state, dt, state.rng);
  const crab = crabTouchingPlayer(state);
  if (crab) crabPinch(crab);
}

// Fit the 1280x720 stage into the window, letterboxed.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h);
  canvas.style.width = `${VIEW.w * scale}px`;
  canvas.style.height = `${VIEW.h * scale}px`;
  canvas.style.left = `${(window.innerWidth - VIEW.w * scale) / 2}px`;
  canvas.style.top = `${(window.innerHeight - VIEW.h * scale) / 2}px`;
  canvas.style.position = 'fixed';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for playtests: read-only peek at the run.
window.__tideglass = () => ({
  mode: state.mode, level: state.level, steps: state.steps,
  time: Math.round(state.time), hearts: state.hearts,
  keys: state.keys.filter((k) => k.taken).length,
  explored: exploredPct(state), phase: state.tide.phase,
  player: [state.player.cellX, state.player.cellY],
});
