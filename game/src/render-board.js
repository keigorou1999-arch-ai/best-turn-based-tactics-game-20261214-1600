// The chart: paper, tiles coloured by what the tide makes of them, ink contour lines where the
// ground changes height, a heavy coastline where water meets dry land, soundings on the water,
// the terrain features, the chart's lettered grid, and the overlays (moves, ranges, flood forecast).
import { BOARD, COLS, INK, FONT, ROWS, TILE } from './config.js';
import { tileDepth } from './terrain.js';

/** A tile's own fixed scatter (reeds, ripples), the same every frame. */
function hash(col, row, salt) {
  let h = (col * 374761393 + row * 668265263 + salt * 2147483647) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function tileOrigin(col, row) {
  return { x: BOARD.x + col * TILE, y: BOARD.y + row * TILE };
}

export function tileCentre(col, row) {
  return { x: BOARD.x + col * TILE + TILE / 2, y: BOARD.y + row * TILE + TILE / 2 };
}

function groundColour(tile, level) {
  const depth = tileDepth(tile, level);
  if (depth >= 3) return INK.deeper;
  if (depth === 2) return INK.deep;
  if (depth === 1) return INK.shallow;
  if (tile.ch === '=' || tile.ch === 'b' || tile.ch === 'T' || tile.ch === 'H') return INK.stone;
  if (tile.h <= 1) return level >= tile.h - 1 && level > 0 ? INK.mudWet : INK.mud;
  if (tile.h === 2) return INK.sand;
  return INK.dune;
}

function drawRipples(ctx, x, y, col, row, depth) {
  ctx.strokeStyle = depth >= 2 ? 'rgba(34,53,77,0.28)' : 'rgba(34,53,77,0.16)';
  ctx.lineWidth = 1;
  for (let index = 0; index < 2; index += 1) {
    const rx = x + 8 + hash(col, row, index) * 30;
    const ry = y + 14 + index * 22 + hash(col, row, index + 7) * 8;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.quadraticCurveTo(rx + 5, ry - 3, rx + 10, ry);
    ctx.quadraticCurveTo(rx + 15, ry + 3, rx + 20, ry);
    ctx.stroke();
  }
}

function drawReeds(ctx, x, y, col, row, drowned) {
  ctx.strokeStyle = drowned ? 'rgba(63,90,58,0.45)' : '#4f6a3c';
  ctx.lineWidth = 1.4;
  for (let index = 0; index < 7; index += 1) {
    const rx = x + 8 + hash(col, row, index) * (TILE - 16);
    const ry = y + 18 + hash(col, row, index + 20) * (TILE - 26);
    const tall = drowned ? 6 : 11 + hash(col, row, index + 40) * 6;
    ctx.beginPath();
    ctx.moveTo(rx, ry + tall);
    ctx.lineTo(rx + 2, ry);
    ctx.moveTo(rx + 1, ry + tall * 0.5);
    ctx.lineTo(rx + 5, ry + tall * 0.25);
    ctx.stroke();
  }
}

function drawRocks(ctx, x, y, col, row) {
  for (let index = 0; index < 3; index += 1) {
    const cx = x + 14 + hash(col, row, index) * 32;
    const cy = y + 16 + hash(col, row, index + 9) * 28;
    const r = 7 + hash(col, row, index + 3) * 6;
    ctx.beginPath();
    for (let corner = 0; corner < 6; corner += 1) {
      const a = (corner / 6) * Math.PI * 2;
      const rr = r * (0.75 + hash(col, row, index * 6 + corner) * 0.4);
      ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.8);
    }
    ctx.closePath();
    ctx.fillStyle = '#8f8a7e';
    ctx.fill();
    ctx.strokeStyle = INK.ink;
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
}

/** The chart symbol for drying mud: short broken strokes, so the flats read as ground the sea leaves. */
function drawMud(ctx, x, y, col, row) {
  ctx.strokeStyle = 'rgba(74,58,44,0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let index = 0; index < 5; index += 1) {
    const mx = x + 6 + hash(col, row, index + 60) * (TILE - 22);
    const my = y + 8 + hash(col, row, index + 70) * (TILE - 16);
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + 5, my);
    ctx.moveTo(mx + 8, my);
    ctx.lineTo(mx + 12, my);
  }
  ctx.stroke();
}

function drawStipple(ctx, x, y, col, row) {
  ctx.fillStyle = 'rgba(34,53,77,0.25)';
  for (let index = 0; index < 9; index += 1) {
    ctx.fillRect(x + 4 + hash(col, row, index) * (TILE - 8), y + 4 + hash(col, row, index + 50) * (TILE - 8), 1.5, 1.5);
  }
}

function drawQuay(ctx, x, y) {
  ctx.strokeStyle = 'rgba(34,53,77,0.3)';
  ctx.lineWidth = 1;
  for (let line = 1; line < 4; line += 1) {
    ctx.beginPath();
    ctx.moveTo(x, y + line * 15);
    ctx.lineTo(x + TILE, y + line * 15);
    ctx.stroke();
    const offset = line % 2 === 0 ? 0 : 15;
    for (let joint = offset; joint < TILE; joint += 30) {
      ctx.beginPath();
      ctx.moveTo(x + joint, y + (line - 1) * 15);
      ctx.lineTo(x + joint, y + line * 15);
      ctx.stroke();
    }
  }
}

function drawCrates(ctx, x, y) {
  for (const [ox, oy, s] of [[10, 22, 22], [30, 14, 20], [26, 34, 18]]) {
    ctx.fillStyle = '#b48a55';
    ctx.fillRect(x + ox, y + oy, s, s);
    ctx.strokeStyle = INK.ink;
    ctx.lineWidth = 1.3;
    ctx.strokeRect(x + ox, y + oy, s, s);
    ctx.beginPath();
    ctx.moveTo(x + ox, y + oy);
    ctx.lineTo(x + ox + s, y + oy + s);
    ctx.moveTo(x + ox + s, y + oy);
    ctx.lineTo(x + ox, y + oy + s);
    ctx.stroke();
  }
}

function drawShed(ctx, x, y) {
  ctx.fillStyle = '#7d5a3c';
  ctx.fillRect(x + 8, y + 24, TILE - 16, TILE - 30);
  ctx.beginPath();
  ctx.moveTo(x + 4, y + 26);
  ctx.lineTo(x + TILE / 2, y + 8);
  ctx.lineTo(x + TILE - 4, y + 26);
  ctx.closePath();
  ctx.fillStyle = '#4a3a2c';
  ctx.fill();
  ctx.strokeStyle = INK.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeRect(x + 8, y + 24, TILE - 16, TILE - 30);
  ctx.fillStyle = INK.paper;
  ctx.fillRect(x + 25, y + 38, 10, 16);
}

function drawWreck(ctx, x, y, tile, state) {
  ctx.strokeStyle = '#4a3a2c';
  ctx.lineWidth = 3;
  const left = tile.col === 0 || state.tiles[tile.row][tile.col - 1].ch !== 'W';
  const right = tile.col === COLS - 1 || state.tiles[tile.row][tile.col + 1].ch !== 'W';
  ctx.beginPath();
  if (left) {
    ctx.moveTo(x + TILE, y + 6);
    ctx.quadraticCurveTo(x + 4, y + 10, x + 10, y + TILE / 2);
    ctx.quadraticCurveTo(x + 4, y + TILE - 10, x + TILE, y + TILE - 6);
  }
  if (right) {
    ctx.moveTo(x, y + 6);
    ctx.quadraticCurveTo(x + TILE - 4, y + 10, x + TILE - 10, y + TILE / 2);
    ctx.quadraticCurveTo(x + TILE - 4, y + TILE - 10, x, y + TILE - 6);
  }
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let rib = 12; rib < TILE; rib += 12) {
    ctx.beginPath();
    ctx.moveTo(x + rib, y + 8);
    ctx.lineTo(x + rib, y + TILE - 8);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x, y + TILE / 2);
  ctx.lineTo(x + TILE, y + TILE / 2);
  ctx.stroke();
}

function drawTower(ctx, x, y) {
  const cx = x + TILE / 2;
  ctx.strokeStyle = 'rgba(226,166,43,0.8)';
  ctx.lineWidth = 2;
  for (let ray = 0; ray < 8; ray += 1) {
    const a = (ray / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 14, y + 16 + Math.sin(a) * 14);
    ctx.lineTo(cx + Math.cos(a) * 24, y + 16 + Math.sin(a) * 24);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - 9, y + TILE - 6);
  ctx.lineTo(cx - 6, y + 20);
  ctx.lineTo(cx + 6, y + 20);
  ctx.lineTo(cx + 9, y + TILE - 6);
  ctx.closePath();
  ctx.fillStyle = INK.paper;
  ctx.fill();
  ctx.strokeStyle = INK.ink;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = INK.wrecker;
  ctx.fillRect(cx - 7, y + 30, 14, 5);
  ctx.fillRect(cx - 8, y + 42, 16, 5);
  ctx.beginPath();
  ctx.arc(cx, y + 16, 6, 0, Math.PI * 2);
  ctx.fillStyle = INK.lamp;
  ctx.fill();
  ctx.stroke();
}

function drawFeature(ctx, state, tile, x, y) {
  const depth = tileDepth(tile, state.tide);
  switch (tile.ch) {
    case ',':
    case ';': drawReeds(ctx, x, y, tile.col, tile.row, depth > 0); break;
    case '#': drawRocks(ctx, x, y, tile.col, tile.row); break;
    case '^': drawStipple(ctx, x, y, tile.col, tile.row); break;
    case '.':
    case '-': if (depth === 0) drawMud(ctx, x, y, tile.col, tile.row); break;
    case '=': drawQuay(ctx, x, y); break;
    case 'b': drawQuay(ctx, x, y); drawCrates(ctx, x, y); break;
    case 'H': drawShed(ctx, x, y); break;
    case 'W': drawWreck(ctx, x, y, tile, state); break;
    case 'T': drawQuay(ctx, x, y); drawTower(ctx, x, y); break;
    default: break;
  }
}

function drawEdges(ctx, state) {
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const tile = state.tiles[row][col];
      const wet = tileDepth(tile, state.tide) > 0 || tile.ch === 'W';
      for (const [dc, dr] of [[1, 0], [0, 1]]) {
        const nc = col + dc;
        const nr = row + dr;
        if (nc >= COLS || nr >= ROWS) continue;
        const other = state.tiles[nr][nc];
        const otherWet = tileDepth(other, state.tide) > 0 || other.ch === 'W';
        const { x, y } = tileOrigin(nc, nr);
        const x2 = dc ? x : x + TILE;
        const y2 = dc ? y + TILE : y;
        if (wet !== otherWet) {
          ctx.strokeStyle = INK.ink;
          ctx.lineWidth = 2.4;
          ctx.setLineDash([]);
        } else if (other.h !== tile.h) {
          ctx.strokeStyle = 'rgba(34,53,77,0.45)';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
        } else continue;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
  }
  ctx.setLineDash([]);
}

function drawSounding(ctx, x, y, depth) {
  ctx.fillStyle = 'rgba(34,53,77,0.7)';
  ctx.font = `italic 12px ${FONT.serif}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(String(depth), x + TILE - 5, y + TILE - 5);
}

function drawGridLabels(ctx) {
  ctx.fillStyle = INK.inkSoft;
  ctx.font = `11px ${FONT.serif}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let col = 0; col < COLS; col += 1) ctx.fillText(String.fromCharCode(65 + col), BOARD.x + col * TILE + TILE / 2, BOARD.y - 8);
  ctx.textAlign = 'right';
  for (let row = 0; row < ROWS; row += 1) ctx.fillText(String(row + 1), BOARD.x - 5, BOARD.y + row * TILE + TILE / 2);
}

export function drawBoard(ctx, state) {
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const tile = state.tiles[row][col];
      const { x, y } = tileOrigin(col, row);
      const depth = tileDepth(tile, state.tide);
      ctx.fillStyle = groundColour(tile, state.tide);
      ctx.fillRect(x, y, TILE, TILE);
      if (depth > 0 && tile.ch !== ',' && tile.ch !== ';') drawRipples(ctx, x, y, col, row, depth);
      drawFeature(ctx, state, tile, x, y);
      if (depth > 0) drawSounding(ctx, x, y, depth);
    }
  }
  ctx.strokeStyle = INK.inkFaint;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let col = 1; col < COLS; col += 1) {
    ctx.moveTo(BOARD.x + col * TILE + 0.5, BOARD.y);
    ctx.lineTo(BOARD.x + col * TILE + 0.5, BOARD.y + BOARD.height);
  }
  for (let row = 1; row < ROWS; row += 1) {
    ctx.moveTo(BOARD.x, BOARD.y + row * TILE + 0.5);
    ctx.lineTo(BOARD.x + BOARD.width, BOARD.y + row * TILE + 0.5);
  }
  ctx.stroke();
  drawEdges(ctx, state);
  ctx.strokeStyle = INK.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(BOARD.x - 0.5, BOARD.y - 0.5, BOARD.width + 1, BOARD.height + 1);
  ctx.lineWidth = 0.8;
  ctx.strokeRect(BOARD.x - 4.5, BOARD.y - 4.5, BOARD.width + 9, BOARD.height + 9);
  drawGridLabels(ctx);
}

/** Diagonal hatching on tiles the next tide turns into deep water: where not to be standing. */
export function drawFloodForecast(ctx, state, nextTide) {
  if (nextTide <= state.tide) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(36,71,110,0.26)';
  ctx.lineWidth = 1;
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const tile = state.tiles[row][col];
      if (tile.block || tileDepth(tile, state.tide) >= 2 || tileDepth(tile, nextTide) < 2) continue;
      const { x, y } = tileOrigin(col, row);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, TILE, TILE);
      ctx.clip();
      ctx.beginPath();
      for (let d = -TILE; d < TILE; d += 12) {
        ctx.moveTo(x + d, y + TILE);
        ctx.lineTo(x + d + TILE, y);
      }
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

/**
 * Outline a set of tiles (keys row*COLS+col) along its outer edge, with a light wash inside and,
 * when `dots` is set, a dot in each tile, so the region reads apart from the coastline's ink.
 */
export function drawRegion(ctx, keys, colour, wash, dashed, dots = false) {
  ctx.save();
  ctx.fillStyle = wash;
  for (const key of keys) {
    const { x, y } = tileOrigin(key % COLS, Math.floor(key / COLS));
    ctx.fillRect(x, y, TILE, TILE);
  }
  if (dots) {
    ctx.fillStyle = colour;
    for (const key of keys) {
      const { x, y } = tileOrigin(key % COLS, Math.floor(key / COLS));
      ctx.beginPath();
      ctx.arc(x + TILE / 2, y + TILE / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2.5;
  if (dashed) ctx.setLineDash([6, 4]);
  ctx.beginPath();
  for (const key of keys) {
    const col = key % COLS;
    const row = Math.floor(key / COLS);
    const { x, y } = tileOrigin(col, row);
    if (!keys.has(key - COLS) || row === 0) { ctx.moveTo(x, y + 1.5); ctx.lineTo(x + TILE, y + 1.5); }
    if (!keys.has(key + COLS) || row === ROWS - 1) { ctx.moveTo(x, y + TILE - 1.5); ctx.lineTo(x + TILE, y + TILE - 1.5); }
    if (col === 0 || !keys.has(key - 1)) { ctx.moveTo(x + 1.5, y); ctx.lineTo(x + 1.5, y + TILE); }
    if (col === COLS - 1 || !keys.has(key + 1)) { ctx.moveTo(x + TILE - 1.5, y); ctx.lineTo(x + TILE - 1.5, y + TILE); }
  }
  ctx.stroke();
  ctx.restore();
}

/** The path a move would take, as a dotted ink line with an arrowhead. */
export function drawPath(ctx, start, path, colour) {
  if (path.length === 0) return;
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  ctx.setLineDash([2, 6]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  const first = tileCentre(start.col, start.row);
  ctx.moveTo(first.x, first.y);
  for (const step of path) {
    const p = tileCentre(step.col, step.row);
    ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const end = tileCentre(path[path.length - 1].col, path[path.length - 1].row);
  const before = path.length > 1 ? tileCentre(path[path.length - 2].col, path[path.length - 2].row) : first;
  const angle = Math.atan2(end.y - before.y, end.x - before.x);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(end.x + Math.cos(angle) * 10, end.y + Math.sin(angle) * 10);
  ctx.lineTo(end.x + Math.cos(angle + 2.5) * 10, end.y + Math.sin(angle + 2.5) * 10);
  ctx.lineTo(end.x + Math.cos(angle - 2.5) * 10, end.y + Math.sin(angle - 2.5) * 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Corner brackets around a tile: a target you can hit, or the tile under the cursor. */
export function drawBrackets(ctx, col, row, colour, inset = 4) {
  const { x, y } = tileOrigin(col, row);
  const l = 12;
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  for (const [cx, cy, sx, sy] of [[x + inset, y + inset, 1, 1], [x + TILE - inset, y + inset, -1, 1], [x + inset, y + TILE - inset, 1, -1], [x + TILE - inset, y + TILE - inset, -1, -1]]) {
    ctx.moveTo(cx, cy + sy * l);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + sx * l, cy);
  }
  ctx.stroke();
  ctx.restore();
}
