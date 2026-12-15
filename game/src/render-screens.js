// The two screens that are not the battle: the chart room (title and map choice, each map drawn
// small from its own rows) and the outcome over the board, with the battle's numbers.
import { COLS, FONT, INK, PANEL, ROWS, VIEW } from './config.js';
import { MAPS } from './maps.js';
import { TERRAIN, tileDepth } from './terrain.js';
import { tideForRound } from './battle.js';
import { SIDE_WATCH } from './units.js';
import { drawUnitShape } from './render-units.js';
import { text, wrapped } from './render-hud.js';

function miniChart(ctx, map, x, y, cell) {
  const level = tideForRound(map, 1);
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const ch = map.rows[row][col];
      const tile = { ...TERRAIN[ch], ch };
      const depth = tileDepth(tile, level);
      ctx.fillStyle = depth >= 3 ? INK.deeper : depth === 2 ? INK.deep : depth === 1 ? INK.shallow
        : tile.block ? '#6f5a45' : tile.cover ? '#a7a27a' : tile.h >= 3 ? INK.dune : tile.h === 2 ? INK.sand : INK.mud;
      ctx.fillRect(x + col * cell, y + row * cell, cell, cell);
    }
  }
  // The coastline at the opening tide, in ink, as on the battle chart.
  ctx.strokeStyle = INK.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  const wet = (col, row) => tileDepth({ ...TERRAIN[map.rows[row][col]] }, level) > 0;
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (col + 1 < COLS && wet(col, row) !== wet(col + 1, row)) { ctx.moveTo(x + (col + 1) * cell, y + row * cell); ctx.lineTo(x + (col + 1) * cell, y + (row + 1) * cell); }
      if (row + 1 < ROWS && wet(col, row) !== wet(col, row + 1)) { ctx.moveTo(x + col * cell, y + (row + 1) * cell); ctx.lineTo(x + (col + 1) * cell, y + (row + 1) * cell); }
    }
  }
  ctx.stroke();
  for (const [kind, col, row] of map.watch) dot(ctx, x + (col + 0.5) * cell, y + (row + 0.5) * cell, INK.watch, kind);
  for (const [kind, col, row] of map.wreckers) dot(ctx, x + (col + 0.5) * cell, y + (row + 0.5) * cell, INK.wrecker, kind);
  ctx.strokeStyle = INK.ink;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x - 0.5, y - 0.5, COLS * cell + 1, ROWS * cell + 1);
}

function dot(ctx, x, y, colour) {
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, Math.PI * 2);
  ctx.fillStyle = colour;
  ctx.fill();
}

export function drawTitle(ctx, ui) {
  text(ctx, 'TIDEWRACK', VIEW.width / 2, 92, { size: 58, weight: 'bold', align: 'center' });
  text(ctx, 'Tactics on a tidal chart. The sea moves every round; the wreckers do not wait for it.', VIEW.width / 2, 126, { size: 18, italic: true, align: 'center', colour: INK.inkSoft });
  const cell = 20;
  const cardWidth = COLS * cell;
  const gap = 46;
  const left = (VIEW.width - (cardWidth * 3 + gap * 2)) / 2;
  MAPS.forEach((map, index) => {
    const x = left + index * (cardWidth + gap);
    const y = 168;
    const hot = ui.hoverMap === index;
    if (hot) {
      ctx.fillStyle = INK.paperDark;
      ctx.fillRect(x - 12, y - 12, cardWidth + 24, 370);
    }
    text(ctx, `${index + 1}`, x, y + 18, { size: 22, weight: 'bold', font: FONT.mono });
    text(ctx, map.name, x + 26, y + 18, { size: 22, weight: 'bold' });
    text(ctx, `${map.difficulty} · starts at ${['low water', 'half tide', 'high water'][tideForRound(map, 1)]}`, x, y + 40, { size: 13, italic: true, colour: INK.inkSoft });
    miniChart(ctx, map, x, y + 54, cell);
    wrapped(ctx, map.brief, x, y + 54 + ROWS * cell + 24, cardWidth, { size: 14, lead: 18 });
    ui.buttons.push({ x: x - 12, y: y - 12, width: cardWidth + 24, height: 370, action: `map:${index}` });
  });
  const y = 580;
  ctx.strokeStyle = INK.ink;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(left, y);
  ctx.lineTo(VIEW.width - left, y);
  ctx.stroke();
  const roster = [['bosun', 'Hollis, Bosun', 'Shoves foes into deep water'], ['gunner', 'Wren, Gunner', 'Range 2–5, +15% if still'], ['keeper', 'Abel, Keeper', 'Lantern strips cover, +20%'], ['skiff', 'Petrel, Skiff', 'Rows any water, ferries one']];
  roster.forEach(([kind, name, line], index) => {
    const x = left + index * 222;
    drawUnitShape(ctx, kind, SIDE_WATCH, x + 22, y + 46, 1);
    text(ctx, name, x + 52, y + 40, { size: 15, weight: 'bold' });
    text(ctx, line, x + 52, y + 58, { size: 13, colour: INK.inkSoft });
  });
  wrapped(ctx, 'Each round the tide steps low → half → high → half. Mud you walked on floods; whoever is left standing in deep water is swept off for 3 damage. Reeds hide nobody once they are under water. Read the tide table, then choose where to fight.', left, y + 104, VIEW.width - left * 2, { size: 15, lead: 20 });
  text(ctx, 'Press 1, 2 or 3, or click a chart, to sail.', VIEW.width / 2, 772, { size: 15, align: 'center', italic: true });
}

/** The battle's result, in the panel beside the chart so the final positions stay in view. */
export function drawOutcome(ctx, state) {
  const won = state.outcome.winner === SIDE_WATCH;
  const width = PANEL.width;
  const height = 330;
  const x = PANEL.x;
  const y = PANEL.y + 150;
  ctx.fillStyle = INK.paper;
  ctx.fillRect(x, y, width, height);
  ctx.strokeStyle = INK.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
  ctx.lineWidth = 0.8;
  ctx.strokeRect(x + 6.5, y + 6.5, width - 13, height - 13);
  text(ctx, won ? 'THE LIGHT HOLDS' : 'THE LIGHT IS LOST', x + width / 2, y + 50, { size: 28, weight: 'bold', align: 'center', colour: won ? INK.watch : INK.wrecker });
  const below = wrapped(ctx, state.outcome.text, x + 24, y + 80, width - 48, { size: 14.5, italic: true, lead: 19 });
  const watch = state.stats.watch;
  const rows = [
    ['Rounds fought', `${state.outcome.round}`],
    ['Watch shots that hit', `${watch.hits} of ${watch.shots}`],
    ['Damage dealt / taken', `${watch.damage} / ${state.stats.wreckers.damage}`],
    ['Watch lost / wreckers routed', `${watch.lost} / ${state.stats.wreckers.lost}`],
    ['Swept by the tide', `${state.stats.swept}`],
  ];
  let cy = below + 8;
  for (const [label, value] of rows) {
    text(ctx, label, x + 24, cy, { size: 14 });
    text(ctx, value, x + width - 24, cy, { size: 14, align: 'right', weight: 'bold', font: FONT.mono });
    cy += 22;
  }
  text(ctx, 'R  fight this chart again', x + 24, y + height - 42, { size: 13.5, italic: true });
  text(ctx, 'M  back to the chart room', x + 24, y + height - 22, { size: 13.5, italic: true });
}
