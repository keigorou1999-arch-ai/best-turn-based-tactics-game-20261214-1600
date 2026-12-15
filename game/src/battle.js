// The battle's rules state: the chart, the units, the round, the tide, whose turn it is, and the
// moves that change them. Every change returns events the screen animates and the log reads.
import { COLS, ROUND_LIMIT, ROWS, SWEPT_DAMAGE, TIDE_CYCLE, TIDE_NAMES } from './config.js';
import { TERRAIN, boatCanFloat, tileDepth, walkerCanStand } from './terrain.js';
import { CLASSES, SIDE_WATCH, SIDE_WRECKERS, createUnit, resetUnitIds, specOf } from './units.js';
import { createRandom } from './random.js';
import { roundOrder } from './turnorder.js';
import { keyOf, pathTo, reachable, unitAt } from './pathing.js';
import { canReach, resolveAttack, resolveLantern, resolveShove } from './combat.js';

export function tideForRound(map, round) {
  return TIDE_CYCLE[(round - 1 + map.tidePhase) % TIDE_CYCLE.length];
}

export function createBattle(map, seed) {
  if (map.rows.length !== ROWS || map.rows.some((line) => line.length !== COLS)) throw new Error(`map ${map.id} is not ${COLS}x${ROWS}`);
  resetUnitIds();
  const tiles = map.rows.map((line, row) => [...line].map((ch, col) => ({ ch, col, row, ...TERRAIN[ch] })));
  const units = [
    ...map.watch.map(([kind, col, row]) => createUnit(kind, col, row)),
    ...map.wreckers.map(([kind, col, row]) => createUnit(kind, col, row)),
  ];
  return {
    map,
    tiles,
    units,
    round: 0,
    tide: tideForRound(map, 1),
    order: [],
    turn: -1,
    active: null,
    moved: false,
    acted: false,
    undo: null,
    log: [],
    random: createRandom(seed),
    outcome: null,
    stats: {
      [SIDE_WATCH]: { shots: 0, hits: 0, damage: 0, lost: 0 },
      [SIDE_WRECKERS]: { shots: 0, hits: 0, damage: 0, lost: 0 },
      swept: 0,
    },
  };
}

export function logLine(state, text, side = null) {
  state.log.push({ text, side, round: state.round });
  if (state.log.length > 60) state.log.shift();
}

export function unitById(state, id) {
  return state.units.find((unit) => unit.id === id) ?? null;
}

export function activeUnit(state) {
  return state.active === null ? null : unitById(state, state.active);
}

export function living(state, side) {
  return state.units.filter((unit) => unit.alive && unit.side === side);
}

/** Begin the battle: round 1 and the first unit's turn. */
export function startBattle(state) {
  const events = [];
  logLine(state, `${state.map.name}. ${TIDE_NAMES[state.tide]}. Rout the wreckers before round ${ROUND_LIMIT} ends.`);
  startRound(state, events);
  return events;
}

function startRound(state, events) {
  state.round += 1;
  if (state.round > ROUND_LIMIT) {
    finish(state, SIDE_WRECKERS, `The flood tide of round ${ROUND_LIMIT} carried the wreckers off with the cargo.`, events);
    return;
  }
  const before = state.tide;
  state.tide = tideForRound(state.map, state.round);
  if (state.round > 1 && before !== state.tide) {
    const rising = state.tide > before;
    events.push({ type: 'tide', level: state.tide, rising });
    logLine(state, `Round ${state.round}: the tide ${rising ? 'rises' : 'falls'} to ${TIDE_NAMES[state.tide].toLowerCase()}.`);
    applyTide(state, events);
    if (state.outcome) return;
  } else if (state.round > 1) {
    logLine(state, `Round ${state.round}.`);
  }
  state.order = roundOrder(state.units);
  state.turn = -1;
  advanceTurn(state, events);
}

/** The sea's turn: walkers left in deep water are swept to the nearest footing; boats on dry sand run aground. */
function applyTide(state, events) {
  for (const unit of state.units) {
    if (!unit.alive || unit.carriedBy !== null) continue;
    const tile = state.tiles[unit.row][unit.col];
    if (specOf(unit).boat) {
      if (!boatCanFloat(tile, state.tide)) {
        logLine(state, `${unit.name} runs aground on the ${tile.name.toLowerCase()}.`, unit.side);
        events.push({ type: 'aground', target: unit });
      }
    } else if (tileDepth(tile, state.tide) >= 2) {
      sweepUnit(state, unit, events, 'swept');
    }
  }
  checkOutcome(state, events);
}

/** Deep water takes a walker: damage, then it is washed onto the nearest free footing. */
export function sweepUnit(state, unit, events, why) {
  state.stats.swept += 1;
  const from = { col: unit.col, row: unit.row };
  if (why === 'swept') logLine(state, `${unit.name} is caught by the tide: ${SWEPT_DAMAGE} damage.`, unit.side);
  damageUnit(state, unit, SWEPT_DAMAGE, events);
  if (!unit.alive) return;
  const landing = nearestFooting(state, unit);
  if (landing) {
    unit.col = landing.col;
    unit.row = landing.row;
  }
  events.push({ type: 'swept', target: unit, from, to: { col: unit.col, row: unit.row } });
}

function nearestFooting(state, unit) {
  let best = null;
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (!walkerCanStand(state.tiles[row][col], state.tide)) continue;
      const other = unitAt(state, col, row);
      if (other && other.id !== unit.id) continue;
      const distance = Math.abs(col - unit.col) + Math.abs(row - unit.row);
      if (!best || distance < best.distance) best = { col, row, distance };
    }
  }
  return best;
}

export function damageUnit(state, unit, amount, events) {
  const dealt = Math.min(unit.hp, amount);
  unit.hp -= dealt;
  const foe = unit.side === SIDE_WATCH ? SIDE_WRECKERS : SIDE_WATCH;
  state.stats[foe].damage += dealt;
  events.push({ type: 'damage', target: unit, amount: dealt });
  if (unit.hp > 0) return;
  unit.alive = false;
  state.stats[unit.side].lost += 1;
  events.push({ type: 'down', target: unit });
  logLine(state, `${unit.name} is down.`, unit.side);
  if (unit.carrying !== null) {
    const rider = unitById(state, unit.carrying);
    unit.carrying = null;
    rider.carriedBy = null;
    rider.col = unit.col;
    rider.row = unit.row;
    logLine(state, `${rider.name} is thrown into the water.`, rider.side);
    sweepUnit(state, rider, events, 'thrown');
  }
}

function finish(state, winner, text, events) {
  if (state.outcome) return;
  state.round = Math.min(state.round, ROUND_LIMIT);
  state.outcome = { winner, text, round: state.round };
  state.active = null;
  logLine(state, text);
  events.push({ type: 'outcome', winner });
}

export function checkOutcome(state, events) {
  if (state.outcome) return;
  if (living(state, SIDE_WRECKERS).length === 0) finish(state, SIDE_WATCH, `The wreckers are routed in round ${state.round}. The Calder Light burns on.`, events);
  else if (living(state, SIDE_WATCH).length === 0) finish(state, SIDE_WRECKERS, 'The Watch is lost. The false lights are lit on Sallow Point.', events);
}

function advanceTurn(state, events) {
  while (!state.outcome) {
    state.turn += 1;
    if (state.turn >= state.order.length) {
      startRound(state, events);
      return;
    }
    const unit = unitById(state, state.order[state.turn]);
    if (!unit || !unit.alive) continue;
    unit.marked = false;
    if (unit.stunned) {
      unit.stunned = false;
      logLine(state, `${unit.name} is still coughing up seawater and loses the turn.`, unit.side);
      events.push({ type: 'stunned', target: unit });
      continue;
    }
    state.active = unit.id;
    state.moved = false;
    state.acted = false;
    state.undo = null;
    events.push({ type: 'turn', unit });
    return;
  }
}

export function endTurn(state) {
  const events = [];
  if (state.outcome) return events;
  checkOutcome(state, events);
  advanceTurn(state, events);
  return events;
}

/** The tiles the active unit could end a move on, for the overlay and for clicks. */
export function moveOptions(state) {
  const unit = activeUnit(state);
  if (!unit || state.moved || state.acted) return new Map();
  const nodes = reachable(state, unit);
  for (const [key, node] of nodes) if (!node.endable || node.cost === 0) nodes.delete(key);
  return nodes;
}

export function moveActive(state, col, row) {
  const unit = activeUnit(state);
  const node = moveOptions(state).get(keyOf(col, row));
  if (!unit || !node) return null;
  const events = [];
  const path = pathTo(node);
  const from = { col: unit.col, row: unit.row };
  state.undo = { col: unit.col, row: unit.row, carriedBy: unit.carriedBy, rider: unit.carrying };
  if (unit.carriedBy !== null) {
    unitById(state, unit.carriedBy).carrying = null;
    unit.carriedBy = null;
  }
  if (node.boarding) {
    const skiff = unitAt(state, col, row);
    skiff.carrying = unit.id;
    unit.carriedBy = skiff.id;
    logLine(state, `${unit.name} climbs aboard the ${skiff.name}.`, unit.side);
  }
  unit.col = col;
  unit.row = row;
  if (unit.carrying !== null) {
    const rider = unitById(state, unit.carrying);
    rider.col = col;
    rider.row = row;
  }
  state.moved = true;
  events.push({ type: 'move', unit, path, from });
  return events;
}

/** Take back the active unit's move, if it has not acted since. */
export function undoMove(state) {
  const unit = activeUnit(state);
  if (!unit || !state.moved || state.acted || !state.undo) return false;
  const back = state.undo;
  if (unit.carriedBy !== null) unitById(state, unit.carriedBy).carrying = null;
  unit.col = back.col;
  unit.row = back.row;
  unit.carriedBy = back.carriedBy;
  if (back.carriedBy !== null) unitById(state, back.carriedBy).carrying = unit.id;
  if (back.rider !== null) {
    const rider = unitById(state, back.rider);
    rider.col = back.col;
    rider.row = back.row;
  }
  state.moved = false;
  state.undo = null;
  return true;
}

/** What the active unit's action `mode` (attack or ability) can reach from where it stands. */
export function actionReach(unit, mode) {
  const spec = CLASSES[unit.kind];
  return mode === 'ability' ? spec.ability : spec.attack;
}

export function targetsFor(state, unit, mode) {
  const reach = actionReach(unit, mode);
  if (!reach) return [];
  return state.units.filter((target) => canReach(state, unit, target, unit, reach));
}

/** The active unit attacks or uses its ability on `target`; its turn then ends. */
export function actActive(state, mode, target) {
  const unit = activeUnit(state);
  if (!unit || state.acted || !targetsFor(state, unit, mode).includes(target)) return null;
  const events = [];
  state.acted = true;
  if (mode === 'attack') resolveAttack(state, unit, target, events);
  else if (unit.kind === 'bosun') resolveShove(state, unit, target, events);
  else if (unit.kind === 'keeper') resolveLantern(state, unit, target, events);
  checkOutcome(state, events);
  return events;
}
