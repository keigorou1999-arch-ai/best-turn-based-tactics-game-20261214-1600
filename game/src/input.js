// Mouse and keyboard, turned into the logical 1280 x 800 space: the pointer's position, clicks
// (left to act, right to cancel) and key presses, handed to the game as a queue each frame.
export function createInput(canvas, view) {
  const input = { x: -1, y: -1, events: [], usedKeys: false };
  canvas.addEventListener('mousemove', (event) => {
    const p = toLogicalPoint(canvas, view, event);
    input.x = p.x;
    input.y = p.y;
    input.usedKeys = false;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toLogicalPoint(canvas, view, event);
    input.events.push({ type: event.button === 2 ? 'cancel' : 'click', x: p.x, y: p.y });
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if ([' ', 'Escape', 'Tab'].includes(event.key)) event.preventDefault();
    input.events.push({ type: 'key', key: event.key.toLowerCase() });
  });
  return input;
}

/** Client pixels to logical units, through the letterbox the canvas is drawn with. */
function toLogicalPoint(canvas, view, event) {
  const rect = canvas.getBoundingClientRect();
  const px = event.clientX - rect.left;
  const py = event.clientY - rect.top;
  return { x: (px - view.offsetX) / view.scale, y: (py - view.offsetY) / view.scale };
}

export function takeEvents(input) {
  const events = input.events;
  input.events = [];
  return events;
}
