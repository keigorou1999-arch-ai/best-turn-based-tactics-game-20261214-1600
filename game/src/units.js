// The two forces: the Calder Light's Watch (the player) and the wreckers of Sallow Point.
// Each class is its stats, its attack and, for the Watch, one ability.

export const SIDE_WATCH = 'watch';
export const SIDE_WRECKERS = 'wreckers';

export const CLASSES = {
  bosun: {
    side: SIDE_WATCH, title: 'Bosun', name: 'Hollis', hp: 12, move: 4, init: 4, boat: false,
    attack: { name: 'Gaff hook', min: 1, max: 1, damage: 4, acc: 90 },
    ability: { id: 'shove', name: 'Shove', key: '2', min: 1, max: 1, text: 'Push an adjacent foe one tile. Into deep water: 3 damage and it loses its next turn.' },
  },
  gunner: {
    side: SIDE_WATCH, title: 'Gunner', name: 'Wren', hp: 7, move: 3, init: 3, boat: false,
    attack: { name: 'Long rifle', min: 2, max: 5, optimal: 3, damage: 5, acc: 75 },
    passive: 'Steady: +15% to hit if Wren has not moved this turn.',
  },
  keeper: {
    side: SIDE_WATCH, title: 'Keeper', name: 'Abel', hp: 8, move: 3, init: 6, boat: false,
    attack: { name: 'Lantern pole', min: 1, max: 1, damage: 2, acc: 85 },
    ability: { id: 'lantern', name: 'Lantern', key: '2', min: 1, max: 4, text: 'Light a foe within 4: its cover counts for nothing and the Watch gets +20% to hit it until its own turn.' },
  },
  skiff: {
    side: SIDE_WATCH, title: 'Skiff', name: 'Petrel', hp: 9, move: 5, init: 5, boat: true,
    attack: { name: 'Boathook', min: 1, max: 1, damage: 3, acc: 80 },
    passive: 'Floats on any water. A Watch member who steps aboard rides along and can step off on a later turn.',
  },
  wrecker: {
    side: SIDE_WRECKERS, title: 'Wrecker', name: 'Wrecker', hp: 7, move: 4, init: 5, boat: false,
    attack: { name: 'Crowbar', min: 1, max: 1, damage: 3, acc: 80 },
  },
  longarm: {
    side: SIDE_WRECKERS, title: 'Longarm', name: 'Longarm', hp: 5, move: 3, init: 4, boat: false,
    attack: { name: 'Fowling piece', min: 2, max: 4, optimal: 3, damage: 3, acc: 65 },
  },
  lugger: {
    side: SIDE_WRECKERS, title: 'Lugger', name: 'Lugger', hp: 8, move: 5, init: 6, boat: true,
    attack: { name: 'Ram', min: 1, max: 1, damage: 3, acc: 75 },
  },
  ringleader: {
    side: SIDE_WRECKERS, title: 'Ringleader', name: 'Ma Corve', hp: 12, move: 3, init: 2, boat: false,
    attack: { name: 'Horse pistol', min: 1, max: 2, damage: 4, acc: 80 },
  },
};

let nextId = 1;

export function createUnit(kind, col, row) {
  const spec = CLASSES[kind];
  return {
    id: nextId++,
    kind,
    side: spec.side,
    name: spec.name,
    title: spec.title,
    hp: spec.hp,
    maxHp: spec.hp,
    col,
    row,
    alive: true,
    stunned: false,
    marked: false,
    carriedBy: null,
    carrying: null,
  };
}

export function specOf(unit) {
  return CLASSES[unit.kind];
}

export function resetUnitIds() {
  nextId = 1;
}
