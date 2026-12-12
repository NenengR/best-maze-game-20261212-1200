// Input translation: raw keyboard and mouse events become game intents.
// Held movement keys are polled by the main loop for smooth tile walking.
const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
};

export function createInput(canvas, handlers) {
  const held = [];
  window.addEventListener('keydown', (event) => {
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      if (!held.includes(event.code)) held.push(event.code);
      handlers.onDirection(dir);
      return;
    }
    if (event.code === 'Space') {
      event.preventDefault();
      handlers.onCompass();
    } else if (event.code === 'KeyC') handlers.onChalk();
    else if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPause();
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyM') handlers.onMute();
    else if (event.code === 'Enter') handlers.onConfirm();
  });
  window.addEventListener('keyup', (event) => {
    const i = held.indexOf(event.code);
    if (i >= 0) held.splice(i, 1);
  });
  window.addEventListener('blur', () => {
    held.length = 0;
  });

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }
  canvas.addEventListener('pointerdown', (event) => {
    const p = toCanvas(event);
    if (event.button === 2) handlers.onRightClick(p.x, p.y);
    else handlers.onClick(p.x, p.y);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    // Most recently pressed movement key wins, like a good maze runner.
    currentDir() {
      if (!held.length) return null;
      return KEY_DIRS[held[held.length - 1]];
    },
    clearHeld() {
      held.length = 0;
    },
  };
}
