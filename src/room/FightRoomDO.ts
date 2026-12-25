import { DurableObject } from 'cloudflare:workers';
import {
  canPerformAction,
  createMatch,
  isActiveMatchPhase,
  otherSide,
  serializeMatch,
  stepMatch,
} from '../game/engine';
import {
  SIM,
  isActionMove,
  isKitId,
  type ActionMove,
  type CombatEvent,
  type FighterConfig,
  type FighterInput,
  type MatchPhase,
  type MatchSnapshot,
  type MatchState,
  type Side,
} from '../game/types';

const TICK_MS = 33; // ~30Hz broadcast (2 x 1/60s authoritative substeps per tick)
const ACTION_BUFFER_SUBSTEPS = 9; // 150ms forgiveness window
const MAX_ACTION_QUEUE = 4;
const MAX_MASH_QUEUE = 3;
const MIN_MASH_INTERVAL_MS = 40;
const MAX_NAME_LEN = 18;
const PLAYER_TAG = 'player';
const REJECTED_TAG = 'rejected';

export interface FightRoomEnv {
  FIGHT_ROOMS?: DurableObjectNamespace<FightRoomDO>;
  ASSETS?: Fetcher;
}

export interface PlayerMeta {
  side: Side;
  name: string;
  kit: FighterConfig['kit'];
  ready: boolean;
  rematch: boolean;
}

export type ServerMessage =
  | {
      type: 'welcome';
      side: Side;
      phase: MatchPhase;
      players: [PlayerMeta | null, PlayerMeta | null];
      snapshot: MatchSnapshot;
    }
  | {
      type: 'room_state';
      phase: MatchPhase;
      players: [PlayerMeta | null, PlayerMeta | null];
      reason?: string;
    }
  | {
      type: 'match_start';
      match: MatchSnapshot;
      players: [PlayerMeta, PlayerMeta];
    }
  | {
      type: 'snapshot';
      tick: number;
      serverTime: number;
      state: MatchSnapshot;
      events: CombatEvent[];
      ackSeq: [number, number];
    }
  | {
      type: 'pong';
      t: number;
      serverTime: number;
    }
  | {
      type: 'error';
      code: string;
      message: string;
    };

interface QueuedAction {
  action: ActionMove;
  slipDir?: -1 | 0 | 1;
  ttl: number;
}

interface SlotState {
  ws: WebSocket;
  meta: PlayerMeta;
  moveF: number;
  moveS: number;
  actionQueue: QueuedAction[];
  mashQueue: number;
  lastMashAt: number;
  lastSeq: number;
}

function sanitizeName(raw: unknown, side: Side): string {
  const fallback = side === 0 ? 'RED CORNER' : 'BLUE CORNER';
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[^a-zA-Z0-9 _.-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LEN)
    .toUpperCase();
  return cleaned.length > 0 ? cleaned : fallback;
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  if (raw.length > 4096) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export class FightRoomDO extends DurableObject<FightRoomEnv> {
  private slots: [SlotState | null, SlotState | null] = [null, null];
  private match: MatchState | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private tickCount = 0;

  constructor(ctx: DurableObjectState, env: FightRoomEnv) {
    super(ctx, env);
    this.restoreFromHibernation();
  }

  private restoreFromHibernation(): void {
    const sockets = this.ctx.getWebSockets(PLAYER_TAG);
    for (const ws of sockets) {
      const att = ws.deserializeAttachment() as Partial<PlayerMeta> | null;
      if (!att || (att.side !== 0 && att.side !== 1)) continue;
      if (this.slots[att.side] !== null) continue;
      const meta: PlayerMeta = {
        side: att.side,
        name: sanitizeName(att.name, att.side),
        kit: isKitId(att.kit) ? att.kit : att.side === 0 ? 'crimson' : 'cobalt',
        ready: Boolean(att.ready),
        rematch: Boolean(att.rematch),
      };
      this.slots[att.side] = {
        ws,
        meta,
        moveF: 0,
        moveS: 0,
        actionQueue: [],
        mashQueue: 0,
        lastMashAt: 0,
        lastSeq: 0,
      };
    }
  }

  private reconcileSlots(): void {
    const active = new Set(this.ctx.getWebSockets(PLAYER_TAG));
    for (const side of [0, 1] as const) {
      const slot = this.slots[side];
      if (slot && !active.has(slot.ws)) {
        this.slots[side] = null;
      }
    }
    if (this.slots[0] === null || this.slots[1] === null) {
      this.restoreFromHibernation();
    }
  }

  private persistMeta(slot: SlotState): void {
    try {
      slot.ws.serializeAttachment({ ...slot.meta });
    } catch {
      // ignore if closing
    }
  }

  private findSlotBySocket(ws: WebSocket): SlotState | null {
    if (this.slots[0]?.ws === ws) return this.slots[0];
    if (this.slots[1]?.ws === ws) return this.slots[1];
    return null;
  }

  private connectedCount(): number {
    return (this.slots[0] ? 1 : 0) + (this.slots[1] ? 1 : 0);
  }

  private getPhase(): MatchPhase {
    return this.match ? this.match.phase : 'lobby';
  }

  private getPlayersMeta(): [PlayerMeta | null, PlayerMeta | null] {
    return [
      this.slots[0] ? { ...this.slots[0].meta } : null,
      this.slots[1] ? { ...this.slots[1].meta } : null,
    ];
  }

  private getSnapshot(): MatchSnapshot {
    if (this.match) return serializeMatch(this.match);
    const p0: FighterConfig = this.slots[0]
      ? { name: this.slots[0].meta.name, kit: this.slots[0].meta.kit }
      : { name: 'RED CORNER', kit: 'crimson' };
    const p1: FighterConfig = this.slots[1]
      ? { name: this.slots[1].meta.name, kit: this.slots[1].meta.kit }
      : { name: 'BLUE CORNER', kit: 'cobalt' };
    return serializeMatch(createMatch(p0, p1, { startPhase: 'lobby' }));
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // ignore closed socket
    }
  }

  private broadcast(msg: ServerMessage): void {
    const raw = JSON.stringify(msg);
    for (const side of [0, 1] as const) {
      const slot = this.slots[side];
      if (!slot) continue;
      try {
        slot.ws.send(raw);
      } catch {
        // ignore closed socket
      }
    }
  }

  private broadcastRoomState(reason?: string): void {
    const msg: ServerMessage = {
      type: 'room_state',
      phase: this.getPhase(),
      players: this.getPlayersMeta(),
    };
    if (reason) msg.reason = reason;
    this.broadcast(msg);
  }

  private startTickLoop(): void {
    if (this.tickTimer !== null) return;
    this.tickTimer = setInterval(() => {
      this.tick();
    }, TICK_MS);
  }

  private stopTickLoop(): void {
    if (this.tickTimer !== null) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  private rejectFullRoom(): Response {
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server, [REJECTED_TAG]);
    try {
      server.send(JSON.stringify({ type: 'error', code: 'ROOM_FULL', message: 'Room is full' }));
    } catch {
      // ignore
    }
    try {
      server.close(1008, 'Room is full');
    } catch {
      // ignore
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  override fetch(request: Request): Response {
    const url = new URL(request.url);
    this.reconcileSlots();

    if (url.pathname === '/status') {
      return Response.json({
        phase: this.getPhase(),
        playerCount: this.connectedCount(),
        roomFull: this.connectedCount() >= 2,
      });
    }
    if (url.pathname !== '/ws') return new Response('Not found', { status: 404 });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const role = url.searchParams.get('role');
    const preferred: Side = role === 'host' ? 0 : 1;
    const alternate: Side = otherSide(preferred);

    let assigned: Side | null = null;
    if (this.slots[preferred] === null) assigned = preferred;
    else if (this.slots[alternate] === null) assigned = alternate;

    if (assigned === null) return this.rejectFullRoom();

    if (this.match?.phase === 'finished' && this.connectedCount() === 1) {
      this.match = null;
      const existing = this.slots[otherSide(assigned)];
      if (existing) {
        existing.meta.ready = false;
        existing.meta.rematch = false;
        this.persistMeta(existing);
      }
    }

    const rawKit = url.searchParams.get('kit');
    const meta: PlayerMeta = {
      side: assigned,
      name: sanitizeName(url.searchParams.get('name'), assigned),
      kit: isKitId(rawKit) ? rawKit : assigned === 0 ? 'crimson' : 'cobalt',
      ready: false,
      rematch: false,
    };

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    this.ctx.acceptWebSocket(server, [PLAYER_TAG]);

    const slot: SlotState = {
      ws: server,
      meta,
      moveF: 0,
      moveS: 0,
      actionQueue: [],
      mashQueue: 0,
      lastMashAt: 0,
      lastSeq: 0,
    };
    this.slots[assigned] = slot;
    this.persistMeta(slot);

    this.send(server, {
      type: 'welcome',
      side: assigned,
      phase: this.getPhase(),
      players: this.getPlayersMeta(),
      snapshot: this.getSnapshot(),
    });
    this.broadcastRoomState();

    return new Response(null, { status: 101, webSocket: client });
  }

  private applyProfileUpdates(slot: SlotState, msg: Record<string, unknown>): boolean {
    let changed = false;
    if (typeof msg.name === 'string') {
      const next = sanitizeName(msg.name, slot.meta.side);
      if (next !== slot.meta.name) {
        slot.meta.name = next;
        changed = true;
      }
    }
    if (isKitId(msg.kit) && msg.kit !== slot.meta.kit) {
      slot.meta.kit = msg.kit;
      changed = true;
    }
    return changed;
  }

  private startMatch(): void {
    const s0 = this.slots[0];
    const s1 = this.slots[1];
    if (!s0 || !s1) return;

    this.stopTickLoop();
    this.tickCount = 0;

    for (const slot of [s0, s1]) {
      slot.moveF = 0;
      slot.moveS = 0;
      slot.actionQueue = [];
      slot.mashQueue = 0;
      slot.meta.ready = false;
      slot.meta.rematch = false;
      this.persistMeta(slot);
    }

    this.match = createMatch(
      { name: s0.meta.name, kit: s0.meta.kit },
      { name: s1.meta.name, kit: s1.meta.kit },
      { startPhase: 'countdown' },
    );

    const snapshot = serializeMatch(this.match);
    this.broadcast({
      type: 'match_start',
      match: snapshot,
      players: [{ ...s0.meta }, { ...s1.meta }],
    });
    this.startTickLoop();
  }

  private handleInput(slot: SlotState, msg: Record<string, unknown>): void {
    if (!this.match || !isActiveMatchPhase(this.match.phase)) return;

    if (typeof msg.seq === 'number' && Number.isInteger(msg.seq) && msg.seq >= slot.lastSeq) {
      slot.lastSeq = msg.seq;
    }
    if (typeof msg.moveF === 'number' && Number.isFinite(msg.moveF)) {
      slot.moveF = msg.moveF < -1 ? -1 : msg.moveF > 1 ? 1 : msg.moveF;
    }
    if (typeof msg.moveS === 'number' && Number.isFinite(msg.moveS)) {
      slot.moveS = msg.moveS < -1 ? -1 : msg.moveS > 1 ? 1 : msg.moveS;
    }

    if (this.match.phase === 'fighting' && isActionMove(msg.action)) {
      const slipDir: -1 | 0 | 1 | undefined =
        msg.slipDir === -1 || msg.slipDir === 0 || msg.slipDir === 1 ? msg.slipDir : undefined;
      if (slot.actionQueue.length >= MAX_ACTION_QUEUE) slot.actionQueue.shift();
      const entry: QueuedAction = { action: msg.action, ttl: ACTION_BUFFER_SUBSTEPS };
      if (slipDir !== undefined) entry.slipDir = slipDir;
      slot.actionQueue.push(entry);
    }

    if (
      msg.mash === true &&
      this.match.phase === 'knockdown' &&
      this.match.kdSide === slot.meta.side
    ) {
      const now = Date.now();
      if (now - slot.lastMashAt >= MIN_MASH_INTERVAL_MS && slot.mashQueue < MAX_MASH_QUEUE) {
        slot.mashQueue += 1;
        slot.lastMashAt = now;
      }
    }
  }

  private consumeSubstepInput(slot: SlotState | null, side: Side): FighterInput {
    if (!slot || !this.match) {
      return { moveF: 0, moveS: 0, action: null, mash: false };
    }
    const phase = this.match.phase;
    if (phase === 'countdown' || phase === 'round_break') {
      slot.actionQueue = [];
      slot.mashQueue = 0;
      return { moveF: 0, moveS: 0, action: null, mash: false };
    }
    if (phase === 'knockdown') {
      slot.actionQueue = [];
      let mash = false;
      if (this.match.kdSide === side && slot.mashQueue > 0) {
        slot.mashQueue -= 1;
        mash = true;
      } else {
        slot.mashQueue = 0;
      }
      return { moveF: 0, moveS: 0, action: null, mash };
    }

    slot.mashQueue = 0;
    const fighter = this.match.fighters[side];
    if (fighter.action === 'down') {
      slot.actionQueue = [];
      return { moveF: 0, moveS: 0, action: null, mash: false };
    }

    let action: ActionMove | null = null;
    let slipDir: -1 | 0 | 1 | undefined;

    const head = slot.actionQueue[0];
    if (head && canPerformAction(fighter, head.action)) {
      slot.actionQueue.shift();
      action = head.action;
      slipDir = head.slipDir;
    }

    if (slot.actionQueue.length > 0) {
      const retained: QueuedAction[] = [];
      for (const item of slot.actionQueue) {
        if (item.ttl - 1 > 0) retained.push({ ...item, ttl: item.ttl - 1 });
      }
      slot.actionQueue = retained;
    }

    const out: FighterInput = {
      moveF: slot.moveF,
      moveS: slot.moveS,
      action,
      mash: false,
    };
    if (slipDir !== undefined) out.slipDir = slipDir;
    return out;
  }

  private tick(): void {
    this.reconcileSlots();
    if (!this.match || !isActiveMatchPhase(this.match.phase) || this.connectedCount() < 2) {
      this.stopTickLoop();
      return;
    }

    const events: CombatEvent[] = [];
    for (let substep = 0; substep < 2; substep += 1) {
      if (!isActiveMatchPhase(this.match.phase)) break;
      const in0 = this.consumeSubstepInput(this.slots[0], 0);
      const in1 = this.consumeSubstepInput(this.slots[1], 1);
      const res = stepMatch(this.match, [in0, in1], SIM.DT);
      for (const ev of res.events) events.push(ev);
    }

    this.tickCount += 1;
    this.broadcast({
      type: 'snapshot',
      tick: this.tickCount,
      serverTime: Date.now(),
      state: serializeMatch(this.match),
      events,
      ackSeq: [this.slots[0]?.lastSeq ?? 0, this.slots[1]?.lastSeq ?? 0],
    });

    if (!isActiveMatchPhase(this.match.phase)) {
      this.stopTickLoop();
    }
  }

  private handleDisconnect(ws: WebSocket): void {
    const slot = this.findSlotBySocket(ws);
    if (!slot) return;

    const departedSide = slot.meta.side;
    this.slots[departedSide] = null;
    this.stopTickLoop();

    const remainingSide = otherSide(departedSide);
    const remaining = this.slots[remainingSide];
    if (!remaining) {
      this.match = null;
      this.tickCount = 0;
      return;
    }

    if (this.match && isActiveMatchPhase(this.match.phase)) {
      let s0 = 0;
      let s1 = 0;
      for (const r of this.match.rounds) {
        s0 += r.score[0];
        s1 += r.score[1];
      }
      const result = {
        winner: remainingSide,
        method: 'TKO' as const,
        round: this.match.round,
        timeInRound: Math.round((SIM.ROUND_DURATION - this.match.roundTime) * 100) / 100,
        scores: [s0, s1] as [number, number],
        reason: 'Opponent disconnected',
      };
      this.match.phase = 'finished';
      this.match.result = result;
      remaining.meta.ready = false;
      remaining.meta.rematch = false;
      this.persistMeta(remaining);

      this.broadcast({
        type: 'snapshot',
        tick: this.tickCount + 1,
        serverTime: Date.now(),
        state: serializeMatch(this.match),
        events: [{ type: 'match_end', result }],
        ackSeq: [this.slots[0]?.lastSeq ?? 0, this.slots[1]?.lastSeq ?? 0],
      });
      this.broadcastRoomState('Opponent disconnected');
      return;
    }

    remaining.meta.ready = false;
    remaining.meta.rematch = false;
    this.persistMeta(remaining);
    this.broadcastRoomState('Opponent left the room');
  }

  override webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): void {
    if (typeof message !== 'string') return;
    this.reconcileSlots();
    const slot = this.findSlotBySocket(ws);
    if (!slot) return;

    const msg = parseJsonObject(message);
    if (!msg || typeof msg.type !== 'string') {
      this.send(ws, { type: 'error', code: 'BAD_MESSAGE', message: 'Invalid JSON payload' });
      return;
    }

    switch (msg.type) {
      case 'join': {
        const phase = this.getPhase();
        if (phase === 'lobby' || phase === 'finished') {
          if (this.applyProfileUpdates(slot, msg)) {
            this.persistMeta(slot);
          }
        }
        this.send(ws, {
          type: 'welcome',
          side: slot.meta.side,
          phase: this.getPhase(),
          players: this.getPlayersMeta(),
          snapshot: this.getSnapshot(),
        });
        this.broadcastRoomState();
        break;
      }

      case 'ready': {
        if (this.getPhase() !== 'lobby') return;
        this.applyProfileUpdates(slot, msg);
        slot.meta.ready = typeof msg.ready === 'boolean' ? msg.ready : !slot.meta.ready;
        this.persistMeta(slot);
        this.broadcastRoomState();

        if (this.slots[0]?.meta.ready && this.slots[1]?.meta.ready) {
          this.startMatch();
        }
        break;
      }

      case 'input': {
        this.handleInput(slot, msg);
        break;
      }

      case 'rematch': {
        if (this.getPhase() !== 'finished') return;
        slot.meta.rematch = typeof msg.rematch === 'boolean' ? msg.rematch : true;
        this.persistMeta(slot);
        this.broadcastRoomState();

        if (this.slots[0]?.meta.rematch && this.slots[1]?.meta.rematch) {
          this.startMatch();
        }
        break;
      }

      case 'ping': {
        const t = typeof msg.t === 'number' && Number.isFinite(msg.t) ? msg.t : Date.now();
        this.send(ws, { type: 'pong', t, serverTime: Date.now() });
        break;
      }

      default:
        this.send(ws, { type: 'error', code: 'UNKNOWN_TYPE', message: `Unsupported message type: ${msg.type}` });
    }
  }

  override webSocketClose(ws: WebSocket, code: number, reason: string): void {
    this.handleDisconnect(ws);
    try {
      ws.close(code || 1000, reason || 'Closed');
    } catch {
      // ignore
    }
  }

  override webSocketError(ws: WebSocket): void {
    this.handleDisconnect(ws);
  }
}
