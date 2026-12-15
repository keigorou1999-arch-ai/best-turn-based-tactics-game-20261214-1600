// Where a unit can go this turn. Walkers cross dry ground and wade shallows (2 points); boats
// float on any water. Allies can be passed through but not stopped on, except that a walker may
// end its move aboard an empty friendly skiff. Foes block.
import { COLS, ROWS } from './config.js';
import { boatCanFloat, walkerCanStand, walkerCost } from './terrain.js';
import { specOf } from './units.js';

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const keyOf = (col, row) => row * COLS + col;

export function inBounds(col, row) {
  return col >= 0 && row >= 0 && col < COLS && row < ROWS;
}

export function manhattan(a, b) {
  return Math.abs(a.col - b.col) + Math.abs(a.row - b.row);
}

/** The living unit standing on a tile; a passenger riding a skiff does not stand anywhere. */
export function unitAt(state, col, row) {
  return state.units.find((unit) => unit.alive && unit.carriedBy === null && unit.col === col && unit.row === row) ?? null;
}

function canBoard(walker, other) {
  return other.side === walker.side && specOf(other).boat && other.carrying === null;
}

/**
 * Every tile the unit can reach this turn from where it stands, as a Map of key to
 * { col, row, cost, prev, endable }: endable is false for a tile it may only pass through.
 */
export function reachable(state, unit, budget = specOf(unit).move) {
  const boat = specOf(unit).boat;
  const level = state.tide;
  const nodes = new Map();
  const start = { col: unit.col, row: unit.row, cost: 0, prev: null, endable: true };
  nodes.set(keyOf(unit.col, unit.row), start);
  const open = [start];
  while (open.length > 0) {
    open.sort((a, b) => a.cost - b.cost);
    const node = open.shift();
    if (node.boarding) continue;
    for (const [dc, dr] of STEPS) {
      const col = node.col + dc;
      const row = node.row + dr;
      if (!inBounds(col, row)) continue;
      const tile = state.tiles[row][col];
      const other = unitAt(state, col, row);
      if (other && other.id === unit.id) continue;
      let cost;
      let endable = true;
      let boarding = false;
      if (boat) {
        if (!boatCanFloat(tile, level)) continue;
        cost = node.cost + 1;
      } else if (other && canBoard(unit, other) && unit.carriedBy !== other.id) {
        cost = node.cost + 1;
        boarding = true;
      } else {
        if (!walkerCanStand(tile, level)) continue;
        cost = node.cost + walkerCost(tile, level);
      }
      if (other && !boarding) {
        if (other.side !== unit.side) continue;
        endable = false;
      }
      if (cost > budget) continue;
      const key = keyOf(col, row);
      const seen = nodes.get(key);
      if (seen && seen.cost <= cost) continue;
      const next = { col, row, cost, prev: node, endable, boarding };
      nodes.set(key, next);
      open.push(next);
    }
  }
  return nodes;
}

/** The tiles walked from the start to the node, the start excluded. */
export function pathTo(node) {
  const path = [];
  for (let step = node; step && step.prev; step = step.prev) path.unshift({ col: step.col, row: step.row });
  return path;
}

/**
 * Steps from every tile to the nearest of `goals` for a unit that moves like `unit`, ignoring
 * other units and movement budgets: the AI's sense of which way the fight is.
 */
export function distanceField(state, unit, goals) {
  const boat = specOf(unit).boat;
  const field = new Array(COLS * ROWS).fill(Infinity);
  const queue = [];
  for (const goal of goals) {
    field[keyOf(goal.col, goal.row)] = 0;
    queue.push(goal);
  }
  while (queue.length > 0) {
    const here = queue.shift();
    const base = field[keyOf(here.col, here.row)];
    for (const [dc, dr] of STEPS) {
      const col = here.col + dc;
      const row = here.row + dr;
      if (!inBounds(col, row)) continue;
      const tile = state.tiles[row][col];
      const ok = boat ? boatCanFloat(tile, state.tide) : walkerCanStand(tile, state.tide);
      if (!ok || field[keyOf(col, row)] <= base + 1) continue;
      field[keyOf(col, row)] = base + 1;
      queue.push({ col, row });
    }
  }
  return field;
}
