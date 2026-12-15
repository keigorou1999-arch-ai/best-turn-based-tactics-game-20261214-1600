// The screenshot scenes behind ?shot=. Each plays a real battle forward with the real rules, both
// sides steered by the AI (the Watch's version also uses the Lantern and the Shove the way a
// player would), until the moment the scene wants, then sets the cursor the way a player's would
// be. The same name always gives the same frame.
import { MAPS } from './maps.js';
import { SIDE_WATCH, SIDE_WRECKERS, specOf } from './units.js';
import { actActive, activeUnit, createBattle, endTurn, living, moveActive, moveOptions, startBattle, targetsFor, tideForRound } from './battle.js';
import { coverOf } from './terrain.js';
import { canReach, hitChance, shoveOutcome } from './combat.js';
import { autoPlan } from './ai.js';
import { createEffects } from './effects.js';

/** One whole turn for the active unit, as the AI (or the Watch's autopilot) would play it. */
export function autoTurn(state) {
  const unit = activeUnit(state);
  if (unit.side === SIDE_WATCH && unit.kind === 'keeper') {
    const lit = targetsFor(state, unit, 'ability').filter((t) => !t.marked);
    if (lit.length > 0) {
      actActive(state, 'ability', lit[0]);
      endTurn(state);
      return;
    }
  }
  if (unit.side === SIDE_WATCH && unit.kind === 'bosun') {
    const dunk = targetsFor(state, unit, 'ability').find((t) => shoveOutcome(state, unit, t).kind === 'dunk');
    if (dunk) {
      actActive(state, 'ability', dunk);
      endTurn(state);
      return;
    }
  }
  const plan = autoPlan(state, unit);
  if (plan.move) moveActive(state, plan.move.col, plan.move.row);
  if (plan.target) actActive(state, 'attack', plan.target);
  endTurn(state);
}

function playUntil(mapIndex, seed, done, limit = 400) {
  const state = createBattle(MAPS[mapIndex], seed);
  startBattle(state);
  for (let turn = 0; turn < limit && !state.outcome; turn += 1) {
    if (done(state)) return state;
    autoTurn(state);
  }
  return state;
}

function bestTarget(state, unit, mode) {
  const targets = targetsFor(state, unit, mode);
  if (mode !== 'attack') return targets[0] ?? null;
  return targets.sort((a, b) => hitChance(state, unit, b).chance - hitChance(state, unit, a).chance)[0] ?? null;
}

/** The tile in the unit's move range from which it could shoot the most foes: where a player would hover. */
function bestVantage(state, unit) {
  let best = null;
  for (const [key, node] of moveOptions(state)) {
    const count = state.units.filter((foe) => canReach(state, unit, foe, node, specOf(unit).attack)).length;
    if (count >= 2 && (!best || count > best.count)) best = { col: node.col, row: node.row, count, key };
  }
  return best;
}

function battleScene(state, mode, target) {
  return {
    screen: 'battle',
    battle: state,
    fx: createEffects(),
    ui: { mode, buttons: [], hoverMap: -1, forecast: true, cursor: target ? { col: target.col, row: target.row } : null },
  };
}

export function stageShot(name) {
  if (name === 'charts') return { screen: 'title' };
  if (name === 'victory') {
    // The win with the most of the Watch still standing, across every chart.
    let best = null;
    for (const mapIndex of [2, 0, 1]) {
      for (let seed = 1; seed < 30; seed += 1) {
        const state = playUntil(mapIndex, seed, () => false);
        if (!state.outcome || state.outcome.winner !== SIDE_WATCH) continue;
        const standing = living(state, SIDE_WATCH).length;
        if (!best || standing > living(best, SIDE_WATCH).length) best = state;
      }
    }
    return battleScene(best ?? playUntil(0, 1, () => false), 'move', null);
  }
  if (name === 'tide') {
    // The Keeper about to light a wrecker hiding in dry reeds, with the flood due next round.
    const hiddenFoe = (s) => {
      const unit = activeUnit(s);
      if (unit.kind !== 'keeper' || tideForRound(s.map, s.round + 1) <= s.tide) return null;
      return targetsFor(s, unit, 'ability').find((t) => coverOf(s.tiles[t.row][t.col], s.tide)) ?? null;
    };
    for (const mapIndex of [2, 0]) {
      for (let seed = 1; seed < 40; seed += 1) {
        const state = playUntil(mapIndex, seed, (s) => hiddenFoe(s) !== null);
        if (!state.outcome && hiddenFoe(state)) return battleScene(state, 'ability', hiddenFoe(state));
      }
    }
    const state = playUntil(1, 7, (s) => {
      const unit = activeUnit(s);
      return s.round >= 2 && unit.kind === 'keeper' && targetsFor(s, unit, 'ability').length > 0;
    });
    const keeper = activeUnit(state);
    return battleScene(state, 'ability', keeper ? bestTarget(state, keeper, 'ability') : null);
  }
  // The cover: the Gunner's turn at low water, mudflats bare, most of both forces still up and a
  // wrecker in range; failing that, a lantern-lit wrecker in range at any tide.
  const lowWaterShot = (s) => {
    const unit = activeUnit(s);
    return s.tide === 0 && unit.kind === 'gunner' && living(s, SIDE_WRECKERS).length >= 4 && living(s, SIDE_WATCH).length >= 3
      && targetsFor(s, unit, 'attack').length > 0;
  };
  for (const mapIndex of [0, 2, 1]) {
    for (let seed = 1; seed < 40; seed += 1) {
      const state = playUntil(mapIndex, seed, lowWaterShot);
      if (!state.outcome && lowWaterShot(state)) {
        const gunner = activeUnit(state);
        const tile = bestVantage(state, gunner);
        return battleScene(state, 'move', tile ?? bestTarget(state, gunner, 'attack'));
      }
    }
  }
  const litInRange = (s) => {
    const unit = activeUnit(s);
    return unit.kind === 'gunner' && living(s, SIDE_WRECKERS).length >= 4 && targetsFor(s, unit, 'attack').some((t) => t.marked);
  };
  for (let seed = 1; seed < 40; seed += 1) {
    const state = playUntil(0, seed, litInRange);
    if (!state.outcome && litInRange(state)) {
      const gunner = activeUnit(state);
      return battleScene(state, 'move', targetsFor(state, gunner, 'attack').find((t) => t.marked));
    }
  }
  const state = playUntil(0, 3, (s) => {
    const unit = activeUnit(s);
    return s.round >= 2 && unit.kind === 'gunner' && living(s, SIDE_WRECKERS).length >= 4 && targetsFor(s, unit, 'attack').length > 0;
  });
  const gunner = activeUnit(state);
  return battleScene(state, 'move', gunner ? bestTarget(state, gunner, 'attack') : null);
}
