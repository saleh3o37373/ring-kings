/* ============================================================================
   RING KINGS — Procedural Fight-Night Web Audio Engine
   Zero external audio files · Zero runtime GC buffer allocations
   ============================================================================ */
window.RingKingsAudio = (() => {
  let ctx = null;
  let masterGain = null;
  let sfxBus = null;
  let limiter = null;
  let clipper = null;

  // Pre-allocated once on unlock() — NEVER recreated during gameplay
  let whiteNoiseBuf = null;
  let pinkNoiseBuf = null;
  let softClipCurve = null;

  let enabled = true;
  let unlocked = false;
  let lastCrowdAt = 0;
  let lastWhiffAt = 0;
  let activeCrowdVoices = 0;

  const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);

  function buildBuffers(ac) {
    const sr = ac.sampleRate;

    // 1.5s mono white noise buffer (reused with random offsets for cracks/whooshes/shatters)
    const wLen = Math.floor(sr * 1.5);
    whiteNoiseBuf = ac.createBuffer(1, wLen, sr);
    const wData = whiteNoiseBuf.getChannelData(0);
    for (let i = 0; i < wLen; i++) {
      wData[i] = Math.random() * 2 - 1;
    }

    // 2.5s mono Paul Kellet pink noise buffer (warm stadium roar & low impacts)
    const pLen = Math.floor(sr * 2.5);
    pinkNoiseBuf = ac.createBuffer(1, pLen, sr);
    const pData = pinkNoiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < pLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }

    // Analog-style broadcast tanh saturation curve (built once)
    softClipCurve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 255 - 1;
      softClipCurve[i] = Math.tanh(x * 1.45) / Math.tanh(1.45);
    }
  }

  function initGraph() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;

    ctx = new AC();
    buildBuffers(ctx);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.92;

    clipper = ctx.createWaveShaper();
    clipper.curve = softClipCurve;
    clipper.oversample = 'none';

    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 12;
    limiter.ratio.value = 10;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.14;

    masterGain = ctx.createGain();
    masterGain.gain.value = enabled ? 0.86 : 0.0;

    sfxBus.connect(clipper);
    clipper.connect(limiter);
    limiter.connect(masterGain);
    masterGain.connect(ctx.destination);

    unlocked = true;
    return ctx;
  }

  function unlock() {
    try {
      const ac = initGraph();
      if (!ac) return;
      if (ac.state === 'suspended') {
        ac.resume().catch(() => {});
      }
    } catch (_) {
      // Ignore autoplay/headless AudioContext restrictions cleanly
    }
  }

  function ensureReady() {
    if (!enabled) return null;
    try {
      const ac = initGraph();
      if (!ac) return null;
      if (ac.state === 'suspended') {
        ac.resume().catch(() => {});
      }
      return ac;
    } catch (_) {
      return null;
    }
  }

  function setEnabled(next) {
    enabled = !!next;
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(enabled ? 0.86 : 0.0, ctx.currentTime, 0.025);
    }
    if (enabled) unlock();
    return enabled;
  }

  function toggle() {
    return setEnabled(!enabled);
  }

  function isEnabled() {
    return enabled;
  }

  // Safe zero-GC noise burst helper (clamps offset+dur inside pre-allocated buffer)
  function playNoiseBurst(ac, buf, dest, t, dur, filterType, fStart, fEnd, q, peakGain) {
    const src = ac.createBufferSource();
    src.buffer = buf;

    const maxOff = Math.max(0, buf.duration - dur - 0.02);
    const offset = Math.random() * maxOff;

    const filter = ac.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(fStart, t);
    if (fEnd !== fStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t + dur);
    }
    filter.Q.setValueAtTime(q, t);

    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peakGain, t + Math.min(0.008, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);

    src.start(t, offset, dur);
    src.stop(t + dur + 0.01);
  }

  // 1. Authentic metallic multi-partial brass boxing bell
  //    rings = 1 (round start) | rings = 3 (round end / KO)
  function sfxBell(rings = 1) {
    const ac = ensureReady();
    if (!ac) return;

    const count = clamp(Math.floor(rings || 1), 1, 5);
    const spacing = 0.185;
    const baseFreq = 790;
    // Inharmonic brass bell partial ratios + amplitudes + tail multipliers
    const partials = [
      [1.0, 0.34, 1.0],
      [1.504, 0.18, 0.72],
      [2.0, 0.22, 0.65],
      [2.756, 0.14, 0.42],
      [4.07, 0.09, 0.28],
      [5.4, 0.055, 0.18],
    ];

    const now = ac.currentTime;
    for (let r = 0; r < count; r++) {
      const t = now + r * spacing;
      const isLast = r === count - 1;
      const sustain = isLast ? 1.85 : 0.48;

      // Hammer strike transient
      playNoiseBurst(ac, whiteNoiseBuf, sfxBus, t, 0.022, 'bandpass', 4200, 2400, 2.2, 0.28);

      for (let i = 0; i < partials.length; i++) {
        const ratio = partials[i][0];
        const amp = partials[i][1];
        const tailMul = partials[i][2];
        const dur = sustain * tailMul;

        const osc = ac.createOscillator();
        osc.type = i === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(baseFreq * ratio * (0.997 + Math.random() * 0.006), t);

        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(amp, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        osc.connect(g);
        g.connect(sfxBus);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      }
    }
  }

  // 2. Bone-rattling punch hit: sub thump + meaty body + leather crack + optional counter chime
  function sfxPunchHit(power = 0.75, isCounter = false, isBody = false) {
    const ac = ensureReady();
    if (!ac) return;

    const p = clamp(power, 0.25, 1.45);
    const t = ac.currentTime;
    const pitchJitter = 0.94 + Math.random() * 0.12;

    // Layer A: Sub-bass thump
    const sub = ac.createOscillator();
    sub.type = 'sine';
    const subStart = (isBody ? 122 : 148) * pitchJitter;
    const subEnd = isBody ? 31 : 38;
    const subDur = (isBody ? 0.22 : 0.16) * (0.85 + p * 0.25);
    sub.frequency.setValueAtTime(subStart, t);
    sub.frequency.exponentialRampToValueAtTime(subEnd, t + subDur);

    const subG = ac.createGain();
    subG.gain.setValueAtTime(0.0001, t);
    subG.gain.linearRampToValueAtTime(clamp(0.42 * p + (isCounter ? 0.14 : 0), 0.18, 0.78), t + 0.005);
    subG.gain.exponentialRampToValueAtTime(0.0001, t + subDur);

    sub.connect(subG);
    subG.connect(sfxBus);
    sub.start(t);
    sub.stop(t + subDur + 0.02);

    // Layer B: Mid-low glove impact body
    const body = ac.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime((isBody ? 185 : 265) * pitchJitter, t);
    body.frequency.exponentialRampToValueAtTime(isBody ? 52 : 66, t + 0.085);

    const bodyG = ac.createGain();
    bodyG.gain.setValueAtTime(0.0001, t);
    bodyG.gain.linearRampToValueAtTime(clamp(0.28 * p, 0.1, 0.44), t + 0.003);
    bodyG.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);

    body.connect(bodyG);
    bodyG.connect(sfxBus);
    body.start(t);
    body.stop(t + 0.11);

    // Layer C: Crisp leather slap/crack
    const crackDur = 0.048 + p * 0.028;
    const crackFreq = isBody ? 620 + p * 180 : 1480 + p * 720;
    playNoiseBurst(
      ac,
      whiteNoiseBuf,
      sfxBus,
      t,
      crackDur,
      'bandpass',
      crackFreq * pitchJitter,
      crackFreq * 0.42,
      isBody ? 0.9 : 1.15,
      clamp(0.32 * p, 0.14, 0.56)
    );

    // Layer D: Golden counter-punch chime accent
    if (isCounter) {
      const notes = [1174.66, 1760.0];
      for (let i = 0; i < notes.length; i++) {
        const osc = ac.createOscillator();
        osc.type = 'sine';
        const nt = t + i * 0.028;
        osc.frequency.setValueAtTime(notes[i], nt);

        const ng = ac.createGain();
        ng.gain.setValueAtTime(0.0001, nt);
        ng.gain.linearRampToValueAtTime(i === 0 ? 0.16 : 0.11, nt + 0.006);
        ng.gain.exponentialRampToValueAtTime(0.0001, nt + 0.34);

        osc.connect(ng);
        ng.connect(sfxBus);
        osc.start(nt);
        osc.stop(nt + 0.36);
      }
    }
  }

  // 3. Heavy muffled double-glove guard thud
  function sfxBlock() {
    const ac = ensureReady();
    if (!ac) return;

    const now = ac.currentTime;
    const j = 0.94 + Math.random() * 0.12;

    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.022;
      const scale = i === 0 ? 1.0 : 0.58;

      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime((i === 0 ? 96 : 82) * j, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.09);

      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.26 * scale, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.095);

      osc.connect(g);
      g.connect(sfxBus);
      osc.start(t);
      osc.stop(t + 0.11);

      playNoiseBurst(
        ac,
        pinkNoiseBuf,
        sfxBus,
        t,
        0.075,
        'lowpass',
        360 * j,
        180,
        0.8,
        0.24 * scale
      );
    }
  }

  // 4. Fast filtered air whoosh on missed punches
  function sfxWhiff(heavy = false) {
    const ac = ensureReady();
    if (!ac) return;

    const t = ac.currentTime;
    if (t - lastWhiffAt < 0.055) return;
    lastWhiffAt = t;

    const dur = heavy ? 0.18 : 0.10;
    const buf = heavy ? pinkNoiseBuf : whiteNoiseBuf;
    const fStart = (heavy ? 920 : 2100) * (0.9 + Math.random() * 0.2);
    const fEnd = heavy ? 220 : 620;
    playNoiseBurst(ac, buf, sfxBus, t, dur, 'bandpass', fStart, fEnd, 1.3, heavy ? 0.28 : 0.14);
  }

  // 5. Clean crystalline counter-window ready ping
  function sfxPerfectSlip() {
    const ac = ensureReady();
    if (!ac) return;

    const t = ac.currentTime;
    playNoiseBurst(ac, whiteNoiseBuf, sfxBus, t, 0.085, 'bandpass', 1800, 760, 1.4, 0.12);

    const tones = [
      [880.0, 0.0, 0.13, 0.24],
      [1318.5, 0.032, 0.11, 0.30],
      [1760.0, 0.058, 0.07, 0.34],
    ];
    for (let i = 0; i < tones.length; i++) {
      const freq = tones[i][0];
      const off = tones[i][1];
      const amp = tones[i][2];
      const dur = tones[i][3];

      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + off);

      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t + off);
      g.gain.linearRampToValueAtTime(amp, t + off + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + off + dur);

      osc.connect(g);
      g.connect(sfxBus);
      osc.start(t + off);
      osc.stop(t + off + dur + 0.02);
    }
  }

  // 6. Guard Break: crisp crystalline shatter + heavy low boom
  function sfxGuardBreak() {
    const ac = ensureReady();
    if (!ac) return;

    const t = ac.currentTime;

    // Low boom
    const boom = ac.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(160, t);
    boom.frequency.exponentialRampToValueAtTime(28, t + 0.38);
    const bg = ac.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.linearRampToValueAtTime(0.55, t + 0.008);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    boom.connect(bg);
    bg.connect(sfxBus);
    boom.start(t);
    boom.stop(t + 0.44);

    // Mid crunch & high scatter burst
    playNoiseBurst(ac, whiteNoiseBuf, sfxBus, t, 0.14, 'bandpass', 1400, 420, 0.9, 0.38);
    playNoiseBurst(ac, whiteNoiseBuf, sfxBus, t + 0.02, 0.22, 'highpass', 3200, 1800, 0.7, 0.18);

    // Glassy fracture shards
    const shards = [1920, 2580, 3260, 4180];
    for (let i = 0; i < shards.length; i++) {
      const st = t + i * 0.015 + Math.random() * 0.012;
      const osc = ac.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(shards[i] * (0.94 + Math.random() * 0.12), st);
      osc.frequency.exponentialRampToValueAtTime(shards[i] * 0.55, st + 0.16);

      const sg = ac.createGain();
      sg.gain.setValueAtTime(0.0001, st);
      sg.gain.linearRampToValueAtTime(0.11, st + 0.004);
      sg.gain.exponentialRampToValueAtTime(0.0001, st + 0.18);

      osc.connect(sg);
      sg.connect(sfxBus);
      osc.start(st);
      osc.stop(st + 0.2);
    }
  }

  // 7. Knockdown: cinematic sub-drop + delayed canvas bounce + crowd gasp/roar
  function sfxKnockdown() {
    const ac = ensureReady();
    if (!ac) return;

    const t = ac.currentTime;

    // Cinematic sub-drop
    const drop = ac.createOscillator();
    drop.type = 'sine';
    drop.frequency.setValueAtTime(118, t);
    drop.frequency.exponentialRampToValueAtTime(22, t + 0.85);
    const dg = ac.createGain();
    dg.gain.setValueAtTime(0.0001, t);
    dg.gain.linearRampToValueAtTime(0.68, t + 0.012);
    dg.gain.exponentialRampToValueAtTime(0.0001, t + 0.92);
    drop.connect(dg);
    dg.connect(sfxBus);
    drop.start(t);
    drop.stop(t + 0.95);

    // Delayed hollow wooden canvas thud + subtle second bounce
    const bounces = [
      [0.21, 1.0],
      [0.37, 0.38],
    ];
    for (let i = 0; i < bounces.length; i++) {
      const bt = t + bounces[i][0];
      const scale = bounces[i][1];

      const thud = ac.createOscillator();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(128, bt);
      thud.frequency.exponentialRampToValueAtTime(42, bt + 0.14);

      const tg = ac.createGain();
      tg.gain.setValueAtTime(0.0001, bt);
      tg.gain.linearRampToValueAtTime(0.42 * scale, bt + 0.008);
      tg.gain.exponentialRampToValueAtTime(0.0001, bt + 0.18);

      thud.connect(tg);
      tg.connect(sfxBus);
      thud.start(bt);
      thud.stop(bt + 0.2);

      playNoiseBurst(ac, pinkNoiseBuf, sfxBus, bt, 0.14, 'bandpass', 240, 95, 1.2, 0.34 * scale);
    }

    // Immediate crowd gasp melting into full stadium roar
    playNoiseBurst(ac, pinkNoiseBuf, sfxBus, t + 0.05, 0.32, 'bandpass', 640, 1280, 1.8, 0.22);
    sfxCrowdSwell(1.0);
  }

  // 8. Authoritative referee count pulse (1..10, extra weight on 10!)
  function sfxCount(n = 1) {
    const ac = ensureReady();
    if (!ac) return;

    const num = clamp(Math.floor(n || 1), 1, 10);
    const t = ac.currentTime;
    const rise = 1 + num * 0.038;
    const isTen = num === 10;

    // Low floor pulse
    const low = ac.createOscillator();
    low.type = 'sine';
    low.frequency.setValueAtTime(isTen ? 98 : 112 * rise * 0.85, t);
    low.frequency.exponentialRampToValueAtTime(isTen ? 30 : 48, t + (isTen ? 0.55 : 0.19));

    const lg = ac.createGain();
    lg.gain.setValueAtTime(0.0001, t);
    lg.gain.linearRampToValueAtTime(isTen ? 0.58 : 0.34, t + 0.007);
    lg.gain.exponentialRampToValueAtTime(0.0001, t + (isTen ? 0.6 : 0.22));
    low.connect(lg);
    lg.connect(sfxBus);
    low.start(t);
    low.stop(t + (isTen ? 0.64 : 0.25));

    // Crisp referee pulse ping
    const ping = ac.createOscillator();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(isTen ? 330 : 420 * rise, t);
    const pg = ac.createGain();
    pg.gain.setValueAtTime(0.0001, t);
    pg.gain.linearRampToValueAtTime(isTen ? 0.22 : 0.14, t + 0.005);
    pg.gain.exponentialRampToValueAtTime(0.0001, t + (isTen ? 0.42 : 0.15));
    ping.connect(pg);
    pg.connect(sfxBus);
    ping.start(t);
    ping.stop(t + (isTen ? 0.45 : 0.18));
  }

  // 9. Warm stadium crowd roar swell (bandpass-filtered looping pink noise, zero GC)
  function sfxCrowdSwell(intensity = 0.7) {
    const ac = ensureReady();
    if (!ac) return;

    const t = ac.currentTime;
    const inten = clamp(intensity, 0.15, 1.2);
    if (activeCrowdVoices >= 2 && t - lastCrowdAt < 0.28) return;
    lastCrowdAt = t;
    activeCrowdVoices++;

    const attack = 0.22 + inten * 0.16;
    const hold = 0.35 + inten * 0.45;
    const release = 0.95 + inten * 0.85;
    const totalDur = attack + hold + release;

    const src = ac.createBufferSource();
    src.buffer = pinkNoiseBuf;
    src.loop = true;
    const startOffset = Math.random() * 1.4;

    // Dual warm formant bands: chesty arena bed + excited crowd mid-roar
    const lowBand = ac.createBiquadFilter();
    lowBand.type = 'bandpass';
    lowBand.Q.setValueAtTime(0.85, t);
    lowBand.frequency.setValueAtTime(320, t);
    lowBand.frequency.linearRampToValueAtTime(420 + inten * 110, t + attack + hold * 0.4);
    lowBand.frequency.linearRampToValueAtTime(280, t + totalDur);

    const highBand = ac.createBiquadFilter();
    highBand.type = 'bandpass';
    highBand.Q.setValueAtTime(1.15, t);
    highBand.frequency.setValueAtTime(760, t);
    highBand.frequency.linearRampToValueAtTime(1080 + inten * 320, t + attack + hold * 0.35);
    highBand.frequency.linearRampToValueAtTime(640, t + totalDur);

    const lowG = ac.createGain();
    lowG.gain.setValueAtTime(0.7, t);

    const highG = ac.createGain();
    highG.gain.setValueAtTime(0.45, t);

    const env = ac.createGain();
    const peak = clamp(0.18 + inten * 0.26, 0.12, 0.48);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(peak, t + attack);
    env.gain.setValueAtTime(peak * 0.92, t + attack + hold);
    env.gain.exponentialRampToValueAtTime(0.0001, t + totalDur);

    src.connect(lowBand);
    src.connect(highBand);
    lowBand.connect(lowG);
    highBand.connect(highG);
    lowG.connect(env);
    highG.connect(env);
    env.connect(sfxBus);

    src.onended = () => {
      activeCrowdVoices = Math.max(0, activeCrowdVoices - 1);
    };

    src.start(t, startOffset);
    src.stop(t + totalDur + 0.04);
  }

  // 10. Subtle low double-pulse heartbeat ("lub-dub") when fighter is Rocked
  function sfxHeartbeat() {
    const ac = ensureReady();
    if (!ac) return;

    const now = ac.currentTime;
    const beats = [
      [0.0, 62, 33, 0.34, 0.16],
      [0.21, 76, 39, 0.22, 0.13],
    ];

    for (let i = 0; i < beats.length; i++) {
      const t = now + beats[i][0];
      const f0 = beats[i][1];
      const f1 = beats[i][2];
      const amp = beats[i][3];
      const dur = beats[i][4];

      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + dur);

      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(g);
      g.connect(sfxBus);
      osc.start(t);
      osc.stop(t + dur + 0.02);

      playNoiseBurst(ac, pinkNoiseBuf, sfxBus, t, dur * 0.7, 'lowpass', 130, 70, 0.7, amp * 0.35);
    }
  }

  return {
    unlock,
    setEnabled,
    toggle,
    isEnabled,
    sfxBell,
    sfxPunchHit,
    sfxBlock,
    sfxWhiff,
    sfxPerfectSlip,
    sfxGuardBreak,
    sfxKnockdown,
    sfxCount,
    sfxCrowdSwell,
    sfxHeartbeat,
  };
})();
