(() => {
  'use strict';

  const THREE = window.THREE;
  if (!THREE) throw new Error('window.THREE (0.180.0) must be loaded before game.js');

  // =========================================================================
  // 1. MATH, ZERO-GC SCRATCH & CONSTANTS
  // =========================================================================

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutQuad = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const gauss = (x, mu, sig) => {
    const d = (x - mu) / sig;
    return Math.exp(-d * d);
  };

  // Module-scope scratch objects (never allocate inside loops)
  const _v3a = new THREE.Vector3();
  const _v3b = new THREE.Vector3();
  const _v3c = new THREE.Vector3();
  const _v3d = new THREE.Vector3();
  const _v3e = new THREE.Vector3();
  const _upY = new THREE.Vector3(0, 1, 0);
  const _quatA = new THREE.Quaternion();
  const _quatB = new THREE.Quaternion();
  const _mat4A = new THREE.Matrix4();
  const _colorA = new THREE.Color();
  const _colorB = new THREE.Color();
  const _dummy = new THREE.Object3D();
  const _ikL = { thighX: 0, shinX: 0 };
  const _ikR = { thighX: 0, shinX: 0 };

  // Ring geometry constants
  const RING_HALF = 4.2;           // 8.4m x 8.4m deck
  const ROPE_OFFSET = 3.72;        // rope anchor square
  const POST_OFFSET = 3.96;        // corner posts outside rope ends
  const ROPE_Y = [0.34, 0.67, 1.00, 1.33];
  const ROPE_COLORS = [0xf2efe6, 0x2662e8, 0xd82038, 0xe8b93c]; // bottom→top: cream, cobalt, crimson, gold

  // Base skeletal dimensions (meters)
  const BASE_UPPER_ARM_LEN = 0.30;
  const BASE_FOREARM_LEN = 0.29;
  const BASE_THIGH_LEN = 0.43;
  const BASE_SHIN_LEN = 0.42;
  const ANKLE_TO_SOLE = 0.080;

  // Archetypes with distinct silhouettes (pre-allocated colors)
  const ARCHETYPES = {
    technician: {
      id: 'technician',
      heightScale: 1.00,
      torsoWidth: 1.00,
      torsoDepth: 1.00,
      shoulderX: 0.250,
      armLen: 1.00,
      armBulk: 1.00,
      gloveScale: 1.00,
      legScale: 1.00,
      legBulk: 1.00,
      headScale: 1.00,
      neckScale: 1.00,
      hair: 'fade',
      beard: false,
      headband: true,
      headbandDouble: false,
      skin: new THREE.Color(0xc9926d),
      hairColor: new THREE.Color(0x1f1916),
    },
    slugger: {
      id: 'slugger',
      heightScale: 1.02,
      torsoWidth: 1.18,
      torsoDepth: 1.13,
      shoulderX: 0.292,
      armLen: 0.99,
      armBulk: 1.18,
      gloveScale: 1.14,
      legScale: 0.98,
      legBulk: 1.15,
      headScale: 1.04,
      neckScale: 1.24,
      hair: 'buzz',
      beard: true,
      headband: false,
      headbandDouble: false,
      skin: new THREE.Color(0x9b6342),
      hairColor: new THREE.Color(0x181310),
    },
    phantom: {
      id: 'phantom',
      heightScale: 1.07,
      torsoWidth: 0.89,
      torsoDepth: 0.92,
      shoulderX: 0.232,
      armLen: 1.12,
      armBulk: 0.88,
      gloveScale: 0.95,
      legScale: 1.08,
      legBulk: 0.89,
      headScale: 0.96,
      neckScale: 0.92,
      hair: 'braids',
      beard: false,
      headband: true,
      headbandDouble: true,
      skin: new THREE.Color(0xd9a784),
      hairColor: new THREE.Color(0x211813),
    },
    ironchin: {
      id: 'ironchin',
      heightScale: 0.93,
      torsoWidth: 1.22,
      torsoDepth: 1.18,
      shoulderX: 0.285,
      armLen: 0.93,
      armBulk: 1.22,
      gloveScale: 1.12,
      legScale: 0.91,
      legBulk: 1.20,
      headScale: 1.08,
      neckScale: 1.32,
      hair: 'cropped',
      beard: true,
      headband: false,
      headbandDouble: false,
      skin: new THREE.Color(0xb67b54),
      hairColor: new THREE.Color(0x1b1614),
    },
  };

  // 6 championship glove/trunk kits (pre-allocated colors = zero GC in applyBoxerLook)
  const KITS = {
    crimson: {
      primary: new THREE.Color(0xc8182d),
      secondary: new THREE.Color(0xf4f0e8),
      trim: new THREE.Color(0xf0c24b),
      emissive: new THREE.Color(0xff384f),
      band: new THREE.Color(0xe62940),
      boot: new THREE.Color(0x1a1a22),
      bootAccent: new THREE.Color(0xd9263c),
    },
    cobalt: {
      primary: new THREE.Color(0x165be0),
      secondary: new THREE.Color(0xf4f6fa),
      trim: new THREE.Color(0xdce8ff),
      emissive: new THREE.Color(0x3a92ff),
      band: new THREE.Color(0x2a76ff),
      boot: new THREE.Color(0x111726),
      bootAccent: new THREE.Color(0x3b86ff),
    },
    gold: {
      primary: new THREE.Color(0xd6a026),
      secondary: new THREE.Color(0x161414),
      trim: new THREE.Color(0xffe17c),
      emissive: new THREE.Color(0xffc83b),
      band: new THREE.Color(0xf0bf3d),
      boot: new THREE.Color(0x181512),
      bootAccent: new THREE.Color(0xf0c24b),
    },
    emerald: {
      primary: new THREE.Color(0x118f5b),
      secondary: new THREE.Color(0xf2efe4),
      trim: new THREE.Color(0xe8c456),
      emissive: new THREE.Color(0x26e28f),
      band: new THREE.Color(0x1cb876),
      boot: new THREE.Color(0x121c18),
      bootAccent: new THREE.Color(0x22c882),
    },
    obsidian: {
      primary: new THREE.Color(0x21232c),
      secondary: new THREE.Color(0xca9d36),
      trim: new THREE.Color(0xf0c95c),
      emissive: new THREE.Color(0xffb838),
      band: new THREE.Color(0xd9ad3c),
      boot: new THREE.Color(0x0f1015),
      bootAccent: new THREE.Color(0xe0b646),
    },
    frost: {
      primary: new THREE.Color(0xdce9f5),
      secondary: new THREE.Color(0x1b4c7a),
      trim: new THREE.Color(0x58d4ff),
      emissive: new THREE.Color(0x64dcff),
      band: new THREE.Color(0x4fc8ff),
      boot: new THREE.Color(0x182534),
      bootAccent: new THREE.Color(0x64d6ff),
    },
  };

  // =========================================================================
  // 2. POST-PROCESSING PIPELINE (EffectComposer + UnrealBloomPass + OutputPass)
  // =========================================================================

  function createPostPipeline(renderer, scene, camera) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const size = renderer.getSize(new THREE.Vector2());
    const pr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(pr);

    const composer = new THREE.EffectComposer(renderer);
    const renderPass = new THREE.RenderPass(scene, camera);
    const bw = Math.max(128, Math.floor(size.x * 0.5));
    const bh = Math.max(128, Math.floor(size.y * 0.5));
    const bloomPass = new THREE.UnrealBloomPass(
      new THREE.Vector2(bw, bh),
      0.28,  // strength (crisp HDR glow, zero haze wash on skin)
      0.30,  // radius
      1.24   // threshold (only true HDR emissives/sparks/flashes bloom)
    );
    const outputPass = new THREE.OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);
    composer.setPixelRatio(pr);
    composer.setSize(size.x, size.y);
    bloomPass.setSize(bw, bh);

    return { composer, renderPass, bloomPass, outputPass };
  }

  function resizePostPipeline(pipeline, renderer, camera, width, height) {
    const w = Math.max(1, width | 0);
    const h = Math.max(1, height | 0);
    const pr = Math.min(window.devicePixelRatio || 1, 1.5);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    pipeline.composer.setPixelRatio(pr);
    pipeline.composer.setSize(w, h);
    pipeline.bloomPass.setSize(Math.max(128, Math.floor(w * 0.5)), Math.max(128, Math.floor(h * 0.5)));
  }

  // =========================================================================
  // 3. PROCEDURAL CANVAS TEXTURES & PMREM ENVIRONMENT
  // =========================================================================

  let _sharedGloveTex = null;
  let _sharedFlashTex = null;
  let _sharedSkinTex = null;
  let _sharedBootLaceTex = null;

  function getSkinTextures() {
    if (_sharedSkinTex) return _sharedSkinTex;
    const W = 512, H = 512;
    const aCan = document.createElement('canvas');
    aCan.width = W; aCan.height = H;
    const a = aCan.getContext('2d');
    a.fillStyle = '#f3eae4';
    a.fillRect(0, 0, W, H);

    const softEllipse = (ctx, x, y, rx, ry, color, alpha) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };

    for (const cx of [0, W]) {
      softEllipse(a, cx, H * 0.27, 16, 56, '#966b5e', 0.30);
      softEllipse(a, cx, H * 0.62, 11, 130, '#8d6558', 0.26);
      softEllipse(a, cx + 52, H * 0.36, 48, 12, '#8b6154', 0.34);
      softEllipse(a, cx - 52, H * 0.36, 48, 12, '#8b6154', 0.34);
      softEllipse(a, cx + 54, H * 0.27, 46, 36, '#fff8f2', 0.42);
      softEllipse(a, cx - 54, H * 0.27, 46, 36, '#fff8f2', 0.42);
      for (let r = 0; r < 3; r++) {
        const y = H * (0.48 + r * 0.11);
        softEllipse(a, cx + 26, y, 22, 16, '#fff6ee', 0.22);
        softEllipse(a, cx - 26, y, 22, 16, '#fff6ee', 0.22);
        softEllipse(a, cx + 26, y + 20, 24, 6, '#8b6256', 0.22);
        softEllipse(a, cx - 26, y + 20, 24, 6, '#8b6256', 0.22);
      }
      softEllipse(a, cx + 58, H * 0.13, 38, 10, '#8f6559', 0.26);
      softEllipse(a, cx - 58, H * 0.13, 38, 10, '#8f6559', 0.26);
      softEllipse(a, cx + 86, H * 0.68, 18, 92, '#855c50', 0.28);
      softEllipse(a, cx - 86, H * 0.68, 18, 92, '#855c50', 0.28);
    }
    softEllipse(a, W * 0.5, H * 0.48, 16, 195, '#865d52', 0.34);
    softEllipse(a, W * 0.40, H * 0.28, 36, 48, '#fff7f0', 0.26);
    softEllipse(a, W * 0.60, H * 0.28, 36, 48, '#fff7f0', 0.26);
    for (const sx of [W * 0.22, W * 0.78]) {
      for (let i = 0; i < 4; i++) softEllipse(a, sx, H * (0.43 + i * 0.06), 24, 7, '#8f6659', 0.16);
    }
    const rand = seededRand(2026);
    for (let i = 0; i < 3200; i++) {
      const shade = rand() > 0.5 ? 255 : 165;
      a.fillStyle = `rgba(${shade},${shade - 10},${shade - 16},${0.025 + rand() * 0.03})`;
      a.fillRect(rand() * W, rand() * H, 2, 2);
    }

    const rCan = document.createElement('canvas');
    rCan.width = 256; rCan.height = 256;
    const r = rCan.getContext('2d');
    r.fillStyle = '#9c9c9c';
    r.fillRect(0, 0, 256, 256);
    for (const cx of [0, 256]) {
      softEllipse(r, cx, 70, 72, 48, '#585858', 0.72);
      softEllipse(r, cx, 150, 32, 68, '#6a6a6a', 0.55);
    }
    softEllipse(r, 128, 72, 68, 52, '#5c5c5c', 0.68);
    for (let i = 0; i < 220; i++) {
      const g = 110 + ((rand() * 58) | 0);
      r.fillStyle = `rgba(${g},${g},${g},0.16)`;
      r.beginPath(); r.arc(rand() * 256, rand() * 256, 2 + rand() * 7, 0, Math.PI * 2); r.fill();
    }

    const bCan = document.createElement('canvas');
    bCan.width = 256; bCan.height = 256;
    const b = bCan.getContext('2d');
    b.fillStyle = '#808080';
    b.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2800; i++) {
      const g = 108 + ((rand() * 44) | 0);
      b.fillStyle = `rgb(${g},${g},${g})`;
      b.fillRect(rand() * 256, rand() * 256, 1.5, 1.5);
    }
    b.strokeStyle = 'rgba(168,168,168,0.22)';
    b.lineWidth = 1.4;
    for (let i = 0; i < 16; i++) {
      const x0 = rand() * 256, y0 = rand() * 256;
      b.beginPath();
      b.moveTo(x0, y0);
      b.bezierCurveTo(x0 + 12, y0 + 18, x0 - 10, y0 + 36, x0 + (rand() - 0.5) * 18, y0 + 54);
      b.stroke();
    }

    const map = new THREE.CanvasTexture(aCan);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    const roughnessMap = new THREE.CanvasTexture(rCan);
    roughnessMap.wrapS = THREE.RepeatWrapping;
    const bumpMap = new THREE.CanvasTexture(bCan);
    bumpMap.wrapS = THREE.RepeatWrapping;

    _sharedSkinTex = { map, roughnessMap, bumpMap };
    return _sharedSkinTex;
  }

  function getBootLaceTexture() {
    if (_sharedBootLaceTex) return _sharedBootLaceTex;
    const c = document.createElement('canvas');
    c.width = 64; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#14161d';
    ctx.fillRect(0, 0, 64, 256);
    ctx.strokeStyle = '#f4f2ec';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let y = 20; y < 236; y += 26) {
      ctx.beginPath(); ctx.moveTo(10, y); ctx.lineTo(54, y + 18); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(54, y); ctx.lineTo(10, y + 18); ctx.stroke();
    }
    _sharedBootLaceTex = new THREE.CanvasTexture(c);
    _sharedBootLaceTex.colorSpace = THREE.SRGBColorSpace;
    return _sharedBootLaceTex;
  }

  function seededRand(seed) {
    let s = seed | 0;
    return () => {
      s = (s * 1664525 + 1013904223) | 0;
      return ((s >>> 0) / 4294967296);
    };
  }

  function createRingMatTextures(maxAniso) {
    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const rand = seededRand(1974);

    // Base championship slate-blue canvas
    ctx.fillStyle = '#1b2435';
    ctx.fillRect(0, 0, size, size);

    // Subtle overhead arena pool vignette
    const vg = ctx.createRadialGradient(512, 512, 80, 512, 512, 560);
    vg.addColorStop(0, 'rgba(206, 214, 228, 0.20)');
    vg.addColorStop(0.55, 'rgba(92, 108, 134, 0.10)');
    vg.addColorStop(1, 'rgba(6, 9, 16, 0.45)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, size, size);

    // Fine woven canvas cross-hatch
    ctx.strokeStyle = 'rgba(255,255,255,0.032)';
    ctx.lineWidth = 1;
    for (let i = 0; i < size; i += 4) {
      ctx.beginPath();
      ctx.moveTo(i + 0.5, 0);
      ctx.lineTo(i + 0.5, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i + 0.5);
      ctx.lineTo(size, i + 0.5);
      ctx.stroke();
    }

    // Outer championship apron border stripe
    const pad = 58;
    ctx.strokeStyle = '#d9ae45';
    ctx.lineWidth = 8;
    ctx.strokeRect(pad, pad, size - pad * 2, size - pad * 2);
    ctx.strokeStyle = 'rgba(244,240,228,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad + 18, pad + 18, size - (pad + 18) * 2, size - (pad + 18) * 2);

    // Corner triangles: Red on -X (left in UV), Blue on +X (right in UV)
    ctx.fillStyle = 'rgba(196, 28, 48, 0.72)';
    ctx.beginPath();
    ctx.moveTo(pad + 4, pad + 4);
    ctx.lineTo(pad + 200, pad + 4);
    ctx.lineTo(pad + 4, pad + 200);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(28, 92, 214, 0.72)';
    ctx.beginPath();
    ctx.moveTo(size - pad - 4, pad + 4);
    ctx.lineTo(size - pad - 200, pad + 4);
    ctx.lineTo(size - pad - 4, pad + 200);
    ctx.closePath();
    ctx.fill();

    // Neutral corner white subtle wedges (foreground corners)
    ctx.fillStyle = 'rgba(232, 234, 238, 0.35)';
    ctx.beginPath();
    ctx.moveTo(pad + 4, size - pad - 4);
    ctx.lineTo(pad + 140, size - pad - 4);
    ctx.lineTo(pad + 4, size - pad - 140);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(size - pad - 4, size - pad - 4);
    ctx.lineTo(size - pad - 140, size - pad - 4);
    ctx.lineTo(size - pad - 4, size - pad - 140);
    ctx.closePath();
    ctx.fill();

    // Rosin dust & shoe scuff marks near fight lane
    for (let i = 0; i < 65; i++) {
      const x = 220 + rand() * 584;
      const y = 340 + rand() * 344;
      const r = 10 + rand() * 44;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      const bright = rand() > 0.42;
      g.addColorStop(0, bright ? 'rgba(238, 240, 244, 0.045)' : 'rgba(8, 10, 16, 0.065)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(10, 12, 18, 0.14)';
    for (let i = 0; i < 36; i++) {
      const x = 260 + rand() * 504;
      const y = 390 + rand() * 244;
      const a = rand() * Math.PI * 2;
      ctx.lineWidth = 2 + rand() * 3.5;
      ctx.beginPath();
      ctx.arc(x, y, 14 + rand() * 30, a, a + 0.55 + rand() * 0.6);
      ctx.stroke();
    }

    // Center gold championship medallion: RING KINGS
    ctx.save();
    ctx.translate(512, 512);

    ctx.fillStyle = 'rgba(12, 16, 26, 0.58)';
    ctx.beginPath();
    ctx.arc(0, 0, 198, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e5b94c';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 192, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 232, 152, 0.72)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 174, 0, Math.PI * 2);
    ctx.stroke();

    // Stylized crown emblem
    ctx.fillStyle = '#f0c552';
    ctx.beginPath();
    ctx.moveTo(-58, -42);
    ctx.lineTo(-70, -104);
    ctx.lineTo(-28, -72);
    ctx.lineTo(0, -118);
    ctx.lineTo(28, -72);
    ctx.lineTo(70, -104);
    ctx.lineTo(58, -42);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-58, -36, 116, 12);

    // Bold emblem typography
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8e094';
    ctx.font = '900 72px system-ui, -apple-system, sans-serif';
    ctx.fillText('RING', 0, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 66px system-ui, -apple-system, sans-serif';
    ctx.fillText('KINGS', 0, 78);

    ctx.fillStyle = '#e5b94c';
    ctx.font = '700 18px system-ui, -apple-system, sans-serif';
    ctx.fillText('CHAMPIONSHIP BOXING', 0, 128);
    ctx.restore();

    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = maxAniso;

    // Matching roughnessMap (data texture -> keep NoColorSpace)
    const rSize = 512;
    const rCanvas = document.createElement('canvas');
    rCanvas.width = rSize;
    rCanvas.height = rSize;
    const rCtx = rCanvas.getContext('2d');
    const rg = rCtx.createRadialGradient(256, 256, 30, 256, 256, 290);
    rg.addColorStop(0, '#a8a8a8');  // center slightly smoother worn rosin
    rg.addColorStop(0.65, '#cfcfcf');
    rg.addColorStop(1, '#ececec');  // edges drier canvas
    rCtx.fillStyle = rg;
    rCtx.fillRect(0, 0, rSize, rSize);
    for (let i = 0; i < 40; i++) {
      rCtx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(90,90,90,0.09)';
      rCtx.beginPath();
      rCtx.arc(100 + rand() * 312, 130 + rand() * 252, 12 + rand() * 30, 0, Math.PI * 2);
      rCtx.fill();
    }
    const roughnessMap = new THREE.CanvasTexture(rCanvas);
    roughnessMap.anisotropy = maxAniso;

    return { map, roughnessMap };
  }

  function createApronTexture(maxAniso) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#121826');
    grad.addColorStop(0.15, '#0b0f18');
    grad.addColorStop(1, '#05070c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 256);

    // Subtle top gold piping & bottom trim
    ctx.fillStyle = '#d9ae45';
    ctx.fillRect(0, 8, 1024, 10);
    ctx.fillRect(0, 224, 1024, 6);

    // Left red / right blue angled accents
    ctx.fillStyle = 'rgba(200, 24, 46, 0.8)';
    ctx.fillRect(0, 18, 128, 206);
    ctx.fillStyle = 'rgba(24, 88, 210, 0.8)';
    ctx.fillRect(896, 18, 128, 206);

    // Center apron text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2ca58';
    ctx.font = '900 92px system-ui, -apple-system, sans-serif';
    ctx.fillText('RING KINGS', 512, 114);
    ctx.fillStyle = 'rgba(240,242,248,0.65)';
    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.fillText('WORLD CHAMPIONSHIP • LIVE', 512, 178);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  }

  function createJumbotronTexture(maxAniso) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#07090f';
    ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = '#ffbe3d';
    ctx.fillRect(0, 0, 1024, 8);
    ctx.fillRect(0, 120, 1024, 8);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 54px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#ffdf86';
    ctx.fillText('★  RING KINGS  •  TITLE BOUT  •  LIVE  ★', 512, 66);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    tex.anisotropy = maxAniso;
    return tex;
  }

  function getGloveLeatherTextures() {
    if (_sharedGloveTex) return _sharedGloveTex;
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const rand = seededRand(881);

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, size, size);
    // Fine pebbled leather grain
    for (let i = 0; i < 2400; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const g = 96 + (rand() * 68) | 0;
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.beginPath();
      ctx.arc(x, y, 1 + rand() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Stitched seam lines
    ctx.strokeStyle = '#383838';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 128);
    ctx.lineTo(256, 128);
    ctx.stroke();
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 123);
    ctx.lineTo(256, 123);
    ctx.moveTo(0, 133);
    ctx.lineTo(256, 133);
    ctx.stroke();

    const bumpMap = new THREE.CanvasTexture(c);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(2, 2);

    _sharedGloveTex = { bumpMap };
    return _sharedGloveTex;
  }

  function getFlashSpriteTexture() {
    if (_sharedFlashTex) return _sharedFlashTex;
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 60);
    g.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    g.addColorStop(0.18, 'rgba(230, 242, 255, 0.85)');
    g.addColorStop(0.50, 'rgba(170, 205, 255, 0.16)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);

    // Subtle starburst spikes
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(64, 6); ctx.lineTo(64, 122);
    ctx.moveTo(6, 64); ctx.lineTo(122, 64);
    ctx.lineWidth = 1.6;
    ctx.moveTo(22, 22); ctx.lineTo(106, 106);
    ctx.moveTo(106, 22); ctx.lineTo(22, 106);
    ctx.stroke();

    _sharedFlashTex = new THREE.CanvasTexture(c);
    _sharedFlashTex.colorSpace = THREE.SRGBColorSpace;
    return _sharedFlashTex;
  }

  function bakeArenaPMREM(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();

    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x090d18);

    const softGeos = [];
    const softMats = [];
    const addPanel = (color, intensity, w, h, pos, lookAt) => {
      const g = new THREE.PlaneGeometry(w, h);
      const m = new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(intensity),
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
      envScene.add(mesh);
      softGeos.push(g);
      softMats.push(m);
    };

    // Overhead lighting truss softboxes for crisp leather/sweat speculars
    addPanel(0xfff4df, 3.6, 5.5, 2.2, [0, 8, 2.2], [0, 0, 0]);
    addPanel(0xfff4df, 3.0, 5.5, 2.2, [0, 8, -2.6], [0, 0, 0]);
    addPanel(0xffe7b8, 2.4, 3.2, 1.4, [4.5, 7.2, 0], [0, 0, 0]);
    addPanel(0xffe7b8, 2.4, 3.2, 1.4, [-4.5, 7.2, 0], [0, 0, 0]);
    // Corner crimson/cobalt rim reflection strips
    addPanel(0xff3852, 2.6, 8, 2.0, [-9, 3.2, -3.5], [0, 1, 0]);
    addPanel(0x2f8aff, 2.6, 8, 2.0, [9, 3.2, -3.5], [0, 1, 0]);
    // Subtle front fill card so leather reads in shadow
    addPanel(0xdce6ff, 0.95, 10, 3.0, [0, 2.8, 10], [0, 1, 0]);
    // Overhead golden jumbotron halo ring
    const ringGeo = new THREE.TorusGeometry(6.2, 0.28, 8, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffd060).multiplyScalar(2.0),
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 6.2;
    envScene.add(ring);
    softGeos.push(ringGeo);
    softMats.push(ringMat);

    const envRT = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    softGeos.forEach((g) => g.dispose());
    softMats.forEach((m) => m.dispose());
    return envRT.texture;
  }

  // =========================================================================
  // 4. VOLUMETRIC SPOTLIGHT CONE SHADER
  // =========================================================================

  function createVolumetricConeMaterial(hexColor, opacity) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(hexColor) },
        uOpacity: { value: opacity },
        uTime: { value: 0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vec4 mv = viewMatrix * wp;
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        varying vec3 vWorldPos;
        void main() {
          float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 2.1);
          float vert = pow(vUv.y, 1.35) * smoothstep(0.0, 0.16, 1.0 - vUv.y);
          float dust = 0.85 + 0.15 * sin(vUv.y * 16.0 - uTime * 0.85 + vWorldPos.x * 1.3);
          float alpha = edge * vert * dust * uOpacity;
          gl_FragColor = vec4(uColor * alpha * 1.4, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }

  // =========================================================================
  // 5. BUILD ARENA (buildArena(scene, renderer))
  // =========================================================================

  function buildArena(scene, renderer) {
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const group = new THREE.Group();
    scene.add(group);

    // Atmosphere & pre-baked PMREM
    scene.background = new THREE.Color(0x04060c);
    scene.fog = new THREE.FogExp2(0x050812, 0.023);
    scene.environment = bakeArenaPMREM(renderer);
    scene.environmentIntensity = 0.56;

    // --- Ring Canvas Deck (surface at y = 0) ---
    const matTex = createRingMatTextures(maxAniso);
    const deckMat = new THREE.MeshStandardMaterial({
      map: matTex.map,
      roughnessMap: matTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.04,
      envMapIntensity: 0.45,
    });
    const deckGeo = new THREE.BoxGeometry(RING_HALF * 2, 0.18, RING_HALF * 2);
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.y = -0.09; // exact top surface at y = 0.0
    deck.receiveShadow = true;
    group.add(deck);

    // Dark vinyl apron skirt below y = 0
    const apronTex = createApronTexture(maxAniso);
    const apronMat = new THREE.MeshStandardMaterial({
      map: apronTex,
      roughness: 0.72,
      metalness: 0.14,
      envMapIntensity: 0.5,
    });
    const skirtGeo = new THREE.BoxGeometry(RING_HALF * 2 - 0.04, 1.06, RING_HALF * 2 - 0.04);
    const skirt = new THREE.Mesh(skirtGeo, apronMat);
    skirt.position.y = -0.62; // bottom at -1.15m
    skirt.receiveShadow = true;
    group.add(skirt);

    // Edge steel lip molding
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x262a36,
      roughness: 0.35,
      metalness: 0.78,
    });
    const lipGeoX = new THREE.BoxGeometry(RING_HALF * 2 + 0.08, 0.06, 0.08);
    const lipGeoZ = new THREE.BoxGeometry(0.08, 0.06, RING_HALF * 2 + 0.08);
    [-RING_HALF, RING_HALF].forEach((p) => {
      const lx = new THREE.Mesh(lipGeoX, trimMat);
      lx.position.set(0, -0.03, p);
      group.add(lx);
      const lz = new THREE.Mesh(lipGeoZ, trimMat);
      lz.position.set(p, -0.03, 0);
      group.add(lz);
    });

    // Arena concrete floor at y = -1.15
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e15,
      roughness: 0.85,
      metalness: 0.12,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(46, 48), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.15;
    floor.receiveShadow = true;
    group.add(floor);

    // --- 4 Corner Posts, Cushions, Turnbuckles, Steps, Stools ---
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xc2cad6,
      roughness: 0.24,
      metalness: 0.90,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x1b1f29,
      roughness: 0.36,
      metalness: 0.75,
    });
    const cornerDefs = [
      { x: -POST_OFFSET, z: -POST_OFFSET, color: 0xcc1d32, angle: Math.PI * 0.25, label: 'red' },   // Red -X
      { x: POST_OFFSET, z: -POST_OFFSET, color: 0x1d62de, angle: -Math.PI * 0.25, label: 'blue' },   // Blue +X
      { x: -POST_OFFSET, z: POST_OFFSET, color: 0xe6e4de, angle: Math.PI * 0.75, label: 'whiteL' },  // Neutral
      { x: POST_OFFSET, z: POST_OFFSET, color: 0xe6e4de, angle: -Math.PI * 0.75, label: 'whiteR' },  // Neutral
    ];

    const postGeo = new THREE.CylinderGeometry(0.082, 0.088, 2.72, 16);
    const capGeo = new THREE.SphereGeometry(0.098, 16, 12);
    const tbBarGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.24, 10);
    const padSegGeo = new THREE.CapsuleGeometry(0.072, 1.06, 6, 12);

    for (const c of cornerDefs) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(c.x, 0.21, c.z);
      post.castShadow = true;
      group.add(post);

      const cap = new THREE.Mesh(capGeo, steelMat);
      cap.position.set(c.x, 1.59, c.z);
      group.add(cap);

      const padMat = new THREE.MeshPhysicalMaterial({
        color: c.color,
        roughness: 0.34,
        metalness: 0.06,
        clearcoat: 0.55,
        clearcoatRoughness: 0.28,
      });
      // Padded corner cushion angled toward ring center
      const sx = Math.sign(c.x);
      const sz = Math.sign(c.z);
      const pad = new THREE.Mesh(padSegGeo, padMat);
      pad.position.set(c.x - sx * 0.34, 0.84, c.z - sz * 0.34);
      pad.castShadow = true;
      group.add(pad);

      // Metal turnbuckles linking post to rope ends
      for (let r = 0; r < 4; r++) {
        const ry = ROPE_Y[r];
        const tbX = new THREE.Mesh(tbBarGeo, steelMat);
        tbX.rotation.z = Math.PI / 2;
        tbX.position.set(c.x - sx * 0.14, ry, c.z - sz * 0.24);
        group.add(tbX);
        const tbZ = new THREE.Mesh(tbBarGeo, steelMat);
        tbZ.rotation.x = Math.PI / 2;
        tbZ.position.set(c.x - sx * 0.24, ry, c.z - sz * 0.14);
        group.add(tbZ);
      }

      // Corner ring steps & bucket for Red/Blue corners
      if (c.label === 'red' || c.label === 'blue') {
        const stepGroup = new THREE.Group();
        stepGroup.position.set(c.x + sx * 0.56, -1.15, c.z);
        stepGroup.rotation.y = sx < 0 ? Math.PI : 0;
        for (let s = 0; s < 3; s++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.62), trimMat);
          step.position.set(0.55 - s * 0.22, 0.28 + s * 0.30, 0);
          stepGroup.add(step);
        }
        group.add(stepGroup);

        // Ringside stool & bucket resting beside apron
        const bucket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.11, 0.28, 12),
          padMat
        );
        bucket.position.set(c.x - sx * 0.15, -1.01, c.z - sz * 0.65);
        group.add(bucket);
      }
    }

    // --- 4 Taut Championship Ropes Per Side (Zero-GC In-Place Vertex Ripple) ---
    const ropes = [];
    const ropeLen = ROPE_OFFSET * 2;
    const ropeSides = [
      { id: 'left', axis: 'z', fixed: -ROPE_OFFSET, normalSign: -1 },   // -X (behind P1)
      { id: 'right', axis: 'z', fixed: ROPE_OFFSET, normalSign: 1 },    // +X (behind P2)
      { id: 'back', axis: 'x', fixed: -ROPE_OFFSET, normalSign: -1 },   // -Z
      { id: 'front', axis: 'x', fixed: ROPE_OFFSET, normalSign: 1 },    // +Z
    ];

    const spacerMat = new THREE.MeshStandardMaterial({ color: 0xebe8df, roughness: 0.72 });
    const spacerGeo = new THREE.BoxGeometry(0.032, 1.04, 0.032);

    for (const side of ropeSides) {
      for (let r = 0; r < 4; r++) {
        const geo = new THREE.CylinderGeometry(0.021, 0.021, ropeLen, 7, 16, true);
        if (side.axis === 'x') geo.rotateZ(Math.PI / 2);
        else geo.rotateX(Math.PI / 2);

        const posAttr = geo.attributes.position;
        const rest = new Float32Array(posAttr.array.length);
        rest.set(posAttr.array);

        const mat = new THREE.MeshStandardMaterial({
          color: ROPE_COLORS[r],
          roughness: 0.42,
          metalness: 0.08,
          envMapIntensity: 0.65,
        });
        const mesh = new THREE.Mesh(geo, mat);
        if (side.axis === 'x') mesh.position.set(0, ROPE_Y[r], side.fixed);
        else mesh.position.set(side.fixed, ROPE_Y[r], 0);
        mesh.castShadow = r >= 2;
        group.add(mesh);

        ropes.push({
          sideId: side.id,
          axis: side.axis,
          normalSign: side.normalSign,
          mesh,
          posAttr,
          rest,
          ropeLen,
          amp: 0,
          push: 0,
          phase: r * 0.75,
        });
      }

      // 2 vertical spacer straps per side
      for (const offset of [-1.32, 1.32]) {
        const sp = new THREE.Mesh(spacerGeo, spacerMat);
        if (side.axis === 'x') sp.position.set(offset, 0.835, side.fixed);
        else sp.position.set(side.fixed, 0.835, offset);
        group.add(sp);
      }
    }

    function triggerRopeImpact(sideId, amount, pushOffset = 0) {
      const clamped = clamp(amount, 0, 0.22);
      for (let i = 0; i < ropes.length; i++) {
        const rp = ropes[i];
        if (rp.sideId === sideId) {
          if (clamped > rp.amp) rp.amp = clamped;
          rp.push = Math.max(rp.push, clamp(pushOffset, 0, 0.26));
        }
      }
    }

    // --- Overhead Steel Lighting Truss & HDR Jumbotron Ring ---
    const trussMat = new THREE.MeshStandardMaterial({
      color: 0x202633,
      roughness: 0.42,
      metalness: 0.85,
    });
    const trussGroup = new THREE.Group();
    trussGroup.position.y = 6.75;
    group.add(trussGroup);

    const beamGeo = new THREE.BoxGeometry(9.2, 0.28, 0.28);
    [-4.45, 4.45].forEach((z) => {
      const b = new THREE.Mesh(beamGeo, trussMat);
      b.position.z = z;
      trussGroup.add(b);
    });
    const crossGeo = new THREE.BoxGeometry(0.28, 0.28, 9.2);
    [-4.45, 4.45].forEach((x) => {
      const b = new THREE.Mesh(crossGeo, trussMat);
      b.position.x = x;
      trussGroup.add(b);
    });
    // Inner cross diagonals
    const diagGeo = new THREE.CylinderGeometry(0.032, 0.032, 12.6, 6);
    diagGeo.rotateZ(Math.PI / 2);
    const d1 = new THREE.Mesh(diagGeo, trussMat);
    d1.rotation.y = Math.PI / 4;
    trussGroup.add(d1);
    const d2 = new THREE.Mesh(diagGeo, trussMat);
    d2.rotation.y = -Math.PI / 4;
    trussGroup.add(d2);

    // Rigging cables vanishing upward into dark haze
    const cableGeo = new THREE.CylinderGeometry(0.02, 0.02, 12, 5);
    [[-4.4, -4.4], [4.4, -4.4], [-4.4, 4.4], [4.4, 4.4]].forEach(([x, z]) => {
      const cable = new THREE.Mesh(cableGeo, trussMat);
      cable.position.set(x, 6.0, z);
      trussGroup.add(cable);
    });

    // Overhead glowing HDR jumbotron halo & marquee
    const jumbotronTex = createJumbotronTexture(maxAniso);
    const jumboGeo = new THREE.CylinderGeometry(4.05, 3.85, 0.72, 32, 1, true);
    const jumboMat = new THREE.MeshStandardMaterial({
      map: jumbotronTex,
      emissiveMap: jumbotronTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 1.35,
      roughness: 0.35,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const jumbotronRing = new THREE.Mesh(jumboGeo, jumboMat);
    jumbotronRing.position.y = 0.78;
    trussGroup.add(jumbotronRing);

    const haloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffc84a).multiplyScalar(1.8),
      toneMapped: false,
    });
    const haloTop = new THREE.Mesh(new THREE.TorusGeometry(4.06, 0.055, 8, 48), haloMat);
    haloTop.rotation.x = Math.PI / 2;
    haloTop.position.y = 1.15;
    trussGroup.add(haloTop);
    const haloBot = new THREE.Mesh(new THREE.TorusGeometry(3.86, 0.048, 8, 48), haloMat);
    haloBot.rotation.x = Math.PI / 2;
    haloBot.position.y = 0.42;
    trussGroup.add(haloBot);

    // --- Lights + 5 Volumetric Additive Spotlight Cones ---
    const hemi = new THREE.HemisphereLight(0x6b82c4, 0x18130f, 0.38);
    scene.add(hemi);

    const keySpot = new THREE.SpotLight(0xfff1d8, 255, 24, Math.PI * 0.27, 0.62, 1.52);
    keySpot.position.set(0, 9.2, 1.5);
    keySpot.target.position.set(0, 0, 0);
    keySpot.castShadow = true;
    keySpot.shadow.mapSize.set(2048, 2048);
    keySpot.shadow.bias = -0.00035;
    keySpot.shadow.normalBias = 0.025;
    keySpot.shadow.camera.near = 2.5;
    keySpot.shadow.camera.far = 18;
    scene.add(keySpot, keySpot.target);

    const redRim = new THREE.SpotLight(0xff3550, 165, 17, Math.PI * 0.36, 0.58, 1.55);
    redRim.position.set(-4.9, 4.45, -3.4);
    redRim.target.position.set(-0.35, 1.25, 0);
    scene.add(redRim, redRim.target);

    const blueRim = new THREE.SpotLight(0x2e88ff, 165, 17, Math.PI * 0.36, 0.58, 1.55);
    blueRim.position.set(4.9, 4.45, -3.4);
    blueRim.target.position.set(0.35, 1.25, 0);
    scene.add(blueRim, blueRim.target);

    const frontFill = new THREE.DirectionalLight(0xeaf0ff, 0.34);
    frontFill.position.set(1.4, 3.6, 7.6);
    scene.add(frontFill);

    const spotlights = [];
    const coneSpecs = [
      { from: [-3.9, 6.65, -3.6], to: [-1.1, 0.0, 0.0], color: 0xffc8cf, opacity: 0.115 },
      { from: [3.9, 6.65, -3.6], to: [1.1, 0.0, 0.0], color: 0xc2dfff, opacity: 0.115 },
      { from: [-2.4, 6.65, 3.6], to: [0.0, 0.0, 0.0], color: 0xfff0d4, opacity: 0.08 },
      { from: [2.4, 6.65, 3.6], to: [0.0, 0.0, 0.0], color: 0xfff0d4, opacity: 0.08 },
      { from: [0.0, 6.7, -0.4], to: [0.0, 0.0, 0.0], color: 0xffe9c2, opacity: 0.055 },
    ];
    for (const spec of coneSpecs) {
      _v3a.set(spec.from[0], spec.from[1], spec.from[2]);
      _v3b.set(spec.to[0], spec.to[1], spec.to[2]);
      const dist = _v3a.distanceTo(_v3b);
      const coneGeo = new THREE.CylinderGeometry(0.18, 2.35, dist, 24, 1, true);
      const coneMat = createVolumetricConeMaterial(spec.color, spec.opacity);
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.lerpVectors(_v3a, _v3b, 0.5);
      _v3c.subVectors(_v3a, _v3b).normalize(); // +Y points toward source apex
      cone.quaternion.setFromUnitVectors(_upY, _v3c);
      group.add(cone);

      // Visible lamp canister on truss
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.22, 0.34, 10),
        trussMat
      );
      can.position.copy(_v3a);
      can.quaternion.copy(cone.quaternion);
      group.add(can);
      const bulb = new THREE.Mesh(
        new THREE.CircleGeometry(0.17, 12),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(spec.color).multiplyScalar(2.4),
          toneMapped: false,
          side: THREE.DoubleSide,
        })
      );
      bulb.position.copy(_v3a).addScaledVector(_v3c, -0.18);
      bulb.lookAt(_v3b);
      group.add(bulb);

      spotlights.push({ mesh: cone, mat: coneMat, baseOpacity: spec.opacity });
    }

    // --- Tiered Dark Stadium Seating & Instanced Crowd Silhouettes ---
    const seatMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f18,
      roughness: 0.90,
      metalness: 0.08,
    });
    const riserMat = new THREE.MeshStandardMaterial({
      color: 0x0b0f18,
      roughness: 0.90,
      metalness: 0.08,
      side: THREE.BackSide,
    });
    const tierCount = 5;
    const rand = seededRand(404);
    const crowdPositions = [];
    for (let t = 0; t < tierCount; t++) {
      const innerR = 7.4 + t * 2.55;
      const outerR = innerR + 2.45;
      const y = -0.85 + t * 1.42;
      const riser = new THREE.Mesh(
        new THREE.CylinderGeometry(outerR, outerR, 1.38, 40, 1, true),
        riserMat
      );
      riser.position.y = y - 0.69;
      group.add(riser);

      const deckTier = new THREE.Mesh(
        new THREE.RingGeometry(innerR, outerR, 40),
        seatMat
      );
      deckTier.rotation.x = -Math.PI / 2;
      deckTier.position.y = y;
      group.add(deckTier);

      // Spectator coordinates along seating arc
      const nSeats = 58 + t * 16;
      for (let i = 0; i < nSeats; i++) {
        if (rand() < 0.14) continue;
        const ang = (i / nSeats) * Math.PI * 2 + (rand() - 0.5) * 0.04;
        const rr = innerR + 0.55 + rand() * 1.15;
        crowdPositions.push({
          x: Math.cos(ang) * rr,
          y: y + 0.42 + (rand() - 0.5) * 0.12,
          z: Math.sin(ang) * rr,
          ang,
          s: 0.88 + rand() * 0.28,
        });
      }
    }

    const crowdGroup = new THREE.Group();
    group.add(crowdGroup);
    const bodyGeo = new THREE.CapsuleGeometry(0.22, 0.28, 4, 8);
    const headGeo = new THREE.SphereGeometry(0.145, 8, 6);
    const crowdMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.96,
      metalness: 0.0,
    });
    const crowdMesh = new THREE.InstancedMesh(bodyGeo, crowdMat, crowdPositions.length);
    const crowdHeadMesh = new THREE.InstancedMesh(headGeo, crowdMat, crowdPositions.length);
    for (let i = 0; i < crowdPositions.length; i++) {
      const p = crowdPositions[i];
      _dummy.position.set(p.x, p.y - 0.14, p.z);
      _dummy.rotation.set(0, -p.ang + Math.PI / 2, 0);
      _dummy.scale.set(p.s * 1.15, p.s * 0.92, p.s * 0.72);
      _dummy.updateMatrix();
      crowdMesh.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(p.x, p.y + 0.24 * p.s, p.z);
      _dummy.scale.setScalar(p.s);
      _dummy.updateMatrix();
      crowdHeadMesh.setMatrixAt(i, _dummy.matrix);

      // Deep atmospheric arena silhouettes with subtle dark fan jersey hints
      const tone = 0.022 + rand() * 0.048;
      const accentPick = rand();
      if (accentPick < 0.09) _colorA.setRGB(tone * 2.2, tone * 0.55, tone * 0.65);
      else if (accentPick < 0.18) _colorA.setRGB(tone * 0.55, tone * 0.95, tone * 2.1);
      else _colorA.setRGB(tone * 0.95, tone * 0.95, tone * 1.12);
      crowdMesh.setColorAt(i, _colorA);

      const headTone = 0.028 + rand() * 0.036;
      _colorB.setRGB(headTone * 1.15, headTone * 0.92, headTone * 0.85);
      crowdHeadMesh.setColorAt(i, _colorB);
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
    crowdMesh.instanceColor.needsUpdate = true;
    crowdHeadMesh.instanceMatrix.needsUpdate = true;
    crowdHeadMesh.instanceColor.needsUpdate = true;
    crowdGroup.add(crowdMesh, crowdHeadMesh);

    // Arena upper-deck championship LED ribbon band
    const ribbonGeo = new THREE.CylinderGeometry(12.6, 12.6, 0.22, 64, 1, true);
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xf0b83a).multiplyScalar(1.35),
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.75,
      toneMapped: false,
    });
    const ledRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    ledRibbon.position.y = 3.1;
    group.add(ledRibbon);

    // Subtle press table strip behind far edge (-Z)
    const table = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.72, 0.75),
      new THREE.MeshStandardMaterial({ color: 0x111521, roughness: 0.7 })
    );
    table.position.set(0, -0.79, -5.65);
    group.add(table);
    const glowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 0.05, 0.04),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3a92ff).multiplyScalar(1.3), toneMapped: false })
    );
    glowStrip.position.set(0, -0.52, -5.26);
    group.add(glowStrip);

    // --- 36 Twinkling Crowd Camera Flash Sprites ---
    const flashTex = getFlashSpriteTexture();
    const flashes = [];
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.SpriteMaterial({
        map: flashTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const sp = new THREE.Sprite(mat);
      const ang = (i / 36) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const tier = Math.floor(rand() * tierCount);
      const rr = 8.4 + tier * 2.55;
      const yy = -0.05 + tier * 1.42 + rand() * 0.8;
      sp.position.set(Math.cos(ang) * rr, yy, Math.sin(ang) * rr);
      sp.scale.set(0.01, 0.01, 1);
      group.add(sp);
      flashes.push({
        sprite: sp,
        mat,
        life: 0,
        maxLife: 0.14,
        cooldown: rand() * 3.2,
        baseAngle: ang,
        tier,
      });
    }

    function updateArena(arena, dt, nowSec, excitement = 0.25) {
      // Scroll jumbotron banner smoothly
      arena.jumbotronTex.offset.x = (nowSec * 0.045) % 1;

      // Subtle crowd bounce pulse during exciting moments
      arena.crowdGroup.position.y = Math.sin(nowSec * (2.6 + excitement * 4.5)) * (0.01 + excitement * 0.045);

      // Update volumetric spotlight shimmer
      for (let i = 0; i < arena.spotlights.length; i++) {
        const s = arena.spotlights[i];
        s.mat.uniforms.uTime.value = nowSec;
        s.mat.uniforms.uOpacity.value = s.baseOpacity * (0.94 + Math.sin(nowSec * 0.9 + i * 1.7) * 0.06);
      }

      // Twinkling camera flashes (rate surges during KDs, counters & victories)
      const rateScale = 1 + excitement * 3.8;
      for (let i = 0; i < arena.flashes.length; i++) {
        const f = arena.flashes[i];
        if (f.life > 0) {
          f.life -= dt;
          const p = clamp(f.life / f.maxLife, 0, 1);
          const peak = Math.sin(p * Math.PI);
          f.mat.opacity = peak * 1.25;
          const sz = 0.45 + peak * 1.35;
          f.sprite.scale.set(sz, sz, 1);
        } else {
          f.mat.opacity = 0;
          f.cooldown -= dt * rateScale;
          if (f.cooldown <= 0) {
            f.maxLife = 0.10 + Math.random() * 0.12;
            f.life = f.maxLife;
            f.cooldown = 0.8 + Math.random() * 3.4;
          }
        }
      }

      // In-place zero-GC rope ripple simulation
      for (let i = 0; i < arena.ropes.length; i++) {
        const rp = arena.ropes[i];
        if (rp.amp < 0.0008 && rp.push < 0.0008) continue;

        rp.amp = Math.max(0, rp.amp - dt * 0.34);
        rp.push = Math.max(0, rp.push - dt * 0.85);

        const arr = rp.posAttr.array;
        const rest = rp.rest;
        const halfLen = rp.ropeLen * 0.5;
        const wave = Math.sin(nowSec * 29 + rp.phase);
        const sign = rp.normalSign;

        for (let v = 0; v < arr.length; v += 3) {
          const along = rp.axis === 'x' ? rest[v] : rest[v + 2];
          const u = clamp((along + halfLen) / rp.ropeLen, 0, 1);
          const env = Math.sin(Math.PI * u);
          const disp = sign * env * (rp.push + rp.amp * wave);
          if (rp.axis === 'x') {
            arr[v + 2] = rest[v + 2] + disp;
            arr[v + 1] = rest[v + 1] + env * rp.amp * Math.cos(nowSec * 22 + rp.phase) * 0.25;
          } else {
            arr[v] = rest[v] + disp;
            arr[v + 1] = rest[v + 1] + env * rp.amp * Math.cos(nowSec * 22 + rp.phase) * 0.25;
          }
        }
        rp.posAttr.needsUpdate = true;
      }
    }

    return {
      group,
      ropes,
      flashes,
      spotlights,
      crowdGroup,
      jumbotronRing,
      jumbotronTex,
      keySpot,
      redRim,
      blueRim,
      triggerRopeImpact,
      updateArena,
    };
  }

  // =========================================================================
  // 6. ARTICULATED 3D BOXER RIG (createBoxerRig + applyBoxerLook)
  // =========================================================================

  function createAdrenalineAuraMaterial() {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffc83b) },
        uPower: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNormalView = normalize(normalMatrix * normal);
          vViewDir = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uPower;
        varying vec3 vNormalView;
        varying vec3 vViewDir;
        void main() {
          float rim = pow(1.0 - abs(dot(normalize(vNormalView), normalize(vViewDir))), 2.2);
          float a = rim * uPower;
          gl_FragColor = vec4(uColor * a * 2.2, clamp(a, 0.0, 1.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
  }

  // --- Reusable Outward-Wound Sculpted Parametric Tube Builder (Zero Seam!) ---
  function buildSculptedTube(rows, radSegs, sampleFn) {
    const stride = radSegs + 1;
    const vertCount = (rows + 1) * stride;
    const positions = new Float32Array(vertCount * 3);
    const uvs = new Float32Array(vertCount * 2);
    const out = { x: 0, y: 0, z: 0 };

    let ptr = 0, uvPtr = 0;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      for (let c = 0; c <= radSegs; c++) {
        const u = c / radSegs;
        const phi = (c === radSegs ? 0 : u) * Math.PI * 2;
        sampleFn(v, phi, out);
        positions[ptr++] = out.x;
        positions[ptr++] = out.y;
        positions[ptr++] = out.z;
        uvs[uvPtr++] = u;
        uvs[uvPtr++] = v;
      }
    }

    const indices = new Uint32Array(rows * radSegs * 6);
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < radSegs; c++) {
        const a = r * stride + c;
        const b = a + 1;
        const cIdx = a + stride;
        const d = cIdx + 1;
        indices[idx++] = a; indices[idx++] = b; indices[idx++] = cIdx;
        indices[idx++] = b; indices[idx++] = d; indices[idx++] = cIdx;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.computeVertexNormals();

    // Weld normals across phi=0 / phi=2PI seam
    const nArr = geo.attributes.normal.array;
    for (let r = 0; r <= rows; r++) {
      const i0 = (r * stride) * 3;
      const i1 = (r * stride + radSegs) * 3;
      const nx = nArr[i0] + nArr[i1];
      const ny = nArr[i0 + 1] + nArr[i1 + 1];
      const nz = nArr[i0 + 2] + nArr[i1 + 2];
      const len = Math.hypot(nx, ny, nz) || 1;
      nArr[i0] = nArr[i1] = nx / len;
      nArr[i0 + 1] = nArr[i1 + 1] = ny / len;
      nArr[i0 + 2] = nArr[i1 + 2] = nz / len;
    }
    geo.attributes.normal.needsUpdate = true;
    return geo;
  }

  let _sharedBoxerGeos = null;
  function getSharedBoxerGeos() {
    if (_sharedBoxerGeos) return _sharedBoxerGeos;

    const torsoGeo = buildSculptedTube(30, 40, (v, phi, out) => {
      const y = lerp(-0.03, 0.505, v);
      const sp = Math.sin(phi), cp = Math.cos(phi);
      const absSp = Math.abs(sp);
      if (v === 0) { out.x = 0; out.y = y; out.z = 0; return; }
      if (v === 1) { out.x = 0; out.y = y; out.z = 0.005; return; }

      let rx = 0.156 + 0.058 * smoothstep(0.14, 0.72, v) + 0.024 * gauss(v, 0.80, 0.11);
      let rz = 0.112 + 0.032 * smoothstep(0.18, 0.68, v);
      const neckTaper = smoothstep(0.82, 0.99, v);
      rx = lerp(rx, 0.074, neckTaper * 0.96);
      rz = lerp(rz, 0.072, neckTaper * 0.92);
      const capBot = smoothstep(0.0, 0.035, v);
      const capTop = 1 - smoothstep(0.975, 1.0, v) * 0.985;

      let rAdd = 0;
      if (cp > 0) {
        const pecMask = gauss(v, 0.69, 0.125) * gauss(absSp, 0.44, 0.28) * Math.pow(cp, 0.55);
        const cleft = gauss(absSp, 0.0, 0.11) * gauss(v, 0.66, 0.14);
        const abMask = gauss(absSp, 0.18, 0.12) * gauss(v, 0.36, 0.21) * Math.pow(cp, 0.85);
        const abWave = 0.5 + 0.5 * Math.cos((v - 0.18) * 38.0);
        const lineaAlba = gauss(absSp, 0.0, 0.065) * gauss(v, 0.36, 0.24);
        rAdd += pecMask * 0.029 - cleft * 0.011 + abMask * (0.009 + abWave * 0.0035) - lineaAlba * 0.005;
        rAdd += gauss(v, 0.84, 0.035) * gauss(absSp, 0.48, 0.26) * 0.009;
      } else {
        const latMask = gauss(v, 0.60, 0.20) * gauss(absSp, 0.64, 0.24);
        const spineFurrow = gauss(absSp, 0.0, 0.12) * gauss(v, 0.48, 0.32);
        const scapula = gauss(v, 0.72, 0.12) * gauss(absSp, 0.42, 0.20) * (-cp);
        rAdd += latMask * 0.018 + scapula * 0.015 - spineFurrow * 0.011;
      }
      rAdd += gauss(v, 0.26, 0.12) * gauss(absSp, 0.88, 0.18) * 0.010;
      rAdd += gauss(v, 0.89, 0.08) * gauss(absSp, 0.55, 0.36) * 0.014;

      out.x = sp * (rx + rAdd * 0.82) * capBot * capTop;
      out.y = y;
      out.z = (cp * (rz + rAdd) + gauss(v, 0.86, 0.14) * 0.012) * capBot * capTop;
    });

    const upperArmGeo = buildSculptedTube(22, 24, (v, phi, out) => {
      const y = lerp(-0.312, 0.060, v);
      const sp = Math.sin(phi), cp = Math.cos(phi);
      if (v === 0 || v === 1) { out.x = 0; out.y = y; out.z = 0; return; }
      const botCap = smoothstep(0.0, 0.07, v);
      const topCap = Math.sin(clamp((1 - v) / 0.18, 0, 1) * Math.PI * 0.5);
      const rBase = 0.046 + 0.019 * smoothstep(0.05, 0.65, v) + 0.022 * gauss(v, 0.82, 0.14);
      const delt = gauss(v, 0.81, 0.13) * (0.015 + 0.008 * Math.abs(sp));
      const bicep = cp > 0 ? gauss(v, 0.44, 0.20) * Math.pow(cp, 1.3) * 0.019 : 0;
      const tricep = cp < 0 ? gauss(v, 0.52, 0.22) * Math.pow(-cp, 1.2) * 0.016 : 0;
      const rx = (rBase + delt * 0.72) * botCap * topCap;
      const rz = (rBase + delt * 0.55 + bicep + tricep) * botCap * topCap;
      out.x = sp * rx;
      out.y = y;
      out.z = cp * rz + bicep * 0.22 - tricep * 0.15;
    });

    const forearmGeo = buildSculptedTube(18, 22, (v, phi, out) => {
      const y = lerp(-0.235, 0.032, v);
      const sp = Math.sin(phi), cp = Math.cos(phi);
      if (v === 0 || v === 1) { out.x = 0; out.y = y; out.z = 0; return; }
      const capBot = smoothstep(0.0, 0.08, v);
      const capTop = smoothstep(1.0, 0.88, v);
      const rBase = lerp(0.036, 0.049, smoothstep(0.06, 0.74, v));
      const belly = gauss(v, 0.72, 0.22) * 0.013;
      const rx = (rBase + belly * 0.90) * capBot * capTop;
      const rz = (rBase + belly * 1.15) * capBot * capTop;
      out.x = sp * rx;
      out.y = y;
      out.z = cp * rz + gauss(v, 0.68, 0.22) * 0.005;
    });

    const gloveGeo = buildSculptedTube(22, 26, (v, phi, out) => {
      const y = lerp(-0.144, 0.052, v);
      const sp = Math.sin(phi), cp = Math.cos(phi);
      if (v === 0 || v === 1) { out.x = 0; out.y = y; out.z = v === 0 ? 0.014 : 0; return; }
      const isCuff = smoothstep(0.66, 0.80, v);
      const tipCap = Math.pow(clamp(v / 0.19, 0, 1), 0.56);
      const topCap = 1 - smoothstep(0.95, 1.0, v) * 0.98;
      let rx = lerp(0.078, 0.048, isCuff) + gauss(v, 0.34, 0.22) * 0.014;
      let rz = lerp(0.090, 0.050, isCuff) + gauss(v, 0.28, 0.20) * 0.018;
      if (cp < 0) rz *= lerp(0.68, 0.96, isCuff);
      const zCurve = gauss(v, 0.28, 0.30) * 0.022;
      out.x = sp * rx * tipCap * topCap;
      out.y = y;
      out.z = (cp * rz + zCurve) * tipCap * topCap;
    });

    const thighGeo = buildSculptedTube(20, 22, (v, phi, out) => {
      const y = lerp(-0.445, 0.025, v);
      const sp = Math.sin(phi), cp = Math.cos(phi);
      if (v === 0 || v === 1) { out.x = 0; out.y = y; out.z = 0; return; }
      const capBot = smoothstep(0.0, 0.06, v);
      const capTop = smoothstep(1.0, 0.90, v);
      const rBase = lerp(0.058, 0.086, smoothstep(0.08, 0.80, v));
      const quad = cp > 0 ? gauss(v, 0.50, 0.28) * Math.pow(cp, 1.1) * 0.018 : 0;
      const ham = cp < 0 ? gauss(v, 0.56, 0.26) * Math.pow(-cp, 1.2) * 0.012 : 0;
      const sweep = Math.abs(sp) * gauss(v, 0.52, 0.26) * 0.011;
      out.x = sp * (rBase + sweep) * capBot * capTop;
      out.y = y;
      out.z = cp * (rBase + quad + ham) * capBot * capTop;
    });

    const calfGeo = buildSculptedTube(20, 22, (v, phi, out) => {
      const y = lerp(-0.415, 0.032, v);
      const sp = Math.sin(phi), cp = Math.cos(phi);
      if (v === 0 || v === 1) { out.x = 0; out.y = y; out.z = 0; return; }
      const capBot = smoothstep(0.0, 0.05, v);
      const capTop = smoothstep(1.0, 0.88, v);
      const rBase = lerp(0.042, 0.062, smoothstep(0.14, 0.86, v));
      const belly = gauss(v, 0.68, 0.16);
      const calfBack = cp < 0 ? belly * Math.pow(-cp, 1.1) * 0.025 : 0;
      const kneeCap = cp > 0 ? gauss(v, 0.91, 0.08) * cp * 0.012 : 0;
      out.x = sp * (rBase + belly * 0.011) * capBot * capTop;
      out.y = y;
      out.z = (cp * (rBase + kneeCap) - calfBack) * capBot * capTop;
    });

    const bootFootGeo = buildSculptedTube(16, 20, (v, phi, out) => {
      const z = lerp(-0.072, 0.158, v);
      const sp = Math.sin(phi), cp = Math.cos(phi);
      if (v === 0 || v === 1) { out.x = 0; out.y = -0.052; out.z = z; return; }
      const capBack = smoothstep(0.0, 0.14, v);
      const capToe = Math.pow(clamp((1 - v) / 0.28, 0, 1), 0.55);
      const rx = (0.045 + gauss(v, 0.62, 0.28) * 0.006) * capBack * capToe;
      const ry = (0.036 * lerp(1.22, 0.60, smoothstep(0.28, 0.90, v))) * capBack * capToe;
      const y = -0.040 + (cp > 0 ? cp * ry : cp * Math.min(ry, 0.024));
      out.x = sp * rx;
      out.y = Math.max(-0.064, y);
      out.z = z;
    });

    const headGeo = buildSculptedTube(26, 36, (v, phi, out) => {
      const y = lerp(-0.032, 0.218, v);
      const sp = Math.sin(phi), cp = Math.cos(phi);
      const absSp = Math.abs(sp);
      if (v === 0) { out.x = 0; out.y = y; out.z = 0.026; return; }
      if (v === 1) { out.x = 0; out.y = y; out.z = -0.008; return; }
      const dome = Math.sin(clamp(v / 0.98, 0.02, 0.99) * Math.PI);
      let rx = (0.038 + 0.066 * Math.pow(dome, 0.58)) * (1 - 0.10 * gauss(v, 0.12, 0.16));
      let rz = 0.052 + 0.062 * Math.pow(dome, 0.56);
      const zShift = gauss(v, 0.16, 0.20) * 0.022 - smoothstep(0.45, 0.92, v) * 0.012;
      if (cp > 0) {
        const chin = gauss(v, 0.12, 0.10) * gauss(absSp, 0.0, 0.36) * 0.022;
        const jawCorner = gauss(v, 0.22, 0.10) * gauss(absSp, 0.65, 0.28) * 0.012;
        const cheek = gauss(v, 0.41, 0.09) * gauss(absSp, 0.52, 0.22) * 0.011;
        const brow = gauss(v, 0.58, 0.055) * gauss(absSp, 0.25, 0.38) * 0.012;
        const eyeSocket = gauss(v, 0.50, 0.055) * gauss(absSp, 0.35, 0.15) * 0.011;
        const lips = gauss(v, 0.24, 0.045) * gauss(absSp, 0.0, 0.26) * 0.008;
        rx += jawCorner + cheek * 0.55;
        rz += chin + brow + lips - eyeSocket;
      } else {
        rz += gauss(v, 0.56, 0.22) * (-cp) * 0.012;
      }
      out.x = sp * rx;
      out.y = y;
      out.z = cp * rz + zShift;
    });

    const shortLGeo = buildSculptedTube(14, 24, (v, phi, out) => {
      const y = lerp(-0.225, 0.045, v);
      const sp = Math.sin(phi), cp = Math.cos(phi);
      const r = lerp(0.108, 0.128, smoothstep(0.0, 0.85, v));
      const pleats = (Math.sin(phi * 10 + 1) * 0.0038 + Math.cos(phi * 16) * 0.0020) * (1 - v * 0.45);
      out.x = sp * (r * 1.03 + pleats);
      out.y = y;
      out.z = cp * (r * 1.08 + pleats);
    });
    const shortRGeo = buildSculptedTube(14, 24, (v, phi, out) => {
      const y = lerp(-0.225, 0.045, v);
      const sp = Math.sin(phi), cp = Math.cos(phi);
      const r = lerp(0.108, 0.128, smoothstep(0.0, 0.85, v));
      const pleats = (Math.sin(phi * 10 - 1) * 0.0038 + Math.cos(phi * 16) * 0.0020) * (1 - v * 0.45);
      out.x = sp * (r * 1.03 + pleats);
      out.y = y;
      out.z = cp * (r * 1.08 + pleats);
    });

    _sharedBoxerGeos = {
      torsoGeo,
      upperArmGeo,
      forearmGeo,
      gloveGeo,
      thighGeo,
      calfGeo,
      bootFootGeo,
      headGeo,
      shortLGeo,
      shortRGeo,
    };
    return _sharedBoxerGeos;
  }

  // --- Zero-GC 3D Glove Trail Ribbons + Ghost Afterimages ---
  const TRAIL_N = 10;
  const GHOST_N = 4;
  const DUST_N = 10;

  function createTrailRibbon(gloveGeo, hexColor) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(TRAIL_N * 2 * 3);
    const alpha = new Float32Array(TRAIL_N * 2);
    const idx = new Uint16Array((TRAIL_N - 1) * 6);
    for (let i = 0; i < TRAIL_N - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      const o = i * 6;
      idx[o] = a; idx[o + 1] = b; idx[o + 2] = c;
      idx[o + 3] = b; idx[o + 4] = d; idx[o + 5] = c;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(hexColor) },
        uIntensity: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        attribute float aAlpha;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uIntensity;
        varying float vAlpha;
        void main() {
          float a = vAlpha * uIntensity;
          if (a < 0.008) discard;
          gl_FragColor = vec4(uColor * a * 2.1, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.visible = false;

    const kHist = Array.from({ length: TRAIL_N }, () => new THREE.Vector3());
    const cHist = Array.from({ length: TRAIL_N }, () => new THREE.Vector3());
    const ghosts = [];
    for (let i = 0; i < GHOST_N; i++) {
      const gMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(hexColor).multiplyScalar(1.35),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const gMesh = new THREE.Mesh(gloveGeo, gMat);
      gMesh.visible = false;
      gMesh.frustumCulled = false;
      ghosts.push({ mesh: gMesh, mat: gMat, life: 0, maxLife: 0.11 });
    }
    return { mesh, geo, mat, kHist, cHist, count: 0, strength: 0, ghostTimer: 0, ghostCursor: 0, ghosts };
  }

  function flushTrail(tr) {
    tr.count = 0;
    tr.strength = 0;
    tr.mesh.visible = false;
    for (let i = 0; i < GHOST_N; i++) {
      tr.ghosts[i].life = 0;
      tr.ghosts[i].mesh.visible = false;
      tr.ghosts[i].mat.opacity = 0;
    }
  }

  function updateSingleTrail(tr, kAnchor, cAnchor, gloveRef, active, colorR, colorG, colorB, dt) {
    kAnchor.getWorldPosition(_v3d);
    cAnchor.getWorldPosition(_v3e);

    if (active > 0.05 || tr.strength > 0.02) {
      tr.strength = active > tr.strength ? active : Math.max(0, tr.strength - dt * 8.0);
      const lastK = tr.kHist[TRAIL_N - 1];
      const lastC = tr.cHist[TRAIL_N - 1];
      for (let i = TRAIL_N - 1; i > 0; i--) {
        tr.kHist[i] = tr.kHist[i - 1];
        tr.cHist[i] = tr.cHist[i - 1];
      }
      tr.kHist[0] = lastK.copy(_v3d);
      tr.cHist[0] = lastC.copy(_v3e);
      tr.count = Math.min(TRAIL_N, tr.count + 1);

      const pArr = tr.geo.attributes.position.array;
      const aArr = tr.geo.attributes.aAlpha.array;
      for (let i = 0; i < TRAIL_N; i++) {
        const idx = Math.min(i, tr.count - 1);
        const frac = 1 - i / (TRAIL_N - 1);
        const o = i * 6;
        pArr[o] = tr.kHist[idx].x;     pArr[o + 1] = tr.kHist[idx].y; pArr[o + 2] = tr.kHist[idx].z;
        pArr[o + 3] = tr.cHist[idx].x; pArr[o + 4] = tr.cHist[idx].y; pArr[o + 5] = tr.cHist[idx].z;
        aArr[i * 2] = frac * frac;
        aArr[i * 2 + 1] = frac * frac * 0.42;
      }
      tr.geo.attributes.position.needsUpdate = true;
      tr.geo.attributes.aAlpha.needsUpdate = true;
      tr.mat.uniforms.uColor.value.setRGB(colorR, colorG, colorB);
      tr.mat.uniforms.uIntensity.value = tr.strength;
      tr.mesh.visible = tr.strength > 0.02;

      if (active > 0.25) {
        tr.ghostTimer -= dt;
        if (tr.ghostTimer <= 0) {
          tr.ghostTimer = 0.018;
          const g = tr.ghosts[tr.ghostCursor];
          tr.ghostCursor = (tr.ghostCursor + 1) % GHOST_N;
          gloveRef.matrixWorld.decompose(_v3d, _quatB, _v3e);
          g.mesh.position.copy(_v3d);
          g.mesh.quaternion.copy(_quatB);
          g.mesh.scale.copy(_v3e);
          g.mat.color.setRGB(colorR * 1.35, colorG * 1.35, colorB * 1.35);
          g.life = g.maxLife;
          g.mesh.visible = true;
        }
      }
    } else {
      tr.count = 0;
      tr.mesh.visible = false;
    }

    for (let i = 0; i < GHOST_N; i++) {
      const g = tr.ghosts[i];
      if (g.life <= 0) continue;
      g.life -= dt;
      if (g.life <= 0) { g.mesh.visible = false; g.mat.opacity = 0; }
      else g.mat.opacity = (g.life / g.maxLife) * 0.34;
    }
  }

  function spawnFootDust(rig, worldX, dirX, count = 4) {
    const dust = rig.dustPool;
    for (let i = 0; i < count; i++) {
      const d = dust.items[dust.cursor];
      dust.cursor = (dust.cursor + 1) % DUST_N;
      d.life = 0.28 + Math.random() * 0.16;
      d.maxLife = d.life;
      d.x = worldX + (Math.random() - 0.5) * 0.26;
      d.y = 0.02 + Math.random() * 0.03;
      d.z = (Math.random() - 0.5) * 0.28;
      d.vx = -dirX * (0.8 + Math.random() * 1.6) + (Math.random() - 0.5) * 0.6;
      d.vy = 0.35 + Math.random() * 0.55;
      d.vz = (Math.random() - 0.5) * 0.7;
      d.mesh.visible = true;
    }
  }

  function updateFootDust(rig, dt, camera) {
    const items = rig.dustPool.items;
    for (let i = 0; i < DUST_N; i++) {
      const d = items[i];
      if (d.life <= 0) continue;
      d.life -= dt;
      if (d.life <= 0) { d.mesh.visible = false; d.mat.opacity = 0; continue; }
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      d.vx *= 1 - 4.0 * dt;
      d.vy = Math.max(0, d.vy - 1.5 * dt);
      const p = 1 - d.life / d.maxLife;
      d.mesh.position.set(d.x, d.y, d.z);
      d.mesh.scale.setScalar(0.10 + p * 0.26);
      d.mat.opacity = (1 - p) * 0.28;
      if (camera) d.mesh.quaternion.copy(camera.quaternion);
    }
  }

  function createBoxerRig(side, archetypeId = 'technician', kitId = side < 0 ? 'crimson' : 'cobalt') {
    const leather = getGloveLeatherTextures();
    const skinTex = getSkinTextures();
    const laceTex = getBootLaceTexture();
    const geos = getSharedBoxerGeos();

    // Realistic matte-satin athletic skin (subtle sweat sheen, zero plastic doll gloss!)
    const skinMat = new THREE.MeshPhysicalMaterial({
      color: 0xc9926d,
      map: skinTex.map,
      roughnessMap: skinTex.roughnessMap,
      bumpMap: skinTex.bumpMap,
      bumpScale: 0.0045,
      roughness: 1.0,
      metalness: 0.02,
      clearcoat: 0.14,
      clearcoatRoughness: 0.42,
      sheen: 0.18,
      sheenColor: new THREE.Color(0xffbfa0),
      sheenRoughness: 0.72,
      envMapIntensity: 0.52,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    const gloveMat = new THREE.MeshPhysicalMaterial({
      color: 0xc8182d,
      bumpMap: leather.bumpMap,
      bumpScale: 0.011,
      roughness: 0.34,
      metalness: 0.08,
      clearcoat: 0.48,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.85,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    const trunkMat = new THREE.MeshPhysicalMaterial({
      color: 0xc8182d,
      roughness: 0.30,
      metalness: 0.16,
      sheen: 0.78,
      sheenColor: new THREE.Color(0xffffff),
      sheenRoughness: 0.34,
      envMapIntensity: 0.82,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    const secondaryMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f0e8,
      roughness: 0.34,
      metalness: 0.12,
      sheen: 0.5,
      sheenRoughness: 0.4,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xf0c24b,
      roughness: 0.26,
      metalness: 0.78,
    });
    const tapeMat = new THREE.MeshStandardMaterial({
      color: 0xf2f0ea,
      roughness: 0.78,
      metalness: 0.0,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a22,
      roughness: 0.40,
      metalness: 0.14,
    });
    const bootLaceMat = new THREE.MeshStandardMaterial({
      map: laceTex,
      roughness: 0.7,
      metalness: 0.05,
    });
    const bootAccentMat = new THREE.MeshStandardMaterial({
      color: 0xd9263c,
      roughness: 0.35,
      metalness: 0.2,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x1f1916,
      roughness: 0.88,
      metalness: 0.02,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xe62940,
      roughness: 0.68,
      metalness: 0.04,
    });
    const mouthguardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.20,
      emissive: new THREE.Color(0xeef6ff),
      emissiveIntensity: 0.18,
    });
    const eyeDarkMat = new THREE.MeshBasicMaterial({ color: 0x141010 });
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf3f2ee });

    const gloveAuraMat = createAdrenalineAuraMaterial();
    const bodyAuraMat = createAdrenalineAuraMaterial();
    const wristRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xffd24a).multiplyScalar(1.9),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    // --- Skeletal Hierarchy ---
    const root = new THREE.Group();
    const pelvis = new THREE.Group();
    pelvis.rotation.order = 'YXZ';
    root.add(pelvis);

    const torso = new THREE.Group();
    torso.position.set(0, 0.06, 0);
    torso.rotation.order = 'YXZ';
    pelvis.add(torso);

    const neck = new THREE.Group();
    neck.position.set(0, 0.46, 0.01);
    neck.rotation.order = 'YXZ';
    torso.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 0.10, 0.01);
    head.rotation.order = 'YXZ';
    neck.add(head);

    // --- Seamless Sculpted V-Taper Torso (Zero floating ab/pec spheres!) ---
    const torsoMeshGrp = new THREE.Group();
    torso.add(torsoMeshGrp);

    const torsoCore = new THREE.Mesh(geos.torsoGeo, skinMat);
    torsoCore.castShadow = true;
    torsoCore.receiveShadow = true;
    torsoMeshGrp.add(torsoCore);

    const torsoAura = new THREE.Mesh(geos.torsoGeo, bodyAuraMat);
    torsoAura.scale.set(1.06, 1.02, 1.08);
    torsoMeshGrp.add(torsoAura);

    // --- Muscular Neck & Sculpted Athletic Head ---
    const neckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.080, 0.135, 16),
      skinMat
    );
    neckMesh.position.y = 0.055;
    neckMesh.castShadow = true;
    neck.add(neckMesh);

    const headMeshGrp = new THREE.Group();
    head.add(headMeshGrp);

    const skull = new THREE.Mesh(geos.headGeo, skinMat);
    skull.castShadow = true;
    skull.receiveShadow = true;
    headMeshGrp.add(skull);

    const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.026, 5, 8), skinMat);
    nose.position.set(0, 0.082, 0.108);
    nose.rotation.x = 0.22;
    headMeshGrp.add(nose);

    const eyeGeo = new THREE.SphereGeometry(0.011, 8, 6);
    const pupilGeo = new THREE.SphereGeometry(0.0065, 6, 6);
    const browArcGeo = new THREE.TorusGeometry(0.018, 0.004, 5, 10, Math.PI * 0.72);
    [-1, 1].forEach((s) => {
      const eye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
      eye.position.set(s * 0.032, 0.096, 0.088);
      headMeshGrp.add(eye);
      const pupil = new THREE.Mesh(pupilGeo, eyeDarkMat);
      pupil.position.set(s * 0.032, 0.096, 0.096);
      headMeshGrp.add(pupil);

      const lid = new THREE.Mesh(browArcGeo, hairMat);
      lid.position.set(s * 0.033, 0.108, 0.094);
      lid.rotation.z = s * -0.18;
      headMeshGrp.add(lid);

      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 6), skinMat);
      ear.scale.set(0.38, 1.0, 0.70);
      ear.position.set(s * 0.096, 0.080, -0.006);
      headMeshGrp.add(ear);
    });

    // Arched curved mouthguard (zero flat box!)
    const mouthguard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046, 0.046, 0.012, 14, 1, true, -0.58, 1.16),
      mouthguardMat
    );
    mouthguard.position.set(0, 0.030, 0.056);
    headMeshGrp.add(mouthguard);

    // Sculpted hair styles, curved cornrows & jaw-hugging beard
    const hairFade = new THREE.Mesh(
      new THREE.SphereGeometry(0.102, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hairFade.scale.set(0.95, 1.02, 1.08);
    hairFade.position.set(0, 0.110, -0.006);
    headMeshGrp.add(hairFade);

    const hairBuzz = new THREE.Mesh(
      new THREE.SphereGeometry(0.098, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.50),
      hairMat
    );
    hairBuzz.scale.set(0.96, 1.01, 1.06);
    hairBuzz.position.set(0, 0.114, -0.008);
    headMeshGrp.add(hairBuzz);

    const hairBraids = new THREE.Group();
    for (let i = -3; i <= 3; i++) {
      const ox = i * 0.022;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ox * 0.85, 0.175, 0.068 - Math.abs(ox) * 0.3),
        new THREE.Vector3(ox, 0.212 - Math.abs(ox) * 0.22, 0.005),
        new THREE.Vector3(ox * 1.04, 0.165 - Math.abs(ox) * 0.15, -0.085),
        new THREE.Vector3(ox * 0.92, 0.045, -0.112),
      ]);
      const rowMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.011, 6, false), hairMat);
      hairBraids.add(rowMesh);
    }
    hairBraids.add(hairBuzz.clone());
    headMeshGrp.add(hairBraids);

    // Curved jaw-hugging beard shell (zero Minecraft box!)
    const beardMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.086, 0.064, 0.064, 18, 1, true, -1.16, 2.32),
      hairMat
    );
    beardMesh.scale.set(1.02, 1.0, 1.12);
    beardMesh.position.set(0, 0.018, 0.024);
    headMeshGrp.add(beardMesh);

    const headband = new THREE.Mesh(
      new THREE.TorusGeometry(0.098, 0.013, 8, 24),
      bandMat
    );
    headband.rotation.x = Math.PI / 2 - 0.08;
    headband.scale.set(0.98, 1.08, 1.0);
    headband.position.set(0, 0.132, 0.0);
    headMeshGrp.add(headband);

    const headbandTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.100, 0.0045, 6, 24),
      trimMat
    );
    headbandTrim.rotation.copy(headband.rotation);
    headbandTrim.scale.copy(headband.scale);
    headbandTrim.position.set(0, 0.132, 0.0);
    headMeshGrp.add(headbandTrim);

    // --- Pelvis Satin Trunks + Flush Curved Belt Patch ---
    const trunksPelvisGrp = new THREE.Group();
    pelvis.add(trunksPelvisGrp);

    const waistband = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184, 0.180, 0.095, 24),
      secondaryMat
    );
    waistband.scale.set(1.12, 1.0, 0.78);
    waistband.position.y = 0.068;
    waistband.castShadow = true;
    trunksPelvisGrp.add(waistband);

    const beltPatch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.188, 0.188, 0.062, 14, 1, true, -0.34, 0.68),
      trimMat
    );
    beltPatch.scale.set(1.12, 1.0, 0.80);
    beltPatch.position.y = 0.068;
    trunksPelvisGrp.add(beltPatch);

    const hipShellPts = [
      new THREE.Vector2(0.002, -0.105),
      new THREE.Vector2(0.178, -0.095),
      new THREE.Vector2(0.194, -0.02),
      new THREE.Vector2(0.182, 0.04),
      new THREE.Vector2(0.002, 0.045),
    ];
    const hipShell = new THREE.Mesh(new THREE.LatheGeometry(hipShellPts, 24), trunkMat);
    hipShell.scale.set(1.13, 1.0, 0.82);
    hipShell.castShadow = true;
    trunksPelvisGrp.add(hipShell);

    // --- Seamless Sculpted Arms + Contoured Winning/Everlast Gloves ---
    function buildArm(s) {
      const shoulder = new THREE.Group();
      shoulder.position.set(s * 0.250, 0.44, 0.005);
      shoulder.rotation.order = 'YXZ';
      torso.add(shoulder);

      // Subtle seamless socket bridge tucked inside shoulder shelf
      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 10), skinMat);
      deltoid.scale.set(0.95, 0.90, 0.95);
      deltoid.position.set(-s * 0.018, -0.005, 0);
      shoulder.add(deltoid);

      const upperArm = new THREE.Group();
      upperArm.rotation.order = 'YXZ';
      shoulder.add(upperArm);

      const upperArmMeshGrp = new THREE.Group();
      upperArm.add(upperArmMeshGrp);

      const upperMesh = new THREE.Mesh(geos.upperArmGeo, skinMat);
      upperMesh.castShadow = true;
      upperMesh.receiveShadow = true;
      upperArmMeshGrp.add(upperMesh);

      const forearm = new THREE.Group();
      forearm.position.set(0, -BASE_UPPER_ARM_LEN, 0);
      forearm.rotation.order = 'YXZ';
      upperArm.add(forearm);

      const forearmMeshGrp = new THREE.Group();
      forearm.add(forearmMeshGrp);

      const foreMesh = new THREE.Mesh(geos.forearmGeo, skinMat);
      foreMesh.castShadow = true;
      foreMesh.receiveShadow = true;
      forearmMeshGrp.add(foreMesh);

      const wristTape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.041, 0.072, 16),
        tapeMat
      );
      wristTape.position.y = -0.226;
      forearmMeshGrp.add(wristTape);

      const glove = new THREE.Group();
      glove.position.set(0, -BASE_FOREARM_LEN, 0);
      glove.rotation.order = 'YXZ';
      forearm.add(glove);

      const gloveMeshGrp = new THREE.Group();
      glove.add(gloveMeshGrp);

      const gloveMain = new THREE.Mesh(geos.gloveGeo, gloveMat);
      gloveMain.castShadow = true;
      gloveMain.receiveShadow = true;
      gloveMeshGrp.add(gloveMain);

      const cuffTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.049, 0.007, 6, 18),
        trimMat
      );
      cuffTrim.rotation.x = Math.PI / 2;
      cuffTrim.position.y = 0.044;
      gloveMeshGrp.add(cuffTrim);

      // Curved contoured thumb lobe
      const thumb = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.025, 0.046, 6, 10),
        gloveMat
      );
      thumb.position.set(-s * 0.064, -0.056, 0.040);
      thumb.rotation.set(0.28, 0, s * 0.36);
      gloveMeshGrp.add(thumb);

      // Trail anchors
      const knuckleAnchor = new THREE.Object3D();
      knuckleAnchor.position.set(0, -0.122, 0.032);
      gloveMeshGrp.add(knuckleAnchor);
      const cuffAnchor = new THREE.Object3D();
      cuffAnchor.position.set(0, 0.025, 0.010);
      gloveMeshGrp.add(cuffAnchor);

      // Adrenaline aura shell + wrist ring
      const auraShell = new THREE.Mesh(geos.gloveGeo, gloveAuraMat);
      auraShell.scale.set(1.12, 1.08, 1.12);
      gloveMeshGrp.add(auraShell);

      const auraRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.112, 0.0085, 8, 28),
        wristRingMat
      );
      auraRing.rotation.x = Math.PI / 2;
      auraRing.position.set(0, -0.045, 0.015);
      gloveMeshGrp.add(auraRing);

      return {
        shoulder,
        upperArm,
        forearm,
        glove,
        deltoid,
        upperArmMeshGrp,
        forearmMeshGrp,
        gloveMeshGrp,
        gloveMain,
        knuckleAnchor,
        cuffAnchor,
        auraRing,
      };
    }

    const armL = buildArm(1);
    const armR = buildArm(-1);

    // --- Seamless Sculpted Legs + Pleated Satin Trunks + Laced High-Top Boots ---
    function buildLeg(s) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.118, -0.05, 0);
      hip.rotation.order = 'YXZ';
      pelvis.add(hip);

      const thigh = new THREE.Group();
      thigh.rotation.order = 'YXZ';
      hip.add(thigh);

      const thighMeshGrp = new THREE.Group();
      thigh.add(thighMeshGrp);

      const trunkLeg = new THREE.Mesh(s > 0 ? geos.shortLGeo : geos.shortRGeo, trunkMat);
      trunkLeg.castShadow = true;
      thighMeshGrp.add(trunkLeg);

      // Flush curved side stripe (zero floating box!)
      const sideStripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.131, 0.112, 0.242, 8, 1, true, s > 0 ? 1.18 : -1.96, 0.78),
        secondaryMat
      );
      sideStripe.scale.set(1.03, 1.0, 1.08);
      sideStripe.position.y = -0.090;
      thighMeshGrp.add(sideStripe);

      const hemTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.106, 0.009, 6, 20),
        trimMat
      );
      hemTrim.rotation.x = Math.PI / 2;
      hemTrim.position.y = -0.220;
      thighMeshGrp.add(hemTrim);

      const thighMesh = new THREE.Mesh(geos.thighGeo, skinMat);
      thighMesh.castShadow = true;
      thighMesh.receiveShadow = true;
      thighMeshGrp.add(thighMesh);

      const shin = new THREE.Group();
      shin.position.set(0, -BASE_THIGH_LEN, 0);
      shin.rotation.order = 'YXZ';
      thigh.add(shin);

      const shinMeshGrp = new THREE.Group();
      shin.add(shinMeshGrp);

      // Smooth seamless knee patella bridge (eliminates joint pinch on deep ducks)
      const kneeBridge = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), skinMat);
      kneeBridge.scale.set(0.96, 1.04, 1.04);
      kneeBridge.castShadow = true;
      shinMeshGrp.add(kneeBridge);

      const calfMesh = new THREE.Mesh(geos.calfGeo, skinMat);
      calfMesh.castShadow = true;
      calfMesh.receiveShadow = true;
      shinMeshGrp.add(calfMesh);

      const boot = new THREE.Group();
      boot.position.set(0, -BASE_SHIN_LEN, 0);
      boot.rotation.order = 'YXZ';
      shin.add(boot);

      const ankleCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.050, 0.046, 0.165, 16),
        bootMat
      );
      ankleCuff.position.y = 0.058;
      ankleCuff.castShadow = true;
      boot.add(ankleCuff);

      const bootCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.050, 0.008, 6, 18),
        bootAccentMat
      );
      bootCollar.rotation.x = Math.PI / 2;
      bootCollar.position.y = 0.138;
      boot.add(bootCollar);

      const laceStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(0.032, 0.150),
        bootLaceMat
      );
      laceStrip.position.set(0, 0.048, 0.050);
      boot.add(laceStrip);

      const footBody = new THREE.Mesh(geos.bootFootGeo, bootMat);
      footBody.castShadow = true;
      boot.add(footBody);

      const sole = new THREE.Mesh(
        new THREE.BoxGeometry(0.090, 0.016, 0.228),
        tapeMat
      );
      sole.position.set(0, -0.072, 0.046);
      boot.add(sole);

      return { hip, thigh, shin, boot, thighMeshGrp, shinMeshGrp };
    }

    const legL = buildLeg(1);
    const legR = buildLeg(-1);

    // World-space trail + ghost + rosin foot dust container (lazily attached to scene)
    const trailGroup = new THREE.Group();
    const trailL = createTrailRibbon(geos.gloveGeo, 0xff4455);
    const trailR = createTrailRibbon(geos.gloveGeo, 0xff4455);
    trailGroup.add(trailL.mesh, trailR.mesh);
    for (let i = 0; i < GHOST_N; i++) {
      trailGroup.add(trailL.ghosts[i].mesh, trailR.ghosts[i].mesh);
    }

    const dustGeo = new THREE.CircleGeometry(1, 10);
    const dustItems = [];
    for (let i = 0; i < DUST_N; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xefe8da,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(dustGeo, mat);
      mesh.visible = false;
      trailGroup.add(mesh);
      dustItems.push({ mesh, mat, life: 0, maxLife: 0.3, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
    }

    const rig = {
      root,
      trailGroup,
      trailL,
      trailR,
      dustPool: { items: dustItems, cursor: 0 },
      side,
      archetypeId,
      kitId,
      arch: ARCHETYPES[archetypeId] || ARCHETYPES.technician,
      kit: KITS[kitId] || KITS.crimson,
      joints: {
        root,
        pelvis,
        torso,
        neck,
        head,
        shoulderL: armL.shoulder,
        upperArmL: armL.upperArm,
        forearmL: armL.forearm,
        gloveL: armL.glove,
        shoulderR: armR.shoulder,
        upperArmR: armR.upperArm,
        forearmR: armR.forearm,
        gloveR: armR.glove,
        hipL: legL.hip,
        thighL: legL.thigh,
        shinL: legL.shin,
        bootL: legL.boot,
        hipR: legR.hip,
        thighR: legR.thigh,
        shinR: legR.shin,
        bootR: legR.boot,
      },
      parts: {
        torsoMeshGrp,
        headMeshGrp,
        neckMesh,
        trunksPelvisGrp,
        hairFade,
        hairBuzz,
        hairBraids,
        beardMesh,
        headband,
        headbandTrim,
        armL,
        armR,
        legL,
        legR,
      },
      mats: {
        skinMat,
        gloveMat,
        trunkMat,
        secondaryMat,
        trimMat,
        bootMat,
        bootAccentMat,
        hairMat,
        bandMat,
        gloveAuraMat,
        bodyAuraMat,
        wristRingMat,
      },
      dims: {
        upperArmLen: BASE_UPPER_ARM_LEN,
        forearmLen: BASE_FOREARM_LEN,
        thighLen: BASE_THIGH_LEN,
        shinLen: BASE_SHIN_LEN,
        ankleToSole: ANKLE_TO_SOLE,
        shoulderX: 0.250,
        shoulderY: 0.44,
      },
      pose: {
        initialized: false,
        prevX: side * 1.15,
        prevAction: 'idle',
        moveVx: 0,
        walkCycle: side < 0 ? 0 : 1.7,
        hitFlashSm: 0,
        slipFlash: 0,
        slipDir: 0,
        slipCycle: 0,
        adrenSm: 0,
        bobPhase: side < 0 ? 0 : 1.9,
      },
    };

    applyBoxerLook(rig, archetypeId, kitId);
    return rig;
  }

  function applyBoxerLook(rig, archetypeId, kitId) {
    const arch = ARCHETYPES[archetypeId] || ARCHETYPES.technician;
    const kit = KITS[kitId] || KITS.crimson;
    rig.archetypeId = arch.id;
    rig.kitId = kitId in KITS ? kitId : 'crimson';
    rig.arch = arch;
    rig.kit = kit;

    rig.mats.skinMat.color.copy(arch.skin);
    rig.mats.hairMat.color.copy(arch.hairColor);
    rig.mats.gloveMat.color.copy(kit.primary);
    rig.mats.trunkMat.color.copy(kit.primary);
    rig.mats.secondaryMat.color.copy(kit.secondary);
    rig.mats.trimMat.color.copy(kit.trim);
    rig.mats.bandMat.color.copy(kit.band);
    rig.mats.bootMat.color.copy(kit.boot);
    rig.mats.bootAccentMat.color.copy(kit.bootAccent);
    rig.mats.trunkMat.sheenColor.copy(kit.secondary);
    rig.mats.gloveAuraMat.uniforms.uColor.value.copy(kit.emissive);

    rig.parts.hairFade.visible = arch.hair === 'fade';
    rig.parts.hairBuzz.visible = arch.hair === 'buzz' || arch.hair === 'cropped';
    rig.parts.hairBraids.visible = arch.hair === 'braids';
    rig.parts.beardMesh.visible = arch.beard;
    rig.parts.headband.visible = arch.headband;
    rig.parts.headbandTrim.visible = arch.headband && arch.headbandDouble;

    const upperArmLen = BASE_UPPER_ARM_LEN * arch.armLen;
    const forearmLen = BASE_FOREARM_LEN * arch.armLen;
    const thighLen = BASE_THIGH_LEN * arch.legScale;
    const shinLen = BASE_SHIN_LEN * arch.legScale;

    rig.dims.upperArmLen = upperArmLen;
    rig.dims.forearmLen = forearmLen;
    rig.dims.thighLen = thighLen;
    rig.dims.shinLen = shinLen;
    rig.dims.ankleToSole = ANKLE_TO_SOLE;
    rig.dims.shoulderX = arch.shoulderX;
    rig.dims.shoulderY = 0.44 * arch.heightScale;

    rig.parts.torsoMeshGrp.scale.set(arch.torsoWidth, arch.heightScale, arch.torsoDepth);
    rig.parts.trunksPelvisGrp.scale.set(arch.torsoWidth * 0.96, 1.0, arch.torsoDepth * 0.98);
    rig.joints.neck.position.set(0, 0.46 * arch.heightScale, 0.01);
    rig.parts.neckMesh.scale.set(arch.neckScale, 1.0, arch.neckScale);
    rig.parts.headMeshGrp.scale.setScalar(arch.headScale);

    const arms = [
      { arm: rig.parts.armL, s: 1 },
      { arm: rig.parts.armR, s: -1 },
    ];
    for (let i = 0; i < 2; i++) {
      const { arm, s } = arms[i];
      arm.shoulder.position.set(s * arch.shoulderX, rig.dims.shoulderY, 0.005);
      arm.deltoid.scale.set(0.95 * arch.armBulk, 0.90 * arch.armBulk, 0.95 * arch.armBulk);
      arm.upperArmMeshGrp.scale.set(arch.armBulk, arch.armLen, arch.armBulk);
      arm.forearm.position.set(0, -upperArmLen, 0);
      arm.forearmMeshGrp.scale.set(arch.armBulk, arch.armLen, arch.armBulk);
      arm.glove.position.set(0, -forearmLen, 0);
      arm.gloveMeshGrp.scale.setScalar(arch.gloveScale);
    }

    const legs = [
      { leg: rig.parts.legL, s: 1 },
      { leg: rig.parts.legR, s: -1 },
    ];
    for (let i = 0; i < 2; i++) {
      const { leg, s } = legs[i];
      leg.hip.position.set(s * (0.116 * arch.torsoWidth * 0.92), -0.05, 0);
      leg.thighMeshGrp.scale.set(arch.legBulk, arch.legScale, arch.legBulk);
      leg.shin.position.set(0, -thighLen, 0);
      leg.shinMeshGrp.scale.set(arch.legBulk, arch.legScale, arch.legBulk);
      leg.boot.position.set(0, -shinLen, 0);
    }
  }

  // =========================================================================
  // 7. BIOMECHANICAL PROCEDURAL ANIMATION + 2-BONE LEG IK + SHADOWBOXING
  // =========================================================================

  function dampJoint(obj, rx, ry, rz, lambda, dt) {
    obj.rotation.x = damp(obj.rotation.x, rx, lambda, dt);
    obj.rotation.y = damp(obj.rotation.y, ry, lambda, dt);
    obj.rotation.z = damp(obj.rotation.z, rz, lambda, dt);
  }

  // Analytical 2-bone sagittal leg IK (locks soles flat onto y = 0!)
  function solveLegIK(hipY, hipZ, footY, footZ, L1, L2, out) {
    const dy = footY - hipY;
    const dz = footZ - hipZ;
    const maxD = L1 + L2 - 0.005;
    const minD = Math.abs(L1 - L2) + 0.025;
    const dist = clamp(Math.hypot(dy, dz), minD, maxD);
    const baseAngle = Math.atan2(dz, -dy);
    const cosA = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
    const cosB = clamp((L1 * L1 + L2 * L2 - dist * dist) / (2 * L1 * L2), -1, 1);
    out.thighX = -(baseAngle + Math.acos(cosA));
    out.shinX = Math.PI - Math.acos(cosB);
  }

  const _shadowOut = { action: 'idle', t: 0, dur: 0.3, slipDir: 0, dashDir: 1, vx: 0, xOff: 0 };
  function sampleMenuShadowbox(side, nowSec) {
    const facing = side < 0 ? 1 : -1;
    const seq = (nowSec + (side < 0 ? 0 : 3.6)) % 7.2;
    const o = _shadowOut;
    o.action = 'idle'; o.t = 0; o.dur = 0.3; o.slipDir = 0; o.dashDir = -facing; o.vx = 0; o.xOff = 0;

    if (seq >= 0.85 && seq < 1.15) { o.action = 'jab'; o.dur = 0.30; o.t = (seq - 0.85) / 0.30; o.xOff = facing * 0.07; }
    else if (seq >= 1.20 && seq < 1.50) { o.action = 'jab'; o.dur = 0.30; o.t = (seq - 1.20) / 0.30; o.xOff = facing * 0.11; }
    else if (seq >= 1.55 && seq < 1.98) { o.action = 'cross'; o.dur = 0.43; o.t = (seq - 1.55) / 0.43; o.xOff = facing * 0.16; }
    else if (seq >= 2.15 && seq < 2.45) { o.action = 'slip'; o.slipDir = 0; o.dur = 0.30; o.t = (seq - 2.15) / 0.30; o.xOff = facing * 0.08; }
    else if (seq >= 2.50 && seq < 2.98) { o.action = 'hook'; o.dur = 0.48; o.t = (seq - 2.50) / 0.48; o.xOff = facing * 0.14; }
    else if (seq >= 3.40 && seq < 4.10) {
      o.action = 'idle';
      const ph = (seq - 3.40) / 0.70;
      o.xOff = facing * Math.sin(ph * Math.PI) * 0.18;
      o.vx = facing * Math.cos(ph * Math.PI) * 1.3;
    } else if (seq >= 4.20 && seq < 4.50) { o.action = 'slip'; o.slipDir = -1; o.dur = 0.30; o.t = (seq - 4.20) / 0.30; o.xOff = -facing * 0.08; }
    else if (seq >= 4.56 && seq < 5.06) { o.action = 'uppercut'; o.dur = 0.50; o.t = (seq - 4.56) / 0.50; o.xOff = facing * 0.10; }
    else if (seq >= 5.25 && seq < 5.45) { o.action = 'dash'; o.dashDir = -facing; o.dur = 0.20; o.t = (seq - 5.25) / 0.20; o.xOff = -facing * 0.14; o.vx = -facing * 4.5; }
    return o;
  }

  function updateBoxerPose(rig, fState, dt, nowSec, cameraRef) {
    const j = rig.joints;
    const d = rig.dims;
    const p = rig.pose;
    const safeDt = clamp(dt, 0, 0.05);

    // Lazily mount world-space trails/dust onto same parent scene once
    if (j.root.parent && !rig.trailGroup.parent) {
      j.root.parent.add(rig.trailGroup);
    }

    let x = fState.x ?? 0;
    const facing = fState.facing === 1 ? 1 : fState.facing === -1 ? -1 : -rig.side;
    const open = -facing;
    const leadKey = facing === 1 ? 'L' : 'R';
    const rearKey = facing === 1 ? 'R' : 'L';
    const leadS = leadKey === 'L' ? 1 : -1;
    const rearS = rearKey === 'L' ? 1 : -1;

    let action = fState.action || 'idle';
    let dur = Math.max(0.06, fState.actionDur || 0.30);
    let t = clamp((fState.actionTime || 0) / dur, 0, 1);
    let slipDirInput = fState.slipDir;
    let dashDirInput = fState.dashDir;
    let rawVx = Number.isFinite(fState.vx)
      ? fState.vx
      : (p.initialized && safeDt > 0.0001 ? (x - p.prevX) / safeDt : 0);

    // Live menu shadowboxing override when idle on title screen
    if (fState.shadowbox && action === 'idle' && !fState.knockedDown) {
      const sh = sampleMenuShadowbox(rig.side, nowSec);
      action = sh.action;
      t = sh.t;
      dur = sh.dur;
      slipDirInput = sh.slipDir;
      dashDirInput = sh.dashDir;
      rawVx = sh.vx;
      x += sh.xOff;
    }

    const teleported = p.initialized && Math.abs(x - p.prevX) > 0.65;
    if (teleported) {
      flushTrail(rig.trailL);
      flushTrail(rig.trailR);
    }
    p.prevX = x;
    p.initialized = true;
    p.moveVx = damp(p.moveVx, clamp(rawVx, -11, 11), 16, safeDt);

    const fwdVel = p.moveVx * facing;
    const moveAmt = clamp(Math.abs(fwdVel) / 2.6, 0, 1);
    p.walkCycle += safeDt * (2.6 + Math.abs(fwdVel) * 2.8);

    j.root.position.set(x, 0, 0);
    j.root.rotation.y = facing === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;

    const hpRatio = clamp((fState.hp ?? 100) / Math.max(1, fState.maxHp ?? 100), 0, 1);
    const staminaRatio = clamp((fState.stamina ?? 100) / 100, 0, 1);
    const lowStam = clamp((0.35 - staminaRatio) / 0.35, 0, 1);
    const rockedAmt = typeof fState.rocked === 'number' ? clamp(fState.rocked, 0, 1) : fState.rocked ? 1 : 0;
    const isKd = !!fState.knockedDown || action === 'knockdown' || action === 'ko';
    const kdP = clamp(fState.kdProgress ?? 0, 0, 1);

    // Living Ali / Mayweather rhythmic boxing bounce & breathing
    const bounce = 0.5 + 0.5 * Math.sin(nowSec * (6.8 + lowStam * 1.5) + p.bobPhase);
    const sway = Math.sin(nowSec * 3.4 + p.bobPhase);
    const breath = Math.sin(nowSec * (2.8 + lowStam * 3.8) + p.bobPhase) * (0.010 + lowStam * 0.022);

    const standPelY = (d.thighLen + d.shinLen) * 0.94 + d.ankleToSole + 0.05;
    let pelY = standPelY - bounce * 0.030 - lowStam * 0.025;
    let pelX = 0;
    let pelZ = sway * 0.042;
    let pelRX = 0.05;
    let pelRY = open * 0.27;
    let pelRZ = 0;

    let torRX = 0.11 + lowStam * 0.10 + breath * 1.4;
    let torRY = sway * 0.085;
    let torRZ = Math.cos(nowSec * 3.4 + p.bobPhase) * 0.028;

    let neckRX = 0.04;
    let neckRY = 0;
    let headRX = -0.06;
    let headRY = -(pelRY + torRY);
    let headRZ = 0;

    // Tight cheekbone-locked peek-a-boo guard with subtle figure-8 glove bob
    const gBob = Math.sin(nowSec * 6.8 + p.bobPhase) * 0.045;
    let lUAX = -0.96 + gBob, lUAY = -leadS * 0.24, lUAZ = leadS * 0.06, lFAX = -2.00 - gBob * 0.5, lFAY = leadS * 0.14, lFAZ = -leadS * 0.22;
    let rUAX = -0.96 - gBob, rUAY = -rearS * 0.24, rUAZ = rearS * 0.06, rFAX = -2.02 + gBob * 0.5, rFAY = rearS * 0.14, rFAZ = -rearS * 0.22;
    let lShZ = 0.005, rShZ = 0.005, lShY = d.shoulderY, rShY = d.shoulderY;

    // Signed athletic footwork targets for 2-Bone Leg IK (local Z: +forward, -back)
    let leadFootZ = 0.24, rearFootZ = -0.22;
    let leadFootLift = 0, rearFootLift = 0;
    let leadBootBias = 0, rearBootBias = 0;
    let leadBootYaw = 0, rearBootYaw = 0;

    if (fwdVel > 0.15) {
      torRX += 0.10 * moveAmt;
      const st = Math.sin(p.walkCycle);
      leadFootZ += st * 0.14 * moveAmt;
      rearFootZ -= st * 0.12 * moveAmt;
      leadFootLift = Math.max(0, st) * 0.055 * moveAmt;
      rearBootBias = Math.max(0, -st) * 0.30 * moveAmt;
    } else if (fwdVel < -0.15) {
      torRX -= 0.05 * moveAmt;
      const st = Math.sin(p.walkCycle);
      rearFootZ -= st * 0.14 * moveAmt;
      leadFootZ += st * 0.11 * moveAmt;
      rearFootLift = Math.max(0, st) * 0.050 * moveAmt;
      leadBootBias = Math.max(0, -st) * 0.24 * moveAmt;
    }

    let snapLambda = 24;
    let legLambda = 26;
    let trailLead = 0;
    let trailRear = 0;

    if (isKd) {
      snapLambda = 18;
      const fall = smoothstep(0.08, 0.46, kdP);
      const bounceKd = kdP > 0.43 && kdP < 0.56 ? Math.sin(((kdP - 0.43) / 0.13) * Math.PI) * 0.06 : 0;
      const rise = smoothstep(0.66, 1.0, kdP);
      const lieAmt = fall * (1 - rise);

      pelRX = -Math.PI * 0.5 * lieAmt + (kdP < 0.14 ? -0.35 * (kdP / 0.14) : 0) + rise * (1 - smoothstep(0.86, 1.0, kdP)) * 0.45;
      pelRY = lerp(open * 0.25, open * 0.08, lieAmt);
      pelRZ = Math.sin(nowSec * 6.0) * 0.05 * rise * (1 - smoothstep(0.9, 1.0, kdP));
      const backReach = Math.max(0, Math.abs(x) + 1.50 - 3.60);
      pelZ = (x * facing < 0 ? Math.min(0.85, backReach) : 0) * lieAmt;
      torRX = -0.05 * lieAmt + (1 - fall) * -0.28 + rise * 0.35;
      torRY = Math.sin(nowSec * 1.9) * 0.09 * lieAmt;
      headRX = -0.22 * (1 - fall) + Math.sin(nowSec * 2.4) * 0.06 * lieAmt;
      headRY = Math.sin(nowSec * 3.1) * 0.28 * lieAmt;

      lUAX = lerp(-0.35, -1.25, lieAmt) + rise * -0.45;
      lUAZ = lerp(leadS * 1.08, leadS * 0.92, lieAmt);
      lFAX = lerp(-0.45, -1.35, rise);
      rUAX = lerp(-0.32, -1.18, lieAmt) + rise * -0.45;
      rUAZ = lerp(rearS * 1.05, rearS * 0.88, lieAmt);
      rFAX = lerp(-0.55, -1.35, rise);

      const legLTX = lerp(-0.18, -0.58, lieAmt);
      const legLSK = lerp(0.32, 0.92, lieAmt);
      const legRTX = lerp(-0.08, -0.18, lieAmt);
      const legRSK = lerp(0.22, 0.28, lieAmt);
      j.pelvis.position.y = lerp(standPelY, 0.145 + bounceKd, lieAmt);
      dampJoint(j.thighL, legLTX, 0, 0.04, 18, safeDt);
      dampJoint(j.shinL, legLSK, 0, 0, 18, safeDt);
      dampJoint(j.bootL, -(j.thighL.rotation.x + j.shinL.rotation.x), 0, 0, 18, safeDt);
      dampJoint(j.thighR, legRTX, 0, -0.04, 18, safeDt);
      dampJoint(j.shinR, legRSK, 0, 0, 18, safeDt);
      dampJoint(j.bootR, -(j.thighR.rotation.x + j.shinR.rotation.x), 0, 0, 18, safeDt);
    } else {
      if (action === 'victory') {
        const pump = Math.sin(nowSec * 7.2) * 0.5 + 0.5;
        pelY = standPelY + 0.01;
        torRX = -0.15;
        headRX = -0.22;
        headRY = Math.sin(nowSec * 2.1) * 0.18;
        lUAX = -2.74 - pump * 0.28; lUAY = 0; lUAZ = leadS * 0.44; lFAX = -0.26 + pump * 0.18; lFAZ = 0;
        rUAX = -2.70 - (1 - pump) * 0.28; rUAY = 0; rUAZ = rearS * 0.44; rFAX = -0.26 + (1 - pump) * 0.18; rFAZ = 0;
        snapLambda = 12;
      } else if (action === 'jab') {
        // Snappy lead straight synced directly to active hit window (t = 0.31-0.55)
        const ext = t < 0.30 ? easeOutExpo(t / 0.30) : t < 0.52 ? 1.0 : 1 - easeInOutQuad((t - 0.52) / 0.48);
        snapLambda = 74;
        trailLead = (t >= 0.06 && t <= 0.62) ? Math.max(0.32, ext) : 0;
        pelZ = 0.22 * ext;
        torRY = -leadS * 0.48 * ext;
        torRX = 0.12 + 0.20 * ext;
        headRX = 0.12 * ext;
        headRY = -(pelRY + torRY) * 0.92;
        lShZ = 0.12 * ext;
        lShY = d.shoulderY + 0.030 * ext;
        lUAX = lerp(-0.96, -1.56, ext);
        lUAY = lerp(-leadS * 0.24, -leadS * 0.08, ext);
        lUAZ = lerp(leadS * 0.06, leadS * 0.04, ext);
        lFAX = lerp(-2.00, -0.05, ext);
        lFAY = -leadS * 1.48 * ext;
        lFAZ = lerp(-leadS * 0.22, 0, ext);
        rUAX = -1.10; rFAX = -2.08;
        leadFootZ = 0.30;
      } else if (action === 'cross') {
        // Explosive rear power straight + full hip torque + heel pivot
        const ext = t < 0.33 ? easeOutExpo(t / 0.33) : t < 0.54 ? 1.0 : 1 - easeInOutQuad((t - 0.54) / 0.46);
        snapLambda = 72;
        legLambda = 48;
        trailRear = (t >= 0.08 && t <= 0.64) ? Math.max(0.36, ext) : 0;
        pelZ = 0.28 * ext;
        pelRY = open * 0.27 - rearS * 0.36 * ext;
        torRY = -rearS * 0.72 * ext;
        torRX = 0.12 + 0.28 * ext;
        headRX = 0.14 * ext;
        headRY = -(pelRY + torRY) * 0.92;
        rShZ = 0.15 * ext;
        rShY = d.shoulderY + 0.038 * ext;
        rUAX = lerp(-0.96, -1.56, ext);
        rUAY = lerp(-rearS * 0.24, -rearS * 0.06, ext);
        rUAZ = lerp(rearS * 0.06, rearS * 0.03, ext);
        rFAX = lerp(-2.00, -0.05, ext);
        rFAY = -rearS * 1.56 * ext;
        rFAZ = lerp(-rearS * 0.22, 0, ext);
        lUAX = -0.94; lFAX = -1.96;
        rearBootBias = 0.52 * ext;
        rearBootYaw = -rearS * 0.42 * ext;
        leadFootZ = 0.32;
        if (p.prevAction !== 'cross') spawnFootDust(rig, x, facing, 3);
      } else if (action === 'hook' || action === 'leadHook' || action === 'rearHook') {
        const useRear = action === 'rearHook';
        const s = useRear ? rearS : leadS;
        const wind = t < 0.22 ? easeOutCubic(t / 0.22) : 1 - smoothstep(0.22, 0.34, t);
        const whip = t < 0.20 ? 0 : t < 0.38 ? easeOutExpo((t - 0.20) / 0.18) : t < 0.56 ? 1.0 : 1 - easeInOutQuad((t - 0.56) / 0.44);
        const active = Math.max(wind * 0.85, whip);
        snapLambda = 70;
        legLambda = 48;
        pelY = standPelY - 0.09 * active;
        pelZ = 0.22 * whip;
        pelRY = open * 0.27 + s * 0.22 * wind - s * 0.34 * whip;
        torRY = s * 0.42 * wind - s * 0.72 * whip;
        torRZ = -s * 0.18 * whip;
        torRX = 0.14 + 0.12 * whip;
        headRY = -(pelRY + torRY) * 0.88;

        const uax = lerp(-0.96, -0.08, active);
        const uay = lerp(-s * 0.24, s * 0.48 * wind - s * 0.58 * whip, active);
        const uaz = lerp(s * 0.06, s * 1.48, active);
        const fax = lerp(-2.00, -1.32, active);
        const fay = -s * 1.48 * whip;
        const faz = lerp(-s * 0.22, 0, active);

        if (useRear) {
          rUAX = uax; rUAY = uay; rUAZ = uaz; rFAX = fax; rFAY = fay; rFAZ = faz;
          lUAX = -1.10; lFAX = -2.06;
          trailRear = (t >= 0.16 && t <= 0.66) ? Math.max(0.4, whip) : 0;
        } else {
          lUAX = uax; lUAY = uay; lUAZ = uaz; lFAX = fax; lFAY = fay; lFAZ = faz;
          rUAX = -1.10; rFAX = -2.06;
          trailLead = (t >= 0.16 && t <= 0.66) ? Math.max(0.4, whip) : 0;
        }
        leadBootBias = 0.28 * whip;
        if (p.prevAction !== action) spawnFootDust(rig, x, facing, 3);
      } else if (action === 'uppercut' || action === 'rearUppercut') {
        const useRear = action === 'rearUppercut';
        const s = useRear ? rearS : leadS;
        const dip = t < 0.24 ? easeOutCubic(t / 0.24) : 1 - smoothstep(0.24, 0.37, t);
        const rise = t < 0.22 ? 0 : t < 0.39 ? easeOutExpo((t - 0.22) / 0.17) : t < 0.54 ? 1.0 : 1 - easeInOutQuad((t - 0.54) / 0.46);
        snapLambda = 70;
        legLambda = 54;
        pelY = standPelY - 0.25 * dip + 0.02 * rise;
        pelZ = 0.20 * rise;
        torRX = 0.12 + 0.32 * dip - 0.26 * rise;
        torRY = s * 0.38 * dip - s * 0.48 * rise;
        headRY = -(pelRY + torRY) * 0.88;

        const uax = lerp(lerp(-0.96, -0.20, dip), -1.36, rise);
        const uay = lerp(s * 0.18 * dip, -s * 0.10, rise);
        const uaz = lerp(s * 0.22 * dip, s * 0.08, rise);
        const fax = lerp(lerp(-2.00, -1.24, dip), -1.28, rise);
        const fay = s * 1.44 * rise;
        const faz = 0;

        if (useRear) {
          rUAX = uax; rUAY = uay; rUAZ = uaz; rFAX = fax; rFAY = fay; rFAZ = faz;
          trailRear = (t >= 0.18 && t <= 0.62) ? Math.max(0.42, rise) : 0;
        } else {
          lUAX = uax; lUAY = uay; lUAZ = uaz; lFAX = fax; lFAY = fay; lFAZ = faz;
          trailLead = (t >= 0.18 && t <= 0.62) ? Math.max(0.42, rise) : 0;
        }
        rearBootBias = 0.38 * rise;
        if (p.prevAction !== action) spawnFootDust(rig, x, facing, 4);
      } else if (action === 'block') {
        snapLambda = 42;
        pelY = standPelY - 0.08;
        torRX = 0.22;
        headRX = 0.16;
        lUAX = -1.24; lUAY = -leadS * 0.44; lUAZ = leadS * 0.05; lFAX = -2.06; lFAZ = -leadS * 0.32;
        rUAX = -1.24; rUAY = -rearS * 0.44; rUAZ = rearS * 0.05; rFAX = -2.06; rFAZ = -rearS * 0.32;
      } else if (action === 'slip') {
        if (p.prevAction !== 'slip') {
          p.slipDir = (slipDirInput === -1 || slipDirInput === 0 || slipDirInput === 1)
            ? slipDirInput
            : ([-1, 0, 1][p.slipCycle++ % 3]);
        }
        const sl = t < 0.20 ? easeOutExpo(t / 0.20) : t < 0.60 ? 1.0 : 1 - easeInOutQuad((t - 0.60) / 0.40);
        snapLambda = 76;
        legLambda = 64;
        p.slipFlash = Math.max(p.slipFlash, sl);
        if (p.slipDir === -1) {
          // Mayweather Pull-Back Shoulder Roll (dramatic lean back + Philly shell!)
          pelZ = -0.34 * sl;
          pelY = standPelY - 0.12 * sl;
          torRX = -0.44 * sl;
          torRY = -leadS * 0.52 * sl;
          lShY = d.shoulderY + 0.055 * sl;
          lShZ = 0.08 * sl;
          lUAX = -0.58; lFAX = -1.72;
          rUAX = -1.16; rFAX = -2.14;
          headRY = -(pelRY + torRY) * 0.92;
        } else if (p.slipDir === 0) {
          // Mike Tyson Deep Bob & Weave Duck (boots locked flat via 2-bone IK!)
          pelY = standPelY - 0.34 * sl;
          pelX = Math.sin(t * Math.PI * 2) * 0.15 * open;
          torRX = 0.44 * sl;
          torRZ = Math.sin(t * Math.PI * 2) * 0.24 * sl;
          headRX = -0.26 * sl;
          headRY = -(pelRY + torRY) * 0.9;
        } else {
          // Sharp Inside Peek-a-Boo Slip off the centerline
          pelY = standPelY - 0.20 * sl;
          pelX = 0.24 * sl * open;
          torRZ = -open * 0.52 * sl;
          torRY = open * 0.48 * sl;
          torRX = 0.26 * sl;
          headRZ = open * 0.22 * sl;
          headRY = -(pelRY + torRY) * 0.9;
        }
      } else if (action === 'dash') {
        const dashDir = dashDirInput === 1 || dashDirInput === -1 ? dashDirInput : Math.sign(rawVx) || -facing;
        const fwdDash = dashDir * facing > 0;
        const burst = t < 0.22 ? easeOutExpo(t / 0.22) : 1 - easeInOutQuad((t - 0.22) / 0.78);
        snapLambda = 78;
        legLambda = 68;
        pelY = standPelY - 0.10 * burst + Math.sin(t * Math.PI) * 0.05;
        if (fwdDash) {
          torRX = 0.42 * burst;
          pelZ = 0.16 * burst;
          leadFootZ = 0.36; rearFootZ = -0.34;
          rearBootBias = 0.48 * burst;
        } else {
          torRX = -0.28 * burst;
          pelZ = -0.14 * burst;
          leadFootZ = 0.18; rearFootZ = -0.38;
          leadBootBias = 0.34 * burst;
        }
        if (p.prevAction !== 'dash') spawnFootDust(rig, x, dashDir, 5);
      } else if (action === 'hit' || action === 'hitstun' || action === 'guard_break') {
        const kick = 1 - easeInOutQuad(t);
        snapLambda = 78;
        pelZ = -0.16 * kick;
        torRX = -0.28 * kick;
        torRY = -open * 0.24 * kick;
        neckRX = -0.28 * kick;
        headRX = -0.46 * kick;
        headRY = open * 0.54 * kick;
        lUAX = -0.78; lFAX = -1.48; lFAY = 0;
        rUAX = -0.74; rFAX = -1.42; rFAY = 0;
      }

      if (rockedAmt > 0.02 || action === 'rocked') {
        const ra = action === 'rocked' ? 1 : rockedAmt;
        const w1 = Math.sin(nowSec * 3.8 + p.bobPhase);
        const w2 = Math.cos(nowSec * 2.5 + p.bobPhase);
        torRZ = lerp(torRZ, w1 * 0.24, ra * 0.85);
        torRX = lerp(torRX, 0.18 + w2 * 0.12, ra * 0.7);
        headRZ = lerp(headRZ, -w1 * 0.30, ra * 0.85);
        headRY += w2 * 0.36 * ra;
        lUAX = lerp(lUAX, -0.48 + w1 * 0.14, ra * 0.8);
        lFAX = lerp(lFAX, -1.18, ra * 0.8);
        rUAX = lerp(rUAX, -0.44 - w1 * 0.14, ra * 0.8);
        rFAX = lerp(rFAX, -1.14, ra * 0.8);
        pelY -= 0.05 * ra;
      }

      // Ground-locked 2-Bone Analytical Leg IK (zero boot sinking!)
      j.pelvis.position.x = damp(j.pelvis.position.x, pelX, snapLambda, safeDt);
      j.pelvis.position.y = damp(j.pelvis.position.y, clamp(pelY, 0.52, standPelY + 0.06), legLambda, safeDt);

      const hipY = j.pelvis.position.y - 0.05;
      const lIsLead = leadKey === 'L';
      const footLZ = lIsLead ? leadFootZ : rearFootZ;
      const footRZ = lIsLead ? rearFootZ : leadFootZ;
      const liftL = lIsLead ? leadFootLift : rearFootLift;
      const liftR = lIsLead ? rearFootLift : leadFootLift;
      const biasL = lIsLead ? leadBootBias : rearBootBias;
      const biasR = lIsLead ? rearBootBias : leadBootBias;
      const yawL = lIsLead ? leadBootYaw : rearBootYaw;
      const yawR = lIsLead ? rearBootYaw : leadBootYaw;

      const footLY = d.ankleToSole + liftL + 0.115 * Math.sin(Math.max(0, biasL));
      const footRY = d.ankleToSole + liftR + 0.115 * Math.sin(Math.max(0, biasR));

      solveLegIK(hipY, pelZ, footLY, footLZ, d.thighLen, d.shinLen, _ikL);
      solveLegIK(hipY, pelZ, footRY, footRZ, d.thighLen, d.shinLen, _ikR);

      dampJoint(j.thighL, _ikL.thighX, 0, 0.04, legLambda, safeDt);
      dampJoint(j.shinL, _ikL.shinX, 0, 0, legLambda, safeDt);
      dampJoint(j.bootL, -(j.thighL.rotation.x + j.shinL.rotation.x) + biasL, yawL, 0, legLambda, safeDt);

      dampJoint(j.thighR, _ikR.thighX, 0, -0.04, legLambda, safeDt);
      dampJoint(j.shinR, _ikR.shinX, 0, 0, legLambda, safeDt);
      dampJoint(j.bootR, -(j.thighR.rotation.x + j.shinR.rotation.x) + biasR, yawR, 0, legLambda, safeDt);
    }

    p.prevAction = action;

    // Smooth upper-body integration
    j.pelvis.position.z = damp(j.pelvis.position.z, pelZ, snapLambda, safeDt);
    dampJoint(j.pelvis, pelRX, pelRY, pelRZ, snapLambda, safeDt);
    dampJoint(j.torso, torRX, torRY, torRZ, snapLambda, safeDt);
    dampJoint(j.neck, neckRX, neckRY, 0, snapLambda, safeDt);
    dampJoint(j.head, headRX, headRY, headRZ, snapLambda, safeDt);

    const lSh = leadKey === 'L' ? j.shoulderL : j.shoulderR;
    const rSh = rearKey === 'L' ? j.shoulderL : j.shoulderR;
    const lUA = leadKey === 'L' ? j.upperArmL : j.upperArmR;
    const rUA = rearKey === 'L' ? j.upperArmL : j.upperArmR;
    const lFA = leadKey === 'L' ? j.forearmL : j.forearmR;
    const rFA = rearKey === 'L' ? j.forearmL : j.forearmR;

    lSh.position.z = damp(lSh.position.z, lShZ, 56, safeDt);
    rSh.position.z = damp(rSh.position.z, rShZ, 56, safeDt);
    lSh.position.y = damp(lSh.position.y, lShY, 56, safeDt);
    rSh.position.y = damp(rSh.position.y, rShY, 56, safeDt);
    dampJoint(lUA, lUAX, lUAY, lUAZ, snapLambda, safeDt);
    dampJoint(lFA, lFAX, lFAY, lFAZ, snapLambda, safeDt);
    dampJoint(rUA, rUAX, rUAY, rUAZ, snapLambda, safeDt);
    dampJoint(rFA, rFAX, rFAY, rFAZ, snapLambda, safeDt);

    rig.parts.torsoMeshGrp.scale.z = rig.arch.torsoDepth * (1 + breath);

    // Hit Flash, Slip Flash & Adrenaline / Counter Aura
    const rawHitFlash = fState.hitFlash ? clamp(Number(fState.hitFlash), 0, 1) : 0;
    p.hitFlashSm = rawHitFlash > p.hitFlashSm ? rawHitFlash : damp(p.hitFlashSm, 0, 12, safeDt);
    p.slipFlash = damp(p.slipFlash, 0, 9.5, safeDt);

    if (p.hitFlashSm > 0.01) {
      rig.mats.skinMat.emissive.setRGB(1.0, 0.88, 0.78);
      rig.mats.skinMat.emissiveIntensity = p.hitFlashSm * 0.72;
      rig.mats.trunkMat.emissive.setRGB(1.0, 0.92, 0.85);
      rig.mats.trunkMat.emissiveIntensity = p.hitFlashSm * 0.45;
    } else {
      rig.mats.skinMat.emissiveIntensity = 0;
      rig.mats.trunkMat.emissiveIntensity = 0;
    }

    const adren = clamp(fState.adrenaline ?? 0, 0, 1);
    const counter = fState.counterWindow ? clamp(Number(fState.counterWindow), 0, 1) : 0;
    const auraTarget = Math.max(counter * 1.15, adren > 0.55 ? (adren - 0.55) * 1.9 : 0);
    p.adrenSm = damp(p.adrenSm, auraTarget, 14, safeDt);

    const pulse = 0.86 + Math.sin(nowSec * 14) * 0.14;
    if (counter > 0.05) {
      rig.mats.gloveAuraMat.uniforms.uColor.value.setRGB(1.0, 0.90, 0.34);
      rig.mats.bodyAuraMat.uniforms.uColor.value.setRGB(1.0, 0.84, 0.25);
    } else if (p.slipFlash > 0.08) {
      rig.mats.bodyAuraMat.uniforms.uColor.value.setRGB(0.28, 0.92, 1.0);
    } else {
      rig.mats.gloveAuraMat.uniforms.uColor.value.setRGB(1.0, 0.76, 0.18);
      rig.mats.bodyAuraMat.uniforms.uColor.value.setRGB(1.0, 0.76, 0.18);
    }

    rig.mats.gloveAuraMat.uniforms.uPower.value = p.adrenSm * pulse;
    rig.mats.bodyAuraMat.uniforms.uPower.value = Math.max(p.slipFlash * 0.95, counter * 0.65);
    rig.mats.wristRingMat.opacity = clamp(p.adrenSm * 0.78 * pulse, 0, 0.95);
    const ringScale = 0.95 + Math.sin(nowSec * 12) * 0.08 + counter * 0.22;
    rig.parts.armL.auraRing.scale.setScalar(ringScale);
    rig.parts.armR.auraRing.scale.setScalar(ringScale);
    rig.parts.armL.auraRing.visible = rig.mats.wristRingMat.opacity > 0.02;
    rig.parts.armR.auraRing.visible = rig.mats.wristRingMat.opacity > 0.02;

    if (hpRatio < 0.25 && !isKd && action === 'idle') {
      j.torso.rotation.x += 0.07;
    }

    // Update 3D Glove Motion Trail Ribbons + Ghost Afterimages + Rosin Dust
    j.root.updateMatrixWorld(true);
    const trC = counter > 0.05
      ? [1.0, 0.86, 0.26]
      : p.slipFlash > 0.12
        ? [0.35, 0.92, 1.0]
        : [rig.kit.emissive.r, rig.kit.emissive.g, rig.kit.emissive.b];
    const activeL = leadKey === 'L' ? trailLead : trailRear;
    const activeR = leadKey === 'R' ? trailLead : trailRear;
    updateSingleTrail(rig.trailL, rig.parts.armL.knuckleAnchor, rig.parts.armL.cuffAnchor, rig.parts.armL.gloveMain, activeL, trC[0], trC[1], trC[2], safeDt);
    updateSingleTrail(rig.trailR, rig.parts.armR.knuckleAnchor, rig.parts.armR.cuffAnchor, rig.parts.armR.gloveMain, activeR, trC[0], trC[1], trC[2], safeDt);
    updateFootDust(rig, safeDt, cameraRef);
  }

  // =========================================================================
  // 8. ZERO-GC IMPACT FX POOL (180 Particles: 100 Sweat + 80 Counter Sparks)
  // =========================================================================

  function createHitFxPool(scene) {
    const SWEAT_COUNT = 100;
    const SPARK_COUNT = 80;
    const RING_COUNT = 3;

    // Sweat droplets (glossy white/cyan droplets with ballistic gravity)
    const sweatGeo = new THREE.SphereGeometry(0.020, 6, 5);
    const sweatMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const sweatMesh = new THREE.InstancedMesh(sweatGeo, sweatMat, SWEAT_COUNT);
    sweatMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    sweatMesh.frustumCulled = false;

    const sweat = new Array(SWEAT_COUNT);
    for (let i = 0; i < SWEAT_COUNT; i++) {
      sweat[i] = { active: false, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, s: 1 };
      _dummy.position.set(0, -10, 0);
      _dummy.scale.set(0.001, 0.001, 0.001);
      _dummy.updateMatrix();
      sweatMesh.setMatrixAt(i, _dummy.matrix);
      sweatMesh.setColorAt(i, _colorA.setRGB(0.88, 0.96, 1.0));
    }
    scene.add(sweatMesh);

    // HDR Additive Sparks (trigger UnrealBloomPass!)
    const sparkGeo = new THREE.BoxGeometry(0.013, 0.013, 0.17);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    const sparkMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, SPARK_COUNT);
    sparkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    sparkMesh.frustumCulled = false;

    const sparks = new Array(SPARK_COUNT);
    for (let i = 0; i < SPARK_COUNT; i++) {
      sparks[i] = { active: false, x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, s: 1 };
      _dummy.position.set(0, -10, 0);
      _dummy.scale.set(0.001, 0.001, 0.001);
      _dummy.updateMatrix();
      sparkMesh.setMatrixAt(i, _dummy.matrix);
      sparkMesh.setColorAt(i, _colorA.setRGB(2.6, 1.7, 0.35));
    }
    scene.add(sparkMesh);

    // 3 pooled shockwave rings for heavy hits / counters / KDs
    const rings = [];
    const ringGeo = new THREE.RingGeometry(0.14, 0.22, 28);
    for (let i = 0; i < RING_COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xffdf72).multiplyScalar(2.0),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      rings.push({ mesh, mat, life: 0, maxLife: 0.22, maxScale: 1.15 });
    }

    return {
      sweatMesh,
      sweat,
      sweatCursor: 0,
      sparkMesh,
      sparks,
      sparkCursor: 0,
      rings,
      ringCursor: 0,
    };
  }

  function spawnHitFx(fx, x, y, z, dirX = 1, kind = 'jab', power = 1.0) {
    const isBlock = kind === 'block';
    const isCounter = kind === 'counter';
    const isKd = kind === 'knockdown';
    const isHeavy = kind === 'hook' || kind === 'uppercut' || kind === 'cross' || isCounter || isKd;
    const isSlip = kind === 'slip';

    const nSweat = isSlip ? 0 : isKd ? 28 : isCounter ? 22 : isBlock ? 6 : isHeavy ? 16 : 9;
    const nSparks = isSlip ? 12 : isKd ? 24 : isCounter ? 22 : isBlock ? 10 : isHeavy ? 14 : 6;
    const sDir = dirX >= 0 ? 1 : -1;

    for (let i = 0; i < nSweat; i++) {
      const idx = fx.sweatCursor;
      fx.sweatCursor = (idx + 1) % fx.sweat.length;
      const p = fx.sweat[idx];
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.14;
      p.y = y + (Math.random() - 0.5) * 0.14;
      p.z = z + (Math.random() - 0.5) * 0.14;
      const spd = (1.6 + Math.random() * (isHeavy ? 4.4 : 2.6)) * power;
      const spread = (Math.random() - 0.5) * 1.4;
      p.vx = sDir * spd * (0.45 + Math.random() * 0.65);
      p.vy = 1.2 + Math.random() * (isHeavy ? 3.2 : 1.9);
      p.vz = Math.sin(spread) * spd * 0.85;
      p.maxLife = 0.36 + Math.random() * 0.34;
      p.life = p.maxLife;
      p.s = 0.65 + Math.random() * (isHeavy ? 1.15 : 0.75);

      if (Math.random() > 0.35) _colorA.setRGB(0.95, 0.99, 1.0);
      else _colorA.setRGB(0.45, 0.88, 1.0); // crisp cyan sweat glint
      fx.sweatMesh.setColorAt(idx, _colorA);
    }
    if (nSweat > 0) fx.sweatMesh.instanceColor.needsUpdate = true;

    for (let i = 0; i < nSparks; i++) {
      const idx = fx.sparkCursor;
      fx.sparkCursor = (idx + 1) % fx.sparks.length;
      const p = fx.sparks[idx];
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const ang = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.25) * Math.PI * 0.8;
      const spd = (2.8 + Math.random() * (isCounter || isKd ? 6.8 : 4.2)) * power;
      p.vx = sDir * Math.abs(Math.cos(ang)) * spd * 0.75 + Math.cos(ang) * spd * 0.4;
      p.vy = Math.sin(elev) * spd * 0.7 + 0.8;
      p.vz = Math.sin(ang) * spd * 0.7;
      p.maxLife = 0.14 + Math.random() * 0.16;
      p.life = p.maxLife;
      p.s = 0.7 + Math.random() * (isCounter || isKd ? 1.6 : 0.9);

      if (isSlip) _colorB.setRGB(0.55, 2.2, 3.0);             // cyan whoosh
      else if (isBlock) _colorB.setRGB(1.4, 2.0, 2.8);        // cool steel-white guard spark
      else if (isCounter || isKd) _colorB.setRGB(3.2, 2.1, 0.45); // blazing gold HDR counter spark
      else _colorB.setRGB(2.6, 1.35, 0.35);                   // warm orange impact spark
      fx.sparkMesh.setColorAt(idx, _colorB);
    }
    if (nSparks > 0) fx.sparkMesh.instanceColor.needsUpdate = true;

    if (isHeavy || isBlock || isSlip) {
      const r = fx.rings[fx.ringCursor];
      fx.ringCursor = (fx.ringCursor + 1) % fx.rings.length;
      r.mesh.position.set(x, y, z + 0.08);
      r.mesh.scale.setScalar(0.35);
      r.mesh.visible = true;
      r.maxLife = isKd ? 0.26 : isCounter ? 0.22 : 0.16;
      r.life = r.maxLife;
      r.maxScale = isKd ? 1.45 : isCounter ? 1.15 : isBlock ? 0.72 : 0.90;
      if (isSlip) r.mat.color.setRGB(0.45, 2.1, 2.8);
      else if (isBlock) r.mat.color.setRGB(1.5, 2.0, 2.6);
      else r.mat.color.setRGB(3.0, 2.1, 0.55);
    }
  }

  function updateHitFx(fx, dt, camera) {
    const safeDt = clamp(dt, 0, 0.05);
    let sweatDirty = false;
    let sparkDirty = false;

    for (let i = 0; i < fx.sweat.length; i++) {
      const p = fx.sweat[i];
      if (!p.active) continue;
      sweatDirty = true;
      p.life -= safeDt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -10, 0);
        _dummy.scale.set(0.001, 0.001, 0.001);
        _dummy.updateMatrix();
        fx.sweatMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 12.2 * safeDt;
      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.z += p.vz * safeDt;
      if (p.y < 0.015) {
        p.y = 0.015;
        p.vy *= -0.26;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
      const lifeR = p.life / p.maxLife;
      const spd = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz);
      _dummy.position.set(p.x, p.y, p.z);
      _v3a.set(p.vx, p.vy, p.vz);
      if (spd > 0.05) {
        _v3a.multiplyScalar(1 / spd);
        _quatA.setFromUnitVectors(_upY, _v3a);
        _dummy.quaternion.copy(_quatA);
      }
      _dummy.scale.set(p.s * lifeR, p.s * lifeR * (1 + clamp(spd * 0.25, 0, 2.2)), p.s * lifeR);
      _dummy.updateMatrix();
      fx.sweatMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (sweatDirty) fx.sweatMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < fx.sparks.length; i++) {
      const p = fx.sparks[i];
      if (!p.active) continue;
      sparkDirty = true;
      p.life -= safeDt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.position.set(0, -10, 0);
        _dummy.scale.set(0.001, 0.001, 0.001);
        _dummy.updateMatrix();
        fx.sparkMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 5.8 * safeDt;
      p.vx *= 1 - 2.5 * safeDt;
      p.vz *= 1 - 2.5 * safeDt;
      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.z += p.vz * safeDt;
      const lifeR = p.life / p.maxLife;
      const spd = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz);
      _dummy.position.set(p.x, p.y, p.z);
      if (spd > 0.05) {
        _v3b.set(p.x + p.vx, p.y + p.vy, p.z + p.vz);
        _dummy.lookAt(_v3b);
      }
      _dummy.scale.set(p.s * lifeR, p.s * lifeR, p.s * (0.4 + lifeR * 1.4));
      _dummy.updateMatrix();
      fx.sparkMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (sparkDirty) fx.sparkMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < fx.rings.length; i++) {
      const r = fx.rings[i];
      if (r.life <= 0) continue;
      r.life -= safeDt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        r.mat.opacity = 0;
        continue;
      }
      const p = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(0.28 + easeOutCubic(p) * r.maxScale);
      r.mat.opacity = (1 - p) * 0.56;
      if (camera) r.mesh.quaternion.copy(camera.quaternion);
    }
  }

  // =========================================================================
  // 9. DYNAMIC BROADCAST / KO CAMERA & HITSTOP
  // =========================================================================

  function createCameraState() {
    return {
      pos: new THREE.Vector3(0, 1.80, 5.2),
      look: new THREE.Vector3(0, 1.22, 0),
      targetPos: new THREE.Vector3(0, 1.80, 5.2),
      targetLook: new THREE.Vector3(0, 1.22, 0),
      fov: 40,
      fovKick: 0,
      dodgeX: 0,
      trauma: 0,
      shakeDirX: 0,
      shakeDirY: 0,
      hitstopTimer: 0,
      koOrbitTimer: 0,
      dutchRoll: 0,
    };
  }

  function addCameraShake(camState, amount, dirX = 0, dirY = 0) {
    camState.trauma = clamp(camState.trauma + amount, 0, 1.0);
    camState.shakeDirX = clamp(dirX, -1, 1);
    camState.shakeDirY = clamp(dirY, -1, 1);
    camState.fovKick = amount >= 0.45
      ? -clamp(amount * 5.8, 0, 5.5)
      : Math.max(camState.fovKick, amount * 2.2);
  }

  function triggerHitstop(camState, sec = 0.06) {
    camState.hitstopTimer = Math.max(camState.hitstopTimer, sec);
  }

  function updateCamera(camera, camState, p1, p2, mode, dt, nowSec) {
    const safeDt = clamp(dt, 0, 0.05);
    const x1 = p1 ? p1.x : -1.05;
    const x2 = p2 ? p2.x : 1.05;
    const midX = (x1 + x2) * 0.5;
    const sep = Math.abs(x1 - x2);
    let targetFov = 40;
    let targetRoll = 0;

    if (mode === 'menu' || mode === 'lobby') {
      camState.koOrbitTimer = 0;
      const ang = Math.sin(nowSec * 0.24) * 0.55;
      const rad = 4.35 + Math.cos(nowSec * 0.20) * 0.28;
      camState.targetPos.set(Math.sin(ang) * rad, 1.56 + Math.sin(nowSec * 0.34) * 0.14, Math.cos(ang) * rad);
      camState.targetLook.set(midX, 1.22, 0);
      targetFov = 39;
    } else if (mode === 'knockdown' || mode === 'ko') {
      camState.koOrbitTimer += safeDt;
      const downed = (p1 && p1.knockedDown) ? p1 : (p2 && p2.knockedDown) ? p2 : p2;
      const focusX = downed ? downed.x : midX;
      const whip = easeOutCubic(clamp(camState.koOrbitTimer / 1.4, 0, 1));
      const ang = -0.35 + whip * 1.15 + camState.koOrbitTimer * 0.28;
      const rad = lerp(4.4, 2.95, whip);
      camState.targetPos.set(
        focusX + Math.sin(ang) * rad,
        lerp(1.85, 1.16 + Math.sin(nowSec * 0.8) * 0.12, whip),
        Math.cos(ang) * rad
      );
      camState.targetLook.set(focusX, 0.55, 0);
      targetFov = mode === 'ko' ? 35 : 37;
      targetRoll = Math.sin(ang) * 0.075;
    } else if (mode === 'victory') {
      camState.koOrbitTimer += safeDt;
      const winner = (p1 && (p1.hp ?? 1) >= (p2 ? p2.hp ?? 0 : 0)) ? p1 : p2;
      const focusX = winner ? winner.x : midX;
      const ang = camState.koOrbitTimer * 0.42;
      camState.targetPos.set(focusX + Math.sin(ang) * 3.65, 1.38 + Math.sin(nowSec * 0.5) * 0.15, Math.cos(ang) * 3.65);
      camState.targetLook.set(focusX, 1.46, 0);
      targetFov = 38;
    } else {
      camState.koOrbitTimer = 0;
      const aspectPad = camera.aspect < 1.05 ? lerp(1.0, 1.42, clamp((1.05 - camera.aspect) / 0.55, 0, 1)) : 1.0;
      const dist = clamp(3.15 + sep * 0.62, 3.65, 5.85) * aspectPad;
      const ropePush = Math.sign(midX) * Math.max(0, Math.abs(midX) - 1.35) * 0.48;
      const slipShift = (p1 && p1.action === 'slip' ? -0.18 : 0) + (p2 && p2.action === 'slip' ? 0.18 : 0);
      camState.dodgeX = damp(camState.dodgeX, slipShift, 8.0, safeDt);
      const camX = clamp(midX * 0.88 - ropePush * 0.35 + camState.dodgeX, -3.3, 3.3);
      const camY = clamp(1.48 + (dist - 3.65) * 0.20, 1.48, 2.04);

      camState.targetPos.set(camX, camY, dist);
      camState.targetLook.set(midX * 0.96, 1.21, 0);
      targetFov = clamp(36.5 + sep * 1.35, 37, 43) + camState.fovKick;
    }

    camState.fovKick = damp(camState.fovKick, 0, 9.5, safeDt);
    const followLambda = mode === 'knockdown' || mode === 'ko' ? 5.2 : 8.8;
    camState.pos.x = damp(camState.pos.x, camState.targetPos.x, followLambda, safeDt);
    camState.pos.y = damp(camState.pos.y, camState.targetPos.y, followLambda, safeDt);
    camState.pos.z = damp(camState.pos.z, camState.targetPos.z, followLambda, safeDt);

    camState.look.x = damp(camState.look.x, camState.targetLook.x, 10.5, safeDt);
    camState.look.y = damp(camState.look.y, camState.targetLook.y, 10.5, safeDt);
    camState.look.z = damp(camState.look.z, camState.targetLook.z, 10.5, safeDt);

    camState.fov = damp(camState.fov, targetFov, 7.5, safeDt);
    camState.dutchRoll = damp(camState.dutchRoll, targetRoll, 4.5, safeDt);

    let sx = 0, sy = 0, sr = 0;
    if (camState.trauma > 0.001) {
      const sh = camState.trauma * camState.trauma;
      sx = (Math.sin(nowSec * 67.3) * 0.14 + camState.shakeDirX * 0.22) * sh;
      sy = (Math.cos(nowSec * 79.1) * 0.10 + camState.shakeDirY * 0.14) * sh;
      sr = Math.sin(nowSec * 53.7) * 0.022 * sh;
      camState.trauma = Math.max(0, camState.trauma - safeDt * 2.65);
    }

    camera.position.set(camState.pos.x + sx, camState.pos.y + sy, camState.pos.z);
    camera.lookAt(camState.look.x + sx * 0.35, camState.look.y + sy * 0.35, camState.look.z);
    camera.rotation.z += camState.dutchRoll + sr;
    if (Math.abs(camera.fov - camState.fov) > 0.02) {
      camera.fov = camState.fov;
      camera.updateProjectionMatrix();
    }
  }

  // Export clean namespace for game loop / UI integration
  window.RingKings3D = {
    ARCHETYPES,
    KITS,
    createPostPipeline,
    resizePostPipeline,
    buildArena,
    createBoxerRig,
    applyBoxerLook,
    updateBoxerPose,
    createHitFxPool,
    spawnHitFx,
    updateHitFx,
    createCameraState,
    addCameraShake,
    triggerHitstop,
    updateCamera,
  };
})();
