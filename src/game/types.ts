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

  // Full 2D Ring Arena Bounds (8.4m x 8.4m visual ring -> 6.3m x 6.3m playable square)
  RING_LIMIT: 3.15,
  MIN_SEP: 1.15,
  SPAWN_DIST: 1.45,
  KD_RESET_DIST: 1.4,

  // Match Rules
  TOTAL_ROUNDS: 3,
  ROUND_DURATION: 90,
  ROUND_BREAK_DURATION: 3.0,
  COUNTDOWN_DURATION: 3.0,
  COUNT_INTERVAL: 1.0,

  // Vitals
  MAX_HP: 100,
  MAX_STAMINA: 100,
  STAMINA_REGEN: 32,
  STAMINA_REGEN_DELAY: 0.24,

  // Smooth 360° Ring Footwork
  WALK_SPEED_FWD: 4.5,
  WALK_SPEED_BACK: 3.9,
  WALK_SPEED_STRAFE: 4.3,
  WALK_ACCEL: 38,
  WALK_DECEL: 36,

  // Simple 1-2 Jab Timing (readable in First-Person so you can react & slip!)
  JAB_LEFT_STARTUP: 0.13,
  JAB_LEFT_ACTIVE: 0.08,
  JAB_LEFT_RECOVERY: 0.13,
  JAB_LEFT_DMG: 9,
  JAB_LEFT_STAM: 7,
  JAB_LEFT_REACH: 2.05,
  JAB_LEFT_LUNGE: 2.4,

  JAB_RIGHT_STARTUP: 0.165,
  JAB_RIGHT_ACTIVE: 0.085,
  JAB_RIGHT_RECOVERY: 0.16,
  JAB_RIGHT_DMG: 14,
  JAB_RIGHT_STAM: 11,
  JAB_RIGHT_REACH: 2.15,
  JAB_RIGHT_LUNGE: 3.2,

  JAB_CHAIN_WINDOW: 0.42,
  JAB_PUSHBACK: 0.32,
  JAB_HITSTUN: 0.22,
  JAB_HITSTOP: 0.04,

  // Crisp Directional Head Slip / Weave
  SLIP_DURATION: 0.34,
  SLIP_IFRAMES: 0.28,
  SLIP_STAM: 8,
  SLIP_LATERAL_SPEED: 4.6,
  SLIP_BACK_SPEED: 2.8,
  PERFECT_SLIP_STAM_REFUND: 30,
  PERFECT_SLIP_COUNTER_WINDOW: 1.25,
  PERFECT_SLIP_COUNTER_MULT: 2.0,
  HITSTOP_SLIP: 0.065,
  HITSTOP_COUNTER: 0.095,

  // Input buffer & Knockdowns
  INPUT_BUFFER_WINDOW: 0.15,
  COMBO_WINDOW: 1.35,
  ROUND_BREAK_HP_RECOVERY: 0.30,
  KD_RECOVERY_FIRST: 0.45,
  KD_RECOVERY_SUBSEQUENT: 0.32,
  KD_MAX_PER_ROUND: 3,
  KD_MASH_GAIN_FIRST: 0.065,
  KD_MASH_GAIN_SECOND: 0.045,
  KD_MASH_GAIN_LATER: 0.032,
  KD_PROGRESS_DECAY: 0.04,
  KD_RESUME_INVULN: 0.6,
} as const;

export interface FighterConfig {
  name: string;
  kit: KitId;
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
  x: number;
  z: number;
  vx: number;
  vz: number;
  /** World Y rotation facing opponent (atan2(dx, dz)) */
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
  nextHand: PunchHand;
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
  | { type: 'jab_throw'; side: Side; hand: PunchHand; isCounter: boolean }
  | { type: 'slip'; side: Side; dir: -1 | 0 | 1 }
  | {
      type: 'hit';
      attacker: Side;
      defender: Side;
      hand: PunchHand;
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
  punchPhase: PunchPhase | null;
  hand: PunchHand;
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
