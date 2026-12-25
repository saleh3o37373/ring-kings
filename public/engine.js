"use strict";
var RingKingsEngine = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/game/engine.ts
  var engine_exports = {};
  __export(engine_exports, {
    computeAiInput: () => computeAiInput,
    createMatch: () => createMatch,
    createNeutralInput: () => createNeutralInput,
    getMoveProgress: () => getMoveProgress,
    getPunchDuration: () => getPunchDuration,
    getPunchPhase: () => getPunchPhase,
    isActiveMatchPhase: () => isActiveMatchPhase,
    otherSide: () => otherSide,
    serializeMatch: () => serializeMatch,
    stepMatch: () => stepMatch
  });

  // src/game/types.ts
  var SIM = {
    DT: 1 / 60,
    RING_MIN_X: -3.3,
    RING_MAX_X: 3.3,
    MIN_SEP: 1.05,
    SPAWN_OFFSET_X: 1.35,
    KD_RESET_OFFSET_X: 1.25,
    TOTAL_ROUNDS: 3,
    ROUND_DURATION: 90,
    ROUND_BREAK_DURATION: 3.5,
    COUNTDOWN_DURATION: 3,
    COUNT_INTERVAL: 1,
    MAX_HP: 100,
    MAX_STAMINA: 100,
    BASE_MAX_GUARD: 100,
    BASE_WALK_SPEED: 3.4,
    BLOCK_WALK_MULT: 0.42,
    ROCKED_WALK_MULT: 0.45,
    BLOCK_DAMAGE_REDUCTION: 0.78,
    ROCKED_GUARD_DRAIN_MULT: 1.25,
    LOW_GUARD_PIERCE_RATIO: 0.35,
    UPPERCUT_PIERCE_DAMAGE_MULT: 0.75,
    GUARD_BREAK_DURATION: 0.75,
    GUARD_REGEN_RATE: 18,
    GUARD_REGEN_DELAY: 0.35,
    STAMINA_REGEN_IDLE: 24,
    STAMINA_REGEN_BLOCK: 10,
    STAMINA_REGEN_DELAY: 0.25,
    SLIP_DURATION: 0.26,
    SLIP_IFRAMES: 0.22,
    SLIP_STAM: 9,
    PERFECT_SLIP_STAM_REFUND: 18,
    PERFECT_SLIP_COUNTER_WINDOW: 0.95,
    PERFECT_SLIP_COUNTER_MULT: 1.6,
    WHIFF_COUNTER_MULT: 1.45,
    DASH_DURATION: 0.18,
    DASH_STAM: 8,
    DASH_SPEED: 8.4,
    ROCKED_DURATION: 2.2,
    ROCKED_DAMAGE_WINDOW: 2,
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
    HITSTOP_SLIP: 0.03
  };
  var ARCHETYPE_IDS = [
    "technician",
    "slugger",
    "phantom",
    "ironchin"
  ];
  var KIT_IDS = [
    "crimson",
    "cobalt",
    "gold",
    "emerald",
    "obsidian",
    "frost"
  ];
  var PUNCH_MOVES = [
    "jab",
    "cross",
    "hook",
    "uppercut"
  ];
  var ARCHETYPES = {
    technician: {
      id: "technician",
      name: "THE TECHNICIAN",
      tagline: "Balanced precision and crisp combinations",
      stats: { speed: 92, power: 86, chin: 88 },
      speedMult: 1.02,
      powerMult: 1,
      chinMult: 1,
      guardMult: 1,
      slipWindowMult: 1,
      hpTakenMult: 1,
      rockResistMult: 1
    },
    slugger: {
      id: "slugger",
      name: "THE SLUGGER",
      tagline: "Devastating knockout power in both hands",
      stats: { speed: 78, power: 99, chin: 90 },
      speedMult: 0.87,
      powerMult: 1.182,
      chinMult: 1.023,
      guardMult: 1,
      slipWindowMult: 1,
      hpTakenMult: 0.976,
      rockResistMult: 1.05
    },
    phantom: {
      id: "phantom",
      name: "THE PHANTOM",
      tagline: "Lightning footwork with +20% slip window",
      stats: { speed: 99, power: 80, chin: 82 },
      speedMult: 1.1,
      powerMult: 0.916,
      chinMult: 0.932,
      guardMult: 1,
      slipWindowMult: 1.2,
      hpTakenMult: 1.072,
      rockResistMult: 0.85
    },
    ironchin: {
      id: "ironchin",
      name: "IRON CHIN",
      tagline: "Fortress chin and 1.2\xD7 reinforced guard",
      stats: { speed: 80, power: 88, chin: 99 },
      speedMult: 0.89,
      powerMult: 1.028,
      chinMult: 1.125,
      guardMult: 1.2,
      slipWindowMult: 1,
      hpTakenMult: 0.868,
      rockResistMult: 1.275
    }
  };
  var MOVES = {
    jab: {
      id: "jab",
      startup: 0.11,
      active: 0.08,
      recovery: 0.14,
      reach: 1.75,
      dmg: 7,
      stam: 6,
      guardDmg: 8,
      guardDmgMult: 1,
      pushback: 0.36,
      rockBuild: 6,
      hitstun: 0.19,
      blockstun: 0.09,
      hitstop: 0.032,
      heavy: false,
      interruptsHeavy: true,
      piercesLowGuard: false,
      knocksDownRocked: false
    },
    cross: {
      id: "cross",
      startup: 0.18,
      active: 0.09,
      recovery: 0.22,
      reach: 1.92,
      dmg: 13,
      stam: 11,
      guardDmg: 14,
      guardDmgMult: 1,
      pushback: 0.96,
      rockBuild: 14,
      hitstun: 0.27,
      blockstun: 0.14,
      hitstop: 0.052,
      heavy: true,
      interruptsHeavy: false,
      piercesLowGuard: false,
      knocksDownRocked: false
    },
    hook: {
      id: "hook",
      startup: 0.23,
      active: 0.1,
      recovery: 0.28,
      reach: 1.68,
      dmg: 17,
      stam: 15,
      guardDmg: 20,
      guardDmgMult: 1,
      pushback: 0.62,
      rockBuild: 28,
      hitstun: 0.34,
      blockstun: 0.17,
      hitstop: 0.068,
      heavy: true,
      interruptsHeavy: false,
      piercesLowGuard: false,
      knocksDownRocked: true
    },
    uppercut: {
      id: "uppercut",
      startup: 0.26,
      active: 0.11,
      recovery: 0.34,
      reach: 1.56,
      dmg: 21,
      stam: 18,
      guardDmg: 24,
      guardDmgMult: 2.2,
      pushback: 0.56,
      rockBuild: 24,
      hitstun: 0.4,
      blockstun: 0.2,
      hitstop: 0.082,
      heavy: true,
      interruptsHeavy: false,
      piercesLowGuard: true,
      knocksDownRocked: true
    }
  };
  var ARCHETYPE_SET = new Set(ARCHETYPE_IDS);
  var KIT_SET = new Set(KIT_IDS);
  var PUNCH_SET = new Set(PUNCH_MOVES);
  function isPunchMove(value) {
    return typeof value === "string" && PUNCH_SET.has(value);
  }

  // src/game/engine.ts
  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }
  function r2(v) {
    return Math.round(v * 100) / 100;
  }
  function r3(v) {
    return Math.round(v * 1e3) / 1e3;
  }
  function otherSide(side) {
    return side === 0 ? 1 : 0;
  }
  function createNeutralInput() {
    return {
      moveX: 0,
      block: false,
      action: null,
      mash: false
    };
  }
  function getPunchDuration(move) {
    const spec = MOVES[move];
    return spec.startup + spec.active + spec.recovery;
  }
  function getPunchPhase(fighter) {
    if (!isPunchMove(fighter.action)) return null;
    const spec = MOVES[fighter.action];
    if (fighter.actionTimer < spec.startup) return "startup";
    if (fighter.actionTimer < spec.startup + spec.active) return "active";
    return "recovery";
  }
  function getMoveProgress(fighter) {
    if (fighter.actionDuration <= 0) return 0;
    return clamp(fighter.actionTimer / fighter.actionDuration, 0, 1);
  }
  function isActiveMatchPhase(phase) {
    return phase === "countdown" || phase === "fighting" || phase === "knockdown" || phase === "round_break";
  }
  function createRoundScore(round) {
    return {
      round,
      damageDealt: [0, 0],
      landed: [0, 0],
      counters: [0, 0],
      knockdownsScored: [0, 0],
      score: [10, 10],
      finalized: false
    };
  }
  function getCurrentRound(match) {
    const idx = match.round - 1;
    let round = match.rounds[idx];
    if (!round) {
      round = createRoundScore(match.round);
      match.rounds[idx] = round;
    }
    return round;
  }
  function createFighter(side, config) {
    const arch = ARCHETYPES[config.archetype];
    const maxGuard = r2(SIM.BASE_MAX_GUARD * arch.guardMult);
    const facing = side === 0 ? 1 : -1;
    return {
      side,
      name: config.name,
      archetype: config.archetype,
      kit: config.kit,
      x: side === 0 ? -SIM.SPAWN_OFFSET_X : SIM.SPAWN_OFFSET_X,
      vx: 0,
      facing,
      hp: SIM.MAX_HP,
      maxHp: SIM.MAX_HP,
      stamina: SIM.MAX_STAMINA,
      maxStamina: SIM.MAX_STAMINA,
      guard: maxGuard,
      maxGuard,
      action: "idle",
      actionTimer: 0,
      actionDuration: 0,
      actionId: 0,
      actionResolved: false,
      dashDir: facing,
      slipIFrames: 0,
      counterWindowTimer: 0,
      counterWindowMult: 1,
      rockedTimer: 0,
      rockMeter: 0,
      recentDamage: [],
      staminaRegenDelay: 0,
      guardRegenDelay: 0,
      rockDecayDelay: 0,
      roundKnockdowns: 0,
      totalKnockdowns: 0,
      lastPunch: null,
      lastPunchAge: 99,
      comboCount: 0,
      comboTimer: 0,
      flashTimer: 0,
      invulnTimer: 0,
      stats: {
        thrown: 0,
        landed: 0,
        blocked: 0,
        counters: 0,
        perfectSlips: 0,
        guardBreaks: 0,
        knockdownsScored: 0,
        damageDealt: 0
      }
    };
  }
  function createMatch(red, blue, options) {
    const startPhase = options?.startPhase ?? "countdown";
    return {
      phase: startPhase,
      round: 1,
      totalRounds: SIM.TOTAL_ROUNDS,
      roundTime: SIM.ROUND_DURATION,
      elapsed: 0,
      phaseTimer: startPhase === "countdown" ? SIM.COUNTDOWN_DURATION : 0,
      lastCountdownInt: startPhase === "countdown" ? 4 : 0,
      hitstopTimer: 0,
      nextActionId: 1,
      fighters: [createFighter(0, red), createFighter(1, blue)],
      rounds: [createRoundScore(1)],
      kdSide: null,
      kdAttacker: null,
      kdCount: 0,
      kdTimer: 0,
      kdProgress: 0,
      kdMashGain: SIM.KD_MASH_GAIN_FIRST,
      kdDecayRate: SIM.KD_PROGRESS_DECAY,
      result: null
    };
  }
  function resolvePositions(f0, f1) {
    f0.x = clamp(f0.x, SIM.RING_MIN_X, SIM.RING_MAX_X);
    f1.x = clamp(f1.x, SIM.RING_MIN_X, SIM.RING_MAX_X);
    const sep = f1.x - f0.x;
    if (sep < SIM.MIN_SEP) {
      const overlap = SIM.MIN_SEP - sep;
      f0.x -= overlap * 0.5;
      f1.x += overlap * 0.5;
      if (f0.x < SIM.RING_MIN_X) {
        f1.x += SIM.RING_MIN_X - f0.x;
        f0.x = SIM.RING_MIN_X;
      }
      if (f1.x > SIM.RING_MAX_X) {
        f0.x -= f1.x - SIM.RING_MAX_X;
        f1.x = SIM.RING_MAX_X;
      }
    }
    f0.x = clamp(f0.x, SIM.RING_MIN_X, SIM.RING_MAX_X);
    f1.x = clamp(f1.x, SIM.RING_MIN_X, SIM.RING_MAX_X);
    f0.facing = 1;
    f1.facing = -1;
  }
  function finalizeRoundScore(round) {
    if (round.finalized) return;
    const kd0 = round.knockdownsScored[0];
    const kd1 = round.knockdownsScored[1];
    const kdDiff = kd0 - kd1;
    const dmgDiff = round.damageDealt[0] - round.damageDealt[1];
    if (kdDiff > 0) {
      round.score = [10, Math.max(7, 9 - kdDiff)];
    } else if (kdDiff < 0) {
      round.score = [Math.max(7, 9 - -kdDiff), 10];
    } else if (dmgDiff >= 2) {
      round.score = [10, 9];
    } else if (dmgDiff <= -2) {
      round.score = [9, 10];
    } else {
      round.score = [10, 10];
    }
    round.finalized = true;
  }
  function computeTotalScores(match) {
    let s0 = 0;
    let s1 = 0;
    for (const r of match.rounds) {
      s0 += r.score[0];
      s1 += r.score[1];
    }
    return [s0, s1];
  }
  function finishMatch(match, result, events) {
    match.phase = "finished";
    match.phaseTimer = 0;
    match.hitstopTimer = 0;
    match.kdSide = null;
    match.kdAttacker = null;
    match.result = result;
    events.push({ type: "match_end", result });
  }
  function resetFighterToIdle(f, x) {
    f.x = x;
    f.vx = 0;
    f.action = "idle";
    f.actionTimer = 0;
    f.actionDuration = 0;
    f.actionResolved = false;
    f.slipIFrames = 0;
    f.counterWindowTimer = 0;
    f.counterWindowMult = 1;
    f.comboCount = 0;
    f.comboTimer = 0;
  }
  function tryStartAction(match, f, input, events) {
    if (!input.action) return;
    if (f.action !== "idle" && f.action !== "block") return;
    if (input.action === "slip") {
      if (f.stamina < SIM.SLIP_STAM) return;
      const arch = ARCHETYPES[f.archetype];
      const iFrames = SIM.SLIP_IFRAMES * arch.slipWindowMult;
      const duration = SIM.SLIP_DURATION + (iFrames - SIM.SLIP_IFRAMES);
      f.stamina = r2(f.stamina - SIM.SLIP_STAM);
      f.staminaRegenDelay = SIM.STAMINA_REGEN_DELAY;
      f.action = "slip";
      f.actionTimer = 0;
      f.actionDuration = duration;
      f.actionId = match.nextActionId++;
      f.actionResolved = false;
      f.slipIFrames = iFrames;
      f.vx = -f.facing * 2.2 * arch.speedMult;
      events.push({ type: "slip", side: f.side });
      return;
    }
    if (input.action === "dash") {
      if (f.stamina < SIM.DASH_STAM) return;
      const arch = ARCHETYPES[f.archetype];
      const dir = input.dashDir === 1 || input.dashDir === -1 ? input.dashDir : input.moveX > 0.1 ? 1 : input.moveX < -0.1 ? -1 : f.facing === 1 ? -1 : 1;
      f.stamina = r2(f.stamina - SIM.DASH_STAM);
      f.staminaRegenDelay = SIM.STAMINA_REGEN_DELAY;
      f.action = "dash";
      f.actionTimer = 0;
      f.actionDuration = SIM.DASH_DURATION;
      f.actionId = match.nextActionId++;
      f.actionResolved = false;
      f.dashDir = dir;
      f.vx = dir * SIM.DASH_SPEED * arch.speedMult;
      events.push({ type: "dash", side: f.side, dir });
      return;
    }
    const move = input.action;
    const spec = MOVES[move];
    if (f.stamina < spec.stam) return;
    f.stamina = r2(f.stamina - spec.stam);
    f.staminaRegenDelay = SIM.STAMINA_REGEN_DELAY;
    f.action = move;
    f.actionTimer = 0;
    f.actionDuration = getPunchDuration(move);
    f.actionId = match.nextActionId++;
    f.actionResolved = false;
    f.vx = f.facing * (move === "jab" ? 1.1 : move === "cross" ? 1.4 : 0.8);
    f.stats.thrown += 1;
    events.push({ type: "punch_throw", side: f.side, move });
  }
  function advanceFighter(f, input, dt, match, events) {
    const arch = ARCHETYPES[f.archetype];
    if (f.flashTimer > 0) f.flashTimer = Math.max(0, f.flashTimer - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.staminaRegenDelay > 0) {
      f.staminaRegenDelay = Math.max(0, f.staminaRegenDelay - dt);
    }
    if (f.guardRegenDelay > 0) {
      f.guardRegenDelay = Math.max(0, f.guardRegenDelay - dt);
    }
    if (f.rockDecayDelay > 0) {
      f.rockDecayDelay = Math.max(0, f.rockDecayDelay - dt);
    }
    if (f.counterWindowTimer > 0) {
      f.counterWindowTimer = Math.max(0, f.counterWindowTimer - dt);
      if (f.counterWindowTimer === 0) f.counterWindowMult = 1;
    }
    if (f.rockedTimer > 0) {
      f.rockedTimer = Math.max(0, f.rockedTimer - dt);
    }
    if (f.comboTimer > 0) {
      f.comboTimer = Math.max(0, f.comboTimer - dt);
      if (f.comboTimer === 0) f.comboCount = 0;
    }
    if (f.lastPunch !== null && !isPunchMove(f.action)) {
      f.lastPunchAge += dt;
    }
    if (f.recentDamage.length > 0) {
      const cutoff = match.elapsed - SIM.ROCKED_DAMAGE_WINDOW;
      let firstValid = 0;
      for (const entry of f.recentDamage) {
        if (entry.time < cutoff) firstValid += 1;
        else break;
      }
      if (firstValid > 0) f.recentDamage.splice(0, firstValid);
    }
    if (f.action !== "idle" && f.action !== "block" && f.action !== "down") {
      f.actionTimer += dt;
      if (f.action === "slip") {
        f.slipIFrames = Math.max(0, f.slipIFrames - dt);
        f.vx *= 0.88;
      } else if (f.action === "dash") {
        const archSpeed = SIM.DASH_SPEED * arch.speedMult;
        f.vx = f.dashDir * archSpeed;
      } else if (f.action === "hitstun" || f.action === "guard_break") {
        f.vx *= 0.86;
      } else {
        f.vx *= 0.84;
      }
      if (f.actionTimer >= f.actionDuration) {
        if (isPunchMove(f.action)) {
          f.lastPunch = f.action;
          f.lastPunchAge = 0;
        }
        f.action = "idle";
        f.actionTimer = 0;
        f.actionDuration = 0;
        f.actionResolved = false;
        f.slipIFrames = 0;
        f.vx = 0;
      }
    }
    if (f.action === "idle" || f.action === "block") {
      tryStartAction(match, f, input, events);
    }
    if (f.action === "idle" || f.action === "block") {
      const moveX = Number.isFinite(input.moveX) ? clamp(input.moveX, -1, 1) : 0;
      const canBlock = input.block && f.guard > 0;
      f.action = canBlock ? "block" : "idle";
      const rockFactor = f.rockedTimer > 0 ? SIM.ROCKED_WALK_MULT : 1;
      const blockFactor = canBlock ? SIM.BLOCK_WALK_MULT : 1;
      f.vx = moveX * SIM.BASE_WALK_SPEED * arch.speedMult * rockFactor * blockFactor;
    }
    f.x += f.vx * dt;
    if (f.staminaRegenDelay <= 0) {
      if (f.action === "idle") {
        const rate = SIM.STAMINA_REGEN_IDLE * (0.9 + arch.speedMult * 0.1);
        f.stamina = Math.min(f.maxStamina, r2(f.stamina + rate * dt));
      } else if (f.action === "block") {
        f.stamina = Math.min(
          f.maxStamina,
          r2(f.stamina + SIM.STAMINA_REGEN_BLOCK * dt)
        );
      }
    }
    if (f.guardRegenDelay <= 0 && f.action !== "block" && f.action !== "guard_break" && f.action !== "hitstun" && f.action !== "down") {
      f.guard = Math.min(
        f.maxGuard,
        r2(f.guard + SIM.GUARD_REGEN_RATE * dt)
      );
    }
    if (f.rockDecayDelay <= 0 && f.rockedTimer <= 0 && f.rockMeter > 0) {
      f.rockMeter = Math.max(0, r2(f.rockMeter - SIM.ROCK_DECAY_RATE * dt));
    }
  }
  function capturePre(f) {
    return {
      action: f.action,
      punchPhase: getPunchPhase(f),
      actionResolved: f.actionResolved,
      slipIFrames: f.slipIFrames,
      guard: f.guard,
      maxGuard: f.maxGuard,
      rockedTimer: f.rockedTimer,
      invulnTimer: f.invulnTimer,
      counterWindowTimer: f.counterWindowTimer,
      counterWindowMult: f.counterWindowMult,
      x: f.x
    };
  }
  function evaluateAttack(attacker, defender, atkPre, defPre) {
    if (!isPunchMove(atkPre.action)) return null;
    if (atkPre.punchPhase !== "active") return null;
    if (atkPre.actionResolved) return null;
    if (defPre.action === "down" || defPre.invulnTimer > 0) return null;
    const move = atkPre.action;
    const spec = MOVES[move];
    const dist = Math.abs(atkPre.x - defPre.x);
    if (dist > spec.reach) return null;
    if (defPre.action === "slip" && defPre.slipIFrames > 0) {
      return { kind: "perfect_slip", move };
    }
    const atkArch = ARCHETYPES[attacker.archetype];
    const defArch = ARCHETYPES[defender.archetype];
    const rawDmg = spec.dmg * atkArch.powerMult;
    const isBlocking = defPre.action === "block" && defPre.guard > 0;
    if (isBlocking) {
      const lowGuard = defPre.guard / defPre.maxGuard <= SIM.LOW_GUARD_PIERCE_RATIO;
      if (spec.piercesLowGuard && lowGuard) {
        const pierceDmg = r2(
          rawDmg * SIM.UPPERCUT_PIERCE_DAMAGE_MULT * defArch.hpTakenMult
        );
        return {
          kind: "hit",
          move,
          damage: pierceDmg,
          isCounter: false,
          counterMult: 1,
          usedCounterWindow: false,
          piercedGuard: true,
          interruptedMove: null
        };
      }
      const rockDrainMult = defPre.rockedTimer > 0 ? SIM.ROCKED_GUARD_DRAIN_MULT : 1;
      const guardDamage = r2(spec.guardDmg * spec.guardDmgMult * rockDrainMult);
      const chipDamage = r2(
        rawDmg * (1 - SIM.BLOCK_DAMAGE_REDUCTION) * defArch.hpTakenMult
      );
      const guardBroken = defPre.guard - guardDamage <= 0;
      return {
        kind: "block",
        move,
        guardDamage,
        chipDamage,
        guardBroken
      };
    }
    let counterMult = 1;
    let usedCounterWindow = false;
    if (atkPre.counterWindowTimer > 0) {
      counterMult = atkPre.counterWindowMult;
      usedCounterWindow = true;
    } else if (isPunchMove(defPre.action) && (defPre.punchPhase === "startup" || defPre.punchPhase === "recovery")) {
      counterMult = SIM.WHIFF_COUNTER_MULT;
    }
    const isCounter = counterMult > 1;
    const damage = r2(rawDmg * counterMult * defArch.hpTakenMult);
    const interruptedMove = spec.interruptsHeavy && isPunchMove(defPre.action) && defPre.punchPhase === "startup" && MOVES[defPre.action].heavy ? defPre.action : null;
    return {
      kind: "hit",
      move,
      damage,
      isCounter,
      counterMult,
      usedCounterWindow,
      piercedGuard: false,
      interruptedMove
    };
  }
  function triggerKnockdown(match, kd, events) {
    const atk = match.fighters[kd.attacker];
    const def = match.fighters[kd.defender];
    const round = getCurrentRound(match);
    def.roundKnockdowns += 1;
    def.totalKnockdowns += 1;
    atk.stats.knockdownsScored += 1;
    round.knockdownsScored[kd.attacker] += 1;
    def.hp = 0;
    def.action = "down";
    def.actionTimer = 0;
    def.actionDuration = 0;
    def.vx = 0;
    def.rockedTimer = 0;
    def.rockMeter = 0;
    def.recentDamage = [];
    def.slipIFrames = 0;
    def.counterWindowTimer = 0;
    def.counterWindowMult = 1;
    def.flashTimer = 0.4;
    atk.action = "idle";
    atk.actionTimer = 0;
    atk.actionDuration = 0;
    atk.vx = 0;
    events.push({
      type: "knockdown",
      attacker: kd.attacker,
      defender: kd.defender,
      roundKnockdowns: def.roundKnockdowns,
      totalKnockdowns: def.totalKnockdowns,
      causedByRocked: kd.causedByRocked
    });
    if (def.roundKnockdowns >= SIM.KD_MAX_PER_ROUND) {
      finalizeRoundScore(round);
      events.push({
        type: "ko",
        winner: kd.attacker,
        loser: kd.defender,
        method: "TKO",
        round: match.round
      });
      finishMatch(
        match,
        {
          winner: kd.attacker,
          method: "TKO",
          round: match.round,
          timeInRound: r2(SIM.ROUND_DURATION - match.roundTime),
          scores: computeTotalScores(match),
          reason: "Three-knockdown rule"
        },
        events
      );
      return;
    }
    match.phase = "knockdown";
    match.hitstopTimer = 0;
    match.kdSide = kd.defender;
    match.kdAttacker = kd.attacker;
    match.kdCount = 0;
    match.kdTimer = 0;
    match.kdProgress = 0;
    match.kdMashGain = def.totalKnockdowns === 1 ? SIM.KD_MASH_GAIN_FIRST : def.totalKnockdowns === 2 ? SIM.KD_MASH_GAIN_SECOND : SIM.KD_MASH_GAIN_LATER;
    match.kdDecayRate = SIM.KD_PROGRESS_DECAY;
  }
  function applyOutcome(match, attacker, defender, outcome, defPre, events, pendingKds) {
    attacker.actionResolved = true;
    const spec = MOVES[outcome.move];
    const impactX = r3((attacker.x + defender.x) * 0.5);
    const round = getCurrentRound(match);
    if (outcome.kind === "perfect_slip") {
      const newStam = Math.min(
        defender.maxStamina,
        r2(defender.stamina + SIM.PERFECT_SLIP_STAM_REFUND)
      );
      defender.stamina = newStam;
      defender.counterWindowTimer = SIM.PERFECT_SLIP_COUNTER_WINDOW;
      defender.counterWindowMult = SIM.PERFECT_SLIP_COUNTER_MULT;
      defender.flashTimer = 0.25;
      defender.stats.perfectSlips += 1;
      match.hitstopTimer = Math.max(match.hitstopTimer, SIM.HITSTOP_SLIP);
      events.push({
        type: "perfect_slip",
        side: defender.side,
        attacker: attacker.side,
        move: outcome.move,
        refund: SIM.PERFECT_SLIP_STAM_REFUND,
        window: SIM.PERFECT_SLIP_COUNTER_WINDOW
      });
      return;
    }
    if (outcome.kind === "block") {
      defender.guard = Math.max(0, r2(defender.guard - outcome.guardDamage));
      defender.guardRegenDelay = SIM.GUARD_REGEN_DELAY;
      defender.hp = Math.max(1, r2(defender.hp - outcome.chipDamage));
      defender.stats.blocked += 1;
      attacker.stats.damageDealt = r2(
        attacker.stats.damageDealt + outcome.chipDamage
      );
      round.damageDealt[attacker.side] = r2(
        round.damageDealt[attacker.side] + outcome.chipDamage
      );
      defender.x += attacker.facing * spec.pushback * 0.35;
      defender.flashTimer = 0.08;
      match.hitstopTimer = Math.max(match.hitstopTimer, spec.hitstop * 0.55);
      events.push({
        type: "block",
        attacker: attacker.side,
        defender: defender.side,
        move: outcome.move,
        chipDamage: outcome.chipDamage,
        guardDamage: outcome.guardDamage,
        guardRemaining: defender.guard,
        x: impactX
      });
      if (outcome.guardBroken) {
        defender.guard = 0;
        defender.action = "guard_break";
        defender.actionTimer = 0;
        defender.actionDuration = SIM.GUARD_BREAK_DURATION;
        defender.flashTimer = 0.3;
        attacker.stats.guardBreaks += 1;
        events.push({
          type: "guard_break",
          attacker: attacker.side,
          defender: defender.side,
          move: outcome.move
        });
      }
      return;
    }
    if (outcome.usedCounterWindow) {
      attacker.counterWindowTimer = 0;
      attacker.counterWindowMult = 1;
    }
    attacker.stats.landed += 1;
    attacker.stats.damageDealt = r2(attacker.stats.damageDealt + outcome.damage);
    attacker.comboCount = attacker.comboTimer > 0 ? attacker.comboCount + 1 : 1;
    attacker.comboTimer = SIM.COMBO_WINDOW;
    if (outcome.isCounter) attacker.stats.counters += 1;
    round.landed[attacker.side] += 1;
    round.damageDealt[attacker.side] = r2(
      round.damageDealt[attacker.side] + outcome.damage
    );
    if (outcome.isCounter) round.counters[attacker.side] += 1;
    defender.comboCount = 0;
    defender.comboTimer = 0;
    defender.hp = Math.max(0, r2(defender.hp - outcome.damage));
    defender.x += attacker.facing * spec.pushback * 0.45;
    defender.vx = attacker.facing * spec.pushback * 2.4;
    defender.flashTimer = outcome.isCounter ? 0.22 : 0.14;
    const hitstop = outcome.isCounter ? Math.max(spec.hitstop, SIM.HITSTOP_COUNTER) : spec.hitstop;
    match.hitstopTimer = Math.max(match.hitstopTimer, hitstop);
    events.push({
      type: "hit",
      attacker: attacker.side,
      defender: defender.side,
      move: outcome.move,
      damage: outcome.damage,
      isCounter: outcome.isCounter,
      counterMult: outcome.counterMult,
      piercedGuard: outcome.piercedGuard,
      combo: attacker.comboCount,
      x: impactX
    });
    if (outcome.isCounter) {
      events.push({
        type: "counter",
        attacker: attacker.side,
        defender: defender.side,
        move: outcome.move,
        mult: outcome.counterMult
      });
    }
    if (outcome.piercedGuard) {
      defender.guard = 0;
      defender.guardRegenDelay = SIM.GUARD_REGEN_DELAY;
      attacker.stats.guardBreaks += 1;
      events.push({
        type: "guard_break",
        attacker: attacker.side,
        defender: defender.side,
        move: outcome.move
      });
    }
    if (outcome.interruptedMove) {
      events.push({
        type: "interrupt",
        attacker: attacker.side,
        defender: defender.side,
        interruptedMove: outcome.interruptedMove
      });
    }
    const flooredByRocked = defPre.rockedTimer > 0 && spec.knocksDownRocked;
    if (defender.hp <= 0 || flooredByRocked) {
      pendingKds.push({
        attacker: attacker.side,
        defender: defender.side,
        causedByRocked: flooredByRocked && defender.hp > 0,
        damage: outcome.damage
      });
      return;
    }
    if (outcome.piercedGuard) {
      defender.action = "guard_break";
      defender.actionTimer = 0;
      defender.actionDuration = SIM.GUARD_BREAK_DURATION;
    } else {
      const extraStun = outcome.interruptedMove ? SIM.INTERRUPT_EXTRA_STUN : 0;
      defender.action = "hitstun";
      defender.actionTimer = 0;
      defender.actionDuration = spec.hitstun + extraStun;
      defender.actionResolved = true;
      defender.slipIFrames = 0;
    }
    const defArch = ARCHETYPES[defender.archetype];
    defender.recentDamage.push({ time: match.elapsed, amount: outcome.damage });
    let recentTotal = 0;
    for (const entry of defender.recentDamage) {
      recentTotal += entry.amount;
    }
    const rockGain = spec.rockBuild * (outcome.isCounter ? 1.35 : 1) / defArch.rockResistMult;
    defender.rockMeter = Math.min(SIM.ROCK_MAX, r2(defender.rockMeter + rockGain));
    defender.rockDecayDelay = SIM.ROCK_DECAY_DELAY;
    const damageRockThreshold = SIM.ROCKED_DAMAGE_THRESHOLD * defArch.rockResistMult;
    if (defender.rockedTimer <= 0 && (defender.rockMeter >= SIM.ROCK_MAX || recentTotal >= damageRockThreshold)) {
      defender.rockedTimer = SIM.ROCKED_DURATION;
      defender.rockMeter = 0;
      defender.recentDamage = [];
      defender.action = "hitstun";
      defender.actionTimer = 0;
      defender.actionDuration = Math.max(defender.actionDuration, 0.36);
      defender.flashTimer = 0.3;
      events.push({
        type: "rocked",
        side: defender.side,
        attacker: attacker.side,
        duration: SIM.ROCKED_DURATION
      });
    }
  }
  function handleRoundEnd(match, events) {
    const round = getCurrentRound(match);
    finalizeRoundScore(round);
    events.push({
      type: "round_end",
      round: match.round,
      score: [round.score[0], round.score[1]]
    });
    if (match.round >= match.totalRounds) {
      const scores = computeTotalScores(match);
      const f0 = match.fighters[0];
      const f1 = match.fighters[1];
      let winner = null;
      let method = "DECISION";
      let reason = "Championship decision";
      if (scores[0] > scores[1]) {
        winner = 0;
      } else if (scores[1] > scores[0]) {
        winner = 1;
      } else if (f0.stats.damageDealt > f1.stats.damageDealt) {
        winner = 0;
        reason = "Split decision (damage tiebreaker)";
      } else if (f1.stats.damageDealt > f0.stats.damageDealt) {
        winner = 1;
        reason = "Split decision (damage tiebreaker)";
      } else if (f0.stats.landed > f1.stats.landed) {
        winner = 0;
        reason = "Split decision (landed tiebreaker)";
      } else if (f1.stats.landed > f0.stats.landed) {
        winner = 1;
        reason = "Split decision (landed tiebreaker)";
      } else {
        winner = null;
        method = "DRAW";
        reason = "Majority draw";
      }
      finishMatch(
        match,
        {
          winner,
          method,
          round: match.round,
          timeInRound: SIM.ROUND_DURATION,
          scores,
          reason
        },
        events
      );
      return;
    }
    match.phase = "round_break";
    match.phaseTimer = SIM.ROUND_BREAK_DURATION;
    match.hitstopTimer = 0;
    for (const f of match.fighters) {
      const recover = f.maxHp * SIM.ROUND_BREAK_HP_RECOVERY_RATIO;
      f.hp = Math.min(f.maxHp, r2(f.hp + recover));
      f.stamina = f.maxStamina;
      f.guard = f.maxGuard;
      f.rockedTimer = 0;
      f.rockMeter = 0;
      f.recentDamage = [];
      f.roundKnockdowns = 0;
      f.staminaRegenDelay = 0;
      f.guardRegenDelay = 0;
      f.rockDecayDelay = 0;
      f.lastPunch = null;
      f.lastPunchAge = 99;
      resetFighterToIdle(
        f,
        f.side === 0 ? -SIM.SPAWN_OFFSET_X : SIM.SPAWN_OFFSET_X
      );
    }
  }
  function stepKnockdown(match, inputs, dt, events) {
    const downedSide = match.kdSide;
    const attackerSide = match.kdAttacker;
    if (downedSide === null || attackerSide === null) return;
    const downed = match.fighters[downedSide];
    const attacker = match.fighters[attackerSide];
    const downInput = inputs[downedSide];
    if (downInput.mash) {
      match.kdProgress = Math.min(1, r3(match.kdProgress + match.kdMashGain));
    } else if (match.kdProgress > 0) {
      match.kdProgress = Math.max(
        0,
        r3(match.kdProgress - match.kdDecayRate * dt)
      );
    }
    if (match.kdProgress >= 1) {
      const ratio = downed.totalKnockdowns <= 1 ? SIM.KD_RECOVERY_RATIO_FIRST : SIM.KD_RECOVERY_RATIO_SUBSEQUENT;
      downed.hp = Math.round(downed.maxHp * ratio);
      downed.stamina = r2(downed.maxStamina * 0.75);
      downed.guard = r2(downed.maxGuard * 0.6);
      downed.rockedTimer = 0;
      downed.rockMeter = 0;
      downed.recentDamage = [];
      downed.invulnTimer = SIM.KD_RESUME_INVULN;
      downed.lastPunch = null;
      downed.lastPunchAge = 99;
      resetFighterToIdle(
        downed,
        downed.side === 0 ? -SIM.KD_RESET_OFFSET_X : SIM.KD_RESET_OFFSET_X
      );
      attacker.stamina = Math.min(attacker.maxStamina, r2(attacker.stamina + 20));
      resetFighterToIdle(
        attacker,
        attacker.side === 0 ? -SIM.KD_RESET_OFFSET_X : SIM.KD_RESET_OFFSET_X
      );
      const beatCount = Math.max(1, match.kdCount);
      match.phase = "fighting";
      match.kdSide = null;
      match.kdAttacker = null;
      match.kdCount = 0;
      match.kdTimer = 0;
      match.kdProgress = 0;
      events.push({
        type: "get_up",
        side: downedSide,
        hp: downed.hp,
        count: beatCount
      });
      return;
    }
    match.kdTimer += dt;
    if (match.kdTimer >= SIM.COUNT_INTERVAL) {
      match.kdTimer -= SIM.COUNT_INTERVAL;
      match.kdCount += 1;
      events.push({ type: "count", value: match.kdCount, side: downedSide });
      if (match.kdCount >= 10) {
        const round = getCurrentRound(match);
        finalizeRoundScore(round);
        events.push({
          type: "ko",
          winner: attackerSide,
          loser: downedSide,
          method: "KO",
          round: match.round
        });
        finishMatch(
          match,
          {
            winner: attackerSide,
            method: "KO",
            round: match.round,
            timeInRound: r2(SIM.ROUND_DURATION - match.roundTime),
            scores: computeTotalScores(match),
            reason: "Ten-count knockout"
          },
          events
        );
      }
    }
  }
  function stepMatch(match, inputs, dt = SIM.DT) {
    const events = [];
    if (match.phase === "lobby" || match.phase === "finished") {
      return { events };
    }
    if (match.phase === "countdown") {
      match.phaseTimer = Math.max(0, match.phaseTimer - dt);
      const currentInt = Math.ceil(match.phaseTimer);
      if (currentInt >= 1 && currentInt < match.lastCountdownInt) {
        match.lastCountdownInt = currentInt;
        events.push({ type: "countdown", value: currentInt });
      }
      if (match.phaseTimer <= 0) {
        match.phase = "fighting";
        match.lastCountdownInt = 0;
        events.push({ type: "bell", round: match.round });
        events.push({ type: "round_start", round: match.round });
      }
      return { events };
    }
    if (match.phase === "round_break") {
      match.phaseTimer = Math.max(0, match.phaseTimer - dt);
      if (match.phaseTimer <= 0) {
        match.round += 1;
        match.roundTime = SIM.ROUND_DURATION;
        match.rounds[match.round - 1] = createRoundScore(match.round);
        match.phase = "fighting";
        events.push({ type: "bell", round: match.round });
        events.push({ type: "round_start", round: match.round });
      }
      return { events };
    }
    if (match.phase === "knockdown") {
      stepKnockdown(match, inputs, dt, events);
      return { events };
    }
    if (match.hitstopTimer > 0) {
      match.hitstopTimer = Math.max(0, match.hitstopTimer - dt);
      return { events };
    }
    match.elapsed += dt;
    match.roundTime = Math.max(0, match.roundTime - dt);
    const f0 = match.fighters[0];
    const f1 = match.fighters[1];
    advanceFighter(f0, inputs[0], dt, match, events);
    advanceFighter(f1, inputs[1], dt, match, events);
    resolvePositions(f0, f1);
    const pre0 = capturePre(f0);
    const pre1 = capturePre(f1);
    const out0 = evaluateAttack(f0, f1, pre0, pre1);
    const out1 = evaluateAttack(f1, f0, pre1, pre0);
    const pendingKds = [];
    if (out0) applyOutcome(match, f0, f1, out0, pre1, events, pendingKds);
    if (out1) applyOutcome(match, f1, f0, out1, pre0, events, pendingKds);
    resolvePositions(f0, f1);
    if (pendingKds.length > 0) {
      let chosen;
      if (pendingKds.length === 1) {
        chosen = pendingKds[0];
      } else {
        const kdA = pendingKds[0];
        const kdB = pendingKds[1];
        const hpA = match.fighters[kdA.defender].hp;
        const hpB = match.fighters[kdB.defender].hp;
        if (hpA !== hpB) {
          chosen = hpA < hpB ? kdA : kdB;
        } else {
          chosen = kdA.damage >= kdB.damage ? kdA : kdB;
        }
        const survivor = match.fighters[chosen.attacker];
        if (survivor.hp <= 0) survivor.hp = 1;
      }
      triggerKnockdown(match, chosen, events);
      return { events };
    }
    if (match.roundTime <= 0) {
      handleRoundEnd(match, events);
    }
    return { events };
  }
  var AI_PROFILES = {
    rookie: {
      preferredRange: 1.72,
      blockPerTick: 0.025,
      slipHookPerTick: 0.01,
      slipGeneralPerTick: 4e-3,
      attackPerTick: 0.022,
      comboFollowPerTick: 0.08,
      punishPerTick: 0.08,
      finishRockedPerTick: 0.06,
      guardCrushPerTick: 0.015,
      mashPerTick: 0.05,
      dashPerTick: 4e-3
    },
    contender: {
      preferredRange: 1.66,
      blockPerTick: 0.065,
      slipHookPerTick: 0.07,
      slipGeneralPerTick: 0.018,
      attackPerTick: 0.04,
      comboFollowPerTick: 0.22,
      punishPerTick: 0.24,
      finishRockedPerTick: 0.15,
      guardCrushPerTick: 0.05,
      mashPerTick: 0.072,
      dashPerTick: 0.01
    },
    champion: {
      preferredRange: 1.6,
      blockPerTick: 0.12,
      slipHookPerTick: 0.27,
      slipGeneralPerTick: 0.045,
      attackPerTick: 0.06,
      comboFollowPerTick: 0.38,
      punishPerTick: 0.45,
      finishRockedPerTick: 0.28,
      guardCrushPerTick: 0.11,
      mashPerTick: 0.092,
      dashPerTick: 0.016
    }
  };
  function pickRangePunch(self, dist, rng, preferHeavy) {
    const canUpper = dist <= MOVES.uppercut.reach && self.stamina >= MOVES.uppercut.stam;
    const canHook = dist <= MOVES.hook.reach && self.stamina >= MOVES.hook.stam;
    const canCross = dist <= MOVES.cross.reach && self.stamina >= MOVES.cross.stam;
    const canJab = dist <= MOVES.jab.reach && self.stamina >= MOVES.jab.stam;
    const r = rng();
    if (preferHeavy) {
      if (canUpper && r < 0.45) return "uppercut";
      if (canHook && r < 0.85) return "hook";
      if (canCross) return "cross";
      if (canJab) return "jab";
      return null;
    }
    if (canJab && r < 0.48) return "jab";
    if (canCross && r < 0.74) return "cross";
    if (canHook && r < 0.9) return "hook";
    if (canUpper) return "uppercut";
    if (canJab) return "jab";
    if (canCross) return "cross";
    return null;
  }
  function computeAiInput(match, side, difficulty, rng) {
    const profile = AI_PROFILES[difficulty];
    if (match.phase === "knockdown") {
      if (match.kdSide === side && (match.kdCount >= 1 || match.kdTimer >= 0.45)) {
        return {
          moveX: 0,
          block: false,
          action: null,
          mash: rng() < profile.mashPerTick
        };
      }
      return createNeutralInput();
    }
    if (match.phase !== "fighting") {
      return createNeutralInput();
    }
    const self = match.fighters[side];
    const opp = match.fighters[otherSide(side)];
    if (self.action !== "idle" && self.action !== "block") {
      return createNeutralInput();
    }
    const toward = self.facing;
    const away = self.facing === 1 ? -1 : 1;
    const dist = Math.abs(opp.x - self.x);
    const lowStam = self.stamina < 24;
    const oppPunch = isPunchMove(opp.action) ? opp.action : null;
    const oppPhase = getPunchPhase(opp);
    if (oppPunch && (oppPhase === "startup" || oppPhase === "active")) {
      const threatRange = MOVES[oppPunch].reach + 0.22;
      if (dist <= threatRange) {
        const progress = getMoveProgress(opp);
        const isTelegraphedHeavy = oppPunch === "hook" || oppPunch === "uppercut";
        if (oppPhase === "startup" && progress >= 0.35 && progress <= 0.8 && self.stamina >= SIM.SLIP_STAM) {
          const slipChance = isTelegraphedHeavy ? profile.slipHookPerTick : profile.slipGeneralPerTick;
          if (rng() < slipChance) {
            return { moveX: 0, block: false, action: "slip", mash: false };
          }
        }
        if (self.action === "block" && self.guard > self.maxGuard * 0.2) {
          return { moveX: 0, block: true, action: null, mash: false };
        }
        if (self.guard > self.maxGuard * 0.28 && rng() < profile.blockPerTick) {
          return { moveX: 0, block: true, action: null, mash: false };
        }
        if (self.guard <= self.maxGuard * 0.35 && oppPunch === "uppercut" && self.stamina >= SIM.DASH_STAM && rng() < profile.dashPerTick * 6) {
          return { moveX: away, block: false, action: "dash", dashDir: away, mash: false };
        }
      }
    }
    if (self.counterWindowTimer > 0 && self.action === "idle") {
      if (dist <= MOVES.cross.reach && rng() < profile.punishPerTick) {
        const move = pickRangePunch(self, dist, rng, true);
        if (move) return { moveX: 0, block: false, action: move, mash: false };
      }
      if (dist > MOVES.cross.reach && dist <= 2.9 && self.stamina >= SIM.DASH_STAM) {
        return { moveX: toward, block: false, action: "dash", dashDir: toward, mash: false };
      }
      return { moveX: toward, block: false, action: null, mash: false };
    }
    if (opp.rockedTimer > 0 && !lowStam) {
      if (dist <= MOVES.hook.reach && rng() < profile.finishRockedPerTick) {
        const move = pickRangePunch(self, dist, rng, true);
        if (move) return { moveX: toward, block: false, action: move, mash: false };
      }
      return { moveX: toward, block: false, action: null, mash: false };
    }
    if (self.action === "idle" && self.lastPunch === "jab" && self.lastPunchAge >= 0 && self.lastPunchAge <= 0.32 && !lowStam && dist <= MOVES.cross.reach && rng() < profile.comboFollowPerTick) {
      const r = rng();
      const follow = dist <= MOVES.hook.reach && r < 0.42 && self.stamina >= MOVES.hook.stam ? "hook" : self.stamina >= MOVES.cross.stam ? "cross" : null;
      if (follow) {
        return { moveX: 0, block: false, action: follow, mash: false };
      }
    }
    if (opp.action === "block" && dist <= MOVES.uppercut.reach && self.stamina >= MOVES.uppercut.stam && rng() < profile.guardCrushPerTick) {
      return { moveX: 0, block: false, action: "uppercut", mash: false };
    }
    if (oppPunch && oppPhase === "recovery" && dist <= MOVES.cross.reach && !lowStam && rng() < profile.punishPerTick) {
      const move = pickRangePunch(self, dist, rng, oppPunch !== "jab");
      if (move) return { moveX: 0, block: false, action: move, mash: false };
    }
    let moveX = 0;
    if (lowStam || self.rockedTimer > 0 && dist < 2) {
      moveX = away;
      if (self.rockedTimer > 0 && self.stamina >= SIM.DASH_STAM && Math.abs(self.x + away * 1.4) < SIM.RING_MAX_X && rng() < profile.dashPerTick * 3) {
        return { moveX: away, block: false, action: "dash", dashDir: away, mash: false };
      }
    } else if (dist > profile.preferredRange + 0.18) {
      moveX = toward;
    } else if (dist < profile.preferredRange - 0.32) {
      moveX = away;
    }
    if (!lowStam && self.rockedTimer <= 0 && dist <= MOVES.cross.reach) {
      if (rng() < profile.attackPerTick) {
        const move = pickRangePunch(self, dist, rng, false);
        if (move) return { moveX: 0, block: false, action: move, mash: false };
      }
    }
    if (!lowStam && dist > 2.4 && self.stamina >= SIM.DASH_STAM + 15 && rng() < profile.dashPerTick) {
      return { moveX: toward, block: false, action: "dash", dashDir: toward, mash: false };
    }
    return {
      moveX,
      block: self.rockedTimer > 0 && dist < 1.9 && self.guard > self.maxGuard * 0.25,
      action: null,
      mash: false
    };
  }
  function serializeFighter(f) {
    return {
      side: f.side,
      name: f.name,
      archetype: f.archetype,
      kit: f.kit,
      x: r3(f.x),
      vx: r3(f.vx),
      facing: f.facing,
      hp: r2(f.hp),
      maxHp: f.maxHp,
      stamina: r2(f.stamina),
      maxStamina: f.maxStamina,
      guard: r2(f.guard),
      maxGuard: f.maxGuard,
      action: f.action,
      actionTimer: r3(f.actionTimer),
      actionDuration: r3(f.actionDuration),
      punchPhase: getPunchPhase(f),
      dashDir: f.dashDir,
      counterWindowTimer: r3(f.counterWindowTimer),
      rockedTimer: r3(f.rockedTimer),
      rockMeter: r2(f.rockMeter),
      roundKnockdowns: f.roundKnockdowns,
      totalKnockdowns: f.totalKnockdowns,
      comboCount: f.comboCount,
      flashTimer: r3(f.flashTimer),
      stats: { ...f.stats }
    };
  }
  function serializeMatch(match) {
    return {
      phase: match.phase,
      round: match.round,
      totalRounds: match.totalRounds,
      roundTime: r2(match.roundTime),
      phaseTimer: r2(match.phaseTimer),
      hitstopTimer: r3(match.hitstopTimer),
      fighters: [
        serializeFighter(match.fighters[0]),
        serializeFighter(match.fighters[1])
      ],
      rounds: match.rounds.map((r) => ({
        round: r.round,
        damageDealt: [r.damageDealt[0], r.damageDealt[1]],
        landed: [r.landed[0], r.landed[1]],
        counters: [r.counters[0], r.counters[1]],
        knockdownsScored: [r.knockdownsScored[0], r.knockdownsScored[1]],
        score: [r.score[0], r.score[1]],
        finalized: r.finalized
      })),
      kdSide: match.kdSide,
      kdAttacker: match.kdAttacker,
      kdCount: match.kdCount,
      kdProgress: r3(match.kdProgress),
      result: match.result ? {
        ...match.result,
        scores: [match.result.scores[0], match.result.scores[1]]
      } : null
    };
  }
  return __toCommonJS(engine_exports);
})();
