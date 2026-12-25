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
          <link rel="stylesheet" href="/styles.css?v=1" />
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

          {/* ── MENU: Live 3D Face-Off Main Menu ───────────────────────────── */}
          <main id="menu-panel" class="menu-panel" aria-label="Main Menu">
            <header class="menu-topbar">
              <div class="menu-brand">
                <span class="live-pill">
                  <span class="live-dot" aria-hidden="true" />
                  LIVE ARENA
                </span>
                <span class="brand-divider" aria-hidden="true" />
                <span class="brand-wordmark">RING KINGS</span>
                <span class="brand-city">· LAS VEGAS</span>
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

            {/* Restrained Broadcast Sanction Bug (top-right, desktop only, keeps center clear) */}
            <aside class="menu-sanction" aria-hidden="true">
              <div class="sanction-kicker">CHAMPIONSHIP RULES</div>
              <div class="sanction-line">3 ROUNDS · 1:30 · 10-PT MUST</div>
            </aside>

            {/* Left-Side Floating Fighter Customization Card */}
            <aside
              id="fighter-card"
              class="corner-card"
              data-archetype="technician"
              aria-label="Fighter Customization"
            >
              <div class="corner-card-head">
                <span class="corner-kicker">YOUR CORNER</span>
                <span id="arch-trait" class="corner-trait">SLIP + COUNTER</span>
              </div>

              <div class="arch-tabs" role="tablist" aria-label="Fighting Archetype">
                <button
                  class="arch-tab is-active"
                  type="button"
                  role="tab"
                  aria-selected="true"
                  data-archetype="technician"
                >
                  TECH
                </button>
                <button
                  class="arch-tab"
                  type="button"
                  role="tab"
                  aria-selected="false"
                  data-archetype="slugger"
                >
                  SLUGGER
                </button>
                <button
                  class="arch-tab"
                  type="button"
                  role="tab"
                  aria-selected="false"
                  data-archetype="phantom"
                >
                  PHANTOM
                </button>
                <button
                  class="arch-tab"
                  type="button"
                  role="tab"
                  aria-selected="false"
                  data-archetype="ironchin"
                >
                  IRON CHIN
                </button>
              </div>

              <div class="arch-meta">
                <div id="arch-name" class="arch-name">TECHNICIAN</div>
                <p id="arch-desc" class="arch-desc">
                  Crisp jabs, tight guard &amp; lethal counters.
                </p>
              </div>

              <div class="arch-stats">
                <div class="stat-row">
                  <span class="stat-label">POWER</span>
                  <div class="stat-track">
                    <div id="stat-power" class="stat-fill stat-fill--power" />
                  </div>
                </div>
                <div class="stat-row">
                  <span class="stat-label">SPEED</span>
                  <div class="stat-track">
                    <div id="stat-speed" class="stat-fill stat-fill--speed" />
                  </div>
                </div>
                <div class="stat-row">
                  <span class="stat-label">CHIN</span>
                  <div class="stat-track">
                    <div id="stat-chin" class="stat-fill stat-fill--chin" />
                  </div>
                </div>
              </div>

              <div class="kit-section">
                <span class="kit-label">KIT COLOR</span>
                <div class="kit-orbs" role="group" aria-label="Fighter kit color">
                  <button
                    class="kit-orb kit-orb--crimson is-active"
                    type="button"
                    data-kit="crimson"
                    aria-pressed="true"
                    aria-label="Crimson kit"
                  />
                  <button
                    class="kit-orb kit-orb--cobalt"
                    type="button"
                    data-kit="cobalt"
                    aria-pressed="false"
                    aria-label="Cobalt kit"
                  />
                  <button
                    class="kit-orb kit-orb--gold"
                    type="button"
                    data-kit="gold"
                    aria-pressed="false"
                    aria-label="Gold kit"
                  />
                  <button
                    class="kit-orb kit-orb--emerald"
                    type="button"
                    data-kit="emerald"
                    aria-pressed="false"
                    aria-label="Emerald kit"
                  />
                  <button
                    class="kit-orb kit-orb--obsidian"
                    type="button"
                    data-kit="obsidian"
                    aria-pressed="false"
                    aria-label="Obsidian kit"
                  />
                  <button
                    class="kit-orb kit-orb--frost"
                    type="button"
                    data-kit="frost"
                    aria-pressed="false"
                    aria-label="Frost kit"
                  />
                </div>
              </div>
            </aside>

            {/* Bottom Smoked-Glass Fight Launch Dock */}
            <section class="launch-dock" aria-label="Fight Launch Controls">
              <div id="menu-error" class="menu-error" role="alert" aria-live="polite" />

              <div class="launch-dock-inner">
                {/* Fighter Name */}
                <div class="dock-group dock-group--name">
                  <label class="dock-label" for="fighter-name">FIGHTER NAME</label>
                  <input
                    id="fighter-name"
                    class="dock-input"
                    type="text"
                    name="fighterName"
                    minlength={2}
                    maxlength={18}
                    required
                    autocomplete="off"
                    autocapitalize="characters"
                    spellcheck={false}
                    placeholder="ENTER NAME"
                  />
                </div>

                <span class="dock-sep" aria-hidden="true" />

                {/* Online 1v1 */}
                <div class="dock-group dock-group--online">
                  <span class="dock-label">ONLINE 1V1</span>
                  <div class="dock-row">
                    <button id="btn-create-ring" class="btn btn-gold" type="button">
                      CREATE RING
                    </button>
                    <div class="join-inline">
                      <input
                        id="join-code"
                        class="dock-code-input"
                        type="text"
                        name="joinCode"
                        minlength={4}
                        maxlength={4}
                        inputmode="text"
                        autocomplete="off"
                        autocapitalize="characters"
                        spellcheck={false}
                        placeholder="CODE"
                        aria-label="4-character ring code"
                      />
                      <button id="btn-join-ring" class="btn btn-outline" type="button">
                        JOIN
                      </button>
                    </div>
                  </div>
                </div>

                <span class="dock-sep" aria-hidden="true" />

                {/* VS AI Bot */}
                <div class="dock-group dock-group--ai">
                  <span class="dock-label">VS AI BOT</span>
                  <div class="dock-row">
                    <div
                      id="ai-diff-group"
                      class="diff-group"
                      role="group"
                      aria-label="AI Difficulty"
                    >
                      <button
                        class="diff-pill"
                        type="button"
                        data-difficulty="rookie"
                        aria-pressed="false"
                      >
                        ROOKIE
                      </button>
                      <button
                        class="diff-pill is-active"
                        type="button"
                        data-difficulty="contender"
                        aria-pressed="true"
                      >
                        CONTENDER
                      </button>
                      <button
                        class="diff-pill"
                        type="button"
                        data-difficulty="champion"
                        aria-pressed="false"
                      >
                        CHAMPION
                      </button>
                    </div>
                    <button id="btn-fight-ai" class="btn btn-crimson" type="button">
                      FIGHT AI
                    </button>
                  </div>
                </div>

                <span class="dock-sep" aria-hidden="true" />

                {/* Local 2P */}
                <div class="dock-group dock-group--local">
                  <span class="dock-label">SAME DEVICE</span>
                  <div class="dock-row">
                    <button id="btn-local-2p" class="btn btn-cobalt" type="button">
                      LOCAL 2P
                    </button>
                  </div>
                </div>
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

            {/* Bottom Compact Controls Strip (Desktop) */}
            <footer class="hud-controls-desktop" aria-hidden="true">
              <div id="controls-p1" class="controls-strip">
                <span class="ctrl-item"><kbd>A</kbd><kbd>D</kbd> MOVE</span>
                <span class="ctrl-item"><kbd>W</kbd> BLOCK</span>
                <span class="ctrl-item"><kbd>S</kbd> SLIP</span>
                <span class="ctrl-item"><kbd>J</kbd> JAB</span>
                <span class="ctrl-item"><kbd>K</kbd> CROSS</span>
                <span class="ctrl-item"><kbd>L</kbd> HOOK</span>
                <span class="ctrl-item"><kbd>U</kbd> UPPER</span>
              </div>
              <div id="controls-p2" class="controls-strip controls-strip--p2" hidden>
                <span class="ctrl-badge">P2</span>
                <span class="ctrl-item"><kbd>←</kbd><kbd>→</kbd> MOVE</span>
                <span class="ctrl-item"><kbd>↑</kbd> BLOCK</span>
                <span class="ctrl-item"><kbd>↓</kbd> SLIP</span>
                <span class="ctrl-item"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd><kbd>4</kbd> PUNCH</span>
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

          <script src="/vendor/three.min.js" defer />
          <script src="/engine.js?v=1" defer />
          <script src="/arena.js?v=3" defer />
          <script src="/audio.js?v=1" defer />
          <script src="/game.js?v=3" defer />
        </body>
      </html>
    </>
  );
});

export default app;
