import { GRID_COLS, GRID_ROWS, LEVEL_TIME_DEFAULT, TILE } from '../constants';
import type { GameMode, GridPos, MazeDefinition, TileType } from '../types';

function parseGrid(rows: readonly string[]): number[][] {
  return rows.map((row) =>
    Array.from(row, (ch): TileType => {
      switch (ch) {
        case '#':
          return TILE.WALL;
        case 'T':
          return TILE.TUNNEL;
        case 'H':
          return TILE.TIGER_HOUSE;
        default:
          return TILE.FLOOR;
      }
    }),
  );
}

function clonePos(pos: GridPos): GridPos {
  return { col: pos.col, row: pos.row };
}

function cloneMaze(maze: MazeDefinition): MazeDefinition {
  return {
    ...maze,
    grid: maze.grid.map((row) => [...row]),
    theme: { ...maze.theme },
    gabrielSpawn: clonePos(maze.gabrielSpawn),
    tigerSpawns: maze.tigerSpawns.map(clonePos),
    androidSpawns: maze.androidSpawns.map(clonePos),
    powerUpSpawns: maze.powerUpSpawns.map(clonePos),
    warpRows: [...maze.warpRows],
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function toRoman(num: number): string {
  const numerals: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let n = num;
  let result = '';
  for (const [val, sym] of numerals) {
    while (n >= val) {
      result += sym;
      n -= val;
    }
  }
  return result;
}

// 15x19 portrait-optimized, horizontally symmetric Pac-Man mazes.
// Legend: '#' = WALL (1), '.' = FLOOR (0), 'T' = TUNNEL (2), 'H' = TIGER_HOUSE (3)

const MAZE_1_NEON_PLAZA: MazeDefinition = {
  id: 1,
  name: 'Neon-Plaza',
  cols: GRID_COLS,
  rows: GRID_ROWS,
  grid: parseGrid([
    '###############', // 0
    '#.............#', // 1
    '#.###.###.###.#', // 2
    '#.............#', // 3
    '#.##.##.##.##.#', // 4
    '#.##.......##.#', // 5
    '#.............#', // 6
    '#..#.##.##.#..#', // 7 - doorway at (7,7) into central Tiger House
    '#..#.#HHH#.#..#', // 8 - central Tiger House
    'T....#HHH#....T', // 9 - single symmetric warp tunnel row
    '#..#.#####.#..#', // 10
    '#..#.......#..#', // 11
    '#..#.##.##.#..#', // 12
    '#.............#', // 13
    '#.###..#..###.#', // 14
    '#.#.........#.#', // 15
    '#.#.###.###.#.#', // 16
    '#.............#', // 17
    '###############', // 18
  ]),
  theme: {
    floor: '#0d0b22',
    floorAlt: '#121030',
    wallFill: '#141b40',
    wallStroke: '#38f2ff',
    wallGlow: 'rgba(56, 242, 255, 0.45)',
    accent: '#ff4d9d',
    grid: 'rgba(56, 242, 255, 0.11)',
  },
  gabrielSpawn: { col: 7, row: 13 },
  tigerSpawns: [
    { col: 7, row: 8 },
    { col: 6, row: 9 },
    { col: 8, row: 9 },
    { col: 7, row: 9 },
  ],
  androidSpawns: [
    { col: 1, row: 1 },
    { col: 13, row: 1 },
    { col: 7, row: 1 },
    { col: 1, row: 3 },
    { col: 13, row: 3 },
    { col: 4, row: 3 },
    { col: 10, row: 3 },
    { col: 1, row: 6 },
    { col: 13, row: 6 },
    { col: 7, row: 6 },
    { col: 1, row: 17 },
    { col: 13, row: 17 },
    { col: 5, row: 5 },
    { col: 9, row: 5 },
  ],
  powerUpSpawns: [
    { col: 1, row: 1 },
    { col: 13, row: 1 },
    { col: 1, row: 6 },
    { col: 13, row: 6 },
    { col: 1, row: 11 },
    { col: 13, row: 11 },
    { col: 1, row: 17 },
    { col: 13, row: 17 },
  ],
  warpRows: [9],
  androidCount: 6,
  spearCount: 1,
  tigerCount: 2,
  androidSpeedFactor: 1.0,
  tigerSpeedFactor: 1.0,
  timeLimit: LEVEL_TIME_DEFAULT,
};

const MAZE_2_TWIN_TUNNELS: MazeDefinition = {
  id: 2,
  name: 'Zwillings-Tunnel',
  cols: GRID_COLS,
  rows: GRID_ROWS,
  grid: parseGrid([
    '###############', // 0
    '#.............#', // 1
    '#.###.###.###.#', // 2
    '#.#.........#.#', // 3
    '#.#.##.#.##.#.#', // 4
    'T......#......T', // 5 - upper symmetric warp tunnel row
    '#.#.........#.#', // 6
    '#.#..##.##..#.#', // 7 - doorway at (7,7) into central Tiger House
    '#.#..#HHH#..#.#', // 8 - central Tiger House
    '#....#HHH#....#', // 9
    '#.##.#####.##.#', // 10
    '#.............#', // 11
    '#.###..#..###.#', // 12
    'T......#......T', // 13 - lower symmetric warp tunnel row
    '#.###..#..###.#', // 14
    '#.#.........#.#', // 15
    '#.#.###.###.#.#', // 16
    '#.............#', // 17
    '###############', // 18
  ]),
  theme: {
    floor: '#120a24',
    floorAlt: '#190f32',
    wallFill: '#241445',
    wallStroke: '#c084fc',
    wallGlow: 'rgba(192, 132, 252, 0.48)',
    accent: '#ffd84d',
    grid: 'rgba(255, 216, 77, 0.09)',
  },
  gabrielSpawn: { col: 7, row: 11 },
  tigerSpawns: [
    { col: 7, row: 8 },
    { col: 6, row: 9 },
    { col: 8, row: 9 },
    { col: 7, row: 9 },
  ],
  androidSpawns: [
    { col: 1, row: 1 },
    { col: 13, row: 1 },
    { col: 7, row: 1 },
    { col: 3, row: 3 },
    { col: 11, row: 3 },
    { col: 7, row: 3 },
    { col: 3, row: 6 },
    { col: 11, row: 6 },
    { col: 1, row: 17 },
    { col: 13, row: 17 },
    { col: 7, row: 17 },
    { col: 3, row: 15 },
    { col: 11, row: 15 },
    { col: 7, row: 15 },
  ],
  powerUpSpawns: [
    { col: 1, row: 1 },
    { col: 13, row: 1 },
    { col: 3, row: 5 },
    { col: 11, row: 5 },
    { col: 3, row: 13 },
    { col: 11, row: 13 },
    { col: 1, row: 17 },
    { col: 13, row: 17 },
  ],
  warpRows: [5, 13],
  androidCount: 8,
  spearCount: 2,
  tigerCount: 3,
  androidSpeedFactor: 1.06,
  tigerSpeedFactor: 1.05,
  timeLimit: LEVEL_TIME_DEFAULT,
};

const MAZE_3_CYBER_COLOSSEUM: MazeDefinition = {
  id: 3,
  name: 'Cyber-Kolosseum',
  cols: GRID_COLS,
  rows: GRID_ROWS,
  grid: parseGrid([
    '###############', // 0
    '#......#......#', // 1
    '#.##.#.#.#.##.#', // 2
    '#.............#', // 3
    '#.##.#.#.#.##.#', // 4
    '#.#....#....#.#', // 5
    '#...#.....#...#', // 6
    '#.#..##.##..#.#', // 7 - doorway at (7,7) into central Tiger House
    '#.#..#HHH#..#.#', // 8 - central Tiger House
    'T....#HHH#....T', // 9 - symmetric warp tunnel row
    '#.##.#####.##.#', // 10
    '#.#....#....#.#', // 11
    '#.#.##.#.##.#.#', // 12
    '#.............#', // 13
    '#.##.##.##.##.#', // 14
    '#.#.........#.#', // 15
    '#.#.###.###.#.#', // 16
    '#.............#', // 17
    '###############', // 18
  ]),
  theme: {
    floor: '#081718',
    floorAlt: '#0c2022',
    wallFill: '#0e2d2c',
    wallStroke: '#34d399',
    wallGlow: 'rgba(52, 211, 153, 0.45)',
    accent: '#ff4d9d',
    grid: 'rgba(52, 211, 153, 0.1)',
  },
  gabrielSpawn: { col: 7, row: 13 },
  tigerSpawns: [
    { col: 7, row: 8 },
    { col: 6, row: 9 },
    { col: 8, row: 9 },
    { col: 7, row: 9 },
  ],
  androidSpawns: [
    { col: 1, row: 1 },
    { col: 13, row: 1 },
    { col: 6, row: 1 },
    { col: 8, row: 1 },
    { col: 1, row: 3 },
    { col: 13, row: 3 },
    { col: 7, row: 3 },
    { col: 4, row: 5 },
    { col: 10, row: 5 },
    { col: 1, row: 17 },
    { col: 13, row: 17 },
    { col: 7, row: 17 },
    { col: 1, row: 15 },
    { col: 13, row: 15 },
  ],
  powerUpSpawns: [
    { col: 1, row: 1 },
    { col: 13, row: 1 },
    { col: 1, row: 6 },
    { col: 13, row: 6 },
    { col: 1, row: 13 },
    { col: 13, row: 13 },
    { col: 1, row: 17 },
    { col: 13, row: 17 },
  ],
  warpRows: [9],
  androidCount: 10,
  spearCount: 4,
  tigerCount: 3,
  androidSpeedFactor: 1.12,
  tigerSpeedFactor: 1.1,
  timeLimit: LEVEL_TIME_DEFAULT,
};

export const MAZES: MazeDefinition[] = [
  MAZE_1_NEON_PLAZA,
  MAZE_2_TWIN_TUNNELS,
  MAZE_3_CYBER_COLOSSEUM,
];

export function getLevelConfig(levelNumber: number, mode: GameMode): MazeDefinition {
  const safeLevel = Math.max(1, Math.floor(levelNumber));
  const baseIndex = (safeLevel - 1) % MAZES.length;
  const maze = cloneMaze(MAZES[baseIndex]);
  maze.id = safeLevel;

  if (mode === 'campaign') {
    if (safeLevel <= MAZES.length) {
      return maze;
    }

    const extra = safeLevel - MAZES.length;
    const cycle = Math.floor((safeLevel - 1) / MAZES.length);
    const androidCount = Math.min(
      maze.androidSpawns.length,
      maze.androidCount + Math.ceil(extra * 0.7),
    );
    const spearCount = Math.min(
      Math.max(1, androidCount - 2),
      maze.spearCount + Math.floor((extra + 1) / 2),
    );
    const tigerCount = Math.min(
      maze.tigerSpawns.length,
      maze.tigerCount + (extra >= 2 ? 1 : 0),
    );

    maze.name = `${maze.name} ${toRoman(cycle + 1)}`;
    maze.androidCount = androidCount;
    maze.spearCount = spearCount;
    maze.tigerCount = tigerCount;
    maze.androidSpeedFactor = round2(Math.min(1.38, maze.androidSpeedFactor + extra * 0.04));
    maze.tigerSpeedFactor = round2(Math.min(1.32, maze.tigerSpeedFactor + extra * 0.035));
    maze.timeLimit = Math.max(
      70,
      Math.min(100, maze.timeLimit - Math.min(12, extra * 2) + (androidCount - MAZES[baseIndex].androidCount) * 2),
    );
    return maze;
  }

  // Endless mode: rotate from level 1 with fair, bounded progression.
  const cycle = Math.floor((safeLevel - 1) / MAZES.length);
  const stepInCycle = (safeLevel - 1) % MAZES.length;
  const baseAndroids = maze.androidCount;
  const androidCount = Math.min(
    maze.androidSpawns.length,
    baseAndroids + cycle * 2 + (cycle > 0 && stepInCycle >= 1 ? 1 : 0),
  );
  const spearCount = Math.min(
    Math.max(1, androidCount - 2),
    maze.spearCount + cycle + Math.floor(cycle / 2),
  );
  const tigerCount = Math.min(
    maze.tigerSpawns.length,
    maze.tigerCount + (cycle >= 1 ? 1 : 0),
  );

  if (cycle > 0) {
    maze.name = `${maze.name} +${cycle}`;
  }
  maze.androidCount = androidCount;
  maze.spearCount = spearCount;
  maze.tigerCount = tigerCount;
  maze.androidSpeedFactor = round2(
    Math.min(1.4, maze.androidSpeedFactor + cycle * 0.065 + stepInCycle * 0.01),
  );
  maze.tigerSpeedFactor = round2(
    Math.min(1.32, maze.tigerSpeedFactor + cycle * 0.05 + stepInCycle * 0.008),
  );
  maze.timeLimit = Math.max(
    72,
    Math.min(105, maze.timeLimit + Math.min(12, cycle * 3) - cycle * 2),
  );
  return maze;
}

function isWalkableTile(tile: number): boolean {
  return tile === TILE.FLOOR || tile === TILE.TUNNEL || tile === TILE.TIGER_HOUSE;
}

export function validateMazeConnectivity(maze: MazeDefinition): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (maze.cols !== GRID_COLS || maze.rows !== GRID_ROWS) {
    errors.push(
      `Ungültige Maze-Dimensionen: erwartet ${GRID_COLS}x${GRID_ROWS}, erhalten ${maze.cols}x${maze.rows}.`,
    );
  }

  if (maze.grid.length !== maze.rows) {
    errors.push(
      `Grid hat ${maze.grid.length} Zeilen statt ${maze.rows}.`,
    );
    return { valid: false, errors };
  }

  for (let r = 0; r < maze.rows; r++) {
    const row = maze.grid[r];
    if (!row || row.length !== maze.cols) {
      errors.push(`Zeile ${r} hat Länge ${row ? row.length : 0} statt ${maze.cols}.`);
      return { valid: false, errors };
    }
    for (let c = 0; c < maze.cols; c++) {
      const tile = row[c];
      if (tile !== TILE.FLOOR && tile !== TILE.WALL && tile !== TILE.TUNNEL && tile !== TILE.TIGER_HOUSE) {
        errors.push(`Ungültige Kachel bei (${c}, ${r}): ${String(tile)}.`);
      }
    }
  }

  // Warp tunnel symmetry checks
  const warpSet = new Set(maze.warpRows);
  for (const r of maze.warpRows) {
    if (!Number.isInteger(r) || r < 0 || r >= maze.rows) {
      errors.push(`Warp-Reihe ${r} liegt außerhalb des Grids.`);
      continue;
    }
    if (maze.grid[r][0] !== TILE.TUNNEL) {
      errors.push(`Warp-Reihe ${r}: Spalte 0 muss TUNNEL sein.`);
    }
    if (maze.grid[r][maze.cols - 1] !== TILE.TUNNEL) {
      errors.push(`Warp-Reihe ${r}: Spalte ${maze.cols - 1} muss TUNNEL sein.`);
    }
    if (maze.grid[r][1] !== TILE.FLOOR) {
      errors.push(`Warp-Reihe ${r}: Spalte 1 muss FLOOR sein.`);
    }
    if (maze.grid[r][maze.cols - 2] !== TILE.FLOOR) {
      errors.push(`Warp-Reihe ${r}: Spalte ${maze.cols - 2} muss FLOOR sein.`);
    }
  }

  for (let r = 0; r < maze.rows; r++) {
    for (let c = 0; c < maze.cols; c++) {
      if (maze.grid[r][c] === TILE.TUNNEL) {
        const onEdge = c === 0 || c === maze.cols - 1;
        if (!onEdge || !warpSet.has(r)) {
          errors.push(`Unerwartete TUNNEL-Kachel bei (${c}, ${r}).`);
        }
      }
    }
  }

  // Helper for spawn validation
  const inBounds = (p: GridPos): boolean =>
    Number.isInteger(p.col) &&
    Number.isInteger(p.row) &&
    p.col >= 0 &&
    p.col < maze.cols &&
    p.row >= 0 &&
    p.row < maze.rows;

  const checkSpawn = (label: string, pos: GridPos, allowTigerHouse: boolean): void => {
    if (!inBounds(pos)) {
      errors.push(`${label} (${pos.col}, ${pos.row}) liegt außerhalb des Grids.`);
      return;
    }
    const tile = maze.grid[pos.row][pos.col];
    const ok = allowTigerHouse
      ? tile === TILE.FLOOR || tile === TILE.TIGER_HOUSE
      : tile === TILE.FLOOR;
    if (!ok) {
      errors.push(`${label} (${pos.col}, ${pos.row}) liegt auf nicht begehbarer Kachel (${tile}).`);
    }
  };

  checkSpawn('gabrielSpawn', maze.gabrielSpawn, false);
  maze.tigerSpawns.forEach((pos, idx) => checkSpawn(`tigerSpawns[${idx}]`, pos, true));
  maze.androidSpawns.forEach((pos, idx) => checkSpawn(`androidSpawns[${idx}]`, pos, false));
  maze.powerUpSpawns.forEach((pos, idx) => checkSpawn(`powerUpSpawns[${idx}]`, pos, false));

  if (maze.tigerSpawns.length < maze.tigerCount) {
    errors.push(
      `Zu wenige tigerSpawns (${maze.tigerSpawns.length}) für tigerCount (${maze.tigerCount}).`,
    );
  }
  if (maze.androidSpawns.length < maze.androidCount) {
    errors.push(
      `Zu wenige androidSpawns (${maze.androidSpawns.length}) für androidCount (${maze.androidCount}).`,
    );
  }
  if (maze.powerUpSpawns.length === 0) {
    errors.push('Keine powerUpSpawns definiert.');
  }

  // BFS reachability from gabrielSpawn across all FLOOR / TUNNEL / TIGER_HOUSE tiles
  if (inBounds(maze.gabrielSpawn) && isWalkableTile(maze.grid[maze.gabrielSpawn.row][maze.gabrielSpawn.col])) {
    const visited = Array.from({ length: maze.rows }, () => Array<boolean>(maze.cols).fill(false));
    const queue: GridPos[] = [{ col: maze.gabrielSpawn.col, row: maze.gabrielSpawn.row }];
    visited[maze.gabrielSpawn.row][maze.gabrielSpawn.col] = true;

    const dirs: ReadonlyArray<readonly [number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      for (const [dc, dr] of dirs) {
        let nc = cur.col + dc;
        const nr = cur.row + dr;
        if (nr < 0 || nr >= maze.rows) continue;

        if (nc < 0 || nc >= maze.cols) {
          if (warpSet.has(nr) && maze.grid[cur.row][cur.col] === TILE.TUNNEL) {
            nc = nc < 0 ? maze.cols - 1 : 0;
          } else {
            continue;
          }
        }

        if (!visited[nr][nc] && isWalkableTile(maze.grid[nr][nc])) {
          visited[nr][nc] = true;
          queue.push({ col: nc, row: nr });
        }
      }
    }

    const unreachable: string[] = [];
    for (let r = 0; r < maze.rows; r++) {
      for (let c = 0; c < maze.cols; c++) {
        if (isWalkableTile(maze.grid[r][c]) && !visited[r][c]) {
          unreachable.push(`(${c},${r})`);
        }
      }
    }

    if (unreachable.length > 0) {
      errors.push(
        `${unreachable.length} begehbare Kachel(n) nicht von gabrielSpawn erreichbar: ${unreachable.slice(0, 10).join(', ')}${unreachable.length > 10 ? '…' : ''}.`,
      );
    }
  } else {
    errors.push('BFS übersprungen, da gabrielSpawn ungültig ist.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
