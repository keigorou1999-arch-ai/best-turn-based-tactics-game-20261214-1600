// Line of sight for ranged attacks: a straight line between tile centres, sampled every quarter
// tile, is blocked by a net shed, a wreck or the light tower in between. Units never block.

export function hasLineOfSight(state, from, to) {
  const dx = to.col - from.col;
  const dy = to.row - from.row;
  const samples = Math.max(Math.abs(dx), Math.abs(dy)) * 4;
  for (let step = 1; step < samples; step += 1) {
    const t = step / samples;
    const col = Math.round(from.col + dx * t);
    const row = Math.round(from.row + dy * t);
    if ((col === from.col && row === from.row) || (col === to.col && row === to.row)) continue;
    if (state.tiles[row][col].block) return false;
  }
  return true;
}
