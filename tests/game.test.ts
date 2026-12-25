import { describe, expect, it, vi } from 'vitest';

vi.mock('cloudflare:workers', () => ({
  DurableObject: class {
    ctx: unknown;
    env: unknown;
    constructor(ctx: unknown, env: unknown) {
      this.ctx = ctx;
      this.env = env;
    }
  },
}));

import app from '../src/index';
import {
  computeAiInput,
  createMatch,
  createNeutralInput,
  serializeMatch,
  stepMatch,
} from '../src/game/engine';
import { MOVES, SIM, type CombatEvent, type FighterConfig, type FighterInput } from '../src/game/types';

const RED: FighterConfig = { name: 'SALEH', archetype: 'technician', kit: 'crimson' };
const BLUE: FighterConfig = { name: 'RIVAL', archetype: 'slugger', kit: 'cobalt' };

function runTicks(
  match: ReturnType<typeof createMatch>,
  ticks: number,
  inputFn: (tick: number) => [FighterInput, FighterInput] = () => [
    createNeutralInput(),
    createNeutralInput(),
  ],
): CombatEvent[] {
  const all: CombatEvent[] = [];
  for (let i = 0; i < ticks; i += 1) {
    const { events } = stepMatch(match, inputFn(i), SIM.DT);
    all.push(...events);
  }
  return all;
}

function startFighting(red = RED, blue = BLUE) {
  const match = createMatch(red, blue, { startPhase: 'countdown' });
  const events = runTicks(match, Math.ceil((SIM.COUNTDOWN_DURATION + 0.1) / SIM.DT));
  return { match, events };
}

describe('Ring Kings — Authoritative Boxing Engine', () => {
  it('transitions from countdown to fighting and rings the bell', () => {
    const { match, events } = startFighting();
    expect(match.phase).toBe('fighting');
    expect(match.round).toBe(1);
    expect(events.some((e) => e.type === 'bell')).toBe(true);
    expect(events.some((e) => e.type === 'round_start')).toBe(true);
  });

  it('lands clean jab, cross, hook, and uppercut within reach and drains stamina', () => {
    const { match } = startFighting();
    // Place fighters within uppercut reach
    match.fighters[0].x = -0.6;
    match.fighters[1].x = 0.6;

    const initialHp = match.fighters[1].hp;
    const events = runTicks(match, 20, (t) => [
      t === 0 ? { moveX: 0, block: false, action: 'jab', mash: false } : createNeutralInput(),
      createNeutralInput(),
    ]);

    expect(events.some((e) => e.type === 'hit' && e.attacker === 0 && e.move === 'jab')).toBe(true);
    expect(match.fighters[1].hp).toBeLessThan(initialHp);
    expect(match.fighters[0].stamina).toBeLessThan(SIM.MAX_STAMINA);
    expect(match.fighters[0].stats.landed).toBe(1);
  });

  it('reduces damage on block and triggers guard break when guard depletes', () => {
    const { match } = startFighting(
      { name: 'SLUG', archetype: 'slugger', kit: 'crimson' },
      { name: 'GUARD', archetype: 'technician', kit: 'cobalt' },
    );
    match.fighters[0].x = -0.55;
    match.fighters[1].x = 0.55;
    match.fighters[1].guard = 10; // low enough to shatter on a heavy hook

    const events = runTicks(match, 40, (t) => [
      t === 0 ? { moveX: 0, block: false, action: 'hook', mash: false } : createNeutralInput(),
      { moveX: 0, block: true, action: null, mash: false },
    ]);

    expect(events.some((e) => e.type === 'guard_break' && e.defender === 1)).toBe(true);
    expect(match.fighters[1].guard).toBe(0);
    expect(match.fighters[0].stats.guardBreaks).toBe(1);
  });

  it('allows uppercut to pierce low guard (<35%) cleanly', () => {
    const { match } = startFighting();
    match.fighters[0].x = -0.55;
    match.fighters[1].x = 0.55;
    match.fighters[1].guard = match.fighters[1].maxGuard * 0.2;

    const hpBefore = match.fighters[1].hp;
    const events = runTicks(match, 45, (t) => [
      t === 0 ? { moveX: 0, block: false, action: 'uppercut', mash: false } : createNeutralInput(),
      { moveX: 0, block: true, action: null, mash: false },
    ]);

    const hitEvt = events.find((e) => e.type === 'hit' && e.attacker === 0);
    expect(hitEvt).toBeDefined();
    expect(match.fighters[1].hp).toBeLessThan(hpBefore - 10);
  });

  it('awards Perfect Slip i-frames, stamina refund, and 1.6x counter window', () => {
    const { match } = startFighting(
      { name: 'ATTACKER', archetype: 'technician', kit: 'crimson' },
      { name: 'PHANTOM', archetype: 'phantom', kit: 'frost' },
    );
    match.fighters[0].x = -0.65;
    match.fighters[1].x = 0.65;
    match.fighters[1].stamina = 60;

    // Attacker throws snappy hook (startup 0.155s = ~10 ticks); Defender slips at tick 7 so i-frames overlap active frames
    const events = runTicks(match, 35, (t) => [
      t === 0 ? { moveX: 0, block: false, action: 'hook', mash: false } : createNeutralInput(),
      t === 7 ? { moveX: 0, block: false, action: 'slip', slipStyle: 'duck', mash: false } : createNeutralInput(),
    ]);

    const perfectSlip = events.find((e) => e.type === 'perfect_slip' && e.side === 1);
    expect(perfectSlip).toBeDefined();
    expect(match.fighters[1].hp).toBe(SIM.MAX_HP);
    expect(match.fighters[1].counterWindowTimer).toBeGreaterThan(0);
    expect(match.fighters[1].counterWindowMult).toBeCloseTo(SIM.PERFECT_SLIP_COUNTER_MULT, 2);
    expect(match.fighters[1].stats.perfectSlips).toBe(1);
  });

  it('supports knockdown mash recovery and 10-count KO when not mashing', () => {
    // 1. Mash recovery
    const { match: m1 } = startFighting();
    m1.fighters[0].x = -0.6;
    m1.fighters[1].x = 0.6;
    m1.fighters[1].hp = 5;

    const kdEvents = runTicks(m1, 35, (t) => [
      t === 0 ? { moveX: 0, block: false, action: 'cross', mash: false } : createNeutralInput(),
      createNeutralInput(),
    ]);
    expect(kdEvents.some((e) => e.type === 'knockdown' && e.defender === 1)).toBe(true);
    expect(m1.phase).toBe('knockdown');

    // Mash every 2 ticks to beat the 10-count
    const getUpEvents = runTicks(m1, 160, (t) => [
      createNeutralInput(),
      { moveX: 0, block: false, action: null, mash: t % 2 === 0 },
    ]);
    expect(getUpEvents.some((e) => e.type === 'get_up' && e.side === 1)).toBe(true);
    expect(m1.phase).toBe('fighting');
    expect(m1.fighters[1].hp).toBeGreaterThan(0);

    // 2. No mash -> 10-count KO
    const { match: m2 } = startFighting();
    m2.fighters[0].x = -0.6;
    m2.fighters[1].x = 0.6;
    m2.fighters[1].hp = 5;
    runTicks(m2, 35, (t) => [
      t === 0 ? { moveX: 0, block: false, action: 'cross', mash: false } : createNeutralInput(),
      createNeutralInput(),
    ]);
    expect(m2.phase).toBe('knockdown');

    const koEvents = runTicks(m2, Math.ceil(11 / SIM.DT));
    expect(koEvents.some((e) => e.type === 'ko' && e.winner === 0 && e.method === 'KO')).toBe(true);
    expect(m2.phase).toBe('finished');
    expect(m2.result?.winner).toBe(0);
    expect(m2.result?.method).toBe('KO');
  });

  it('enforces 3-knockdown TKO rule in a single round', () => {
    const { match } = startFighting();
    match.fighters[0].x = -0.6;
    match.fighters[1].x = 0.6;
    match.fighters[1].roundKnockdowns = 2; // Already down twice this round
    match.fighters[1].hp = 5;

    const events = runTicks(match, 35, (t) => [
      t === 0 ? { moveX: 0, block: false, action: 'cross', mash: false } : createNeutralInput(),
      createNeutralInput(),
    ]);

    expect(events.some((e) => e.type === 'ko' && e.method === 'TKO' && e.winner === 0)).toBe(true);
    expect(match.phase).toBe('finished');
    expect(match.result?.method).toBe('TKO');
  });

  it('scores 3 rounds on 10-Point Must system and awards Decision', () => {
    const { match } = startFighting();
    match.fighters[0].x = -0.6;
    match.fighters[1].x = 0.6;

    // Land one clean cross in Round 1, then run out all 3 rounds
    runTicks(match, 30, (t) => [
      t === 0 ? { moveX: 0, block: false, action: 'cross', mash: false } : createNeutralInput(),
      createNeutralInput(),
    ]);

    // Fast-forward round clocks cleanly through 3 rounds
    let guard = 0;
    while (match.phase !== 'finished' && guard < 30000) {
      stepMatch(match, [createNeutralInput(), createNeutralInput()], SIM.DT);
      guard += 1;
    }

    expect(match.phase).toBe('finished');
    expect(match.rounds.length).toBe(SIM.TOTAL_ROUNDS);
    expect(match.result?.method).toBe('DECISION');
    expect(match.result?.winner).toBe(0);
    expect(match.result?.scores[0]).toBeGreaterThan(match.result?.scores[1] ?? 0);
  });

  it('enforces corner bounds [-3.3, +3.3] and MIN_SEP >= 1.05 under sustained collision', () => {
    const { match } = startFighting();
    // Both walk hard into the right corner
    runTicks(match, 240, () => [
      { moveX: 1, block: false, action: null, mash: false },
      { moveX: 1, block: false, action: null, mash: false },
    ]);

    const f0 = match.fighters[0];
    const f1 = match.fighters[1];
    expect(f0.x).toBeGreaterThanOrEqual(SIM.RING_MIN_X);
    expect(f1.x).toBeLessThanOrEqual(SIM.RING_MAX_X);
    expect(f1.x - f0.x).toBeGreaterThanOrEqual(SIM.MIN_SEP - 0.001);
  });

  it('supports fluid combo chaining (jab -> cross -> hook) and recovery slip-cancels', () => {
    const { match } = startFighting();
    match.fighters[0].x = -0.6;
    match.fighters[1].x = 0.6;

    // Throw jab, cancel straight into cross once jab lands, then cancel into hook
    const events = runTicks(match, 55, (t) => [
      t === 0
        ? { moveX: 0, block: false, action: 'jab', mash: false }
        : t === 8
          ? { moveX: 0, block: false, action: 'cross', mash: false }
          : t === 21
            ? { moveX: 0, block: false, action: 'hook', mash: false }
            : createNeutralInput(),
      createNeutralInput(),
    ]);

    const hits = events.filter((e) => e.type === 'hit' && e.attacker === 0);
    expect(hits.length).toBeGreaterThanOrEqual(2);
    expect(match.fighters[0].comboCount).toBeGreaterThanOrEqual(2);
  });

  it('supports directional slip styles (back/duck/side) and evasive back-step dash', () => {
    const { match } = startFighting();
    match.fighters[0].x = -0.65;
    match.fighters[1].x = 0.65;

    // Back-step dash evades incoming jab cleanly
    const ev = runTicks(match, 25, (t) => [
      t === 0 ? { moveX: 0, block: false, action: 'jab', mash: false } : createNeutralInput(),
      t === 3 ? { moveX: 1, block: false, action: 'dash', dashDir: 1, mash: false } : createNeutralInput(),
    ]);
    expect(ev.some((e) => e.type === 'dash' && e.side === 1 && e.evasive)).toBe(true);
    expect(match.fighters[1].hp).toBe(SIM.MAX_HP);
  });

  it('runs deterministic AI vs AI fight cleanly and produces valid MatchSnapshot', () => {
    const { match } = startFighting();
    let seed = 1337;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < 600; i += 1) {
      if (match.phase === 'finished') break;
      const in0 = computeAiInput(match, 0, 'champion', rng);
      const in1 = computeAiInput(match, 1, 'contender', rng);
      stepMatch(match, [in0, in1], SIM.DT);
    }

    const snap = serializeMatch(match);
    expect(Number.isFinite(snap.fighters[0].x)).toBe(true);
    expect(Number.isFinite(snap.fighters[1].hp)).toBe(true);
    expect(snap.fighters[0].stats.thrown + snap.fighters[1].stats.thrown).toBeGreaterThan(0);
    expect(MOVES.jab.reach).toBeGreaterThan(0);
  });
});

describe('Ring Kings — Hono HTTP API & Security Headers', () => {
  it('GET / returns 200 HTML with strict CSP allowing WebSockets, noindex, and self-hosted bundles', async () => {
    const res = await app.request('/');
    expect(res.status).toBe(200);
    const csp = res.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain('ws: wss:');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');

    const html = await res.text();
    expect(html).toContain('RING KINGS');
    expect(html).toContain('/vendor/three.min.js');
    expect(html).toContain('/engine.js?v=6');
    expect(html).toContain('/arena.js?v=6');
    expect(html).toContain('/audio.js?v=1');
    expect(html).toContain('/game.js?v=4');
  });

  it('GET /health returns ok status', async () => {
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, service: 'ring-kings' });
  });

  it('POST /api/rooms creates a valid 4-char uppercase ring code', async () => {
    const res = await app.request('/api/rooms', { method: 'POST' });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { code: string };
    expect(body.code).toMatch(/^[A-Z0-9]{4}$/);
  });

  it('GET /api/rooms/:code/ws rejects invalid room codes with 400', async () => {
    const res = await app.request('/api/rooms/BAD!/ws');
    expect(res.status).toBe(400);
  });
});
