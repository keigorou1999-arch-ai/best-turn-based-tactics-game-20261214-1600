// Hit chances and what attacks and abilities do. Every chance is a list of named factors, so the
// preview can show the sum before the shot and the log can say which factor made it miss.
import { HIT_MAX, HIT_MIN, SWEPT_DAMAGE } from './config.js';
import { coverOf, tileDepth, walkerCanStand, boatCanFloat } from './terrain.js';
import { hasLineOfSight } from './sightline.js';
import { inBounds, manhattan, unitAt } from './pathing.js';
import { rollPercent } from './random.js';
import { specOf } from './units.js';
import { damageUnit, sweepUnit, logLine } from './battle.js';

const LANTERN_BONUS = 20;
const STEADY_BONUS = 15;
const HIGH_GROUND_BONUS = 10;
const RANGE_PENALTY = 8;

/** Can `attacker`, standing at `from`, reach `target` with this kind of action (attack or ability)? */
export function canReach(state, attacker, target, from, reach) {
  if (!target.alive || target.carriedBy !== null || target.side === attacker.side) return false;
  const distance = manhattan(from, target);
  if (distance < reach.min || distance > reach.max) return false;
  return distance <= 1 || hasLineOfSight(state, from, target);
}

/**
 * The chance `attacker` hits `target` from `from`, as { chance, factors, damage }. `still` says
 * whether the attacker has not moved this turn (the Gunner's Steady).
 */
export function hitChance(state, attacker, target, from = attacker, still = true) {
  const spec = specOf(attacker);
  const attack = spec.attack;
  const distance = manhattan(from, target);
  const fromTile = state.tiles[from.row][from.col];
  const targetTile = state.tiles[target.row][target.col];
  const factors = [{ label: attack.name, value: attack.acc }];
  const ranged = distance > 1;
  if (ranged) {
    const cover = coverOf(targetTile, state.tide);
    if (cover && target.marked) factors.push({ label: `${cover.name} lit up by the lantern`, value: 0 });
    else if (cover) factors.push({ label: `target in ${cover.name}`, value: -cover.value });
    if (attack.optimal && distance > attack.optimal) {
      factors.push({ label: `long range (${distance} tiles)`, value: -RANGE_PENALTY * (distance - attack.optimal) });
    }
    if (fromTile.h > targetTile.h && tileDepth(fromTile, state.tide) === 0 && attacker.carriedBy === null) {
      factors.push({ label: 'firing from higher ground', value: HIGH_GROUND_BONUS });
    }
    if (!specOf(target).boat && tileDepth(targetTile, state.tide) === 1) {
      factors.push({ label: 'target wading, no cover', value: 10 });
    }
  }
  if (target.marked) factors.push({ label: 'target lit by the lantern', value: LANTERN_BONUS });
  if (attacker.kind === 'gunner' && still && attacker.carriedBy === null) {
    factors.push({ label: 'steady: has not moved', value: STEADY_BONUS });
  }
  if (attacker.carriedBy !== null) factors.push({ label: 'firing from a rocking boat', value: -10 });
  else if (!spec.boat && tileDepth(fromTile, state.tide) === 1) factors.push({ label: 'attacker wading', value: -15 });
  const sum = factors.reduce((total, factor) => total + factor.value, 0);
  const chance = Math.max(HIT_MIN, Math.min(HIT_MAX, sum));
  return { chance, factors, damage: attack.damage };
}

/** The factor that cost the most: what the log blames for a miss. */
export function worstFactor(factors) {
  let worst = null;
  for (const factor of factors.slice(1)) if (factor.value < 0 && (!worst || factor.value < worst.value)) worst = factor;
  return worst;
}

export function resolveAttack(state, attacker, target, events) {
  const odds = hitChance(state, attacker, target, attacker, !state.moved);
  const roll = rollPercent(state.random);
  const hit = roll <= odds.chance;
  const attack = specOf(attacker).attack;
  state.stats[attacker.side].shots += 1;
  events.push({ type: 'attack', attacker, target, hit, chance: odds.chance, roll, ranged: attack.max > 1 && manhattan(attacker, target) > 1 });
  if (hit) {
    state.stats[attacker.side].hits += 1;
    logLine(state, `${attacker.name} → ${target.name}: ${odds.chance}%, rolled ${roll}. Hit for ${odds.damage}.`, attacker.side);
    damageUnit(state, target, odds.damage, events);
  } else {
    const worst = worstFactor(odds.factors);
    const why = worst ? `${worst.label} ${worst.value}%` : `no excuse, needed ${odds.chance} or less`;
    logLine(state, `${attacker.name} → ${target.name}: ${odds.chance}%, rolled ${roll}. Miss — ${why}.`, attacker.side);
    events.push({ type: 'miss', target, reason: worst ? worst.label : 'bad luck' });
  }
}

/** Where a shove would send `target`, and what would happen there, for the preview and the move. */
export function shoveOutcome(state, bosun, target) {
  const col = target.col + Math.sign(target.col - bosun.col);
  const row = target.row + Math.sign(target.row - bosun.row);
  const boat = specOf(target).boat;
  if (!inBounds(col, row) || state.tiles[row][col].block || unitAt(state, col, row)) {
    return { col: target.col, row: target.row, kind: 'slam', damage: 2, text: 'slams into the obstacle: 2 damage' };
  }
  const tile = state.tiles[row][col];
  if (!boat && !walkerCanStand(tile, state.tide)) {
    return { col, row, kind: 'dunk', damage: SWEPT_DAMAGE, text: `into deep water: ${SWEPT_DAMAGE} damage, loses next turn` };
  }
  if (boat && !boatCanFloat(tile, state.tide)) {
    return { col, row, kind: 'aground', damage: 2, text: 'driven aground: 2 damage' };
  }
  return { col, row, kind: 'push', damage: 1, text: 'pushed back: 1 damage' };
}

export function resolveShove(state, bosun, target, events) {
  const outcome = shoveOutcome(state, bosun, target);
  events.push({ type: 'shove', attacker: bosun, target, from: { col: target.col, row: target.row }, to: { col: outcome.col, row: outcome.row } });
  logLine(state, `${bosun.name} shoves ${target.name}: ${outcome.text}.`, bosun.side);
  if (outcome.kind === 'dunk') {
    target.col = outcome.col;
    target.row = outcome.row;
    target.stunned = true;
    sweepUnit(state, target, events, 'dunked');
    return;
  }
  if (outcome.kind !== 'slam') {
    target.col = outcome.col;
    target.row = outcome.row;
  }
  damageUnit(state, target, outcome.damage, events);
}

export function resolveLantern(state, keeper, target, events) {
  target.marked = true;
  events.push({ type: 'lantern', attacker: keeper, target });
  logLine(state, `${keeper.name} lights ${target.name} with the lantern: its cover is gone, +20% to hit it.`, keeper.side);
}
