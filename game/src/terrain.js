// What each map character means, and how the tide turns a tile's height into water.
// A tile has a height from -1 (the channel) to 3 (dunes, quays). At tide level L a tile with
// height h <= L is under water, depth L - h + 1: depth 1 is shallows a walker can wade, depth 2
// or more is deep water only a boat can cross.

export const TERRAIN = {
  '~': { name: 'Channel', h: -1 },
  '-': { name: 'Gully', h: 0 },
  '.': { name: 'Mudflat', h: 1 },
  ',': { name: 'Reeds', h: 1, cover: 20, coverName: 'reeds' },
  ':': { name: 'Sandbar', h: 2 },
  ';': { name: 'Marram', h: 2, cover: 20, coverName: 'marram grass' },
  '^': { name: 'Dune', h: 3 },
  '#': { name: 'Rocks', h: 3, cover: 30, coverName: 'rocks', cost: 2 },
  '=': { name: 'Quay', h: 3 },
  'b': { name: 'Crates', h: 3, cover: 30, coverName: 'crates' },
  'H': { name: 'Net shed', h: 3, block: true },
  'W': { name: 'Wreck', h: 0, block: true },
  'T': { name: 'Light tower', h: 3, block: true },
};

/** How deep the water over a tile of height `h` stands at tide level `level` (0 is dry). */
export function depthOf(h, level) {
  return h <= level ? level - h + 1 : 0;
}

export function tileDepth(tile, level) {
  if (tile.block) return 0;
  return depthOf(tile.h, level);
}

/** Can a unit on foot stand here at this tide? Deep water and solid buildings say no. */
export function walkerCanStand(tile, level) {
  return !tile.block && tileDepth(tile, level) <= 1;
}

export function boatCanFloat(tile, level) {
  return !tile.block && tileDepth(tile, level) >= 1;
}

/** Movement points a walker spends to enter the tile: shallows and rocks cost 2. */
export function walkerCost(tile, level) {
  if (tileDepth(tile, level) === 1) return 2;
  return tile.cost ?? 1;
}

/** The cover a tile gives the unit on it: only while it is dry; drowned reeds hide nobody. */
export function coverOf(tile, level) {
  if (!tile.cover || tileDepth(tile, level) > 0) return null;
  return { value: tile.cover, name: tile.coverName };
}

export function tileLabel(tile, level) {
  const depth = tileDepth(tile, level);
  if (tile.block) return tile.name;
  if (depth >= 2) return `${tile.name}, deep water`;
  if (depth === 1) return `${tile.name}, shallows`;
  return tile.name;
}
