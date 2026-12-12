// Tideglass Maze — layout, palette and level tuning in one place.
// The whole game is drawn on one 1280x720 canvas: a big maze on the left,
// a filling map and tide gauge on the right, and a chunky HUD on top so a
// screenshot reads at a glance even when shrunk.

export const VIEW = { w: 1280, h: 720 };
export const MAZE_BOX = { x: 24, y: 128, w: 852, h: 556 };
export const PANEL = { x: 896, y: 128, w: 360, h: 556 };
export const HUD_H = 112;

export const COLORS = {
  deep: '#06222b', deep2: '#0a3340', panel: '#0b2e3a', panelEdge: '#1d5a6b',
  floorSeen: '#f0d48a', floorSeen2: '#e7c476', floorDark: '#123f4d', floorDark2: '#0f3745',
  wall: '#e8f4f2', wallShade: '#9fc6c9', ink: '#07303c', cream: '#fff6dd',
  gold: '#ffc93c', goldDeep: '#e08a00', coral: '#ff6b57', cyan: '#2fd4e8',
  green: '#3ddc84', red: '#ff4757', violet: '#9b7bff', muted: '#a8c8cc',
};

export const DIRS = [
  { name: 'N', dx: 0, dy: -1, opp: 'S' },
  { name: 'E', dx: 1, dy: 0, opp: 'W' },
  { name: 'S', dx: 0, dy: 1, opp: 'N' },
  { name: 'W', dx: -1, dy: 0, opp: 'E' },
];
export const DIR_BY_NAME = Object.fromEntries(DIRS.map((d) => [d.name, d]));

// Each level: a bigger reef, more crabs, a faster tide. The maze always
// stays solvable with every gate shut — gates are shortcuts that flip,
// never the only way through, so a flip can strand a plan, not the player.
export function levelSpec(level) {
  const specs = [
    { w: 21, h: 13, crabs: 2, tidePeriod: 10, gates: 10, loops: 6 },
    { w: 25, h: 15, crabs: 3, tidePeriod: 9, gates: 14, loops: 8 },
    { w: 29, h: 17, crabs: 4, tidePeriod: 8, gates: 18, loops: 10 },
    { w: 31, h: 19, crabs: 5, tidePeriod: 7, gates: 22, loops: 12 },
  ];
  return specs[Math.min(level - 1, specs.length - 1)];
}

export const PLAYER_SPEED = 5.4; // cells per second
export const CRAB_SPEED = 1.55;
export const KEYS_PER_LEVEL = 3;
export const START_HEARTS = 3;
export const CRAB_TIME_PENALTY = 5; // seconds added when a crab pinches you

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
