// The wreckers' captain. For the active unit it scores every tile it can reach and every attack
// from there (expected damage, a kill, cover, not being left in water the next tide will make
// deep) and returns the best plan; with nothing in reach it closes on the nearest foe by the
// distance it can actually walk or row. autoPlan also plays the Watch for the screenshot scenes.
import { coverOf, tileDepth } from './terrain.js';
import { canReach, hitChance } from './combat.js';
import { distanceField, keyOf, manhattan, reachable } from './pathing.js';
import { specOf } from './units.js';
import { tideForRound } from './battle.js';

const KILL_BONUS = 6;
const DROWN_RISK = 5;

function tileSafety(state, unit, col, row, nextTide) {
  const tile = state.tiles[row][col];
  let score = 0;
  const cover = coverOf(tile, state.tide);
  if (cover) score += cover.value / 25;
  if (!specOf(unit).boat) {
    if (tileDepth(tile, nextTide) >= 2) score -= DROWN_RISK;
    if (tileDepth(tile, state.tide) === 1) score -= 1;
  }
  return score;
}

/** The plan { move: {col,row} | null, target: unit | null } for `unit` this turn. */
export function autoPlan(state, unit) {
  const foes = state.units.filter((other) => other.alive && other.side !== unit.side && other.carriedBy === null);
  const spec = specOf(unit);
  const nodes = reachable(state, unit);
  const nextTide = tideForRound(state.map, state.round + 1);
  const field = distanceField(state, unit, foes);
  const wantsRange = spec.attack.max > 1 ? spec.attack.optimal ?? spec.attack.max : 1;
  let best = { score: -Infinity, move: null, target: null };
  for (const node of nodes.values()) {
    if (!node.endable || node.boarding) continue;
    const from = { col: node.col, row: node.row };
    const still = node.cost === 0;
    const safety = tileSafety(state, unit, node.col, node.row, nextTide);
    let attackScore = 0;
    let target = null;
    for (const foe of foes) {
      if (!canReach(state, unit, foe, from, spec.attack)) continue;
      const odds = hitChance(state, unit, foe, from, still);
      const p = odds.chance / 100;
      const value = p * Math.min(odds.damage, foe.hp) + (odds.damage >= foe.hp ? KILL_BONUS * p : 0) + (foe.marked ? 0 : 0);
      if (value > attackScore) {
        attackScore = value;
        target = foe;
      }
    }
    let approach = 0;
    if (!target) {
      const steps = field[keyOf(node.col, node.row)];
      const nearest = Math.min(...foes.map((foe) => manhattan(from, foe)));
      const gap = Number.isFinite(steps) ? steps : nearest + 4;
      approach = -Math.abs(gap - wantsRange) * 0.6;
    }
    const score = (target ? 10 + attackScore * 2 : approach) + safety - (still ? 0 : 0.01);
    if (score > best.score) best = { score, move: still ? null : from, target };
  }
  return best;
}
