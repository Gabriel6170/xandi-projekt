export type TileType = 0 | 1 | 2 | 3;

export type Direction = 'up' | 'down' | 'left' | 'right' | 'none';

export type ControlMode = 'both' | 'joystick' | 'swipe';

export type GameScreen =
  | 'start'
  | 'playing'
  | 'paused'
  | 'levelClear'
  | 'gameOver';

export type GameMode = 'campaign' | 'endless';

export type PowerUpType = 'magnet' | 'shield' | 'treat';

export type ParticleKind =
  | 'heart'
  | 'spark'
  | 'dust'
  | 'star'
  | 'zap'
  | 'ring';

export interface Vec2 {
  x: number;
  y: number;
}

export interface GridPos {
  col: number;
  row: number;
}

export interface MazeTheme {
  floor: string;
  floorAlt: string;
  wallFill: string;
  wallStroke: string;
  wallGlow: string;
  accent: string;
  grid: string;
}

export interface MazeDefinition {
  id: number;
  name: string;
  cols: number;
  rows: number;
  grid: number[][];
  theme: MazeTheme;
  gabrielSpawn: GridPos;
  tigerSpawns: GridPos[];
  androidSpawns: GridPos[];
  powerUpSpawns: GridPos[];
  warpRows: number[];
  androidCount: number;
  spearCount: number;
  tigerCount: number;
  androidSpeedFactor: number;
  tigerSpeedFactor: number;
  timeLimit: number;
}

export interface GabrielState {
  x: number;
  y: number;
  dir: Direction;
  nextDir: Direction;
  speed: number;
  hearts: number;
  maxHearts: number;
  invulnTimer: number;
  ridingTigerId: number | null;
  kissTimer: number;
  kissTargetPos: Vec2 | null;
  shieldTimer: number;
  magnetTimer: number;
  treatTimer: number;
  stridePhase: number;
  scarfWave: number;
  facingAngle: number;
  dismountCooldown: number;
}

export interface AndroidState {
  id: number;
  x: number;
  y: number;
  dir: Direction;
  speed: number;
  hasSpear: boolean;
  spearActive: boolean;
  spearAngle: number;
  spearChargeTimer: number;
  romancePartnerId: number | null;
  romanceTimer: number;
  romanceCooldown: number;
  caught: boolean;
  catchAnimTimer: number;
  fleeing: boolean;
  walkPhase: number;
  suitHue: number;
  visorColor: string;
  slapCooldown: number;
  targetTile: GridPos | null;
  aiTimer: number;
}

export interface TigerState {
  id: number;
  x: number;
  y: number;
  dir: Direction;
  speed: number;
  koTimer: number;
  slapPushTimer: number;
  slapPushDir: Vec2;
  riddenByGabriel: boolean;
  boostTimer: number;
  maxBoost: number;
  waddlePhase: number;
  panicPhase: number;
  spawnCol: number;
  spawnRow: number;
  aiTimer: number;
  targetTile: GridPos | null;
  mountCooldown: number;
}

export interface PowerUpItem {
  id: number;
  type: PowerUpType;
  x: number;
  y: number;
  col: number;
  row: number;
  pulsePhase: number;
  lifeTimer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  kind: ParticleKind;
  rotation: number;
  vRot: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface KissEffect {
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
  isDouble: boolean;
}

export interface JoystickVisual {
  active: boolean;
  originX: number;
  originY: number;
  currentX: number;
  currentY: number;
  radius: number;
  dx: number;
  dy: number;
}

export interface InputSnapshot {
  dir: Direction;
  actionPressed: boolean;
  pausePressed: boolean;
  joystick: JoystickVisual;
}

export type SoundEvent =
  | 'kiss'
  | 'doubleKiss'
  | 'romanceStart'
  | 'tigerMount'
  | 'tigerDismount'
  | 'tigerBoostStep'
  | 'spearZap'
  | 'tigerKO'
  | 'slapBonk'
  | 'powerUp'
  | 'hurt'
  | 'levelClear'
  | 'gameOver'
  | 'uiClick'
  | 'timerTick';

export interface HudState {
  screen: GameScreen;
  mode: GameMode;
  level: number;
  levelName: string;
  score: number;
  highScore: number;
  isNewRecord: boolean;
  combo: number;
  maxCombo: number;
  remainingAndroids: number;
  totalAndroids: number;
  hearts: number;
  maxHearts: number;
  timeLeft: number;
  maxTime: number;
  timeBonusEarned: number;
  riding: boolean;
  boostRatio: number;
  canMountTiger: boolean;
  magnetRatio: number;
  shieldRatio: number;
  treatRatio: number;
  controlMode: ControlMode;
  muted: boolean;
  musicEnabled: boolean;
  endlessUnlocked: boolean;
  waveLabel: string;
}

export interface RenderState {
  maze: MazeDefinition;
  gabriel: GabrielState;
  androids: AndroidState[];
  tigers: TigerState[];
  powerUps: PowerUpItem[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  kissEffects: KissEffect[];
  mountableTigerId: number | null;
  joystick: JoystickVisual;
  shakeX: number;
  shakeY: number;
  flashColor: string | null;
  flashAlpha: number;
  time: number;
  hitStopTimer: number;
  screen: GameScreen;
  countdownOverlay: number;
}

export interface GameCallbacks {
  onSound?: (event: SoundEvent) => void;
  onHudChange?: (hud: HudState) => void;
}

export interface HighScoreData {
  campaign: number;
  endless: number;
  bestCombo: number;
}
