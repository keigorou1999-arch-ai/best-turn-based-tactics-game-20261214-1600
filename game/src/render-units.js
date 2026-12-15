// The units as ink silhouettes, one distinct shape per class so they read when small: the broad
// Bosun with his gaff, the thin Gunner with the long rifle, the Keeper's lantern, the Skiff's hull,
// the hunched Wrecker, the Longarm's fowling piece, the Lugger's red lugsail and Ma Corve's tricorn.
// The Watch is drawn in indigo, the wreckers in rust.
import { INK, FONT } from './config.js';
import { SIDE_WATCH, specOf } from './units.js';

function body(ctx, fill) {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = INK.paper;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function head(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  body(ctx, fill);
}

function line(ctx, colour, width, points) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let index = 2; index < points.length; index += 2) ctx.lineTo(points[index], points[index + 1]);
  ctx.stroke();
}

const SHAPES = {
  bosun(ctx, fill) {
    ctx.beginPath();
    ctx.moveTo(-15, 14); ctx.lineTo(-13, -4); ctx.lineTo(-8, -9); ctx.lineTo(8, -9); ctx.lineTo(13, -4); ctx.lineTo(15, 14);
    ctx.closePath();
    body(ctx, fill);
    head(ctx, 0, -15, 6.5, fill);
    line(ctx, INK.ink, 2.5, [14, 10, 20, -20]);
    line(ctx, INK.ink, 2.5, [20, -20, 15, -24]);
  },
  gunner(ctx, fill) {
    ctx.beginPath();
    ctx.moveTo(-6, 15); ctx.lineTo(-5, -6); ctx.lineTo(5, -6); ctx.lineTo(6, 15);
    ctx.closePath();
    body(ctx, fill);
    head(ctx, 0, -12, 5.5, fill);
    line(ctx, INK.ink, 2.5, [-14, 6, 20, -22]);
  },
  keeper(ctx, fill) {
    ctx.beginPath();
    ctx.moveTo(-13, 15); ctx.quadraticCurveTo(-11, -4, -4, -7); ctx.lineTo(4, -7); ctx.quadraticCurveTo(11, -4, 13, 15);
    ctx.closePath();
    body(ctx, fill);
    head(ctx, 0, -13, 5.5, fill);
    line(ctx, INK.ink, 2, [10, -2, 18, -16]);
    ctx.beginPath();
    ctx.arc(18, -12, 5, 0, Math.PI * 2);
    ctx.fillStyle = INK.lamp;
    ctx.fill();
    ctx.strokeStyle = INK.ink;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  },
  skiff(ctx, fill) {
    ctx.beginPath();
    ctx.moveTo(-22, 2); ctx.lineTo(22, 2); ctx.quadraticCurveTo(16, 14, 8, 14); ctx.lineTo(-14, 14); ctx.quadraticCurveTo(-20, 10, -22, 2);
    ctx.closePath();
    body(ctx, fill);
    line(ctx, INK.ink, 2, [-2, 2, -2, -22]);
    line(ctx, INK.ink, 1.5, [-18, -4, 14, -4]);
  },
  wrecker(ctx, fill) {
    ctx.beginPath();
    ctx.moveTo(-12, 15); ctx.lineTo(-14, 0); ctx.quadraticCurveTo(-10, -10, 2, -9); ctx.lineTo(10, -2); ctx.lineTo(11, 15);
    ctx.closePath();
    body(ctx, fill);
    head(ctx, 7, -12, 5.5, fill);
    line(ctx, INK.ink, 3, [-16, 8, -20, -16]);
    line(ctx, INK.ink, 3, [-20, -16, -14, -19]);
  },
  longarm(ctx, fill) {
    ctx.beginPath();
    ctx.moveTo(-8, 15); ctx.lineTo(-7, -5); ctx.lineTo(7, -5); ctx.lineTo(8, 15);
    ctx.closePath();
    body(ctx, fill);
    head(ctx, 0, -11, 5.5, fill);
    ctx.beginPath();
    ctx.moveTo(-9, -14); ctx.lineTo(9, -14); ctx.lineTo(5, -19); ctx.lineTo(-5, -19);
    ctx.closePath();
    body(ctx, fill);
    line(ctx, INK.ink, 3, [-22, -2, 16, 2]);
  },
  lugger(ctx, fill) {
    ctx.beginPath();
    ctx.moveTo(-22, 4); ctx.lineTo(22, 4); ctx.quadraticCurveTo(18, 15, 10, 15); ctx.lineTo(-16, 15); ctx.quadraticCurveTo(-21, 11, -22, 4);
    ctx.closePath();
    body(ctx, INK.ink);
    ctx.beginPath();
    ctx.moveTo(-4, 1); ctx.lineTo(-10, -24); ctx.lineTo(14, -18); ctx.lineTo(14, 1);
    ctx.closePath();
    body(ctx, fill);
  },
  ringleader(ctx, fill) {
    ctx.beginPath();
    ctx.moveTo(-18, 16); ctx.quadraticCurveTo(-16, -6, -6, -8); ctx.lineTo(6, -8); ctx.quadraticCurveTo(16, -6, 18, 16);
    ctx.closePath();
    body(ctx, fill);
    head(ctx, 0, -14, 6, fill);
    ctx.beginPath();
    ctx.moveTo(-14, -17); ctx.lineTo(0, -27); ctx.lineTo(14, -17); ctx.lineTo(0, -20);
    ctx.closePath();
    body(ctx, INK.ink);
    line(ctx, INK.ink, 3, [14, 2, 24, -4]);
  },
};

/** One unit at (x, y), its feet on the tile centre line; `scale` 1 is board size. */
export function drawUnitShape(ctx, kind, side, x, y, scale = 1) {
  const fill = side === SIDE_WATCH ? INK.watch : INK.wrecker;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  SHAPES[kind](ctx, fill);
  ctx.restore();
}

function drawHp(ctx, unit, x, y) {
  const pips = unit.maxHp;
  const width = Math.min(44, pips * 5);
  const pip = width / pips;
  const left = x - width / 2;
  for (let index = 0; index < pips; index += 1) {
    ctx.fillStyle = index < unit.hp ? (unit.side === SIDE_WATCH ? INK.watch : INK.wrecker) : 'rgba(34,53,77,0.15)';
    ctx.fillRect(left + index * pip + 0.5, y, pip - 1, 4);
  }
}

/** Where a unit went down: an ink cross in its side's colour, like a wreck marked on a chart. */
function drawFallen(ctx, unit, { x, y }) {
  ctx.strokeStyle = unit.side === SIDE_WATCH ? INK.watch : INK.wrecker;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 9);
  ctx.lineTo(x + 9, y + 9);
  ctx.moveTo(x + 9, y - 9);
  ctx.lineTo(x - 9, y + 9);
  ctx.stroke();
  ctx.font = `italic 10px ${FONT.serif}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fillText(unit.name, x, y + 22);
  ctx.globalAlpha = 1;
}

/**
 * Every living unit, at its drawn position (`positionOf` lets a moving unit slide along its path),
 * with its ground ellipse, HP pips and status marks.
 */
export function drawUnits(ctx, state, positionOf, activeId) {
  const units = state.units.filter((unit) => unit.alive && unit.carriedBy === null);
  const marked = new Set();
  for (const fallen of state.units.filter((unit) => !unit.alive)) {
    const spot = `${fallen.col},${fallen.row}`;
    if (marked.has(spot) || units.some((unit) => unit.col === fallen.col && unit.row === fallen.row)) continue;
    marked.add(spot);
    drawFallen(ctx, fallen, positionOf(fallen));
  }
  units.sort((a, b) => positionOf(a).y - positionOf(b).y);
  for (const unit of units) {
    const { x, y } = positionOf(unit);
    const spec = specOf(unit);
    ctx.beginPath();
    ctx.ellipse(x, y + 16, 19, 6, 0, 0, Math.PI * 2);
    ctx.fillStyle = unit.id === activeId ? INK.lamp : 'rgba(34,53,77,0.22)';
    ctx.fill();
    if (unit.id === activeId) {
      ctx.strokeStyle = INK.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    drawUnitShape(ctx, unit.kind, unit.side, x, y + (spec.boat ? 2 : 0), 1.15);
    if (unit.carrying !== null) {
      const rider = state.units.find((other) => other.id === unit.carrying);
      drawUnitShape(ctx, rider.kind, rider.side, x + 8, y - 4, 0.55);
    }
    drawHp(ctx, unit, x, y + 23);
    if (unit.marked) {
      ctx.strokeStyle = INK.lamp;
      ctx.lineWidth = 2;
      for (let ray = 0; ray < 6; ray += 1) {
        const a = -Math.PI / 2 + (ray - 2.5) * 0.35;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * 26, y - 6 + Math.sin(a) * 26);
        ctx.lineTo(x + Math.cos(a) * 33, y - 6 + Math.sin(a) * 33);
        ctx.stroke();
      }
    }
    if (unit.stunned) {
      ctx.fillStyle = INK.ink;
      ctx.font = `bold 13px ${FONT.serif}`;
      ctx.textAlign = 'center';
      ctx.fillText('≈ winded', x, y - 30);
    }
  }
}
