// Farlight Survey — keyboard and mouse.
// One file, one job: turn DOM events into a held-keys snapshot, a queue of
// pressed action keys and a queue of clicks. The game reads, never listens.

export function createInput(canvas) {
  const held = new Set();
  const pressed = []; // action keys, edge-triggered, consumed by the game
  const clicks = []; // { x, y } in canvas pixels

  const ACTION_KEYS = new Set([
    "Enter",
    "Escape",
    "KeyP",
    "KeyM",
    "KeyR",
    "KeyB",
    "KeyU",
    "KeyF",
    "Digit1",
    "Digit2",
    "Digit3",
    "Digit4",
    "Digit5",
  ]);

  function onKeyDown(e) {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      held.add(e.code);
      if (ACTION_KEYS.has(e.code)) pressed.push(e.code);
    }
  }

  function onKeyUp(e) {
    held.delete(e.code);
  }

  function onMouseDown(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    clicks.push({
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    });
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  canvas.addEventListener("mousedown", onMouseDown);

  // Held movement keys, read every frame.
  function snapshot() {
    return {
      thrust: held.has("KeyW") || held.has("ArrowUp"),
      rotateLeft: held.has("KeyA") || held.has("ArrowLeft"),
      rotateRight: held.has("KeyD") || held.has("ArrowRight"),
      brake: held.has("KeyS") || held.has("ArrowDown"),
      scan: held.has("KeyE"),
    };
  }

  return {
    snapshot,
    // Drain the pressed-action queue (each key at most once per frame).
    takePressed() {
      return pressed.splice(0, pressed.length);
    },
    // Drain the click queue.
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    // Forget queued input (used when changing screens).
    clear() {
      pressed.length = 0;
      clicks.length = 0;
    },
  };
}
