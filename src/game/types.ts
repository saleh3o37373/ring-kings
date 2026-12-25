export type Side = 0 | 1;

export type KitId =
  | 'crimson'
  | 'cobalt'
  | 'gold'
  | 'emerald'
  | 'obsidian'
  | 'frost';

export type BotDifficulty = 'easy' | 'medium' | 'hard';

export type ActionMove = 'jab' | 'slip';

export type FighterAction = 'idle' | 'jab' | 'slip' | 'hitstun' | 'down';

export type PunchHand = 'left' | 'right';

export type PunchPhase = 'startup' | 'active' | 'recovery';

export type MatchPhase =
  | 'lobby'
  | 'countdown'
  | 'fighting'
  | 'knockdown'
  | 'round_break'
  | 'finished';

export type FinishMethod = 'KO' | 'TKO' | 'DECISION' | 'DRAW';

export interface KitColors {
  readonly id: KitId;
  readonly name: string;
  readonly glove: string;
  readonly trunk: string;
  readonly trim: string;
  readonly accent: string;
}

export const KIT_IDS: readonly KitId[] = [
  'crimson',
  'cobalt',
  'gold',
  'emerald',
  'obsidian',
  'frost',
];

export const KITS: Record<KitId, KitColors> = {
  crimson: {
    id: 'crimson',
    name: 'Crimson',
    glove: '#d91e36',
    trunk: '#8f1224',
    trim: '#f5c451',
    accent: '#ff3b54',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt',
    glove: '#1d6ce0',
    trunk: '#103e8a',
    trim: '#e2ecff',
    accent: '#3d95ff',
  },
  gold: {
    id: 'gold',
    name: 'Gold',
    glove: '#d9a120',
    trunk: '#221d14',
    trim: '#ffe07a',
    accent: '#ffd043',
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald',
    glove: '#148a54',
    trunk: '#0d5435',
    trim: '#e6f5ec',
    accent: '#2fd087',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian',
    glove: '#25262e',
    trunk: '#121318',
    trim: '#c9ccd8',
    accent: '#7c8299',
  },
  frost: {
    id: 'frost',
    name: 'Frost',
    glove: '#dde8f5',
    trunk: '#6e8ba8',
    trim: '#ffffff',
    accent: '#8cd4ff',
  },
};

export const SIM = {
  DT: 1 / 60,

  // Full 2D Ring Arena Bounds (6.4m x 6.4m playable ring floor!)
  RING_LIMIT: 3.2,
  MIN_SEP: 1.18,
  SPAWN_DIST: 1.55,
  KD_RESET_DIST: 1.5,

  // Match Rules
  TOTAL_ROUNDS: 3,
  ROUND_DURATION: 90,
  ROUND_BREAK_DURATION: 3.0,
  COUNTDOWN_DURATION: 3.0,
  COUNT_INTERVAL: 1.0,

  // Vitals
  MAX_HP: 100,
  MAX_STAMINA: 100,
  STAMINA_REGEN: 38,
  STAMINA_REGEN_DELAY: 0.18,

  // Fast, Tangible, Responsive 360° Ring Footwork!
  WALK_SPEED_FWD: 6.4,
  WALK_SPEED_BACK: 5.6,
  WALK_SPEED_STRAFE: 6.2,
  WALK_ACCEL: 56,
  WALK_DECEL: 48,

  // Snappy Jab -> Lightning Double Jab -> Crushing Right Cross (1-1-2!)
  // Player/PvP jabs feel lightning crisp; Bot telegraphs clearly so dodging is fun & easy!
  JAB_STARTUP: 0.12,
  JAB_ACTIVE: 0.09,
  JAB_RECOVERY: 0.11,
  JAB_DMG: 8,
  JAB_STAM: 6,
  JAB_REACH: 2.45,
  JAB_LUNGE: 3.6,

  DOUBLE_JAB_STARTUP: 0.095,
  DOUBLE_JAB_ACTIVE: 0.09,
  DOUBLE_JAB_RECOVERY: 0.10,
  DOUBLE_JAB_DMG: 10,
  DOUBLE_JAB_STAM: 6,
  DOUBLE_JAB_REACH: 2.52,
  DOUBLE_JAB_LUNGE: 4.1,

  CROSS_STARTUP: 0.16,
  CROSS_ACTIVE: 0.095,
  CROSS_RECOVERY: 0.15,
  CROSS_DMG: 16,
  CROSS_STAM: 10,
  CROSS_REACH: 2.60,
  CROSS_LUNGE: 4.6,

  // Bot telegraph multiplier so human players can ALWAYS see & dodge bot punches cleanly!
  BOT_STARTUP_ADD: 0.16,

  JAB_CHAIN_WINDOW: 0.55,
  JAB_PUSHBACK: 0.28,
  JAB_HITSTUN: 0.20,
  JAB_HITSTOP: 0.038,

  // Super Responsive, Forgiving & Easy Directional Slip / Dodge!
  SLIP_DURATION: 0.42,
  SLIP_IFRAMES: 0.38, // Huge clean dodge window!
  SLIP_STAM: 5,
  SLIP_LATERAL_SPEED: 6.2,
  SLIP_BACK_SPEED: 4.2,
  PERFECT_SLIP_STAM_REFUND: 35,
  PERFECT_SLIP_COUNTER_WINDOW: 1.45,
  PERFECT_SLIP_COUNTER_MULT: 2.0,
  HITSTOP_SLIP: 0.06,
  HITSTOP_COUNTER: 0.09,

  // Input buffer & Knockdowns
  INPUT_BUFFER_WINDOW: 0.18,
  COMBO_WINDOW: 1.5,
  ROUND_BREAK_HP_RECOVERY: 0.30,
  KD_RECOVERY_FIRST: 0.45,
  KD_RECOVERY_SUBSEQUENT: 0.32,
  KD_MAX_PER_ROUND: 3,
  KD_MASH_GAIN_FIRST: 0.065,
  KD_MASH_GAIN_SECOND: 0.045,
  KD_MASH_GAIN_LATER: 0.032,
  KD_PROGRESS_DECAY: 0.04,
  KD_RESUME_INVULN: 0.65,
} as const;

export interface FighterConfig {
  name: string;
  kit: KitId;
  isBot?: boolean;
}

export interface FighterInput {
  /** Forward (+1 = W toward opponent) / Backward (-1 = S away) */
  moveF: number;
  /** Strafe Right (+1 = D) / Strafe Left (-1 = A) relative to facing opponent */
  moveS: number;
  action: ActionMove | null;
  /** Optional slip weave direction: -1 = left, 0 = duck/back, +1 = right */
  slipDir?: -1 | 0 | 1;
  mash: boolean;
}

export interface FighterMatchStats {
  thrown: number;
  landed: number;
  counters: number;
  perfectSlips: number;
  knockdownsScored: number;
  damageDealt: number;
}

export interface FighterState {
  side: Side;
  name: string;
  kit: KitId;
  isBot: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  action: FighterAction;
  actionTimer: number;
  actionDuration: number;
  actionStartup: number;
  actionActive: number;
  actionResolved: boolean;
  actionHitLanded: boolean;
  hand: PunchHand;
  /** 1 = Jab, 2 = Double Jab, 3 = Power Right Cross (1-1-2!) */
  jabStep: 1 | 2 | 3;
  lastJabAge: number;
  slipDir: -1 | 0 | 1;
  slipIFrames: number;
  canCounterCancel: boolean;
  counterWindowTimer: number;
  staminaRegenDelay: number;
  roundKnockdowns: number;
  totalKnockdowns: number;
  comboCount: number;
  comboTimer: number;
  flashTimer: number;
  invulnTimer: number;
  bufferedAction: ActionMove | null;
  bufferedSlipDir: -1 | 0 | 1 | undefined;
  bufferTimer: number;
  stats: FighterMatchStats;
}

export interface RoundScore {
  round: number;
  damageDealt: [number, number];
  landed: [number, number];
  counters: [number, number];
  knockdownsScored: [number, number];
  score: [number, number];
  finalized: boolean;
}

export interface MatchResult {
  winner: Side | null;
  method: FinishMethod;
  round: number;
  timeInRound: number;
  scores: [number, number];
  reason: string;
}

export interface MatchState {
  phase: MatchPhase;
  round: number;
  totalRounds: number;
  roundTime: number;
  elapsed: number;
  phaseTimer: number;
  lastCountdownInt: number;
  hitstopTimer: number;
  fighters: [FighterState, FighterState];
  rounds: RoundScore[];
  kdSide: Side | null;
  kdAttacker: Side | null;
  kdCount: number;
  kdTimer: number;
  kdProgress: number;
  kdMashGain: number;
  result: MatchResult | null;
}

export type CombatEvent =
  | { type: 'countdown'; value: number }
  | { type: 'bell'; round: number }
  | { type: 'round_start'; round: number }
  | { type: 'round_end'; round: number; score: [number, number] }
  | { type: 'jab_throw'; side: Side; hand: PunchHand; jabStep: 1 | 2 | 3; isCounter: boolean }
  | { type: 'slip'; side: Side; dir: -1 | 0 | 1 }
  | {
      type: 'hit';
      attacker: Side;
      defender: Side;
      hand: PunchHand;
      jabStep: 1 | 2 | 3;
      damage: number;
      isCounter: boolean;
      combo: number;
      x: number;
      z: number;
    }
  | {
      type: 'perfect_slip';
      side: Side;
      attacker: Side;
      dir: -1 | 0 | 1;
      refund: number;
    }
  | {
      type: 'knockdown';
      attacker: Side;
      defender: Side;
      roundKnockdowns: number;
      totalKnockdowns: number;
    }
  | { type: 'count'; value: number; side: Side }
  | { type: 'get_up'; side: Side; hp: number; count: number }
  | { type: 'ko'; winner: Side; loser: Side; method: 'KO' | 'TKO'; round: number }
  | { type: 'match_end'; result: MatchResult };

export interface StepResult {
  events: CombatEvent[];
}

export interface FighterSnapshot {
  side: Side;
  name: string;
  kit: KitId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  action: FighterAction;
  actionTimer: number;
  actionDuration: number;
  actionStartup: number;
  punchPhase: PunchPhase | null;
  hand: PunchHand;
  jabStep: 1 | 2 | 3;
  slipDir: -1 | 0 | 1;
  counterWindowTimer: number;
  roundKnockdowns: number;
  totalKnockdowns: number;
  comboCount: number;
  flashTimer: number;
  stats: FighterMatchStats;
}

export interface MatchSnapshot {
  phase: MatchPhase;
  round: number;
  totalRounds: number;
  roundTime: number;
  phaseTimer: number;
  hitstopTimer: number;
  fighters: [FighterSnapshot, FighterSnapshot];
  rounds: RoundScore[];
  kdSide: Side | null;
  kdAttacker: Side | null;
  kdCount: number;
  kdProgress: number;
  result: MatchResult | null;
}

const KIT_SET: ReadonlySet<string> = new Set(KIT_IDS);

export function isKitId(value: unknown): value is KitId {
  return typeof value === 'string' && KIT_SET.has(value);
}

export function isActionMove(value: unknown): value is ActionMove {
  return value === 'jab' || value === 'slip';
}
