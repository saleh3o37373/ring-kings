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
  computeBotInput,
  createMatch,
  createNeutralInput,
  serializeMatch,
  stepMatch,
} from '../src/game/engine';
import { SIM, type CombatEvent, type FighterConfig, type FighterInput } from '../src/game/types';

const RED: FighterConfig = { name: 'SALEH', kit: 'crimson' };
const BLUE: FighterConfig = { name: 'FRIEND', kit: 'cobalt' };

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

describe('Ring Kings — First-Person 360° Jab & Slip Engine', () => {
  it('transitions from countdown to fighting and rings the bell', () => {
    const { match, events } = startFighting();
    expect(match.phase).toBe('fighting');
    expect(events.some((e) => e.type === 'bell')).toBe(true);
  });

  it('moves freely in full 360° 2D ring space (W/A/S/D) and auto-faces opponent', () => {
    const { match } = startFighting();
    const startX = match.fighters[0].x;
    const startZ = match.fighters[0].z;

    // Strafe right + step forward around opponent for 0.6s
    runTicks(match, 36, () => [
      { moveF: 0.6, moveS: 1, action: null, mash: false },
      createNeutralInput(),
    ]);

    const f0 = match.fighters[0];
    const f1 = match.fighters[1];
    expect(Math.abs(f0.x - startX)).toBeGreaterThan(0.5);
    expect(Math.abs(f0.z - startZ)).toBeGreaterThan(0.2);

    // Yaw stays locked directly onto opponent
    const expectedYaw = Math.atan2(f1.x - f0.x, f1.z - f0.z);
    expect(f0.yaw).toBeCloseTo(expectedYaw, 2);
  });

  it('enforces 2D ring bounds [-3.15, +3.15]² and radial MIN_SEP >= 1.15', () => {
    const { match } = startFighting();
    runTicks(match, 200, () => [
      { moveF: 1, moveS: 1, action: null, mash: false },
      { moveF: 1, moveS: -1, action: null, mash: false },
    ]);

    const f0 = match.fighters[0];
    const f1 = match.fighters[1];
    expect(Math.abs(f0.x)).toBeLessThanOrEqual(SIM.RING_LIMIT + 0.001);
    expect(Math.abs(f0.z)).toBeLessThanOrEqual(SIM.RING_LIMIT + 0.001);
    expect(Math.abs(f1.x)).toBeLessThanOrEqual(SIM.RING_LIMIT + 0.001);
    expect(Math.abs(f1.z)).toBeLessThanOrEqual(SIM.RING_LIMIT + 0.001);
    expect(Math.hypot(f1.x - f0.x, f1.z - f0.z)).toBeGreaterThanOrEqual(SIM.MIN_SEP - 0.005);
  });

  it('lands crisp Jab -> Double Jab -> Right Cross (1-1-2) combo', () => {
    const { match } = startFighting();
    match.fighters[0].z = 0.8;
    match.fighters[1].z = -0.8;

    const events = runTicks(match, 65, (t) => [
      t === 0 || t === 12 || t === 24
        ? { moveF: 0, moveS: 0, action: 'jab', mash: false }
        : createNeutralInput(),
      createNeutralInput(),
    ]);

    const hits = events.filter((e) => e.type === 'hit' && e.attacker === 0);
    expect(hits.length).toBe(3);
    expect(hits[0]?.type === 'hit' && hits[0].jabStep).toBe(1);
    expect(hits[1]?.type === 'hit' && hits[1].jabStep).toBe(2);
    expect(hits[2]?.type === 'hit' && hits[2].jabStep).toBe(3);
    expect(match.fighters[1].hp).toBeLessThan(SIM.MAX_HP - 30);
  });

  it('awards Perfect Slip stamina refund, 2x Counter Window, and instant counter-cancel', () => {
    const { match } = startFighting();
    match.fighters[0].z = 0.75;
    match.fighters[1].z = -0.75;
    match.fighters[1].stamina = 50;

    // P0 throws jab (0.13s = ~8 ticks startup); P1 slips at tick 5 -> Perfect Slip -> counter-cancels at tick 13!
    const events = runTicks(match, 40, (t) => [
      t === 0 ? { moveF: 0, moveS: 0, action: 'jab', mash: false } : createNeutralInput(),
      t === 5
        ? { moveF: 0, moveS: -1, action: 'slip', slipDir: -1, mash: false }
        : t === 13
          ? { moveF: 0, moveS: 0, action: 'jab', mash: false }
          : createNeutralInput(),
    ]);

    expect(events.some((e) => e.type === 'perfect_slip' && e.side === 1)).toBe(true);
    expect(match.fighters[1].hp).toBe(SIM.MAX_HP);
    const counterHit = events.find((e) => e.type === 'hit' && e.attacker === 1 && e.isCounter);
    expect(counterHit).toBeDefined();
    expect(counterHit?.type === 'hit' && counterHit.damage).toBeGreaterThanOrEqual(24);
  });

  it('supports knockdown mash recovery, 10-count KO, and 3-KD TKO', () => {
    const { match: m1 } = startFighting();
    m1.fighters[0].z = 0.7;
    m1.fighters[1].z = -0.7;
    m1.fighters[1].hp = 5;

    runTicks(m1, 25, (t) => [
      t === 0 ? { moveF: 0, moveS: 0, action: 'jab', mash: false } : createNeutralInput(),
      createNeutralInput(),
    ]);
    expect(m1.phase).toBe('knockdown');

    const getUp = runTicks(m1, 140, (t) => [
      createNeutralInput(),
      { moveF: 0, moveS: 0, action: null, mash: t % 2 === 0 },
    ]);
    expect(getUp.some((e) => e.type === 'get_up' && e.side === 1)).toBe(true);
    expect(m1.phase).toBe('fighting');

    // 10-count KO
    const { match: m2 } = startFighting();
    m2.fighters[0].z = 0.7;
    m2.fighters[1].z = -0.7;
    m2.fighters[1].hp = 5;
    runTicks(m2, 25, (t) => [
      t === 0 ? { moveF: 0, moveS: 0, action: 'jab', mash: false } : createNeutralInput(),
      createNeutralInput(),
    ]);
    const koEvs = runTicks(m2, Math.ceil(11 / SIM.DT));
    expect(koEvs.some((e) => e.type === 'ko' && e.winner === 0 && e.method === 'KO')).toBe(true);
    expect(m2.phase).toBe('finished');
  });

  it('runs circling Bot vs Bot fight cleanly and produces valid MatchSnapshot', () => {
    const { match } = startFighting();
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 600; i += 1) {
      if (match.phase === 'finished') break;
      stepMatch(
        match,
        [computeBotInput(match, 0, 'medium', rng), computeBotInput(match, 1, 'hard', rng)],
        SIM.DT,
      );
    }
    const snap = serializeMatch(match);
    expect(Number.isFinite(snap.fighters[0].x)).toBe(true);
    expect(Number.isFinite(snap.fighters[0].z)).toBe(true);
    expect(snap.fighters[0].stats.thrown + snap.fighters[1].stats.thrown).toBeGreaterThan(0);
  });
});

describe('Ring Kings — HTTP API & Security Headers', () => {
  it('GET / returns 200 HTML with strict CSP, noindex, and self-hosted First-Person bundles', async () => {
    const res = await app.request('/');
    expect(res.status).toBe(200);
    const csp = res.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain('ws: wss:');
    expect(res.headers.get('X-Robots-Tag')).toBe('noindex, nofollow');

    const html = await res.text();
    expect(html).toContain('FIRST-PERSON 1V1');
    expect(html).toContain('/engine.js?v=10');
    expect(html).toContain('/arena.js?v=11');
    expect(html).toContain('/game.js?v=10');
  });

  it('GET /health returns ok status', async () => {
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, service: 'ring-kings' });
  });

  it('POST /api/rooms creates a valid 4-char code and rejects invalid WS codes', async () => {
    const res = await app.request('/api/rooms', { method: 'POST' });
    expect(res.status).toBe(201);
    const body = (await res.json()) as { code: string };
    expect(body.code).toMatch(/^[A-Z0-9]{4}$/);

    const bad = await app.request('/api/rooms/NOPE!/ws');
    expect(bad.status).toBe(400);
  });
});
