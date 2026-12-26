import {
  ANDROID_BASE_SPEED,
  ANDROID_FLEE_SPEED,
  ANDROID_MAGNET_SPEED_FACTOR,
  COLORS,
  ROMANCE_COOLDOWN,
  ROMANCE_DURATION,
  ROMANCE_TRIGGER_DIST,
  SCORE_TIGER_KO_WITNESS,
  TIGER_BASE_SPEED,
  TIGER_KO_DURATION,
  TIGER_SLAP_DURATION,
} from '../constants';
import {
  CARDINAL_DIRS,
  dirToAngle,
  dirToVec,
  findBestNextDir,
  isWalkable,
  oppositeDir,
  posToTile,
  shortestAngleDiff,
  tileCenter,
  vecToDir,
  wrapDistance,
  wrapX,
} from '../engine/grid';
import type {
  AndroidState,
  Direction,
  GabrielState,
  MazeDefinition,
  ParticleKind,
  SoundEvent,
  TigerState,
} from '../types';

export interface AiCallbacks {
  emitSound: (event: SoundEvent) => void;
  spawnParticle: (
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    life: number,
    color: string,
    kind: ParticleKind,
  ) => void;
  spawnFloatingText: (
    x: number,
    y: number,
    text: string,
    color: string,
    scale?: number,
  ) => void;
  addBonusScore: (amount: number) => void;
}

export interface AiContext {
  maze: MazeDefinition;
  gabriel: GabrielState;
  androids: AndroidState[];
  tigers: TigerState[];
  callbacks: AiCallbacks;
  isDemo?: boolean;
}

interface MoveResult {
  hitWall: boolean;
  crossedCenter: boolean;
}

const WALL_ALIGN_STRENGTH = 10;

export function moveEntityOnGrid(
  entity: { x: number; y: number; dir: Direction },
  maze: MazeDefinition,
  dist: number,
  allowHouse: boolean,
): MoveResult {
  if (entity.dir === 'none' || dist <= 0) {
    return { hitWall: false, crossedCenter: false };
  }

  const vec = dirToVec(entity.dir);
  const { cols, rows } = maze;
  const tile = posToTile(entity.x, entity.y, cols, rows);
  const center = tileCenter(tile.col, tile.row);

  let hitWall = false;
  let crossedCenter = false;

  if (vec.x !== 0) {
    // Gently snap Y to corridor center.
    const dy = center.y - entity.y;
    entity.y += dy * Math.min(1, WALL_ALIGN_STRENGTH * dist);
    if (Math.abs(center.y - entity.y) < 0.01) {
      entity.y = center.y;
    }

    const prevOffset = (entity.x - center.x) * vec.x;
    const rawNextX = entity.x + vec.x * dist;
    const nextOffset = (rawNextX - center.x) * vec.x;

    if (prevOffset < 0 && nextOffset >= 0) {
      crossedCenter = true;
    }

    const canAdvance = isWalkable(maze, tile.col + vec.x, tile.row, allowHouse);
    if (!canAdvance && nextOffset >= 0) {
      entity.x = center.x;
      hitWall = true;
      crossedCenter = true;
    } else {
      entity.x = wrapX(rawNextX, cols);
      if (entity.x < 0.5 && rawNextX >= cols) {
        crossedCenter = true;
      } else if (entity.x > cols - 0.5 && rawNextX < 0) {
        crossedCenter = true;
      }
    }
  } else if (vec.y !== 0) {
    // Gently snap X to corridor center.
    const dx = center.x - entity.x;
    entity.x += dx * Math.min(1, WALL_ALIGN_STRENGTH * dist);
    if (Math.abs(center.x - entity.x) < 0.01) {
      entity.x = center.x;
    }

    const prevOffset = (entity.y - center.y) * vec.y;
    const rawNextY = entity.y + vec.y * dist;
    const nextOffset = (rawNextY - center.y) * vec.y;

    if (prevOffset < 0 && nextOffset >= 0) {
      crossedCenter = true;
    }

    const canAdvance = isWalkable(maze, tile.col, tile.row + vec.y, allowHouse);
    if (!canAdvance && nextOffset >= 0) {
      entity.y = center.y;
      hitWall = true;
      crossedCenter = true;
    } else {
      entity.y = Math.max(0.5, Math.min(rows - 0.5, rawNextY));
    }
  }

  return { hitWall, crossedCenter };
}

function pickRandomWalkableDir(
  maze: MazeDefinition,
  col: number,
  row: number,
  currentDir: Direction,
  allowHouse: boolean,
): Direction {
  const reverse = oppositeDir(currentDir);
  const options: Direction[] = [];
  for (let i = 0; i < CARDINAL_DIRS.length; i += 1) {
    const dir = CARDINAL_DIRS[i];
    const v = dirToVec(dir);
    if (isWalkable(maze, col + v.x, row + v.y, allowHouse)) {
      options.push(dir);
    }
  }
  if (options.length === 0) return reverse;
  const nonReverse = options.filter((d) => d !== reverse);
  const pool = nonReverse.length > 0 ? nonReverse : options;
  return pool[Math.floor(Math.random() * pool.length)];
}

function findAndroidById(
  androids: AndroidState[],
  id: number | null,
): AndroidState | null {
  if (id === null) return null;
  for (let i = 0; i < androids.length; i += 1) {
    if (androids[i].id === id) return androids[i];
  }
  return null;
}

function breakRomancePair(
  a: AndroidState,
  b: AndroidState | null,
  cooldown = ROMANCE_COOLDOWN,
): void {
  a.romanceTimer = 0;
  a.romancePartnerId = null;
  a.romanceCooldown = cooldown;
  if (b) {
    b.romanceTimer = 0;
    b.romancePartnerId = null;
    b.romanceCooldown = cooldown;
  }
}

function spawnHeartParticle(
  callbacks: AiCallbacks,
  x: number,
  y: number,
  speedScale = 1,
): void {
  callbacks.spawnParticle(
    x + (Math.random() - 0.5) * 0.35,
    y - 0.28 + (Math.random() - 0.5) * 0.15,
    (Math.random() - 0.5) * 0.7 * speedScale,
    (-0.9 - Math.random() * 0.8) * speedScale,
    0.18 + Math.random() * 0.12,
    0.75 + Math.random() * 0.4,
    Math.random() > 0.35 ? COLORS.heart : COLORS.heartHighlight,
    'heart',
  );
}

function spawnKoBurst(callbacks: AiCallbacks, x: number, y: number): void {
  for (let i = 0; i < 12; i += 1) {
    const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.3;
    const speed = 1.6 + Math.random() * 2.2;
    callbacks.spawnParticle(
      x,
      y,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      0.16 + Math.random() * 0.12,
      0.5 + Math.random() * 0.35,
      i % 2 === 0 ? COLORS.star : COLORS.spearCore,
      i % 3 === 0 ? 'zap' : 'star',
    );
  }
}

function spawnSlapBurst(callbacks: AiCallbacks, x: number, y: number): void {
  for (let i = 0; i < 7; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.3 + Math.random() * 1.8;
    callbacks.spawnParticle(
      x,
      y,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      0.14 + Math.random() * 0.08,
      0.38 + Math.random() * 0.2,
      i % 2 === 0 ? COLORS.star : COLORS.spark,
      'spark',
    );
  }
}

function applyMagnetPull(
  android: AndroidState,
  gabriel: GabrielState,
  maze: MazeDefinition,
  dt: number,
): void {
  const { dx, dy, dist } = wrapDistance(
    android.x,
    android.y,
    gabriel.x,
    gabriel.y,
    maze.cols,
  );
  if (dist < 0.25 || dist > 8.5) return;

  const pullSpeed = 1.45 * (1 - Math.min(dist, 8.5) / 10.5);
  const nx = dx / dist;
  const ny = dy / dist;

  const nextX = wrapX(android.x + nx * pullSpeed * dt, maze.cols);
  const nextY = Math.max(0.5, Math.min(maze.rows - 0.5, android.y + ny * pullSpeed * dt));

  const tryXTile = posToTile(nextX, android.y, maze.cols, maze.rows);
  if (isWalkable(maze, tryXTile.col, tryXTile.row, false)) {
    android.x = nextX;
  }
  const tryYTile = posToTile(android.x, nextY, maze.cols, maze.rows);
  if (isWalkable(maze, tryYTile.col, tryYTile.row, false)) {
    android.y = nextY;
  }
}

export function updateAndroidsAI(ctx: AiContext, dt: number): void {
  const { maze, gabriel, androids, tigers, callbacks, isDemo = false } = ctx;
  const gabTile = posToTile(gabriel.x, gabriel.y, maze.cols, maze.rows);
  const fleeRadius = gabriel.ridingTigerId !== null ? 6.5 : 5.5;

  // 1. Check romance pair triggers between free androids.
  for (let i = 0; i < androids.length; i += 1) {
    const a = androids[i];
    if (a.caught || a.romancePartnerId !== null || a.romanceCooldown > 0) {
      continue;
    }
    const gabDistA = wrapDistance(a.x, a.y, gabriel.x, gabriel.y, maze.cols).dist;
    if (!isDemo && gabDistA < 1.5) continue;

    for (let j = i + 1; j < androids.length; j += 1) {
      const b = androids[j];
      if (b.caught || b.romancePartnerId !== null || b.romanceCooldown > 0) {
        continue;
      }
      const pairDist = wrapDistance(a.x, a.y, b.x, b.y, maze.cols);
      if (pairDist.dist > ROMANCE_TRIGGER_DIST) continue;

      const gabDistB = wrapDistance(b.x, b.y, gabriel.x, gabriel.y, maze.cols).dist;
      if (!isDemo && gabDistB < 1.5) continue;

      // Start romance moment!
      a.romancePartnerId = b.id;
      b.romancePartnerId = a.id;
      a.romanceTimer = ROMANCE_DURATION;
      b.romanceTimer = ROMANCE_DURATION;
      a.spearActive = false;
      b.spearActive = false;
      a.fleeing = false;
      b.fleeing = false;

      a.dir = vecToDir(pairDist.dx, pairDist.dy);
      b.dir = vecToDir(-pairDist.dx, -pairDist.dy);

      const midX = wrapX(a.x + pairDist.dx * 0.5, maze.cols);
      const midY = a.y + pairDist.dy * 0.5;
      for (let k = 0; k < 5; k += 1) {
        spawnHeartParticle(callbacks, midX, midY, 1.15);
      }
      if (!isDemo) {
        callbacks.emitSound('romanceStart');
        callbacks.spawnFloatingText(midX, midY - 0.55, '♥', COLORS.heart, 1.15);
      }
      break;
    }
  }

  // 2. Check tigers interrupting active romance pairs (Spear KO / playful break-up).
  for (let t = 0; t < tigers.length; t += 1) {
    const tiger = tigers[t];
    if (tiger.koTimer > 0) continue;

    for (let i = 0; i < androids.length; i += 1) {
      const a = androids[i];
      if (a.caught || a.romanceTimer <= 0) continue;

      const d = wrapDistance(a.x, a.y, tiger.x, tiger.y, maze.cols);
      if (d.dist > 1.15) continue;

      const partner = findAndroidById(androids, a.romancePartnerId);
      const hasSpearInPair = a.hasSpear || Boolean(partner?.hasSpear);

      breakRomancePair(a, partner, ROMANCE_COOLDOWN);

      if (hasSpearInPair && !tiger.riddenByGabriel) {
        tiger.koTimer = TIGER_KO_DURATION;
        tiger.slapPushTimer = 0;
        const striker = a.hasSpear ? a : partner!;
        striker.spearChargeTimer = 0.48;
        striker.slapCooldown = 2.6;
        spawnKoBurst(callbacks, tiger.x, tiger.y);
        if (!isDemo) {
          callbacks.emitSound('tigerKO');
          callbacks.addBonusScore(SCORE_TIGER_KO_WITNESS);
          callbacks.spawnFloatingText(
            tiger.x,
            tiger.y - 0.55,
            `SPEER-KO! +${SCORE_TIGER_KO_WITNESS}`,
            COLORS.star,
            1.15,
          );
        }
      } else if (!tiger.riddenByGabriel && tiger.slapPushTimer <= 0) {
        const len = Math.max(d.dist, 0.01);
        tiger.slapPushTimer = TIGER_SLAP_DURATION * 0.7;
        tiger.slapPushDir = { x: d.dx / len, y: d.dy / len };
        spawnSlapBurst(callbacks, tiger.x, tiger.y);
        if (!isDemo) {
          callbacks.emitSound('slapBonk');
          callbacks.spawnFloatingText(
            tiger.x,
            tiger.y - 0.5,
            'HEY!',
            COLORS.romanceGlow,
            0.95,
          );
        }
      }
      break;
    }
  }

  // 3. Update each android.
  for (let i = 0; i < androids.length; i += 1) {
    const android = androids[i];
    if (android.caught) {
      android.catchAnimTimer += dt;
      android.spearActive = false;
      continue;
    }

    android.romanceCooldown = Math.max(0, android.romanceCooldown - dt);
    android.slapCooldown = Math.max(0, android.slapCooldown - dt);
    android.spearChargeTimer = Math.max(0, android.spearChargeTimer - dt);
    android.aiTimer = Math.max(0, android.aiTimer - dt);

    // Romance state: stand still, face partner, emit hearts, spear disabled.
    if (android.romanceTimer > 0) {
      android.romanceTimer = Math.max(0, android.romanceTimer - dt);
      android.fleeing = false;
      android.spearActive = false;

      const partner = findAndroidById(androids, android.romancePartnerId);
      if (!partner || partner.caught) {
        breakRomancePair(android, partner, ROMANCE_COOLDOWN * 0.5);
      } else {
        const pd = wrapDistance(
          android.x,
          android.y,
          partner.x,
          partner.y,
          maze.cols,
        );
        android.dir = vecToDir(pd.dx, pd.dy);
        const targetAngle = Math.atan2(pd.dy, pd.dx);
        android.spearAngle +=
          shortestAngleDiff(android.spearAngle, targetAngle) *
          Math.min(1, dt * 8);

        if (Math.random() < dt * 3.8) {
          spawnHeartParticle(callbacks, android.x, android.y, 0.9);
        }

        if (android.romanceTimer <= 0) {
          breakRomancePair(android, partner, ROMANCE_COOLDOWN);
        }
      }
      continue;
    }

    // Playful spear slap against passing un-ridden tigers.
    if (android.hasSpear && android.slapCooldown <= 0) {
      for (let t = 0; t < tigers.length; t += 1) {
        const tiger = tigers[t];
        if (tiger.koTimer > 0 || tiger.riddenByGabriel || tiger.slapPushTimer > 0) {
          continue;
        }
        const td = wrapDistance(android.x, android.y, tiger.x, tiger.y, maze.cols);
        if (td.dist <= 0.95) {
          const len = Math.max(td.dist, 0.01);
          tiger.slapPushTimer = TIGER_SLAP_DURATION;
          tiger.slapPushDir = { x: td.dx / len, y: td.dy / len };
          android.slapCooldown = 2.8;
          android.spearChargeTimer = 0.35;
          spawnSlapBurst(callbacks, tiger.x, tiger.y);
          if (!isDemo) {
            callbacks.emitSound('slapBonk');
            callbacks.spawnFloatingText(
              tiger.x,
              tiger.y - 0.45,
              'BONK!',
              COLORS.star,
              0.92,
            );
          }
          break;
        }
      }
    }

    const toGab = wrapDistance(
      android.x,
      android.y,
      gabriel.x,
      gabriel.y,
      maze.cols,
    );
    const shouldFlee = !isDemo && toGab.dist <= fleeRadius;
    android.fleeing = shouldFlee;

    let speed = (shouldFlee ? ANDROID_FLEE_SPEED : ANDROID_BASE_SPEED) *
      maze.androidSpeedFactor;
    if (gabriel.magnetTimer > 0 && !isDemo) {
      speed *= ANDROID_MAGNET_SPEED_FACTOR;
    }
    android.speed = speed;

    const curTile = posToTile(android.x, android.y, maze.cols, maze.rows);
    const curCenter = tileCenter(curTile.col, curTile.row);
    const nearCenter =
      Math.hypot(android.x - curCenter.x, android.y - curCenter.y) < 0.14;

    if (android.dir === 'none') {
      android.dir = pickRandomWalkableDir(
        maze,
        curTile.col,
        curTile.row,
        'none',
        false,
      );
    }

    const moved = moveEntityOnGrid(android, maze, speed * dt, false);

    if (moved.hitWall || (moved.crossedCenter && android.aiTimer <= 0) || (nearCenter && android.aiTimer <= 0)) {
      const tile = posToTile(android.x, android.y, maze.cols, maze.rows);
      if (shouldFlee) {
        android.dir = findBestNextDir(
          maze,
          tile.col,
          tile.row,
          gabTile.col,
          gabTile.row,
          'flee',
          android.dir,
          false,
        );
        android.aiTimer = 0.08;
      } else {
        // Occasionally wander toward another free android to encourage romance scenes!
        let romanceTarget: AndroidState | null = null;
        if (android.romanceCooldown <= 0 && Math.random() < 0.65) {
          let bestD = Number.POSITIVE_INFINITY;
          for (let j = 0; j < androids.length; j += 1) {
            const other = androids[j];
            if (
              other.id === android.id ||
              other.caught ||
              other.romancePartnerId !== null ||
              other.romanceCooldown > 0
            ) {
              continue;
            }
            const d = wrapDistance(
              android.x,
              android.y,
              other.x,
              other.y,
              maze.cols,
            ).dist;
            if (d < bestD && d < 7.5) {
              bestD = d;
              romanceTarget = other;
            }
          }
        }

        if (romanceTarget) {
          const targetTile = posToTile(
            romanceTarget.x,
            romanceTarget.y,
            maze.cols,
            maze.rows,
          );
          android.dir = findBestNextDir(
            maze,
            tile.col,
            tile.row,
            targetTile.col,
            targetTile.row,
            'chase',
            android.dir,
            false,
          );
          android.aiTimer = 0.25;
        } else {
          android.dir = pickRandomWalkableDir(
            maze,
            tile.col,
            tile.row,
            android.dir,
            false,
          );
          android.aiTimer = moved.hitWall ? 0.04 : 0.28;
        }
      }
    }

    if (gabriel.magnetTimer > 0 && !isDemo) {
      applyMagnetPull(android, gabriel, maze, dt);
    }

    android.spearActive = android.hasSpear && android.romanceTimer <= 0;
    const targetSpearAngle = dirToAngle(android.dir);
    android.spearAngle +=
      shortestAngleDiff(android.spearAngle, targetSpearAngle) *
      Math.min(1, dt * 12);
    android.walkPhase += speed * dt * 2.4;
  }
}

export function updateTigersAI(ctx: AiContext, dt: number): void {
  const { maze, gabriel, androids, tigers, callbacks, isDemo = false } = ctx;

  for (let i = 0; i < tigers.length; i += 1) {
    const tiger = tigers[i];
    tiger.mountCooldown = Math.max(0, tiger.mountCooldown - dt);
    tiger.aiTimer = Math.max(0, tiger.aiTimer - dt);

    // Ridden tiger: boost countdown & FX (player movement happens in GameEngine).
    if (tiger.riddenByGabriel) {
      const prevStep = Math.floor(tiger.panicPhase / 1.8);
      tiger.boostTimer = Math.max(0, tiger.boostTimer - dt);
      tiger.panicPhase += dt * 8.2;
      tiger.waddlePhase += dt * 14.0;
      const nextStep = Math.floor(tiger.panicPhase / 1.8);

      if (Math.random() < dt * 24) {
        const backAngle = dirToAngle(oppositeDir(tiger.dir)) + (Math.random() - 0.5) * 0.7;
        const speed = 0.9 + Math.random() * 1.6;
        const isSpark = gabriel.treatTimer > 0 && Math.random() < 0.55;
        callbacks.spawnParticle(
          tiger.x + Math.cos(backAngle) * 0.28,
          tiger.y + Math.sin(backAngle) * 0.28,
          Math.cos(backAngle) * speed,
          Math.sin(backAngle) * speed,
          isSpark ? 0.14 : 0.2,
          isSpark ? 0.28 : 0.42,
          isSpark ? COLORS.star : COLORS.dust,
          isSpark ? 'spark' : 'dust',
        );
      }

      if (!isDemo && nextStep > prevStep) {
        callbacks.emitSound('tigerBoostStep');
      }
      continue;
    }

    // KO state: dizzy countdown, then head back to spawn.
    if (tiger.koTimer > 0) {
      tiger.koTimer = Math.max(0, tiger.koTimer - dt);
      tiger.waddlePhase += dt * 2.5;
      if (tiger.koTimer <= 0) {
        tiger.targetTile = { col: tiger.spawnCol, row: tiger.spawnRow };
        tiger.aiTimer = 0;
      }
      continue;
    }

    // Slap push state: slide briefly along push vector.
    if (tiger.slapPushTimer > 0) {
      tiger.slapPushTimer = Math.max(0, tiger.slapPushTimer - dt);
      const slideFactor = tiger.slapPushTimer / TIGER_SLAP_DURATION;
      const slideSpeed = 4.6 * (0.35 + slideFactor * 0.65);
      const nx = wrapX(tiger.x + tiger.slapPushDir.x * slideSpeed * dt, maze.cols);
      const ny = Math.max(
        0.5,
        Math.min(maze.rows - 0.5, tiger.y + tiger.slapPushDir.y * slideSpeed * dt),
      );
      const tx = posToTile(nx, tiger.y, maze.cols, maze.rows);
      if (isWalkable(maze, tx.col, tx.row, true)) {
        tiger.x = nx;
      }
      const ty = posToTile(tiger.x, ny, maze.cols, maze.rows);
      if (isWalkable(maze, ty.col, ty.row, true)) {
        tiger.y = ny;
      }
      tiger.waddlePhase += dt * 9;
      continue;
    }

    // Normal slow patrol targeting active romance pairs first!
    const speed = TIGER_BASE_SPEED * maze.tigerSpeedFactor;
    tiger.speed = speed;
    tiger.waddlePhase += speed * dt * 2.9;

    const curTile = posToTile(tiger.x, tiger.y, maze.cols, maze.rows);
    if (tiger.dir === 'none') {
      tiger.dir = pickRandomWalkableDir(
        maze,
        curTile.col,
        curTile.row,
        'none',
        true,
      );
    }

    const moved = moveEntityOnGrid(tiger, maze, speed * dt, true);

    if (moved.hitWall || moved.crossedCenter || tiger.aiTimer <= 0) {
      const tile = posToTile(tiger.x, tiger.y, maze.cols, maze.rows);

      // 1. Seek nearest active romance pair to break it up!
      let romanceTarget: AndroidState | null = null;
      let bestDist = Number.POSITIVE_INFINITY;
      for (let j = 0; j < androids.length; j += 1) {
        const a = androids[j];
        if (a.caught || a.romanceTimer <= 0) continue;
        const d = wrapDistance(tiger.x, tiger.y, a.x, a.y, maze.cols).dist;
        if (d < bestDist) {
          bestDist = d;
          romanceTarget = a;
        }
      }

      if (romanceTarget) {
        const targetTile = posToTile(
          romanceTarget.x,
          romanceTarget.y,
          maze.cols,
          maze.rows,
        );
        tiger.targetTile = targetTile;
        tiger.dir = findBestNextDir(
          maze,
          tile.col,
          tile.row,
          targetTile.col,
          targetTile.row,
          'chase',
          tiger.dir,
          true,
        );
        tiger.aiTimer = 0.25;
      } else if (tiger.targetTile) {
        if (
          tile.col === tiger.targetTile.col &&
          tile.row === tiger.targetTile.row
        ) {
          tiger.targetTile = null;
          tiger.dir = pickRandomWalkableDir(
            maze,
            tile.col,
            tile.row,
            tiger.dir,
            true,
          );
        } else {
          tiger.dir = findBestNextDir(
            maze,
            tile.col,
            tile.row,
            tiger.targetTile.col,
            tiger.targetTile.row,
            'chase',
            tiger.dir,
            true,
          );
        }
        tiger.aiTimer = 0.35;
      } else {
        tiger.dir = pickRandomWalkableDir(
          maze,
          tile.col,
          tile.row,
          tiger.dir,
          true,
        );
        tiger.aiTimer = moved.hitWall ? 0.06 : 0.45;
      }
    }
  }
}
