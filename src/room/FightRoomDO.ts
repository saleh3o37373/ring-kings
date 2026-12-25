import { DurableObject } from 'cloudflare:workers';
import {
  canCancelAction,
  createMatch,
  isActiveMatchPhase,
  otherSide,
  serializeMatch,
  stepMatch,
} from '../game/engine';
import {
  SIM,
  isActiveMove,
  isArchetypeId,
  isKitId,
  isSlipStyle,
  type ActiveMove,
  type CombatEvent,
  type FighterConfig,
  type FighterInput,
  type MatchPhase,
  type MatchSnapshot,
  type MatchState,
  type Side,
  type SlipStyle,
} from '../game/types';

const TICK_MS = 33; // ~30Hz server broadcast (2 × 1/60s substeps per tick)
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
  archetype: FighterConfig['archetype'];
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
  action: ActiveMove;
  dashDir?: -1 | 1;
  slipStyle?: SlipStyle;
  ttl: number;
}

interface SlotState {
  ws: WebSocket;
  meta: PlayerMeta;
  moveX: number;
  block: boolean;
  actionQueue: QueuedAction[];
  mashQueue: number;
  lastMashAt: number;
  lastSeq: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeName(raw: unknown, side: Side): string {
  const fallback = side === 0 ? 'RED CORNER' : 'BLUE CORNER';
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LEN);
  return cleaned.length > 0 ? cleaned : fallback;
}

function parseMetaAttachment(raw: unknown): PlayerMeta | null {
  if (!isRecord(raw)) return null;
  if (raw.side !== 0 && raw.side !== 1) return null;
  const side: Side = raw.side;
  return {
    side,
    name: sanitizeName(raw.name, side),
    archetype: isArchetypeId(raw.archetype) ? raw.archetype : 'technician',
    kit: isKitId(raw.kit) ? raw.kit : side === 0 ? 'crimson' : 'cobalt',
    ready: raw.ready === true,
    rematch: raw.rematch === true,
  };
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return isRecord(parsed) ? parsed : null;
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
    this.restoreSlots();
  }

  private restoreSlots(): void {
    const sockets = this.ctx.getWebSockets(PLAYER_TAG);
    for (const ws of sockets) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      const meta = parseMetaAttachment(ws.deserializeAttachment());
      if (!meta) continue;
      if (this.slots[meta.side] !== null) continue;
      this.slots[meta.side] = {
        ws,
        meta,
        moveX: 0,
        block: false,
        actionQueue: [],
        mashQueue: 0,
        lastMashAt: 0,
        lastSeq: 0,
      };
    }
  }

  private reconcileSlots(): void {
    for (const side of [0, 1] as const) {
      const slot = this.slots[side];
      if (slot && slot.ws.readyState !== WebSocket.OPEN) {
        this.slots[side] = null;
      }
    }
    if (this.slots[0] === null || this.slots[1] === null) {
      this.restoreSlots();
    }
  }

  private getPhase(): MatchPhase {
    return this.match?.phase ?? 'lobby';
  }

  private getPlayersMeta(): [PlayerMeta | null, PlayerMeta | null] {
    return [
      this.slots[0] ? { ...this.slots[0].meta } : null,
      this.slots[1] ? { ...this.slots[1].meta } : null,
    ];
  }

  private getConfig(side: Side): FighterConfig {
    const slot = this.slots[side];
    if (slot) {
      return {
        name: slot.meta.name,
        archetype: slot.meta.archetype,
        kit: slot.meta.kit,
      };
    }
    return {
      name: side === 0 ? 'RED CORNER' : 'BLUE CORNER',
      archetype: 'technician',
      kit: side === 0 ? 'crimson' : 'cobalt',
    };
  }

  private getSnapshot(): MatchSnapshot {
    if (this.match) return serializeMatch(this.match);
    return serializeMatch(
      createMatch(this.getConfig(0), this.getConfig(1), { startPhase: 'lobby' }),
    );
  }

  private findSlotBySocket(ws: WebSocket): SlotState | null {
    if (this.slots[0]?.ws === ws) return this.slots[0];
    if (this.slots[1]?.ws === ws) return this.slots[1];
    return null;
  }

  private persistMeta(slot: SlotState): void {
    try {
      slot.ws.serializeAttachment(slot.meta);
    } catch {
      // ignore if socket closed concurrently
    }
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      this.handleDisconnect(ws);
    }
  }

  private broadcast(msg: ServerMessage): void {
    const payload = JSON.stringify(msg);
    for (const side of [0, 1] as const) {
      const slot = this.slots[side];
      if (!slot || slot.ws.readyState !== WebSocket.OPEN) continue;
      try {
        slot.ws.send(payload);
      } catch {
        this.handleDisconnect(slot.ws);
      }
    }
  }

  private broadcastRoomState(reason?: string): void {
    const msg: ServerMessage = reason
      ? {
          type: 'room_state',
          phase: this.getPhase(),
          players: this.getPlayersMeta(),
          reason,
        }
      : {
          type: 'room_state',
          phase: this.getPhase(),
          players: this.getPlayersMeta(),
        };
    this.broadcast(msg);
  }

  private connectedCount(): number {
    return (this.slots[0] ? 1 : 0) + (this.slots[1] ? 1 : 0);
  }

  private startTickLoop(): void {
    if (this.tickTimer !== null) return;
    this.tickTimer = setInterval(() => this.tick(), TICK_MS);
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
    const err: ServerMessage = {
      type: 'error',
      code: 'ROOM_FULL',
      message: 'Room is full',
    };
    try {
      server.send(JSON.stringify(err));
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

    if (url.pathname !== '/ws') {
      return new Response('Not found', { status: 404 });
    }

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const role = url.searchParams.get('role');
    const preferred: Side = role === 'host' ? 0 : 1;
    const alternate: Side = otherSide(preferred);

    let assigned: Side | null = null;
    if (this.slots[preferred] === null) assigned = preferred;
    else if (this.slots[alternate] === null) assigned = alternate;

    if (assigned === null) {
      return this.rejectFullRoom();
    }

    // If a new opponent arrives after a finished match left 1 player waiting, reset to lobby
    if (this.match?.phase === 'finished' && this.connectedCount() === 1) {
      this.match = null;
      const existing = this.slots[otherSide(assigned)];
      if (existing) {
        existing.meta.ready = false;
        existing.meta.rematch = false;
        this.persistMeta(existing);
      }
    }

    const rawArch = url.searchParams.get('archetype');
    const rawKit = url.searchParams.get('kit');
    const meta: PlayerMeta = {
      side: assigned,
      name: sanitizeName(url.searchParams.get('name'), assigned),
      archetype: isArchetypeId(rawArch) ? rawArch : 'technician',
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
      moveX: 0,
      block: false,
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

  private applyProfileUpdates(
    slot: SlotState,
    msg: Record<string, unknown>,
  ): boolean {
    let changed = false;
    if (typeof msg.name === 'string') {
      const next = sanitizeName(msg.name, slot.meta.side);
      if (next !== slot.meta.name) {
        slot.meta.name = next;
        changed = true;
      }
    }
    if (isArchetypeId(msg.archetype) && msg.archetype !== slot.meta.archetype) {
      slot.meta.archetype = msg.archetype;
      changed = true;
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
    for (const s of [s0, s1]) {
      s.meta.ready = false;
      s.meta.rematch = false;
      s.moveX = 0;
      s.block = false;
      s.actionQueue = [];
      s.mashQueue = 0;
      s.lastMashAt = 0;
      s.lastSeq = 0;
      this.persistMeta(s);
    }

    this.tickCount = 0;
    this.match = createMatch(this.getConfig(0), this.getConfig(1), {
      startPhase: 'countdown',
    });

    this.broadcast({
      type: 'match_start',
      match: serializeMatch(this.match),
      players: [{ ...s0.meta }, { ...s1.meta }],
    });
    this.startTickLoop();
  }

  private handleInput(slot: SlotState, msg: Record<string, unknown>): void {
    if (!this.match || !isActiveMatchPhase(this.match.phase)) return;

    if (
      typeof msg.seq === 'number' &&
      Number.isInteger(msg.seq) &&
      msg.seq >= slot.lastSeq
    ) {
      slot.lastSeq = msg.seq;
    }

    if (typeof msg.moveX === 'number' && Number.isFinite(msg.moveX)) {
      slot.moveX = msg.moveX < -1 ? -1 : msg.moveX > 1 ? 1 : msg.moveX;
    }

    if (typeof msg.block === 'boolean') {
      slot.block = msg.block;
    }

    if (this.match.phase === 'fighting' && isActiveMove(msg.action)) {
      const dashDir: -1 | 1 | undefined =
        msg.dashDir === 1 || msg.dashDir === -1 ? msg.dashDir : undefined;
      const slipStyle: SlipStyle | undefined = isSlipStyle(msg.slipStyle)
        ? msg.slipStyle
        : undefined;
      if (slot.actionQueue.length >= MAX_ACTION_QUEUE) {
        slot.actionQueue.shift();
      }
      const entry: QueuedAction = { action: msg.action, ttl: ACTION_BUFFER_SUBSTEPS };
      if (dashDir !== undefined) entry.dashDir = dashDir;
      if (slipStyle !== undefined) entry.slipStyle = slipStyle;
      slot.actionQueue.push(entry);
    }

    if (
      msg.mash === true &&
      this.match.phase === 'knockdown' &&
      this.match.kdSide === slot.meta.side
    ) {
      const now = Date.now();
      if (
        now - slot.lastMashAt >= MIN_MASH_INTERVAL_MS &&
        slot.mashQueue < MAX_MASH_QUEUE
      ) {
        slot.mashQueue += 1;
        slot.lastMashAt = now;
      }
    }
  }

  private consumeSubstepInput(slot: SlotState | null, side: Side): FighterInput {
    if (!slot || !this.match) {
      return { moveX: 0, block: false, action: null, mash: false };
    }

    const phase = this.match.phase;
    if (phase === 'countdown' || phase === 'round_break') {
      slot.actionQueue = [];
      slot.mashQueue = 0;
      return { moveX: 0, block: false, action: null, mash: false };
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
      return { moveX: 0, block: false, action: null, mash };
    }

    slot.mashQueue = 0;
    const fighter = this.match.fighters[side];
    if (fighter.action === 'down') {
      slot.actionQueue = [];
      return { moveX: 0, block: false, action: null, mash: false };
    }

    let action: ActiveMove | null = null;
    let dashDir: -1 | 1 | undefined;
    let slipStyle: SlipStyle | undefined;

    const head = slot.actionQueue[0];
    if (head && canCancelAction(fighter, head.action)) {
      slot.actionQueue.shift();
      action = head.action;
      dashDir = head.dashDir;
      slipStyle = head.slipStyle;
    }

    if (slot.actionQueue.length > 0) {
      const retained: QueuedAction[] = [];
      for (const item of slot.actionQueue) {
        const nextTtl = item.ttl - 1;
        if (nextTtl > 0) retained.push({ ...item, ttl: nextTtl });
      }
      slot.actionQueue = retained;
    }

    const out: FighterInput = {
      moveX: slot.moveX,
      block: slot.block,
      action,
      mash: false,
    };
    if (dashDir !== undefined) out.dashDir = dashDir;
    if (slipStyle !== undefined) out.slipStyle = slipStyle;
    return out;
  }

  private tick(): void {
    this.reconcileSlots();
    if (
      !this.match ||
      !isActiveMatchPhase(this.match.phase) ||
      this.connectedCount() < 2
    ) {
      this.stopTickLoop();
      return;
    }

    const events: CombatEvent[] = [];

    // Step 1/60s twice per 33ms tick
    for (let substep = 0; substep < 2; substep += 1) {
      if (!isActiveMatchPhase(this.match.phase)) break;
      const in0 = this.consumeSubstepInput(this.slots[0], 0);
      const in1 = this.consumeSubstepInput(this.slots[1], 1);
      const res = stepMatch(this.match, [in0, in1], SIM.DT);
      for (const ev of res.events) events.push(ev);
    }

    this.tickCount += 1;
    const ackSeq: [number, number] = [
      this.slots[0]?.lastSeq ?? 0,
      this.slots[1]?.lastSeq ?? 0,
    ];

    this.broadcast({
      type: 'snapshot',
      tick: this.tickCount,
      serverTime: Date.now(),
      state: serializeMatch(this.match),
      events,
      ackSeq,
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
      const round = this.match.round;
      let s0 = 0;
      let s1 = 0;
      for (const r of this.match.rounds) {
        s0 += r.score[0];
        s1 += r.score[1];
      }
      const result = {
        winner: remainingSide,
        method: 'TKO' as const,
        round,
        timeInRound: Math.round((SIM.ROUND_DURATION - this.match.roundTime) * 100) / 100,
        scores: [s0, s1] as [number, number],
        reason: 'Opponent disconnected',
      };
      this.match.phase = 'finished';
      this.match.phaseTimer = 0;
      this.match.hitstopTimer = 0;
      this.match.kdSide = null;
      this.match.kdAttacker = null;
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
      this.send(ws, {
        type: 'error',
        code: 'BAD_MESSAGE',
        message: 'Invalid JSON payload',
      });
      return;
    }

    switch (msg.type) {
      case 'ping': {
        const t =
          typeof msg.t === 'number' && Number.isFinite(msg.t) ? msg.t : 0;
        this.send(ws, { type: 'pong', t, serverTime: Date.now() });
        return;
      }

      case 'join': {
        const changed =
          this.getPhase() === 'lobby' && this.applyProfileUpdates(slot, msg);
        if (changed) {
          slot.meta.ready = false;
          this.persistMeta(slot);
        }
        this.send(ws, {
          type: 'welcome',
          side: slot.meta.side,
          phase: this.getPhase(),
          players: this.getPlayersMeta(),
          snapshot: this.getSnapshot(),
        });
        if (changed) this.broadcastRoomState();
        return;
      }

      case 'config': {
        if (this.getPhase() !== 'lobby') {
          this.send(ws, {
            type: 'error',
            code: 'LOCKED',
            message: 'Cannot change fighter during a match',
          });
          return;
        }
        if (this.applyProfileUpdates(slot, msg)) {
          slot.meta.ready = false;
          this.persistMeta(slot);
          this.broadcastRoomState();
        }
        return;
      }

      case 'ready': {
        if (this.getPhase() !== 'lobby') return;
        slot.meta.ready =
          typeof msg.ready === 'boolean' ? msg.ready : !slot.meta.ready;
        this.persistMeta(slot);
        if (this.slots[0]?.meta.ready && this.slots[1]?.meta.ready) {
          this.startMatch();
        } else {
          this.broadcastRoomState();
        }
        return;
      }

      case 'input': {
        this.handleInput(slot, msg);
        return;
      }

      case 'rematch': {
        if (this.getPhase() !== 'finished') return;
        slot.meta.rematch = true;
        this.persistMeta(slot);
        if (this.slots[0]?.meta.rematch && this.slots[1]?.meta.rematch) {
          this.startMatch();
        } else {
          this.broadcastRoomState();
        }
        return;
      }

      default: {
        this.send(ws, {
          type: 'error',
          code: 'UNKNOWN_TYPE',
          message: `Unknown message type: ${msg.type}`,
        });
      }
    }
  }

  override webSocketClose(
    ws: WebSocket,
    code: number,
    reason: string,
    _wasClean: boolean,
  ): void {
    this.handleDisconnect(ws);
    try {
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CLOSING) {
        ws.close(code, reason || 'Closed');
      }
    } catch {
      // already closed
    }
  }

  override webSocketError(ws: WebSocket, _error: unknown): void {
    this.handleDisconnect(ws);
  }
}
