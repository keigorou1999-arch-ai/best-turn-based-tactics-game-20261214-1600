// The short animations that play the rules' events out: units sliding along their paths, a
// shot's line, floating numbers ("−4", "MISS: target in reeds"), and the tide washing across the
// chart. The rules have already happened; this only shows them, one event group at a time.
import { FONT, INK, BOARD, TILE } from './config.js';
import { tileCentre } from './render-board.js';

const STEP_SECONDS = 0.11;

export function createEffects() {
  return { queue: [], current: null, floaters: [], wash: 0, sliding: new Map() };
}

/** Queue one group of events; `sound` is called as each starts. */
export function playEvents(fx, events, sound) {
  for (const event of events) {
    let duration = 0;
    if (event.type === 'move') duration = Math.max(0.2, event.path.length * STEP_SECONDS);
    else if (event.type === 'attack') duration = 0.35;
    else if (event.type === 'shove' || event.type === 'swept') duration = 0.3;
    else if (event.type === 'tide') duration = 0.9;
    else if (event.type === 'damage' || event.type === 'miss' || event.type === 'lantern') duration = 0.15;
    else if (event.type === 'down') duration = 0.3;
    fx.queue.push({ event, duration, sound });
  }
}

export function busy(fx) {
  return fx.current !== null || fx.queue.length > 0;
}

function floater(fx, col, row, label, colour) {
  const { x, y } = tileCentre(col, row);
  fx.floaters.push({ x, y: y - 30, label, colour, age: 0 });
}

function begin(fx, item) {
  const { event } = item;
  item.sound?.(event);
  if (event.type === 'move') fx.sliding.set(event.unit.id, { path: event.path, origin: event.from, t: 0, duration: item.duration });
  if (event.type === 'damage') floater(fx, event.target.col, event.target.row, `−${event.amount}`, INK.bad);
  if (event.type === 'miss') floater(fx, event.target.col, event.target.row, `MISS: ${event.reason}`, INK.ink);
  if (event.type === 'lantern') floater(fx, event.target.col, event.target.row, 'LIT', INK.lamp);
  if (event.type === 'down') floater(fx, event.target.col, event.target.row, 'DOWN', INK.bad);
  if (event.type === 'stunned') floater(fx, event.target.col, event.target.row, 'loses the turn', INK.ink);
  if (event.type === 'aground') floater(fx, event.target.col, event.target.row, 'AGROUND', INK.ink);
  if (event.type === 'swept') floater(fx, event.to.col, event.to.row, 'SWEPT', INK.watch);
  if (event.type === 'tide') fx.wash = 1;
}

export function updateEffects(fx, dt) {
  for (const f of fx.floaters) f.age += dt;
  fx.floaters = fx.floaters.filter((f) => f.age < 1.4);
  fx.wash = Math.max(0, fx.wash - dt * 1.1);
  if (!fx.current && fx.queue.length > 0) {
    fx.current = fx.queue.shift();
    fx.current.t = 0;
    begin(fx, fx.current);
  }
  if (fx.current) {
    fx.current.t += dt;
    const slide = fx.current.event.type === 'move' ? fx.sliding.get(fx.current.event.unit.id) : null;
    if (slide) slide.t = fx.current.t;
    if (fx.current.t >= fx.current.duration) {
      if (fx.current.event.type === 'move') fx.sliding.delete(fx.current.event.unit.id);
      fx.current = null;
    }
  }
}

/** Where to draw `unit` this frame: along its path while it slides, else on its tile. */
export function drawnPosition(fx, unit) {
  const slide = fx.sliding.get(unit.id);
  if (!slide || slide.path.length === 0) return tileCentre(unit.col, unit.row);
  const progress = Math.min(1, slide.t / slide.duration) * slide.path.length;
  const index = Math.min(slide.path.length - 1, Math.floor(progress));
  const from = index === 0 ? slide.origin ?? slide.path[0] : slide.path[index - 1];
  const to = slide.path[index];
  const a = tileCentre(from.col, from.row);
  const b = tileCentre(to.col, to.row);
  const f = progress - index;
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
}

export function drawEffects(ctx, fx) {
  const event = fx.current?.event;
  if (event && event.type === 'attack' && event.ranged) {
    const a = tileCentre(event.attacker.col, event.attacker.row);
    const b = tileCentre(event.target.col, event.target.row);
    ctx.strokeStyle = event.hit ? INK.ink : INK.inkSoft;
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y - 8);
    const miss = event.hit ? 0 : 16;
    ctx.lineTo(b.x + miss, b.y - 8 - miss);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (fx.wash > 0) {
    ctx.fillStyle = `rgba(134,174,189,${0.35 * fx.wash})`;
    const edge = BOARD.x + (1 - fx.wash) * BOARD.width;
    ctx.fillRect(BOARD.x, BOARD.y, edge - BOARD.x, BOARD.height);
  }
  for (const f of fx.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1.4);
    ctx.font = `bold 16px ${FONT.serif}`;
    ctx.textAlign = 'center';
    const width = ctx.measureText(f.label).width + 12;
    const y = f.y - f.age * 26;
    ctx.fillStyle = INK.paper;
    ctx.fillRect(f.x - width / 2, y - 16, width, 22);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.label, f.x, y);
    ctx.globalAlpha = 1;
  }
  void TILE;
}
