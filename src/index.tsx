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
            content="RING KINGS — First-Person 1v1 Online Boxing. Move around the 3D ring, slip punches, and land counters."
          />
          <title>RING KINGS — First-Person 1v1 Boxing</title>
          <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
          <link rel="stylesheet" href="/styles.css?v=11" />
        </head>

        <body data-mode="boot">
          {/* 3D First-Person WebGL Arena + Screen FX */}
          <div id="stage-mount" aria-hidden="true" />
          <div id="impact-vignette" aria-hidden="true" />
          <div id="ko-flash" aria-hidden="true" />

          {/* ── BOOT SPLASH ────────────────────────────────────────────────── */}
          <section id="boot-screen" class="boot-screen" aria-label="Loading Ring Kings">
            <div class="boot-shutter boot-shutter--top" aria-hidden="true" />
            <div class="boot-shutter boot-shutter--bottom" aria-hidden="true" />
            <div class="boot-content">
              <div class="boot-eyebrow">
                <span class="live-dot" aria-hidden="true" />
                <span>FIRST-PERSON 1V1 BOXING · LAS VEGAS</span>
              </div>
              <svg class="boot-emblem" viewBox="0 0 88 56" fill="none" aria-hidden="true">
                <path
                  d="M10 42L18 16L34 29L44 10L54 29L70 16L78 42H10Z"
                  stroke="#f5b82e"
                  stroke-width="3"
                  stroke-linejoin="round"
                />
                <path d="M12 48H76" stroke="#e11d48" stroke-width="3" stroke-linecap="square" />
              </svg>
              <h1 class="boot-title">RING KINGS</h1>
              <div class="boot-bar" aria-hidden="true">
                <div class="boot-bar-fill" />
              </div>
              <div id="boot-status" class="boot-status">ENTERING THE RING…</div>
            </div>
          </section>

          {/* ── SIMPLE CLEAN MAIN MENU (Live 3D Ring Behind!) ──────────────── */}
          <main id="menu-panel" class="menu-panel fp-menu" aria-label="Main Menu">
            <header class="menu-topbar">
              <div class="menu-live-tag">
                <span class="live-dot" aria-hidden="true" />
                <span>RING KINGS · FIRST-PERSON 1V1</span>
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
                  <path d="M11 5L6 9H3V15H6L11 19V5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
                  <path d="M15.5 8.5C16.8 9.8 16.8 14.2 15.5 15.5M18.5 5.5C21.6 8.6 21.6 15.4 18.5 18.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                </svg>
                <svg class="sfx-icon sfx-icon--off" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M11 5L6 9H3V15H6L11 19V5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
                  <path d="M16 9L21 15M21 9L16 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                </svg>
                <span class="sfx-label">SFX ON</span>
              </button>
            </header>

            {/* Clean Single Right-Side Panel (keeps center 3D boxer wide open!) */}
            <section class="fp-menu-card" aria-label="Play Ring Kings">
              <div class="fp-brand">
                <h1 class="fp-title">RING KINGS</h1>
                <p class="fp-sub">FIRST-PERSON 1V1 · JAB &amp; SLIP</p>
              </div>

              <div id="menu-error" class="menu-error" role="alert" aria-live="polite" />

              <div class="fp-field">
                <label class="rail-label" for="fighter-name">YOUR NAME</label>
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
                  placeholder="ENTER YOUR NAME"
                />
              </div>

              <div class="fp-field">
                <div class="rail-label-row">
                  <span class="rail-label">GLOVE COLOR</span>
                  <span id="kit-name" class="kit-active-name">CRIMSON</span>
                </div>
                <div class="kit-orbs" role="group" aria-label="Glove color">
                  <button class="kit-orb kit-orb--crimson is-active" type="button" data-kit="crimson" aria-pressed="true" aria-label="Crimson" />
                  <button class="kit-orb kit-orb--cobalt" type="button" data-kit="cobalt" aria-pressed="false" aria-label="Cobalt" />
                  <button class="kit-orb kit-orb--gold" type="button" data-kit="gold" aria-pressed="false" aria-label="Gold" />
                  <button class="kit-orb kit-orb--emerald" type="button" data-kit="emerald" aria-pressed="false" aria-label="Emerald" />
                  <button class="kit-orb kit-orb--obsidian" type="button" data-kit="obsidian" aria-pressed="false" aria-label="Obsidian" />
                  <button class="kit-orb kit-orb--frost" type="button" data-kit="frost" aria-pressed="false" aria-label="Frost" />
                </div>
              </div>

              {/* ONLINE 1V1 */}
              <div id="online-hero-card" class="fp-section fp-section--online">
                <div class="mode-card-head">
                  <span class="mode-kicker">
                    <span class="live-dot" aria-hidden="true" />
                    ONLINE 1V1 WITH A FRIEND
                  </span>
                </div>
                <p id="invite-banner" class="invite-banner" hidden>
                  INVITE LINK READY — ENTER NAME &amp; HIT JOIN!
                </p>
                <button id="btn-create-ring" class="btn btn-gold btn-block btn-hero" type="button">
                  CREATE PRIVATE RING
                </button>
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
                    placeholder="CODE"
                    aria-label="4-character ring code"
                  />
                  <button id="btn-join-ring" class="btn btn-outline btn-join" type="button">
                    JOIN
                  </button>
                </div>
              </div>

              {/* PRACTICE VS BOT */}
              <div class="fp-section fp-section--bot">
                <div class="mode-card-head">
                  <span class="mode-kicker mode-kicker--red">PRACTICE VS BOT</span>
                </div>
                <div id="ai-diff-group" class="diff-group" role="group" aria-label="Bot Difficulty">
                  <button class="diff-pill" type="button" data-difficulty="easy" aria-pressed="false">EASY</button>
                  <button class="diff-pill is-active" type="button" data-difficulty="medium" aria-pressed="true">MEDIUM</button>
                  <button class="diff-pill" type="button" data-difficulty="hard" aria-pressed="false">HARD</button>
                </div>
                <button id="btn-fight-ai" class="btn btn-crimson btn-block btn-cta" type="button">
                  FIGHT BOT
                </button>
              </div>
            </section>

            {/* Simple 3-Control Strip at Bottom */}
            <footer class="fp-menu-controls" aria-hidden="true">
              <span class="ctrl-item"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> MOVE AROUND RING</span>
              <span class="ctrl-sep" />
              <span class="ctrl-item"><kbd>LEFT CLICK</kbd> / <kbd>J</kbd> JAB</span>
              <span class="ctrl-sep" />
              <span class="ctrl-item"><kbd>RIGHT CLICK</kbd> / <kbd>SPACE</kbd> SLIP</span>
            </footer>
          </main>

          {/* ── ONLINE 1V1 INVITE LOBBY ────────────────────────────────────── */}
          <section id="lobby-overlay" class="overlay-screen lobby-overlay" aria-label="Online Ring Lobby">
            <div class="lobby-card">
              <div class="lobby-eyebrow">
                <span class="live-dot" aria-hidden="true" />
                <span id="lobby-status">PRIVATE 1V1 RING — WAITING FOR FRIEND</span>
              </div>

              <div class="lobby-code-box">
                <span class="lobby-code-lbl">RING CODE</span>
                <div id="lobby-code" class="lobby-code">----</div>
                <button id="btn-copy-link" class="btn btn-gold btn-copy" type="button">
                  COPY INVITE LINK
                </button>
              </div>

              <div class="lobby-vs-grid">
                <div class="lobby-slot lobby-slot--p1">
                  <span class="slot-corner">RED CORNER</span>
                  <div id="lobby-p1-name" class="slot-name">WAITING…</div>
                  <div id="lobby-p1-meta" class="slot-meta">CRIMSON</div>
                  <div id="lobby-p1-ready" class="slot-ready">NOT READY</div>
                </div>
                <div class="lobby-vs-badge" aria-hidden="true">VS</div>
                <div class="lobby-slot lobby-slot--p2">
                  <span class="slot-corner">BLUE CORNER</span>
                  <div id="lobby-p2-name" class="slot-name">WAITING FOR FRIEND…</div>
                  <div id="lobby-p2-meta" class="slot-meta">SHARE INVITE LINK</div>
                  <div id="lobby-p2-ready" class="slot-ready">NOT READY</div>
                </div>
              </div>

              <div id="lobby-error" class="lobby-error" role="alert" aria-live="polite" />

              <div class="lobby-actions">
                <button id="btn-lobby-ready" class="btn btn-crimson btn-lg" type="button" disabled>
                  READY UP
                </button>
                <button id="btn-lobby-leave" class="btn btn-outline btn-lg" type="button">
                  LEAVE RING
                </button>
              </div>
            </div>
          </section>

          {/* ── FIRST-PERSON FIGHT HUD (Ultra-Clean & Minimal!) ────────────── */}
          <section id="fight-hud" class="fight-hud" aria-label="Fight HUD">
            <header class="hud-topbar">
              {/* YOU (Left) */}
              <div class="hud-fighter hud-fighter--p1">
                <div class="hud-identity">
                  <div class="hud-name-wrap">
                    <span id="p1-name" class="hud-name">YOU</span>
                    <span id="p1-status" class="hud-status-pill" data-state="" aria-live="polite" />
                  </div>
                  <div id="p1-kds" class="hud-kds" aria-label="Your knockdowns">
                    <span class="kd-pip" />
                    <span class="kd-pip" />
                    <span class="kd-pip" />
                  </div>
                </div>
                <div class="meter-hp meter-hp--p1">
                  <div id="p1-hp-trail" class="meter-hp-trail" />
                  <div id="p1-hp-fill" class="meter-hp-fill meter-hp-fill--p1" />
                </div>
                <div class="hud-submeters fp-submeter-single">
                  <div class="submeter">
                    <span class="submeter-lbl">STM</span>
                    <div class="meter-sub meter-sub--p1">
                      <div id="p1-stam-fill" class="meter-stam-fill" />
                    </div>
                  </div>
                </div>
                <div id="p1-combo" class="hud-combo hud-combo--p1" aria-live="polite" hidden>
                  <span class="combo-lbl">COMBO</span>
                  <span id="p1-combo-num" class="combo-num">×2</span>
                </div>
              </div>

              {/* Center Clock */}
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
                  >
                    <svg class="sfx-icon sfx-icon--on" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M11 5L6 9H3V15H6L11 19V5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
                      <path d="M15.5 8.5C16.8 9.8 16.8 14.2 15.5 15.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                    </svg>
                    <svg class="sfx-icon sfx-icon--off" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                      <path d="M11 5L6 9H3V15H6L11 19V5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
                      <path d="M16 9L21 15M21 9L16 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                    </svg>
                  </button>
                  <button id="btn-hud-exit" class="hud-icon-btn hud-icon-btn--exit" type="button">
                    EXIT
                  </button>
                </div>
              </div>

              {/* OPPONENT (Right) */}
              <div class="hud-fighter hud-fighter--p2">
                <div class="hud-identity">
                  <div class="hud-name-wrap">
                    <span id="p2-name" class="hud-name">OPPONENT</span>
                    <span id="p2-status" class="hud-status-pill" data-state="" aria-live="polite" />
                  </div>
                  <div id="p2-kds" class="hud-kds" aria-label="Opponent knockdowns">
                    <span class="kd-pip" />
                    <span class="kd-pip" />
                    <span class="kd-pip" />
                  </div>
                </div>
                <div class="meter-hp meter-hp--p2">
                  <div id="p2-hp-trail" class="meter-hp-trail" />
                  <div id="p2-hp-fill" class="meter-hp-fill meter-hp-fill--p2" />
                </div>
                <div class="hud-submeters fp-submeter-single">
                  <div class="submeter">
                    <span class="submeter-lbl">STM</span>
                    <div class="meter-sub meter-sub--p2">
                      <div id="p2-stam-fill" class="meter-stam-fill" />
                    </div>
                  </div>
                </div>
                <div id="p2-combo" class="hud-combo hud-combo--p2" aria-live="polite" hidden>
                  <span class="combo-lbl">COMBO</span>
                  <span id="p2-combo-num" class="combo-num">×2</span>
                </div>
              </div>
            </header>

            {/* Subtle First-Person Focus Reticle (Glows Gold when Counter ×2 Ready!) */}
            <div id="fp-reticle" class="fp-reticle" aria-hidden="true" />

            {/* Big Hype Callouts */}
            <div id="hud-callout" class="hud-callout" aria-live="assertive" />

            {/* 10-Count Knockdown Overlay */}
            <div id="kd-overlay" class="kd-overlay" role="dialog" aria-label="Knockdown Count" hidden>
              <div class="kd-inner">
                <div id="kd-label" class="kd-label">KNOCKDOWN</div>
                <div id="kd-number" class="kd-number">1</div>
                <div class="kd-bar">
                  <div id="kd-bar-fill" class="kd-bar-fill" />
                </div>
                <div id="kd-prompt" class="kd-prompt">MASH SPACE / CLICK TO GET UP!</div>
              </div>
            </div>

            {/* Ultra-Simple 3-Item Bottom Strip */}
            <footer class="hud-controls-desktop" aria-hidden="true">
              <div id="controls-p1" class="controls-strip">
                <span class="ctrl-item" data-key="move"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> MOVE AROUND RING</span>
                <span class="ctrl-sep" />
                <span class="ctrl-item" data-key="jab"><kbd>LEFT CLICK</kbd> / <kbd>J</kbd> JAB</span>
                <span class="ctrl-sep" />
                <span class="ctrl-item" data-key="slip"><kbd>RIGHT CLICK</kbd> / <kbd>SPACE</kbd> SLIP</span>
              </div>
            </footer>

            {/* Clean Simple Mobile Touch Pad (4-Way Move + Huge JAB & SLIP!) */}
            <div id="touch-controls" class="touch-controls fp-touch" aria-label="Touch Controls">
              <div class="fp-dpad">
                <button class="touch-btn touch-btn--move fp-dpad-up" type="button" data-touch="fwd" aria-label="Forward">▲</button>
                <div class="fp-dpad-mid">
                  <button class="touch-btn touch-btn--move" type="button" data-touch="left" aria-label="Strafe Left">◀</button>
                  <button class="touch-btn touch-btn--move" type="button" data-touch="right" aria-label="Strafe Right">▶</button>
                </div>
                <button class="touch-btn touch-btn--move fp-dpad-down" type="button" data-touch="back" aria-label="Back">▼</button>
              </div>

              <div class="fp-touch-actions">
                <button class="touch-btn touch-btn--slip fp-btn-big" type="button" data-touch="slip">SLIP</button>
                <button class="touch-btn touch-btn--jab fp-btn-big" type="button" data-touch="jab">JAB</button>
              </div>
            </div>
          </section>

          {/* ── POST-FIGHT SCORECARD & REMATCH ─────────────────────────────── */}
          <section id="gameover-overlay" class="overlay-screen gameover-overlay" aria-label="Official Result">
            <div class="gameover-card">
              <div class="go-eyebrow">OFFICIAL RESULT</div>
              <div id="go-method" class="go-method">KNOCKOUT</div>
              <div id="go-winner-corner" class="go-winner-corner">WINNER</div>
              <h2 id="go-winner" class="go-winner">CHAMPION</h2>
              <div id="go-subtitle" class="go-subtitle">ROUND 1 · 0:42</div>

              <table class="scorecard" aria-label="Scorecard">
                <thead>
                  <tr>
                    <th>RD</th>
                    <th id="sc-p1-head">RED</th>
                    <th id="sc-p2-head">BLUE</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td>1</td><td id="sc-r1-p1">10</td><td id="sc-r1-p2">9</td></tr>
                  <tr><td>2</td><td id="sc-r2-p1">-</td><td id="sc-r2-p2">-</td></tr>
                  <tr><td>3</td><td id="sc-r3-p1">-</td><td id="sc-r3-p2">-</td></tr>
                </tbody>
                <tfoot>
                  <tr><td>TOTAL</td><td id="sc-total-p1">10</td><td id="sc-total-p2">9</td></tr>
                </tfoot>
              </table>

              <div class="go-stats">
                <div class="go-stat-row">
                  <span id="stat-p1-punches" class="go-stat-val go-stat-val--p1">0/0</span>
                  <span class="go-stat-lbl">JABS LANDED</span>
                  <span id="stat-p2-punches" class="go-stat-val go-stat-val--p2">0/0</span>
                </div>
                <div class="go-stat-row">
                  <span id="stat-p1-counters" class="go-stat-val go-stat-val--p1">0</span>
                  <span class="go-stat-lbl">PERFECT SLIPS</span>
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
                <button id="btn-rematch" class="btn btn-gold btn-lg" type="button">REMATCH</button>
                <button id="btn-menu" class="btn btn-outline btn-lg" type="button">MAIN MENU</button>
              </div>
            </div>
          </section>

          <script src="/vendor/three.min.js" defer />
          <script src="/engine.js?v=10" defer />
          <script src="/arena.js?v=11" defer />
          <script src="/audio.js?v=1" defer />
          <script src="/game.js?v=10" defer />
        </body>
      </html>
    </>
  );
});

export default app;
