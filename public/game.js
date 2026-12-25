/* ============================================================================
   RING KINGS — First-Person 1v1 Boxing Client
   Full 360° Ring Movement (WASD) + Ultra-Simple Jab & Slip + Online 1v1 PvP
   ============================================================================ */
(() => {
  'use strict';

  const THREE = window.THREE;
  const Engine = window.RingKingsEngine;
  const Arena3D = window.RingKings3D;
  const AudioFX = window.RingKingsAudio;

  const mount = document.getElementById('stage-mount');
  if (!mount || !THREE || !Engine || !Arena3D || !AudioFX) return;

  // =========================================================================
  // 1. DOM REFERENCES & PROFILE
  // =========================================================================
  const bodyEl = document.body;
  const vignetteEl = document.getElementById('impact-vignette');
  const koFlashEl = document.getElementById('ko-flash');
  const bootScreenEl = document.getElementById('boot-screen');
  const bootStatusEl = document.getElementById('boot-status');

  const fighterNameInput = document.getElementById('fighter-name');
  const joinCodeInput = document.getElementById('join-code');
  const kitNameEl = document.getElementById('kit-name');
  const onlineHeroCardEl = document.getElementById('online-hero-card');
  const inviteBannerEl = document.getElementById('invite-banner');
  const menuErrorEl = document.getElementById('menu-error');

  const kitOrbEls = Array.from(document.querySelectorAll('.kit-orb[data-kit]'));
  const diffPillEls = Array.from(document.querySelectorAll('.diff-pill[data-difficulty]'));
  const sfxToggleEls = Array.from(document.querySelectorAll('.js-sfx-toggle'));
  const touchBtnEls = Array.from(document.querySelectorAll('.touch-btn[data-touch]'));

  const btnCreateRing = document.getElementById('btn-create-ring');
  const btnJoinRing = document.getElementById('btn-join-ring');
  const btnFightAi = document.getElementById('btn-fight-ai');

  const lobbyStatusEl = document.getElementById('lobby-status');
  const lobbyCodeEl = document.getElementById('lobby-code');
  const btnCopyLink = document.getElementById('btn-copy-link');
  const lobbyP1NameEl = document.getElementById('lobby-p1-name');
  const lobbyP1MetaEl = document.getElementById('lobby-p1-meta');
  const lobbyP1ReadyEl = document.getElementById('lobby-p1-ready');
  const lobbyP2NameEl = document.getElementById('lobby-p2-name');
  const lobbyP2MetaEl = document.getElementById('lobby-p2-meta');
  const lobbyP2ReadyEl = document.getElementById('lobby-p2-ready');
  const lobbyErrorEl = document.getElementById('lobby-error');
  const btnLobbyReady = document.getElementById('btn-lobby-ready');
  const btnLobbyLeave = document.getElementById('btn-lobby-leave');

  const p1NameEl = document.getElementById('p1-name');
  const p1StatusEl = document.getElementById('p1-status');
  const p1KdsEl = document.getElementById('p1-kds');
  const p1HpTrailEl = document.getElementById('p1-hp-trail');
  const p1HpFillEl = document.getElementById('p1-hp-fill');
  const p1StamFillEl = document.getElementById('p1-stam-fill');
  const p1ComboEl = document.getElementById('p1-combo');
  const p1ComboNumEl = document.getElementById('p1-combo-num');

  const p2NameEl = document.getElementById('p2-name');
  const p2StatusEl = document.getElementById('p2-status');
  const p2KdsEl = document.getElementById('p2-kds');
  const p2HpTrailEl = document.getElementById('p2-hp-trail');
  const p2HpFillEl = document.getElementById('p2-hp-fill');
  const p2StamFillEl = document.getElementById('p2-stam-fill');
  const p2ComboEl = document.getElementById('p2-combo');
  const p2ComboNumEl = document.getElementById('p2-combo-num');

  const hudRoundEl = document.getElementById('hud-round');
  const hudClockEl = document.getElementById('hud-clock');
  const hudPingEl = document.getElementById('hud-ping');
  const btnHudExit = document.getElementById('btn-hud-exit');
  const hudCalloutEl = document.getElementById('hud-callout');
  const fpReticleEl = document.getElementById('fp-reticle');

  const ctrlPillEls = new Map(
    Array.from(document.querySelectorAll('#controls-p1 .ctrl-item[data-key]')).map((el) => [
      el.getAttribute('data-key'),
      el,
    ])
  );

  const kdOverlayEl = document.getElementById('kd-overlay');
  const kdLabelEl = document.getElementById('kd-label');
  const kdNumberEl = document.getElementById('kd-number');
  const kdBarFillEl = document.getElementById('kd-bar-fill');
  const kdPromptEl = document.getElementById('kd-prompt');

  const goMethodEl = document.getElementById('go-method');
  const goWinnerCornerEl = document.getElementById('go-winner-corner');
  const goWinnerEl = document.getElementById('go-winner');
  const goSubtitleEl = document.getElementById('go-subtitle');
  const scP1HeadEl = document.getElementById('sc-p1-head');
  const scP2HeadEl = document.getElementById('sc-p2-head');
  const scTotalP1El = document.getElementById('sc-total-p1');
  const scTotalP2El = document.getElementById('sc-total-p2');
  const statP1PunchesEl = document.getElementById('stat-p1-punches');
  const statP2PunchesEl = document.getElementById('stat-p2-punches');
  const statP1CountersEl = document.getElementById('stat-p1-counters');
  const statP2CountersEl = document.getElementById('stat-p2-counters');
  const statP1KdsEl = document.getElementById('stat-p1-kds');
  const statP2KdsEl = document.getElementById('stat-p2-kds');
  const goRematchStatusEl = document.getElementById('go-rematch-status');
  const btnRematch = document.getElementById('btn-rematch');
  const btnMenu = document.getElementById('btn-menu');

  let uiMode = 'boot';
  let playMode = 'bot'; // 'bot' | 'online'
  let selectedKit = 'crimson';
  let botDifficulty = 'medium';

  try {
    const savedName = window.localStorage.getItem('rk_name');
    if (savedName && fighterNameInput) fighterNameInput.value = savedName;
    const savedKit = window.localStorage.getItem('rk_kit');
    if (savedKit && Arena3D.KITS[savedKit]) selectedKit = savedKit;
    const savedDiff = window.localStorage.getItem('rk_bot_diff');
    if (savedDiff && ['easy', 'medium', 'hard'].includes(savedDiff)) botDifficulty = savedDiff;
  } catch {
    // ignore storage errors
  }

  try {
    const urlRoom = new URLSearchParams(window.location.search).get('room');
    if (urlRoom && /^[A-Za-z0-9]{4}$/.test(urlRoom.trim()) && joinCodeInput) {
      joinCodeInput.value = urlRoom.trim().toUpperCase();
      if (onlineHeroCardEl) onlineHeroCardEl.classList.add('is-invited');
      if (inviteBannerEl) inviteBannerEl.hidden = false;
    }
  } catch {
    // ignore URL errors
  }

  // =========================================================================
  // 2. THREE.JS FIRST-PERSON ARENA, PLAYER GLOVES & OPPONENT BOXER
  // =========================================================================
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return;
  }

  const initW = Math.max(320, mount.clientWidth || window.innerWidth);
  const initH = Math.max(240, mount.clientHeight || window.innerHeight);
  renderer.setSize(initW, initH, false);
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, initW / initH, 0.08, 110);
  scene.add(camera); // required so camera-attached First-Person gloves render!

  const pipeline = Arena3D.createPostPipeline(renderer, scene, camera);
  const arena = Arena3D.buildArena(scene, renderer);
  const fxPool = Arena3D.createHitFxPool(scene);
  const camState = Arena3D.createCameraState();

  const fpGloves = Arena3D.createFirstPersonGloves(camera, selectedKit);
  const oppRig = Arena3D.createBoxerRig(1, 'technician', selectedKit === 'cobalt' ? 'gold' : 'cobalt');
  scene.add(oppRig.joints.root);

  try {
    renderer.compile(scene, camera);
    pipeline.composer.render();
  } catch {
    // ignore compile warnings
  }

  const onResize = () => {
    const w = Math.max(320, mount.clientWidth || window.innerWidth);
    const h = Math.max(240, mount.clientHeight || window.innerHeight);
    Arena3D.resizePostPipeline(pipeline, renderer, camera, w, h);
  };
  window.addEventListener('resize', onResize, { passive: true });

  // =========================================================================
  // 3. UI & CUSTOMIZATION HELPERS
  // =========================================================================
  const setUiMode = (mode) => {
    uiMode = mode;
    bodyEl.dataset.mode = mode;
  };

  const showMenuError = (msg) => {
    if (menuErrorEl) menuErrorEl.textContent = msg || '';
  };

  const getValidatedName = () => {
    const raw = String(fighterNameInput ? fighterNameInput.value : '')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();
    if (raw.length < 2 || raw.length > 18) {
      showMenuError('Enter your name (2–18 letters) first.');
      if (fighterNameInput) fighterNameInput.focus();
      return null;
    }
    showMenuError('');
    if (fighterNameInput) fighterNameInput.value = raw;
    try {
      window.localStorage.setItem('rk_name', raw);
    } catch {
      // ignore
    }
    return raw;
  };

  const syncCustomizationUi = () => {
    if (kitNameEl) kitNameEl.textContent = selectedKit.toUpperCase();
    for (let i = 0; i < kitOrbEls.length; i += 1) {
      const btn = kitOrbEls[i];
      const active = btn.getAttribute('data-kit') === selectedKit;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    for (let i = 0; i < diffPillEls.length; i += 1) {
      const btn = diffPillEls[i];
      const active = btn.getAttribute('data-difficulty') === botDifficulty;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    Arena3D.applyFirstPersonKit(fpGloves, selectedKit);
    if (uiMode === 'menu' || uiMode === 'boot') {
      const oppKit = selectedKit === 'cobalt' ? 'gold' : 'cobalt';
      Arena3D.applyBoxerLook(oppRig, 'technician', oppKit);
    }
  };
  syncCustomizationUi();

  const syncSfxButtons = () => {
    const on = AudioFX.isEnabled();
    for (let i = 0; i < sfxToggleEls.length; i += 1) {
      const btn = sfxToggleEls[i];
      btn.dataset.sfx = on ? 'on' : 'off';
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      const lbl = btn.querySelector('.sfx-label');
      if (lbl) lbl.textContent = on ? 'SFX ON' : 'SFX OFF';
    }
  };

  for (let i = 0; i < sfxToggleEls.length; i += 1) {
    sfxToggleEls[i].addEventListener('click', () => {
      AudioFX.unlock();
      AudioFX.toggle();
      syncSfxButtons();
    });
  }
  for (let i = 0; i < kitOrbEls.length; i += 1) {
    kitOrbEls[i].addEventListener('click', () => {
      AudioFX.unlock();
      const val = kitOrbEls[i].getAttribute('data-kit');
      if (val && Arena3D.KITS[val]) {
        selectedKit = val;
        try { window.localStorage.setItem('rk_kit', selectedKit); } catch { /* ignore */ }
        syncCustomizationUi();
      }
    });
  }
  for (let i = 0; i < diffPillEls.length; i += 1) {
    diffPillEls[i].addEventListener('click', () => {
      AudioFX.unlock();
      const val = diffPillEls[i].getAttribute('data-difficulty');
      if (val && ['easy', 'medium', 'hard'].includes(val)) {
        botDifficulty = val;
        try { window.localStorage.setItem('rk_bot_diff', botDifficulty); } catch { /* ignore */ }
        syncCustomizationUi();
      }
    });
  }

  // Callout & screen FX helpers
  let calloutTimer = 0;
  let vignetteTimer = 0;
  let koFlashTimer = 0;
  let excitement = 0.25;

  const showCallout = (text, tone = 'gold', dur = 1.05) => {
    if (!hudCalloutEl) return;
    hudCalloutEl.textContent = text;
    hudCalloutEl.className = `hud-callout is-visible callout--${tone}`;
    calloutTimer = dur;
  };

  const triggerVignette = (cls, dur = 0.26) => {
    if (!vignetteEl) return;
    vignetteEl.className = cls;
    vignetteTimer = dur;
  };

  const triggerKoFlash = (isGold = false) => {
    if (!koFlashEl) return;
    koFlashEl.className = isGold ? 'is-gold' : 'is-active';
    koFlashTimer = 0.14;
  };

  // =========================================================================
  // 4. MATCH STATE, 2-BUTTON + 360° WASD CONTROLS & ONLINE WEBSOCKET
  // =========================================================================
  let localMatch = null;
  let renderSnap = null;
  let prevRenderSnap = null;
  let snapLerpT = 1;
  let resultShown = false;

  const hpTrail = [1, 1];
  const hpTrailHold = [0, 0];
  const lastComboShown = [0, 0];

  let ws = null;
  let roomCode = '';
  let mySide = 0;
  let lobbyPlayers = [null, null];
  let pingTimerId = null;
  let inputSendTimerId = null;
  let inputSeq = 0;
  let rttMs = 0;

  const keys = { fwd: false, back: false, left: false, right: false };
  const INPUT_BUFFER_MS = 150;
  const actionBuf = { item: null };
  let mashPending = false;
  const activeFlashUntil = new Map();

  const flashPill = (key, ms = 160) => {
    activeFlashUntil.set(key, performance.now() + ms);
  };

  const syncCtrlPills = (nowMs) => {
    const moving = keys.fwd || keys.back || keys.left || keys.right;
    for (const [k, el] of ctrlPillEls) {
      const active = (k === 'move' && moving) || (activeFlashUntil.get(k) || 0) > nowMs;
      el.classList.toggle('is-active', active);
    }
  };

  const getMoveAxes = () => ({
    moveF: (keys.fwd ? 1 : 0) - (keys.back ? 1 : 0),
    moveS: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
  });

  const sendOnlineInput = (action = null, slipDir = undefined, mash = false) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (!renderSnap || (renderSnap.phase !== 'fighting' && renderSnap.phase !== 'knockdown')) return;
    const { moveF, moveS } = getMoveAxes();
    inputSeq += 1;
    const payload = { type: 'input', seq: inputSeq, moveF, moveS, mash };
    if (action) payload.action = action;
    if (slipDir === -1 || slipDir === 0 || slipDir === 1) payload.slipDir = slipDir;
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // ignore
    }
  };

  const queueAction = (action, forcedSlipDir = undefined) => {
    AudioFX.unlock();
    let slipDir = forcedSlipDir;
    if (action === 'slip' && slipDir === undefined) {
      if (keys.left) slipDir = -1;
      else if (keys.right) slipDir = 1;
      else if (keys.back) slipDir = 0;
    }
    actionBuf.item = { action, slipDir, expiresAt: performance.now() + INPUT_BUFFER_MS };
    flashPill(action, 180);

    if (playMode === 'online' && ws && ws.readyState === WebSocket.OPEN) {
      sendOnlineInput(action, slipDir, false);
      actionBuf.item = null;
    }
  };

  const triggerMash = () => {
    AudioFX.unlock();
    mashPending = true;
    if (playMode === 'online' && ws && ws.readyState === WebSocket.OPEN) {
      sendOnlineInput(null, undefined, true);
    }
  };

  const buildLocalInput = () => {
    const { moveF, moveS } = getMoveAxes();
    const f = localMatch ? localMatch.fighters[0] : null;
    const nowMs = performance.now();
    let next = null;
    if (actionBuf.item && nowMs > actionBuf.item.expiresAt) actionBuf.item = null;
    if (actionBuf.item && (!f || Engine.canPerformAction(f, actionBuf.item.action))) {
      next = actionBuf.item;
      actionBuf.item = null;
    }
    const mash = mashPending;
    mashPending = false;
    return {
      moveF,
      moveS,
      action: next ? next.action : null,
      slipDir: next ? next.slipDir : undefined,
      mash,
    };
  };

  // =========================================================================
  // 5. COMBAT EVENT PROCESSOR (AUDIO + SWEAT/SPARKS + CAMERA + CALLOUTS)
  // =========================================================================
  const handleCombatEvents = (events) => {
    if (!events || events.length === 0) return;
    const viewerSide = playMode === 'online' ? mySide : 0;

    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      switch (ev.type) {
        case 'countdown':
          AudioFX.sfxCount(ev.value);
          showCallout(String(ev.value), 'gold', 0.85);
          break;
        case 'bell':
          AudioFX.sfxBell(1);
          showCallout(`ROUND ${ev.round} · FIGHT!`, 'gold', 1.15);
          excitement = Math.max(excitement, 0.55);
          break;
        case 'jab_throw':
          AudioFX.sfxWhiff(ev.hand === 'right');
          break;
        case 'slip':
          AudioFX.sfxWhiff(false);
          break;
        case 'hit': {
          const iLanded = ev.attacker === viewerSide;
          AudioFX.sfxPunchHit(ev.isCounter ? 1.35 : ev.hand === 'right' ? 1.05 : 0.72, ev.isCounter);
          if (iLanded) {
            Arena3D.spawnHitFx(
              fxPool,
              ev.x,
              1.48,
              ev.z,
              ev.hand === 'left' ? 1 : -1,
              ev.isCounter ? 'counter' : ev.jabStep === 3 ? 'cross' : 'jab',
              ev.isCounter ? 1.5 : ev.jabStep === 3 ? 1.25 : 1.0
            );
            Arena3D.addCameraShake(camState, ev.isCounter ? 0.56 : ev.jabStep === 3 ? 0.36 : 0.22, 0, 0.16);
            if (ev.isCounter) {
              Arena3D.triggerHitstop(camState, 0.065);
              triggerKoFlash(true);
              showCallout('COUNTER ×2!!', 'gold', 0.95);
              AudioFX.sfxCrowdSwell(0.75);
            } else if (ev.jabStep === 2) {
              showCallout('DOUBLE JAB!', 'gold', 0.55);
            } else if (ev.jabStep === 3) {
              showCallout('1-1-2 CROSS!!', 'gold', 0.72);
            }
          } else {
            // YOU got hit! Snap first-person camera + red hit flash!
            Arena3D.addCameraShake(camState, ev.isCounter ? 0.80 : 0.45, ev.hand === 'left' ? 1 : -1, -0.35);
            triggerVignette('is-hit', 0.30);
          }
          excitement = Math.min(1, excitement + (ev.isCounter ? 0.32 : 0.14));
          break;
        }
        case 'perfect_slip': {
          AudioFX.sfxPerfectSlip();
          Arena3D.triggerHitstop(camState, 0.055);
          if (ev.side === viewerSide) {
            triggerVignette('is-slip', 0.34);
            showCallout('PERFECT SLIP! COUNTER ×2', 'cyan', 1.05);
          } else {
            showCallout('OPPONENT SLIPPED!', 'amber', 0.75);
          }
          excitement = Math.min(1, excitement + 0.24);
          break;
        }
        case 'knockdown': {
          AudioFX.sfxKnockdown();
          AudioFX.sfxCrowdSwell(1.0);
          triggerKoFlash(false);
          Arena3D.addCameraShake(camState, 0.95, 0, -0.45);
          Arena3D.triggerHitstop(camState, 0.11);
          showCallout(ev.defender === viewerSide ? 'YOU ARE DOWN!' : 'KNOCKDOWN!!', 'red', 1.5);
          excitement = 1.0;
          break;
        }
        case 'count':
          AudioFX.sfxCount(ev.value);
          break;
        case 'get_up':
          AudioFX.sfxBell(1);
          showCallout(`UP AT ${ev.count}! FIGHT ON!`, 'gold', 1.1);
          break;
        case 'round_end':
          AudioFX.sfxBell(3);
          showCallout(`END OF ROUND ${ev.round}`, 'gold', 1.6);
          break;
        case 'ko':
          AudioFX.sfxBell(3);
          AudioFX.sfxCrowdSwell(1.0);
          triggerKoFlash(true);
          showCallout(ev.method === 'TKO' ? 'TKO!!' : 'KNOCKOUT!!', 'gold', 2.2);
          break;
        default:
          break;
      }
    }
  };

  // =========================================================================
  // 6. ONLINE LOBBY & MATCH LIFECYCLE
  // =========================================================================
  const closeOnlineSocket = () => {
    if (pingTimerId) { window.clearInterval(pingTimerId); pingTimerId = null; }
    if (inputSendTimerId) { window.clearInterval(inputSendTimerId); inputSendTimerId = null; }
    if (ws) {
      const sock = ws;
      ws = null;
      try { sock.close(1000, 'Leaving ring'); } catch { /* ignore */ }
    }
  };

  const renderLobbyUi = (statusText) => {
    if (lobbyCodeEl) lobbyCodeEl.textContent = roomCode || '----';
    const p0 = lobbyPlayers[0];
    const p1 = lobbyPlayers[1];

    if (lobbyP1NameEl) lobbyP1NameEl.textContent = p0 ? p0.name : 'WAITING…';
    if (lobbyP1MetaEl) lobbyP1MetaEl.textContent = p0 ? p0.kit.toUpperCase() : 'RED CORNER';
    if (lobbyP1ReadyEl) {
      lobbyP1ReadyEl.textContent = p0 ? (p0.ready ? 'READY ✓' : 'NOT READY') : 'EMPTY';
      lobbyP1ReadyEl.classList.toggle('is-ready', Boolean(p0 && p0.ready));
    }
    if (lobbyP2NameEl) lobbyP2NameEl.textContent = p1 ? p1.name : 'WAITING FOR FRIEND…';
    if (lobbyP2MetaEl) lobbyP2MetaEl.textContent = p1 ? p1.kit.toUpperCase() : 'SHARE INVITE LINK';
    if (lobbyP2ReadyEl) {
      lobbyP2ReadyEl.textContent = p1 ? (p1.ready ? 'READY ✓' : 'NOT READY') : 'EMPTY';
      lobbyP2ReadyEl.classList.toggle('is-ready', Boolean(p1 && p1.ready));
    }

    const bothHere = Boolean(p0 && p1);
    const me = lobbyPlayers[mySide];
    const opp = lobbyPlayers[mySide === 0 ? 1 : 0];
    if (me) Arena3D.applyFirstPersonKit(fpGloves, me.kit);
    if (opp) Arena3D.applyBoxerLook(oppRig, 'technician', opp.kit);

    if (btnLobbyReady) {
      btnLobbyReady.disabled = !bothHere;
      btnLobbyReady.textContent = me && me.ready ? 'CANCEL READY' : 'READY UP';
    }
    if (lobbyStatusEl) {
      lobbyStatusEl.textContent =
        statusText ||
        (bothHere
          ? 'BOTH BOXERS IN THE RING — HIT READY UP!'
          : 'SEND THE INVITE LINK TO YOUR FRIEND!');
    }
  };

  const connectOnlineRoom = (code, role, playerName) => {
    closeOnlineSocket();
    playMode = 'online';
    roomCode = code.toUpperCase();
    lobbyPlayers = [null, null];
    if (lobbyErrorEl) lobbyErrorEl.textContent = '';
    setUiMode('lobby');
    renderLobbyUi('CONNECTING TO PRIVATE RING…');

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const qs = new URLSearchParams({ role, name: playerName, kit: selectedKit });
    const wsUrl = `${proto}//${window.location.host}/api/rooms/${encodeURIComponent(roomCode)}/ws?${qs.toString()}`;
    const socket = new WebSocket(wsUrl);
    ws = socket;

    socket.onopen = () => {
      pingTimerId = window.setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping', t: Date.now() }));
        }
      }, 2500);
      inputSendTimerId = window.setInterval(() => {
        if (uiMode === 'fighting' && playMode === 'online') {
          sendOnlineInput(null, undefined, false);
        }
      }, 33);
    };

    socket.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch { return; }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'welcome') {
        mySide = msg.side;
        lobbyPlayers = msg.players || [null, null];
        renderSnap = msg.snapshot || null;
        prevRenderSnap = renderSnap;
        renderLobbyUi();
      } else if (msg.type === 'room_state') {
        lobbyPlayers = msg.players || lobbyPlayers;
        if (uiMode === 'lobby') {
          renderLobbyUi(msg.reason ? msg.reason.toUpperCase() : undefined);
        } else if (uiMode === 'gameover') {
          const p0r = lobbyPlayers[0]?.rematch;
          const p1r = lobbyPlayers[1]?.rematch;
          if (goRematchStatusEl && (p0r || p1r)) {
            goRematchStatusEl.textContent =
              (mySide === 0 ? p0r : p1r)
                ? 'REMATCH REQUESTED — WAITING FOR FRIEND…'
                : 'YOUR FRIEND WANTS A REMATCH! CLICK REMATCH!';
          }
        }
      } else if (msg.type === 'match_start') {
        lobbyPlayers = msg.players || lobbyPlayers;
        renderSnap = msg.match;
        prevRenderSnap = msg.match;
        snapLerpT = 1;
        startFightUi('online', msg.match);
      } else if (msg.type === 'snapshot') {
        prevRenderSnap = renderSnap || msg.state;
        renderSnap = msg.state;
        snapLerpT = 0;
        if (msg.events && msg.events.length > 0) handleCombatEvents(msg.events);
        if (msg.state.phase === 'finished' && !resultShown) showGameOver(msg.state);
      } else if (msg.type === 'pong') {
        rttMs = Math.max(1, Math.round(Date.now() - Number(msg.t || Date.now())));
        if (hudPingEl) {
          hudPingEl.hidden = false;
          hudPingEl.textContent = `${rttMs} ms`;
        }
      } else if (msg.type === 'error') {
        if (msg.code === 'ROOM_FULL') {
          closeOnlineSocket();
          setUiMode('menu');
          showMenuError('That ring already has 2 boxers! Create a new ring.');
        } else if (lobbyErrorEl) {
          lobbyErrorEl.textContent = msg.message || 'Ring connection error.';
        }
      }
    };

    socket.onclose = () => {
      if (ws === socket) closeOnlineSocket();
    };
  };

  const startFightUi = (mode, snap) => {
    playMode = mode;
    resultShown = false;
    hpTrail[0] = 1; hpTrail[1] = 1;
    hpTrailHold[0] = 0; hpTrailHold[1] = 0;
    lastComboShown[0] = 0; lastComboShown[1] = 0;
    actionBuf.item = null;
    mashPending = false;
    excitement = 0.4;

    if (p1ComboEl) p1ComboEl.hidden = true;
    if (p2ComboEl) p2ComboEl.hidden = true;
    if (hudPingEl) hudPingEl.hidden = mode !== 'online';
    if (kdOverlayEl) kdOverlayEl.hidden = true;

    const viewerSide = mode === 'online' ? mySide : 0;
    const me = snap.fighters[viewerSide];
    const opp = snap.fighters[viewerSide === 0 ? 1 : 0];

    Arena3D.applyFirstPersonKit(fpGloves, me.kit);
    Arena3D.applyBoxerLook(oppRig, 'technician', opp.kit);
    if (p1NameEl) p1NameEl.textContent = me.name;
    if (p2NameEl) p2NameEl.textContent = opp.name;

    // CRITICAL FIX: Blur any focused button so pressing Space to Slip NEVER clicks FIGHT BOT / EXIT!
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }

    setUiMode('fighting');
  };

  const startBotFight = () => {
    const playerName = getValidatedName();
    if (!playerName) return;
    AudioFX.unlock();
    closeOnlineSocket();
    mySide = 0;

    const oppKit = selectedKit === 'cobalt' ? 'gold' : 'cobalt';
    const oppName = botDifficulty === 'hard' ? 'PRO BOT' : botDifficulty === 'easy' ? 'ROOKIE BOT' : 'RIVAL BOT';

    localMatch = Engine.createMatch(
      { name: playerName, kit: selectedKit, isBot: false },
      { name: oppName, kit: oppKit, isBot: true },
      { startPhase: 'countdown' }
    );
    renderSnap = Engine.serializeMatch(localMatch);
    prevRenderSnap = renderSnap;
    snapLerpT = 1;
    startFightUi('bot', renderSnap);
  };

  const showGameOver = (snap) => {
    resultShown = true;
    if (kdOverlayEl) kdOverlayEl.hidden = true;
    const res = snap.result;
    if (!res) return;

    const viewerSide = playMode === 'online' ? mySide : 0;
    const meIdx = viewerSide;
    const oppIdx = viewerSide === 0 ? 1 : 0;
    const me = snap.fighters[meIdx];
    const opp = snap.fighters[oppIdx];

    if (goMethodEl) {
      goMethodEl.textContent =
        res.method === 'KO' ? 'KNOCKOUT' : res.method === 'TKO' ? 'TKO' : res.method === 'DECISION' ? 'DECISION' : 'DRAW';
    }
    if (res.winner === null) {
      if (goWinnerCornerEl) goWinnerCornerEl.textContent = 'EVEN FIGHT';
      if (goWinnerEl) goWinnerEl.textContent = 'DRAW';
    } else {
      const winner = snap.fighters[res.winner];
      if (goWinnerCornerEl) goWinnerCornerEl.textContent = res.winner === viewerSide ? 'VICTORY!' : 'DEFEAT';
      if (goWinnerEl) goWinnerEl.textContent = winner.name;
    }

    const secs = Math.round(res.timeInRound || 0);
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    if (goSubtitleEl) goSubtitleEl.textContent = `ROUND ${res.round} · ${m}:${s < 10 ? '0' : ''}${s}`;

    if (scP1HeadEl) scP1HeadEl.textContent = me.name;
    if (scP2HeadEl) scP2HeadEl.textContent = opp.name;
    for (let r = 1; r <= 3; r += 1) {
      const rd = snap.rounds[r - 1];
      const e1 = document.getElementById(`sc-r${r}-p1`);
      const e2 = document.getElementById(`sc-r${r}-p2`);
      if (e1) e1.textContent = rd ? String(rd.score[meIdx]) : '-';
      if (e2) e2.textContent = rd ? String(rd.score[oppIdx]) : '-';
    }
    if (scTotalP1El) scTotalP1El.textContent = String(res.scores[meIdx]);
    if (scTotalP2El) scTotalP2El.textContent = String(res.scores[oppIdx]);

    if (statP1PunchesEl) statP1PunchesEl.textContent = `${me.stats.landed}/${me.stats.thrown}`;
    if (statP2PunchesEl) statP2PunchesEl.textContent = `${opp.stats.landed}/${opp.stats.thrown}`;
    if (statP1CountersEl) statP1CountersEl.textContent = String(me.stats.perfectSlips);
    if (statP2CountersEl) statP2CountersEl.textContent = String(opp.stats.perfectSlips);
    if (statP1KdsEl) statP1KdsEl.textContent = String(me.stats.knockdownsScored);
    if (statP2KdsEl) statP2KdsEl.textContent = String(opp.stats.knockdownsScored);
    if (goRematchStatusEl) goRematchStatusEl.textContent = '';

    window.setTimeout(() => {
      if (uiMode === 'fighting') setUiMode('gameover');
    }, 1000);
  };

  // =========================================================================
  // 7. BUTTON, KEYBOARD, MOUSE & TOUCH BINDINGS
  // =========================================================================
  if (btnCreateRing) {
    btnCreateRing.addEventListener('click', async () => {
      const name = getValidatedName();
      if (!name) return;
      AudioFX.unlock();
      btnCreateRing.disabled = true;
      try {
        const res = await fetch('/api/rooms', { method: 'POST' });
        const data = await res.json();
        if (!res.ok || !data.code) throw new Error('Could not create ring.');
        connectOnlineRoom(data.code, 'host', name);
      } catch (err) {
        showMenuError(err instanceof Error ? err.message : 'Network error.');
      } finally {
        btnCreateRing.disabled = false;
      }
    });
  }

  if (btnJoinRing) {
    btnJoinRing.addEventListener('click', () => {
      const name = getValidatedName();
      if (!name) return;
      const code = String(joinCodeInput ? joinCodeInput.value : '').trim().toUpperCase();
      if (!/^[A-Z0-9]{4}$/.test(code)) {
        showMenuError('Enter the 4-letter Ring Code from your friend.');
        if (joinCodeInput) joinCodeInput.focus();
        return;
      }
      AudioFX.unlock();
      connectOnlineRoom(code, 'guest', name);
    });
  }

  if (btnFightAi) btnFightAi.addEventListener('click', startBotFight);

  if (fighterNameInput) {
    fighterNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const code = String(joinCodeInput ? joinCodeInput.value : '').trim().toUpperCase();
        if (/^[A-Z0-9]{4}$/.test(code) && btnJoinRing) btnJoinRing.click();
        else startBotFight();
      }
    });
  }
  if (joinCodeInput) {
    joinCodeInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && btnJoinRing) {
        e.preventDefault();
        btnJoinRing.click();
      }
    });
  }

  if (btnCopyLink) {
    btnCopyLink.addEventListener('click', async () => {
      const inviteUrl = `${window.location.origin}/?room=${encodeURIComponent(roomCode)}`;
      try {
        await navigator.clipboard.writeText(inviteUrl);
        btnCopyLink.textContent = 'INVITE LINK COPIED ✓';
        btnCopyLink.classList.add('is-copied');
        window.setTimeout(() => {
          btnCopyLink.textContent = 'COPY INVITE LINK';
          btnCopyLink.classList.remove('is-copied');
        }, 2000);
      } catch {
        if (lobbyErrorEl) lobbyErrorEl.textContent = `Share: ${inviteUrl}`;
      }
    });
  }

  if (btnLobbyReady) {
    btnLobbyReady.addEventListener('click', () => {
      AudioFX.unlock();
      if (ws && ws.readyState === WebSocket.OPEN) {
        const me = lobbyPlayers[mySide];
        ws.send(JSON.stringify({ type: 'ready', ready: !(me && me.ready) }));
      }
    });
  }

  const returnToMenu = () => {
    closeOnlineSocket();
    localMatch = null;
    renderSnap = null;
    prevRenderSnap = null;
    resultShown = false;
    if (kdOverlayEl) kdOverlayEl.hidden = true;
    setUiMode('menu');
    syncCustomizationUi();
  };

  if (btnLobbyLeave) btnLobbyLeave.addEventListener('click', returnToMenu);
  if (btnHudExit) btnHudExit.addEventListener('click', returnToMenu);
  if (btnMenu) btnMenu.addEventListener('click', returnToMenu);
  if (btnRematch) {
    btnRematch.addEventListener('click', () => {
      AudioFX.unlock();
      if (playMode === 'online') {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'rematch', rematch: true }));
          if (goRematchStatusEl) goRematchStatusEl.textContent = 'REMATCH REQUESTED — WAITING FOR FRIEND…';
        }
      } else {
        startBotFight();
      }
    });
  }

  if (kdOverlayEl) {
    kdOverlayEl.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      if (!renderSnap || renderSnap.phase !== 'knockdown') return;
      const viewerSide = playMode === 'online' ? mySide : 0;
      if (renderSnap.kdSide === viewerSide) triggerMash();
    });
  }

  // Ultra-Simple Keyboard Controls: WASD (Move) + J (Jab) + Space/Shift/Q/E (Slip)
  window.addEventListener('keydown', (ev) => {
    if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
    if (uiMode !== 'fighting') return;

    const isKd = renderSnap && renderSnap.phase === 'knockdown';
    const viewerSide = playMode === 'online' ? mySide : 0;

    if (ev.code === 'KeyW' || ev.code === 'ArrowUp') { keys.fwd = true; ev.preventDefault(); }
    else if (ev.code === 'KeyS' || ev.code === 'ArrowDown') { keys.back = true; ev.preventDefault(); }
    else if (ev.code === 'KeyA' || ev.code === 'ArrowLeft') { keys.left = true; ev.preventDefault(); }
    else if (ev.code === 'KeyD' || ev.code === 'ArrowRight') { keys.right = true; ev.preventDefault(); }
    else if ((ev.code === 'KeyJ' || ev.code === 'KeyK') && !ev.repeat) {
      ev.preventDefault();
      if (isKd && renderSnap.kdSide === viewerSide) triggerMash();
      else queueAction('jab');
    } else if ((ev.code === 'Space' || ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') && !ev.repeat) {
      ev.preventDefault();
      if (isKd && renderSnap.kdSide === viewerSide) triggerMash();
      else queueAction('slip');
    } else if (ev.code === 'KeyQ' && !ev.repeat) {
      ev.preventDefault();
      queueAction('slip', -1);
    } else if (ev.code === 'KeyE' && !ev.repeat) {
      ev.preventDefault();
      queueAction('slip', 1);
    }
  });

  window.addEventListener('keyup', (ev) => {
    // CRITICAL FIX: Prevent Space keyup from clicking any focused button while fighting!
    if (ev.code === 'Space' && uiMode === 'fighting') {
      ev.preventDefault();
    }
    if (ev.code === 'KeyW' || ev.code === 'ArrowUp') keys.fwd = false;
    else if (ev.code === 'KeyS' || ev.code === 'ArrowDown') keys.back = false;
    else if (ev.code === 'KeyA' || ev.code === 'ArrowLeft') keys.left = false;
    else if (ev.code === 'KeyD' || ev.code === 'ArrowRight') keys.right = false;
  });

  window.addEventListener('blur', () => {
    keys.fwd = keys.back = keys.left = keys.right = false;
  });

  // Super Intuitive 2-Button Mouse Controls: Left-Click = JAB, Right-Click = SLIP!
  const isUiTarget = (t) => !t || !t.closest ? false : !!t.closest('button, input, a, label, .hud-center-meta, .touch-controls, .kd-overlay');
  window.addEventListener('contextmenu', (ev) => {
    if (uiMode === 'fighting' && !isUiTarget(ev.target)) ev.preventDefault();
  });
  window.addEventListener('mousedown', (ev) => {
    if (uiMode !== 'fighting' || isUiTarget(ev.target) || !renderSnap) return;
    const viewerSide = playMode === 'online' ? mySide : 0;
    if (renderSnap.phase === 'knockdown') {
      if ((ev.button === 0 || ev.button === 2) && renderSnap.kdSide === viewerSide) {
        ev.preventDefault();
        triggerMash();
      }
      return;
    }
    if (renderSnap.phase !== 'fighting') return;
    if (ev.button === 0) {
      ev.preventDefault();
      queueAction('jab');
    } else if (ev.button === 2) {
      ev.preventDefault();
      queueAction('slip');
    }
  });

  // Touch Controls (4-Way Move + JAB + SLIP)
  for (let i = 0; i < touchBtnEls.length; i += 1) {
    const btn = touchBtnEls[i];
    const act = btn.getAttribute('data-touch');
    btn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      AudioFX.unlock();
      if (act === 'fwd') keys.fwd = true;
      else if (act === 'back') keys.back = true;
      else if (act === 'left') keys.left = true;
      else if (act === 'right') keys.right = true;
      else if (renderSnap && renderSnap.phase === 'knockdown') triggerMash();
      else if (act === 'jab' || act === 'slip') queueAction(act);
    });
    const rel = () => {
      if (act === 'fwd') keys.fwd = false;
      else if (act === 'back') keys.back = false;
      else if (act === 'left') keys.left = false;
      else if (act === 'right') keys.right = false;
    };
    btn.addEventListener('pointerup', rel);
    btn.addEventListener('pointerleave', rel);
    btn.addEventListener('pointercancel', rel);
  }

  // =========================================================================
  // 8. HUD SYNC & POSE ADAPTER
  // =========================================================================
  const setKdPips = (container, count) => {
    if (!container) return;
    for (let i = 0; i < container.children.length; i += 1) {
      container.children[i].classList.toggle('is-down', i < count);
    }
  };

  const updateHud = (snap, dt) => {
    const viewerSide = playMode === 'online' ? mySide : 0;
    const pair = [snap.fighters[viewerSide], snap.fighters[viewerSide === 0 ? 1 : 0]];

    for (let i = 0; i < 2; i += 1) {
      const f = pair[i];
      const hpNorm = Math.max(0, Math.min(1, f.hp / Math.max(1, f.maxHp)));
      if (hpNorm < hpTrail[i] - 0.004) {
        if (hpTrailHold[i] <= 0) hpTrailHold[i] = 0.25;
      } else if (hpNorm > hpTrail[i]) {
        hpTrail[i] = hpNorm;
        hpTrailHold[i] = 0;
      }
      if (hpTrailHold[i] > 0) hpTrailHold[i] -= dt;
      else hpTrail[i] = Math.max(hpNorm, hpTrail[i] - dt * 0.62);

      const stamNorm = Math.max(0, Math.min(1, f.stamina / Math.max(1, f.maxStamina)));
      if (i === 0) {
        if (p1HpFillEl) { p1HpFillEl.style.transform = `scaleX(${hpNorm.toFixed(4)})`; p1HpFillEl.classList.toggle('is-low', hpNorm <= 0.25); }
        if (p1HpTrailEl) p1HpTrailEl.style.transform = `scaleX(${hpTrail[0].toFixed(4)})`;
        if (p1StamFillEl) p1StamFillEl.style.transform = `scaleX(${stamNorm.toFixed(4)})`;
        setKdPips(p1KdsEl, f.roundKnockdowns);
        if (p1StatusEl) {
          p1StatusEl.dataset.state = f.counterWindowTimer > 0 ? 'counter' : '';
          p1StatusEl.textContent = f.counterWindowTimer > 0 ? 'COUNTER ×2' : '';
        }
      } else {
        if (p2HpFillEl) { p2HpFillEl.style.transform = `scaleX(${hpNorm.toFixed(4)})`; p2HpFillEl.classList.toggle('is-low', hpNorm <= 0.25); }
        if (p2HpTrailEl) p2HpTrailEl.style.transform = `scaleX(${hpTrail[1].toFixed(4)})`;
        if (p2StamFillEl) p2StamFillEl.style.transform = `scaleX(${stamNorm.toFixed(4)})`;
        setKdPips(p2KdsEl, f.roundKnockdowns);
        if (p2StatusEl) {
          p2StatusEl.dataset.state = f.counterWindowTimer > 0 ? 'counter' : '';
          p2StatusEl.textContent = f.counterWindowTimer > 0 ? 'COUNTER ×2' : '';
        }
      }

      const comboEl = i === 0 ? p1ComboEl : p2ComboEl;
      const comboNumEl = i === 0 ? p1ComboNumEl : p2ComboNumEl;
      if (comboEl && comboNumEl) {
        const show = f.comboCount >= 2;
        comboEl.hidden = !show;
        if (show && f.comboCount !== lastComboShown[i]) {
          comboNumEl.textContent = `×${f.comboCount}`;
          comboEl.style.animation = 'none';
          void comboEl.offsetWidth;
          comboEl.style.animation = '';
        }
        lastComboShown[i] = f.comboCount;
      }
    }

    // Reticle range & Counter ×2 glow
    if (fpReticleEl) {
      const dist = Math.hypot(pair[1].x - pair[0].x, pair[1].z - pair[0].z);
      fpReticleEl.classList.toggle('is-in-range', dist <= 2.55 && snap.phase === 'fighting');
      fpReticleEl.classList.toggle('is-counter', pair[0].counterWindowTimer > 0);
    }

    if (hudRoundEl) {
      hudRoundEl.textContent = snap.phase === 'round_break' ? `REST · RD ${snap.round}` : `ROUND ${snap.round} / ${snap.totalRounds}`;
    }
    if (hudClockEl) {
      const secs = Math.ceil(snap.phase === 'round_break' ? snap.phaseTimer : snap.roundTime);
      const mins = Math.floor(secs / 60);
      const rem = secs % 60;
      hudClockEl.textContent = `${mins}:${rem < 10 ? '0' : ''}${rem}`;
    }

    if (kdOverlayEl) {
      const showKd = snap.phase === 'knockdown';
      kdOverlayEl.hidden = !showKd;
      if (showKd && snap.kdSide !== null) {
        const downed = snap.fighters[snap.kdSide];
        if (kdLabelEl) kdLabelEl.textContent = `${downed.name} IS DOWN!`;
        if (kdNumberEl) kdNumberEl.textContent = String(Math.max(1, snap.kdCount));
        if (kdBarFillEl) kdBarFillEl.style.transform = `scaleX(${Math.max(0, Math.min(1, snap.kdProgress)).toFixed(4)})`;
        if (kdPromptEl) {
          kdPromptEl.textContent =
            snap.kdSide === viewerSide
              ? 'MASH SPACE / CLICK TO GET UP!'
              : `${downed.name} TRYING TO BEAT THE COUNT…`;
        }
      }
    }
  };

  const mePose = {
    x: 0, z: 1.45, vx: 0, vz: 0, yaw: Math.PI, action: 'idle', actionTime: 0, actionDur: 0.34,
    hand: 'left', slipDir: 0, counterWindow: 0, knockedDown: false, kdProgress: 0,
  };
  const oppPose = {
    x: 0, z: -1.45, vx: 0, vz: 0, yaw: 0, action: 'idle', actionTime: 0, actionDur: 0.34,
    hand: 'left', slipDir: 0, hitFlash: 0, counterWindow: 0, knockedDown: false, kdProgress: 0,
    shadowbox: true,
  };

  const lerpAngle = (a, b, t) => {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  };

  const syncPose = (out, cur, prev, alpha, isDowned, kdProgress, isWinner) => {
    out.x = prev ? prev.x + (cur.x - prev.x) * alpha : cur.x;
    out.z = prev ? prev.z + (cur.z - prev.z) * alpha : cur.z;
    out.vx = prev ? prev.vx + (cur.vx - prev.vx) * alpha : cur.vx;
    out.vz = prev ? prev.vz + (cur.vz - prev.vz) * alpha : cur.vz;
    out.yaw = prev ? lerpAngle(prev.yaw, cur.yaw, alpha) : cur.yaw;
    out.action = isWinner ? 'victory' : cur.action === 'down' ? 'down' : cur.action;
    const sameAct = prev && prev.action === cur.action && cur.actionTimer >= prev.actionTimer;
    out.actionTime = sameAct ? prev.actionTimer + (cur.actionTimer - prev.actionTimer) * alpha : cur.actionTimer;
    out.actionDur = Math.max(0.06, cur.actionDuration || 0.34);
    out.hand = cur.hand;
    out.slipDir = cur.slipDir;
    out.hitFlash = Math.min(1, cur.flashTimer * 4);
    out.counterWindow = cur.counterWindowTimer > 0 ? 1 : 0;
    out.knockedDown = isDowned || cur.action === 'down';
    out.kdProgress = isDowned ? kdProgress : 0;
    out.shadowbox = false;
  };

  // =========================================================================
  // 9. BOOT & 60/120Hz MAIN LOOP
  // =========================================================================
  let bootElapsed = 0;
  let bootDone = false;
  const finishBoot = () => {
    if (bootDone) return;
    bootDone = true;
    if (bootScreenEl) bootScreenEl.classList.add('is-ready', 'is-opening');
    setUiMode('menu');
    window.setTimeout(() => {
      if (bootScreenEl) bootScreenEl.hidden = true;
      if (fighterNameInput && !fighterNameInput.value.trim() && uiMode === 'menu') {
        fighterNameInput.focus();
      }
    }, 620);
  };

  let simAccum = 0;
  const FIXED_DT = 1 / 60;
  let lastTs = performance.now();

  const loop = (now) => {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    const nowSec = now * 0.001;

    if (!bootDone) {
      bootElapsed += rawDt;
      if (bootStatusEl) bootStatusEl.textContent = bootElapsed < 0.7 ? 'LACING UP GLOVES…' : 'STEPPING INTO THE RING';
      if (bootElapsed >= 1.15) finishBoot();
    }

    if (calloutTimer > 0) {
      calloutTimer -= rawDt;
      if (calloutTimer <= 0 && hudCalloutEl) hudCalloutEl.classList.remove('is-visible');
    }
    if (vignetteTimer > 0) {
      vignetteTimer -= rawDt;
      if (vignetteTimer <= 0 && vignetteEl) vignetteEl.className = '';
    }
    if (koFlashTimer > 0) {
      koFlashTimer -= rawDt;
      if (koFlashTimer <= 0 && koFlashEl) koFlashEl.className = '';
    }
    excitement = Math.max(0.22, excitement - rawDt * 0.14);

    if (playMode === 'bot' && localMatch && uiMode === 'fighting') {
      simAccum += rawDt;
      let steps = 0;
      while (simAccum >= FIXED_DT && steps < 4) {
        const in0 = buildLocalInput();
        const in1 = Engine.computeBotInput(localMatch, 1, botDifficulty, Math.random);
        const res = Engine.stepMatch(localMatch, [in0, in1], FIXED_DT);
        prevRenderSnap = renderSnap;
        renderSnap = Engine.serializeMatch(localMatch);
        if (res.events.length > 0) handleCombatEvents(res.events);
        if (localMatch.phase === 'finished' && !resultShown) showGameOver(renderSnap);
        simAccum -= FIXED_DT;
        steps += 1;
      }
      if (steps === 4) simAccum = 0;
      snapLerpT = Math.max(0, Math.min(1, simAccum / FIXED_DT));
    } else if (playMode === 'online' && renderSnap) {
      snapLerpT = Math.min(1, snapLerpT + rawDt / 0.033);
    }

    if (uiMode === 'fighting') syncCtrlPills(now);

    let visDt = rawDt;
    if (camState.hitstopTimer > 0) {
      camState.hitstopTimer = Math.max(0, camState.hitstopTimer - rawDt);
      visDt = rawDt * 0.06;
    }

    let camMode = 'menu';
    if (uiMode === 'menu' || uiMode === 'boot' || uiMode === 'lobby') {
      mePose.x = 0; mePose.z = 1.65; mePose.vx = 0; mePose.vz = 0; mePose.action = 'idle'; mePose.knockedDown = false; mePose.counterWindow = 0;
      oppPose.x = -0.35; oppPose.z = -1.15; oppPose.vx = 0; oppPose.vz = 0; oppPose.yaw = 0.28; oppPose.action = 'idle'; oppPose.knockedDown = false; oppPose.hitFlash = 0; oppPose.counterWindow = 0;
      oppPose.shadowbox = uiMode === 'menu' || uiMode === 'boot';
      camMode = uiMode === 'lobby' ? 'lobby' : 'menu';
    } else if (renderSnap) {
      const viewerSide = playMode === 'online' ? mySide : 0;
      const oppSide = viewerSide === 0 ? 1 : 0;
      const winner = renderSnap.result ? renderSnap.result.winner : null;

      syncPose(
        mePose,
        renderSnap.fighters[viewerSide],
        prevRenderSnap ? prevRenderSnap.fighters[viewerSide] : null,
        snapLerpT,
        renderSnap.phase === 'knockdown' && renderSnap.kdSide === viewerSide,
        renderSnap.kdProgress,
        renderSnap.phase === 'finished' && winner === viewerSide
      );
      syncPose(
        oppPose,
        renderSnap.fighters[oppSide],
        prevRenderSnap ? prevRenderSnap.fighters[oppSide] : null,
        snapLerpT,
        renderSnap.phase === 'knockdown' && renderSnap.kdSide === oppSide,
        renderSnap.kdProgress,
        renderSnap.phase === 'finished' && winner === oppSide
      );
      updateHud(renderSnap, rawDt);
      camMode = 'fight';
    }

    Arena3D.updateBoxerPose(oppRig, oppPose, visDt, nowSec, camera);
    Arena3D.updateCamera(camera, camState, mePose, oppPose, camMode, rawDt, nowSec);
    Arena3D.updateFirstPersonGloves(fpGloves, mePose, camMode, visDt, nowSec);
    arena.updateArena(arena, rawDt, nowSec, excitement);
    Arena3D.updateHitFx(fxPool, visDt, camera);

    pipeline.composer.render();
    window.requestAnimationFrame(loop);
  };

  window.requestAnimationFrame(loop);
})();
