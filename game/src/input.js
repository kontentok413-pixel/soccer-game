// Keyboard + mouse state for Kickoff. One job: tell the game what the
// player is pressing, and where the mouse is on the pitch.
export const keys = Object.create(null);
export const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

const GAME_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
  'w', 'a', 's', 'd', 'W', 'A', 'S', 'D', 'Shift', 'Enter', 'p', 'P', 'r', 'R',
]);

export function bindInput(canvas, toLogical) {
  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.key)) e.preventDefault();
    keys[e.key] = true;
    if (e.key === ' ') keys['Space'] = true;
  });
  window.addEventListener('keyup', (e) => {
    keys[e.key] = false;
    if (e.key === ' ') keys['Space'] = false;
  });
  canvas.addEventListener('mousemove', (e) => {
    const p = toLogical(e.clientX, e.clientY);
    mouse.x = p.x; mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLogical(e.clientX, e.clientY);
    mouse.clicked = true; mouse.clickX = p.x; mouse.clickY = p.y;
  });
  window.addEventListener('blur', () => {
    for (const k of Object.keys(keys)) keys[k] = false;
  });
}

export function consumeClick() {
  const c = mouse.clicked;
  mouse.clicked = false;
  return c;
}

// A key pressed once since the last check (edge trigger for menus).
const seen = Object.create(null);
export function pressed(key) {
  const now = !!keys[key];
  const was = !!seen[key];
  seen[key] = now;
  return now && !was;
}
