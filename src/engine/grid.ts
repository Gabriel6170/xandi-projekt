import { TILE } from '../constants';
import type { Direction, GridPos, MazeDefinition, Vec2 } from '../types';

export const CARDINAL_DIRS: readonly Direction[] = [
  'up',
  'down',
  'left',
  'right',
] as const;

export function dirToVec(dir: Direction): Vec2 {
  switch (dir) {
    case 'up':
      return { x: 0, y: -1 };
    case 'down':
      return { x: 0, y: 1 };
    case 'left':
      return { x: -1, y: 0 };
    case 'right':
      return { x: 1, y: 0 };
    case 'none':
      return { x: 0, y: 0 };
  }
}

export function oppositeDir(dir: Direction): Direction {
  switch (dir) {
    case 'up':
      return 'down';
    case 'down':
      return 'up';
    case 'left':
      return 'right';
    case 'right':
      return 'left';
    case 'none':
      return 'none';
  }
}

export function dirToAngle(dir: Direction): number {
  switch (dir) {
    case 'right':
      return 0;
    case 'down':
      return Math.PI / 2;
    case 'left':
      return Math.PI;
    case 'up':
      return -Math.PI / 2;
    case 'none':
      return 0;
  }
}

export function vecToDir(dx: number, dy: number): Direction {
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
    return 'none';
  }
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? 'right' : 'left';
  }
  return dy > 0 ? 'down' : 'up';
}

export function wrapCol(col: number, cols: number): number {
  if (cols <= 0) return 0;
  return ((col % cols) + cols) % cols;
}

export function wrapX(x: number, cols: number): number {
  if (cols <= 0) return 0;
  return ((x % cols) + cols) % cols;
}

export function isWalkable(
  maze: MazeDefinition,
  col: number,
  row: number,
  allowHouse = false,
): boolean {
  if (row < 0 || row >= maze.rows) {
    return false;
  }
  if (col < 0 || col >= maze.cols) {
    return maze.warpRows.includes(row);
  }
  const tile = maze.grid[row]?.[col];
  if (tile === TILE.FLOOR || tile === TILE.TUNNEL) {
    return true;
  }
  if (tile === TILE.TIGER_HOUSE) {
    return allowHouse;
  }
  return false;
}

export function tileCenter(col: number, row: number): Vec2 {
  return { x: col + 0.5, y: row + 0.5 };
}

export function posToTile(
  x: number,
  y: number,
  cols: number,
  rows: number,
): GridPos {
  return {
    col: wrapCol(Math.floor(x), cols),
    row: Math.max(0, Math.min(rows - 1, Math.floor(y))),
  };
}

export function buildDistanceMap(
  maze: MazeDefinition,
  targetCol: number,
  targetRow: number,
  allowHouse = false,
): number[][] {
  const { cols, rows } = maze;
  const dist: number[][] = Array.from({ length: rows }, () =>
    Array<number>(cols).fill(Number.POSITIVE_INFINITY),
  );

  const clampedRow = Math.max(0, Math.min(rows - 1, targetRow));
  const wrappedCol = wrapCol(targetCol, cols);

  dist[clampedRow][wrappedCol] = 0;

  const queueCol: number[] = [wrappedCol];
  const queueRow: number[] = [clampedRow];
  let head = 0;

  while (head < queueCol.length) {
    const c = queueCol[head];
    const r = queueRow[head];
    head += 1;
    const nextDist = dist[r][c] + 1;

    for (let i = 0; i < CARDINAL_DIRS.length; i += 1) {
      const vec = dirToVec(CARDINAL_DIRS[i]);
      const rawCol = c + vec.x;
      const nr = r + vec.y;
      if (!isWalkable(maze, rawCol, nr, allowHouse)) {
        continue;
      }
      const nc = wrapCol(rawCol, cols);
      if (nextDist < dist[nr][nc]) {
        dist[nr][nc] = nextDist;
        queueCol.push(nc);
        queueRow.push(nr);
      }
    }
  }

  return dist;
}

export function findBestNextDir(
  maze: MazeDefinition,
  fromCol: number,
  fromRow: number,
  targetCol: number,
  targetRow: number,
  mode: 'chase' | 'flee',
  currentDir: Direction,
  allowHouse = false,
): Direction {
  const { cols, rows } = maze;
  const startCol = wrapCol(fromCol, cols);
  const startRow = Math.max(0, Math.min(rows - 1, fromRow));
  const reverse = oppositeDir(currentDir);

  const validCandidates: Array<{
    dir: Direction;
    nc: number;
    nr: number;
  }> = [];

  for (let i = 0; i < CARDINAL_DIRS.length; i += 1) {
    const dir = CARDINAL_DIRS[i];
    const vec = dirToVec(dir);
    const rawCol = startCol + vec.x;
    const nr = startRow + vec.y;
    if (!isWalkable(maze, rawCol, nr, allowHouse)) {
      continue;
    }
    validCandidates.push({
      dir,
      nc: wrapCol(rawCol, cols),
      nr,
    });
  }

  if (validCandidates.length === 0) {
    return currentDir === 'none' ? 'none' : reverse;
  }

  // Avoid 180-degree reversal when another walkable option exists.
  const preferred =
    currentDir !== 'none' && validCandidates.length > 1
      ? validCandidates.filter((c) => c.dir !== reverse)
      : validCandidates;
  const pool = preferred.length > 0 ? preferred : validCandidates;

  if (pool.length === 1) {
    return pool[0].dir;
  }

  const distMap = buildDistanceMap(maze, targetCol, targetRow, allowHouse);

  let bestDir: Direction = pool[0].dir;
  let bestScore =
    mode === 'chase' ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;

  for (let i = 0; i < pool.length; i += 1) {
    const candidate = pool[i];
    const bfsDist = distMap[candidate.nr][candidate.nc];
    const hasFinite = Number.isFinite(bfsDist);

    let score: number;
    if (mode === 'chase') {
      if (hasFinite) {
        score = bfsDist;
      } else {
        score =
          10000 +
          wrapDistance(
            candidate.nc + 0.5,
            candidate.nr + 0.5,
            targetCol + 0.5,
            targetRow + 0.5,
            cols,
          ).dist;
      }
      // Small tie-breaker favoring momentum in currentDir.
      if (candidate.dir === currentDir) {
        score -= 0.05;
      }
      if (score < bestScore) {
        bestScore = score;
        bestDir = candidate.dir;
      }
    } else {
      if (hasFinite) {
        score = bfsDist;
      } else {
        score =
          -10000 +
          wrapDistance(
            candidate.nc + 0.5,
            candidate.nr + 0.5,
            targetCol + 0.5,
            targetRow + 0.5,
            cols,
          ).dist;
      }
      // Prefer keeping momentum slightly when two escape paths tie.
      if (candidate.dir === currentDir) {
        score += 0.05;
      }
      if (score > bestScore) {
        bestScore = score;
        bestDir = candidate.dir;
      }
    }
  }

  return bestDir;
}

export function angleTo(
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  return Math.atan2(by - ay, bx - ax);
}

export function shortestAngleDiff(a: number, b: number): number {
  let diff = (b - a) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export function wrapDistance(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cols: number,
): { dx: number; dy: number; dist: number } {
  let dx = bx - ax;
  const half = cols / 2;
  if (cols > 0) {
    if (dx > half) dx -= cols;
    else if (dx < -half) dx += cols;
  }
  const dy = by - ay;
  return {
    dx,
    dy,
    dist: Math.hypot(dx, dy),
  };
}
