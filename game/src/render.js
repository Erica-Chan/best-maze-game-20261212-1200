// Rendering: everything is drawn with canvas shapes (no images), in a
// deep-reef palette where explored sand, cyan/coral tide gates, gold keys
// and the green exit beacon each own one colour — so the maze, the way
// out, the filling map and the timed, counted run all read in one glance.

import { COLORS as C, MAZE_BOX, PANEL, VIEW, formatTime } from './config.js';
import { cellKey } from './maze.js';
import { openFamily, shutFamily, tideFraction, tideWarning } from './tide.js';

export function cellSize(state) {
  return Math.min(MAZE_BOX.w / state.maze.w, MAZE_BOX.h / state.maze.h);
}
export function mazeOrigin(state) {
  const cs = cellSize(state);
  return {
    x: MAZE_BOX.x + (MAZE_BOX.w - cs * state.maze.w) / 2,
    y: MAZE_BOX.y + (MAZE_BOX.h - cs * state.maze.h) / 2,
    cs,
  };
}
export function pixelToCell(state, px, py) {
  const o = mazeOrigin(state);
  const x = Math.floor((px - o.x) / o.cs), y = Math.floor((py - o.y) / o.cs);
  return x >= 0 && y >= 0 && x < state.maze.w && y < state.maze.h ? { x, y } : null;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawGame(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#0a3a49');
  grad.addColorStop(1, C.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawBubbles(ctx, state);
  drawHud(ctx, state);
  drawMaze(ctx, state);
  drawPanel(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'win') drawEndCard(ctx, state, true);
  if (state.mode === 'over') drawEndCard(ctx, state, false);
  if (state.mode === 'pause') drawPause(ctx);
}

function drawBubbles(ctx, state) {
  ctx.fillStyle = 'rgba(160,225,235,0.13)';
  for (let i = 0; i < 42; i++) {
    const bx = (i * 173) % VIEW.w;
    const by = VIEW.h - ((i * 97 + state.animT * (9 + (i % 5) * 3)) % (VIEW.h + 30));
    ctx.beginPath();
    ctx.arc(bx, by, 2 + (i % 4), 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- HUD: title, then the counted run in big chips -----------------------
function chip(ctx, x, label, value, color, w = 138) {
  rr(ctx, x, 58, w, 46, 12);
  ctx.fillStyle = 'rgba(4,32,42,0.82)';
  ctx.fill();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, label, x + 14, 72, 13, C.muted, 'left', 700);
  text(ctx, value, x + 14, 93, 25, color);
}

function drawHud(ctx, state) {
  text(ctx, '🌊 TIDEGLASS MAZE', 24, 30, 34, C.cream);
  text(ctx, 'the tide flips the gates — reroute or dash', 452, 32, 17, C.muted, 'left', 600);
  const keysGot = state.keys.filter((k) => k.taken).length;
  chip(ctx, 24, '⏱ TIME', formatTime(state.time), C.cream, 128);
  chip(ctx, 162, '👣 STEPS', String(state.steps), C.cream, 128);
  chip(ctx, 300, '🔑 SUN KEYS', `${'●'.repeat(keysGot)}${'○'.repeat(state.keys.length - keysGot)} ${keysGot}/${state.keys.length}`, C.gold, 168);
  chip(ctx, 478, '❤ HEARTS', '♥'.repeat(Math.max(0, state.hearts)) || '—', C.coral, 128);
  chip(ctx, 616, '🗺 EXPLORED', `${exploredPct(state)}%`, C.cyan, 148);
  chip(ctx, 774, '★ SCORE', String(state.score), C.gold, 128);
  chip(ctx, 912, 'LEVEL', String(state.level), C.cream, 96);
  // Tide gauge: which family is open, and how long until it flips.
  const warn = tideWarning(state.tide) && state.mode === 'play';
  rr(ctx, 1018, 14, 238, 90, 14);
  ctx.fillStyle = warn ? 'rgba(120,40,30,0.9)' : 'rgba(4,32,42,0.88)';
  ctx.fill();
  ctx.strokeStyle = warn ? C.coral : C.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, warn ? '⚠ TIDE FLIPS!' : '🌊 TIDE', 1034, 32, 17, warn ? '#ffd9d2' : C.muted);
  text(ctx, `${Math.ceil(state.tide.timer)}s`, 1240, 32, 24, C.cream, 'right');
  const open = openFamily(state.tide), shut = shutFamily(state.tide);
  gatePill(ctx, 1034, 62, open, true);
  gatePill(ctx, 1146, 62, shut, false);
  rr(ctx, 1034, 88, 206, 8, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();
  rr(ctx, 1034, 88, 206 * tideFraction(state.tide), 8, 4);
  ctx.fillStyle = open === 'A' ? C.cyan : C.coral; ctx.fill();
}

function gatePill(ctx, x, y, family, isOpen) {
  const color = family === 'A' ? C.cyan : C.coral;
  rr(ctx, x, y - 13, 100, 26, 13);
  ctx.fillStyle = isOpen ? color : 'rgba(255,255,255,0.10)';
  ctx.fill();
  text(ctx, `${family} ${isOpen ? 'OPEN' : 'SHUT'}`, x + 50, y + 1, 16, isOpen ? C.ink : C.muted, 'center');
}

export function exploredPct(state) {
  return Math.round((state.explored.size / (state.maze.w * state.maze.h)) * 100);
}

// ---- The maze itself ------------------------------------------------------
function drawMaze(ctx, state) {
  const { x: ox, y: oy, cs } = mazeOrigin(state);
  const { maze } = state;
  rr(ctx, ox - 10, oy - 10, cs * maze.w + 20, cs * maze.h + 20, 18);
  ctx.fillStyle = '#04202b'; ctx.fill();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 3; ctx.stroke();

  // Floors: warm sand where you have walked, dark reef where you have not.
  for (const cell of maze.cells) {
    const seen = state.explored.has(cellKey(cell.x, cell.y));
    const near = state.revealed.has(cellKey(cell.x, cell.y));
    ctx.fillStyle = seen
      ? ((cell.x + cell.y) % 2 ? C.floorSeen : C.floorSeen2)
      : ((cell.x + cell.y) % 2 ? (near ? '#1a5468' : C.floorDark) : (near ? '#174c5e' : C.floorDark2));
    ctx.fillRect(ox + cell.x * cs, oy + cell.y * cs, cs + 0.5, cs + 0.5);
  }

  // Planned route (mouse click) as dotted pearls.
  ctx.fillStyle = 'rgba(7,48,60,0.55)';
  for (const step of [...state.path, ...(state.routePreview || [])]) {
    ctx.beginPath();
    ctx.arc(ox + (step.x + 0.5) * cs, oy + (step.y + 0.5) * cs, cs * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }

  drawExit(ctx, state, ox, oy, cs);
  for (const key of state.keys) if (!key.taken) drawKey(ctx, key, ox, oy, cs, state.animT);
  drawStart(ctx, state, ox, oy, cs);

  // Walls: thick pale reef ridges with round caps, drawn once per edge.
  ctx.strokeStyle = C.wall;
  ctx.lineWidth = Math.max(4, cs * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const cell of maze.cells) {
    const x0 = ox + cell.x * cs, y0 = oy + cell.y * cs;
    if (cell.walls.N) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cs, y0); }
    if (cell.walls.W) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cs); }
    if (cell.y === maze.h - 1 && cell.walls.S) { ctx.moveTo(x0, y0 + cs); ctx.lineTo(x0 + cs, y0 + cs); }
    if (cell.x === maze.w - 1 && cell.walls.E) { ctx.moveTo(x0 + cs, y0); ctx.lineTo(x0 + cs, y0 + cs); }
  }
  ctx.stroke();

  for (const gate of maze.gates.values()) drawGate(ctx, state, gate, ox, oy, cs);
  for (const crab of state.crabs) drawCrab(ctx, crab, ox, oy, cs);
  drawPlayer(ctx, state, ox, oy, cs);
  drawParticles(ctx, state, ox, oy, cs);

  if (state.msg && state.msgT > 0) {
    const label = state.msg;
    ctx.font = '800 26px "Trebuchet MS", system-ui, sans-serif';
    const w = ctx.measureText(label).width + 44;
    rr(ctx, MAZE_BOX.x + (MAZE_BOX.w - w) / 2, MAZE_BOX.y + 14, w, 48, 24);
    ctx.fillStyle = 'rgba(4,32,42,0.92)'; ctx.fill();
    ctx.strokeStyle = C.gold; ctx.lineWidth = 2; ctx.stroke();
    text(ctx, label, MAZE_BOX.x + MAZE_BOX.w / 2, MAZE_BOX.y + 39, 26, C.cream, 'center');
  }
}

function drawGate(ctx, state, gate, ox, oy, cs) {
  const isOpen = (gate.family === 'A') === (state.tide.phase === 0);
  const color = gate.family === 'A' ? C.cyan : C.coral;
  const cx = ox + (gate.x + (gate.dir === 'E' ? 1 : 0.5)) * cs;
  const cy = oy + (gate.y + (gate.dir === 'S' ? 1 : 0.5)) * cs;
  const horiz = gate.dir === 'S'; // gate lies along a horizontal edge
  ctx.save();
  ctx.translate(cx, cy);
  if (!horiz) ctx.rotate(Math.PI / 2);
  if (isOpen) {
    // Open: a glowing doorway between two posts, arrows showing the way
    // through (the passage runs vertically in this rotated frame).
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.30 + 0.12 * Math.sin(state.animT * 5);
    ctx.fillRect(-cs * 0.34, -cs * 0.42, cs * 0.68, cs * 0.84);
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.arc(s * cs * 0.42, 0, cs * 0.13, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, s * cs * 0.4);
      ctx.lineTo(-cs * 0.16, s * cs * 0.16);
      ctx.lineTo(cs * 0.16, s * cs * 0.16);
      ctx.closePath(); ctx.fill();
    }
    text(ctx, gate.family, 0, 1, Math.max(14, cs * 0.36), C.ink, 'center');
  } else {
    // Shut: solid bars in the family colour with a lock disc.
    ctx.fillStyle = color;
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * cs * 0.18 - 3, -cs * 0.34, 6, cs * 0.68);
    ctx.fillRect(-cs / 2, -4, cs, 8);
    ctx.beginPath(); ctx.arc(0, 0, cs * 0.17, 0, Math.PI * 2);
    ctx.fillStyle = C.ink; ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, gate.family, 0, 1, Math.max(15, cs * 0.4), '#ffffff', 'center');
  }
  ctx.restore();
}

function drawKey(ctx, key, ox, oy, cs, t) {
  const cx = ox + (key.x + 0.5) * cs, cy = oy + (key.y + 0.5) * cs + Math.sin(t * 3 + key.x) * 2;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cs * 0.75);
  glow.addColorStop(0, 'rgba(255,201,60,0.55)');
  glow.addColorStop(1, 'rgba(255,201,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - cs * 0.75, cy - cs * 0.75, cs * 1.5, cs * 1.5);
  ctx.strokeStyle = C.goldDeep; ctx.lineWidth = Math.max(3, cs * 0.11); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx - cs * 0.14, cy - cs * 0.1, cs * 0.17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - cs * 0.02, cy + cs * 0.02);
  ctx.lineTo(cx + cs * 0.3, cy + cs * 0.3);
  ctx.moveTo(cx + cs * 0.18, cy + cs * 0.18); ctx.lineTo(cx + cs * 0.3, cy + cs * 0.1);
  ctx.moveTo(cx + cs * 0.26, cy + cs * 0.26); ctx.lineTo(cx + cs * 0.38, cy + cs * 0.18);
  ctx.stroke();
  ctx.strokeStyle = C.gold; ctx.lineWidth = Math.max(2, cs * 0.06);
  ctx.beginPath(); ctx.arc(cx - cs * 0.14, cy - cs * 0.1, cs * 0.17, 0, Math.PI * 2); ctx.stroke();
}

function drawExit(ctx, state, ox, oy, cs) {
  const e = state.exit;
  const cx = ox + (e.x + 0.5) * cs, cy = oy + (e.y + 0.5) * cs;
  const unlocked = state.keys.every((k) => k.taken);
  // Beacon glow + rotating beam when unlocked; grey and chained when not.
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cs * 1.6);
  glow.addColorStop(0, unlocked ? 'rgba(61,220,132,0.6)' : 'rgba(255,201,60,0.35)');
  glow.addColorStop(1, 'rgba(61,220,132,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - cs * 1.6, cy - cs * 1.6, cs * 3.2, cs * 3.2);
  if (unlocked) {
    ctx.save();
    ctx.translate(cx, cy - cs * 0.18);
    ctx.rotate(state.animT * 1.4);
    ctx.fillStyle = 'rgba(61,220,132,0.30)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cs * 2.6, -cs * 0.35); ctx.lineTo(cs * 2.6, cs * 0.35); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Little lighthouse tower.
  ctx.fillStyle = unlocked ? C.green : '#8fa8ad';
  ctx.beginPath();
  ctx.moveTo(cx - cs * 0.24, cy + cs * 0.42);
  ctx.lineTo(cx - cs * 0.14, cy - cs * 0.12);
  ctx.lineTo(cx + cs * 0.14, cy - cs * 0.12);
  ctx.lineTo(cx + cs * 0.24, cy + cs * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(cx - cs * 0.19, cy + cs * 0.08, cs * 0.38, cs * 0.13);
  ctx.beginPath(); ctx.arc(cx, cy - cs * 0.24, cs * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = unlocked ? '#eafff2' : C.gold; ctx.fill();
  ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke();
  // EXIT label on a pill above the tower — findable from across the room.
  const label = unlocked ? 'EXIT ➜' : '🔒 EXIT';
  const pillY = Math.max(oy + 4, cy - cs * 0.5 - 30);
  rr(ctx, cx - 42, pillY, 84, 28, 14);
  ctx.fillStyle = unlocked ? C.green : C.gold; ctx.fill();
  text(ctx, label, cx, pillY + 15, 17, C.ink, 'center');
}

function drawStart(ctx, state, ox, oy, cs) {
  const cx = ox + (state.start.x + 0.5) * cs, cy = oy + (state.start.y + 0.5) * cs;
  ctx.strokeStyle = 'rgba(7,48,60,0.5)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, cs * 0.3, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'START', cx, cy + cs * 0.02, Math.max(10, cs * 0.26), 'rgba(7,48,60,0.65)', 'center');
}

function drawPlayer(ctx, state, ox, oy, cs) {
  const p = state.player;
  const cx = ox + p.x * cs, cy = oy + p.y * cs;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * cs * 0.06 : 0;
  if (p.invuln > 0 && Math.floor(state.animT * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cs * 1.15);
  glow.addColorStop(0, 'rgba(255,230,160,0.5)');
  glow.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - cs * 1.15, cy - cs * 1.15, cs * 2.3, cs * 2.3);
  // Lantern keeper: teal coat, cream face, gold lantern held ahead.
  ctx.fillStyle = '#0e7c86';
  ctx.beginPath(); ctx.arc(cx, cy - bob, cs * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = C.ink; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#ffe3c2';
  ctx.beginPath(); ctx.arc(cx, cy - bob - cs * 0.05, cs * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.coral; // cap
  ctx.beginPath(); ctx.arc(cx, cy - bob - cs * 0.13, cs * 0.19, Math.PI, 0); ctx.fill();
  const look = { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] }[p.facing];
  ctx.fillStyle = C.ink;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + look[0] * cs * 0.06 + s * cs * 0.07 * (look[1] ? 1 : 0.4),
      cy - bob - cs * 0.04 + look[1] * cs * 0.05 + s * cs * 0.07 * (look[0] ? 1 : 0), cs * 0.032, 0, Math.PI * 2);
    ctx.fill();
  }
  const lx = cx + look[0] * cs * 0.36, ly = cy - bob + look[1] * cs * 0.36 + cs * 0.08;
  ctx.fillStyle = C.gold;
  rr(ctx, lx - cs * 0.11, ly - cs * 0.14, cs * 0.22, cs * 0.28, 4); ctx.fill();
  ctx.strokeStyle = C.goldDeep; ctx.lineWidth = 2; ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawCrab(ctx, crab, ox, oy, cs) {
  const cx = ox + crab.x * cs, cy = oy + crab.y * cs;
  const wig = Math.sin(crab.phase) * cs * 0.05;
  ctx.strokeStyle = '#c92a3a'; ctx.lineWidth = Math.max(2, cs * 0.07); ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + s * cs * 0.18, cy + (i - 1) * cs * 0.12);
      ctx.lineTo(cx + s * cs * 0.4, cy + (i - 1) * cs * 0.2 + (i % 2 ? wig : -wig));
      ctx.stroke();
    }
    // Claw
    ctx.fillStyle = C.red;
    ctx.beginPath(); ctx.arc(cx + s * cs * 0.34, cy - cs * 0.26 + (s > 0 ? wig : -wig), cs * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c92a3a'; ctx.stroke();
  }
  ctx.fillStyle = C.red;
  ctx.beginPath(); ctx.ellipse(cx, cy, cs * 0.3, cs * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c92a3a'; ctx.lineWidth = 2; ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(cx + s * cs * 0.11, cy - cs * 0.2, cs * 0.075, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.ink;
    ctx.beginPath(); ctx.arc(cx + s * cs * 0.11, cy - cs * 0.2, cs * 0.035, 0, Math.PI * 2); ctx.fill();
  }
}

function drawParticles(ctx, state, ox, oy, cs) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(ox + pt.x * cs, oy + pt.y * cs, pt.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- Right panel: the map that fills as you go ---------------------------
function drawPanel(ctx, state) {
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 18);
  ctx.fillStyle = 'rgba(6,38,50,0.92)'; ctx.fill();
  ctx.strokeStyle = C.panelEdge; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, '🗺 REEF MAP', PANEL.x + 20, PANEL.y + 28, 24, C.cream);
  text(ctx, `${exploredPct(state)}% charted`, PANEL.x + PANEL.w - 20, PANEL.y + 28, 19, C.cyan, 'right');
  text(ctx, 'fills in as you explore', PANEL.x + 20, PANEL.y + 54, 15, C.muted, 'left', 600);

  const { maze } = state;
  const mapW = PANEL.w - 40, mapH = 252;
  const mcs = Math.min(mapW / maze.w, mapH / maze.h);
  const mx = PANEL.x + (PANEL.w - mcs * maze.w) / 2;
  const my = PANEL.y + 72;
  rr(ctx, mx - 6, my - 6, mcs * maze.w + 12, mcs * maze.h + 12, 10);
  ctx.fillStyle = '#04202b'; ctx.fill();
  for (const cell of maze.cells) {
    const seen = state.explored.has(cellKey(cell.x, cell.y));
    const near = state.revealed.has(cellKey(cell.x, cell.y));
    ctx.fillStyle = seen ? C.floorSeen : near ? '#1d5a6b' : '#0d3342';
    ctx.fillRect(mx + cell.x * mcs, my + cell.y * mcs, mcs - 0.6, mcs - 0.6);
  }
  // Gates, keys, exit, player on the map.
  for (const gate of maze.gates.values()) {
    const gx = mx + (gate.x + (gate.dir === 'E' ? 1 : 0.5)) * mcs;
    const gy = my + (gate.y + (gate.dir === 'S' ? 1 : 0.5)) * mcs;
    ctx.fillStyle = gate.family === 'A' ? C.cyan : C.coral;
    ctx.beginPath(); ctx.arc(gx, gy, Math.max(2.4, mcs * 0.22), 0, Math.PI * 2); ctx.fill();
  }
  for (const key of state.keys) {
    if (key.taken) continue;
    ctx.fillStyle = C.gold;
    ctx.beginPath();
    ctx.arc(mx + (key.x + 0.5) * mcs, my + (key.y + 0.5) * mcs, Math.max(3, mcs * 0.3), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.goldDeep; ctx.lineWidth = 1.5; ctx.stroke();
  }
  const ex = mx + (state.exit.x + 0.5) * mcs, ey = my + (state.exit.y + 0.5) * mcs;
  ctx.fillStyle = state.keys.every((k) => k.taken) ? C.green : C.gold;
  ctx.beginPath(); ctx.arc(ex, ey, Math.max(4, mcs * 0.42), 0, Math.PI * 2); ctx.fill();
  text(ctx, 'EXIT', ex, Math.max(my + 8, ey - mcs * 0.75), 13, C.green, 'center');
  const px = mx + state.player.x * mcs, py = my + state.player.y * mcs;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(px, py, Math.max(3.5, mcs * 0.34), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, 'YOU', px, Math.max(my + 8, py - mcs * 0.8), 12, '#fff', 'center');

  // Legend + objective + controls, all in large type.
  let ly = my + mcs * maze.h + 34;
  const legend = [
    [C.cyan, `A gates ${state.tide.phase === 0 ? 'OPEN now' : 'shut'} — flip with the tide`],
    [C.coral, `B gates ${state.tide.phase === 1 ? 'OPEN now' : 'shut'} — flip with the tide`],
    [C.gold, 'Sun keys — collect all 3 to unlock EXIT'],
    [C.red, 'Crabs — a pinch costs a heart +5s'],
  ];
  for (const [color, label] of legend) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(PANEL.x + 30, ly, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, label, PANEL.x + 48, ly + 1, 16.5, C.cream, 'left', 600);
    ly += 30;
  }
  ly += 6;
  rr(ctx, PANEL.x + 16, ly, PANEL.w - 32, 62, 12);
  ctx.fillStyle = 'rgba(255,201,60,0.14)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,60,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  const keysLeft = state.keys.filter((k) => !k.taken).length;
  text(ctx, keysLeft ? `🎯 Find ${keysLeft} more sun key${keysLeft > 1 ? 's' : ''}` : '🎯 EXIT open — run for the beacon!',
    PANEL.x + PANEL.w / 2, ly + 20, 19, C.gold, 'center');
  text(ctx, `tide flips in ${Math.ceil(state.tide.timer)}s · wrong turns cost time`,
    PANEL.x + PANEL.w / 2, ly + 44, 15, C.muted, 'center', 600);
  text(ctx, 'WASD / arrows walk · click a cell to route', PANEL.x + PANEL.w / 2, PANEL.y + PANEL.h - 38, 16, C.muted, 'center', 600);
  text(ctx, 'P pause · R restart · M mute', PANEL.x + PANEL.w / 2, PANEL.y + PANEL.h - 14, 16, C.muted, 'center', 600);
}

// ---- Overlays --------------------------------------------------------------
function overlayCard(ctx, w, h) {
  ctx.fillStyle = 'rgba(3,24,32,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  rr(ctx, x, y, w, h, 26);
  ctx.fillStyle = 'rgba(7,44,58,0.97)'; ctx.fill();
  ctx.strokeStyle = C.cyan; ctx.lineWidth = 3; ctx.stroke();
  return { x, y, w, h };
}

function drawTitle(ctx, state) {
  const card = overlayCard(ctx, 760, 470);
  const cx = VIEW.w / 2;
  text(ctx, '🌊 TIDEGLASS MAZE', cx, card.y + 66, 54, C.cream, 'center');
  text(ctx, 'The tide rewrites the route every few seconds.', cx, card.y + 112, 22, C.cyan, 'center', 600);
  const lines = [
    ['🔑', 'Collect 3 sun keys to unlock the EXIT beacon'],
    ['🌊', 'Cyan A-gates and coral B-gates flip with the tide'],
    ['🗺', 'Your reef map fills in as you explore'],
    ['🦀', 'Crabs pinch: lose a heart and +5 seconds'],
    ['⏱', 'Every run is timed and every step is counted'],
  ];
  lines.forEach(([icon, label], i) => {
    text(ctx, icon, cx - 300, card.y + 166 + i * 42, 26, C.cream, 'center');
    text(ctx, label, cx - 262, card.y + 166 + i * 42, 21, C.cream, 'left', 600);
  });
  rr(ctx, cx - 190, card.y + 386, 380, 56, 28);
  ctx.fillStyle = C.gold; ctx.fill();
  text(ctx, '▶  CLICK OR PRESS ENTER', cx, card.y + 415, 24, C.ink, 'center');
  text(ctx, `Level ${state.level} · WASD / arrows / click to route`, cx, card.y + 452, 16, C.muted, 'center', 600);
}

function drawEndCard(ctx, state, won) {
  const card = overlayCard(ctx, 680, 440);
  const cx = VIEW.w / 2;
  text(ctx, won ? '🏆 BEACON REACHED!' : '🦀 PINCHED OUT!', cx, card.y + 64, 46, won ? C.green : C.coral, 'center');
  text(ctx, won ? `Level ${state.level} cleared — the reef grows deeper…` : 'The crabs keep this reef. Chart it again!',
    cx, card.y + 108, 20, C.muted, 'center', 600);
  const rows = [
    ['⏱ Time', formatTime(state.time)],
    ['👣 Steps', String(state.steps)],
    ['🔑 Sun keys', `${state.keys.filter((k) => k.taken).length} / ${state.keys.length}`],
    ['🗺 Map charted', `${exploredPct(state)}%`],
    ['🌊 Tide flips', String(state.tide.flips)],
    ['★ Score', String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const y = card.y + 152 + i * 36;
    text(ctx, label, cx - 220, y, 21, C.muted, 'left', 600);
    text(ctx, value, cx + 220, y, 24, C.cream, 'right');
  });
  rr(ctx, cx - 210, card.y + 372, 420, 54, 27);
  ctx.fillStyle = C.gold; ctx.fill();
  text(ctx, won ? '▶  NEXT LEVEL (N / CLICK)' : '▶  TRY AGAIN (R / CLICK)', cx, card.y + 400, 23, C.ink, 'center');
}

function drawPause(ctx) {
  const card = overlayCard(ctx, 480, 220);
  text(ctx, '⏸ PAUSED', VIEW.w / 2, card.y + 80, 44, C.cream, 'center');
  text(ctx, 'Press P or click to keep exploring', VIEW.w / 2, card.y + 140, 20, C.muted, 'center', 600);
}
