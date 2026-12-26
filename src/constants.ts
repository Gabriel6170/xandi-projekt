export const TILE = {
  FLOOR: 0,
  WALL: 1,
  TUNNEL: 2,
  TIGER_HOUSE: 3,
} as const;

export const GRID_COLS = 15;
export const GRID_ROWS = 19;

export const STORAGE_KEYS = {
  highScore: 'neon_maze_gabriel_highscore_v1',
  controlMode: 'neon_maze_gabriel_control_mode_v1',
  muted: 'neon_maze_gabriel_muted_v1',
  musicEnabled: 'neon_maze_gabriel_music_enabled_v1',
} as const;

export const COLORS = {
  bg: '#090616',
  bgPanel: '#130d2a',
  gridLine: 'rgba(120, 96, 255, 0.14)',

  // Gabriel (cyan / gold cartoon hero)
  gabrielPrimary: '#38f2ff',
  gabrielSecondary: '#00a8e8',
  gabrielGold: '#ffd84d',
  gabrielScarf: '#ff4d9d',
  gabrielSkin: '#ffdfc4',
  gabrielOutline: '#060312',

  // Androids (dark anthracite / midnight blue + neon visors)
  androidSuit: '#1b2238',
  androidSuitLight: '#2c3658',
  androidOutline: '#070512',
  androidVisorCyan: '#4cf3ff',
  androidVisorLime: '#a3ff57',
  androidVisorAmber: '#ffbe3b',
  androidVisorViolet: '#c084fc',

  // Spears (neon red / magenta)
  spearCore: '#ff2e63',
  spearGlow: '#ff007f',
  spearTip: '#ffe3ec',

  // Tigers (warm orange / black stripes + safety belt / badge)
  tigerFur: '#ff8a24',
  tigerFurLight: '#ffb35c',
  tigerStripe: '#1a1118',
  tigerBelly: '#ffe4c4',
  tigerBelt: '#22c55e',
  tigerBadge: '#ffd84d',

  // Hearts & romance
  heart: '#ff4d9d',
  heartHighlight: '#ffc4e1',
  romanceGlow: '#ff70c6',

  // Power-ups
  powerMagnet: '#c084fc',
  powerShield: '#38f2ff',
  powerTreat: '#ffbe3b',

  // UI & FX
  textLight: '#f6f3ff',
  textMuted: '#a69fc9',
  danger: '#ff3b6b',
  success: '#4ade80',
  star: '#ffe066',
  spark: '#7ef9ff',
  dust: '#c9b8ff',
} as const;

// Speeds in tiles per second
export const GABRIEL_BASE_SPEED = 3.9;
export const ANDROID_BASE_SPEED = 3.35;
export const ANDROID_FLEE_SPEED = 4.35;
export const ANDROID_MAGNET_SPEED_FACTOR = 0.52;
export const TIGER_BASE_SPEED = 1.65;
export const TIGER_BOOST_SPEED = 6.55;
export const TIGER_TREAT_SPEED_MULT = 1.25;

// Timings & radii
export const LEVEL_TIME_DEFAULT = 90;
export const TIME_BONUS_CATCH = 3;
export const TIME_BONUS_DOUBLE = 7;
export const ROMANCE_DURATION = 1.5;
export const ROMANCE_COOLDOWN = 6.0;
export const ROMANCE_TRIGGER_DIST = 1.05;
export const CATCH_RADIUS = 0.62;
export const MOUNT_RADIUS = 1.35;
export const TIGER_BOOST_DURATION = 4.8;
export const TIGER_TREAT_BOOST_DURATION = 7.0;
export const TIGER_KO_DURATION = 4.0;
export const TIGER_SLAP_DURATION = 0.65;
export const SPEAR_RANGE = 1.05;
export const SPEAR_HALF_ANGLE = Math.PI * 0.36;
export const INVULN_DURATION = 1.8;
export const HIT_STOP_KISS = 0.08;
export const HIT_STOP_HURT = 0.12;
export const KISS_ANIM_DURATION = 0.72;
export const POWERUP_MAGNET_DURATION = 6.0;
export const POWERUP_SHIELD_DURATION = 7.5;
export const POWERUP_TREAT_DURATION = 7.0;
export const POWERUP_SPAWN_INTERVAL = 11.0;
export const POWERUP_LIFE = 14.0;
export const MAX_HEARTS = 3;
export const COMBO_WINDOW = 4.2;
export const SWIPE_THRESHOLD_PX = 18;
export const JOYSTICK_MAX_RADIUS = 56;
export const DT_MAX = 0.05;

// Scoring
export const SCORE_CATCH = 250;
export const SCORE_TIGER_CATCH_BONUS = 150;
export const SCORE_DOUBLE_ROMANCE_BONUS = 400;
export const SCORE_POWERUP = 100;
export const SCORE_TIGER_KO_WITNESS = 120;
export const SCORE_TIME_SECOND = 15;
export const SCORE_LEVEL_CLEAR = 1000;
