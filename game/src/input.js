// input.js — keyboard (WASD / arrows, pass, charge shot, sprint) and mouse
// (click the pitch to pass toward that spot, or to run there without the
// ball). Exposes a single polled state plus edge-triggered actions.

export function createInput(canvas) {
  const state = {
    keys: new Set(),
    moveX: 0,
    moveY: 0,
    sprint: false,
    passPressed: false,
    shootHeld: false,
    shootReleased: false,
    shootPower: 0,
    confirmPressed: false,
    click: null, // {x, y} in canvas coordinates, consumed by the game
    clickTarget: null, // last clicked pitch point, for the runner
  };

  const MOVE_KEYS = {
    KeyW: [0, -1], ArrowUp: [0, -1],
    KeyS: [0, 1], ArrowDown: [0, 1],
    KeyA: [-1, 0], ArrowLeft: [-1, 0],
    KeyD: [1, 0], ArrowRight: [1, 0],
  };

  function recomputeMove() {
    let x = 0;
    let y = 0;
    for (const key of state.keys) {
      const v = MOVE_KEYS[key];
      if (v) {
        x += v[0];
        y += v[1];
      }
    }
    state.moveX = x;
    state.moveY = y;
    state.sprint = state.keys.has('ShiftLeft') || state.keys.has('ShiftRight');
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    state.keys.add(e.code);
    if (e.code === 'KeyJ' || e.code === 'Space') state.passPressed = true;
    if (e.code === 'KeyK' || e.code === 'KeyL') state.shootHeld = true;
    if (e.code === 'Enter') state.confirmPressed = true;
    recomputeMove();
  });
  window.addEventListener('keyup', (e) => {
    state.keys.delete(e.code);
    if (e.code === 'KeyK' || e.code === 'KeyL') {
      state.shootHeld = false;
      state.shootReleased = true;
    }
    recomputeMove();
  });
  window.addEventListener('blur', () => {
    state.keys.clear();
    state.shootHeld = false;
    recomputeMove();
  });

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    state.click = { x, y };
    state.clickTarget = { x, y };
  });

  return state;
}

// Called once per frame after the game has read the edge flags.
export function consumeInputEdges(state) {
  state.passPressed = false;
  state.shootReleased = false;
  state.confirmPressed = false;
  state.click = null;
}
