// Keyboard + mouse input. Keys answer at every speed; nothing here blocks the loop.
export const keys = Object.create(null);
export const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };

export function initInput(canvas) {
  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyM') window.__emberMute = !window.__emberMute;
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.clicked = true;
    mouse.clickX = (e.clientX - r.left) * (canvas.width / r.width);
    mouse.clickY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
}

export function pressed(code) { return !!keys[code]; }
export function consumeClick() {
  if (!mouse.clicked) return null;
  mouse.clicked = false;
  return { x: mouse.clickX, y: mouse.clickY };
}
export function axis() {
  // Returns { climb: -1..1, throttle: -1..1, brake: bool }
  let climb = 0;
  if (pressed('ArrowUp') || pressed('KeyW')) climb += 1;
  if (pressed('ArrowDown') || pressed('KeyS')) climb -= 1;
  let thr = 0;
  if (pressed('ArrowRight') || pressed('KeyD')) thr += 1;
  if (pressed('ArrowLeft') || pressed('KeyA')) thr -= 1;
  return { climb, throttle: thr, brake: pressed('Space') };
}
