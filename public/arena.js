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

  // Module-scope scratch objects (never allocate inside loops)
  const _v3a = new THREE.Vector3();
  const _v3b = new THREE.Vector3();
  const _v3c = new THREE.Vector3();
  const _upY = new THREE.Vector3(0, 1, 0);
  const _quatA = new THREE.Quaternion();
  const _mat4A = new THREE.Matrix4();
  const _colorA = new THREE.Color();
  const _colorB = new THREE.Color();
  const _dummy = new THREE.Object3D();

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
    renderer.toneMappingExposure = 1.08;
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
      0.34,  // strength (crisp HDR glow without haze wash on skin)
      0.34,  // radius
      1.18   // threshold (only true HDR emissives/sparks/flashes bloom)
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
    scene.environmentIntensity = 0.72;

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

    // --- Lights + 4 Volumetric Additive Spotlight Cones ---
    const hemi = new THREE.HemisphereLight(0x6e85c8, 0x1a1512, 0.55);
    scene.add(hemi);

    const keySpot = new THREE.SpotLight(0xfff4df, 195, 24, Math.PI * 0.31, 0.50, 1.55);
    keySpot.position.set(0, 9.2, 1.6);
    keySpot.target.position.set(0, 0, 0);
    keySpot.castShadow = true;
    keySpot.shadow.mapSize.set(2048, 2048);
    keySpot.shadow.bias = -0.00035;
    keySpot.shadow.normalBias = 0.025;
    keySpot.shadow.camera.near = 2.5;
    keySpot.shadow.camera.far = 18;
    scene.add(keySpot, keySpot.target);

    const redRim = new THREE.SpotLight(0xff4258, 105, 17, Math.PI * 0.38, 0.65, 1.6);
    redRim.position.set(-5.6, 5.8, -3.2);
    redRim.target.position.set(-0.4, 1.2, 0);
    scene.add(redRim, redRim.target);

    const blueRim = new THREE.SpotLight(0x3a92ff, 105, 17, Math.PI * 0.38, 0.65, 1.6);
    blueRim.position.set(5.6, 5.8, -3.2);
    blueRim.target.position.set(0.4, 1.2, 0);
    scene.add(blueRim, blueRim.target);

    const frontFill = new THREE.DirectionalLight(0xeef2ff, 0.58);
    frontFill.position.set(1.2, 3.8, 7.6);
    scene.add(frontFill);

    const spotlights = [];
    const coneSpecs = [
      { from: [-3.9, 6.65, -3.6], to: [-1.1, 0.0, 0.0], color: 0xffc8cf, opacity: 0.10 },
      { from: [3.9, 6.65, -3.6], to: [1.1, 0.0, 0.0], color: 0xc2dfff, opacity: 0.10 },
      { from: [-2.4, 6.65, 3.6], to: [0.0, 0.0, 0.0], color: 0xfff0d4, opacity: 0.075 },
      { from: [2.4, 6.65, 3.6], to: [0.0, 0.0, 0.0], color: 0xfff0d4, opacity: 0.075 },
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

    // --- 24 Twinkling Crowd Camera Flash Sprites ---
    const flashTex = getFlashSpriteTexture();
    const flashes = [];
    for (let i = 0; i < 24; i++) {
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
      const ang = (i / 24) * Math.PI * 2 + (rand() - 0.5) * 0.35;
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

  function createBoxerRig(side, archetypeId = 'technician', kitId = side < 0 ? 'crimson' : 'cobalt') {
    const leather = getGloveLeatherTextures();

    // Per-rig materials (independent hit flashes, kits, adrenaline glow)
    const skinMat = new THREE.MeshPhysicalMaterial({
      color: 0xc9926d,
      roughness: 0.34,
      metalness: 0.03,
      clearcoat: 0.48,
      clearcoatRoughness: 0.26,
      envMapIntensity: 0.85,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    const gloveMat = new THREE.MeshPhysicalMaterial({
      color: 0xc8182d,
      bumpMap: leather.bumpMap,
      bumpScale: 0.008,
      roughness: 0.22,
      metalness: 0.10,
      clearcoat: 0.90,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.15,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    const trunkMat = new THREE.MeshPhysicalMaterial({
      color: 0xc8182d,
      roughness: 0.28,
      metalness: 0.18,
      sheen: 0.78,
      sheenColor: new THREE.Color(0xffffff),
      sheenRoughness: 0.34,
      envMapIntensity: 0.9,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    const secondaryMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f0e8,
      roughness: 0.32,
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
      roughness: 0.38,
      metalness: 0.16,
    });
    const bootAccentMat = new THREE.MeshStandardMaterial({
      color: 0xd9263c,
      roughness: 0.35,
      metalness: 0.2,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x1f1916,
      roughness: 0.85,
      metalness: 0.02,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: 0xe62940,
      roughness: 0.65,
      metalness: 0.05,
    });
    const mouthguardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.20,
      emissive: new THREE.Color(0xeef6ff),
      emissiveIntensity: 0.18,
    });
    const eyeDarkMat = new THREE.MeshBasicMaterial({ color: 0x141010 });
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf5f5f5 });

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

    // --- Sculpted Torso Mesh Group (scaled cleanly without rotating bone shear) ---
    const torsoMeshGrp = new THREE.Group();
    torso.add(torsoMeshGrp);

    const torsoPts = [
      new THREE.Vector2(0.002, -0.02),
      new THREE.Vector2(0.145, -0.01),
      new THREE.Vector2(0.156, 0.10),
      new THREE.Vector2(0.182, 0.22),
      new THREE.Vector2(0.212, 0.34),
      new THREE.Vector2(0.208, 0.43),
      new THREE.Vector2(0.155, 0.475),
      new THREE.Vector2(0.072, 0.49),
      new THREE.Vector2(0.002, 0.49),
    ];
    const torsoCoreGeo = new THREE.LatheGeometry(torsoPts, 24);
    const torsoCore = new THREE.Mesh(torsoCoreGeo, skinMat);
    torsoCore.scale.set(1.18, 1.0, 0.72);
    torsoCore.castShadow = true;
    torsoCore.receiveShadow = true;
    torsoMeshGrp.add(torsoCore);

    // Sculpted pec plates
    const pecGeo = new THREE.SphereGeometry(0.102, 16, 12);
    [-1, 1].forEach((s) => {
      const pec = new THREE.Mesh(pecGeo, skinMat);
      pec.scale.set(1.12, 0.74, 0.62);
      pec.position.set(s * 0.092, 0.355, 0.108);
      pec.rotation.y = s * 0.22;
      pec.castShadow = true;
      torsoMeshGrp.add(pec);
    });

    // Subtle 6-pack abs
    const abGeo = new THREE.SphereGeometry(0.044, 10, 8);
    for (let row = 0; row < 3; row++) {
      for (const s of [-1, 1]) {
        const ab = new THREE.Mesh(abGeo, skinMat);
        ab.scale.set(1.05, 0.78, 0.48);
        ab.position.set(s * 0.042, 0.23 - row * 0.072, 0.122 - row * 0.005);
        torsoMeshGrp.add(ab);
      }
    }

    // Trapezius yoke + rear lat ridges
    const trapGeo = new THREE.CapsuleGeometry(0.056, 0.12, 5, 10);
    [-1, 1].forEach((s) => {
      const trap = new THREE.Mesh(trapGeo, skinMat);
      trap.position.set(s * 0.11, 0.455, -0.015);
      trap.rotation.z = s * 1.15;
      torsoMeshGrp.add(trap);

      const lat = new THREE.Mesh(pecGeo, skinMat);
      lat.scale.set(0.95, 1.45, 0.55);
      lat.position.set(s * 0.115, 0.30, -0.098);
      torsoMeshGrp.add(lat);
    });

    // Slip / counter torso aura shell
    const torsoAura = new THREE.Mesh(torsoCoreGeo, bodyAuraMat);
    torsoAura.scale.set(1.26, 1.03, 0.79);
    torsoMeshGrp.add(torsoAura);

    // --- Neck & Sculpted Head ---
    const neckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.078, 0.125, 14),
      skinMat
    );
    neckMesh.position.y = 0.055;
    neckMesh.castShadow = true;
    neck.add(neckMesh);

    const headMeshGrp = new THREE.Group();
    head.add(headMeshGrp);

    const skullPts = [
      new THREE.Vector2(0.002, -0.03),
      new THREE.Vector2(0.064, -0.015),
      new THREE.Vector2(0.086, 0.035),
      new THREE.Vector2(0.098, 0.095),
      new THREE.Vector2(0.095, 0.155),
      new THREE.Vector2(0.066, 0.192),
      new THREE.Vector2(0.002, 0.205),
    ];
    const skull = new THREE.Mesh(new THREE.LatheGeometry(skullPts, 20), skinMat);
    skull.scale.set(0.94, 1.0, 1.05);
    skull.castShadow = true;
    headMeshGrp.add(skull);

    // Strong jaw / chin
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.068, 0.095), skinMat);
    jaw.position.set(0, 0.005, 0.048);
    jaw.rotation.x = 0.14;
    headMeshGrp.add(jaw);

    // Brow ridge & nose
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.024, 0.046), skinMat);
    brow.position.set(0, 0.106, 0.088);
    headMeshGrp.add(brow);
    const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.030, 4, 8), skinMat);
    nose.position.set(0, 0.072, 0.104);
    nose.rotation.x = 0.25;
    headMeshGrp.add(nose);

    // Eyes & ears
    const eyeGeo = new THREE.SphereGeometry(0.012, 8, 6);
    const pupilGeo = new THREE.SphereGeometry(0.007, 6, 6);
    [-1, 1].forEach((s) => {
      const eye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
      eye.position.set(s * 0.034, 0.088, 0.090);
      headMeshGrp.add(eye);
      const pupil = new THREE.Mesh(pupilGeo, eyeDarkMat);
      pupil.position.set(s * 0.034, 0.088, 0.099);
      headMeshGrp.add(pupil);

      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), skinMat);
      ear.scale.set(0.42, 1.0, 0.72);
      ear.position.set(s * 0.094, 0.078, -0.006);
      headMeshGrp.add(ear);
    });

    // Bright mouthguard peeking inside jaw
    const mouthguard = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.015, 0.026),
      mouthguardMat
    );
    mouthguard.position.set(0, 0.024, 0.091);
    headMeshGrp.add(mouthguard);

    // Archetype toggleable hair / beard / headband (zero alloc swaps!)
    const hairFade = new THREE.Mesh(
      new THREE.SphereGeometry(0.098, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hairFade.scale.set(0.95, 1.02, 1.08);
    hairFade.position.set(0, 0.106, -0.004);
    headMeshGrp.add(hairFade);

    const hairBuzz = new THREE.Mesh(
      new THREE.SphereGeometry(0.094, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.50),
      hairMat
    );
    hairBuzz.scale.set(0.96, 1.01, 1.06);
    hairBuzz.position.set(0, 0.112, -0.008);
    headMeshGrp.add(hairBuzz);

    const hairBraids = new THREE.Group();
    for (let i = -2; i <= 2; i++) {
      const braid = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.14, 4, 7), hairMat);
      braid.position.set(i * 0.026, 0.125, -0.036);
      braid.rotation.x = 1.25;
      hairBraids.add(braid);
    }
    hairBraids.add(hairFade.clone());
    headMeshGrp.add(hairBraids);

    const beardMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.118, 0.052, 0.088),
      hairMat
    );
    beardMesh.position.set(0, 0.004, 0.052);
    headMeshGrp.add(beardMesh);

    const headband = new THREE.Mesh(
      new THREE.TorusGeometry(0.095, 0.014, 8, 24),
      bandMat
    );
    headband.rotation.x = Math.PI / 2 - 0.08;
    headband.scale.set(0.98, 1.08, 1.0);
    headband.position.set(0, 0.128, 0.0);
    headMeshGrp.add(headband);

    const headbandTrim = new THREE.Mesh(
      new THREE.TorusGeometry(0.097, 0.005, 6, 24),
      trimMat
    );
    headbandTrim.rotation.copy(headband.rotation);
    headbandTrim.scale.copy(headband.scale);
    headbandTrim.position.set(0, 0.128, 0.0);
    headMeshGrp.add(headbandTrim);

    // --- Pelvis Satin Trunks ---
    const trunksPelvisGrp = new THREE.Group();
    pelvis.add(trunksPelvisGrp);

    const waistband = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184, 0.180, 0.095, 22),
      secondaryMat
    );
    waistband.scale.set(1.12, 1.0, 0.78);
    waistband.position.y = 0.068;
    waistband.castShadow = true;
    trunksPelvisGrp.add(waistband);

    const beltPatch = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.068, 0.022),
      trimMat
    );
    beltPatch.position.set(0, 0.068, 0.140);
    trunksPelvisGrp.add(beltPatch);

    const hipShellPts = [
      new THREE.Vector2(0.002, -0.105),
      new THREE.Vector2(0.178, -0.095),
      new THREE.Vector2(0.194, -0.02),
      new THREE.Vector2(0.182, 0.04),
      new THREE.Vector2(0.002, 0.045),
    ];
    const hipShell = new THREE.Mesh(new THREE.LatheGeometry(hipShellPts, 22), trunkMat);
    hipShell.scale.set(1.13, 1.0, 0.82);
    hipShell.castShadow = true;
    trunksPelvisGrp.add(hipShell);

    // --- Arms Builder (shoulder → upperArm → forearm → glove) ---
    function buildArm(s) {
      const shoulder = new THREE.Group();
      shoulder.position.set(s * 0.250, 0.44, 0.005);
      shoulder.rotation.order = 'YXZ';
      torso.add(shoulder);

      const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.086, 16, 12), skinMat);
      deltoid.scale.set(1.06, 1.02, 0.96);
      deltoid.castShadow = true;
      shoulder.add(deltoid);

      const upperArm = new THREE.Group();
      upperArm.rotation.order = 'YXZ';
      shoulder.add(upperArm);

      const upperArmMeshGrp = new THREE.Group();
      upperArm.add(upperArmMeshGrp);

      const biShaft = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.056, 0.19, 8, 14),
        skinMat
      );
      biShaft.position.y = -0.15;
      biShaft.castShadow = true;
      upperArmMeshGrp.add(biShaft);

      const bicepPeak = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), skinMat);
      bicepPeak.scale.set(0.92, 1.38, 1.08);
      bicepPeak.position.set(0, -0.145, 0.024);
      upperArmMeshGrp.add(bicepPeak);

      const forearm = new THREE.Group();
      forearm.position.set(0, -BASE_UPPER_ARM_LEN, 0);
      forearm.rotation.order = 'YXZ';
      upperArm.add(forearm);

      const forearmMeshGrp = new THREE.Group();
      forearm.add(forearmMeshGrp);

      const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.049, 10, 8), skinMat);
      forearmMeshGrp.add(elbowCap);

      const foreShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.050, 0.036, 0.21, 14),
        skinMat
      );
      foreShaft.position.y = -0.105;
      foreShaft.castShadow = true;
      forearmMeshGrp.add(foreShaft);

      // Crisp white wrist tape
      const wristTape = new THREE.Mesh(
        new THREE.CylinderGeometry(0.044, 0.041, 0.075, 14),
        tapeMat
      );
      wristTape.position.y = -0.228;
      forearmMeshGrp.add(wristTape);

      const glove = new THREE.Group();
      glove.position.set(0, -BASE_FOREARM_LEN, 0);
      glove.rotation.order = 'YXZ';
      forearm.add(glove);

      const gloveMeshGrp = new THREE.Group();
      glove.add(gloveMeshGrp);

      // Stitched oversized pro leather boxing glove
      const cuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.047, 0.088, 16),
        gloveMat
      );
      cuff.position.y = 0.008;
      cuff.castShadow = true;
      gloveMeshGrp.add(cuff);

      const cuffTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.049, 0.007, 6, 18),
        trimMat
      );
      cuffTrim.rotation.x = Math.PI / 2;
      cuffTrim.position.y = 0.046;
      gloveMeshGrp.add(cuffTrim);

      const lacePatch = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.068, 0.012),
        tapeMat
      );
      lacePatch.position.set(-s * 0.032, 0.004, -0.025);
      lacePatch.rotation.y = s * 0.9;
      gloveMeshGrp.add(lacePatch);

      const fist = new THREE.Mesh(new THREE.SphereGeometry(0.086, 20, 16), gloveMat);
      fist.scale.set(0.92, 1.18, 1.05);
      fist.position.set(0, -0.068, 0.015);
      fist.castShadow = true;
      gloveMeshGrp.add(fist);

      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), gloveMat);
      knuckle.scale.set(1.06, 0.65, 0.72);
      knuckle.position.set(0, -0.118, 0.032);
      gloveMeshGrp.add(knuckle);

      // Inner-side thumb lobe (-s puts thumb toward body centerline)
      const thumb = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.025, 0.048, 6, 10),
        gloveMat
      );
      thumb.position.set(-s * 0.068, -0.056, 0.042);
      thumb.rotation.set(0.28, 0, s * 0.34);
      gloveMeshGrp.add(thumb);

      // Golden Adrenaline aura shell + wrist ring
      const auraShell = new THREE.Mesh(
        new THREE.SphereGeometry(0.106, 16, 12),
        gloveAuraMat
      );
      auraShell.scale.set(1.02, 1.24, 1.12);
      auraShell.position.set(0, -0.072, 0.018);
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
        auraRing,
      };
    }

    const armL = buildArm(1);
    const armR = buildArm(-1);

    // --- Legs Builder (hip → thigh → shin → high-top boot) ---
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

      // Flared satin trunk leg short
      const shortPts = [
        new THREE.Vector2(0.098, -0.22),
        new THREE.Vector2(0.118, -0.10),
        new THREE.Vector2(0.124, 0.04),
      ];
      const trunkLeg = new THREE.Mesh(new THREE.LatheGeometry(shortPts, 16), trunkMat);
      trunkLeg.scale.set(1.02, 1.0, 1.06);
      trunkLeg.castShadow = true;
      thighMeshGrp.add(trunkLeg);

      const sideStripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.245, 0.088),
        secondaryMat
      );
      sideStripe.position.set(s * 0.108, -0.09, 0);
      thighMeshGrp.add(sideStripe);

      const hemTrim = new THREE.Mesh(
        new THREE.TorusGeometry(0.102, 0.010, 6, 18),
        trimMat
      );
      hemTrim.rotation.x = Math.PI / 2;
      hemTrim.position.y = -0.218;
      thighMeshGrp.add(hemTrim);

      const quad = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.076, 0.34, 8, 14),
        skinMat
      );
      quad.position.y = -0.225;
      quad.castShadow = true;
      thighMeshGrp.add(quad);

      const shin = new THREE.Group();
      shin.position.set(0, -BASE_THIGH_LEN, 0);
      shin.rotation.order = 'YXZ';
      thigh.add(shin);

      const shinMeshGrp = new THREE.Group();
      shin.add(shinMeshGrp);

      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.066, 12, 10), skinMat);
      shinMeshGrp.add(knee);

      const calfPts = [
        new THREE.Vector2(0.044, -0.40),
        new THREE.Vector2(0.052, -0.26),
        new THREE.Vector2(0.068, -0.14),
        new THREE.Vector2(0.065, 0.02),
      ];
      const calf = new THREE.Mesh(new THREE.LatheGeometry(calfPts, 14), skinMat);
      calf.castShadow = true;
      shinMeshGrp.add(calf);

      const boot = new THREE.Group();
      boot.position.set(0, -BASE_SHIN_LEN, 0);
      boot.rotation.order = 'YXZ';
      shin.add(boot);

      // High-top boxing boot (bottom of sole exactly at y = -0.080)
      const ankleCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.050, 0.046, 0.165, 14),
        bootMat
      );
      ankleCuff.position.y = 0.058;
      ankleCuff.castShadow = true;
      boot.add(ankleCuff);

      const bootCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.050, 0.008, 6, 16),
        bootAccentMat
      );
      bootCollar.rotation.x = Math.PI / 2;
      bootCollar.position.y = 0.138;
      boot.add(bootCollar);

      const laceStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, 0.155, 0.012),
        tapeMat
      );
      laceStrip.position.set(0, 0.045, 0.049);
      boot.add(laceStrip);

      const footBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.088, 0.064, 0.178),
        bootMat
      );
      footBody.position.set(0, -0.032, 0.036);
      footBody.castShadow = true;
      boot.add(footBody);

      const toeCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.046, 12, 8),
        bootAccentMat
      );
      toeCap.scale.set(0.95, 0.68, 1.25);
      toeCap.position.set(0, -0.038, 0.118);
      boot.add(toeCap);

      // Sole plate: center -0.072, half-height 0.008 → exact bottom -0.080!
      const sole = new THREE.Mesh(
        new THREE.BoxGeometry(0.092, 0.016, 0.228),
        tapeMat
      );
      sole.position.set(0, -0.072, 0.048);
      boot.add(sole);

      return { hip, thigh, shin, boot, thighMeshGrp, shinMeshGrp };
    }

    const legL = buildLeg(1);
    const legR = buildLeg(-1);

    const rig = {
      root,
      side,
      archetypeId,
      kitId,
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
      },
      pose: {
        initialized: false,
        prevX: side * 1.15,
        moveSpeed: 0,
        hitFlashSm: 0,
        slipFlash: 0,
        adrenSm: 0,
        kdLeanSign: 1,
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

    // Copy pre-allocated kit colors (zero allocations!)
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

    // Hair / beard / headband visibility toggles
    rig.parts.hairFade.visible = arch.hair === 'fade';
    rig.parts.hairBuzz.visible = arch.hair === 'buzz' || arch.hair === 'cropped';
    rig.parts.hairBraids.visible = arch.hair === 'braids';
    rig.parts.beardMesh.visible = arch.beard;
    rig.parts.headband.visible = arch.headband;
    rig.parts.headbandTrim.visible = arch.headband && arch.headbandDouble;

    // Update exact limb lengths & mesh scales without bone shear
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
      arm.shoulder.position.set(s * arch.shoulderX, 0.44 * arch.heightScale, 0.005);
      arm.deltoid.scale.set(1.06 * arch.armBulk, 1.02 * arch.armBulk, 0.96 * arch.armBulk);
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
  // 7. PROCEDURAL BOXING ANIMATION ENGINE (updateBoxerPose)
  // =========================================================================

  function dampJoint(obj, rx, ry, rz, lambda, dt) {
    obj.rotation.x = damp(obj.rotation.x, rx, lambda, dt);
    obj.rotation.y = damp(obj.rotation.y, ry, lambda, dt);
    obj.rotation.z = damp(obj.rotation.z, rz, lambda, dt);
  }

  function updateBoxerPose(rig, fState, dt, nowSec) {
    const j = rig.joints;
    const d = rig.dims;
    const p = rig.pose;
    const safeDt = clamp(dt, 0, 0.05);

    const x = fState.x ?? 0;
    const facing = fState.facing === 1 ? 1 : fState.facing === -1 ? -1 : -rig.side;
    const open = -facing; // P1(+1): -1 (chest faces +Z cam), P2(-1): +1 (chest faces +Z cam)
    const leadKey = facing === 1 ? 'L' : 'R';
    const rearKey = facing === 1 ? 'R' : 'L';
    const leadS = leadKey === 'L' ? 1 : -1;
    const rearS = rearKey === 'L' ? 1 : -1;

    // Velocity estimate for stepping footwork (zero GC)
    const instSpeed = p.initialized && safeDt > 0.0001 ? Math.abs(x - p.prevX) / safeDt : 0;
    p.prevX = x;
    p.initialized = true;
    p.moveSpeed = damp(p.moveSpeed, clamp(instSpeed, 0, 5), 10, safeDt);

    j.root.position.set(x, 0, 0);
    j.root.rotation.y = facing === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;

    const action = fState.action || 'idle';
    const dur = Math.max(0.06, fState.actionDur || 0.32);
    const t = clamp((fState.actionTime || 0) / dur, 0, 1);
    const hpRatio = clamp((fState.hp ?? 100) / Math.max(1, fState.maxHp ?? 100), 0, 1);
    const staminaRatio = clamp((fState.stamina ?? 100) / 100, 0, 1);
    const lowStam = clamp((0.35 - staminaRatio) / 0.35, 0, 1);
    const rockedAmt = typeof fState.rocked === 'number'
      ? clamp(fState.rocked, 0, 1)
      : fState.rocked ? 1 : 0;
    const isKd = !!fState.knockedDown || action === 'knockdown' || action === 'ko';
    const kdP = clamp(fState.kdProgress ?? 0, 0, 1);
    const bobRate = 6.2 + (1 - staminaRatio) * 1.4;
    const bob = Math.sin(nowSec * bobRate + p.bobPhase);
    const bob2 = Math.cos(nowSec * bobRate * 0.5 + p.bobPhase);
    const stepPhase = nowSec * (8.8 + p.moveSpeed * 2.1) + p.bobPhase;
    const moveAmt = clamp(p.moveSpeed / 2.2, 0, 1);
    const breath = Math.sin(nowSec * (2.8 + lowStam * 3.8) + p.bobPhase) * (0.010 + lowStam * 0.022);

    // Default target angles (peek-a-boo boxing guard, cheekbone-locked gloves)
    let pelRX = 0.05;
    let pelRY = open * 0.27;
    let pelRZ = 0;
    let pelZ = 0;
    let pelDrop = 0.04 + Math.max(0, -bob) * 0.018;

    let torRX = 0.10 + lowStam * 0.10 + breath * 1.6;
    let torRY = 0;
    let torRZ = bob2 * 0.025;

    let neckRX = 0.04;
    let neckRY = 0;
    let headRX = -0.06;
    let headRY = -(pelRY + torRY); // lock gaze directly on opponent
    let headRZ = 0;

    // Lead & rear arms default to tight peek-a-boo guard
    let lUAX = -1.10, lUAY = -leadS * 0.24, lUAZ = leadS * 0.09, lFAX = -1.94, lFAY = 0, lFAZ = -leadS * 0.20, lShZ = 0.005;
    let rUAX = -1.06, rUAY = -rearS * 0.26, rUAZ = rearS * 0.10, rFAX = -1.98, rFAY = 0, rFAZ = -rearS * 0.22, rShZ = 0.005;

    // Athletic split boxing stance legs (planted flat on canvas!)
    const stride = Math.sin(stepPhase) * 0.20 * moveAmt;
    let legLTX = -0.20 - stride * 0.8 + (leadKey === 'L' ? -0.14 : 0.12);
    let legLSK = 0.36 + Math.max(0, stride) * 0.35;
    let legRTX = -0.20 + stride * 0.8 + (leadKey === 'R' ? -0.14 : 0.12);
    let legRSK = 0.36 + Math.max(0, -stride) * 0.35;
    let bootLBias = 0;
    let bootRBias = 0;

    let snapLambda = 20;

    // --- State Pose Drivers ---
    if (isKd) {
      // Dramatic backward fall (0→0.46) + twitching breath (0.46→0.66) + struggling push-up (0.66→1)
      snapLambda = 16;
      const fall = smoothstep(0.08, 0.46, kdP);
      const bounce = kdP > 0.43 && kdP < 0.56 ? Math.sin(((kdP - 0.43) / 0.13) * Math.PI) * 0.06 : 0;
      const rise = smoothstep(0.66, 1.0, kdP);
      const lieAmt = fall * (1 - rise);

      pelRX = -Math.PI * 0.5 * lieAmt + (kdP < 0.14 ? -0.35 * (kdP / 0.14) : 0) + rise * (1 - smoothstep(0.86, 1.0, kdP)) * 0.45;
      pelRY = lerp(open * 0.25, open * 0.08, lieAmt);
      pelRZ = Math.sin(nowSec * 6.0) * 0.05 * rise * (1 - smoothstep(0.9, 1.0, kdP));

      // Keep downed head from clipping past ropes
      const backReach = Math.max(0, Math.abs(x) + 1.50 - 3.60);
      pelZ = (x * facing < 0 ? Math.min(0.85, backReach) : 0) * lieAmt;

      torRX = -0.05 * lieAmt + (1 - fall) * -0.28 + rise * 0.35;
      torRY = Math.sin(nowSec * 1.9) * 0.09 * lieAmt;
      headRX = -0.22 * (1 - fall) + Math.sin(nowSec * 2.4) * 0.06 * lieAmt;
      headRY = Math.sin(nowSec * 3.1) * 0.28 * lieAmt;

      // Flail arms wide on canvas, then brace for push-up
      lUAX = lerp(-0.35, -1.25, lieAmt) + rise * -0.45;
      lUAZ = lerp(leadS * 1.08, leadS * 0.92, lieAmt);
      lFAX = lerp(-0.45, -1.35, rise);
      rUAX = lerp(-0.32, -1.18, lieAmt) + rise * -0.45;
      rUAZ = lerp(rearS * 1.05, rearS * 0.88, lieAmt);
      rFAX = lerp(-0.55, -1.35, rise);

      legLTX = lerp(-0.18, -0.58, lieAmt);
      legLSK = lerp(0.32, 0.92, lieAmt);
      legRTX = lerp(-0.08, -0.18, lieAmt);
      legRSK = lerp(0.22, 0.28, lieAmt);

      // Analytical height blended cleanly to floor back-rest height
      const standingY = Math.max(
        d.thighLen * Math.cos(legLTX) + d.shinLen * Math.cos(legLTX + legLSK),
        d.thighLen * Math.cos(legRTX) + d.shinLen * Math.cos(legRTX + legRSK)
      ) + d.ankleToSole + 0.05;
      j.pelvis.position.y = lerp(standingY, 0.145 + bounce, lieAmt);
    } else {
      // Standing combat & presentation poses
      if (action === 'victory') {
        const pump = Math.sin(nowSec * 7.2) * 0.5 + 0.5;
        pelDrop = 0.01;
        torRX = -0.15;
        headRX = -0.22;
        headRY = Math.sin(nowSec * 2.1) * 0.18;
        lUAX = -2.74 - pump * 0.28; lUAY = 0; lUAZ = leadS * 0.44; lFAX = -0.26 + pump * 0.18; lFAZ = 0;
        rUAX = -2.70 - (1 - pump) * 0.28; rUAY = 0; rUAZ = rearS * 0.44; rFAX = -0.26 + (1 - pump) * 0.18; rFAZ = 0;
        legLTX = -0.12; legLSK = 0.22; legRTX = -0.12; legRSK = 0.22;
        snapLambda = 10;
      } else if (action === 'jab') {
        // Snappy lead-hand straight with corkscrew pronation
        const ext = t < 0.28 ? easeOutCubic(t / 0.28) : t < 0.44 ? 1.0 : 1 - easeInOutQuad((t - 0.44) / 0.56);
        snapLambda = 34;
        pelZ = 0.14 * ext;
        torRY = -leadS * 0.36 * ext;
        torRX = 0.14 + 0.08 * ext;
        headRX = 0.14 * ext;
        headRY = -(pelRY + torRY) * 0.9;
        lShZ = 0.005 + 0.095 * ext;
        lUAX = lerp(-1.10, -1.58, ext);
        lUAY = lerp(-leadS * 0.24, -leadS * 0.06, ext);
        lUAZ = lerp(leadS * 0.09, leadS * 0.06, ext);
        lFAX = lerp(-1.94, -0.09, ext);
        lFAY = -leadS * 1.45 * ext;
        lFAZ = lerp(-leadS * 0.20, 0, ext);
        // Rear glove locked tightly on chin
        rUAX = -1.16; rFAX = -2.02;
      } else if (action === 'cross') {
        // Explosive rear-hand power straight + full torso torque + back-foot pivot
        const ext = t < 0.30 ? easeOutCubic(t / 0.30) : t < 0.48 ? 1.0 : 1 - easeInOutQuad((t - 0.48) / 0.52);
        snapLambda = 32;
        pelZ = 0.18 * ext;
        pelRY = open * 0.27 - rearS * 0.26 * ext;
        torRY = -rearS * 0.58 * ext;
        torRX = 0.16 + 0.12 * ext;
        headRX = 0.14 * ext;
        headRY = -(pelRY + torRY) * 0.92;
        rShZ = 0.005 + 0.115 * ext;
        rUAX = lerp(-1.06, -1.57, ext);
        rUAY = lerp(-rearS * 0.26, -rearS * 0.05, ext);
        rUAZ = lerp(rearS * 0.10, rearS * 0.05, ext);
        rFAX = lerp(-1.98, -0.08, ext);
        rFAY = -rearS * 1.52 * ext;
        rFAZ = lerp(-rearS * 0.22, 0, ext);
        // Opposite glove pulls tight covering jaw
        lUAX = -0.92; lFAX = -1.86;
        // Back boot heel pivot
        if (rearKey === 'R') bootRBias = 0.36 * ext;
        else bootLBias = 0.36 * ext;
      } else if (action === 'hook' || action === 'leadHook' || action === 'rearHook') {
        const useRear = action === 'rearHook';
        const s = useRear ? rearS : leadS;
        const wind = t < 0.26 ? easeOutCubic(t / 0.26) : 1 - smoothstep(0.26, 0.42, t);
        const whip = t >= 0.22 ? (t < 0.56 ? easeOutCubic((t - 0.22) / 0.34) : 1 - easeInOutQuad((t - 0.56) / 0.44)) : 0;
        const active = Math.max(wind * 0.65, whip);
        snapLambda = 30;
        pelDrop = 0.08 + active * 0.06;
        pelZ = 0.08 * whip;
        torRY = s * 0.36 * wind - s * 0.62 * whip;
        torRZ = -s * 0.16 * whip;
        headRY = -(pelRY + torRY) * 0.85;

        const uax = lerp(-1.08, -0.06, active);
        const uay = lerp(-s * 0.24, s * 0.42 * wind - s * 1.32 * whip, active);
        const uaz = lerp(s * 0.09, s * 1.48, active);
        const fax = lerp(-1.94, -1.55, active);
        const faz = lerp(-s * 0.20, 0, active);

        if (useRear) {
          rUAX = uax; rUAY = uay; rUAZ = uaz; rFAX = fax; rFAZ = faz;
          lUAX = -1.16; lFAX = -2.02;
        } else {
          lUAX = uax; lUAY = uay; lUAZ = uaz; lFAX = fax; lFAZ = faz;
          rUAX = -1.16; rFAX = -2.02;
        }
      } else if (action === 'uppercut' || action === 'rearUppercut') {
        const useRear = action !== 'uppercut' ? true : false;
        const s = useRear ? rearS : leadS;
        const dip = t < 0.32 ? easeOutCubic(t / 0.32) : 1 - smoothstep(0.32, 0.52, t);
        const rise = t >= 0.28 ? (t < 0.60 ? easeOutCubic((t - 0.28) / 0.32) : 1 - easeInOutQuad((t - 0.60) / 0.40)) : 0;
        snapLambda = 30;
        pelDrop = 0.04 + dip * 0.19 - rise * 0.05;
        pelZ = 0.12 * rise;
        torRX = 0.10 + dip * 0.28 - rise * 0.24;
        torRY = s * 0.34 * dip - s * 0.44 * rise;
        headRY = -(pelRY + torRY) * 0.85;

        const uax = lerp(lerp(-1.08, -0.22, dip), -1.66, rise);
        const uay = lerp(s * 0.18 * dip, -s * 0.10, rise);
        const uaz = lerp(s * 0.22 * dip, s * 0.07, rise);
        const fax = lerp(lerp(-1.94, -1.32, dip), -1.16, rise);
        const fay = s * 1.48 * rise;

        if (useRear) {
          rUAX = uax; rUAY = uay; rUAZ = uaz; rFAX = fax; rFAY = fay;
        } else {
          lUAX = uax; lUAY = uay; lUAZ = uaz; lFAX = fax; lFAY = fay;
        }
      } else if (action === 'block') {
        // Tight high-shell shield locking forearms across nose & ribs
        snapLambda = 26;
        pelDrop = 0.09;
        torRX = 0.22;
        headRX = 0.16;
        lUAX = -1.26; lUAY = -leadS * 0.42; lUAZ = leadS * 0.06; lFAX = -2.02; lFAZ = -leadS * 0.32;
        rUAX = -1.26; rUAY = -rearS * 0.42; rUAZ = rearS * 0.06; rFAX = -2.02; rFAZ = -rearS * 0.32;
      } else if (action === 'slip') {
        // Crisp off-centerline weave + ghost flash trigger
        const sl = Math.sin(t * Math.PI);
        snapLambda = 28;
        pelDrop = 0.18 * sl;
        torRX = 0.26 * sl;
        torRZ = -open * 0.46 * sl;
        torRY = open * 0.34 * sl;
        headRZ = open * 0.20 * sl;
        headRY = -(pelRY + torRY) * 0.9;
        p.slipFlash = Math.max(p.slipFlash, sl);
      } else if (action === 'hit' || action === 'hitstun' || action === 'guard_break') {
        // Crisp head-snap & torso recoil
        const kick = 1 - easeInOutQuad(t);
        snapLambda = 32;
        pelZ = -0.14 * kick;
        torRX = -0.26 * kick;
        torRY = -open * 0.22 * kick;
        neckRX = -0.28 * kick;
        headRX = -0.44 * kick;
        headRY = open * 0.52 * kick;
        lUAX = -0.78; lFAX = -1.48;
        rUAX = -0.74; rFAX = -1.42;
      }

      // Overlay dizzy arms-low wobble when rocked!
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
        pelDrop += 0.05 * ra;
      }

      // Apply exact grounded pelvis height from thigh + shin cosines
      const leftDrop = d.thighLen * Math.cos(legLTX) + d.shinLen * Math.cos(legLTX + legLSK);
      const rightDrop = d.thighLen * Math.cos(legRTX) + d.shinLen * Math.cos(legRTX + legRSK);
      const groundY = Math.max(leftDrop, rightDrop) + d.ankleToSole + 0.05 - pelDrop * 0.45;
      j.pelvis.position.y = damp(j.pelvis.position.y, Math.max(0.70, groundY), 18, safeDt);
      if (moveAmt > 0.1) j.pelvis.position.y += Math.abs(Math.sin(stepPhase)) * 0.025 * moveAmt;
    }

    // Smooth joint integration
    j.pelvis.position.z = damp(j.pelvis.position.z, pelZ, snapLambda, safeDt);
    dampJoint(j.pelvis, pelRX, pelRY, pelRZ, snapLambda, safeDt);
    dampJoint(j.torso, torRX, torRY, torRZ, snapLambda, safeDt);
    dampJoint(j.neck, neckRX, neckRY, 0, snapLambda, safeDt);
    dampJoint(j.head, headRX, headRY, headRZ, snapLambda, safeDt);

    // Shoulder thrust shifts along +Z
    const lSh = leadKey === 'L' ? j.shoulderL : j.shoulderR;
    const rSh = rearKey === 'L' ? j.shoulderL : j.shoulderR;
    const lUA = leadKey === 'L' ? j.upperArmL : j.upperArmR;
    const rUA = rearKey === 'L' ? j.upperArmL : j.upperArmR;
    const lFA = leadKey === 'L' ? j.forearmL : j.forearmR;
    const rFA = rearKey === 'L' ? j.forearmL : j.forearmR;

    lSh.position.z = damp(lSh.position.z, lShZ, 26, safeDt);
    rSh.position.z = damp(rSh.position.z, rShZ, 26, safeDt);
    dampJoint(lUA, lUAX, lUAY, lUAZ, snapLambda, safeDt);
    dampJoint(lFA, lFAX, lFAY, lFAZ, snapLambda, safeDt);
    dampJoint(rUA, rUAX, rUAY, rUAZ, snapLambda, safeDt);
    dampJoint(rFA, rFAX, rFAY, rFAZ, snapLambda, safeDt);

    // Legs & counter-angled flat soles
    dampJoint(j.thighL, legLTX, 0, 0.04, 18, safeDt);
    dampJoint(j.shinL, legLSK, 0, 0, 18, safeDt);
    dampJoint(j.bootL, -(j.thighL.rotation.x + j.shinL.rotation.x) + bootLBias, 0, 0, 22, safeDt);

    dampJoint(j.thighR, legRTX, 0, -0.04, 18, safeDt);
    dampJoint(j.shinR, legRSK, 0, 0, 18, safeDt);
    dampJoint(j.bootR, -(j.thighR.rotation.x + j.shinR.rotation.x) + bootRBias, 0, 0, 22, safeDt);

    // Subtle chest heave breathing (stronger at low stamina)
    rig.parts.torsoMeshGrp.scale.z = ARCHETYPES[rig.archetypeId].torsoDepth * (1 + breath);

    // --- Hit Flash, Slip Flash & Adrenaline / Counter Glove Aura ---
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

    // Subtle critical HP head tilt & slump cue
    if (hpRatio < 0.25 && !isKd && action === 'idle') {
      j.torso.rotation.x += 0.07;
    }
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
      rings.push({ mesh, mat, life: 0, maxLife: 0.28, maxScale: 3.4 });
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
      r.maxLife = isKd ? 0.38 : isCounter ? 0.30 : 0.22;
      r.life = r.maxLife;
      r.maxScale = isKd ? 4.8 : isCounter ? 3.8 : isBlock ? 2.1 : 2.8;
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
      r.mesh.scale.setScalar(0.35 + easeOutCubic(p) * r.maxScale);
      r.mat.opacity = (1 - p) * 0.92;
      if (camera) r.mesh.quaternion.copy(camera.quaternion);
    }
  }

  // =========================================================================
  // 9. DYNAMIC BROADCAST / KO CAMERA & HITSTOP
  // =========================================================================

  function createCameraState() {
    return {
      pos: new THREE.Vector3(0, 2.05, 6.4),
      look: new THREE.Vector3(0, 1.25, 0),
      targetPos: new THREE.Vector3(0, 2.05, 6.4),
      targetLook: new THREE.Vector3(0, 1.25, 0),
      fov: 42,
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
    let targetFov = 42;
    let targetRoll = 0;

    if (mode === 'menu' || mode === 'lobby') {
      // Sweeping low hero orbit around the live championship face-off
      camState.koOrbitTimer = 0;
      const ang = Math.sin(nowSec * 0.24) * 0.62;
      const rad = 4.95 + Math.cos(nowSec * 0.18) * 0.35;
      camState.targetPos.set(Math.sin(ang) * rad, 1.72 + Math.sin(nowSec * 0.32) * 0.18, Math.cos(ang) * rad);
      camState.targetLook.set(midX, 1.26, 0);
      targetFov = 40;
    } else if (mode === 'knockdown' || mode === 'ko') {
      // Dramatic slow-mo whip-orbit around the downed fighter
      camState.koOrbitTimer += safeDt;
      const downed = (p1 && p1.knockedDown) ? p1 : (p2 && p2.knockedDown) ? p2 : p2;
      const focusX = downed ? downed.x : midX;
      const whip = easeOutCubic(clamp(camState.koOrbitTimer / 1.4, 0, 1));
      const ang = -0.35 + whip * 1.15 + camState.koOrbitTimer * 0.28;
      const rad = lerp(4.6, 3.05, whip);
      camState.targetPos.set(
        focusX + Math.sin(ang) * rad,
        lerp(1.9, 1.18 + Math.sin(nowSec * 0.8) * 0.12, whip),
        Math.cos(ang) * rad
      );
      camState.targetLook.set(focusX, 0.55, 0);
      targetFov = mode === 'ko' ? 36 : 38;
      targetRoll = Math.sin(ang) * 0.075;
    } else if (mode === 'victory') {
      camState.koOrbitTimer += safeDt;
      const winner = (p1 && (p1.hp ?? 1) >= (p2 ? p2.hp ?? 0 : 0)) ? p1 : p2;
      const focusX = winner ? winner.x : midX;
      const ang = camState.koOrbitTimer * 0.42;
      camState.targetPos.set(focusX + Math.sin(ang) * 3.85, 1.38 + Math.sin(nowSec * 0.5) * 0.15, Math.cos(ang) * 3.85);
      camState.targetLook.set(focusX, 1.48, 0);
      targetFov = 39;
    } else {
      // Dynamic broadcast fight camera (zooms in pocket, angles dramatically near ropes)
      camState.koOrbitTimer = 0;
      const dist = clamp(3.95 + sep * 0.72, 4.45, 7.10);
      const ropePush = Math.sign(midX) * Math.max(0, Math.abs(midX) - 1.35) * 0.52;
      const camX = clamp(midX * 0.84 - ropePush * 0.35, -3.4, 3.4);
      const camY = clamp(1.78 + (dist - 4.45) * 0.17, 1.78, 2.30);

      camState.targetPos.set(camX, camY, dist);
      camState.targetLook.set(midX * 0.96, 1.24, 0);
      targetFov = clamp(37 + sep * 1.45, 37.5, 44.5);
    }

    const followLambda = mode === 'knockdown' || mode === 'ko' ? 5.2 : 7.5;
    camState.pos.x = damp(camState.pos.x, camState.targetPos.x, followLambda, safeDt);
    camState.pos.y = damp(camState.pos.y, camState.targetPos.y, followLambda, safeDt);
    camState.pos.z = damp(camState.pos.z, camState.targetPos.z, followLambda, safeDt);

    camState.look.x = damp(camState.look.x, camState.targetLook.x, 9.5, safeDt);
    camState.look.y = damp(camState.look.y, camState.targetLook.y, 9.5, safeDt);
    camState.look.z = damp(camState.look.z, camState.targetLook.z, 9.5, safeDt);

    camState.fov = damp(camState.fov, targetFov, 6.0, safeDt);
    camState.dutchRoll = damp(camState.dutchRoll, targetRoll, 4.5, safeDt);

    // Directional trauma shake (squared falloff)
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
