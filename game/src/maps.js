// The three charts. Each row is 14 characters (see terrain.js for what each one means); spawns
// are [class, col, row]. tidePhase says where in the tide cycle round 1 falls.

export const MAPS = [
  {
    id: 'sallow',
    name: 'Sallow Flats',
    brief: 'Low water at dawn. Cross the mudflats before the flood comes in behind you.',
    difficulty: 'Fair',
    tidePhase: 0,
    rows: [
      '^^#:...~~..:^^',
      '^H^;.,.~~.,:;^',
      '^^::...--..::#',
      '^::..,~~~.,.:^',
      '#^:,.:~W~..:;^',
      '^^:..::::..::^',
      '^;:..~~~,..:H^',
      '^^::.~~....:^^',
      '^T^:..---..,;^',
      '^^^::.~~~~.:^^',
    ],
    watch: [['bosun', 2, 3], ['gunner', 1, 5], ['keeper', 2, 6], ['skiff', 6, 3]],
    wreckers: [['wrecker', 11, 2], ['wrecker', 11, 6], ['longarm', 12, 4], ['longarm', 13, 8], ['lugger', 8, 1], ['ringleader', 12, 7]],
  },
  {
    id: 'calder',
    name: 'Calder Quay',
    brief: 'High water in the harbour. The ford to the bar only opens as the tide drops.',
    difficulty: 'Hard',
    tidePhase: 2,
    rows: [
      '=T==b~~~~::;^^',
      '====~~~--:;:^^',
      '=b==~~-..:::#^',
      '===b~~-.,:;.:^',
      '==H=~~-..W..:^',
      '====~~--..,:^^',
      '=b==~~~-.::;^^',
      '====~~~--.::^#',
      '==b=....,..:^^',
      '====:...-..:^^',
    ],
    watch: [['bosun', 2, 7], ['gunner', 1, 3], ['keeper', 3, 5], ['skiff', 4, 2]],
    wreckers: [['wrecker', 10, 3], ['longarm', 12, 1], ['longarm', 11, 5], ['lugger', 6, 6], ['ringleader', 12, 8]],
  },
  {
    id: 'gullbar',
    name: 'The Gull Bar',
    brief: 'The wreckers are stripping a beached brig. Half tide and rising: strike before the bar drowns.',
    difficulty: 'Hard',
    tidePhase: 1,
    rows: [
      '^^^#^^^^^^#^^^',
      '^;:::^^^^:::;^',
      ':..,..::..,..:',
      '..--...:..--..',
      '-~~--.WW.--~~-',
      '-~~-..WW..-~~-',
      '..--.:::..--..',
      ':.,..:;;:..,.:',
      '::..::^^::..::',
      '~~~-::^^::-~~~',
    ],
    watch: [['bosun', 5, 1], ['gunner', 7, 0], ['keeper', 9, 1], ['skiff', 1, 4]],
    wreckers: [['wrecker', 4, 6], ['wrecker', 9, 6], ['wrecker', 7, 7], ['longarm', 6, 8], ['longarm', 2, 7], ['ringleader', 7, 8], ['lugger', 12, 5]],
  },
];

export function mapById(id) {
  return MAPS.find((map) => map.id === id) ?? MAPS[0];
}
