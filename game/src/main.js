// Boot, the loop and the player's controller. Two screens: the chart room (choose a map) and the
// battle. On the Watch's turns clicks and keys move, attack and use abilities; on the wreckers'
// turns the AI plans and the effects play its moves out before the next unit acts.
//
// ?shot=cover|tide|charts|victory stages that scene with the real rules and sets
// window.__shotReady once it is painted, for the screenshots.
import { BOARD, COLS, INK, ROWS, TILE, VIEW } from './config.js';
import { MAPS } from './maps.js';
import { SIDE_WATCH, SIDE_WRECKERS, specOf } from './units.js';
import {
  actActive, activeUnit, createBattle, endTurn, moveActive, moveOptions, startBattle, targetsFor, tideForRound, undoMove,
} from './battle.js';
import { canReach, hitChance, shoveOutcome } from './combat.js';
import { keyOf, manhattan, reachable, inBounds } from './pathing.js';
import { autoPlan } from './ai.js';
import { upcomingTrack } from './turnorder.js';
import { drawBoard, drawBrackets, drawFloodForecast, drawPath, drawRegion } from './render-board.js';
import { drawUnits } from './render-units.js';
import { drawLog, drawPanel, drawTargetTag, drawTopBar } from './render-hud.js';
import { drawOutcome, drawTitle } from './render-screens.js';
import { busy, createEffects, drawEffects, drawnPosition, playEvents, updateEffects } from './effects.js';
import { createInput, takeEvents } from './input.js';
import { soundFor, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

const AI_PAUSE = 0.35;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const view = { scale: 1, offsetX: 0, offsetY: 0 };
const input = createInput(canvas, view);

const game = {
  screen: 'title',
  battle: null,
  mapIndex: 0,
  fx: createEffects(),
  ui: { mode: 'move', buttons: [], hoverMap: -1, forecast: true, cursor: null, hover: null },
  aiTimer: 0,
};

function fit() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  view.scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  view.offsetX = (window.innerWidth - VIEW.width * view.scale) / 2;
  view.offsetY = (window.innerHeight - VIEW.height * view.scale) / 2;
  view.dpr = dpr;
}

function startMap(index) {
  game.mapIndex = index;
  game.battle = createBattle(MAPS[index], (Date.now() & 0xffff) + index);
  game.fx = createEffects();
  game.screen = 'battle';
  game.ui.mode = 'move';
  game.ui.cursor = null;
  playEvents(game.fx, startBattle(game.battle), soundFor);
}

function tileAt(x, y) {
  const col = Math.floor((x - BOARD.x) / TILE);
  const row = Math.floor((y - BOARD.y) / TILE);
  return inBounds(col, row) && x >= BOARD.x && y >= BOARD.y ? { col, row } : null;
}

function unitOn(state, tile) {
  if (!tile) return null;
  return state.units.find((unit) => unit.alive && unit.carriedBy === null && unit.col === tile.col && unit.row === tile.row) ?? null;
}

function playerTurn() {
  const state = game.battle;
  const unit = state && activeUnit(state);
  return Boolean(unit && unit.side === SIDE_WATCH && !state.outcome && !busy(game.fx));
}

function setMode(mode) {
  const unit = activeUnit(game.battle);
  if (mode === 'ability' && !specOf(unit).ability) return;
  game.ui.mode = game.ui.mode === mode ? 'move' : mode;
}

function play(events) {
  if (events) playEvents(game.fx, events, soundFor);
}

function act(mode, target) {
  play(actActive(game.battle, mode, target));
  game.ui.mode = 'move';
}

function clickTile(tile) {
  const state = game.battle;
  const unit = activeUnit(state);
  const target = unitOn(state, tile);
  if (game.ui.mode !== 'move') {
    if (target && targetsFor(state, unit, game.ui.mode).includes(target)) act(game.ui.mode, target);
    else game.ui.mode = 'move';
    return;
  }
  if (target && target.side !== SIDE_WATCH && !state.acted && targetsFor(state, unit, 'attack').includes(target)) {
    act('attack', target);
    return;
  }
  if (moveOptions(state).has(keyOf(tile.col, tile.row))) {
    play(moveActive(state, tile.col, tile.row));
    if (targetsFor(state, unit, 'attack').length > 0) game.ui.mode = 'attack';
  }
}

function runButton(action) {
  const state = game.battle;
  if (action.startsWith('map:')) startMap(Number(action.slice(4)));
  else if (action === 'attack' || action === 'ability') setMode(action);
  else if (action === 'undo') undoMove(state);
  else if (action === 'end') play(endTurn(state));
}

function handleBattleKey(key) {
  const state = game.battle;
  if (key === 'm') { game.screen = 'title'; return; }
  if (key === 'f') { game.ui.forecast = !game.ui.forecast; return; }
  if (state.outcome) {
    if (key === 'r') startMap(game.mapIndex);
    return;
  }
  if (!playerTurn()) return;
  const arrows = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
  if (arrows[key]) {
    const unit = activeUnit(state);
    const from = game.ui.cursor ?? { col: unit.col, row: unit.row };
    const next = { col: from.col + arrows[key][0], row: from.row + arrows[key][1] };
    if (inBounds(next.col, next.row)) game.ui.cursor = next;
    input.usedKeys = true;
    return;
  }
  if ((key === 'enter' || key === 'e') && game.ui.cursor) clickTile(game.ui.cursor);
  else if (key === '1') setMode('attack');
  else if (key === '2') setMode('ability');
  else if (key === ' ') play(endTurn(state));
  else if (key === 'escape') {
    if (game.ui.mode !== 'move') game.ui.mode = 'move';
    else undoMove(state);
  } else if (key === 'tab') cycleTarget();
}

/** Tab: put the cursor on the next unit the current mode can target. */
function cycleTarget() {
  const state = game.battle;
  const unit = activeUnit(state);
  const mode = game.ui.mode === 'move' ? 'attack' : game.ui.mode;
  const targets = targetsFor(state, unit, mode);
  if (targets.length === 0) return;
  game.ui.mode = mode;
  const at = targets.findIndex((t) => game.ui.cursor && t.col === game.ui.cursor.col && t.row === game.ui.cursor.row);
  const next = targets[(at + 1) % targets.length];
  game.ui.cursor = { col: next.col, row: next.row };
  input.usedKeys = true;
}

function handleInput() {
  for (const event of takeEvents(input)) {
    unlockAudio();
    if (event.type === 'key') {
      if (game.screen === 'title') {
        const index = Number(event.key) - 1;
        if (index >= 0 && index < MAPS.length) startMap(index);
      } else handleBattleKey(event.key);
      continue;
    }
    if (event.type === 'cancel') {
      if (game.screen === 'battle' && playerTurn()) handleBattleKey('escape');
      continue;
    }
    const button = game.ui.buttons.find((b) => event.x >= b.x && event.x <= b.x + b.width && event.y >= b.y && event.y <= b.y + b.height);
    if (button && (game.screen === 'title' || playerTurn())) {
      runButton(button.action);
      continue;
    }
    if (game.screen === 'battle' && playerTurn()) {
      const tile = tileAt(event.x, event.y);
      game.ui.cursor = null;
      if (tile) clickTile(tile);
    }
  }
}

/** Advance the battle when no one is waiting on the player: the AI's turns and auto-ending turns. */
function stepBattle(dt) {
  const state = game.battle;
  if (!state || state.outcome || busy(game.fx)) return;
  const unit = activeUnit(state);
  if (!unit) return;
  if (unit.side === SIDE_WRECKERS) {
    game.aiTimer += dt;
    if (game.aiTimer < AI_PAUSE) return;
    game.aiTimer = 0;
    const plan = autoPlan(state, unit);
    if (plan.move) play(moveActive(state, plan.move.col, plan.move.row));
    if (plan.target) play(actActive(state, 'attack', plan.target));
    play(endTurn(state));
    return;
  }
  const nothingLeft = state.moved && targetsFor(state, unit, 'attack').length === 0 && targetsFor(state, unit, 'ability').length === 0;
  if (state.acted || nothingLeft) {
    play(endTurn(state));
    game.ui.mode = 'move';
  }
}

/** What the cursor is over and what the active unit would do there, for the overlays and the panel. */
function previewAt(state, tile) {
  if (!tile) return null;
  const unit = activeUnit(state);
  const target = unitOn(state, tile);
  const nextTide = tideForRound(state.map, state.round + 1);
  if (unit && unit.side === SIDE_WATCH && target && target.side !== SIDE_WATCH) {
    const mode = game.ui.mode === 'move' ? 'attack' : game.ui.mode;
    if (targetsFor(state, unit, mode).includes(target)) {
      if (mode === 'attack') return { kind: 'attack', attacker: unit, target, odds: hitChance(state, unit, target, unit, !state.moved) };
      if (unit.kind === 'bosun') return { kind: 'shove', target, outcome: shoveOutcome(state, unit, target) };
      return { kind: 'lantern', target, allies: lanternGains(state, unit, target) };
    }
  }
  if (unit && unit.side === SIDE_WATCH && game.ui.mode === 'move') {
    const node = moveOptions(state).get(keyOf(tile.col, tile.row));
    if (node) return { kind: 'moveTo', unit, tile: state.tiles[tile.row][tile.col], cost: node.cost, shots: shotsFrom(state, unit, tile), nextTide };
  }
  return { kind: 'tile', tile: state.tiles[tile.row][tile.col], unit: target, nextTide };
}

/** Every foe the unit could attack after moving to `from`, with the odds it would have there. */
function shotsFrom(state, unit, from) {
  const shots = [];
  for (const foe of state.units) {
    if (!canReach(state, unit, foe, from, specOf(unit).attack)) continue;
    shots.push({ target: foe, odds: hitChance(state, unit, foe, from, false) });
  }
  return shots.sort((a, b) => b.odds.chance - a.odds.chance);
}

/** For each other Watch member who could hit `target` from where they stand: the chance now and once it is lit. */
function lanternGains(state, keeper, target) {
  const gains = [];
  for (const ally of state.units) {
    if (!ally.alive || ally.side !== SIDE_WATCH || ally.id === keeper.id || ally.carriedBy !== null) continue;
    if (!canReach(state, ally, target, ally, specOf(ally).attack)) continue;
    const before = hitChance(state, ally, target).chance;
    target.marked = true;
    const after = hitChance(state, ally, target).chance;
    target.marked = false;
    gains.push({ name: ally.name, before, after });
  }
  return gains;
}

/** The tiles a foe could strike next turn: where it can move, plus its attack's reach from there. */
function threatKeys(state, foe) {
  const keys = new Set();
  const attack = specOf(foe).attack;
  for (const node of reachable(state, foe).values()) {
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const d = manhattan(node, { col, row });
        if (d >= attack.min && d <= attack.max) keys.add(keyOf(col, row));
      }
    }
  }
  return keys;
}

function drawBattle() {
  const state = game.battle;
  const ui = game.ui;
  const unit = activeUnit(state);
  const hover = input.usedKeys ? ui.cursor : tileAt(input.x, input.y);
  const nextTide = tideForRound(state.map, state.round + 1);
  drawBoard(ctx, state);
  if (ui.forecast) drawFloodForecast(ctx, state, nextTide);
  const mine = unit && unit.side === SIDE_WATCH && !state.outcome;
  const hovered = unitOn(state, hover);
  if (mine && hovered && hovered.side === SIDE_WRECKERS && ui.mode === 'move' && !targetsFor(state, unit, 'attack').includes(hovered)) {
    drawRegion(ctx, threatKeys(state, hovered), INK.wrecker, 'rgba(156,59,36,0.07)', true);
  }
  if (mine && ui.mode === 'move' && !state.moved) {
    const options = moveOptions(state);
    drawRegion(ctx, new Set(options.keys()), INK.watch, 'rgba(36,71,110,0.13)', false, true);
    const node = hover && options.get(keyOf(hover.col, hover.row));
    if (node) {
      const path = [];
      for (let step = node; step && step.prev; step = step.prev) path.unshift({ col: step.col, row: step.row });
      drawPath(ctx, unit, path, INK.watch);
    }
  }
  if (mine && !state.acted) {
    const mode = ui.mode === 'ability' ? 'ability' : 'attack';
    if (ui.mode !== 'move') {
      const reach = mode === 'ability' ? specOf(unit).ability : specOf(unit).attack;
      const keys = new Set();
      for (let row = 0; row < ROWS; row += 1) for (let col = 0; col < COLS; col += 1) {
        const d = manhattan(unit, { col, row });
        if (d >= reach.min && d <= reach.max) keys.add(keyOf(col, row));
      }
      drawRegion(ctx, keys, mode === 'ability' ? INK.lamp : INK.wrecker, 'rgba(156,59,36,0.04)', true);
    }
    for (const target of targetsFor(state, unit, mode)) drawBrackets(ctx, target.col, target.row, mode === 'ability' ? INK.lamp : INK.wrecker);
  }
  if (hover) drawBrackets(ctx, hover.col, hover.row, INK.ink, 1);
  drawUnits(ctx, state, (u) => drawnPosition(game.fx, u), unit && !busy(game.fx) ? unit.id : null);
  drawEffects(ctx, game.fx);
  const preview = state.outcome || !hover ? null : previewAt(state, hover);
  if (preview && preview.kind === 'attack') drawTargetTag(ctx, preview.target, preview.odds);
  if (preview && preview.kind === 'moveTo') {
    for (const shot of preview.shots) {
      drawBrackets(ctx, shot.target.col, shot.target.row, INK.wrecker, 8);
      drawTargetTag(ctx, shot.target, shot.odds);
    }
  }
  drawTopBar(ctx, state, upcomingTrack(state, nextTide));
  drawPanel(ctx, state, unit, ui, preview);
  drawLog(ctx, state);
  if (state.outcome && !busy(game.fx)) drawOutcome(ctx, state);
}

function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = INK.paperDark;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.offsetX, view.dpr * view.offsetY);
  ctx.fillStyle = INK.paper;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  game.ui.buttons = [];
  if (game.screen === 'title') {
    const hot = game.ui.buttons;
    drawTitle(ctx, game.ui);
    game.ui.hoverMap = hot.findIndex((b) => input.x >= b.x && input.x <= b.x + b.width && input.y >= b.y && input.y <= b.y + b.height);
  } else drawBattle();
}

function announce() {
  const state = game.battle;
  const line = state && state.log.length > 0 ? state.log[state.log.length - 1].text : 'Tidewrack: choose a chart with 1, 2 or 3.';
  if (status.textContent !== line) status.textContent = line;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  handleInput();
  updateEffects(game.fx, dt);
  stepBattle(dt);
  draw();
  announce();
  requestAnimationFrame(frame);
}

fit();
window.addEventListener('resize', fit);
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  Object.assign(game, stageShot(shot));
  input.usedKeys = true;
  draw();
  requestAnimationFrame(() => {
    draw();
    window.__shotReady = true;
  });
} else requestAnimationFrame(frame);
