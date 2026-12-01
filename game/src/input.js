// Keyboard and mouse input: WASD / arrows to move, E to gather,
// Space or click to swing, Q to eat, 1-5 to build and cook, P to pause.

export function createInput(canvas) {
  const keys = new Set();
  let swingQueued = false;
  let gatherQueued = false;
  let eatQueued = false;
  let pauseQueued = false;
  let confirmQueued = false;
  const buildQueued = [];
  let mouseX = 0;
  let mouseY = 0;

  const down = (event) => {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(code);
    if (code === 'Space') { swingQueued = true; confirmQueued = true; }
    if (code === 'KeyE' || code === 'Enter') { gatherQueued = true; confirmQueued = true; }
    if (code === 'KeyQ') eatQueued = true;
    if (code === 'KeyP' || code === 'Escape') pauseQueued = true;
    if (code.startsWith('Digit')) {
      const n = Number(code.slice(5));
      if (n >= 1 && n <= 5) buildQueued.push(n);
    }
  };
  const up = (event) => { keys.delete(event.code); };
  const move = (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  };
  const press = (event) => { move(event); swingQueued = true; confirmQueued = true; };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mousedown', press);

  return {
    moveVector() {
      let x = 0; let y = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
      const len = Math.hypot(x, y) || 1;
      return { x: x / len, y: y / len, active: x !== 0 || y !== 0 };
    },
    takeSwing() { const v = swingQueued; swingQueued = false; return v; },
    takeGather() { const v = gatherQueued; gatherQueued = false; return v; },
    takeEat() { const v = eatQueued; eatQueued = false; return v; },
    takePause() { const v = pauseQueued; pauseQueued = false; return v; },
    takeConfirm() { const v = confirmQueued; confirmQueued = false; return v; },
    takeBuilds() { return buildQueued.splice(0, buildQueued.length); },
    mouse() { return { x: mouseX, y: mouseY }; },
    destroy() {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    },
  };
}
