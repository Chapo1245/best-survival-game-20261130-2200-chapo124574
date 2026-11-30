// Keyboard and mouse, nothing else: which keys are held, where the mouse
// is in world space, and the one-shot presses (use, craft, pause) the
// loop consumes each frame.
export const ACTION_USE = 'use';
export const ACTION_CRAFT_MENU = 'craft';
export const ACTION_PAUSE = 'pause';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_MUTE = 'mute';

const KEY_ACTIONS = {
  KeyE: ACTION_USE,
  KeyB: ACTION_CRAFT_MENU,
  KeyC: ACTION_CRAFT_MENU,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  Enter: ACTION_CONFIRM,
  Space: ACTION_CONFIRM,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false, sprint: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
    pressed: new Set(),
    hotbar: -1,
    canvas,
  };

  const keyState = (code, value) => {
    if (code === 'KeyW' || code === 'ArrowUp') input.up = value;
    else if (code === 'KeyS' || code === 'ArrowDown') input.down = value;
    else if (code === 'KeyA' || code === 'ArrowLeft') input.left = value;
    else if (code === 'KeyD' || code === 'ArrowRight') input.right = value;
    else if (code === 'ShiftLeft' || code === 'ShiftRight') input.sprint = value;
    else if (code.startsWith('Digit')) {
      const n = Number(code.slice(5));
      if (value && n >= 1 && n <= 5) input.hotbar = n - 1;
    }
  };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keyState(event.code, true);
    const action = KEY_ACTIONS[event.code];
    if (action) {
      input.pressed.add(action);
      event.preventDefault();
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => keyState(event.code, false));
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.sprint = false;
    input.mouseDown = false;
  });

  const trackMouse = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  };
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', (event) => {
    trackMouse(event);
    if (event.button === 0) input.mouseDown = true;
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  return input;
}

/** Take and clear this frame's one-shot presses. */
export function takePressed(input) {
  const out = new Set(input.pressed);
  input.pressed.clear();
  return out;
}

/** Take and clear a hotbar pick (keys 1-5), or -1 when none. */
export function takeHotbar(input) {
  const slot = input.hotbar;
  input.hotbar = -1;
  return slot;
}
