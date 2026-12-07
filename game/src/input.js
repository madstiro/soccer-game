// Keyboard and mouse state for Kampung Kickoff. The canvas listens once; the
// game reads a plain object each frame, so the same input works for a human
// player and for the screenshot autopilot (which writes into it instead).
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    // Movement vector from keys, normalised, in pitch coordinates.
    moveX: 0,
    moveY: 0,
    sprint: false,
    passPressed: false, // edge: true only on the frame the key went down
    shootHeld: false,
    shootReleased: false, // edge: true only on the frame the key/button went up
    shootCharge: 0, // seconds the shot button has been held
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    anyPressed: false, // edge: any key or click, for title / end screens
    _shootWasHeld: false,
  };

  const GAME_KEYS = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ',
    'w', 'a', 's', 'd', 'W', 'A', 'S', 'D', 'j', 'J', 'k', 'K', 'Enter', 'r', 'R',
  ]);

  function updateMove() {
    const k = input.keys;
    const left = k.has('ArrowLeft') || k.has('a') || k.has('A');
    const right = k.has('ArrowRight') || k.has('d') || k.has('D');
    const up = k.has('ArrowUp') || k.has('w') || k.has('W');
    const down = k.has('ArrowDown') || k.has('s') || k.has('S');
    let x = (right ? 1 : 0) - (left ? 1 : 0);
    let y = (down ? 1 : 0) - (up ? 1 : 0);
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    input.moveX = x;
    input.moveY = y;
    input.sprint = k.has('Shift');
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.key)) event.preventDefault();
    if (event.repeat) return;
    input.keys.add(event.key);
    input.anyPressed = true;
    if (event.key === ' ' || event.key === 'j' || event.key === 'J') input.passPressed = true;
    updateMove();
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key);
    updateMove();
  });
  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    input.anyPressed = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

/** Advance the shot-charge bookkeeping; call once per frame after the game read it. */
export function updateShotInput(input, dt) {
  const held = input.keys.has('k') || input.keys.has('K') || input.mouseDown;
  input.shootReleased = input._shootWasHeld && !held;
  input.shootHeld = held;
  input.shootCharge = held ? input.shootCharge + dt : 0;
  input._shootWasHeld = held;
}

/** Clear the one-frame edges after the game consumed them. */
export function clearInputEdges(input) {
  input.passPressed = false;
  input.shootReleased = false;
  input.anyPressed = false;
}
