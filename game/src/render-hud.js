// Everything around the chart: the turn-order track with the tide marker, the tide table, the
// active unit's card and its buttons, the shot preview with each factor of the hit chance, the
// tag over a targeted unit, and the log.
import { BOARD, FONT, INK, PANEL, ROUND_LIMIT, TIDE_NAMES, VIEW } from './config.js';
import { SIDE_WATCH, specOf } from './units.js';
import { drawUnitShape } from './render-units.js';
import { tideForRound } from './battle.js';
import { tileCentre } from './render-board.js';
import { tileDepth, tileLabel, coverOf } from './terrain.js';

export function text(ctx, value, x, y, { size = 14, colour = INK.ink, align = 'left', weight = '', italic = false, font = FONT.serif } = {}) {
  ctx.fillStyle = colour;
  ctx.font = `${italic ? 'italic ' : ''}${weight ? `${weight} ` : ''}${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

/** Wrap `value` to `width`, draw it, and return the y below the last line. */
export function wrapped(ctx, value, x, y, width, options = {}) {
  const size = options.size ?? 14;
  const lead = options.lead ?? size * 1.3;
  ctx.font = `${options.italic ? 'italic ' : ''}${size}px ${FONT.serif}`;
  let lineText = '';
  for (const word of value.split(' ')) {
    const trial = lineText ? `${lineText} ${word}` : word;
    if (ctx.measureText(trial).width > width && lineText) {
      text(ctx, lineText, x, y, options);
      y += lead;
      lineText = word;
    } else lineText = trial;
  }
  if (lineText) text(ctx, lineText, x, y, options);
  return y + lead;
}

function rule(ctx, x, y, width, heavy = false) {
  ctx.strokeStyle = heavy ? INK.ink : INK.inkSoft;
  ctx.lineWidth = heavy ? 1.5 : 0.8;
  ctx.beginPath();
  ctx.moveTo(x, y + 0.5);
  ctx.lineTo(x + width, y + 0.5);
  ctx.stroke();
}

function heading(ctx, label, x, y, width) {
  text(ctx, label.toUpperCase(), x, y, { size: 11, colour: INK.inkSoft, weight: 'bold' });
  rule(ctx, x, y + 5, width);
}

export function drawTopBar(ctx, state, track) {
  text(ctx, 'TIDEWRACK', BOARD.x, 34, { size: 26, weight: 'bold' });
  text(ctx, `${state.map.name} · round ${state.round} of ${ROUND_LIMIT}`, BOARD.x, 56, { size: 14, italic: true, colour: INK.inkSoft });
  const left = 300;
  const cell = 52;
  if (state.outcome) {
    text(ctx, `Battle over in round ${state.outcome.round}. ${state.outcome.winner === SIDE_WATCH ? 'Every wrecker routed.' : 'The wreckers hold the shore.'}`, left, 52, { size: 17, italic: true });
    return;
  }
  text(ctx, 'TURN ORDER', left, 16, { size: 10, colour: INK.inkSoft, weight: 'bold' });
  let x = left;
  for (const entry of track) {
    if (entry.tide !== undefined) {
      const rising = entry.tide > state.tide;
      ctx.fillStyle = INK.deep;
      ctx.fillRect(x, 22, 64, 50);
      ctx.strokeStyle = INK.ink;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, 22.5, 63, 49);
      text(ctx, `Round ${entry.round}`, x + 32, 38, { size: 11, align: 'center', weight: 'bold' });
      text(ctx, entry.tide === state.tide ? 'tide holds' : rising ? 'tide rises' : 'tide falls', x + 32, 52, { size: 11, align: 'center', italic: true });
      text(ctx, TIDE_NAMES[entry.tide].toLowerCase(), x + 32, 65, { size: 10, align: 'center' });
      x += 70;
      continue;
    }
    const unit = entry.unit;
    ctx.fillStyle = entry.current ? INK.lamp : unit.side === SIDE_WATCH ? INK.watchLight : INK.wreckerLight;
    if (entry.next) ctx.globalAlpha = 0.55;
    ctx.fillRect(x, 22, cell - 4, 50);
    ctx.strokeStyle = INK.ink;
    ctx.lineWidth = entry.current ? 2.5 : 0.8;
    ctx.strokeRect(x + 0.5, 22.5, cell - 5, 49);
    drawUnitShape(ctx, unit.kind, unit.side, x + (cell - 4) / 2, 45, 0.62);
    text(ctx, unit.name.split(' ').pop().slice(0, 7), x + (cell - 4) / 2, 68, { size: 9.5, align: 'center' });
    ctx.globalAlpha = 1;
    x += cell;
  }
}

/** The tide table: the level of every round, the current one marked, so the floods can be planned for. */
export function drawTideTable(ctx, state, x, y, width) {
  heading(ctx, 'Tide table', x, y, width);
  const top = y + 16;
  const height = 54;
  const step = width / ROUND_LIMIT;
  for (let round = 1; round <= ROUND_LIMIT; round += 1) {
    const level = tideForRound(state.map, round);
    const bar = 12 + level * 18;
    const bx = x + (round - 1) * step;
    ctx.fillStyle = round === state.round ? INK.watch : round < state.round ? 'rgba(134,174,189,0.45)' : INK.deep;
    ctx.fillRect(bx + 2, top + height - bar, step - 4, bar);
    text(ctx, String(round), bx + step / 2, top + height + 13, { size: 10, align: 'center', colour: round === state.round ? INK.ink : INK.inkSoft, weight: round === state.round ? 'bold' : '' });
  }
  rule(ctx, x, top + height, width, true);
  const next = tideForRound(state.map, state.round + 1);
  const change = next === state.tide ? 'holds' : next > state.tide ? 'rises' : 'falls';
  text(ctx, `${TIDE_NAMES[state.tide]} now; next round it ${change}.`, x, top + height + 32, { size: 13, italic: true });
  return top + height + 44;
}

function button(ctx, ui, x, y, width, label, key, enabled, active, action) {
  ctx.fillStyle = active ? INK.ink : enabled ? INK.paperDark : 'rgba(227,216,189,0.4)';
  ctx.fillRect(x, y, width, 28);
  ctx.strokeStyle = enabled ? INK.ink : INK.inkFaint;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, width - 1, 27);
  const colour = active ? INK.paper : enabled ? INK.ink : INK.inkSoft;
  text(ctx, key, x + 8, y + 19, { size: 11, colour, font: FONT.mono, weight: 'bold' });
  text(ctx, label, x + 14 + key.length * 7, y + 19, { size: 13, colour });
  if (enabled) ui.buttons.push({ x, y, width, height: 28, action });
}

export function drawUnitCard(ctx, state, unit, ui, x, y, width) {
  const spec = specOf(unit);
  heading(ctx, unit.side === SIDE_WATCH ? 'Your turn' : 'Wreckers moving', x, y, width);
  drawUnitShape(ctx, unit.kind, unit.side, x + 22, y + 46, 1);
  text(ctx, `${unit.name}`, x + 52, y + 36, { size: 19, weight: 'bold' });
  text(ctx, `${spec.title} · HP ${unit.hp}/${unit.maxHp} · move ${spec.move}${spec.boat ? ' (water)' : ''}`, x + 52, y + 54, { size: 12.5, colour: INK.inkSoft });
  const a = spec.attack;
  let cy = y + 80;
  text(ctx, `${a.name}: ${a.damage} dmg, range ${a.min === a.max ? a.min : `${a.min}–${a.max}`}, ${a.acc}% base`, x, cy, { size: 13 });
  cy += 18;
  const note = spec.ability ? `${spec.ability.name}: ${spec.ability.text}` : spec.passive ?? '';
  if (note) cy = wrapped(ctx, note, x, cy, width, { size: 12.5, italic: true, lead: 16 });
  if (unit.side !== SIDE_WATCH) return cy;
  cy += 2;
  const half = (width - 8) / 2;
  button(ctx, ui, x, cy, half, `Attack`, '1', !state.acted, ui.mode === 'attack', 'attack');
  if (spec.ability) button(ctx, ui, x + half + 8, cy, half, spec.ability.name, '2', !state.acted, ui.mode === 'ability', 'ability');
  cy += 34;
  button(ctx, ui, x, cy, half, 'Undo move', 'Esc', state.moved && !state.acted, false, 'undo');
  button(ctx, ui, x + half + 8, cy, half, 'End turn', 'Spc', true, false, 'end');
  return cy + 40;
}

/** The preview of the action under the cursor: the hit chance as a sum of its factors, or the tile. */
export function drawPreview(ctx, state, preview, x, y, width) {
  if (!preview) return y;
  if (preview.kind === 'attack') {
    const { attacker, target, odds } = preview;
    heading(ctx, `${attacker.name} → ${target.name}`, x, y, width);
    text(ctx, `${odds.chance}%`, x, y + 44, { size: 34, weight: 'bold', colour: odds.chance >= 60 ? INK.good : odds.chance >= 40 ? INK.ink : INK.bad });
    const after = Math.max(0, target.hp - odds.damage);
    text(ctx, `to hit · ${odds.damage} damage`, x + 86, y + 30, { size: 13 });
    text(ctx, after === 0 ? `HP ${target.hp} → 0: takes it down` : `HP ${target.hp} → ${after}`, x + 86, y + 47, { size: 13, weight: after === 0 ? 'bold' : '', colour: after === 0 ? INK.bad : INK.ink });
    let cy = y + 70;
    for (const factor of odds.factors) {
      const sign = factor === odds.factors[0] ? '' : factor.value >= 0 ? '+' : '−';
      text(ctx, factor.label, x, cy, { size: 12.5, colour: factor.value < 0 ? INK.bad : INK.ink });
      text(ctx, `${sign}${Math.abs(factor.value)}%`, x + width, cy, { size: 12.5, align: 'right', font: FONT.mono, colour: factor.value < 0 ? INK.bad : INK.ink });
      cy += 17;
    }
    return cy;
  }
  if (preview.kind === 'shove') {
    heading(ctx, `Shove ${preview.target.name}`, x, y, width);
    return wrapped(ctx, `${preview.target.name} is ${preview.outcome.text}. Always lands.`, x, y + 24, width, { size: 13 });
  }
  if (preview.kind === 'lantern') {
    heading(ctx, `Lantern on ${preview.target.name}`, x, y, width);
    let cy = wrapped(ctx, 'Its cover stops counting and every Watch attack on it gets +20% until it next acts.', x, y + 24, width, { size: 13 });
    for (const gain of preview.allies) {
      text(ctx, `${gain.name}'s attack from where they stand`, x, cy, { size: 13 });
      text(ctx, `${gain.before}% → ${gain.after}%`, x + width, cy, { size: 13, align: 'right', weight: 'bold', colour: INK.good, font: FONT.mono });
      cy += 18;
    }
    if (preview.allies.length === 0) cy = wrapped(ctx, 'No one else can reach it yet: move the Gunner or the Bosun up first.', x, cy, width, { size: 12.5, italic: true, colour: INK.inkSoft });
    return cy;
  }
  if (preview.kind === 'moveTo') {
    const { unit, tile, cost, shots, nextTide } = preview;
    heading(ctx, `Move ${unit.name} to ${String.fromCharCode(65 + tile.col)}${tile.row + 1} · ${cost} of ${specOf(unit).move} moves`, x, y, width);
    let cy = y + 24;
    const depthNext = tileDepth(tile, nextTide);
    const cover = coverOf(tile, state.tide);
    const notes = [tileLabel(tile, state.tide)];
    if (cover) notes.push(`${cover.name}: −${cover.value}% to shots at you`);
    if (!specOf(unit).boat && depthNext >= 2) notes.push('floods next round: you would be swept');
    cy = wrapped(ctx, notes.join(' · '), x, cy, width, { size: 12.5, colour: depthNext >= 2 && !specOf(unit).boat ? INK.bad : INK.ink, lead: 16 });
    if (shots.length === 0) return wrapped(ctx, 'No foe in reach from there.', x, cy, width, { size: 12.5, italic: true, colour: INK.inkSoft });
    for (const shot of shots.slice(0, 4)) {
      const after = Math.max(0, shot.target.hp - shot.odds.damage);
      text(ctx, `then ${specOf(unit).attack.name.toLowerCase()} ${shot.target.name}`, x, cy, { size: 13 });
      text(ctx, `${shot.odds.chance}% · HP ${shot.target.hp}→${after}`, x + width, cy, { size: 13, align: 'right', weight: 'bold', font: FONT.mono, colour: after === 0 ? INK.bad : INK.ink });
      cy += 18;
    }
    return cy;
  }
  if (preview.kind === 'tile') {
    const { tile, unit, nextTide } = preview;
    heading(ctx, `${String.fromCharCode(65 + tile.col)}${tile.row + 1} · ${tileLabel(tile, state.tide)}`, x, y, width);
    let cy = y + 24;
    if (!tile.block) {
      const now = tileDepth(tile, state.tide);
      const next = tileDepth(tile, nextTide);
      text(ctx, `Height ${tile.h} · water now ${now === 0 ? 'none' : now >= 2 ? `${now} (deep)` : '1 (wade)'} · next round ${next === 0 ? 'none' : next >= 2 ? `${next} (deep)` : '1 (wade)'}`, x, cy, { size: 12.5 });
      cy += 17;
      const cover = coverOf(tile, state.tide);
      text(ctx, cover ? `Cover: ${cover.name}, −${cover.value}% to shots at whoever stands here` : 'No cover here', x, cy, { size: 12.5, colour: INK.inkSoft });
      cy += 17;
    }
    if (unit) {
      const spec = specOf(unit);
      text(ctx, `${unit.name} (${spec.title}) · HP ${unit.hp}/${unit.maxHp} · ${spec.attack.name} range ${spec.attack.min}–${spec.attack.max}`, x, cy, { size: 12.5, weight: 'bold' });
      cy += 17;
    }
    return cy;
  }
  return y;
}

/** A small paper tag over the target on the board: chance, damage and what is left of its HP. */
export function drawTargetTag(ctx, target, odds) {
  const { x, y } = tileCentre(target.col, target.row);
  const label = `${odds.chance}% · −${odds.damage}`;
  ctx.font = `bold 13px ${FONT.serif}`;
  const width = ctx.measureText(label).width + 14;
  const top = y - 56;
  ctx.fillStyle = INK.paper;
  ctx.fillRect(x - width / 2, top, width, 22);
  ctx.strokeStyle = INK.ink;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x - width / 2 + 0.5, top + 0.5, width - 1, 21);
  text(ctx, label, x, top + 16, { size: 13, align: 'center', weight: 'bold', colour: odds.damage >= target.hp ? INK.bad : INK.ink });
}

export function drawLog(ctx, state) {
  const top = BOARD.y + BOARD.height + 16;
  rule(ctx, BOARD.x, top, BOARD.width, true);
  const lines = state.log.slice(-3);
  let y = top + 20;
  for (let index = 0; index < lines.length; index += 1) {
    const entry = lines[index];
    const fresh = index === lines.length - 1;
    const colour = entry.side === SIDE_WATCH ? INK.watch : entry.side ? INK.wrecker : INK.ink;
    ctx.globalAlpha = fresh ? 1 : 0.55 + index * 0.15;
    text(ctx, entry.text, BOARD.x, y, { size: 13.5, colour, weight: fresh ? 'bold' : '' });
    ctx.globalAlpha = 1;
    y += 18;
  }
  text(ctx, 'Click a tile to move, a foe to attack · 1 attack · 2 ability · Tab next target · Space end turn · Esc undo · F flood forecast · M charts', BOARD.x, top + 78, { size: 12, colour: INK.inkSoft, italic: true });
}

/** The objective and both forces, under the panel: who is left on each side, with their HP. */
export function drawForces(ctx, state, x, y, width) {
  const foes = state.units.filter((u) => u.side !== SIDE_WATCH);
  const left = foes.filter((u) => u.alive).length;
  text(ctx, `OBJECTIVE · ROUT THE WRECKERS · ${left} OF ${foes.length} LEFT`, x, y + 16, { size: 11, colour: INK.inkSoft, weight: 'bold' });
  for (const [row, side] of [[0, SIDE_WATCH], [1, 'wreckers']]) {
    const force = state.units.filter((u) => u.side === side);
    force.forEach((unit, index) => {
      const cx = x + 14 + index * Math.min(52, width / 7);
      const cy = y + 40 + row * 36;
      ctx.globalAlpha = unit.alive ? 1 : 0.3;
      drawUnitShape(ctx, unit.kind, unit.side, cx, cy, 0.5);
      text(ctx, unit.alive ? `${unit.hp}/${unit.maxHp}` : 'down', cx + 14, cy + 6, { size: 10.5, font: FONT.mono });
      ctx.globalAlpha = 1;
    });
  }
}

export function drawPanel(ctx, state, unit, ui, preview) {
  const { x, width } = PANEL;
  let y = PANEL.y + 4;
  y = drawTideTable(ctx, state, x, y, width);
  if (unit) y = drawUnitCard(ctx, state, unit, ui, x, y + 10, width);
  drawPreview(ctx, state, preview, x, y + 10, width);
  drawForces(ctx, state, x, PANEL.y + PANEL.height + 16, width);
}
