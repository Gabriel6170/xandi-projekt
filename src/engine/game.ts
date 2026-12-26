import {
  CATCH_RADIUS,
  COLORS,
  COMBO_WINDOW,
  DT_MAX,
  GABRIEL_BASE_SPEED,
  HIT_STOP_HURT,
  HIT_STOP_KISS,
  INVULN_DURATION,
  JOYSTICK_MAX_RADIUS,
  KISS_ANIM_DURATION,
  LEVEL_TIME_DEFAULT,
  MAX_HEARTS,
  MOUNT_RADIUS,
  POWERUP_LIFE,
  POWERUP_MAGNET_DURATION,
  POWERUP_SHIELD_DURATION,
  POWERUP_SPAWN_INTERVAL,
  POWERUP_TREAT_DURATION,
  SCORE_CATCH,
  SCORE_DOUBLE_ROMANCE_BONUS,
  SCORE_LEVEL_CLEAR,
  SCORE_POWERUP,
  SCORE_TIGER_CATCH_BONUS,
  SCORE_TIME_SECOND,
  SPEAR_HALF_ANGLE,
  SPEAR_RANGE,
  STORAGE_KEYS,
  TIGER_BOOST_DURATION,
  TIGER_BOOST_SPEED,
  TIGER_TREAT_BOOST_DURATION,
  TIGER_TREAT_SPEED_MULT,
  TILE,
  TIME_BONUS_CATCH,
  TIME_BONUS_DOUBLE,
} from '../constants';
import {
  moveEntityOnGrid,
  updateAndroidsAI,
  updateTigersAI,
  type AiCallbacks,
} from '../entities/ai';
import { getLevelConfig } from '../levels/mazes';
import type {
  AndroidState,
  ControlMode,
  Direction,
  FloatingText,
  GameCallbacks,
  GameMode,
  GameScreen,
  GabrielState,
  GridPos,
  HighScoreData,
  HudState,
  InputSnapshot,
  JoystickVisual,
  KissEffect,
  MazeDefinition,
  Particle,
  ParticleKind,
  PowerUpItem,
  PowerUpType,
  RenderState,
  SoundEvent,
  TigerState,
} from '../types';
import {
  CARDINAL_DIRS,
  dirToAngle,
  dirToVec,
  isWalkable,
  oppositeDir,
  posToTile,
  shortestAngleDiff,
  tileCenter,
  wrapDistance,
  wrapX,
} from './grid';

const ANDROID_VISOR_COLORS = [
  COLORS.androidVisorCyan,
  COLORS.androidVisorLime,
  COLORS.androidVisorAmber,
  COLORS.androidVisorViolet,
] as const;

const POWERUP_TYPES: readonly PowerUpType[] = [
  'magnet',
  'shield',
  'treat',
] as const;

const EMPTY_JOYSTICK: JoystickVisual = {
  active: false,
  originX: 0,
  originY: 0,
  currentX: 0,
  currentY: 0,
  radius: JOYSTICK_MAX_RADIUS,
  dx: 0,
  dy: 0,
};

function safeReadStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage errors in sandboxed/private environments.
  }
}

function loadHighScores(): HighScoreData {
  const raw = safeReadStorage(STORAGE_KEYS.highScore);
  if (!raw) {
    return { campaign: 0, endless: 0, bestCombo: 0 };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<HighScoreData>;
    return {
      campaign:
        typeof parsed.campaign === 'number' && Number.isFinite(parsed.campaign)
          ? Math.max(0, Math.floor(parsed.campaign))
          : 0,
      endless:
        typeof parsed.endless === 'number' && Number.isFinite(parsed.endless)
          ? Math.max(0, Math.floor(parsed.endless))
          : 0,
      bestCombo:
        typeof parsed.bestCombo === 'number' && Number.isFinite(parsed.bestCombo)
          ? Math.max(0, Math.floor(parsed.bestCombo))
          : 0,
    };
  } catch {
    return { campaign: 0, endless: 0, bestCombo: 0 };
  }
}

function loadControlMode(): ControlMode {
  const raw = safeReadStorage(STORAGE_KEYS.controlMode);
  if (raw === 'both' || raw === 'joystick' || raw === 'swipe') {
    return raw;
  }
  return 'both';
}

function loadBoolean(key: string, fallback: boolean): boolean {
  const raw = safeReadStorage(key);
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return fallback;
}

export class GameEngine {
  private readonly callbacks: GameCallbacks;

  private screen: GameScreen = 'start';
  private mode: GameMode = 'campaign';
  private level = 1;
  private maze: MazeDefinition;

  private gabriel!: GabrielState;
  private androids: AndroidState[] = [];
  private tigers: TigerState[] = [];
  private powerUps: PowerUpItem[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private kissEffects: KissEffect[] = [];

  private score = 0;
  private highScores: HighScoreData;
  private isNewRecord = false;
  private combo = 0;
  private maxCombo = 0;
  private comboTimer = 0;
  private timeLeft = LEVEL_TIME_DEFAULT;
  private maxTime = LEVEL_TIME_DEFAULT;
  private timeBonusEarned = 0;
  private lastTickSecond = 15;
  private endlessUnlocked = false;

  private controlMode: ControlMode;
  private muted: boolean;
  private musicEnabled: boolean;

  private joystick: JoystickVisual = { ...EMPTY_JOYSTICK };
  private mountableTigerId: number | null = null;

  private pendingAction = false;
  private powerUpSpawnTimer = POWERUP_SPAWN_INTERVAL;
  private nextPowerUpId = 1;
  private powerUpCycleIndex = 0;

  private time = 0;
  private hitStopTimer = 0;
  private shakeIntensity = 0;
  private shakeX = 0;
  private shakeY = 0;
  private flashColor: string | null = null;
  private flashAlpha = 0;
  private countdownOverlay = 0;

  private hudEmitTimer = 0;
  private demoAiTimer = 0;

  private readonly aiCallbacks: AiCallbacks = {
    emitSound: (event) => this.emitSound(event),
    spawnParticle: (x, y, vx, vy, size, life, color, kind) =>
      this.spawnParticle(x, y, vx, vy, size, life, color, kind),
    spawnFloatingText: (x, y, text, color, scale) =>
      this.spawnFloatingText(x, y, text, color, scale),
    addBonusScore: (amount) => this.addScore(amount),
  };

  constructor(callbacks: GameCallbacks = {}) {
    this.callbacks = callbacks;
    this.highScores = loadHighScores();
    this.controlMode = loadControlMode();
    this.muted = loadBoolean(STORAGE_KEYS.muted, false);
    this.musicEnabled = loadBoolean(STORAGE_KEYS.musicEnabled, true);
    this.endlessUnlocked =
      this.highScores.campaign > 0 || this.highScores.endless > 0;

    this.maze = getLevelConfig(1, 'campaign');
    this.setupLevel(1, 'campaign', true);
    this.screen = 'start';
    this.emitHud();
  }

  public startGame(mode: GameMode, startLevel = 1): void {
    this.mode = mode;
    this.level = Math.max(1, Math.floor(startLevel));
    this.score = 0;
    this.isNewRecord = false;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.timeBonusEarned = 0;
    this.pendingAction = false;
    this.hitStopTimer = 0;
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.flashColor = null;

    this.setupLevel(this.level, this.mode, false);
    this.screen = 'playing';
    this.emitHud();
  }

  public nextLevel(): void {
    this.level += 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.timeBonusEarned = 0;
    this.pendingAction = false;
    this.hitStopTimer = 0;
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.flashColor = null;

    this.setupLevel(this.level, this.mode, false);
    this.screen = 'playing';
    this.emitHud();
  }

  public restartLevel(): void {
    this.combo = 0;
    this.comboTimer = 0;
    this.timeBonusEarned = 0;
    this.pendingAction = false;
    this.hitStopTimer = 0;
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.flashColor = null;

    this.setupLevel(this.level, this.mode, false);
    this.screen = 'playing';
    this.emitHud();
  }

  public togglePause(): void {
    if (this.screen === 'playing') {
      this.setPaused(true);
    } else if (this.screen === 'paused') {
      this.setPaused(false);
    }
  }

  public setPaused(paused: boolean): void {
    if (paused && this.screen === 'playing') {
      this.screen = 'paused';
      this.joystick = { ...EMPTY_JOYSTICK };
      this.emitHud();
    } else if (!paused && this.screen === 'paused') {
      this.screen = 'playing';
      this.emitHud();
    }
  }

  public goToStart(): void {
    this.screen = 'start';
    this.mode = 'campaign';
    this.level = 1;
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.isNewRecord = false;
    this.timeBonusEarned = 0;
    this.pendingAction = false;
    this.hitStopTimer = 0;
    this.shakeIntensity = 0;
    this.flashAlpha = 0;
    this.flashColor = null;
    this.joystick = { ...EMPTY_JOYSTICK };

    this.setupLevel(1, 'campaign', true);
    this.emitHud();
  }

  public setControlMode(mode: ControlMode): void {
    this.controlMode = mode;
    safeWriteStorage(STORAGE_KEYS.controlMode, mode);
    this.emitHud();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    safeWriteStorage(STORAGE_KEYS.muted, String(muted));
    this.emitHud();
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    safeWriteStorage(STORAGE_KEYS.musicEnabled, String(enabled));
    this.emitHud();
  }

  public applyInput(input: InputSnapshot): void {
    this.joystick = { ...input.joystick };

    if (input.pausePressed) {
      if (this.screen === 'playing' || this.screen === 'paused') {
        this.emitSound('uiClick');
        this.togglePause();
      }
      return;
    }

    if (this.screen !== 'playing') {
      return;
    }

    if (input.dir !== 'none') {
      this.gabriel.nextDir = input.dir;
    }

    if (input.actionPressed) {
      this.pendingAction = true;
    }
  }

  public triggerAction(): void {
    if (this.screen === 'playing') {
      this.pendingAction = true;
    }
  }

  public step(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), DT_MAX);
    this.time += dt;

    // Always decay camera shake & screen flash gently.
    if (this.shakeIntensity > 0) {
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.4);
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.6);
      if (this.flashAlpha <= 0) {
        this.flashColor = null;
      }
    }

    this.updateEffects(dt);

    if (this.screen === 'start') {
      this.stepDemo(dt);
      return;
    }

    if (this.screen !== 'playing') {
      return;
    }

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    // Update player & combo timers.
    this.gabriel.invulnTimer = Math.max(0, this.gabriel.invulnTimer - dt);
    this.gabriel.kissTimer = Math.max(0, this.gabriel.kissTimer - dt);
    if (this.gabriel.kissTimer <= 0) {
      this.gabriel.kissTargetPos = null;
    }
    this.gabriel.shieldTimer = Math.max(0, this.gabriel.shieldTimer - dt);
    this.gabriel.magnetTimer = Math.max(0, this.gabriel.magnetTimer - dt);
    this.gabriel.treatTimer = Math.max(0, this.gabriel.treatTimer - dt);
    this.gabriel.dismountCooldown = Math.max(
      0,
      this.gabriel.dismountCooldown - dt,
    );
    this.gabriel.scarfWave += dt * 7.5;

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer <= 0) {
        this.combo = 0;
      }
    }

    // Countdown timer.
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft > 0 && this.timeLeft <= 15) {
      const whole = Math.ceil(this.timeLeft);
      if (whole < this.lastTickSecond) {
        this.lastTickSecond = whole;
        this.emitSound('timerTick');
      }
    }
    if (this.timeLeft <= 0) {
      this.triggerGameOver();
      return;
    }

    // Handle action input (mount / dismount tiger).
    this.updateMountableTiger();
    if (this.pendingAction) {
      this.pendingAction = false;
      this.handleMountAction();
    }

    // Move Gabriel (or ridden tiger).
    this.updatePlayerMovement(dt);

    // Update AI for androids and tigers.
    const aiCtx = {
      maze: this.maze,
      gabriel: this.gabriel,
      androids: this.androids,
      tigers: this.tigers,
      callbacks: this.aiCallbacks,
      isDemo: false,
    };
    updateAndroidsAI(aiCtx, dt);
    updateTigersAI(aiCtx, dt);

    // Check auto-dismount if tiger boost ended.
    const riddenTiger = this.getRiddenTiger();
    if (riddenTiger) {
      if (riddenTiger.boostTimer <= 0) {
        this.dismountTiger(riddenTiger);
      } else {
        this.gabriel.x = riddenTiger.x;
        this.gabriel.y = riddenTiger.y;
        this.gabriel.dir = riddenTiger.dir;
        if (riddenTiger.dir !== 'none') {
          this.gabriel.facingAngle = dirToAngle(riddenTiger.dir);
        }
      }
    }

    // Update power-ups.
    this.updatePowerUps(dt);

    // Check collisions between Gabriel and androids (catch or spear hit).
    this.checkAndroidCollisions();
    if (this.screen !== 'playing') {
      return;
    }

    // Refresh mountable tiger indicator after movement.
    this.updateMountableTiger();

    // Check level clear condition.
    const remaining = this.countRemainingAndroids();
    if (remaining === 0) {
      this.triggerLevelClear();
      return;
    }

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.1) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  public getHudState(): HudState {
    const ridden = this.getRiddenTiger();
    const boostRatio =
      ridden && ridden.maxBoost > 0
        ? Math.max(0, Math.min(1, ridden.boostTimer / ridden.maxBoost))
        : 0;
    const modeHighScore =
      this.mode === 'endless' ? this.highScores.endless : this.highScores.campaign;

    return {
      screen: this.screen,
      mode: this.mode,
      level: this.level,
      levelName: this.maze.name,
      score: this.score,
      highScore: modeHighScore,
      isNewRecord: this.isNewRecord,
      combo: this.combo,
      maxCombo: this.maxCombo,
      remainingAndroids: this.countRemainingAndroids(),
      totalAndroids: this.androids.length,
      hearts: this.gabriel.hearts,
      maxHearts: this.gabriel.maxHearts,
      timeLeft: this.timeLeft,
      maxTime: this.maxTime,
      timeBonusEarned: this.timeBonusEarned,
      riding: ridden !== null,
      boostRatio,
      canMountTiger:
        ridden === null &&
        this.mountableTigerId !== null &&
        this.gabriel.dismountCooldown <= 0,
      magnetRatio: Math.max(
        0,
        Math.min(1, this.gabriel.magnetTimer / POWERUP_MAGNET_DURATION),
      ),
      shieldRatio: Math.max(
        0,
        Math.min(1, this.gabriel.shieldTimer / POWERUP_SHIELD_DURATION),
      ),
      treatRatio: Math.max(
        0,
        Math.min(1, this.gabriel.treatTimer / POWERUP_TREAT_DURATION),
      ),
      controlMode: this.controlMode,
      muted: this.muted,
      musicEnabled: this.musicEnabled,
      endlessUnlocked: this.endlessUnlocked,
      waveLabel:
        this.mode === 'endless' ? `WELLE ${this.level}` : `LEVEL ${this.level}`,
    };
  }

  public getRenderState(): RenderState {
    return {
      maze: this.maze,
      gabriel: this.gabriel,
      androids: this.androids,
      tigers: this.tigers,
      powerUps: this.powerUps,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      kissEffects: this.kissEffects,
      mountableTigerId: this.mountableTigerId,
      joystick: this.joystick,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      flashColor: this.flashColor,
      flashAlpha: this.flashAlpha,
      time: this.time,
      hitStopTimer: this.hitStopTimer,
      screen: this.screen,
      countdownOverlay: this.countdownOverlay,
    };
  }

  public getHighScores(): HighScoreData {
    return { ...this.highScores };
  }

  private setupLevel(level: number, mode: GameMode, isDemo: boolean): void {
    this.maze = getLevelConfig(level, mode);
    this.particles = [];
    this.floatingTexts = [];
    this.kissEffects = [];
    this.powerUps = [];
    this.mountableTigerId = null;

    const gSpawn = this.maze.gabrielSpawn;
    const gPos = tileCenter(gSpawn.col, gSpawn.row);
    this.gabriel = {
      x: gPos.x,
      y: gPos.y,
      dir: 'right',
      nextDir: 'right',
      speed: GABRIEL_BASE_SPEED,
      hearts: MAX_HEARTS,
      maxHearts: MAX_HEARTS,
      invulnTimer: 0,
      ridingTigerId: null,
      kissTimer: 0,
      kissTargetPos: null,
      shieldTimer: 0,
      magnetTimer: 0,
      treatTimer: 0,
      stridePhase: 0,
      scarfWave: 0,
      facingAngle: 0,
      dismountCooldown: 0,
    };

    // Spawn androids.
    this.androids = [];
    const aSpawns = this.maze.androidSpawns;
    const aCount = this.maze.androidCount;
    for (let i = 0; i < aCount; i += 1) {
      const sp = aSpawns[i % aSpawns.length] ?? { col: 1, row: 1 };
      const center = tileCenter(sp.col, sp.row);
      const hasSpear = i < this.maze.spearCount;
      const startDir = CARDINAL_DIRS[i % CARDINAL_DIRS.length];
      this.androids.push({
        id: i + 1,
        x: center.x,
        y: center.y,
        dir: startDir,
        speed: 0,
        hasSpear,
        spearActive: hasSpear,
        spearAngle: dirToAngle(startDir),
        spearChargeTimer: 0,
        romancePartnerId: null,
        romanceTimer: 0,
        romanceCooldown: 1.5 + Math.random() * 2.5,
        caught: false,
        catchAnimTimer: 0,
        fleeing: false,
        walkPhase: Math.random() * Math.PI * 2,
        suitHue: 215 + ((i * 23) % 45),
        visorColor: ANDROID_VISOR_COLORS[i % ANDROID_VISOR_COLORS.length],
        slapCooldown: 0,
        targetTile: null,
        aiTimer: Math.random() * 0.25,
      });
    }

    // Spawn guard tigers.
    this.tigers = [];
    const tSpawns = this.maze.tigerSpawns;
    const tCount = this.maze.tigerCount;
    for (let i = 0; i < tCount; i += 1) {
      const sp = tSpawns[i % tSpawns.length] ?? {
        col: Math.floor(this.maze.cols / 2),
        row: Math.floor(this.maze.rows / 2),
      };
      const center = tileCenter(sp.col, sp.row);
      this.tigers.push({
        id: i + 1,
        x: center.x,
        y: center.y,
        dir: i % 2 === 0 ? 'left' : 'right',
        speed: 0,
        koTimer: 0,
        slapPushTimer: 0,
        slapPushDir: { x: 0, y: 0 },
        riddenByGabriel: false,
        boostTimer: 0,
        maxBoost: TIGER_BOOST_DURATION,
        waddlePhase: Math.random() * Math.PI * 2,
        panicPhase: 0,
        spawnCol: sp.col,
        spawnRow: sp.row,
        aiTimer: Math.random() * 0.3,
        targetTile: null,
        mountCooldown: 0,
      });
    }

    this.maxTime = this.maze.timeLimit || LEVEL_TIME_DEFAULT;
    this.timeLeft = this.maxTime;
    this.lastTickSecond = 16;
    this.powerUpSpawnTimer = POWERUP_SPAWN_INTERVAL;
    this.hudEmitTimer = 0;
    this.demoAiTimer = 0;

    // Immediately spawn 1 starter power-up so the maze feels rich right away.
    if (!isDemo) {
      this.spawnPowerUp();
    } else {
      this.spawnPowerUp();
    }
  }

  private stepDemo(dt: number): void {
    this.gabriel.scarfWave += dt * 7;
    this.demoAiTimer -= dt;

    const gTile = posToTile(
      this.gabriel.x,
      this.gabriel.y,
      this.maze.cols,
      this.maze.rows,
    );
    const moved = moveEntityOnGrid(
      this.gabriel,
      this.maze,
      GABRIEL_BASE_SPEED * 0.72 * dt,
      false,
    );
    this.gabriel.stridePhase += dt * 9;
    if (this.gabriel.dir !== 'none') {
      this.gabriel.facingAngle = dirToAngle(this.gabriel.dir);
    }

    if (moved.hitWall || moved.crossedCenter || this.demoAiTimer <= 0) {
      const reverse = oppositeDir(this.gabriel.dir);
      const valid: Direction[] = [];
      for (let i = 0; i < CARDINAL_DIRS.length; i += 1) {
        const d = CARDINAL_DIRS[i];
        const v = dirToVec(d);
        if (isWalkable(this.maze, gTile.col + v.x, gTile.row + v.y, false)) {
          valid.push(d);
        }
      }
      const pool =
        valid.length > 1 ? valid.filter((d) => d !== reverse) : valid;
      if (pool.length > 0) {
        this.gabriel.dir = pool[Math.floor(Math.random() * pool.length)];
        this.gabriel.nextDir = this.gabriel.dir;
      }
      this.demoAiTimer = moved.hitWall ? 0.05 : 0.45;
    }

    const aiCtx = {
      maze: this.maze,
      gabriel: this.gabriel,
      androids: this.androids,
      tigers: this.tigers,
      callbacks: this.aiCallbacks,
      isDemo: true,
    };
    updateAndroidsAI(aiCtx, dt);
    updateTigersAI(aiCtx, dt);

    for (let i = 0; i < this.powerUps.length; i += 1) {
      this.powerUps[i].pulsePhase += dt * 4.5;
    }
  }

  private updatePlayerMovement(dt: number): void {
    const ridden = this.getRiddenTiger();
    const mover = ridden ? ridden : this.gabriel;
    const speed = ridden
      ? TIGER_BOOST_SPEED *
        (this.gabriel.treatTimer > 0 ? TIGER_TREAT_SPEED_MULT : 1)
      : GABRIEL_BASE_SPEED;
    mover.speed = speed;

    const tile = posToTile(mover.x, mover.y, this.maze.cols, this.maze.rows);
    const currentTileType = this.maze.grid[tile.row]?.[tile.col];
    const allowHouse = currentTileType === TILE.TIGER_HOUSE;

    const desired = this.gabriel.nextDir;
    const current = mover.dir;
    const center = tileCenter(tile.col, tile.row);

    // Corner-snapping & input buffering (classic arcade feel).
    if (desired !== 'none' && desired !== current) {
      if (current === 'none') {
        const dv = dirToVec(desired);
        if (isWalkable(this.maze, tile.col + dv.x, tile.row + dv.y, allowHouse)) {
          mover.dir = desired;
        }
      } else if (desired === oppositeDir(current)) {
        mover.dir = desired;
      } else {
        const dv = dirToVec(desired);
        const cv = dirToVec(current);
        const axisDist =
          cv.x !== 0
            ? Math.abs(mover.x - center.x)
            : Math.abs(mover.y - center.y);
        if (
          axisDist <= 0.34 &&
          isWalkable(this.maze, tile.col + dv.x, tile.row + dv.y, allowHouse)
        ) {
          // Snap cleanly onto corridor intersection before turning.
          mover.x = center.x;
          mover.y = center.y;
          mover.dir = desired;
        }
      }
    }

    const stepDist = speed * dt;
    const moved = moveEntityOnGrid(mover, this.maze, stepDist, allowHouse);

    if (mover.dir !== 'none') {
      this.gabriel.facingAngle = dirToAngle(mover.dir);
    }

    if (!ridden) {
      if (!moved.hitWall && mover.dir !== 'none') {
        this.gabriel.stridePhase += speed * dt * 3.1;
      }
    } else {
      this.gabriel.x = ridden.x;
      this.gabriel.y = ridden.y;
      this.gabriel.dir = ridden.dir;
      this.gabriel.stridePhase += speed * dt * 2.2;
    }
  }

  private getRiddenTiger(): TigerState | null {
    if (this.gabriel.ridingTigerId === null) return null;
    for (let i = 0; i < this.tigers.length; i += 1) {
      if (this.tigers[i].id === this.gabriel.ridingTigerId) {
        return this.tigers[i];
      }
    }
    return null;
  }

  private updateMountableTiger(): void {
    if (this.gabriel.ridingTigerId !== null) {
      this.mountableTigerId = null;
      return;
    }
    let bestId: number | null = null;
    let bestDist = MOUNT_RADIUS;

    for (let i = 0; i < this.tigers.length; i += 1) {
      const tiger = this.tigers[i];
      if (tiger.koTimer > 0 || tiger.riddenByGabriel || tiger.mountCooldown > 0) {
        continue;
      }
      const d = wrapDistance(
        this.gabriel.x,
        this.gabriel.y,
        tiger.x,
        tiger.y,
        this.maze.cols,
      ).dist;
      if (d <= bestDist) {
        bestDist = d;
        bestId = tiger.id;
      }
    }

    this.mountableTigerId = bestId;
  }

  private handleMountAction(): void {
    const ridden = this.getRiddenTiger();
    if (ridden) {
      this.dismountTiger(ridden);
      return;
    }

    if (
      this.mountableTigerId === null ||
      this.gabriel.dismountCooldown > 0
    ) {
      return;
    }

    const tiger = this.tigers.find((t) => t.id === this.mountableTigerId);
    if (!tiger || tiger.koTimer > 0 || tiger.mountCooldown > 0) {
      return;
    }

    const boostDuration =
      this.gabriel.treatTimer > 0
        ? TIGER_TREAT_BOOST_DURATION
        : TIGER_BOOST_DURATION;

    tiger.riddenByGabriel = true;
    tiger.slapPushTimer = 0;
    tiger.maxBoost = boostDuration;
    tiger.boostTimer = boostDuration;
    tiger.dir =
      this.gabriel.nextDir !== 'none' ? this.gabriel.nextDir : tiger.dir;

    this.gabriel.ridingTigerId = tiger.id;
    this.gabriel.x = tiger.x;
    this.gabriel.y = tiger.y;
    this.gabriel.dir = tiger.dir;
    this.mountableTigerId = null;

    this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
    this.spawnBurst(tiger.x, tiger.y, 10, COLORS.dust, 'dust', 2.4);
    this.spawnBurst(tiger.x, tiger.y, 6, COLORS.star, 'spark', 2.6);
    this.spawnFloatingText(
      tiger.x,
      tiger.y - 0.65,
      'TIGER-TURBO!',
      COLORS.tigerFurLight,
      1.18,
    );
    this.emitSound('tigerMount');
    this.emitHud();
  }

  private dismountTiger(tiger: TigerState): void {
    tiger.riddenByGabriel = false;
    tiger.boostTimer = 0;
    tiger.mountCooldown = 1.2;
    this.gabriel.ridingTigerId = null;
    this.gabriel.dismountCooldown = 0.45;
    this.spawnBurst(tiger.x, tiger.y, 8, COLORS.dust, 'dust', 1.8);
    this.emitSound('tigerDismount');
    this.emitHud();
  }

  private checkAndroidCollisions(): void {
    const riding = this.gabriel.ridingTigerId !== null;
    const effectiveCatchRadius = riding ? CATCH_RADIUS + 0.14 : CATCH_RADIUS;
    const effectiveSpearRange = Math.max(CATCH_RADIUS + 0.05, SPEAR_RANGE * 0.88);

    for (let i = 0; i < this.androids.length; i += 1) {
      const android = this.androids[i];
      if (android.caught) continue;

      const toGab = wrapDistance(
        android.x,
        android.y,
        this.gabriel.x,
        this.gabriel.y,
        this.maze.cols,
      );

      // 1. Check frontal spear hazard BEFORE allowing catch.
      if (
        android.hasSpear &&
        android.spearActive &&
        android.romanceTimer <= 0 &&
        this.gabriel.shieldTimer <= 0 &&
        toGab.dist <= effectiveSpearRange
      ) {
        const angleToGab = Math.atan2(toGab.dy, toGab.dx);
        const angleDiff = Math.abs(
          shortestAngleDiff(android.spearAngle, angleToGab),
        );
        if (angleDiff <= SPEAR_HALF_ANGLE) {
          this.handleSpearHit(android, toGab.dx, toGab.dy, toGab.dist);
          if (this.screen !== 'playing') {
            return;
          }
          continue;
        }
      }

      // 2. Passionate cartoon kiss catch!
      if (toGab.dist <= effectiveCatchRadius) {
        this.handleCatchAndroid(android);
        this.emitHud();
      }
    }
  }

  private handleSpearHit(
    android: AndroidState,
    dx: number,
    dy: number,
    dist: number,
  ): void {
    if (this.gabriel.invulnTimer > 0) {
      return;
    }

    android.spearChargeTimer = 0.4;
    this.gabriel.hearts = Math.max(0, this.gabriel.hearts - 1);
    this.gabriel.invulnTimer = INVULN_DURATION;
    this.combo = 0;
    this.comboTimer = 0;
    this.hitStopTimer = HIT_STOP_HURT;
    this.shakeIntensity = 0.48;
    this.flashColor = COLORS.danger;
    this.flashAlpha = 0.42;

    const ridden = this.getRiddenTiger();
    if (ridden) {
      ridden.riddenByGabriel = false;
      ridden.boostTimer = 0;
      ridden.mountCooldown = 1.6;
      this.gabriel.ridingTigerId = null;
      this.gabriel.dismountCooldown = 0.65;
    }

    // Push Gabriel gently back away from the spear tip if walkable.
    const nx = dist > 0.01 ? dx / dist : Math.cos(android.spearAngle);
    const ny = dist > 0.01 ? dy / dist : Math.sin(android.spearAngle);
    const pushX = wrapX(this.gabriel.x + nx * 0.65, this.maze.cols);
    const pushY = Math.max(
      0.5,
      Math.min(this.maze.rows - 0.5, this.gabriel.y + ny * 0.65),
    );
    const pt = posToTile(pushX, pushY, this.maze.cols, this.maze.rows);
    if (isWalkable(this.maze, pt.col, pt.row, false)) {
      this.gabriel.x = pushX;
      this.gabriel.y = pushY;
    }

    this.spawnBurst(this.gabriel.x, this.gabriel.y, 12, COLORS.spearCore, 'zap', 3.1);
    this.spawnFloatingText(
      this.gabriel.x,
      this.gabriel.y - 0.65,
      'AUTSCH!',
      COLORS.danger,
      1.2,
    );
    this.emitSound('spearZap');
    this.emitSound('hurt');

    if (this.gabriel.hearts <= 0) {
      this.triggerGameOver();
    } else {
      this.emitHud();
    }
  }

  private handleCatchAndroid(android: AndroidState): void {
    const partner =
      android.romancePartnerId !== null
        ? this.androids.find(
            (a) => a.id === android.romancePartnerId && !a.caught,
          ) ?? null
        : null;

    const isDouble =
      partner !== null &&
      (partner.romanceTimer > 0 ||
        wrapDistance(android.x, android.y, partner.x, partner.y, this.maze.cols)
          .dist <= 1.65);

    android.caught = true;
    android.catchAnimTimer = 0.001;
    android.romanceTimer = 0;
    android.romancePartnerId = null;
    android.spearActive = false;

    if (isDouble && partner) {
      partner.caught = true;
      partner.catchAnimTimer = 0.001;
      partner.romanceTimer = 0;
      partner.romancePartnerId = null;
      partner.spearActive = false;
    } else if (partner) {
      partner.romancePartnerId = null;
      partner.romanceTimer = 0;
    }

    const riding = this.gabriel.ridingTigerId !== null;
    this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
    if (isDouble) {
      this.combo += 1;
    }
    this.comboTimer = COMBO_WINDOW;
    if (this.combo > this.maxCombo) {
      this.maxCombo = this.combo;
    }
    if (this.maxCombo > this.highScores.bestCombo) {
      this.highScores.bestCombo = this.maxCombo;
      this.persistHighScores();
    }

    const baseScore =
      SCORE_CATCH +
      (riding ? SCORE_TIGER_CATCH_BONUS : 0) +
      (isDouble ? SCORE_DOUBLE_ROMANCE_BONUS : 0);
    const comboMult = 1 + (Math.max(1, this.combo) - 1) * 0.25;
    const gained = Math.round(baseScore * comboMult);
    this.addScore(gained);

    const timeBonus = isDouble ? TIME_BONUS_DOUBLE : TIME_BONUS_CATCH;
    this.timeLeft += timeBonus;
    this.maxTime = Math.max(this.maxTime, this.timeLeft);
    this.lastTickSecond = Math.max(this.lastTickSecond, Math.ceil(this.timeLeft));

    this.gabriel.kissTimer = KISS_ANIM_DURATION;
    this.gabriel.kissTargetPos = { x: android.x, y: android.y };
    this.hitStopTimer = isDouble ? HIT_STOP_KISS * 1.35 : HIT_STOP_KISS;
    this.shakeIntensity = Math.max(this.shakeIntensity, isDouble ? 0.34 : 0.2);
    this.flashColor = COLORS.heart;
    this.flashAlpha = isDouble ? 0.28 : 0.16;

    const kissAngle = Math.atan2(
      android.y - this.gabriel.y,
      wrapDistance(
        this.gabriel.x,
        this.gabriel.y,
        android.x,
        android.y,
        this.maze.cols,
      ).dx,
    );
    this.kissEffects.push({
      x: android.x,
      y: android.y,
      angle: kissAngle,
      life: 0.72,
      maxLife: 0.72,
      isDouble,
    });

    this.spawnBurst(
      android.x,
      android.y,
      isDouble ? 22 : 13,
      COLORS.heart,
      'heart',
      isDouble ? 3.2 : 2.3,
    );
    this.spawnBurst(
      android.x,
      android.y,
      isDouble ? 10 : 5,
      COLORS.heartHighlight,
      'spark',
      2.6,
    );

    if (isDouble) {
      this.spawnFloatingText(
        android.x,
        android.y - 0.75,
        `DOPPEL-KOMBO! +${gained}`,
        COLORS.star,
        1.28,
      );
      this.emitSound('doubleKiss');
    } else {
      const label =
        this.combo >= 3
          ? `SMOOCH x${this.combo}! +${gained}`
          : `+${gained}  +${timeBonus}s`;
      this.spawnFloatingText(
        android.x,
        android.y - 0.6,
        label,
        COLORS.heartHighlight,
        1.08,
      );
      this.emitSound('kiss');
    }
  }

  private updatePowerUps(dt: number): void {
    this.powerUpSpawnTimer -= dt;
    if (this.powerUpSpawnTimer <= 0 && this.powerUps.length < 2) {
      this.spawnPowerUp();
      this.powerUpSpawnTimer = POWERUP_SPAWN_INTERVAL;
    }

    for (let i = this.powerUps.length - 1; i >= 0; i -= 1) {
      const item = this.powerUps[i];
      item.pulsePhase += dt * 4.5;
      item.lifeTimer -= dt;

      if (item.lifeTimer <= 0) {
        this.spawnBurst(item.x, item.y, 6, COLORS.dust, 'spark', 1.4);
        this.powerUps.splice(i, 1);
        continue;
      }

      const d = wrapDistance(
        this.gabriel.x,
        this.gabriel.y,
        item.x,
        item.y,
        this.maze.cols,
      ).dist;

      if (d <= 0.7) {
        this.pickupPowerUp(item);
        this.powerUps.splice(i, 1);
      }
    }
  }

  private pickupPowerUp(item: PowerUpItem): void {
    this.addScore(SCORE_POWERUP);
    this.emitSound('powerUp');

    let color: string = COLORS.powerShield;
    let label = 'POWER!';

    if (item.type === 'magnet') {
      this.gabriel.magnetTimer = POWERUP_MAGNET_DURATION;
      color = COLORS.powerMagnet;
      label = 'MAGNET!';
    } else if (item.type === 'shield') {
      this.gabriel.shieldTimer = POWERUP_SHIELD_DURATION;
      color = COLORS.powerShield;
      label = 'SCHILD!';
    } else if (item.type === 'treat') {
      this.gabriel.treatTimer = POWERUP_TREAT_DURATION;
      color = COLORS.powerTreat;
      label = 'LECKERLI!';
      const ridden = this.getRiddenTiger();
      if (ridden) {
        ridden.maxBoost = TIGER_TREAT_BOOST_DURATION;
        ridden.boostTimer = TIGER_TREAT_BOOST_DURATION;
      }
    }

    this.spawnBurst(item.x, item.y, 12, color, 'star', 2.4);
    this.spawnFloatingText(item.x, item.y - 0.55, label, color, 1.15);
    this.emitHud();
  }

  private spawnPowerUp(): void {
    if (this.powerUps.length >= 2) return;

    const candidates = this.maze.powerUpSpawns.filter((sp) => {
      if (!isWalkable(this.maze, sp.col, sp.row, false)) return false;
      const occupied = this.powerUps.some(
        (p) => p.col === sp.col && p.row === sp.row,
      );
      if (occupied) return false;
      const c = tileCenter(sp.col, sp.row);
      const distToGab = wrapDistance(
        c.x,
        c.y,
        this.gabriel.x,
        this.gabriel.y,
        this.maze.cols,
      ).dist;
      return distToGab >= 1.5;
    });

    let chosen: GridPos | null = null;
    if (candidates.length > 0) {
      chosen = candidates[Math.floor(Math.random() * candidates.length)];
    } else {
      // Fallback: pick any walkable non-house floor tile.
      const fallback: GridPos[] = [];
      for (let r = 0; r < this.maze.rows; r += 1) {
        for (let c = 0; c < this.maze.cols; c += 1) {
          if (isWalkable(this.maze, c, r, false)) {
            fallback.push({ col: c, row: r });
          }
        }
      }
      if (fallback.length > 0) {
        chosen = fallback[Math.floor(Math.random() * fallback.length)];
      }
    }

    if (!chosen) return;

    const pos = tileCenter(chosen.col, chosen.row);
    const type = POWERUP_TYPES[this.powerUpCycleIndex % POWERUP_TYPES.length];
    this.powerUpCycleIndex += 1;

    this.powerUps.push({
      id: this.nextPowerUpId++,
      type,
      x: pos.x,
      y: pos.y,
      col: chosen.col,
      row: chosen.row,
      pulsePhase: 0,
      lifeTimer: POWERUP_LIFE,
    });
  }

  private triggerLevelClear(): void {
    this.timeBonusEarned =
      Math.floor(this.timeLeft) * SCORE_TIME_SECOND + SCORE_LEVEL_CLEAR;
    this.addScore(this.timeBonusEarned);
    this.endlessUnlocked = true;
    this.screen = 'levelClear';
    this.joystick = { ...EMPTY_JOYSTICK };
    this.flashColor = COLORS.success;
    this.flashAlpha = 0.25;
    this.emitSound('levelClear');
    this.emitHud();
  }

  private triggerGameOver(): void {
    this.screen = 'gameOver';
    this.joystick = { ...EMPTY_JOYSTICK };
    this.flashColor = COLORS.danger;
    this.flashAlpha = 0.45;
    this.persistHighScores();
    this.emitSound('gameOver');
    this.emitHud();
  }

  private addScore(amount: number): void {
    if (amount <= 0) return;
    this.score += amount;

    if (this.mode === 'endless') {
      if (this.score > this.highScores.endless) {
        this.highScores.endless = this.score;
        this.isNewRecord = true;
        this.persistHighScores();
      }
    } else if (this.score > this.highScores.campaign) {
      this.highScores.campaign = this.score;
      this.isNewRecord = true;
      this.endlessUnlocked = true;
      this.persistHighScores();
    }
  }

  private persistHighScores(): void {
    safeWriteStorage(STORAGE_KEYS.highScore, JSON.stringify(this.highScores));
  }

  private countRemainingAndroids(): number {
    let remaining = 0;
    for (let i = 0; i < this.androids.length; i += 1) {
      if (!this.androids[i].caught) remaining += 1;
    }
    return remaining;
  }

  private updateEffects(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
      if (p.kind === 'heart') {
        p.vy -= 0.45 * dt;
      } else if (p.kind === 'dust') {
        p.vx *= 0.94;
        p.vy *= 0.94;
      }
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i -= 1) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.96;
    }

    for (let i = this.kissEffects.length - 1; i >= 0; i -= 1) {
      const ke = this.kissEffects[i];
      ke.life -= dt;
      if (ke.life <= 0) {
        this.kissEffects.splice(i, 1);
      }
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    life: number,
    color: string,
    kind: ParticleKind,
  ): void {
    if (this.particles.length > 220) {
      this.particles.shift();
    }
    this.particles.push({
      x,
      y,
      vx,
      vy,
      size,
      life,
      maxLife: life,
      color,
      kind,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 6,
    });
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    kind: ParticleKind,
    maxSpeed: number,
  ): void {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = (0.35 + Math.random() * 0.65) * maxSpeed;
      this.spawnParticle(
        x,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        kind === 'heart' ? 0.18 + Math.random() * 0.14 : 0.14 + Math.random() * 0.1,
        0.45 + Math.random() * 0.35,
        color,
        kind,
      );
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1,
  ): void {
    this.floatingTexts.push({
      x,
      y,
      vy: -1.15,
      text,
      color,
      life: 1.05,
      maxLife: 1.05,
      scale,
    });
  }

  private emitSound(event: SoundEvent): void {
    this.callbacks.onSound?.(event);
  }

  private emitHud(): void {
    this.callbacks.onHudChange?.(this.getHudState());
  }
}
