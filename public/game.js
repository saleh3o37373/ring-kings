/* ============================================================================
   RING KINGS — Main 3D Client Orchestrator
   Unifies Three.js 3D Arena + Articulated Boxers + Shared Boxing Engine +
   Cloudflare Durable Object 1v1 WebSocket Netcode + Broadcast HUD & Audio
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
  // 1. DOM REFERENCES & PERSISTED PROFILE
  // =========================================================================
  const bodyEl = document.body;
  const vignetteEl = document.getElementById('impact-vignette');
  const koFlashEl = document.getElementById('ko-flash');

  const bootScreenEl = document.getElementById('boot-screen');
  const bootStatusEl = document.getElementById('boot-status');

  const fighterCardEl = document.getElementById('fighter-card');
  const archTraitEl = document.getElementById('arch-trait');
  const archNameEl = document.getElementById('arch-name');
  const archDescEl = document.getElementById('arch-desc');
  const statPowerValEl = document.getElementById('stat-power-val');
  const statSpeedValEl = document.getElementById('stat-speed-val');
  const statChinValEl = document.getElementById('stat-chin-val');
  const kitNameEl = document.getElementById('kit-name');
  const onlineHeroCardEl = document.getElementById('online-hero-card');
  const inviteBannerEl = document.getElementById('invite-banner');
  const archTabEls = Array.from(document.querySelectorAll('.arch-tab[data-archetype]'));
  const kitOrbEls = Array.from(document.querySelectorAll('.kit-orb[data-kit]'));
  const diffPillEls = Array.from(document.querySelectorAll('.diff-pill[data-difficulty]'));
  const sfxToggleEls = Array.from(document.querySelectorAll('.js-sfx-toggle'));

  const fighterNameInput = document.getElementById('fighter-name');
  const joinCodeInput = document.getElementById('join-code');
  const menuErrorEl = document.getElementById('menu-error');
  const btnCreateRing = document.getElementById('btn-create-ring');
  const btnJoinRing = document.getElementById('btn-join-ring');
  const btnFightAi = document.getElementById('btn-fight-ai');
  const btnLocal2p = document.getElementById('btn-local-2p');
  const btnControlsMenu = document.getElementById('btn-controls-menu');
  const btnControlsHud = document.getElementById('btn-controls-hud');
  const btnControlsClose = document.getElementById('btn-controls-close');
  const controlsModalEl = document.getElementById('controls-modal');
  const p1ComboEl = document.getElementById('p1-combo');
  const p1ComboNumEl = document.getElementById('p1-combo-num');
  const p2ComboEl = document.getElementById('p2-combo');
  const p2ComboNumEl = document.getElementById('p2-combo-num');
  const ctrlPillEls = new Map(
    Array.from(document.querySelectorAll('#controls-p1 .ctrl-item[data-key]')).map((el) => [
      el.getAttribute('data-key'),
      el,
    ])
  );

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

  const fightHudEl = document.getElementById('fight-hud');
  const p1NameEl = document.getElementById('p1-name');
  const p1ArchEl = document.getElementById('p1-arch');
  const p1StatusEl = document.getElementById('p1-status');
  const p1KdsEl = document.getElementById('p1-kds');
  const p1HpTrailEl = document.getElementById('p1-hp-trail');
  const p1HpFillEl = document.getElementById('p1-hp-fill');
  const p1StamFillEl = document.getElementById('p1-stam-fill');
  const p1GuardFillEl = document.getElementById('p1-guard-fill');

  const p2NameEl = document.getElementById('p2-name');
  const p2ArchEl = document.getElementById('p2-arch');
  const p2StatusEl = document.getElementById('p2-status');
  const p2KdsEl = document.getElementById('p2-kds');
  const p2HpTrailEl = document.getElementById('p2-hp-trail');
  const p2HpFillEl = document.getElementById('p2-hp-fill');
  const p2StamFillEl = document.getElementById('p2-stam-fill');
  const p2GuardFillEl = document.getElementById('p2-guard-fill');

  const hudRoundEl = document.getElementById('hud-round');
  const hudClockEl = document.getElementById('hud-clock');
  const hudPingEl = document.getElementById('hud-ping');
  const btnHudExit = document.getElementById('btn-hud-exit');
  const hudCalloutEl = document.getElementById('hud-callout');
  const controlsP2El = document.getElementById('controls-p2');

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

  const touchBtnEls = Array.from(document.querySelectorAll('.touch-btn[data-touch]'));

  const ARCH_COPY = {
    technician: {
      name: 'THE TECHNICIAN',
      trait: 'SLIP + COUNTER',
      desc: 'Balanced precision and crisp combinations.',
      stats: [86, 92, 88],
    },
    slugger: {
      name: 'THE SLUGGER',
      trait: '1.18× KO POWER',
      desc: 'Devastating knockout power in both hands.',
      stats: [99, 78, 90],
    },
    phantom: {
      name: 'THE PHANTOM',
      trait: '+20% SLIP WINDOW',
      desc: 'Lightning footwork with extended evasion.',
      stats: [80, 99, 82],
    },
    ironchin: {
      name: 'IRON CHIN',
      trait: '1.2× GUARD',
      desc: 'Fortress chin and reinforced high guard.',
      stats: [88, 80, 99],
    },
  };

  let uiMode = 'boot'; // 'boot' | 'menu' | 'lobby' | 'fighting' | 'gameover'
  let playMode = 'ai'; // 'ai' | 'local' | 'online'
  let selectedArchetype = 'technician';
  let selectedKit = 'crimson';
  let aiDifficulty = 'contender';

  try {
    const savedName = window.localStorage.getItem('rk_name');
    if (savedName && fighterNameInput) fighterNameInput.value = savedName;
    const savedArch = window.localStorage.getItem('rk_arch');
    if (savedArch && ARCH_COPY[savedArch]) selectedArchetype = savedArch;
    const savedKit = window.localStorage.getItem('rk_kit');
    if (savedKit && Arena3D.KITS[savedKit]) selectedKit = savedKit;
    const savedDiff = window.localStorage.getItem('rk_diff');
    if (savedDiff && ['rookie', 'contender', 'champion'].includes(savedDiff)) {
      aiDifficulty = savedDiff;
    }
  } catch {
    // ignore storage errors
  }

  // Auto-fill 4-character invite code from ?room=XXXX query param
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
  // 2. THREE.JS SCENE, ARENA, ARTICULATED BOXERS & IMPACT FX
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
  const camera = new THREE.PerspectiveCamera(42, initW / initH, 0.15, 110);
  const pipeline = Arena3D.createPostPipeline(renderer, scene, camera);
  const arena = Arena3D.buildArena(scene, renderer);
  const fxPool = Arena3D.createHitFxPool(scene);
  const camState = Arena3D.createCameraState();

  const boxerP1 = Arena3D.createBoxerRig(-1, selectedArchetype, selectedKit);
  const boxerP2 = Arena3D.createBoxerRig(1, 'slugger', selectedKit === 'cobalt' ? 'gold' : 'cobalt');
  scene.add(boxerP1.joints.root, boxerP2.joints.root);

  // Pre-compile shaders behind boot shutters
  try {
    renderer.compile(scene, camera);
    pipeline.composer.render();
  } catch {
    // fallback safe
  }

  const onResize = () => {
    const w = Math.max(320, mount.clientWidth || window.innerWidth);
    const h = Math.max(240, mount.clientHeight || window.innerHeight);
    Arena3D.resizePostPipeline(pipeline, renderer, camera, w, h);
  };
  window.addEventListener('resize', onResize, { passive: true });

  // =========================================================================
  // 3. UI HELPERS, CUSTOMIZATION & SFX TOGGLE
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
      showMenuError('Enter your fighter name (2–18 characters) before stepping in the ring.');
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
    const copy = ARCH_COPY[selectedArchetype] || ARCH_COPY.technician;
    if (fighterCardEl) {
      fighterCardEl.dataset.archetype = selectedArchetype;
      fighterCardEl.dataset.kit = selectedKit;
    }
    if (archNameEl) archNameEl.textContent = copy.name;
    if (archTraitEl) archTraitEl.textContent = copy.trait;
    if (archDescEl) archDescEl.textContent = copy.desc;
    if (statPowerValEl) statPowerValEl.textContent = String(copy.stats[0]);
    if (statSpeedValEl) statSpeedValEl.textContent = String(copy.stats[1]);
    if (statChinValEl) statChinValEl.textContent = String(copy.stats[2]);
    if (kitNameEl) kitNameEl.textContent = selectedKit.toUpperCase();

    for (let i = 0; i < archTabEls.length; i += 1) {
      const btn = archTabEls[i];
      const active = btn.getAttribute('data-archetype') === selectedArchetype;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }
    for (let i = 0; i < kitOrbEls.length; i += 1) {
      const btn = kitOrbEls[i];
      const active = btn.getAttribute('data-kit') === selectedKit;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    for (let i = 0; i < diffPillEls.length; i += 1) {
      const btn = diffPillEls[i];
      const active = btn.getAttribute('data-difficulty') === aiDifficulty;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    Arena3D.applyBoxerLook(boxerP1, selectedArchetype, selectedKit);
    if (uiMode === 'menu' || uiMode === 'boot') {
      const oppKit = selectedKit === 'cobalt' ? 'gold' : 'cobalt';
      const oppArch = aiDifficulty === 'champion' ? 'slugger' : aiDifficulty === 'rookie' ? 'ironchin' : 'phantom';
      Arena3D.applyBoxerLook(boxerP2, oppArch, oppKit);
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

  for (let i = 0; i < archTabEls.length; i += 1) {
    archTabEls[i].addEventListener('click', () => {
      AudioFX.unlock();
      const val = archTabEls[i].getAttribute('data-archetype');
      if (val && ARCH_COPY[val]) {
        selectedArchetype = val;
        try {
          window.localStorage.setItem('rk_arch', selectedArchetype);
        } catch {
          // ignore
        }
        syncCustomizationUi();
      }
    });
  }

  for (let i = 0; i < kitOrbEls.length; i += 1) {
    kitOrbEls[i].addEventListener('click', () => {
      AudioFX.unlock();
      const val = kitOrbEls[i].getAttribute('data-kit');
      if (val && Arena3D.KITS[val]) {
        selectedKit = val;
        try {
          window.localStorage.setItem('rk_kit', selectedKit);
        } catch {
          // ignore
        }
        syncCustomizationUi();
      }
    });
  }

  for (let i = 0; i < diffPillEls.length; i += 1) {
    diffPillEls[i].addEventListener('click', () => {
      AudioFX.unlock();
      const val = diffPillEls[i].getAttribute('data-difficulty');
      if (val && ['rookie', 'contender', 'champion'].includes(val)) {
        aiDifficulty = val;
        try {
          window.localStorage.setItem('rk_diff', aiDifficulty);
        } catch {
          // ignore
        }
        syncCustomizationUi();
      }
    });
  }

  // Callout & screen FX helpers
  let calloutTimer = 0;
  let vignetteTimer = 0;
  let koFlashTimer = 0;
  let excitement = 0.25;
  let heartbeatTimer = 0;

  const showCallout = (text, tone = 'gold', dur = 1.15) => {
    if (!hudCalloutEl) return;
    hudCalloutEl.textContent = text;
    hudCalloutEl.className = `hud-callout is-visible callout--${tone}`;
    calloutTimer = dur;
  };

  const triggerVignette = (cls, dur = 0.28) => {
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
  // 4. MATCH STATE, INPUTS & ONLINE WEBSOCKET CLIENT
  // =========================================================================
  let localMatch = null;
  let renderSnap = null;
  let prevRenderSnap = null;
  let snapLerpT = 1;
  let resultShown = false;

  // Delayed white HP trail values (normalized 0..1 with crisp hold-then-decay)
  const hpTrail = [1, 1];
  const hpTrailHold = [0, 0];
  const lastComboShown = [0, 0];
  let lastCountSound = 0;

  // Online multiplayer room state
  let ws = null;
  let roomCode = '';
  let mySide = 0;
  let lobbyPlayers = [null, null];
  let pingTimerId = null;
  let inputSendTimerId = null;
  let inputSeq = 0;
  let rttMs = 0;

  // Player 1 & Player 2 input states + 150ms buffered intent + double-tap dash
  const INPUT_BUFFER_MS = 150;
  const DOUBLE_TAP_MS = 230;
  const MOUSE_CHAIN_MS = 520;

  const p1Keys = { left: false, right: false, block: false };
  const p2Keys = { left: false, right: false, block: false };
  const p1Buf = { item: null };
  const p2Buf = { item: null };
  const lastTap = { left: 0, right: 0 };
  const activeFlashUntil = new Map();
  let shiftDownAt = 0;
  let shiftUsedForClick = false;
  let lastLmbAt = 0;
  let lastOnlineSendMs = 0;
  let p1MashPending = false;
  let p2MashPending = false;

  const flashCtrlPill = (key, ms = 160) => {
    activeFlashUntil.set(key, performance.now() + ms);
  };

  const syncCtrlPills = (nowMs) => {
    for (const [k, el] of ctrlPillEls) {
      const held =
        (k === 'left' && p1Keys.left) ||
        (k === 'right' && p1Keys.right) ||
        (k === 'block' && p1Keys.block);
      el.classList.toggle('is-active', held || (activeFlashUntil.get(k) || 0) > nowMs);
    }
  };

  const queueAction = (side, action, dashDir = undefined, slipStyle = undefined) => {
    AudioFX.unlock();
    const nowMs = performance.now();
    const buf = side === 0 ? p1Buf : p2Buf;
    buf.item = { action, dashDir, slipStyle, expiresAt: nowMs + INPUT_BUFFER_MS };
    if (side === 0) flashCtrlPill(action, action === 'dash' ? 220 : 180);

    if (playMode === 'online' && ws && ws.readyState === WebSocket.OPEN && side === 0) {
      sendOnlineInput(action, dashDir, false, slipStyle);
      buf.item = null;
      lastOnlineSendMs = nowMs;
    }
  };

  const triggerDirectionalSlip = (forcedStyle = null) => {
    let style = forcedStyle;
    if (!style) {
      const f = renderSnap?.fighters?.[playMode === 'online' ? mySide : 0];
      const facing = f ? f.facing : 1;
      const moveX = (p1Keys.right ? 1 : 0) - (p1Keys.left ? 1 : 0);
      const rel = moveX * facing;
      style = rel < -0.1 ? 'back' : rel > 0.1 ? 'side' : 'duck';
    }
    queueAction(0, 'slip', undefined, style);
  };

  const triggerMash = (side) => {
    AudioFX.unlock();
    if (side === 0) p1MashPending = true;
    else p2MashPending = true;
    if (playMode === 'online' && ws && ws.readyState === WebSocket.OPEN && side === 0) {
      sendOnlineInput(null, undefined, true);
    }
  };

  const getContinuousInput = (k) => ({
    moveX: (k.right ? 1 : 0) - (k.left ? 1 : 0),
    block: k.block,
  });

  const buildLocalInput = (side) => {
    const k = side === 0 ? p1Keys : p2Keys;
    const buf = side === 0 ? p1Buf : p2Buf;
    const f = localMatch ? localMatch.fighters[side] : null;
    const nowMs = performance.now();
    let next = null;

    if (buf.item && nowMs > buf.item.expiresAt) {
      buf.item = null;
    }
    const canAct = !f || !buf.item || Engine.canCancelAction(f, buf.item.action);
    if (buf.item && canAct) {
      next = buf.item;
      buf.item = null;
    }

    const mash = side === 0 ? p1MashPending : p2MashPending;
    if (side === 0) p1MashPending = false;
    else p2MashPending = false;
    return {
      moveX: (k.right ? 1 : 0) - (k.left ? 1 : 0),
      block: k.block,
      action: next ? next.action : null,
      dashDir: next ? next.dashDir : undefined,
      slipStyle: next ? next.slipStyle : undefined,
      mash,
    };
  };

  const sendOnlineInput = (action = null, dashDir = undefined, mash = false, slipStyle = undefined) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (!renderSnap || (renderSnap.phase !== 'fighting' && renderSnap.phase !== 'knockdown')) return;
    const cont = getContinuousInput(p1Keys);
    inputSeq += 1;
    const payload = {
      type: 'input',
      seq: inputSeq,
      moveX: cont.moveX,
      block: cont.block,
      mash,
    };
    if (action) payload.action = action;
    if (dashDir === 1 || dashDir === -1) payload.dashDir = dashDir;
    if (slipStyle === 'back' || slipStyle === 'duck' || slipStyle === 'side') {
      payload.slipStyle = slipStyle;
    }
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // ignore send errors on closing socket
    }
  };

  // =========================================================================
  // 5. COMBAT EVENT PROCESSOR (AUDIO + SPARKS + CAMERA + CALLOUTS)
  // =========================================================================
  const handleCombatEvents = (events) => {
    if (!events || events.length === 0) return;
    for (let i = 0; i < events.length; i += 1) {
      const ev = events[i];
      switch (ev.type) {
        case 'countdown': {
          AudioFX.sfxCount(ev.value);
          showCallout(String(ev.value), 'gold', 0.85);
          break;
        }
        case 'bell': {
          AudioFX.sfxBell(1);
          showCallout(`ROUND ${ev.round} · FIGHT!`, 'gold', 1.25);
          excitement = Math.max(excitement, 0.55);
          break;
        }
        case 'round_end': {
          AudioFX.sfxBell(3);
          showCallout(`END OF ROUND ${ev.round}`, 'gold', 2.4);
          break;
        }
        case 'punch_throw': {
          AudioFX.sfxWhiff(ev.move === 'hook' || ev.move === 'uppercut');
          break;
        }
        case 'hit': {
          const isHeavy = ev.move === 'hook' || ev.move === 'uppercut' || ev.move === 'cross';
          const dirX = ev.attacker === 0 ? 1 : -1;
          const power = ev.isCounter ? 1.35 : ev.move === 'uppercut' ? 1.25 : ev.move === 'hook' ? 1.15 : isHeavy ? 1.0 : 0.72;
          const yHit = ev.move === 'uppercut' ? 1.48 : ev.move === 'jab' ? 1.54 : 1.5;
          Arena3D.spawnHitFx(fxPool, ev.x, yHit, 0.14, dirX, ev.isCounter ? 'counter' : ev.move, power);
          AudioFX.sfxPunchHit(power, ev.isCounter, false);

          const shakeAmt = ev.isCounter ? 0.62 : ev.move === 'uppercut' ? 0.52 : ev.move === 'hook' ? 0.45 : isHeavy ? 0.34 : 0.18;
          Arena3D.addCameraShake(camState, shakeAmt, dirX, ev.move === 'uppercut' ? 0.65 : 0.15);
          if (ev.isCounter || ev.move === 'uppercut' || ev.move === 'hook') {
            Arena3D.triggerHitstop(camState, ev.isCounter ? 0.068 : 0.045);
          }

          if (ev.isCounter) {
            showCallout(`COUNTER ${ev.move.toUpperCase()}!`, 'gold', 0.95);
            triggerVignette('is-counter', 0.28);
            triggerKoFlash(true);
            AudioFX.sfxCrowdSwell(0.75);
            excitement = Math.max(excitement, 0.85);
          } else if (ev.combo >= 3) {
            showCallout(`${ev.combo}-HIT COMBO!`, ev.attacker === 0 ? 'red' : 'blue', 0.85);
            AudioFX.sfxCrowdSwell(0.5);
            excitement = Math.max(excitement, 0.65);
          } else if (isHeavy) {
            triggerVignette(ev.defender === 0 ? 'is-hit-p1' : 'is-hit-p2', 0.2);
          }

          // Rope impact ripple when defender is pinned near edge
          if (renderSnap) {
            const def = renderSnap.fighters[ev.defender];
            if (def && def.x <= -2.75) arena.triggerRopeImpact('left', 0.16, 0.18);
            else if (def && def.x >= 2.75) arena.triggerRopeImpact('right', 0.16, 0.18);
          }
          break;
        }
        case 'block': {
          const dirX = ev.attacker === 0 ? 1 : -1;
          Arena3D.spawnHitFx(fxPool, ev.x, 1.44, 0.16, dirX, 'block', 0.8);
          AudioFX.sfxBlock();
          Arena3D.addCameraShake(camState, 0.16, dirX, 0);
          break;
        }
        case 'perfect_slip': {
          const f = renderSnap ? renderSnap.fighters[ev.side] : null;
          Arena3D.spawnHitFx(fxPool, f ? f.x : 0, 1.45, 0.15, ev.side === 0 ? -1 : 1, 'slip', 1.1);
          AudioFX.sfxPerfectSlip();
          showCallout('PERFECT SLIP! 1.6× COUNTER', 'cyan', 1.0);
          triggerVignette('is-perfect-slip', 0.34);
          excitement = Math.max(excitement, 0.72);
          break;
        }
        case 'guard_break': {
          AudioFX.sfxGuardBreak();
          Arena3D.addCameraShake(camState, 0.56, ev.attacker === 0 ? 1 : -1, 0.1);
          showCallout('GUARD BREAK!!', 'gold', 1.05);
          break;
        }
        case 'rocked': {
          AudioFX.sfxCrowdSwell(0.8);
          showCallout('ROCKED!! FINISH HIM!', ev.side === 0 ? 'blue' : 'red', 1.35);
          excitement = Math.max(excitement, 0.9);
          break;
        }
        case 'knockdown': {
          const def = renderSnap ? renderSnap.fighters[ev.defender] : null;
          Arena3D.spawnHitFx(fxPool, def ? def.x : 0, 1.4, 0.18, ev.attacker === 0 ? 1 : -1, 'knockdown', 1.5);
          AudioFX.sfxKnockdown();
          Arena3D.addCameraShake(camState, 0.95, ev.attacker === 0 ? 1 : -1, 0.45);
          Arena3D.triggerHitstop(camState, 0.12);
          triggerKoFlash(false);
          showCallout('KNOCKDOWN!!', 'gold', 1.6);
          excitement = 1.0;
          lastCountSound = 0;
          break;
        }
        case 'count': {
          if (ev.value !== lastCountSound) {
            lastCountSound = ev.value;
            AudioFX.sfxCount(ev.value);
          }
          break;
        }
        case 'get_up': {
          AudioFX.sfxCrowdSwell(0.75);
          showCallout(`BEAT THE COUNT AT ${ev.count}!`, 'cyan', 1.25);
          break;
        }
        case 'ko': {
          AudioFX.sfxBell(3);
          AudioFX.sfxCrowdSwell(1.0);
          triggerKoFlash(true);
          showCallout(ev.method === 'TKO' ? 'TECHNICAL KNOCKOUT!!' : 'KNOCKOUT!!', 'gold', 2.4);
          excitement = 1.0;
          break;
        }
        default:
          break;
      }
    }
  };

  // =========================================================================
  // 6. LOBBY, FIGHT & GAMEOVER FLOWS
  // =========================================================================
  const closeOnlineSocket = () => {
    if (pingTimerId) {
      window.clearInterval(pingTimerId);
      pingTimerId = null;
    }
    if (inputSendTimerId) {
      window.clearInterval(inputSendTimerId);
      inputSendTimerId = null;
    }
    if (ws) {
      try {
        ws.onclose = null;
        ws.onerror = null;
        ws.onmessage = null;
        ws.close(1000, 'Left ring');
      } catch {
        // ignore
      }
      ws = null;
    }
    roomCode = '';
    lobbyPlayers = [null, null];
  };

  const renderLobbyUi = (statusText) => {
    if (lobbyCodeEl) lobbyCodeEl.textContent = roomCode || '----';
    const p0 = lobbyPlayers[0];
    const p1 = lobbyPlayers[1];

    if (lobbyP1NameEl) lobbyP1NameEl.textContent = p0 ? p0.name : 'OPEN SLOT';
    if (lobbyP1MetaEl) {
      lobbyP1MetaEl.textContent = p0 ? `${(ARCH_COPY[p0.archetype]?.name || p0.archetype).toUpperCase()} · ${p0.kit.toUpperCase()}` : 'WAITING…';
    }
    if (lobbyP1ReadyEl) {
      lobbyP1ReadyEl.textContent = p0 ? (p0.ready ? 'READY ✓' : 'NOT READY') : 'WAITING';
      lobbyP1ReadyEl.dataset.ready = p0 && p0.ready ? 'true' : 'false';
    }

    if (lobbyP2NameEl) lobbyP2NameEl.textContent = p1 ? p1.name : 'OPEN SLOT';
    if (lobbyP2MetaEl) {
      lobbyP2MetaEl.textContent = p1 ? `${(ARCH_COPY[p1.archetype]?.name || p1.archetype).toUpperCase()} · ${p1.kit.toUpperCase()}` : 'SEND INVITE LINK TO A FRIEND';
    }
    if (lobbyP2ReadyEl) {
      lobbyP2ReadyEl.textContent = p1 ? (p1.ready ? 'READY ✓' : 'NOT READY') : 'WAITING';
      lobbyP2ReadyEl.dataset.ready = p1 && p1.ready ? 'true' : 'false';
    }

    if (p0) Arena3D.applyBoxerLook(boxerP1, p0.archetype, p0.kit);
    if (p1) Arena3D.applyBoxerLook(boxerP2, p1.archetype, p1.kit);

    const me = lobbyPlayers[mySide];
    const bothPresent = !!(p0 && p1);
    if (btnLobbyReady) {
      btnLobbyReady.disabled = !bothPresent;
      btnLobbyReady.textContent = me && me.ready ? 'WAITING FOR OPPONENT…' : 'READY TO FIGHT';
    }
    if (lobbyStatusEl) {
      lobbyStatusEl.textContent =
        statusText ||
        (bothPresent
          ? 'OPPONENT CONNECTED — CLICK READY!'
          : 'WAITING FOR CHALLENGER');
    }
  };

  const connectOnlineRoom = (code, role, playerName) => {
    closeOnlineSocket();
    playMode = 'online';
    roomCode = code.toUpperCase();
    resultShown = false;
    if (lobbyErrorEl) lobbyErrorEl.textContent = '';
    setUiMode('lobby');
    renderLobbyUi('CONNECTING TO RING…');

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const qs = new URLSearchParams({
      role,
      name: playerName,
      archetype: selectedArchetype,
      kit: selectedKit,
    });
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
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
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
          if (goRematchStatusEl) {
            if (p0r || p1r) {
              goRematchStatusEl.textContent =
                (mySide === 0 ? p0r : p1r)
                  ? 'REMATCH REQUESTED — WAITING FOR OPPONENT…'
                  : 'OPPONENT WANTS A REMATCH! CLICK REMATCH TO ACCEPT!';
            } else if (msg.reason) {
              goRematchStatusEl.textContent = msg.reason;
            }
          }
        } else if (uiMode === 'fighting' && msg.phase === 'lobby' && msg.reason) {
          showCallout(msg.reason.toUpperCase(), 'gold', 2.0);
          setUiMode('lobby');
          renderLobbyUi(msg.reason.toUpperCase());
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
        if (msg.state.phase === 'finished' && !resultShown) {
          showGameOver(msg.state);
        }
      } else if (msg.type === 'pong') {
        rttMs = Math.max(1, Math.round(Date.now() - Number(msg.t || Date.now())));
        if (hudPingEl) {
          hudPingEl.hidden = false;
          hudPingEl.textContent = `${rttMs} ms`;
        }
      } else if (msg.type === 'error') {
        const text = msg.message || 'Could not join ring.';
        if (uiMode === 'lobby') {
          if (lobbyErrorEl) lobbyErrorEl.textContent = text;
          if (msg.code === 'ROOM_FULL') {
            closeOnlineSocket();
            setUiMode('menu');
            showMenuError(text);
          }
        } else {
          showMenuError(text);
        }
      }
    };

    socket.onclose = () => {
      if (ws === socket) {
        if (uiMode === 'lobby' && lobbyErrorEl && !lobbyErrorEl.textContent) {
          lobbyErrorEl.textContent = 'Connection to ring closed.';
        }
        closeOnlineSocket();
      }
    };
  };

  const startFightUi = (mode, snap) => {
    playMode = mode;
    resultShown = false;
    hpTrail[0] = 1;
    hpTrail[1] = 1;
    hpTrailHold[0] = 0;
    hpTrailHold[1] = 0;
    lastComboShown[0] = 0;
    lastComboShown[1] = 0;
    p1Buf.item = null;
    p2Buf.item = null;
    p1MashPending = false;
    p2MashPending = false;
    lastCountSound = 0;
    excitement = 0.4;
    if (p1ComboEl) p1ComboEl.hidden = true;
    if (p2ComboEl) p2ComboEl.hidden = true;

    if (fightHudEl) fightHudEl.dataset.fightMode = mode;
    if (controlsP2El) controlsP2El.hidden = mode !== 'local';
    if (hudPingEl) hudPingEl.hidden = mode !== 'online';
    if (kdOverlayEl) kdOverlayEl.hidden = true;

    const f0 = snap.fighters[0];
    const f1 = snap.fighters[1];
    Arena3D.applyBoxerLook(boxerP1, f0.archetype, f0.kit);
    Arena3D.applyBoxerLook(boxerP2, f1.archetype, f1.kit);
    if (p1NameEl) p1NameEl.textContent = f0.name;
    if (p1ArchEl) p1ArchEl.textContent = ARCH_COPY[f0.archetype]?.name || f0.archetype.toUpperCase();
    if (p2NameEl) p2NameEl.textContent = f1.name;
    if (p2ArchEl) p2ArchEl.textContent = ARCH_COPY[f1.archetype]?.name || f1.archetype.toUpperCase();

    setUiMode('fighting');
  };

  const startOfflineFight = (mode) => {
    const playerName = getValidatedName();
    if (!playerName) return;
    AudioFX.unlock();
    closeOnlineSocket();

    const oppKit = selectedKit === 'cobalt' ? 'gold' : 'cobalt';
    const aiArchMap = { rookie: 'ironchin', contender: 'phantom', champion: 'slugger' };
    const oppArch = mode === 'local' ? 'slugger' : aiArchMap[aiDifficulty] || 'phantom';
    const oppName =
      mode === 'local'
        ? 'PLAYER 2'
        : aiDifficulty === 'champion'
          ? 'TYSON BOT'
          : aiDifficulty === 'rookie'
            ? 'ROOKIE BOT'
            : 'CONTENDER BOT';

    localMatch = Engine.createMatch(
      { name: playerName, archetype: selectedArchetype, kit: selectedKit },
      { name: oppName, archetype: oppArch, kit: oppKit },
      { startPhase: 'countdown' }
    );
    renderSnap = Engine.serializeMatch(localMatch);
    prevRenderSnap = renderSnap;
    snapLerpT = 1;
    startFightUi(mode, renderSnap);
  };

  const showGameOver = (snap) => {
    resultShown = true;
    const res = snap.result;
    const f0 = snap.fighters[0];
    const f1 = snap.fighters[1];

    if (goMethodEl && res) {
      goMethodEl.textContent = `${res.method} · RD ${res.round}`;
    }
    if (goWinnerCornerEl && goWinnerEl && goSubtitleEl && res) {
      if (res.winner === 0) {
        goWinnerCornerEl.textContent = 'RED CORNER WINS';
        goWinnerCornerEl.className = 'go-winner-corner is-red';
        goWinnerEl.textContent = f0.name;
      } else if (res.winner === 1) {
        goWinnerCornerEl.textContent = 'BLUE CORNER WINS';
        goWinnerCornerEl.className = 'go-winner-corner is-blue';
        goWinnerEl.textContent = f1.name;
      } else {
        goWinnerCornerEl.textContent = 'SPLIT DECISION';
        goWinnerCornerEl.className = 'go-winner-corner';
        goWinnerEl.textContent = 'DRAW';
      }
      goSubtitleEl.textContent = (res.reason || 'CHAMPIONSHIP BOUT COMPLETE').toUpperCase();
    }

    if (scP1HeadEl) scP1HeadEl.textContent = f0.name;
    if (scP2HeadEl) scP2HeadEl.textContent = f1.name;

    for (let r = 1; r <= 3; r += 1) {
      const rd = snap.rounds[r - 1];
      const p1Cell = document.getElementById(`sc-r${r}-p1`);
      const p2Cell = document.getElementById(`sc-r${r}-p2`);
      const noteCell = document.getElementById(`sc-r${r}-note`);
      if (rd && rd.finalized) {
        if (p1Cell) p1Cell.textContent = String(rd.score[0]);
        if (p2Cell) p2Cell.textContent = String(rd.score[1]);
        if (noteCell) {
          const kdTot = rd.knockdownsScored[0] + rd.knockdownsScored[1];
          noteCell.textContent = kdTot > 0 ? `${kdTot} KD` : rd.score[0] === rd.score[1] ? 'EVEN' : rd.score[0] > rd.score[1] ? 'RED' : 'BLUE';
        }
      } else {
        if (p1Cell) p1Cell.textContent = '—';
        if (p2Cell) p2Cell.textContent = '—';
        if (noteCell) noteCell.textContent = '—';
      }
    }

    if (res) {
      if (scTotalP1El) scTotalP1El.textContent = String(res.scores[0]);
      if (scTotalP2El) scTotalP2El.textContent = String(res.scores[1]);
    }
    if (statP1PunchesEl) statP1PunchesEl.textContent = `${f0.stats.landed} / ${f0.stats.thrown}`;
    if (statP2PunchesEl) statP2PunchesEl.textContent = `${f1.stats.landed} / ${f1.stats.thrown}`;
    if (statP1CountersEl) statP1CountersEl.textContent = String(f0.stats.counters);
    if (statP2CountersEl) statP2CountersEl.textContent = String(f1.stats.counters);
    if (statP1KdsEl) statP1KdsEl.textContent = String(f0.stats.knockdownsScored);
    if (statP2KdsEl) statP2KdsEl.textContent = String(f1.stats.knockdownsScored);
    if (goRematchStatusEl) goRematchStatusEl.textContent = '';
    if (btnRematch) btnRematch.disabled = false;
    if (kdOverlayEl) kdOverlayEl.hidden = true;

    window.setTimeout(() => {
      if (uiMode === 'fighting') setUiMode('gameover');
    }, 1150);
  };

  // =========================================================================
  // 7. BUTTON & KEYBOARD / TOUCH EVENT BINDINGS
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
        showMenuError(err instanceof Error ? err.message : 'Network error creating ring.');
      } finally {
        btnCreateRing.disabled = false;
      }
    });
  }

  if (btnJoinRing) {
    btnJoinRing.addEventListener('click', () => {
      const name = getValidatedName();
      if (!name) return;
      const code = String(joinCodeInput ? joinCodeInput.value : '')
        .trim()
        .toUpperCase();
      if (!/^[A-Z0-9]{4}$/.test(code)) {
        showMenuError('Enter the 4-character Ring Code from your friend (e.g. K7X2).');
        if (joinCodeInput) joinCodeInput.focus();
        return;
      }
      AudioFX.unlock();
      connectOnlineRoom(code, 'guest', name);
    });
  }

  if (btnFightAi) btnFightAi.addEventListener('click', () => startOfflineFight('ai'));
  if (btnLocal2p) btnLocal2p.addEventListener('click', () => startOfflineFight('local'));

  if (fighterNameInput) {
    fighterNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const code = String(joinCodeInput ? joinCodeInput.value : '').trim().toUpperCase();
        if (/^[A-Z0-9]{4}$/.test(code) && btnJoinRing) {
          btnJoinRing.click();
        } else {
          startOfflineFight('ai');
        }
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
        if (lobbyErrorEl) lobbyErrorEl.textContent = `Share link: ${inviteUrl}`;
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
          ws.send(JSON.stringify({ type: 'rematch' }));
          btnRematch.disabled = true;
          if (goRematchStatusEl) goRematchStatusEl.textContent = 'REMATCH REQUESTED — WAITING FOR OPPONENT…';
        }
      } else {
        startOfflineFight(playMode);
      }
    });
  }

  // Click / tap anywhere on Knockdown overlay to mash!
  if (kdOverlayEl) {
    kdOverlayEl.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      if (!renderSnap || renderSnap.phase !== 'knockdown') return;
      if (playMode === 'local') {
        triggerMash(renderSnap.kdSide === 1 ? 1 : 0);
      } else if (playMode === 'ai' && renderSnap.kdSide === 0) {
        triggerMash(0);
      } else if (playMode === 'online' && renderSnap.kdSide === mySide) {
        triggerMash(0);
      }
    });
  }

  // Controls & Combos Modal
  const openControlsModal = () => {
    if (controlsModalEl) controlsModalEl.hidden = false;
  };
  const closeControlsModal = () => {
    if (controlsModalEl) controlsModalEl.hidden = true;
  };
  if (btnControlsMenu) btnControlsMenu.addEventListener('click', openControlsModal);
  if (btnControlsHud) btnControlsHud.addEventListener('click', openControlsModal);
  if (btnControlsClose) btnControlsClose.addEventListener('click', closeControlsModal);
  if (controlsModalEl) {
    controlsModalEl.addEventListener('click', (ev) => {
      if (ev.target === controlsModalEl) closeControlsModal();
    });
  }

  // Keyboard controls (P1 + optional P2 in Local 2P + Double-Tap Dash + Directional Slip)
  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'Escape' && controlsModalEl && !controlsModalEl.hidden) {
      closeControlsModal();
      return;
    }
    if (document.activeElement && document.activeElement.tagName === 'INPUT') {
      if (ev.code === 'Enter' && document.activeElement === joinCodeInput && btnJoinRing) {
        btnJoinRing.click();
      }
      return;
    }
    if (uiMode !== 'fighting') return;

    const isKd = renderSnap && renderSnap.phase === 'knockdown';
    const isLocal = playMode === 'local';
    const nowMs = performance.now();

    // P1 movement, double-tap quick-dash & directional defense
    if (ev.code === 'KeyA' || (!isLocal && ev.code === 'ArrowLeft')) {
      if (!ev.repeat && !p1Keys.left) {
        if (nowMs - lastTap.left <= DOUBLE_TAP_MS) {
          queueAction(0, 'dash', -1);
          lastTap.left = 0;
        } else {
          lastTap.left = nowMs;
        }
      }
      p1Keys.left = true;
      ev.preventDefault();
    } else if (ev.code === 'KeyD' || (!isLocal && ev.code === 'ArrowRight')) {
      if (!ev.repeat && !p1Keys.right) {
        if (nowMs - lastTap.right <= DOUBLE_TAP_MS) {
          queueAction(0, 'dash', 1);
          lastTap.right = 0;
        } else {
          lastTap.right = nowMs;
        }
      }
      p1Keys.right = true;
      ev.preventDefault();
    } else if (ev.code === 'KeyW' || ev.code === 'KeyF' || (!isLocal && ev.code === 'ArrowUp')) {
      p1Keys.block = true;
      ev.preventDefault();
    } else if ((ev.code === 'KeyS' || ev.code === 'Space' || (!isLocal && ev.code === 'ArrowDown')) && !ev.repeat) {
      ev.preventDefault();
      if (isKd) triggerMash(isLocal && renderSnap.kdSide === 1 ? 1 : 0);
      else triggerDirectionalSlip(null);
    } else if (ev.code === 'KeyQ' && !ev.repeat) {
      ev.preventDefault();
      triggerDirectionalSlip('back');
    } else if (ev.code === 'KeyE' && !ev.repeat) {
      ev.preventDefault();
      triggerDirectionalSlip('side');
    } else if ((ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') && !ev.repeat) {
      ev.preventDefault();
      shiftDownAt = nowMs;
      shiftUsedForClick = false;
      if (p1Keys.right) queueAction(0, 'dash', 1);
      else if (p1Keys.left) queueAction(0, 'dash', -1);
    } else if (ev.code === 'KeyJ' && !ev.repeat) {
      if (isKd) triggerMash(0);
      else queueAction(0, 'jab');
    } else if (ev.code === 'KeyK' && !ev.repeat) {
      if (isKd) triggerMash(0);
      else queueAction(0, 'cross');
    } else if (ev.code === 'KeyL' && !ev.repeat) {
      if (isKd) triggerMash(0);
      else queueAction(0, 'hook');
    } else if ((ev.code === 'KeyU' || ev.code === 'KeyH') && !ev.repeat) {
      ev.preventDefault();
      if (isKd) triggerMash(0);
      else queueAction(0, 'uppercut');
    }

    // Local 2P Player 2 controls
    if (isLocal) {
      if (ev.code === 'ArrowLeft') {
        p2Keys.left = true;
        ev.preventDefault();
      } else if (ev.code === 'ArrowRight') {
        p2Keys.right = true;
        ev.preventDefault();
      } else if (ev.code === 'ArrowUp') {
        p2Keys.block = true;
        ev.preventDefault();
      } else if (ev.code === 'ArrowDown' && !ev.repeat) {
        ev.preventDefault();
        queueAction(1, 'slip');
      } else if ((ev.code === 'Digit1' || ev.code === 'Numpad1') && !ev.repeat) {
        if (isKd) triggerMash(1);
        else queueAction(1, 'jab');
      } else if ((ev.code === 'Digit2' || ev.code === 'Numpad2') && !ev.repeat) {
        if (isKd) triggerMash(1);
        else queueAction(1, 'cross');
      } else if ((ev.code === 'Digit3' || ev.code === 'Numpad3') && !ev.repeat) {
        if (isKd) triggerMash(1);
        else queueAction(1, 'hook');
      } else if ((ev.code === 'Digit4' || ev.code === 'Numpad4') && !ev.repeat) {
        if (isKd) triggerMash(1);
        else queueAction(1, 'uppercut');
      }
    }
  });

  window.addEventListener('keyup', (ev) => {
    const isLocal = playMode === 'local';
    if (ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') {
      const heldMs = performance.now() - shiftDownAt;
      if (!shiftUsedForClick && heldMs < 260 && !p1Keys.left && !p1Keys.right && uiMode === 'fighting') {
        queueAction(0, 'dash', undefined);
      }
      shiftDownAt = 0;
    }
    if (ev.code === 'KeyA' || (!isLocal && ev.code === 'ArrowLeft')) p1Keys.left = false;
    else if (ev.code === 'KeyD' || (!isLocal && ev.code === 'ArrowRight')) p1Keys.right = false;
    else if (ev.code === 'KeyW' || ev.code === 'KeyF' || (!isLocal && ev.code === 'ArrowUp')) p1Keys.block = false;
    if (isLocal) {
      if (ev.code === 'ArrowLeft') p2Keys.left = false;
      else if (ev.code === 'ArrowRight') p2Keys.right = false;
      else if (ev.code === 'ArrowUp') p2Keys.block = false;
    }
  });

  // Mouse Combat (1P & Online only, cleanly ignores HUD buttons/modals/inputs!)
  const isMouseBlockedTarget = (t) =>
    !t || !t.closest
      ? false
      : !!t.closest('button, input, a, label, .hud-center-meta, .touch-controls, .controls-modal, .kd-overlay');

  window.addEventListener('contextmenu', (ev) => {
    if (uiMode === 'fighting' && playMode !== 'local' && !isMouseBlockedTarget(ev.target)) {
      ev.preventDefault();
    }
  });

  window.addEventListener('mousedown', (ev) => {
    if (uiMode !== 'fighting' || playMode === 'local') return;
    if (controlsModalEl && !controlsModalEl.hidden) return;
    if (isMouseBlockedTarget(ev.target)) return;
    if (!renderSnap) return;

    if (renderSnap.phase === 'knockdown') {
      if (ev.button === 0 || ev.button === 2) {
        ev.preventDefault();
        if (playMode === 'ai' && renderSnap.kdSide === 0) triggerMash(0);
        else if (playMode === 'online' && renderSnap.kdSide === mySide) triggerMash(0);
      }
      return;
    }
    if (renderSnap.phase !== 'fighting') return;

    const nowMs = performance.now();
    if (ev.shiftKey && (ev.button === 0 || ev.button === 2)) {
      ev.preventDefault();
      shiftUsedForClick = true;
      queueAction(0, 'uppercut');
      return;
    }
    if (ev.button === 0) {
      const isChain = nowMs - lastLmbAt <= MOUSE_CHAIN_MS;
      lastLmbAt = isChain ? 0 : nowMs;
      queueAction(0, isChain ? 'cross' : 'jab');
    } else if (ev.button === 2) {
      ev.preventDefault();
      queueAction(0, 'hook');
    } else if (ev.button === 1 || ev.button === 3 || ev.button === 4) {
      ev.preventDefault();
      triggerDirectionalSlip(ev.button === 3 ? 'back' : ev.button === 4 ? 'side' : null);
    }
  });

  window.addEventListener('blur', () => {
    p1Keys.left = false;
    p1Keys.right = false;
    p1Keys.block = false;
    p2Keys.left = false;
    p2Keys.right = false;
    p2Keys.block = false;
  });

  // Mobile Touch Fight Buttons
  for (let i = 0; i < touchBtnEls.length; i += 1) {
    const btn = touchBtnEls[i];
    const act = btn.getAttribute('data-touch');
    btn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      AudioFX.unlock();
      if (act === 'left') p1Keys.left = true;
      else if (act === 'right') p1Keys.right = true;
      else if (act === 'block') p1Keys.block = true;
      else if (renderSnap && renderSnap.phase === 'knockdown') triggerMash(0);
      else if (act) queueAction(0, act);
    });
    const release = () => {
      if (act === 'left') p1Keys.left = false;
      else if (act === 'right') p1Keys.right = false;
      else if (act === 'block') p1Keys.block = false;
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  }

  // =========================================================================
  // 8. HUD SYNC & BOXER POSE ADAPTER
  // =========================================================================
  const setKdPips = (container, count) => {
    if (!container) return;
    const pips = container.children;
    for (let i = 0; i < pips.length; i += 1) {
      pips[i].classList.toggle('is-down', i < count);
    }
  };

  const setStatusPill = (el, f) => {
    if (!el) return;
    if (f.rockedTimer > 0) {
      el.dataset.state = 'rocked';
      el.textContent = 'ROCKED!';
    } else if (f.counterWindowTimer > 0) {
      el.dataset.state = 'counter';
      el.textContent = 'COUNTER 1.65×';
    } else if (f.action === 'guard_break') {
      el.dataset.state = 'rocked';
      el.textContent = 'GUARD BROKEN';
    } else {
      el.dataset.state = '';
      el.textContent = '';
    }
  };

  const updateHud = (snap, dt) => {
    if (!snap) return;
    const f0 = snap.fighters[0];
    const f1 = snap.fighters[1];

    for (let i = 0; i < 2; i += 1) {
      const f = snap.fighters[i];
      const hpNorm = Math.max(0, Math.min(1, f.hp / Math.max(1, f.maxHp)));
      if (hpNorm < hpTrail[i] - 0.004) {
        if (hpTrailHold[i] <= 0) hpTrailHold[i] = 0.26;
      } else if (hpNorm > hpTrail[i]) {
        hpTrail[i] = hpNorm;
        hpTrailHold[i] = 0;
      }
      if (hpTrailHold[i] > 0) hpTrailHold[i] -= dt;
      else hpTrail[i] = Math.max(hpNorm, hpTrail[i] - dt * 0.62);

      const stamNorm = Math.max(0, Math.min(1, f.stamina / Math.max(1, f.maxStamina)));
      const grdNorm = Math.max(0, Math.min(1, f.guard / Math.max(1, f.maxGuard)));

      if (i === 0) {
        if (p1HpFillEl) {
          p1HpFillEl.style.transform = `scaleX(${hpNorm.toFixed(4)})`;
          p1HpFillEl.classList.toggle('is-low', hpNorm <= 0.25);
        }
        if (p1HpTrailEl) p1HpTrailEl.style.transform = `scaleX(${hpTrail[0].toFixed(4)})`;
        if (p1StamFillEl) p1StamFillEl.style.transform = `scaleX(${stamNorm.toFixed(4)})`;
        if (p1GuardFillEl) {
          p1GuardFillEl.style.transform = `scaleX(${grdNorm.toFixed(4)})`;
          p1GuardFillEl.classList.toggle('is-broken', f.action === 'guard_break');
        }
      } else {
        if (p2HpFillEl) {
          p2HpFillEl.style.transform = `scaleX(${hpNorm.toFixed(4)})`;
          p2HpFillEl.classList.toggle('is-low', hpNorm <= 0.25);
        }
        if (p2HpTrailEl) p2HpTrailEl.style.transform = `scaleX(${hpTrail[1].toFixed(4)})`;
        if (p2StamFillEl) p2StamFillEl.style.transform = `scaleX(${stamNorm.toFixed(4)})`;
        if (p2GuardFillEl) {
          p2GuardFillEl.style.transform = `scaleX(${grdNorm.toFixed(4)})`;
          p2GuardFillEl.classList.toggle('is-broken', f.action === 'guard_break');
        }
      }

      const comboEl = i === 0 ? p1ComboEl : p2ComboEl;
      const comboNumEl = i === 0 ? p1ComboNumEl : p2ComboNumEl;
      if (comboEl && comboNumEl) {
        const showCombo = f.comboCount >= 2;
        comboEl.hidden = !showCombo;
        if (showCombo && f.comboCount !== lastComboShown[i]) {
          comboNumEl.textContent = `×${f.comboCount}`;
          comboEl.style.animation = 'none';
          void comboEl.offsetWidth;
          comboEl.style.animation = '';
        }
        lastComboShown[i] = f.comboCount;
      }
    }

    setKdPips(p1KdsEl, f0.roundKnockdowns);
    setKdPips(p2KdsEl, f1.roundKnockdowns);
    setStatusPill(p1StatusEl, f0);
    setStatusPill(p2StatusEl, f1);

    if (hudRoundEl) {
      hudRoundEl.textContent =
        snap.phase === 'round_break'
          ? `REST · RD ${snap.round}`
          : `ROUND ${snap.round} / ${snap.totalRounds}`;
    }
    if (hudClockEl) {
      const secs = Math.ceil(snap.phase === 'round_break' ? snap.phaseTimer : snap.roundTime);
      const mins = Math.floor(secs / 60);
      const rem = secs % 60;
      hudClockEl.textContent = `${mins}:${rem < 10 ? '0' : ''}${rem}`;
    }

    // Rocked heartbeat audio pulse
    const anyRocked = f0.rockedTimer > 0 || f1.rockedTimer > 0;
    if (anyRocked && snap.phase === 'fighting') {
      heartbeatTimer -= dt;
      if (heartbeatTimer <= 0) {
        heartbeatTimer = 0.72;
        AudioFX.sfxHeartbeat();
      }
      if (vignetteEl && vignetteTimer <= 0) vignetteEl.className = 'is-rocked';
    } else if (vignetteEl && vignetteTimer <= 0 && vignetteEl.className === 'is-rocked') {
      vignetteEl.className = '';
    }

    // 10-Count Knockdown Overlay
    if (kdOverlayEl) {
      if (snap.phase === 'knockdown') {
        kdOverlayEl.hidden = false;
        const downedFighter = snap.kdSide !== null ? snap.fighters[snap.kdSide] : null;
        if (kdLabelEl) kdLabelEl.textContent = downedFighter ? `${downedFighter.name} IS DOWN!` : 'KNOCKDOWN!';
        if (kdNumberEl) kdNumberEl.textContent = String(Math.max(1, snap.kdCount));
        if (kdBarFillEl) kdBarFillEl.style.transform = `scaleX(${Math.max(0, Math.min(1, snap.kdProgress)).toFixed(4)})`;
        const canMash =
          playMode === 'local' ||
          (playMode === 'ai' && snap.kdSide === 0) ||
          (playMode === 'online' && snap.kdSide === mySide);
        if (kdPromptEl) {
          kdPromptEl.textContent = canMash
            ? 'MASH SPACE / TAP RAPIDLY TO GET UP!'
            : 'OPPONENT STRUGGLING TO BEAT THE COUNT…';
        }
      } else {
        kdOverlayEl.hidden = true;
      }
    }
  };

  // Scratch pose state objects (zero per-frame allocations)
  const pose0 = {
    x: -1.15, vx: 0, hp: 100, maxHp: 100, stamina: 100, guard: 0, action: 'idle',
    actionTime: 0, actionDur: 0.3, facing: 1, dashDir: 1, slipDir: 0, hitFlash: 0,
    rocked: 0, counterWindow: 0, knockedDown: false, kdProgress: 0, adrenaline: 0,
    shadowbox: true,
  };
  const pose1 = {
    x: 1.15, vx: 0, hp: 100, maxHp: 100, stamina: 100, guard: 0, action: 'idle',
    actionTime: 0, actionDur: 0.3, facing: -1, dashDir: -1, slipDir: 0, hitFlash: 0,
    rocked: 0, counterWindow: 0, knockedDown: false, kdProgress: 0, adrenaline: 0,
    shadowbox: true,
  };

  const syncPoseFromSnap = (out, cur, prev, alpha, isDowned, kdProgress, isWinner) => {
    out.x = prev ? prev.x + (cur.x - prev.x) * alpha : cur.x;
    out.vx = prev ? prev.vx + (cur.vx - prev.vx) * alpha : cur.vx;
    out.hp = cur.hp;
    out.maxHp = cur.maxHp;
    out.stamina = cur.stamina;
    out.guard = cur.action === 'block' ? 1 : 0;
    out.action = isWinner ? 'victory' : cur.action === 'down' ? 'knockdown' : cur.action;
    const sameAction = prev && prev.action === cur.action && cur.actionTimer >= prev.actionTimer;
    out.actionTime = sameAction
      ? prev.actionTimer + (cur.actionTimer - prev.actionTimer) * alpha
      : cur.actionTimer;
    out.actionDur = Math.max(0.06, cur.actionDuration || 0.3);
    out.facing = cur.facing;
    out.dashDir = cur.dashDir;
    out.slipDir = cur.slipDir;
    out.hitFlash = Math.min(1, cur.flashTimer * 4);
    out.rocked = cur.rockedTimer > 0 ? 1 : 0;
    out.counterWindow = cur.counterWindowTimer > 0 ? 1 : 0;
    out.knockedDown = isDowned || cur.action === 'down';
    out.kdProgress = isDowned ? kdProgress : 0;
    out.adrenaline = cur.counterWindowTimer > 0 ? 1 : Math.min(1, cur.comboCount * 0.3);
    out.shadowbox = false;
  };

  // =========================================================================
  // 9. BOOT SEQUENCE & MAIN 60/120Hz ANIMATION LOOP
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
    }, 680);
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
      if (bootStatusEl) {
        bootStatusEl.textContent =
          bootElapsed < 0.45
            ? 'IGNITING ARENA SPOTLIGHTS…'
            : bootElapsed < 0.95
              ? 'CALIBRATING CHAMPIONSHIP RING…'
              : 'FIGHTERS READY';
      }
      if (bootElapsed >= 1.25) finishBoot();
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

    // Step offline 60Hz deterministic boxing simulation + sub-frame 120Hz/144Hz interpolation!
    if ((playMode === 'ai' || playMode === 'local') && localMatch && uiMode === 'fighting') {
      simAccum += rawDt;
      let steps = 0;
      while (simAccum >= FIXED_DT && steps < 4) {
        const in0 = buildLocalInput(0);
        const in1 =
          playMode === 'local'
            ? buildLocalInput(1)
            : Engine.computeAiInput(localMatch, 1, aiDifficulty, Math.random);
        const res = Engine.stepMatch(localMatch, [in0, in1], FIXED_DT);
        prevRenderSnap = renderSnap;
        renderSnap = Engine.serializeMatch(localMatch);
        if (res.events.length > 0) handleCombatEvents(res.events);
        if (localMatch.phase === 'finished' && !resultShown) {
          showGameOver(renderSnap);
        }
        simAccum -= FIXED_DT;
        steps += 1;
      }
      if (steps === 4) simAccum = 0;
      snapLerpT = Math.max(0, Math.min(1, simAccum / FIXED_DT));
    } else if (playMode === 'online' && renderSnap) {
      snapLerpT = Math.min(1, snapLerpT + rawDt / 0.033);
    }
    if (uiMode === 'fighting') syncCtrlPills(now);

    // Hitstop freeze frame + slow-mo knockdown visual pacing
    let visDt = rawDt;
    if (camState.hitstopTimer > 0) {
      camState.hitstopTimer = Math.max(0, camState.hitstopTimer - rawDt);
      visDt = rawDt * 0.05;
    } else if (renderSnap && renderSnap.phase === 'knockdown' && renderSnap.kdCount < 2) {
      visDt = rawDt * 0.42;
    }

    // Update 3D boxer poses & camera mode
    let camMode = 'menu';
    if (uiMode === 'menu' || uiMode === 'boot' || uiMode === 'lobby') {
      pose0.x = -1.05;
      pose0.vx = 0;
      pose0.action = 'idle';
      pose0.knockedDown = false;
      pose0.rocked = 0;
      pose0.counterWindow = 0;
      pose0.hitFlash = 0;
      pose0.adrenaline = 0.25;
      pose0.shadowbox = uiMode === 'menu' || uiMode === 'boot';

      pose1.x = 1.05;
      pose1.vx = 0;
      pose1.action = 'idle';
      pose1.knockedDown = false;
      pose1.rocked = 0;
      pose1.counterWindow = 0;
      pose1.hitFlash = 0;
      pose1.adrenaline = 0.25;
      pose1.shadowbox = uiMode === 'menu' || uiMode === 'boot';
      camMode = uiMode === 'lobby' ? 'lobby' : 'menu';
    } else if (renderSnap) {
      const winner = renderSnap.result ? renderSnap.result.winner : null;
      syncPoseFromSnap(
        pose0,
        renderSnap.fighters[0],
        prevRenderSnap ? prevRenderSnap.fighters[0] : null,
        snapLerpT,
        renderSnap.phase === 'knockdown' && renderSnap.kdSide === 0,
        renderSnap.kdProgress,
        renderSnap.phase === 'finished' && winner === 0
      );
      syncPoseFromSnap(
        pose1,
        renderSnap.fighters[1],
        prevRenderSnap ? prevRenderSnap.fighters[1] : null,
        snapLerpT,
        renderSnap.phase === 'knockdown' && renderSnap.kdSide === 1,
        renderSnap.kdProgress,
        renderSnap.phase === 'finished' && winner === 1
      );
      updateHud(renderSnap, rawDt);

      if (renderSnap.phase === 'knockdown') camMode = 'knockdown';
      else if (renderSnap.phase === 'finished') {
        camMode = renderSnap.result && (renderSnap.result.method === 'KO' || renderSnap.result.method === 'TKO') ? 'ko' : 'victory';
      } else {
        camMode = 'fight';
      }
    }

    Arena3D.updateBoxerPose(boxerP1, pose0, visDt, nowSec, camera);
    Arena3D.updateBoxerPose(boxerP2, pose1, visDt, nowSec, camera);
    arena.updateArena(arena, rawDt, nowSec, excitement);
    Arena3D.updateHitFx(fxPool, visDt, camera);
    Arena3D.updateCamera(camera, camState, pose0, pose1, camMode, rawDt, nowSec);

    pipeline.composer.render();
    window.requestAnimationFrame(loop);
  };

  window.requestAnimationFrame(loop);
})();
