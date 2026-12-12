// Keyboard and mouse. Arrows/WASD walk; clicking a corridor cell plots a
// route there through the currently-open gates and the keeper follows it
// (any keypress takes back control). Enter/Space confirm, P pause, R
// restart the level, M mute, N next level after a win.

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function attachInput(canvas, handlers) {
  const held = new Set();

  window.addEventListener('keydown', (ev) => {
    if (KEY_DIRS[ev.code]) {
      held.add(ev.code);
      handlers.onManualMove();
      ev.preventDefault();
      return;
    }
    if (ev.repeat) return;
    if (ev.code === 'Enter' || ev.code === 'Space') { handlers.onConfirm(); ev.preventDefault(); }
    else if (ev.code === 'KeyP' || ev.code === 'Escape') handlers.onPause();
    else if (ev.code === 'KeyR') handlers.onRestart();
    else if (ev.code === 'KeyM') handlers.onMute();
    else if (ev.code === 'KeyN') handlers.onNext();
  });
  window.addEventListener('keyup', (ev) => held.delete(ev.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointerdown', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((ev.clientY - rect.top) / rect.height) * canvas.height;
    handlers.onClick(x, y);
  });

  return {
    // Current keyboard direction, normalised so diagonals are not faster.
    direction() {
      let dx = 0, dy = 0;
      for (const code of held) {
        const [kx, ky] = KEY_DIRS[code];
        dx += kx; dy += ky;
      }
      const len = Math.hypot(dx, dy);
      return len ? [dx / len, dy / len] : [0, 0];
    },
  };
}
