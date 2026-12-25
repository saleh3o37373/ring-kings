import {
  SIM,
  type ActionMove,
  type BotDifficulty,
  type CombatEvent,
  type FighterConfig,
  type FighterInput,
  type FighterSnapshot,
  type FighterState,
  type MatchResult,
  type MatchSnapshot,
  type MatchState,
  type PunchHand,
  type PunchPhase,
  type RoundScore,
  type Side,
  type StepResult,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function r2(v: number): number {
  return Math.round(v * 100) / 100;
}

function r3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function moveTowards(cur: number, target: number, maxDelta: number): number {
  if (cur < target) return Math.min(target, cur + maxDelta);
  if (cur > target) return Math.max(target, cur - maxDelta);
  return target;
}

export function otherSide(side: Side): Side {
  return side === 0 ? 1 : 0;
}

export function createNeutralInput(): FighterInput {
  return {
    moveF: 0,
    moveS: 0,
    action: null,
    mash: false,
  };
}

export function getPunchPhase(f: FighterState): PunchPhase | null {
  if (f.action !== 'jab') return null;
  if (f.actionTimer < f.actionStartup) return 'startup';
  if (f.actionTimer < f.actionStartup + f.actionActive) return 'active';
  return 'recovery';
}

export function isActiveMatchPhase(phase: MatchState['phase']): boolean {
  return (
    phase === 'countdown' ||
    phase === 'fighting' ||
    phase === 'knockdown' ||
    phase === 'round_break'
  );
}

/** Single source of truth for action & cancel legality (shared by engine + FightRoomDO). */
export function canPerformAction(f: FighterState, next: ActionMove): boolean {
  if (f.action === 'idle') return true;
  if (f.action === 'hitstun' || f.action === 'down') return false;

  if (f.action === 'slip') {
    // After a Perfect Slip, immediately rip a lightning counter jab!
    return next === 'jab' && f.canCounterCancel;
  }

  // f.action === 'jab'
  const phase = getPunchPhase(f);
  if (next === 'slip') {
    // Cancel punch recovery straight into a head slip!
    return phase === 'recovery';
  }
  // Fluid 1-2 chaining: once left jab lands or enters recovery, fire right straight immediately!
  return phase === 'recovery' || (phase === 'active' && f.actionHitLanded);
}

function createRoundScore(round: number): RoundScore {
  return {
    round,
    damageDealt: [0, 0],
    landed: [0, 0],
    counters: [0, 0],
    knockdownsScored: [0, 0],
    score: [10, 10],
    finalized: false,
  };
}

function getCurrentRound(match: MatchState): RoundScore {
  const idx = match.round - 1;
  let round = match.rounds[idx];
  if (!round) {
    round = createRoundScore(match.round);
    match.rounds[idx] = round;
  }
  return round;
}

function createFighter(side: Side, config: FighterConfig): FighterState {
  const z = side === 0 ? SIM.SPAWN_DIST : -SIM.SPAWN_DIST;
  return {
    side,
    name: config.name,
    kit: config.kit,
    x: 0,
    z,
    vx: 0,
    vz: 0,
    yaw: side === 0 ? Math.PI : 0,
    hp: SIM.MAX_HP,
    maxHp: SIM.MAX_HP,
    stamina: SIM.MAX_STAMINA,
    maxStamina: SIM.MAX_STAMINA,
    action: 'idle',
    actionTimer: 0,
    actionDuration: 0,
    actionStartup: 0,
    actionActive: 0,
    actionResolved: false,
    actionHitLanded: false,
    hand: 'left',
    nextHand: 'left',
    lastJabAge: 99,
    slipDir: 0,
    slipIFrames: 0,
    canCounterCancel: false,
    counterWindowTimer: 0,
    staminaRegenDelay: 0,
    roundKnockdowns: 0,
    totalKnockdowns: 0,
    comboCount: 0,
    comboTimer: 0,
    flashTimer: 0,
    invulnTimer: 0,
    bufferedAction: null,
    bufferedSlipDir: undefined,
    bufferTimer: 0,
    stats: {
      thrown: 0,
      landed: 0,
      counters: 0,
      perfectSlips: 0,
      knockdownsScored: 0,
      damageDealt: 0,
    },
  };
}

export function createMatch(
  red: FighterConfig,
  blue: FighterConfig,
  options?: { startPhase?: 'lobby' | 'countdown' },
): MatchState {
  const startPhase = options?.startPhase ?? 'countdown';
  const match: MatchState = {
    phase: startPhase,
    round: 1,
    totalRounds: SIM.TOTAL_ROUNDS,
    roundTime: SIM.ROUND_DURATION,
    elapsed: 0,
    phaseTimer: startPhase === 'countdown' ? SIM.COUNTDOWN_DURATION : 0,
    lastCountdownInt: startPhase === 'countdown' ? 4 : 0,
    hitstopTimer: 0,
    fighters: [createFighter(0, red), createFighter(1, blue)],
    rounds: [createRoundScore(1)],
    kdSide: null,
    kdAttacker: null,
    kdCount: 0,
    kdTimer: 0,
    kdProgress: 0,
    kdMashGain: SIM.KD_MASH_GAIN_FIRST,
    result: null,
  };
  updateFacing(match.fighters[0], match.fighters[1]);
  return match;
}

function clearBuffer(f: FighterState): void {
  f.bufferedAction = null;
  f.bufferedSlipDir = undefined;
  f.bufferTimer = 0;
}

function resetFighterForResume(f: FighterState, x: number, z: number): void {
  f.x = x;
  f.z = z;
  f.vx = 0;
  f.vz = 0;
  f.action = 'idle';
  f.actionTimer = 0;
  f.actionDuration = 0;
  f.actionStartup = 0;
  f.actionActive = 0;
  f.actionResolved = false;
  f.actionHitLanded = false;
  f.nextHand = 'left';
  f.lastJabAge = 99;
  f.slipDir = 0;
  f.slipIFrames = 0;
  f.canCounterCancel = false;
  f.counterWindowTimer = 0;
  f.comboCount = 0;
  f.comboTimer = 0;
  clearBuffer(f);
}

/** Auto-face opponent in full 360° 2D space. */
function updateFacing(f0: FighterState, f1: FighterState): void {
  const dx = f1.x - f0.x;
  const dz = f1.z - f0.z;
  if (dx * dx + dz * dz > 0.0001) {
    f0.yaw = Math.atan2(dx, dz);
    f1.yaw = Math.atan2(-dx, -dz);
  }
}

/** Keeps both fighters cleanly inside the 2D ring [-3.15, +3.15]² and separated by MIN_SEP. */
function resolveRingPositions(f0: FighterState, f1: FighterState): void {
  const lim = SIM.RING_LIMIT;
  f0.x = clamp(f0.x, -lim, lim);
  f0.z = clamp(f0.z, -lim, lim);
  f1.x = clamp(f1.x, -lim, lim);
  f1.z = clamp(f1.z, -lim, lim);

  let dx = f1.x - f0.x;
  let dz = f1.z - f0.z;
  let dist = Math.hypot(dx, dz);

  if (dist < SIM.MIN_SEP) {
    if (dist < 0.0001) {
      dx = 0;
      dz = -1;
      dist = 1;
    }
    const nx = dx / dist;
    const nz = dz / dist;
    const overlap = SIM.MIN_SEP - dist;
    f0.x -= nx * overlap * 0.5;
    f0.z -= nz * overlap * 0.5;
    f1.x += nx * overlap * 0.5;
    f1.z += nz * overlap * 0.5;

    // If one fighter hits the ropes, push the other back cleanly so they never overlap in a corner
    if (f0.x < -lim) {
      f1.x += -lim - f0.x;
      f0.x = -lim;
    } else if (f0.x > lim) {
      f1.x -= f0.x - lim;
      f0.x = lim;
    }
    if (f0.z < -lim) {
      f1.z += -lim - f0.z;
      f0.z = -lim;
    } else if (f0.z > lim) {
      f1.z -= f0.z - lim;
      f0.z = lim;
    }

    if (f1.x < -lim) {
      f0.x += -lim - f1.x;
      f1.x = -lim;
    } else if (f1.x > lim) {
      f0.x -= f1.x - lim;
      f1.x = lim;
    }
    if (f1.z < -lim) {
      f0.z += -lim - f1.z;
      f1.z = -lim;
    } else if (f1.z > lim) {
      f0.z -= f1.z - lim;
      f1.z = lim;
    }

    f0.x = clamp(f0.x, -lim, lim);
    f0.z = clamp(f0.z, -lim, lim);
    f1.x = clamp(f1.x, -lim, lim);
    f1.z = clamp(f1.z, -lim, lim);
  }

  updateFacing(f0, f1);
}

/** Unit forward & right vectors from fighter's yaw facing opponent. */
function getBasis(yaw: number): { fx: number; fz: number; rx: number; rz: number } {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  // In Three.js right-handed Y-up: right = forward × up = (-fz, fx)
  const rx = -fz;
  const rz = fx;
  return { fx, fz, rx, rz };
}

function tryStartAction(
  f: FighterState,
  requested: ActionMove,
  moveF: number,
  moveS: number,
  explicitSlipDir: -1 | 0 | 1 | undefined,
  events: CombatEvent[],
): boolean {
  if (!canPerformAction(f, requested)) return false;
  const { fx, fz, rx, rz } = getBasis(f.yaw);

  if (requested === 'slip') {
    if (f.stamina < SIM.SLIP_STAM) return false;
    let dir: -1 | 0 | 1;
    if (explicitSlipDir === -1 || explicitSlipDir === 0 || explicitSlipDir === 1) {
      dir = explicitSlipDir;
    } else if (moveS < -0.15) {
      dir = -1;
    } else if (moveS > 0.15) {
      dir = 1;
    } else if (moveF < -0.15) {
      dir = 0;
    } else {
      // Alternate clean left/right head weave when neutral
      dir = f.slipDir === -1 ? 1 : -1;
    }

    f.stamina = r2(f.stamina - SIM.SLIP_STAM);
    f.staminaRegenDelay = SIM.STAMINA_REGEN_DELAY;
    f.action = 'slip';
    f.actionTimer = 0;
    f.actionDuration = SIM.SLIP_DURATION;
    f.actionStartup = 0;
    f.actionActive = 0;
    f.actionResolved = false;
    f.actionHitLanded = false;
    f.slipDir = dir;
    f.slipIFrames = SIM.SLIP_IFRAMES;
    f.canCounterCancel = false;

    if (dir === 0) {
      f.vx = -fx * SIM.SLIP_BACK_SPEED;
      f.vz = -fz * SIM.SLIP_BACK_SPEED;
    } else {
      f.vx = rx * dir * SIM.SLIP_LATERAL_SPEED + fx * 0.4;
      f.vz = rz * dir * SIM.SLIP_LATERAL_SPEED + fz * 0.4;
    }
    events.push({ type: 'slip', side: f.side, dir });
    return true;
  }

  // requested === 'jab' (smart automatic 1-2 alternating left jab -> right power cross!)
  const isChainingRight =
    (f.action === 'jab' && f.hand === 'left') ||
    (f.lastJabAge <= SIM.JAB_CHAIN_WINDOW && f.nextHand === 'right') ||
    f.counterWindowTimer > 0;
  const hand: PunchHand = isChainingRight ? 'right' : 'left';
  const stamCost = hand === 'right' ? SIM.JAB_RIGHT_STAM : SIM.JAB_LEFT_STAM;
  if (f.stamina < stamCost) return false;

  const isFastCounter = f.canCounterCancel || f.counterWindowTimer > 0;
  const speedMult = isFastCounter ? 0.72 : 1.0;
  const startup = (hand === 'right' ? SIM.JAB_RIGHT_STARTUP : SIM.JAB_LEFT_STARTUP) * speedMult;
  const active = hand === 'right' ? SIM.JAB_RIGHT_ACTIVE : SIM.JAB_LEFT_ACTIVE;
  const recovery = (hand === 'right' ? SIM.JAB_RIGHT_RECOVERY : SIM.JAB_LEFT_RECOVERY) * speedMult;
  const lunge = hand === 'right' ? SIM.JAB_RIGHT_LUNGE : SIM.JAB_LEFT_LUNGE;

  f.stamina = r2(f.stamina - stamCost);
  f.staminaRegenDelay = SIM.STAMINA_REGEN_DELAY;
  f.action = 'jab';
  f.actionTimer = 0;
  f.actionStartup = startup;
  f.actionActive = active;
  f.actionDuration = startup + active + recovery;
  f.actionResolved = false;
  f.actionHitLanded = false;
  f.hand = hand;
  f.nextHand = hand === 'left' ? 'right' : 'left';
  f.lastJabAge = 0;
  f.slipIFrames = 0;
  f.canCounterCancel = false;
  f.vx = fx * lunge + rx * moveS * 1.1;
  f.vz = fz * lunge + rz * moveS * 1.1;
  f.stats.thrown += 1;
  events.push({ type: 'jab_throw', side: f.side, hand, isCounter: isFastCounter });
  return true;
}

function advanceFighter(
  f: FighterState,
  input: FighterInput,
  dt: number,
  events: CombatEvent[],
): void {
  const moveF = Number.isFinite(input.moveF) ? clamp(input.moveF, -1, 1) : 0;
  const moveS = Number.isFinite(input.moveS) ? clamp(input.moveS, -1, 1) : 0;

  if (f.flashTimer > 0) f.flashTimer = Math.max(0, f.flashTimer - dt);
  if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
  if (f.staminaRegenDelay > 0) f.staminaRegenDelay = Math.max(0, f.staminaRegenDelay - dt);
  if (f.counterWindowTimer > 0) f.counterWindowTimer = Math.max(0, f.counterWindowTimer - dt);
  if (f.comboTimer > 0) {
    f.comboTimer = Math.max(0, f.comboTimer - dt);
    if (f.comboTimer === 0) f.comboCount = 0;
  }
  if (f.bufferTimer > 0) {
    f.bufferTimer = Math.max(0, f.bufferTimer - dt);
    if (f.bufferTimer === 0) clearBuffer(f);
  }
  if (f.action !== 'jab') {
    f.lastJabAge += dt;
    if (f.lastJabAge > SIM.JAB_CHAIN_WINDOW) f.nextHand = 'left';
  }

  // Advance active action
  if (f.action !== 'idle' && f.action !== 'down') {
    f.actionTimer += dt;
    if (f.action === 'slip') {
      f.slipIFrames = Math.max(0, f.slipIFrames - dt);
      f.vx *= 0.87;
      f.vz *= 0.87;
    } else if (f.action === 'hitstun') {
      f.vx *= 0.85;
      f.vz *= 0.85;
    } else if (f.action === 'jab') {
      const ph = getPunchPhase(f);
      const drag = ph === 'recovery' ? 0.78 : 0.90;
      f.vx *= drag;
      f.vz *= drag;
    }

    if (f.actionTimer >= f.actionDuration) {
      f.action = 'idle';
      f.actionTimer = 0;
      f.actionDuration = 0;
      f.actionStartup = 0;
      f.actionActive = 0;
      f.actionResolved = false;
      f.actionHitLanded = false;
      f.slipIFrames = 0;
      f.canCounterCancel = false;
    }
  }

  // Execute fresh action or 150ms buffered action
  if (input.action) {
    if (canPerformAction(f, input.action)) {
      if (tryStartAction(f, input.action, moveF, moveS, input.slipDir, events)) {
        clearBuffer(f);
      }
    } else if (f.action !== 'down') {
      f.bufferedAction = input.action;
      f.bufferedSlipDir = input.slipDir;
      f.bufferTimer = SIM.INPUT_BUFFER_WINDOW;
    }
  } else if (f.bufferedAction && canPerformAction(f, f.bufferedAction)) {
    if (tryStartAction(f, f.bufferedAction, moveF, moveS, f.bufferedSlipDir, events)) {
      clearBuffer(f);
    }
  }

  // Full 360° Smooth Ring Footwork when idle (W forward, S back, A strafe left, D strafe right)
  if (f.action === 'idle') {
    const { fx, fz, rx, rz } = getBasis(f.yaw);
    let len = Math.hypot(moveF, moveS);
    const nf = len > 1 ? moveF / len : moveF;
    const ns = len > 1 ? moveS / len : moveS;
    const fwdSpd = nf >= 0 ? SIM.WALK_SPEED_FWD : SIM.WALK_SPEED_BACK;
    const targetVx = fx * nf * fwdSpd + rx * ns * SIM.WALK_SPEED_STRAFE;
    const targetVz = fz * nf * fwdSpd + rz * ns * SIM.WALK_SPEED_STRAFE;

    const stopping = Math.abs(moveF) < 0.05 && Math.abs(moveS) < 0.05;
    const accel = stopping ? SIM.WALK_DECEL : SIM.WALK_ACCEL;
    f.vx = moveTowards(f.vx, targetVx, accel * dt);
    f.vz = moveTowards(f.vz, targetVz, accel * dt);
  }

  f.x += f.vx * dt;
  f.z += f.vz * dt;

  // Stamina regeneration
  if (f.staminaRegenDelay <= 0 && f.action === 'idle') {
    f.stamina = Math.min(f.maxStamina, r2(f.stamina + SIM.STAMINA_REGEN * dt));
  }
}

interface PreSnap {
  action: FighterState['action'];
  punchPhase: PunchPhase | null;
  actionResolved: boolean;
  hand: PunchHand;
  slipIFrames: number;
  slipDir: -1 | 0 | 1;
  invulnTimer: number;
  counterWindowTimer: number;
  x: number;
  z: number;
}

function capturePre(f: FighterState): PreSnap {
  return {
    action: f.action,
    punchPhase: getPunchPhase(f),
    actionResolved: f.actionResolved,
    hand: f.hand,
    slipIFrames: f.slipIFrames,
    slipDir: f.slipDir,
    invulnTimer: f.invulnTimer,
    counterWindowTimer: f.counterWindowTimer,
    x: f.x,
    z: f.z,
  };
}

type Outcome =
  | { kind: 'perfect_slip' }
  | { kind: 'hit'; hand: PunchHand; damage: number; isCounter: boolean };

function evaluateAttack(atkPre: PreSnap, defPre: PreSnap): Outcome | null {
  if (atkPre.action !== 'jab' || atkPre.punchPhase !== 'active') return null;
  if (atkPre.actionResolved) return null;
  if (defPre.action === 'down' || defPre.invulnTimer > 0) return null;

  const reach = atkPre.hand === 'right' ? SIM.JAB_RIGHT_REACH : SIM.JAB_LEFT_REACH;
  const dist = Math.hypot(atkPre.x - defPre.x, atkPre.z - defPre.z);
  if (dist > reach) return null;

  if (defPre.action === 'slip' && defPre.slipIFrames > 0) {
    return { kind: 'perfect_slip' };
  }

  const baseDmg = atkPre.hand === 'right' ? SIM.JAB_RIGHT_DMG : SIM.JAB_LEFT_DMG;
  const isCounter = atkPre.counterWindowTimer > 0;
  const mult = isCounter ? SIM.PERFECT_SLIP_COUNTER_MULT : 1.0;
  return {
    kind: 'hit',
    hand: atkPre.hand,
    damage: r2(baseDmg * mult),
    isCounter,
  };
}

function finalizeRoundScore(round: RoundScore): void {
  if (round.finalized) return;
  const kdDiff = round.knockdownsScored[0] - round.knockdownsScored[1];
  const dmgDiff = round.damageDealt[0] - round.damageDealt[1];
  if (kdDiff > 0) round.score = [10, Math.max(7, 9 - kdDiff)];
  else if (kdDiff < 0) round.score = [Math.max(7, 9 - -kdDiff), 10];
  else if (dmgDiff >= 2) round.score = [10, 9];
  else if (dmgDiff <= -2) round.score = [9, 10];
  else round.score = [10, 10];
  round.finalized = true;
}

function computeTotalScores(match: MatchState): [number, number] {
  let s0 = 0;
  let s1 = 0;
  for (const r of match.rounds) {
    s0 += r.score[0];
    s1 += r.score[1];
  }
  return [s0, s1];
}

function finishMatch(match: MatchState, result: MatchResult, events: CombatEvent[]): void {
  match.phase = 'finished';
  match.phaseTimer = 0;
  match.hitstopTimer = 0;
  match.kdSide = null;
  match.kdAttacker = null;
  match.result = result;
  events.push({ type: 'match_end', result });
}

function triggerKnockdown(
  match: MatchState,
  attackerSide: Side,
  defenderSide: Side,
  events: CombatEvent[],
): void {
  const atk = match.fighters[attackerSide];
  const def = match.fighters[defenderSide];
  const round = getCurrentRound(match);

  def.roundKnockdowns += 1;
  def.totalKnockdowns += 1;
  atk.stats.knockdownsScored += 1;
  round.knockdownsScored[attackerSide] += 1;

  def.hp = 0;
  def.action = 'down';
  def.actionTimer = 0;
  def.actionDuration = 0;
  def.vx = 0;
  def.vz = 0;
  def.slipIFrames = 0;
  def.canCounterCancel = false;
  def.counterWindowTimer = 0;
  def.flashTimer = 0.4;
  clearBuffer(def);

  atk.action = 'idle';
  atk.actionTimer = 0;
  atk.actionDuration = 0;
  atk.vx = 0;
  atk.vz = 0;
  clearBuffer(atk);

  events.push({
    type: 'knockdown',
    attacker: attackerSide,
    defender: defenderSide,
    roundKnockdowns: def.roundKnockdowns,
    totalKnockdowns: def.totalKnockdowns,
  });

  if (def.roundKnockdowns >= SIM.KD_MAX_PER_ROUND) {
    finalizeRoundScore(round);
    events.push({
      type: 'ko',
      winner: attackerSide,
      loser: defenderSide,
      method: 'TKO',
      round: match.round,
    });
    finishMatch(
      match,
      {
        winner: attackerSide,
        method: 'TKO',
        round: match.round,
        timeInRound: r2(SIM.ROUND_DURATION - match.roundTime),
        scores: computeTotalScores(match),
        reason: 'Three-knockdown TKO',
      },
      events,
    );
    return;
  }

  match.phase = 'knockdown';
  match.hitstopTimer = 0;
  match.kdSide = defenderSide;
  match.kdAttacker = attackerSide;
  match.kdCount = 0;
  match.kdTimer = 0;
  match.kdProgress = 0;
  match.kdMashGain =
    def.totalKnockdowns === 1
      ? SIM.KD_MASH_GAIN_FIRST
      : def.totalKnockdowns === 2
        ? SIM.KD_MASH_GAIN_SECOND
        : SIM.KD_MASH_GAIN_LATER;
}

function handleRoundEnd(match: MatchState, events: CombatEvent[]): void {
  const round = getCurrentRound(match);
  finalizeRoundScore(round);
  events.push({
    type: 'round_end',
    round: match.round,
    score: [round.score[0], round.score[1]],
  });

  if (match.round >= match.totalRounds) {
    const scores = computeTotalScores(match);
    let winner: Side | null = null;
    let method: MatchResult['method'] = 'DRAW';
    let reason = 'Split Draw';
    if (scores[0] > scores[1]) {
      winner = 0;
      method = 'DECISION';
      reason = 'Unanimous Decision';
    } else if (scores[1] > scores[0]) {
      winner = 1;
      method = 'DECISION';
      reason = 'Unanimous Decision';
    }
    finishMatch(
      match,
      {
        winner,
        method,
        round: match.round,
        timeInRound: SIM.ROUND_DURATION,
        scores,
        reason,
      },
      events,
    );
    return;
  }

  for (let i = 0; i < 2; i += 1) {
    const f = match.fighters[i]!;
    f.hp = Math.min(f.maxHp, r2(f.hp + f.maxHp * SIM.ROUND_BREAK_HP_RECOVERY));
    f.stamina = f.maxStamina;
    f.roundKnockdowns = 0;
    resetFighterForResume(f, 0, i === 0 ? SIM.SPAWN_DIST : -SIM.SPAWN_DIST);
  }
  updateFacing(match.fighters[0], match.fighters[1]);
  match.phase = 'round_break';
  match.phaseTimer = SIM.ROUND_BREAK_DURATION;
}

function stepKnockdown(
  match: MatchState,
  inputs: [FighterInput, FighterInput],
  dt: number,
  events: CombatEvent[],
): void {
  const downedSide = match.kdSide;
  const attackerSide = match.kdAttacker;
  if (downedSide === null || attackerSide === null) {
    match.phase = 'fighting';
    return;
  }

  if (inputs[downedSide].mash) {
    match.kdProgress = clamp(match.kdProgress + match.kdMashGain, 0, 1);
  } else {
    match.kdProgress = Math.max(0, match.kdProgress - SIM.KD_PROGRESS_DECAY * dt);
  }

  if (match.kdProgress >= 1) {
    const downed = match.fighters[downedSide];
    const attacker = match.fighters[attackerSide];
    const ratio =
      downed.totalKnockdowns === 1 ? SIM.KD_RECOVERY_FIRST : SIM.KD_RECOVERY_SUBSEQUENT;
    downed.hp = Math.max(15, r2(downed.maxHp * ratio));
    downed.stamina = Math.max(60, downed.stamina);
    downed.invulnTimer = SIM.KD_RESUME_INVULN;
    resetFighterForResume(downed, 0, downedSide === 0 ? SIM.KD_RESET_DIST : -SIM.KD_RESET_DIST);
    resetFighterForResume(
      attacker,
      0,
      attackerSide === 0 ? SIM.KD_RESET_DIST : -SIM.KD_RESET_DIST,
    );
    updateFacing(match.fighters[0], match.fighters[1]);

    const beatCount = Math.max(1, match.kdCount);
    match.phase = 'fighting';
    match.kdSide = null;
    match.kdAttacker = null;
    match.kdCount = 0;
    match.kdTimer = 0;
    match.kdProgress = 0;
    events.push({ type: 'get_up', side: downedSide, hp: downed.hp, count: beatCount });
    return;
  }

  match.kdTimer += dt;
  if (match.kdTimer >= SIM.COUNT_INTERVAL) {
    match.kdTimer -= SIM.COUNT_INTERVAL;
    match.kdCount += 1;
    events.push({ type: 'count', value: match.kdCount, side: downedSide });

    if (match.kdCount >= 10) {
      const round = getCurrentRound(match);
      finalizeRoundScore(round);
      events.push({
        type: 'ko',
        winner: attackerSide,
        loser: downedSide,
        method: 'KO',
        round: match.round,
      });
      finishMatch(
        match,
        {
          winner: attackerSide,
          method: 'KO',
          round: match.round,
          timeInRound: r2(SIM.ROUND_DURATION - match.roundTime),
          scores: computeTotalScores(match),
          reason: 'Ten-count Knockout',
        },
        events,
      );
    }
  }
}

export function stepMatch(
  match: MatchState,
  inputs: [FighterInput, FighterInput],
  dt: number = SIM.DT,
): StepResult {
  const events: CombatEvent[] = [];
  if (match.phase === 'lobby' || match.phase === 'finished') {
    return { events };
  }

  if (match.phase === 'countdown') {
    match.phaseTimer = Math.max(0, match.phaseTimer - dt);
    const curInt = Math.ceil(match.phaseTimer);
    if (curInt >= 1 && curInt < match.lastCountdownInt) {
      match.lastCountdownInt = curInt;
      events.push({ type: 'countdown', value: curInt });
    }
    if (match.phaseTimer <= 0) {
      match.phase = 'fighting';
      match.lastCountdownInt = 0;
      events.push({ type: 'bell', round: match.round });
      events.push({ type: 'round_start', round: match.round });
    }
    return { events };
  }

  if (match.phase === 'round_break') {
    match.phaseTimer = Math.max(0, match.phaseTimer - dt);
    if (match.phaseTimer <= 0) {
      match.round += 1;
      match.roundTime = SIM.ROUND_DURATION;
      match.rounds[match.round - 1] = createRoundScore(match.round);
      match.phase = 'fighting';
      events.push({ type: 'bell', round: match.round });
      events.push({ type: 'round_start', round: match.round });
    }
    return { events };
  }

  if (match.phase === 'knockdown') {
    stepKnockdown(match, inputs, dt, events);
    return { events };
  }

  // phase === 'fighting'
  if (match.hitstopTimer > 0) {
    match.hitstopTimer = Math.max(0, match.hitstopTimer - dt);
    return { events };
  }

  match.elapsed += dt;
  match.roundTime = Math.max(0, match.roundTime - dt);

  const f0 = match.fighters[0];
  const f1 = match.fighters[1];
  advanceFighter(f0, inputs[0], dt, events);
  advanceFighter(f1, inputs[1], dt, events);
  resolveRingPositions(f0, f1);

  const pre0 = capturePre(f0);
  const pre1 = capturePre(f1);
  const out0 = evaluateAttack(pre0, pre1);
  const out1 = evaluateAttack(pre1, pre0);

  const round = getCurrentRound(match);
  const pendingKds: Array<{ attacker: Side; defender: Side; damage: number }> = [];

  const applyOne = (atk: FighterState, def: FighterState, out: Outcome) => {
    atk.actionResolved = true;
    if (out.kind === 'perfect_slip') {
      def.stamina = Math.min(def.maxStamina, r2(def.stamina + SIM.PERFECT_SLIP_STAM_REFUND));
      def.counterWindowTimer = SIM.PERFECT_SLIP_COUNTER_WINDOW;
      def.canCounterCancel = true;
      def.flashTimer = 0.25;
      def.stats.perfectSlips += 1;
      match.hitstopTimer = Math.max(match.hitstopTimer, SIM.HITSTOP_SLIP);
      events.push({
        type: 'perfect_slip',
        side: def.side,
        attacker: atk.side,
        dir: def.slipDir,
        refund: SIM.PERFECT_SLIP_STAM_REFUND,
      });
      return;
    }

    atk.actionHitLanded = true;
    if (out.isCounter) {
      atk.counterWindowTimer = 0;
      atk.stats.counters += 1;
      round.counters[atk.side] += 1;
    }
    atk.stats.landed += 1;
    atk.stats.damageDealt = r2(atk.stats.damageDealt + out.damage);
    atk.comboCount = atk.comboTimer > 0 ? atk.comboCount + 1 : 1;
    atk.comboTimer = SIM.COMBO_WINDOW;

    round.landed[atk.side] += 1;
    round.damageDealt[atk.side] = r2(round.damageDealt[atk.side] + out.damage);

    def.comboCount = 0;
    def.comboTimer = 0;
    def.hp = Math.max(0, r2(def.hp - out.damage));
    const { fx, fz } = getBasis(atk.yaw);
    def.x += fx * SIM.JAB_PUSHBACK;
    def.z += fz * SIM.JAB_PUSHBACK;
    def.vx = fx * 2.4;
    def.vz = fz * 2.4;
    def.flashTimer = out.isCounter ? 0.24 : 0.14;
    match.hitstopTimer = Math.max(
      match.hitstopTimer,
      out.isCounter ? SIM.HITSTOP_COUNTER : SIM.JAB_HITSTOP,
    );

    events.push({
      type: 'hit',
      attacker: atk.side,
      defender: def.side,
      hand: out.hand,
      damage: out.damage,
      isCounter: out.isCounter,
      combo: atk.comboCount,
      x: r3((atk.x + def.x) * 0.5),
      z: r3((atk.z + def.z) * 0.5),
    });

    if (def.hp <= 0) {
      pendingKds.push({ attacker: atk.side, defender: def.side, damage: out.damage });
    } else {
      def.action = 'hitstun';
      def.actionTimer = 0;
      def.actionDuration = SIM.JAB_HITSTUN + (out.isCounter ? 0.08 : 0);
      def.actionResolved = true;
      def.slipIFrames = 0;
      def.canCounterCancel = false;
      clearBuffer(def);
    }
  };

  if (out0) applyOne(f0, f1, out0);
  if (out1) applyOne(f1, f0, out1);
  resolveRingPositions(f0, f1);

  if (pendingKds.length > 0) {
    const chosen =
      pendingKds.length === 1
        ? pendingKds[0]!
        : pendingKds[0]!.damage >= pendingKds[1]!.damage
          ? pendingKds[0]!
          : pendingKds[1]!;
    const survivor = match.fighters[chosen.attacker];
    if (survivor.hp <= 0) survivor.hp = 1;
    triggerKnockdown(match, chosen.attacker, chosen.defender, events);
    return { events };
  }

  if (match.roundTime <= 0) {
    handleRoundEnd(match, events);
  }
  return { events };
}

interface BotProfile {
  preferredDist: number;
  strafeRate: number;
  jabRate: number;
  chainRate: number;
  slipRate: number;
  counterRate: number;
  mashRate: number;
}

const BOT_PROFILES: Record<BotDifficulty, BotProfile> = {
  easy: {
    preferredDist: 1.9,
    strafeRate: 0.45,
    jabRate: 0.015,
    chainRate: 0.03,
    slipRate: 0.018,
    counterRate: 0.08,
    mashRate: 0.048,
  },
  medium: {
    preferredDist: 1.8,
    strafeRate: 0.65,
    jabRate: 0.024,
    chainRate: 0.08,
    slipRate: 0.075,
    counterRate: 0.22,
    mashRate: 0.068,
  },
  hard: {
    preferredDist: 1.72,
    strafeRate: 0.82,
    jabRate: 0.036,
    chainRate: 0.16,
    slipRate: 0.18,
    counterRate: 0.42,
    mashRate: 0.086,
  },
};

/** Fun, readable 360° ring circling bot that throws telegraphable 1-2 jabs and slips! */
export function computeBotInput(
  match: MatchState,
  side: Side,
  difficulty: BotDifficulty,
  rng: () => number,
): FighterInput {
  const p = BOT_PROFILES[difficulty];
  if (match.phase === 'knockdown') {
    if (match.kdSide === side && (match.kdCount >= 1 || match.kdTimer >= 0.4)) {
      return { moveF: 0, moveS: 0, action: null, mash: rng() < p.mashRate };
    }
    return createNeutralInput();
  }
  if (match.phase !== 'fighting') return createNeutralInput();

  const self = match.fighters[side];
  const opp = match.fighters[otherSide(side)];
  const dist = Math.hypot(opp.x - self.x, opp.z - self.z);

  // Punish right after a Perfect Slip
  if (self.counterWindowTimer > 0 && canPerformAction(self, 'jab')) {
    if (dist <= SIM.JAB_RIGHT_REACH && rng() < p.counterRate) {
      return { moveF: 0.5, moveS: 0, action: 'jab', mash: false };
    }
  }

  // React to opponent throwing a jab -> crisp head slip!
  const oppPhase = getPunchPhase(opp);
  if (
    opp.action === 'jab' &&
    oppPhase === 'startup' &&
    dist <= SIM.JAB_RIGHT_REACH + 0.2 &&
    self.stamina >= SIM.SLIP_STAM &&
    canPerformAction(self, 'slip') &&
    rng() < p.slipRate
  ) {
    const dir: -1 | 0 | 1 = rng() < 0.45 ? -1 : rng() < 0.9 ? 1 : 0;
    return { moveF: 0, moveS: dir, action: 'slip', slipDir: dir, mash: false };
  }

  // Follow-up 1-2 combo
  if (
    self.action === 'jab' &&
    self.hand === 'left' &&
    canPerformAction(self, 'jab') &&
    dist <= SIM.JAB_RIGHT_REACH &&
    self.stamina > 26 &&
    rng() < p.chainRate
  ) {
    return { moveF: 0.4, moveS: 0, action: 'jab', mash: false };
  }

  if (self.action !== 'idle') return createNeutralInput();

  // Circle smoothly around the 3D ring!
  const circleDir = Math.sin(match.elapsed * 0.75 + side * 2.1) >= 0 ? 1 : -1;
  let moveF = 0;
  let moveS = circleDir * p.strafeRate;

  if (self.stamina < 22) {
    moveF = -0.8;
  } else if (dist > p.preferredDist + 0.22) {
    moveF = 0.85;
  } else if (dist < p.preferredDist - 0.35) {
    moveF = -0.55;
  }

  // Avoid backing straight into corners
  if (Math.abs(self.x) > 2.6 || Math.abs(self.z) > 2.6) {
    moveF = Math.max(moveF, 0.4);
  }

  if (dist <= SIM.JAB_LEFT_REACH && self.stamina > 24 && rng() < p.jabRate) {
    return { moveF: 0.3, moveS, action: 'jab', mash: false };
  }

  return { moveF, moveS, action: null, mash: false };
}

function serializeFighter(f: FighterState): FighterSnapshot {
  return {
    side: f.side,
    name: f.name,
    kit: f.kit,
    x: r3(f.x),
    z: r3(f.z),
    vx: r3(f.vx),
    vz: r3(f.vz),
    yaw: r3(f.yaw),
    hp: r2(f.hp),
    maxHp: f.maxHp,
    stamina: r2(f.stamina),
    maxStamina: f.maxStamina,
    action: f.action,
    actionTimer: r3(f.actionTimer),
    actionDuration: r3(f.actionDuration),
    punchPhase: getPunchPhase(f),
    hand: f.hand,
    slipDir: f.slipDir,
    counterWindowTimer: r3(f.counterWindowTimer),
    roundKnockdowns: f.roundKnockdowns,
    totalKnockdowns: f.totalKnockdowns,
    comboCount: f.comboCount,
    flashTimer: r3(f.flashTimer),
    stats: { ...f.stats },
  };
}

export function serializeMatch(match: MatchState): MatchSnapshot {
  return {
    phase: match.phase,
    round: match.round,
    totalRounds: match.totalRounds,
    roundTime: r2(match.roundTime),
    phaseTimer: r2(match.phaseTimer),
    hitstopTimer: r3(match.hitstopTimer),
    fighters: [serializeFighter(match.fighters[0]), serializeFighter(match.fighters[1])],
    rounds: match.rounds.map((r) => ({
      round: r.round,
      damageDealt: [r.damageDealt[0], r.damageDealt[1]],
      landed: [r.landed[0], r.landed[1]],
      counters: [r.counters[0], r.counters[1]],
      knockdownsScored: [r.knockdownsScored[0], r.knockdownsScored[1]],
      score: [r.score[0], r.score[1]],
      finalized: r.finalized,
    })),
    kdSide: match.kdSide,
    kdAttacker: match.kdAttacker,
    kdCount: match.kdCount,
    kdProgress: r3(match.kdProgress),
    result: match.result
      ? {
          ...match.result,
          scores: [match.result.scores[0], match.result.scores[1]],
        }
      : null,
  };
}
