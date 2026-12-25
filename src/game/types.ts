export type Side = 0 | 1;

export type ArchetypeId = 'technician' | 'slugger' | 'phantom' | 'ironchin';

export type KitId =
  | 'crimson'
  | 'cobalt'
  | 'gold'
  | 'emerald'
  | 'obsidian'
  | 'frost';

export type PunchMove = 'jab' | 'cross' | 'hook' | 'uppercut';

export type ActiveMove = PunchMove | 'slip' | 'dash';

export type FighterAction =
  | 'idle'
  | 'block'
  | PunchMove
  | 'slip'
  | 'dash'
  | 'hitstun'
  | 'guard_break'
  | 'down';

export type PunchPhase = 'startup' | 'active' | 'recovery';

export type MatchPhase =
  | 'lobby'
  | 'countdown'
  | 'fighting'
  | 'knockdown'
  | 'round_break'
  | 'finished';

export type FinishMethod = 'KO' | 'TKO' | 'DECISION' | 'DRAW';

export type AiDifficulty = 'rookie' | 'contender' | 'champion';

export interface ArchetypeStats {
  readonly speed: number;
  readonly power: number;
  readonly chin: number;
}

export interface ArchetypeDef {
  readonly id: ArchetypeId;
  readonly name: string;
  readonly tagline: string;
  readonly stats: ArchetypeStats;
  readonly speedMult: number;
  readonly powerMult: number;
  readonly chinMult: number;
  readonly guardMult: number;
  readonly slipWindowMult: number;
  readonly hpTakenMult: number;
  readonly rockResistMult: number;
}

export interface KitDef {
  readonly id: KitId;
  readonly name: string;
  readonly glove: string;
  readonly trunk: string;
  readonly trim: string;
  readonly accent: string;
}

export type SlipStyle = 'back' | 'duck' | 'side';

export const SLIP_STYLES: readonly SlipStyle[] = ['back', 'duck', 'side'];

export interface MoveSpec {
  readonly id: PunchMove;
  readonly startup: number;
  readonly active: number;
  readonly recovery: number;
  readonly reach: number;
  readonly lunge: number;
  readonly dmg: number;
  readonly stam: number;
  readonly guardDmg: number;
  readonly guardDmgMult: number;
  readonly pushback: number;
  readonly rockBuild: number;
  readonly hitstun: number;
  readonly blockstun: number;
  readonly hitstop: number;
  readonly heavy: boolean;
  readonly interruptsHeavy: boolean;
  readonly piercesLowGuard: boolean;
  readonly knocksDownRocked: boolean;
}

export const SIM = {
  DT: 1 / 60,
  RING_MIN_X: -3.3,
  RING_MAX_X: 3.3,
  MIN_SEP: 1.05,
  SPAWN_OFFSET_X: 1.35,
  KD_RESET_OFFSET_X: 1.25,
  TOTAL_ROUNDS: 3,
  ROUND_DURATION: 90,
  ROUND_BREAK_DURATION: 3.5,
  COUNTDOWN_DURATION: 3.0,
  COUNT_INTERVAL: 1.0,
  MAX_HP: 100,
  MAX_STAMINA: 100,
  BASE_MAX_GUARD: 100,
  BASE_WALK_SPEED: 4.8,
  WALK_ACCEL: 42,
  WALK_DECEL: 46,
  WALK_TURN_ACCEL: 62,
  BLOCK_WALK_MULT: 0.5,
  ROCKED_WALK_MULT: 0.48,
  BLOCK_DAMAGE_REDUCTION: 0.78,
  ROCKED_GUARD_DRAIN_MULT: 1.25,
  LOW_GUARD_PIERCE_RATIO: 0.35,
  UPPERCUT_PIERCE_DAMAGE_MULT: 0.75,
  GUARD_BREAK_DURATION: 0.75,
  GUARD_REGEN_RATE: 18,
  GUARD_REGEN_DELAY: 0.35,
  STAMINA_REGEN_IDLE: 26,
  STAMINA_REGEN_BLOCK: 12,
  STAMINA_REGEN_DELAY: 0.22,
  SLIP_DURATION: 0.27,
  SLIP_IFRAMES: 0.24,
  SLIP_STAM: 7,
  SLIP_SPEED_BACK: 4.2,
  SLIP_SPEED_SIDE: 2.8,
  SLIP_SPEED_DUCK: 0.5,
  PERFECT_SLIP_STAM_REFUND: 22,
  PERFECT_SLIP_COUNTER_WINDOW: 1.1,
  PERFECT_SLIP_COUNTER_MULT: 1.65,
  WHIFF_COUNTER_MULT: 1.45,
  DASH_DURATION: 0.15,
  DASH_IFRAMES: 0.12,
  DASH_CANCEL_RATIO: 0.67,
  DASH_STAM: 7,
  DASH_SPEED: 11.5,
  INPUT_BUFFER_WINDOW: 0.14,
  COMBO_LINK_WINDOW: 0.22,
  CHAIN_STARTUP_MULT: 0.8,
  MAX_CONSECUTIVE_JABS: 2,
  ROCKED_DURATION: 2.2,
  ROCKED_DAMAGE_WINDOW: 2.0,
  ROCKED_DAMAGE_THRESHOLD: 28,
  ROCK_DECAY_RATE: 8,
  ROCK_DECAY_DELAY: 0.6,
  ROCK_MAX: 100,
  COMBO_WINDOW: 1.25,
  ROUND_BREAK_HP_RECOVERY_RATIO: 0.28,
  KD_RECOVERY_RATIO_FIRST: 0.42,
  KD_RECOVERY_RATIO_SUBSEQUENT: 0.3,
  KD_MAX_PER_ROUND: 3,
  KD_MASH_GAIN_FIRST: 0.055,
  KD_MASH_GAIN_SECOND: 0.038,
  KD_MASH_GAIN_LATER: 0.028,
  KD_PROGRESS_DECAY: 0.04,
  KD_RESUME_INVULN: 0.5,
  INTERRUPT_EXTRA_STUN: 0.14,
  HITSTOP_COUNTER: 0.085,
  HITSTOP_SLIP: 0.045,
} as const;

export const COMBO_ROUTES: Record<PunchMove, readonly PunchMove[]> = {
  jab: ['jab', 'cross', 'hook'],
  cross: ['hook', 'uppercut'],
  hook: ['uppercut'],
  uppercut: [],
};

export const ARCHETYPE_IDS: readonly ArchetypeId[] = [
  'technician',
  'slugger',
  'phantom',
  'ironchin',
];

export const KIT_IDS: readonly KitId[] = [
  'crimson',
  'cobalt',
  'gold',
  'emerald',
  'obsidian',
  'frost',
];

export const PUNCH_MOVES: readonly PunchMove[] = [
  'jab',
  'cross',
  'hook',
  'uppercut',
];

export const ARCHETYPES: Record<ArchetypeId, ArchetypeDef> = {
  technician: {
    id: 'technician',
    name: 'THE TECHNICIAN',
    tagline: 'Balanced precision and crisp combinations',
    stats: { speed: 92, power: 86, chin: 88 },
    speedMult: 1.02,
    powerMult: 1.0,
    chinMult: 1.0,
    guardMult: 1.0,
    slipWindowMult: 1.0,
    hpTakenMult: 1.0,
    rockResistMult: 1.0,
  },
  slugger: {
    id: 'slugger',
    name: 'THE SLUGGER',
    tagline: 'Devastating knockout power in both hands',
    stats: { speed: 78, power: 99, chin: 90 },
    speedMult: 0.87,
    powerMult: 1.182,
    chinMult: 1.023,
    guardMult: 1.0,
    slipWindowMult: 1.0,
    hpTakenMult: 0.976,
    rockResistMult: 1.05,
  },
  phantom: {
    id: 'phantom',
    name: 'THE PHANTOM',
    tagline: 'Lightning footwork with +20% slip window',
    stats: { speed: 99, power: 80, chin: 82 },
    speedMult: 1.1,
    powerMult: 0.916,
    chinMult: 0.932,
    guardMult: 1.0,
    slipWindowMult: 1.2,
    hpTakenMult: 1.072,
    rockResistMult: 0.85,
  },
  ironchin: {
    id: 'ironchin',
    name: 'IRON CHIN',
    tagline: 'Fortress chin and 1.2× reinforced guard',
    stats: { speed: 80, power: 88, chin: 99 },
    speedMult: 0.89,
    powerMult: 1.028,
    chinMult: 1.125,
    guardMult: 1.2,
    slipWindowMult: 1.0,
    hpTakenMult: 0.868,
    rockResistMult: 1.275,
  },
};

export const KITS: Record<KitId, KitDef> = {
  crimson: {
    id: 'crimson',
    name: 'Crimson',
    glove: '#c82032',
    trunk: '#8f1624',
    trim: '#f5d27a',
    accent: '#ff4d5f',
  },
  cobalt: {
    id: 'cobalt',
    name: 'Cobalt',
    glove: '#1d56d8',
    trunk: '#153a94',
    trim: '#eaf2ff',
    accent: '#4d8aff',
  },
  gold: {
    id: 'gold',
    name: 'Gold',
    glove: '#d4a017',
    trunk: '#1b1b22',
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

export const MOVES: Record<PunchMove, MoveSpec> = {
  jab: {
    id: 'jab',
    startup: 0.075,
    active: 0.065,
    recovery: 0.1,
    reach: 1.75,
    lunge: 2.6,
    dmg: 7,
    stam: 6,
    guardDmg: 8,
    guardDmgMult: 1,
    pushback: 0.24,
    rockBuild: 6,
    hitstun: 0.19,
    blockstun: 0.09,
    hitstop: 0.032,
    heavy: false,
    interruptsHeavy: true,
    piercesLowGuard: false,
    knocksDownRocked: false,
  },
  cross: {
    id: 'cross',
    startup: 0.125,
    active: 0.075,
    recovery: 0.15,
    reach: 1.92,
    lunge: 3.6,
    dmg: 13,
    stam: 11,
    guardDmg: 14,
    guardDmgMult: 1,
    pushback: 0.56,
    rockBuild: 14,
    hitstun: 0.27,
    blockstun: 0.14,
    hitstop: 0.052,
    heavy: true,
    interruptsHeavy: false,
    piercesLowGuard: false,
    knocksDownRocked: false,
  },
  hook: {
    id: 'hook',
    startup: 0.155,
    active: 0.085,
    recovery: 0.17,
    reach: 1.68,
    lunge: 2.8,
    dmg: 17,
    stam: 15,
    guardDmg: 20,
    guardDmgMult: 1,
    pushback: 0.48,
    rockBuild: 28,
    hitstun: 0.34,
    blockstun: 0.17,
    hitstop: 0.068,
    heavy: true,
    interruptsHeavy: false,
    piercesLowGuard: false,
    knocksDownRocked: true,
  },
  uppercut: {
    id: 'uppercut',
    startup: 0.175,
    active: 0.085,
    recovery: 0.2,
    reach: 1.56,
    lunge: 2.4,
    dmg: 21,
    stam: 18,
    guardDmg: 24,
    guardDmgMult: 2.2,
    pushback: 0.72,
    rockBuild: 24,
    hitstun: 0.4,
    blockstun: 0.2,
    hitstop: 0.082,
    heavy: true,
    interruptsHeavy: false,
    piercesLowGuard: true,
    knocksDownRocked: true,
  },
};

export interface FighterConfig {
  name: string;
  archetype: ArchetypeId;
  kit: KitId;
}

export interface FighterInput {
  moveX: number;
  block: boolean;
  action: ActiveMove | null;
  dashDir?: -1 | 1;
  slipStyle?: SlipStyle;
  mash: boolean;
}

export interface RecentDamageEntry {
  time: number;
  amount: number;
}

export interface FighterMatchStats {
  thrown: number;
  landed: number;
  blocked: number;
  counters: number;
  perfectSlips: number;
  guardBreaks: number;
  knockdownsScored: number;
  damageDealt: number;
}

export interface FighterState {
  side: Side;
  name: string;
  archetype: ArchetypeId;
  kit: KitId;
  x: number;
  vx: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  guard: number;
  maxGuard: number;
  action: FighterAction;
  actionTimer: number;
  actionDuration: number;
  actionStartup: number;
  actionId: number;
  actionResolved: boolean;
  actionHitLanded: boolean;
  dashDir: -1 | 1;
  slipDir: -1 | 0 | 1;
  slipStyle: SlipStyle;
  slipIFrames: number;
  dashIFrames: number;
  canCounterCancel: boolean;
  consecutiveJabs: number;
  bufferedAction: ActiveMove | null;
  bufferedDashDir: -1 | 1 | undefined;
  bufferedSlipStyle: SlipStyle | undefined;
  bufferTimer: number;
  counterWindowTimer: number;
  counterWindowMult: number;
  rockedTimer: number;
  rockMeter: number;
  recentDamage: RecentDamageEntry[];
  staminaRegenDelay: number;
  guardRegenDelay: number;
  rockDecayDelay: number;
  roundKnockdowns: number;
  totalKnockdowns: number;
  lastPunch: PunchMove | null;
  lastPunchAge: number;
  comboCount: number;
  comboTimer: number;
  flashTimer: number;
  invulnTimer: number;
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
  nextActionId: number;
  fighters: [FighterState, FighterState];
  rounds: RoundScore[];
  kdSide: Side | null;
  kdAttacker: Side | null;
  kdCount: number;
  kdTimer: number;
  kdProgress: number;
  kdMashGain: number;
  kdDecayRate: number;
  result: MatchResult | null;
}

export type CombatEvent =
  | { type: 'countdown'; value: number }
  | { type: 'bell'; round: number }
  | { type: 'round_start'; round: number }
  | { type: 'round_end'; round: number; score: [number, number] }
  | { type: 'punch_throw'; side: Side; move: PunchMove }
  | { type: 'slip'; side: Side; style: SlipStyle; dir: -1 | 0 | 1 }
  | { type: 'dash'; side: Side; dir: -1 | 1; evasive: boolean }
  | {
      type: 'hit';
      attacker: Side;
      defender: Side;
      move: PunchMove;
      damage: number;
      isCounter: boolean;
      counterMult: number;
      piercedGuard: boolean;
      combo: number;
      x: number;
    }
  | {
      type: 'block';
      attacker: Side;
      defender: Side;
      move: PunchMove;
      chipDamage: number;
      guardDamage: number;
      guardRemaining: number;
      x: number;
    }
  | {
      type: 'counter';
      attacker: Side;
      defender: Side;
      move: PunchMove;
      mult: number;
    }
  | {
      type: 'interrupt';
      attacker: Side;
      defender: Side;
      interruptedMove: PunchMove;
    }
  | {
      type: 'perfect_slip';
      side: Side;
      attacker: Side;
      move: PunchMove;
      refund: number;
      window: number;
    }
  | {
      type: 'guard_break';
      attacker: Side;
      defender: Side;
      move: PunchMove;
    }
  | {
      type: 'rocked';
      side: Side;
      attacker: Side;
      duration: number;
    }
  | {
      type: 'knockdown';
      attacker: Side;
      defender: Side;
      roundKnockdowns: number;
      totalKnockdowns: number;
      causedByRocked: boolean;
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
  archetype: ArchetypeId;
  kit: KitId;
  x: number;
  vx: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  guard: number;
  maxGuard: number;
  action: FighterAction;
  actionTimer: number;
  actionDuration: number;
  punchPhase: PunchPhase | null;
  dashDir: -1 | 1;
  slipDir: -1 | 0 | 1;
  slipStyle: SlipStyle;
  counterWindowTimer: number;
  rockedTimer: number;
  rockMeter: number;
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

const ARCHETYPE_SET: ReadonlySet<string> = new Set(ARCHETYPE_IDS);
const KIT_SET: ReadonlySet<string> = new Set(KIT_IDS);
const PUNCH_SET: ReadonlySet<string> = new Set(PUNCH_MOVES);
const SLIP_STYLE_SET: ReadonlySet<string> = new Set(SLIP_STYLES);

export function isArchetypeId(value: unknown): value is ArchetypeId {
  return typeof value === 'string' && ARCHETYPE_SET.has(value);
}

export function isKitId(value: unknown): value is KitId {
  return typeof value === 'string' && KIT_SET.has(value);
}

export function isPunchMove(value: unknown): value is PunchMove {
  return typeof value === 'string' && PUNCH_SET.has(value);
}

export function isSlipStyle(value: unknown): value is SlipStyle {
  return typeof value === 'string' && SLIP_STYLE_SET.has(value);
}

export function isActiveMove(value: unknown): value is ActiveMove {
  return isPunchMove(value) || value === 'slip' || value === 'dash';
}
