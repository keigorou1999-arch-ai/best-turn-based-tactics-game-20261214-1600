// Who acts when. Each round every living unit acts once, fastest (highest initiative) first; the
// Watch acts before the wreckers on a tie. The tide turns between rounds, and the track the HUD
// draws shows that turn as a marker between this round's remaining turns and the next round's.
import { SIDE_WATCH, specOf } from './units.js';

export function roundOrder(units) {
  return units
    .filter((unit) => unit.alive)
    .sort((a, b) => {
      const byInit = specOf(b).init - specOf(a).init;
      if (byInit !== 0) return byInit;
      if (a.side !== b.side) return a.side === SIDE_WATCH ? -1 : 1;
      return a.id - b.id;
    })
    .map((unit) => unit.id);
}

/**
 * The track the HUD shows: the active unit and those still to act this round, then a tide marker,
 * then the next round as it stands now. Entries are { unit } or { tide, round }.
 */
export function upcomingTrack(state, nextTide, limit = 13) {
  const track = [];
  for (let index = Math.max(state.turn, 0); index < state.order.length; index += 1) {
    const unit = state.units.find((candidate) => candidate.id === state.order[index]);
    if (unit && unit.alive) track.push({ unit, current: index === state.turn });
  }
  track.push({ tide: nextTide, round: state.round + 1 });
  for (const id of roundOrder(state.units)) {
    if (track.length >= limit) break;
    track.push({ unit: state.units.find((candidate) => candidate.id === id), next: true });
  }
  return track.slice(0, limit);
}
