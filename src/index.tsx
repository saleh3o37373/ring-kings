import { Hono } from 'hono';
import { raw } from 'hono/html';
import { FightRoomDO, type FightRoomEnv } from './room/FightRoomDO';

export { FightRoomDO };

const ROOM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const ROOM_CODE_RE = /^[A-Z0-9]{4}$/;

const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' ws: wss:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ');

function generateRoomCode(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < 4; i += 1) {
    code += ROOM_ALPHABET[(bytes[i] ?? 0) % ROOM_ALPHABET.length] ?? 'A';
  }
  return code;
}

const app = new Hono<{ Bindings: FightRoomEnv }>();

app.use('*', async (c, next) => {
  await next();
  if (c.req.header('Upgrade')?.toLowerCase() === 'websocket') return;
  c.header('Content-Security-Policy', CSP_HEADER);
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('X-Robots-Tag', 'noindex, nofollow');
});

app.get('/health', (c) => c.json({ ok: true, service: 'ring-kings' }));

app.post('/api/rooms', (c) => {
  c.header('Cache-Control', 'no-store');
  return c.json({ code: generateRoomCode() }, 201);
});

app.get('/api/rooms/:code/ws', async (c) => {
  const code = String(c.req.param('code') ?? '').trim().toUpperCase();
  if (!ROOM_CODE_RE.test(code)) {
    return c.json({ error: 'Invalid 4-character ring code.' }, 400);
  }
  if (!c.env.FIGHT_ROOMS) {
    return c.json({ error: 'Multiplayer ring service unavailable.' }, 503);
  }
  const stub = c.env.FIGHT_ROOMS.get(c.env.FIGHT_ROOMS.idFromName(code));
  const url = new URL(c.req.url);
  url.pathname = '/ws';
  return stub.fetch(new Request(url.toString(), c.req.raw));
});

app.get('/', (c) => {
  c.header('Content-Security-Policy', CSP_HEADER);
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');

  return c.html(
    <>
      {raw('<!DOCTYPE html>')}
      <html lang="en">
        <head>
          <meta charset="utf-8" />
          <meta
            name="viewport"
            content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover, user-scalable=no"
          />
          <meta name="theme-color" content="#08090e" />
          <meta
            name="description"
            content="RING KINGS — Championship 3D boxing. Online 1v1 private rings, AI contenders, and local 2-player bouts."
          />
          <title>RING KINGS — Championship Boxing</title>
          <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
          <link rel="stylesheet" href="/styles.css?v=5" />
        </head>

        <body data-mode="boot">
          {/* 3D WebGL Arena Mount + Full-Frame Broadcast FX */}
          <div id="stage-mount" aria-hidden="true" />
          <div id="impact-vignette" aria-hidden="true" />
          <div id="ko-flash" aria-hidden="true" />

          {/* ── BOOT: Championship Fight-Night Ignition Splash ─────────────── */}
          <section
            id="boot-screen"
            class="boot-screen"
            aria-label="Loading Ring Kings"
          >
            <div class="boot-shutter boot-shutter--top" aria-hidden="true" />
            <div class="boot-shutter boot-shutter--bottom" aria-hidden="true" />

            <div class="boot-content">
              <div class="boot-eyebrow">
                <span class="live-dot" aria-hidden="true" />
                <span>SANCTIONED CHAMPIONSHIP BROADCAST · LAS VEGAS</span>
              </div>

              <svg
                class="boot-emblem"
                viewBox="0 0 88 56"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M10 42L18 16L34 29L44 10L54 29L70 16L78 42H10Z"
                  stroke="#f5b82e"
                  stroke-width="3"
                  stroke-linejoin="round"
                />
                <path d="M12 48H76" stroke="#e11d48" stroke-width="3" stroke-linecap="square" />
                <path
                  d="M44 23L49 30L44 37L39 30L44 23Z"
                  fill="#e11d48"
                />
              </svg>

              <h1 class="boot-title">RING KINGS</h1>
              <p class="boot-sub">WORLD CHAMPIONSHIP BOXING</p>

              <div class="boot-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100}>
                <div id="boot-progress-fill" class="boot-progress-fill" />
              </div>
              <div id="boot-status" class="boot-status">IGNITING ARENA LIGHTS…</div>
            </div>
          </section>

          {/* ── MENU: EA Fight Night / DAZN Main Event Dual-Rail Layout ────── */}
          <main id="menu-panel" class="menu-panel" aria-label="Main Menu">
            <header class="menu-topbar">
              <div class="menu-live-tag">
                <span class="live-dot" aria-hidden="true" />
                <span>LIVE ARENA · 3 ROUNDS · 1:30 · 10-PT MUST</span>
              </div>

              <button
                id="btn-sfx-menu"
                class="sfx-toggle js-sfx-toggle"
                type="button"
                data-sfx="on"
                aria-pressed="true"
                aria-label="Toggle sound effects"
              >
                <svg class="sfx-icon sfx-icon--on" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M11 5L6 9H3V15H6L11 19V5Z"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M15.5 8.5C16.8 9.8 16.8 14.2 15.5 15.5M18.5 5.5C21.6 8.6 21.6 15.4 18.5 18.5"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                </svg>
                <svg class="sfx-icon sfx-icon--off" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M11 5L6 9H3V15H6L11 19V5Z"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linejoin="round"
                  />
                  <path
                    d="M16 9L21 15M21 9L16 15"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                  />
                </svg>
                <span class="sfx-label">SFX ON</span>
              </button>
            </header>

            {/* LEFT FLOATING CHAMPIONSHIP PANEL */}
            <aside
              id="fighter-card"
              class="rail-panel rail-panel--left corner-card"
              data-archetype="technician"
              data-kit="crimson"
              aria-label="Fighter Profile and Customization"
            >
              <div class="crest-header">
                <svg class="crest-emblem" viewBox="0 0 88 56" fill="none" aria-hidden="true">
                  <path
                    d="M10 42L18 16L34 29L44 10L54 29L70 16L78 42H10Z"
                    stroke="#f5b82e"
                    stroke-width="3.2"
                    stroke-linejoin="round"
                  />
                  <path d="M12 48H76" stroke="#e11d48" stroke-width="3.2" stroke-linecap="square" />
                  <path d="M44 23L49 30L44 37L39 30L44 23Z" fill="#e11d48" />
                </svg>
                <div class="crest-copy">
                  <h1 class="crest-title">RING KINGS</h1>
                  <span class="crest-badge">FIGHT NIGHT LAS VEGAS</span>
                </div>
              </div>

              <div class="field-block">
                <label class="rail-label" for="fighter-name">YOUR RING NAME</label>
                <input
                  id="fighter-name"
                  class="ring-name-input"
                  type="text"
                  name="fighterName"
                  minlength={2}
                  maxlength={18}
                  required
                  autocomplete="off"
                  autocapitalize="characters"
                  spellcheck={false}
                  placeholder="ENTER FIGHTER NAME"
                />
              </div>

              <div class="field-block">
                <div class="rail-label-row">
                  <span class="rail-label">FIGHTING STYLE</span>
                  <span id="arch-trait" class="perk-badge">SLIP + COUNTER</span>
                </div>

                <div class="arch-grid" role="tablist" aria-label="Fighting Archetype">
                  <button
                    class="arch-tab is-active"
                    type="button"
                    role="tab"
                    aria-selected="true"
                    data-archetype="technician"
                  >
                    <span class="arch-tab-name">TECHNICIAN</span>
                    <span class="arch-tab-role">ALL-AROUND</span>
                  </button>
                  <button
                    class="arch-tab"
                    type="button"
                    role="tab"
                    aria-selected="false"
                    data-archetype="slugger"
                  >
                    <span class="arch-tab-name">SLUGGER</span>
                    <span class="arch-tab-role">KO POWER</span>
                  </button>
                  <button
                    class="arch-tab"
                    type="button"
                    role="tab"
                    aria-selected="false"
                    data-archetype="phantom"
                  >
                    <span class="arch-tab-name">PHANTOM</span>
                    <span class="arch-tab-role">EVASION</span>
                  </button>
                  <button
                    class="arch-tab"
                    type="button"
                    role="tab"
                    aria-selected="false"
                    data-archetype="ironchin"
                  >
                    <span class="arch-tab-name">IRON CHIN</span>
                    <span class="arch-tab-role">TANK GUARD</span>
                  </button>
                </div>

                <div class="arch-meta">
                  <div id="arch-name" class="arch-name">THE TECHNICIAN</div>
                  <p id="arch-desc" class="arch-desc">
                    Balanced precision and crisp combinations.
                  </p>
                </div>

                <div class="arch-stats">
                  <div class="stat-row">
                    <span class="stat-label">PWR</span>
                    <div class="stat-track">
                      <div id="stat-power" class="stat-fill stat-fill--power" />
                    </div>
                    <span id="stat-power-val" class="stat-num">86</span>
                  </div>
                  <div class="stat-row">
                    <span class="stat-label">SPD</span>
                    <div class="stat-track">
                      <div id="stat-speed" class="stat-fill stat-fill--speed" />
                    </div>
                    <span id="stat-speed-val" class="stat-num">92</span>
                  </div>
                  <div class="stat-row">
                    <span class="stat-label">CHN</span>
                    <div class="stat-track">
                      <div id="stat-chin" class="stat-fill stat-fill--chin" />
                    </div>
                    <span id="stat-chin-val" class="stat-num">88</span>
                  </div>
                </div>
              </div>

              <div class="kit-section">
                <div class="rail-label-row">
                  <span class="rail-label">GLOVE &amp; TRUNK KIT</span>
                  <span id="kit-name" class="kit-active-name">CRIMSON</span>
                </div>
                <div class="kit-orbs" role="group" aria-label="Fighter kit color">
                  <button class="kit-orb kit-orb--crimson is-active" type="button" data-kit="crimson" aria-pressed="true" aria-label="Crimson kit" />
                  <button class="kit-orb kit-orb--cobalt" type="button" data-kit="cobalt" aria-pressed="false" aria-label="Cobalt kit" />
                  <button class="kit-orb kit-orb--gold" type="button" data-kit="gold" aria-pressed="false" aria-label="Gold kit" />
                  <button class="kit-orb kit-orb--emerald" type="button" data-kit="emerald" aria-pressed="false" aria-label="Emerald kit" />
                  <button class="kit-orb kit-orb--obsidian" type="button" data-kit="obsidian" aria-pressed="false" aria-label="Obsidian kit" />
                  <button class="kit-orb kit-orb--frost" type="button" data-kit="frost" aria-pressed="false" aria-label="Frost kit" />
                </div>
              </div>
            </aside>

            {/* RIGHT FLOATING FIGHT CARD / MODE LAUNCHER */}
            <section id="fight-card" class="rail-panel rail-panel--right" aria-label="Fight Modes">
              <div id="menu-error" class="menu-error" role="alert" aria-live="polite" />

              <article id="online-hero-card" class="mode-card mode-card--hero">
                <div class="mode-card-head">
                  <span class="mode-kicker">
                    <span class="live-dot" aria-hidden="true" />
                    ONLINE 1V1
                  </span>
                  <span class="mode-chip">MAIN EVENT</span>
                </div>
                <h2 class="mode-title">FIGHT A FRIEND</h2>
                <p id="invite-banner" class="invite-banner" hidden>
                  INVITE DETECTED — PRESS JOIN TO ENTER RING
                </p>
                <button id="btn-create-ring" class="btn btn-gold btn-block btn-hero" type="button">
                  CREATE PRIVATE RING
                </button>
                <div class="join-divider"><span>OR ENTER RING CODE</span></div>
                <div class="join-inline">
                  <input
                    id="join-code"
                    class="ring-code-input"
                    type="text"
                    name="joinCode"
                    minlength={4}
                    maxlength={4}
                    inputmode="text"
                    autocomplete="off"
                    autocapitalize="characters"
                    spellcheck={false}
                    placeholder="K7X2"
                    aria-label="4-character ring code"
                  />
                  <button id="btn-join-ring" class="btn btn-outline btn-join" type="button">
                    JOIN
                  </button>
                </div>
              </article>

              <article class="mode-card mode-card--ai">
                <div class="mode-card-head">
                  <span class="mode-kicker mode-kicker--red">SOLO BOUT</span>
                  <span class="mode-sub">3 ROUNDS</span>
                </div>
                <h2 class="mode-title mode-title--sm">VS AI CONTENDER</h2>
                <div id="ai-diff-group" class="diff-group" role="group" aria-label="AI Difficulty">
                  <button class="diff-pill" type="button" data-difficulty="rookie" aria-pressed="false">ROOKIE</button>
                  <button class="diff-pill is-active" type="button" data-difficulty="contender" aria-pressed="true">CONTENDER</button>
                  <button class="diff-pill" type="button" data-difficulty="champion" aria-pressed="false">CHAMPION</button>
                </div>
                <button id="btn-fight-ai" class="btn btn-crimson btn-block btn-cta" type="button">
                  STEP IN THE RING
                </button>
              </article>

              <div class="mode-utility-row">
                <button id="btn-local-2p" class="btn btn-cobalt btn-util" type="button">
                  LOCAL 2P
                </button>
                <button
                  id="btn-controls-menu"
                  class="btn btn-outline btn-util"
                  type="button"
                  aria-haspopup="dialog"
                  aria-controls="controls-modal"
                >
                  CONTROLS &amp; COMBOS
                </button>
              </div>
            </section>
          </main>

          {/* ── LOBBY: Online 1v1 Invite Waiting Room ──────────────────────── */}
          <section
            id="lobby-overlay"
            class="overlay-screen lobby-overlay"
            aria-label="Online Ring Lobby"
          >
            <div class="lobby-card">
              <div class="lobby-head">
                <div class="lobby-kicker">
                  <span class="live-dot" aria-hidden="true" />
                  <span>ONLINE 1V1 · PRIVATE RING</span>
                </div>
                <h2 id="lobby-status" class="lobby-title">WAITING FOR CHALLENGER</h2>
              </div>

              <div class="lobby-code-plate">
                <div class="lobby-code-label">RING CODE</div>
                <div id="lobby-code" class="lobby-code" aria-live="polite">----</div>
                <button id="btn-copy-link" class="btn btn-gold" type="button">
                  COPY INVITE LINK
                </button>
                <p class="lobby-code-hint">
                  Send this code or invite link to bring your opponent ringside
                </p>
              </div>

              <div class="lobby-versus">
                <div id="lobby-p1-card" class="tape-card tape-card--red">
                  <div class="tape-corner">RED CORNER · P1</div>
                  <div id="lobby-p1-name" class="tape-name">WAITING…</div>
                  <div id="lobby-p1-meta" class="tape-meta">TECHNICIAN</div>
                  <div id="lobby-p1-ready" class="tape-ready" data-ready="false">
                    NOT READY
                  </div>
                </div>

                <div class="lobby-vs" aria-hidden="true">VS</div>

                <div id="lobby-p2-card" class="tape-card tape-card--blue">
                  <div class="tape-corner">BLUE CORNER · P2</div>
                  <div id="lobby-p2-name" class="tape-name">OPEN SLOT</div>
                  <div id="lobby-p2-meta" class="tape-meta">WAITING FOR OPPONENT</div>
                  <div id="lobby-p2-ready" class="tape-ready" data-ready="false">
                    WAITING
                  </div>
                </div>
              </div>

              <div id="lobby-error" class="lobby-error" role="alert" aria-live="polite" />

              <div class="lobby-actions">
                <button id="btn-lobby-ready" class="btn btn-crimson btn-lg" type="button">
                  READY TO FIGHT
                </button>
                <button id="btn-lobby-leave" class="btn btn-outline btn-lg" type="button">
                  LEAVE RING
                </button>
              </div>
            </div>
          </section>

          {/* ── FIGHT HUD: In-Fight Broadcast Tale-of-the-Tape ─────────────── */}
          <section
            id="fight-hud"
            class="fight-hud"
            data-fight-mode="ai"
            aria-label="Fight Broadcast HUD"
          >
            <header class="hud-topbar">
              {/* P1 Red Corner */}
              <div class="hud-fighter hud-fighter--p1">
                <div class="hud-identity">
                  <div class="hud-name-wrap">
                    <span id="p1-name" class="hud-name">RED CORNER</span>
                    <span id="p1-arch" class="hud-arch">TECHNICIAN</span>
                  </div>
                  <div class="hud-flags">
                    <span id="p1-status" class="hud-status-pill" data-state="" aria-live="polite" />
                    <div id="p1-kds" class="hud-kds" aria-label="P1 knockdowns">
                      <span class="kd-pip" />
                      <span class="kd-pip" />
                      <span class="kd-pip" />
                    </div>
                  </div>
                </div>

                <div class="meter-hp meter-hp--p1">
                  <div id="p1-hp-trail" class="meter-hp-trail" />
                  <div id="p1-hp-fill" class="meter-hp-fill meter-hp-fill--p1" />
                </div>

                <div class="hud-submeters">
                  <div class="submeter">
                    <span class="submeter-lbl">STM</span>
                    <div class="meter-sub meter-sub--p1">
                      <div id="p1-stam-fill" class="meter-stam-fill" />
                    </div>
                  </div>
                  <div class="submeter">
                    <span class="submeter-lbl">GRD</span>
                    <div class="meter-sub meter-sub--p1">
                      <div id="p1-guard-fill" class="meter-guard-fill" />
                    </div>
                  </div>
                </div>
                <div id="p1-combo" class="hud-combo hud-combo--p1" aria-live="polite" hidden>
                  <span class="combo-lbl">COMBO</span>
                  <span id="p1-combo-num" class="combo-num">×2</span>
                </div>
              </div>

              {/* Center Broadcast Clock Plate */}
              <div class="hud-center">
                <div id="hud-round" class="hud-round">ROUND 1 / 3</div>
                <div id="hud-clock" class="hud-clock">1:30</div>
                <div class="hud-center-meta">
                  <span id="hud-ping" class="hud-ping" hidden>-- ms</span>
                  <button
                    id="btn-sfx-hud"
                    class="hud-icon-btn js-sfx-toggle"
                    type="button"
                    data-sfx="on"
                    aria-pressed="true"
                    aria-label="Toggle sound effects"
                    title="Toggle SFX"
                  >
                    <svg class="sfx-icon sfx-icon--on" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M11 5L6 9H3V15H6L11 19V5Z"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linejoin="round"
                      />
                      <path
                        d="M15.5 8.5C16.8 9.8 16.8 14.2 15.5 15.5"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                      />
                    </svg>
                    <svg class="sfx-icon sfx-icon--off" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path
                        d="M11 5L6 9H3V15H6L11 19V5Z"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linejoin="round"
                      />
                      <path
                        d="M16 9L21 15M21 9L16 15"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                      />
                    </svg>
                  </button>
                  <button
                    id="btn-controls-hud"
                    class="hud-icon-btn"
                    type="button"
                    aria-label="Controls and combos"
                    title="Controls & Combos"
                  >
                    ?
                  </button>
                  <button
                    id="btn-hud-exit"
                    class="hud-icon-btn hud-icon-btn--exit"
                    type="button"
                    aria-label="Exit bout"
                  >
                    EXIT
                  </button>
                </div>
              </div>

              {/* P2 Blue Corner (Mirrored) */}
              <div class="hud-fighter hud-fighter--p2">
                <div class="hud-identity">
                  <div class="hud-name-wrap">
                    <span id="p2-name" class="hud-name">BLUE CORNER</span>
                    <span id="p2-arch" class="hud-arch">CONTENDER</span>
                  </div>
                  <div class="hud-flags">
                    <span id="p2-status" class="hud-status-pill" data-state="" aria-live="polite" />
                    <div id="p2-kds" class="hud-kds" aria-label="P2 knockdowns">
                      <span class="kd-pip" />
                      <span class="kd-pip" />
                      <span class="kd-pip" />
                    </div>
                  </div>
                </div>

                <div class="meter-hp meter-hp--p2">
                  <div id="p2-hp-trail" class="meter-hp-trail" />
                  <div id="p2-hp-fill" class="meter-hp-fill meter-hp-fill--p2" />
                </div>

                <div class="hud-submeters">
                  <div class="submeter">
                    <span class="submeter-lbl">STM</span>
                    <div class="meter-sub meter-sub--p2">
                      <div id="p2-stam-fill" class="meter-stam-fill" />
                    </div>
                  </div>
                  <div class="submeter">
                    <span class="submeter-lbl">GRD</span>
                    <div class="meter-sub meter-sub--p2">
                      <div id="p2-guard-fill" class="meter-guard-fill" />
                    </div>
                  </div>
                </div>
                <div id="p2-combo" class="hud-combo hud-combo--p2" aria-live="polite" hidden>
                  <span class="combo-lbl">COMBO</span>
                  <span id="p2-combo-num" class="combo-num">×2</span>
                </div>
              </div>
            </header>

            {/* Center Dramatic Callout Slash */}
            <div id="hud-callout" class="hud-callout" aria-live="assertive" />

            {/* 10-Count Knockdown Overlay */}
            <div id="kd-overlay" class="kd-overlay" role="dialog" aria-label="Knockdown Count" hidden>
              <div class="kd-inner">
                <div id="kd-label" class="kd-label">KNOCKDOWN</div>
                <div id="kd-number" class="kd-number">1</div>
                <div class="kd-bar">
                  <div id="kd-bar-fill" class="kd-bar-fill" />
                </div>
                <div id="kd-prompt" class="kd-prompt">MASH SPACE / TAP TO GET UP!</div>
              </div>
            </div>

            {/* Bottom Compact Controls Strip (Desktop, live active key highlight!) */}
            <footer class="hud-controls-desktop" aria-hidden="true">
              <div id="controls-p1" class="controls-strip">
                <span class="ctrl-item" data-key="left"><kbd>A</kbd> LEFT</span>
                <span class="ctrl-item" data-key="right"><kbd>D</kbd> RIGHT</span>
                <span class="ctrl-item" data-key="dash"><kbd>2×</kbd>/<kbd>⇧</kbd> DASH</span>
                <span class="ctrl-item" data-key="block"><kbd>W</kbd>/<kbd>F</kbd> GUARD</span>
                <span class="ctrl-item" data-key="slip"><kbd>S</kbd>/<kbd>␣</kbd>/<kbd>Q</kbd><kbd>E</kbd> SLIP</span>
                <span class="ctrl-sep" />
                <span class="ctrl-item" data-key="jab"><kbd>J</kbd>/<kbd>LMB</kbd> JAB</span>
                <span class="ctrl-item" data-key="cross"><kbd>K</kbd>/<kbd>2×LMB</kbd> CROSS</span>
                <span class="ctrl-item" data-key="hook"><kbd>L</kbd>/<kbd>RMB</kbd> HOOK</span>
                <span class="ctrl-item" data-key="uppercut"><kbd>U</kbd>/<kbd>⇧+CLK</kbd> UPPER</span>
              </div>
              <div id="controls-p2" class="controls-strip controls-strip--p2" hidden>
                <span class="ctrl-badge">P2</span>
                <span class="ctrl-item" data-p2-key="left"><kbd>←</kbd></span>
                <span class="ctrl-item" data-p2-key="right"><kbd>→</kbd></span>
                <span class="ctrl-item" data-p2-key="block"><kbd>↑</kbd> GUARD</span>
                <span class="ctrl-item" data-p2-key="slip"><kbd>↓</kbd> SLIP</span>
                <span class="ctrl-item" data-p2-key="jab"><kbd>1</kbd> JAB</span>
                <span class="ctrl-item" data-p2-key="cross"><kbd>2</kbd> CROSS</span>
                <span class="ctrl-item" data-p2-key="hook"><kbd>3</kbd> HOOK</span>
                <span class="ctrl-item" data-p2-key="uppercut"><kbd>4</kbd> UPPER</span>
              </div>
            </footer>

            {/* Responsive Mobile Touch Fight Controls */}
            <div id="touch-controls" class="touch-controls" aria-label="Touch Controls">
              <div class="touch-cluster touch-cluster--left">
                <div class="touch-row">
                  <button
                    class="touch-btn touch-btn--move"
                    type="button"
                    data-touch="left"
                    aria-label="Move Left"
                  >
                    ◀
                  </button>
                  <button
                    class="touch-btn touch-btn--move"
                    type="button"
                    data-touch="right"
                    aria-label="Move Right"
                  >
                    ▶
                  </button>
                </div>
                <div class="touch-row">
                  <button
                    class="touch-btn touch-btn--def"
                    type="button"
                    data-touch="block"
                    aria-label="Block"
                  >
                    BLOCK
                  </button>
                  <button
                    class="touch-btn touch-btn--slip"
                    type="button"
                    data-touch="slip"
                    aria-label="Slip"
                  >
                    SLIP
                  </button>
                </div>
              </div>

              <div class="touch-cluster touch-cluster--right">
                <button
                  class="touch-btn touch-btn--punch touch-btn--jab"
                  type="button"
                  data-touch="jab"
                  aria-label="Jab"
                >
                  JAB
                </button>
                <button
                  class="touch-btn touch-btn--punch touch-btn--cross"
                  type="button"
                  data-touch="cross"
                  aria-label="Cross"
                >
                  CROSS
                </button>
                <button
                  class="touch-btn touch-btn--punch touch-btn--hook"
                  type="button"
                  data-touch="hook"
                  aria-label="Hook"
                >
                  HOOK
                </button>
                <button
                  class="touch-btn touch-btn--punch touch-btn--upper"
                  type="button"
                  data-touch="uppercut"
                  aria-label="Uppercut"
                >
                  UPPER
                </button>
              </div>
            </div>
          </section>

          {/* ── GAMEOVER: Official Result & 10-Point Must Scorecard ────────── */}
          <section
            id="gameover-overlay"
            class="overlay-screen gameover-overlay"
            aria-label="Official Bout Result"
          >
            <div class="go-card">
              <div class="go-ribbon">OFFICIAL CHAMPIONSHIP DECISION</div>
              <div id="go-method" class="go-method">KNOCKOUT · RD 2</div>

              <div class="go-winner-block">
                <div id="go-winner-corner" class="go-winner-corner">RED CORNER WINS</div>
                <h2 id="go-winner" class="go-winner">CHAMPION</h2>
                <div id="go-subtitle" class="go-subtitle">WORLD TITLE RETAINED</div>
              </div>

              {/* 10-Point Must Judges' Scorecard */}
              <div class="go-table-wrap">
                <table class="go-scorecard">
                  <thead>
                    <tr class="sc-banner-row">
                      <th colspan={4}>10-POINT MUST JUDGES&apos; SCORECARD</th>
                    </tr>
                    <tr>
                      <th class="sc-col-round">ROUND</th>
                      <th id="sc-p1-head" class="sc-col-p1">P1 RED</th>
                      <th id="sc-p2-head" class="sc-col-p2">P2 BLUE</th>
                      <th class="sc-col-note">JUDGE NOTE</th>
                    </tr>
                  </thead>
                  <tbody id="go-scorecard-body">
                    <tr>
                      <td class="sc-col-round">RD 1</td>
                      <td id="sc-r1-p1" class="sc-score">10</td>
                      <td id="sc-r1-p2" class="sc-score">9</td>
                      <td id="sc-r1-note" class="sc-note">—</td>
                    </tr>
                    <tr>
                      <td class="sc-col-round">RD 2</td>
                      <td id="sc-r2-p1" class="sc-score">10</td>
                      <td id="sc-r2-p2" class="sc-score">9</td>
                      <td id="sc-r2-note" class="sc-note">—</td>
                    </tr>
                    <tr>
                      <td class="sc-col-round">RD 3</td>
                      <td id="sc-r3-p1" class="sc-score">—</td>
                      <td id="sc-r3-p2" class="sc-score">—</td>
                      <td id="sc-r3-note" class="sc-note">—</td>
                    </tr>
                  </tbody>
                  <tfoot>
                    <tr class="sc-total-row">
                      <td class="sc-col-round">TOTAL</td>
                      <td id="sc-total-p1" class="sc-score sc-score--p1">—</td>
                      <td id="sc-total-p2" class="sc-score sc-score--p2">—</td>
                      <td id="sc-total-note" class="sc-note">FINAL</td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              {/* Punch / Counter / KD Stat Comparison */}
              <div class="go-stats" aria-label="Fight Statistics">
                <div class="go-stat-row">
                  <span id="stat-p1-punches" class="go-stat-val go-stat-val--p1">0 / 0</span>
                  <span class="go-stat-lbl">PUNCHES</span>
                  <span id="stat-p2-punches" class="go-stat-val go-stat-val--p2">0 / 0</span>
                </div>
                <div class="go-stat-row">
                  <span id="stat-p1-counters" class="go-stat-val go-stat-val--p1">0</span>
                  <span class="go-stat-lbl">COUNTERS</span>
                  <span id="stat-p2-counters" class="go-stat-val go-stat-val--p2">0</span>
                </div>
                <div class="go-stat-row">
                  <span id="stat-p1-kds" class="go-stat-val go-stat-val--p1">0</span>
                  <span class="go-stat-lbl">KNOCKDOWNS</span>
                  <span id="stat-p2-kds" class="go-stat-val go-stat-val--p2">0</span>
                </div>
              </div>

              <div id="go-rematch-status" class="go-rematch-status" aria-live="polite" />

              <div class="go-actions">
                <button id="btn-rematch" class="btn btn-gold btn-lg" type="button">
                  REMATCH
                </button>
                <button id="btn-menu" class="btn btn-outline btn-lg" type="button">
                  MAIN MENU
                </button>
              </div>
            </div>
          </section>

          {/* ── CONTROLS & COMBOS MODAL ───────────────────────────────────── */}
          <section
            id="controls-modal"
            class="overlay-screen controls-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="controls-modal-title"
            hidden
          >
            <div class="controls-card">
              <header class="controls-card-head">
                <div>
                  <div class="controls-kicker">FIGHTER BRIEFING</div>
                  <h2 id="controls-modal-title" class="controls-title">CONTROLS &amp; COMBOS</h2>
                </div>
                <button id="btn-controls-close" class="btn btn-outline btn-close" type="button" aria-label="Close controls">
                  ✕
                </button>
              </header>
              <div class="controls-grid">
                <div class="controls-col">
                  <h3 class="ctrl-col-title">FOOTWORK &amp; DEFENSE</h3>
                  <ul class="ctrl-list">
                    <li><span><kbd>A</kbd><kbd>D</kbd> or <kbd>←</kbd><kbd>→</kbd></span><span>Step In / Out</span></li>
                    <li><span><kbd>2×A/D</kbd> or <kbd>⇧</kbd></span><span>Quick-Step Dash (Evade!)</span></li>
                    <li><span><kbd>W</kbd> / <kbd>↑</kbd> / <kbd>F</kbd></span><span>Hold High Guard</span></li>
                    <li><span><kbd>S</kbd> / <kbd>↓</kbd> / <kbd>SPACE</kbd></span><span>Duck / Bob &amp; Weave</span></li>
                    <li><span><kbd>Q</kbd> or <kbd>A+S</kbd></span><span>Mayweather Pull-Back</span></li>
                    <li><span><kbd>E</kbd> or <kbd>D+S</kbd></span><span>Slip Inside</span></li>
                  </ul>
                </div>
                <div class="controls-col">
                  <h3 class="ctrl-col-title">STRIKES &amp; MOUSE (1P / ONLINE)</h3>
                  <ul class="ctrl-list">
                    <li><span><kbd>J</kbd> / <kbd>LMB</kbd></span><span>Jab (2× LMB = 1-2 Cross)</span></li>
                    <li><span><kbd>K</kbd></span><span>Rear Cross</span></li>
                    <li><span><kbd>L</kbd> / <kbd>RMB</kbd></span><span>Power Hook (Rocks!)</span></li>
                    <li><span><kbd>U</kbd> / <kbd>⇧+Click</kbd></span><span>Uppercut (Breaks Guard)</span></li>
                    <li><span><kbd>MMB</kbd> / <kbd>Side Btn</kbd></span><span>Quick Slip</span></li>
                  </ul>
                </div>
              </div>
              <div class="combos-strip">
                <span class="combo-chip"><b>1-2-HOOK</b> <kbd>J</kbd>→<kbd>K</kbd>→<kbd>L</kbd></span>
                <span class="combo-chip"><b>SLIP COUNTER</b> <kbd>S</kbd>→<kbd>L</kbd> <em>1.65× DMG</em></span>
                <span class="combo-chip"><b>GUARD BREAKER</b> <kbd>J</kbd>→<kbd>U</kbd></span>
                <span class="combo-chip"><b>LOCAL 2P</b> <kbd>←→↑↓</kbd> + <kbd>1-4</kbd></span>
              </div>
            </div>
          </section>

          <script src="/vendor/three.min.js" defer />
          <script src="/engine.js?v=6" defer />
          <script src="/arena.js?v=6" defer />
          <script src="/audio.js?v=1" defer />
          <script src="/game.js?v=4" defer />
        </body>
      </html>
    </>
  );
});

export default app;
