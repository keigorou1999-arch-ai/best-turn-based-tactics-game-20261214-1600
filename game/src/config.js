// Fixed numbers of the game: the logical screen, the board's place on it, the tide cycle and the
// palette. Everything is drawn in a 1280 x 800 logical space that is scaled to fit the window.

export const VIEW = { width: 1280, height: 800 };

export const COLS = 14;
export const ROWS = 10;
export const TILE = 60;
export const BOARD = { x: 24, y: 92, width: COLS * TILE, height: ROWS * TILE };
export const PANEL = { x: BOARD.x + BOARD.width + 24, y: 92, width: 1280 - (BOARD.x + BOARD.width + 24) - 24, height: ROWS * TILE };

/** Tide level by round, repeating: low water, flood, high water, ebb. */
export const TIDE_CYCLE = [0, 1, 2, 1];
export const TIDE_NAMES = ['Low water', 'Half tide', 'High water'];
export const ROUND_LIMIT = 12;

/** Damage the sea does to a walker left in deep water when the tide turns, or shoved into it. */
export const SWEPT_DAMAGE = 3;

export const HIT_MIN = 5;
export const HIT_MAX = 95;

export const INK = {
  paper: '#efe7d3',
  paperDark: '#e3d8bd',
  ink: '#22354d',
  inkSoft: 'rgba(34, 53, 77, 0.55)',
  inkFaint: 'rgba(34, 53, 77, 0.18)',
  watch: '#24476e',
  watchLight: '#d6e0ea',
  wrecker: '#9c3b24',
  wreckerLight: '#f0d6c8',
  lamp: '#e2a62b',
  shallow: '#cfdfdf',
  deep: '#a9c6cf',
  deeper: '#86aebd',
  mud: '#bfa983',
  mudWet: '#a8977a',
  sand: '#e4d3a6',
  dune: '#d3c38f',
  stone: '#b9b3a3',
  good: '#3f6b3a',
  bad: '#9c3b24',
};

export const FONT = {
  serif: 'Georgia, "Iowan Old Style", "Times New Roman", serif',
  mono: '"Courier New", Courier, monospace',
};
