// Nhà Tập Thể: Khu B — Tầng 3 & Tầng 4 (Full Psychological Horror Expansion)
(function(global) {
  "use strict";

  const TEX_DATA = global.__TEX_DATA || {};
  const audio = new global.HorrorAudio();

  // ---------------- DOM Refs ----------------
  const canvasWrap = document.getElementById("canvas-wrap");
  const titleOverlay = document.getElementById("title-overlay");
  const endOverlay = document.getElementById("end-overlay");
  const caughtOverlay = document.getElementById("caught-overlay");
  const btnPlay = document.getElementById("btn-play");
  const btnReplay = document.getElementById("btn-replay");
  const btnRetry = document.getElementById("btn-retry");
  const hud = document.getElementById("hud");
  const objText = document.getElementById("obj-text");
  const interactPrompt = document.getElementById("interact-prompt");
  const subtitleBox = document.getElementById("subtitle-box");
  const reticle = document.getElementById("reticle");
  const journalOverlay = document.getElementById("journal-overlay");
  const journalList = document.getElementById("journal-list");
  const dreadVignette = document.getElementById("dread-vignette");
  const vhsGlitch = document.getElementById("vhs-glitch");
  const chromaPulse = document.getElementById("chroma-pulse");
  const hudClock = document.getElementById("hud-clock");
  const hidingBanner = document.getElementById("hiding-banner");
  const endStats = document.getElementById("end-stats");
  const batteryFill = document.getElementById("battery-fill");
  const floorBadge = document.getElementById("floor-badge");
  const btnContinue = document.getElementById("btn-continue");
  const bestTimeNormalBadge = document.getElementById("best-time-normal");
  const bestTimeNightmareBadge = document.getElementById("best-time-nightmare");
  const btnModeNormal = document.getElementById("btn-mode-normal");
  const btnModeNightmare = document.getElementById("btn-mode-nightmare");
  const btnLangTitle = document.getElementById("btn-lang-title");
  const btnLangPause = document.getElementById("btn-lang-pause");
  const btnReviveAd = document.getElementById("btn-revive-ad");
  const btnRestartCaught = document.getElementById("btn-restart-caught");
  const pauseOverlay = document.getElementById("pause-overlay");
  const btnPauseHud = document.getElementById("btn-pause-hud");
  const btnResume = document.getElementById("btn-resume");
  const btnRestartPause = document.getElementById("btn-restart-pause");
  const btnMuteHud = document.getElementById("btn-mute-hud");
  const btnMuteTitle = document.getElementById("btn-mute-title");
  const btnMutePause = document.getElementById("btn-mute-pause");
  const btnNotesHud = document.getElementById("btn-notes-hud");
  const btnCloseJournal = document.getElementById("btn-close-journal");
  const graceBanner = document.getElementById("grace-banner");
  const mobileControls = document.getElementById("mobile-controls");
  const stickZone = document.getElementById("touch-stick-zone");
  const stickKnob = document.getElementById("touch-stick-knob");
  const btnTouchInteract = document.getElementById("btn-touch-interact");
  const btnTouchFlash = document.getElementById("btn-touch-flash");
  const btnTouchHide = document.getElementById("btn-touch-hide");
  const btnTouchSprint = document.getElementById("btn-touch-sprint");

  const CG = global.CGBridge || {
    isAdActive: () => false,
    setAudioHooks: () => {},
    setPauseHooks: () => {},
    gameplayStart: () => {},
    gameplayStop: () => {},
    happytime: () => {},
    requestRewardedAd: (onReward) => { if (onReward) onReward(); },
    requestMidgameAd: (onDone) => { if (onDone) onDone(); },
  };

  function isTouchMode() {
    return (
      window.innerWidth <= 900 ||
      ("ontouchstart" in window) ||
      (navigator.maxTouchPoints > 0) ||
      (window.matchMedia && window.matchMedia("(pointer: coarse)").matches)
    );
  }

  // Touch / mobile device: keyboard hints are hidden and replaced by touch hints.
  function isTouchHintDevice() {
    try {
      const coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
      const hasTouch = ("ontouchstart" in window) || (navigator.maxTouchPoints > 0);
      return coarse || hasTouch || window.innerWidth <= 900;
    } catch (_) {
      return window.innerWidth <= 900;
    }
  }
  let touchHintDevice = isTouchHintDevice();
  function syncTouchDeviceClass() {
    touchHintDevice = isTouchHintDevice();
    if (document.body) document.body.classList.toggle("touch-device", touchHintDevice);
  }
  syncTouchDeviceClass();
  window.addEventListener("resize", () => {
    const prev = touchHintDevice;
    syncTouchDeviceClass();
    if (prev !== touchHintDevice) { try { applyLanguage(); } catch (_) {} }
  });

  function tryPointerLock() {
    if (isTouchMode()) return;
    try {
      if (renderer.domElement.requestPointerLock) {
        const res = renderer.domElement.requestPointerLock();
        if (res && typeof res.catch === "function") res.catch(() => {});
      }
    } catch (_) {}
  }

  // ---------------- Renderer, HDRI IBL & Scene (Three.js 0.170 AAA) ----------------
  const AAA = global.__AAA_ASSETS || {};
  const ADDONS = global.__THREE_ADDONS || {};
  const isSmallMobile = Math.min(window.innerWidth, window.innerHeight) < 700;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmallMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvasWrap.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb8d4ec);
  scene.fog = new THREE.FogExp2(0xd8c8ae, 0.0085);

  if (AAA.hdriTex) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    scene.environment = pmrem.fromEquirectangular(AAA.hdriTex).texture;
    scene.environmentIntensity = 0.62;
    pmrem.dispose();
  }

  function getTargetFov() {
    return window.innerWidth < window.innerHeight ? 72 : 62;
  }
  const camera = new THREE.PerspectiveCamera(getTargetFov(), window.innerWidth / window.innerHeight, 0.06, 75);
  camera.rotation.order = "YXZ";

  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const texLoader = new THREE.TextureLoader();

  // ---------------- PBR Texture Loader ----------------
  function loadTex(key, isColor = true, repeatX = 1, repeatY = 1) {
    const uri = TEX_DATA[key];
    if (!uri) return null;
    const t = texLoader.load(uri);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = maxAniso;
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const PH_MAP = {
    plaster_ochre: "hanoi_ochre_weathered",
    plaster_grime: "damaged_plaster",
    concrete_raw:  "dirty_concrete",
    tile_red:      "gach_bong_floor",
    tile_cement:   "cement_tile_landing",
    door_wood_worn:"colonial_green_wood",
    door_wood_red: "wood_peeling_paint_weathered",
    shutter_wood:  "colonial_green_wood",
    meter_box:     "rust_coarse_01",
    rust_iron:     "rust_coarse_01",
    altar_wood:    "rosewood_veneer1",
  };

  function clonePH(tex, rx, ry, isColor) {
    if (!tex) return null;
    const t = tex.clone();
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = maxAniso;
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  }

  function makePBR(baseName, opts = {}) {
    const rx = opts.rx || 1, ry = opts.ry || 1;
    const phId = PH_MAP[baseName] || baseName;
    const set = AAA.pbrSets && AAA.pbrSets[phId];
    const params = {
      map: set && set.diff ? clonePH(set.diff, rx, ry, true) : loadTex(baseName, true, rx, ry),
      normalMap: set && set.nor ? clonePH(set.nor, rx, ry, false) : loadTex(baseName + "_norm", false, rx, ry),
      normalScale: new THREE.Vector2(opts.ns || 0.85, opts.ns || 0.85),
      roughnessMap: set && set.rough ? clonePH(set.rough, rx, ry, false) : loadTex(baseName + "_rough", false, rx, ry),
      roughness: opts.roughness !== undefined ? opts.roughness : 0.88,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.04,
      color: opts.color !== undefined ? opts.color : 0xffffff,
      side: opts.side || THREE.FrontSide,
      envMapIntensity: opts.envInt !== undefined ? opts.envInt : 0.72,
    };
    if (set && set.ao) {
      params.aoMap = clonePH(set.ao, rx, ry, false);
      params.aoMapIntensity = opts.aoInt !== undefined ? opts.aoInt : 0.75;
    }
    if (opts.clearcoat) {
      params.clearcoat = opts.clearcoat;
      params.clearcoatRoughness = opts.clearcoatRoughness !== undefined ? opts.clearcoatRoughness : 0.32;
      return new THREE.MeshPhysicalMaterial(params);
    }
    return new THREE.MeshStandardMaterial(params);
  }

  function makeCanvasTex(w, h, drawFn, isColor = true) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    drawFn(ctx, w, h);
    const t = new THREE.CanvasTexture(c);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  }

  // ---------------- Procedural Canvas Textures ----------------
  const glowTex = makeCanvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w/2, h/2, 2, w/2, h/2, w/2);
    g.addColorStop(0, "rgba(255, 220, 165, 1.0)");
    g.addColorStop(0.22, "rgba(255, 165, 78, 0.55)");
    g.addColorStop(0.6, "rgba(255, 110, 35, 0.14)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });

  const redGlowTex = makeCanvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w/2, h/2, 2, w/2, h/2, w/2);
    g.addColorStop(0, "rgba(255, 95, 80, 1.0)");
    g.addColorStop(0.25, "rgba(235, 28, 22, 0.6)");
    g.addColorStop(0.65, "rgba(180, 10, 10, 0.15)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });

  const smokeTex = makeCanvasTex(128, 128, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const lobes = [
      [w*0.50, h*0.50, w*0.44, 0.52],
      [w*0.38, h*0.44, w*0.30, 0.34],
      [w*0.62, h*0.56, w*0.28, 0.30],
      [w*0.48, h*0.36, w*0.25, 0.24],
    ];
    lobes.forEach(([cx, cy, r, a]) => {
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
      g.addColorStop(0, "rgba(235, 232, 224, " + a + ")");
      g.addColorStop(0.45, "rgba(195, 200, 210, " + (a * 0.42) + ")");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });
  });

  const dustMoteTex = makeCanvasTex(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2);
    g.addColorStop(0, "rgba(255, 246, 224, 1.0)");
    g.addColorStop(0.35, "rgba(255, 232, 195, 0.55)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });

  const aoRadialTex = makeCanvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w/2, h/2, w*0.08, w/2, h/2, w*0.5);
    g.addColorStop(0, "rgba(0, 0, 0, 0.78)");
    g.addColorStop(0.55, "rgba(0, 0, 0, 0.42)");
    g.addColorStop(0.85, "rgba(0, 0, 0, 0.12)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, false);

  const aoStripTex = makeCanvasTex(64, 64, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "rgba(0, 0, 0, 0.68)");
    g.addColorStop(0.4, "rgba(0, 0, 0, 0.28)");
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, false);

  const flashBeamTex = makeCanvasTex(64, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(255, 236, 198, 0.0)");
    g.addColorStop(0.08, "rgba(255, 234, 194, 0.38)");
    g.addColorStop(0.45, "rgba(255, 224, 174, 0.16)");
    g.addColorStop(1, "rgba(255, 210, 155, 0.0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });

  const moonShaftTex = makeCanvasTex(128, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(110, 175, 240, 0.28)");
    g.addColorStop(0.55, "rgba(85, 148, 215, 0.10)");
    g.addColorStop(1, "rgba(60, 115, 185, 0.0)");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // Soft horizontal fade at edges
    ctx.globalCompositeOperation = "destination-in";
    const gx = ctx.createLinearGradient(0, 0, w, 0);
    gx.addColorStop(0, "rgba(0,0,0,0)");
    gx.addColorStop(0.22, "rgba(0,0,0,1)");
    gx.addColorStop(0.78, "rgba(0,0,0,1)");
    gx.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gx; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  });

  const crackDecalTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Subtle damp plaster stain around crack
    const st = ctx.createRadialGradient(w*0.5, h*0.48, 12, w*0.5, h*0.48, w*0.42);
    st.addColorStop(0, "rgba(28, 22, 16, 0.34)");
    st.addColorStop(0.6, "rgba(38, 32, 24, 0.14)");
    st.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = st; ctx.fillRect(0, 0, w, h);
    // Branching hairline cracks
    ctx.strokeStyle = "rgba(18, 14, 10, 0.78)";
    ctx.lineCap = "round";
    const drawBranch = (x, y, dx, dy, steps, lw) => {
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x, y);
      let cx = x, cy = y;
      for (let i = 0; i < steps; i++) {
        cx += dx + (Math.sin(i * 3.7 + x) * 11);
        cy += dy + (Math.cos(i * 2.9 + y) * 8);
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    };
    drawBranch(w*0.48, h*0.10, 2, 18, 11, 2.4);
    drawBranch(w*0.51, h*0.38, -14, 10, 6, 1.4);
    drawBranch(w*0.53, h*0.56, 13, 12, 6, 1.2);
    drawBranch(w*0.46, h*0.24, 12, 6, 4, 1.0);
  });

  const transomTex = makeCanvasTex(256, 96, (ctx, w, h) => {
    ctx.fillStyle = "#141c24"; ctx.fillRect(0, 0, w, h);
    // Dusty frosted glass panes
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(62, 88, 112, 0.42)");
    g.addColorStop(1, "rgba(22, 32, 42, 0.25)");
    ctx.fillStyle = g; ctx.fillRect(8, 8, w-16, h-16);
    // Wooden mullions
    ctx.strokeStyle = "#261a11"; ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, w-10, h-10);
    ctx.lineWidth = 6;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo((w/4)*i, 6); ctx.lineTo((w/4)*i, h-6); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(6, h/2); ctx.lineTo(w-6, h/2); ctx.stroke();
  });

  const ancestorPortraitTex = makeCanvasTex(128, 168, (ctx, w, h) => {
    ctx.fillStyle = "#25201a"; ctx.fillRect(0, 0, w, h);
    const vg = ctx.createRadialGradient(w/2, h*0.42, 8, w/2, h/2, w*0.65);
    vg.addColorStop(0, "rgba(182, 168, 144, 0.65)");
    vg.addColorStop(0.55, "rgba(92, 80, 66, 0.35)");
    vg.addColorStop(1, "rgba(18, 15, 12, 0.92)");
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
    // Faded vintage silhouette of grandmother in áo dài
    ctx.fillStyle = "rgba(32, 26, 22, 0.82)";
    ctx.beginPath(); ctx.ellipse(w/2, h*0.40, 18, 22, 0, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(w/2, h*0.82, 38, 36, 0, Math.PI, Math.PI*2); ctx.fill();
    ctx.strokeStyle = "rgba(196, 174, 132, 0.45)"; ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, w-12, h-12);
  });

  const noticeTex = makeCanvasTex(384, 512, (ctx, w, h) => {
    ctx.fillStyle = "#cfc3a3"; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = "rgba(85, 65, 42, " + (Math.random() * 0.09) + ")";
      ctx.beginPath(); ctx.arc(Math.random()*w, Math.random()*h, 8 + Math.random()*36, 0, Math.PI*2); ctx.fill();
    }
    ctx.strokeStyle = "#4a3e30"; ctx.lineWidth = 4; ctx.strokeRect(14, 14, w-28, h-28);
    ctx.fillStyle = "#241d16"; ctx.font = "bold 19px serif"; ctx.textAlign = "center";
    ctx.fillText("UBND QUẬN ĐỐNG ĐA", w/2, 56);
    ctx.fillStyle = "#8a1812"; ctx.font = "bold 30px serif";
    ctx.fillText("THÔNG BÁO", w/2, 108); ctx.fillText("GIẢI TỎA KHU B", w/2, 144);
    ctx.fillStyle = "#261f18"; ctx.font = "17px serif";
    ["Khu tập thể cũ cấp độ D (nguy hiểm).", "Cầu dao tổng tầng 4 đã ngắt.", "Cầu chì dự phòng cất ở Tầng 3.", "", "NGHIÊM CẤM QUAY LẠI", "SAU 22:00 ĐÊM."].forEach((ln, idx) => ctx.fillText(ln, w/2, 198 + idx * 30));
    ctx.strokeStyle = "rgba(165, 22, 18, 0.72)"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(w - 92, h - 88, 42, 0, Math.PI*2); ctx.stroke();
    ctx.fillStyle = "rgba(165, 22, 18, 0.72)"; ctx.font = "bold 13px sans-serif";
    ctx.fillText("ĐÃ NIÊM", w - 92, h - 90); ctx.fillText("PHONG", w - 92, h - 74);
  });

  function makeRoomPlaqueTex(num) {
    return makeCanvasTex(192, 96, (ctx, w, h) => {
      ctx.fillStyle = "#1a3b5c"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#d8d0bc"; ctx.lineWidth = 6; ctx.strokeRect(6, 6, w-12, h-12);
      ctx.fillStyle = "rgba(95, 42, 18, 0.45)"; ctx.fillRect(0, 0, 26, 26); ctx.fillRect(w-24, h-24, 24, 24);
      ctx.fillStyle = "#ece6d5"; ctx.font = "bold 46px monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("P." + num, w/2, h/2 + 2);
    });
  }

  const calendarTex = makeCanvasTex(256, 360, (ctx, w, h) => {
    ctx.fillStyle = "#7a1412"; ctx.fillRect(0, 0, w, 120);
    ctx.fillStyle = "#e2d6bc"; ctx.fillRect(14, 120, w-28, h-134);
    ctx.fillStyle = "#e8c468"; ctx.font = "bold 24px serif"; ctx.textAlign = "center";
    ctx.fillText("XUÂN MẬU DẦN", w/2, 52); ctx.font = "bold 20px serif"; ctx.fillText("1998", w/2, 92);
    ctx.fillStyle = "#9e1916"; ctx.font = "bold 22px sans-serif"; ctx.fillText("THÁNG 11", w/2, 158);
    ctx.fillStyle = "#1e1a18"; ctx.font = "bold 92px serif"; ctx.fillText("14", w/2, 258);
    ctx.fillStyle = "#6e1c1a"; ctx.font = "18px serif"; ctx.fillText("Thứ Bảy · 26/9 ÂL", w/2, 316);
  });

  const altarScrollTex = makeCanvasTex(256, 160, (ctx, w, h) => {
    ctx.fillStyle = "#3c0c0a"; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#c99a3a"; ctx.lineWidth = 8; ctx.strokeRect(8, 8, w-16, h-16);
    ctx.strokeStyle = "#8a621c"; ctx.lineWidth = 2; ctx.strokeRect(18, 18, w-36, h-36);
    ctx.fillStyle = "#e0b34c"; ctx.font = "bold 44px serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("PHÚC ĐỨC", w/2, h/2 + 4);
  });

  const radioFaceTex = makeCanvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = "#2b211a"; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#14100d"; for (let y = 14; y < 110; y += 8) ctx.fillRect(14, y, 124, 4);
    ctx.fillStyle = "#292214"; ctx.fillRect(148, 22, 94, 46);
    ctx.fillStyle = "#e8a84a"; ctx.fillRect(154, 42, 82, 4);
    ctx.fillStyle = "#ff4422"; ctx.fillRect(194, 26, 3, 38);
    ctx.fillStyle = "#998870"; ctx.font = "11px monospace"; ctx.fillText("AM 88 96 108", 152, 36);
  });

  // Detailed vintage Phích Rạng Đông Thermos wrap texture (classic crimson/gold floral Hanoi thermos!)
  const thermosTex = makeCanvasTex(256, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "#6b1512"); g.addColorStop(0.5, "#941e18"); g.addColorStop(1, "#5c110e");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // Classic gold metallic bands top & bottom
    ctx.fillStyle = "#c8a454";
    ctx.fillRect(0, 14, w, 10); ctx.fillRect(0, 30, w, 3);
    ctx.fillRect(0, h - 28, w, 10); ctx.fillRect(0, h - 35, w, 3);
    // Subtle vintage floral cream/gold emblem in center
    ctx.strokeStyle = "rgba(232, 206, 142, 0.72)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(w/2, h/2, 46, 32, 0, 0, Math.PI*2); ctx.stroke();
    ctx.fillStyle = "rgba(242, 218, 158, 0.85)";
    ctx.font = "bold 16px serif"; ctx.textAlign = "center";
    ctx.fillText("RẠNG ĐÔNG", w/2, h/2 + 5);
    // Aged scratches/patina
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = "rgba(20, 12, 10, " + (Math.random()*0.18) + ")";
      ctx.fillRect(Math.random()*w, Math.random()*h, 4+Math.random()*14, 2);
    }
  });

  // Breaker panel face texture
  const breakerTex = makeCanvasTex(256, 320, (ctx, w, h) => {
    ctx.fillStyle = "#363a3e"; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#1c1e20"; ctx.lineWidth = 10; ctx.strokeRect(5, 5, w-10, h-10);
    // Yellow/black Vietnam high-voltage warning sticker
    ctx.fillStyle = "#c99b1e"; ctx.fillRect(36, 26, w-72, 54);
    ctx.fillStyle = "#181410"; ctx.font = "bold 18px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("NGUY HIỂM ĐIỆN", w/2, 50); ctx.font = "bold 13px monospace"; ctx.fillText("CẦU DAO TỔNG T3-T4", w/2, 70);
    // Knife switch & ceramic fuse bays
    ctx.fillStyle = "#1c1e22"; ctx.fillRect(38, 104, w-76, 175);
    ctx.fillStyle = "#6c7075"; ctx.fillRect(62, 126, 36, 95); ctx.fillRect(154, 126, 36, 95);
    ctx.fillStyle = "#b53022"; ctx.fillRect(54, 232, 148, 28);
  });

  // ---------------- Shared Materials (Poly Haven CC0 PBR) ----------------
  const matOchreLong   = makePBR("plaster_ochre", { rx: 7.5, ry: 1.5, ns: 0.85, roughness: 0.92, color: 0xd8c398, aoInt: 0.82 });
  const matOchreWall   = makePBR("plaster_ochre", { rx: 2.2, ry: 1.5, ns: 0.85, roughness: 0.92, color: 0xd4be92, aoInt: 0.82 });
  const matGrimeWall   = makePBR("plaster_grime", { rx: 2.4, ry: 1.6, ns: 0.95, roughness: 0.94, color: 0xbda98a, aoInt: 0.90 });
  const matConcrete    = makePBR("concrete_raw",  { rx: 3.0, ry: 1.6, ns: 0.90, roughness: 0.95, color: 0x9c968d, aoInt: 0.85 });
  const matCeiling     = makePBR("concrete_raw",  { rx: 2.0, ry: 8.5, ns: 0.85, roughness: 0.96, color: 0x76716a, aoInt: 0.90 });
  const matTileCorr    = makePBR("tile_red",      { rx: 1.6, ry: 14.0, ns: 0.80, roughness: 0.52, color: 0xb8765c, clearcoat: 0.30, clearcoatRoughness: 0.36, envInt: 0.95 });
  const matTileCorrF3  = makePBR("tile_red",      { rx: 1.6, ry: 10.0, ns: 0.80, roughness: 0.62, color: 0x8f7c72, clearcoat: 0.22, clearcoatRoughness: 0.42, envInt: 0.85 });
  const matTileLand    = makePBR("tile_red",      { rx: 3.2, ry: 3.2,  ns: 0.80, roughness: 0.56, color: 0xb07259, clearcoat: 0.26, clearcoatRoughness: 0.38, envInt: 0.90 });
  const matTileRoom    = makePBR("tile_red",      { rx: 3.4, ry: 3.4,  ns: 0.80, roughness: 0.52, color: 0xa6644c, clearcoat: 0.32, clearcoatRoughness: 0.34, envInt: 0.95 });
  const matDoorRed     = makePBR("door_wood_red", { rx: 1.0, ry: 1.6,  ns: 0.90, roughness: 0.68, color: 0x8c352a, clearcoat: 0.16, clearcoatRoughness: 0.55 });
  const matDoorWorn    = makePBR("door_wood_worn",{ rx: 1.0, ry: 1.6,  ns: 0.95, roughness: 0.84, color: 0xb8aa98 });
  const matShutter     = makePBR("shutter_wood",  { rx: 1.0, ry: 1.3,  ns: 0.95, roughness: 0.82, color: 0x4b5c49 });
  const matBreeze      = makePBR("concrete_raw",  { rx: 0.6, ry: 0.6,  ns: 1.05, roughness: 0.92, color: 0xa85842 });
  const matMeter       = makePBR("meter_box",     { rx: 1.0, ry: 1.0,  ns: 0.85, roughness: 0.68, metalness: 0.55, color: 0x7c766d });
  const matAltarWood   = makePBR("altar_wood",    { rx: 1.4, ry: 1.4,  ns: 0.75, roughness: 0.42, color: 0x5c1f16, clearcoat: 0.52, clearcoatRoughness: 0.24, envInt: 0.95 });
  const matDarkWood    = makePBR("altar_wood",    { rx: 1.2, ry: 1.2,  ns: 0.70, roughness: 0.64, color: 0x462a1d, clearcoat: 0.18, clearcoatRoughness: 0.48 });
  const matDarkWoodTrim = makePBR("altar_wood",  { rx: 1.2, ry: 1.2,  ns: 0.55, roughness: 0.92, color: 0x462a1d, envInt: 0.22 });

  const matRustIron    = makePBR("rust_iron",     { rx: 1.5, ry: 2.5,  ns: 0.95, roughness: 0.74, metalness: 0.66, color: 0x6b5648, envInt: 0.90 });
  const matBrass       = new THREE.MeshStandardMaterial({ color: 0xb5893a, roughness: 0.55, metalness: 0.72, envMapIntensity: 0.38 });
  const matCable       = new THREE.MeshStandardMaterial({ color: 0x121215, roughness: 0.72, metalness: 0.15 });
  const matBaseboard   = new THREE.MeshStandardMaterial({ color: 0x3a322b, roughness: 0.92, metalness: 0.04 });
  const matPorcelain   = new THREE.MeshStandardMaterial({ color: 0xbcb6a8, roughness: 0.28, metalness: 0.05 });
  const matAluminum    = new THREE.MeshStandardMaterial({ color: 0xa6aab0, roughness: 0.32, metalness: 0.82 });
  const laundryTex = makeCanvasTex(128, 192, (ctx, w, h) => {
    ctx.fillStyle = "#8a9299"; ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 10) {
      ctx.fillStyle = x % 20 === 0 ? "rgba(35,40,48,0.16)" : "rgba(210,218,225,0.12)";
      ctx.fillRect(x, 0, 5, h);
    }
    for (let i = 0; i < 35; i++) {
      ctx.fillStyle = "rgba(55,48,42,0.12)";
      ctx.beginPath(); ctx.arc(Math.random()*w, Math.random()*h, 6+Math.random()*18, 0, Math.PI*2); ctx.fill();
    }
  });
  const matLaundry     = new THREE.MeshStandardMaterial({ map: laundryTex, roughness: 0.95, side: THREE.DoubleSide });

  // ---------------- Floor-Aware Colliders, Interactables & Hide Spots ----------------
  const colliders = []; // { minX, maxX, minZ, maxZ, minY, maxY, active: () => bool }
  const interactables = [];
  const hideSpots = [];
  const laundryMeshes = [];

  function addBox(w, h, d, mat, x, y, z, opts = {}) {
    const bGeo = new THREE.BoxGeometry(w, h, d);
    if (bGeo.attributes.uv) bGeo.setAttribute("uv2", bGeo.attributes.uv);
    const mesh = new THREE.Mesh(bGeo, mat);
    mesh.position.set(x, y, z);
    if (opts.rx) mesh.rotation.x = opts.rx;
    if (opts.ry) mesh.rotation.y = opts.ry;
    if (opts.rz) mesh.rotation.z = opts.rz;
    mesh.castShadow = opts.cast !== undefined ? opts.cast : true;
    mesh.receiveShadow = opts.recv !== undefined ? opts.recv : true;
    if (opts.bakedHide) mesh.visible = false;
    (opts.parent || scene).add(mesh);
    if (opts.collide) {
      colliders.push({
        minX: x - w/2, maxX: x + w/2,
        minZ: z - d/2, maxZ: z + d/2,
        minY: opts.minY !== undefined ? opts.minY : (y - h/2 - 0.1),
        maxY: opts.maxY !== undefined ? opts.maxY : (y + h/2 + 0.1),
        active: opts.collideActive || (() => true),
      });
    }
    return mesh;
  }

  function addCableBundle(points, radius = 0.016) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, radius, 5, false), matCable));
  }

  // Soft radial contact shadow & wall-floor AO strips so no furniture or wall floats
  const aoRadialMatBase = new THREE.MeshBasicMaterial({ map: aoRadialTex, transparent: true, opacity: 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  function addContactShadow(x, yBase, z, w, d, opacity = 0.72) {
    const mat = opacity === 0.72 ? aoRadialMatBase : aoRadialMatBase.clone();
    if (opacity !== 0.72) mat.opacity = opacity;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, yBase + 0.005, z);
    scene.add(m);
    return m;
  }

  function addWallAOStrip(x, yBase, z, len, width, rotY = 0, opacity = 0.58) {
    const mat = new THREE.MeshBasicMaterial({ map: aoStripTex, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, len), mat);
    m.rotation.order = "YXZ";
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rotY;
    m.position.set(x, yBase + 0.004, z);
    scene.add(m);
    return m;
  }

  const matCrackDecal = new THREE.MeshStandardMaterial({ map: crackDecalTex, transparent: true, opacity: 0.75, roughness: 0.96, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  function addWallCrackDecal(x, y, z, w, h, rotY = Math.PI / 2, opacity = 0.75) {
    const mat = opacity === 0.75 ? matCrackDecal : matCrackDecal.clone();
    if (opacity !== 0.75) mat.opacity = opacity;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    scene.add(m);
    return m;
  }

  const matCeramicKnob = new THREE.MeshStandardMaterial({ color: 0xdcd6c6, roughness: 0.35, metalness: 0.06 });
  function addCeramicInsulatorRun(xWall, yHeight, zStart, zEnd, spacing = 1.65) {
    const ptsA = [], ptsB = [];
    for (let z = zStart; z >= zEnd; z -= spacing) {
      // Twin white porcelain knob insulators mounted on wall
      const k1 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.036, 8), matCeramicKnob);
      k1.rotation.z = Math.PI / 2; k1.position.set(xWall + 0.02, yHeight + 0.04, z); scene.add(k1);
      const k2 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.036, 8), matCeramicKnob);
      k2.rotation.z = Math.PI / 2; k2.position.set(xWall + 0.02, yHeight - 0.04, z); scene.add(k2);
      ptsA.push([xWall + 0.034, yHeight + 0.04 - 0.018 * Math.sin(z * 0.7), z]);
      ptsB.push([xWall + 0.034, yHeight - 0.04 - 0.018 * Math.cos(z * 0.6), z]);
    }
    if (ptsA.length >= 2) {
      addCableBundle(ptsA, 0.0085);
      addCableBundle(ptsB, 0.0085);
    }
    // Weathered junction boxes with vertical steel conduit pipes
    for (let z = zStart - 2.2; z >= zEnd + 1.5; z -= 6.8) {
      addBox(0.065, 0.16, 0.13, matRustIron, xWall + 0.035, yHeight, z);
      addBox(0.024, 0.62, 0.024, matRustIron, xWall + 0.025, yHeight - 0.36, z);
    }
  }

  const matMoonShaft = new THREE.MeshBasicMaterial({ map: moonShaftTex, color: 0xffc878, transparent: true, opacity: 0.11, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  function addMoonlightShaft(x, y, z, w, h) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), matMoonShaft);
    m.position.set(x, y, z);
    m.rotation.set(0, Math.PI / 2, 0.56);
    scene.add(m);
    return m;
  }

  function buildBreezeWall(xPos, zStart, zEnd, yBase = 0.0, yTop = 3.05) {
    const len = zEnd - zStart;
    addBox(0.22, 0.65, len, matOchreWall, xPos, yBase + 0.325, (zStart + zEnd)/2, { collide: true, minY: yBase - 0.2, maxY: yTop });
    const cols = Math.max(4, Math.floor(len / 0.34));
    const dz = len / cols;
    const rows = 7;
    const dy = (yTop - (yBase + 0.65)) / rows;
    for (let r = 0; r <= rows; r++) {
      addBox(0.18, 0.075, len, matBreeze, xPos, yBase + 0.65 + r * dy, (zStart + zEnd)/2);
    }
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (dz * 0.5);
      for (let c = 0; c <= cols; c++) {
        const zc = zStart + c * dz + offset;
        if (zc > zStart + 0.04 && zc < zEnd - 0.04) {
          addBox(0.18, dy, 0.09, matBreeze, xPos, yBase + 0.65 + (r + 0.5)*dy, zc);
        }
      }
    }
  }

  function createWoodenStool(yBase = 0) {
    if (AAA.spawnGLB && AAA.glbs && AAA.glbs.chinese_stool) {
      const { group } = AAA.spawnGLB("chinese_stool", { height: 0.46, y: yBase, envMapIntensity: 0.75 });
      scene.add(group);
      return group;
    }
    const grp = new THREE.Group();
    grp.position.y = yBase;
    scene.add(grp);
    return grp;
  }

  function makeDroopingLeafGeo(len, wid, bend, twist) {
    const seg = 14;
    const pos = [], uvs = [], idx = [], ts = [];
    let cy = 0, cz = 0;
    const ds = len / seg;
    const pts = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      pts.push([cy, cz, t]);
      // tangent angle from vertical: starts slightly outward (~12deg), bends past horizontal to hanging down
      const theta = 0.22 + bend * Math.pow(t, 1.35);
      cy += Math.cos(theta) * ds;
      cz += Math.sin(theta) * ds;
    }
    for (let i = 0; i <= seg; i++) {
      const [y, z, t] = pts[i];
      const theta = 0.22 + bend * Math.pow(t, 1.35);
      // width profile: narrow at base, broad lanceolate middle, pointed tip
      const prof = Math.pow(Math.sin(Math.PI * Math.min(0.999, 0.08 + t * 0.92)), 0.65) * (1 - 0.35 * t);
      const hw = wid * 0.5 * prof;
      const side = twist * Math.sin(t * 2.6) * len * 0.12;
      // width axis is perpendicular to tangent within the bend plane's lateral direction (x) + slight fold
      const fold = hw * 0.35;
      pos.push(-hw + side, y, z + fold * 0.0, side, y + Math.sin(theta) * 0.0, z - fold * 0.0, hw + side, y, z);
      uvs.push(0, t, 0.5, t, 1, t);
      ts.push(t);
    }
    for (let i = 0; i < seg; i++) {
      const a0 = i * 3, b0 = (i + 1) * 3;
      idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1, a0 + 1, b0 + 1, a0 + 2, a0 + 2, b0 + 1, b0 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  function addPottedPlant(x, yBase, z, withBucket = false) {
    addContactShadow(x, yBase, z, 0.52, 0.52, 0.65);
    if (AAA.spawnGLB && AAA.glbs && AAA.glbs.potted_plant_01) {
      AAA.spawnGLB("potted_plant_01", { height: 0.68, x, y: yBase, z, ry: 0.45, parent: scene, envMapIntensity: 0.65 });
    }
    if (withBucket && AAA.spawnGLB && AAA.glbs && AAA.glbs.wooden_bucket_01) {
      addContactShadow(x - 0.34, yBase, z + 0.14, 0.40, 0.40, 0.62);
      AAA.spawnGLB("wooden_bucket_01", { height: 0.34, x: x - 0.34, y: yBase, z: z + 0.14, ry: -0.55, parent: scene, envMapIntensity: 0.72 });
    }
  }

  function addHideWardrobe(id, x, yBase, z, facingYaw, labelVi, labelEn) {
    const g = new THREE.Group();
    g.position.set(x, yBase, z);
    g.rotation.y = facingYaw;
    scene.add(g);

    const W = 0.96, H = 2.15, D = 0.72;
    // Soft radial contact shadow under wardrobe
    const shW = Math.abs(Math.sin(facingYaw)) > 0.5 ? D + 0.44 : W + 0.44;
    const shD = Math.abs(Math.sin(facingYaw)) > 0.5 ? W + 0.44 : D + 0.44;
    addContactShadow(x, yBase, z, shW, shD, 0.80);

    // Back, left, right, bottom solid dark wood enclosure + recessed plinth toe-kick
    addBox(W, H, 0.05, matDarkWoodTrim, 0, H/2, -D/2, { parent: g });
    addBox(0.05, H, D, matDarkWoodTrim, -W/2, H/2, 0, { parent: g });
    addBox(0.05, H, D, matDarkWoodTrim,  W/2, H/2, 0, { parent: g });
    addBox(W + 0.04, 0.08, D + 0.04, matAltarWood, 0, 0.04, 0, { parent: g }); // Plinth base
    addBox(W + 0.06, 0.03, D + 0.06, matDarkWoodTrim,  0, 0.09, 0, { parent: g }); // Base molding
    // 2-tier beveled crown cornice molding at top
    addBox(W + 0.08, 0.055, D + 0.08, matDarkWoodTrim,  0, H - 0.02, 0, { parent: g });
    addBox(W + 0.13, 0.045, D + 0.13, matAltarWood, 0, H + 0.03, 0, { parent: g });
    // Decorative side recess trim
    addBox(0.015, H - 0.34, D - 0.18, matAltarWood, -W/2 - 0.02, H/2, 0, { parent: g });
    addBox(0.015, H - 0.34, D - 0.18, matAltarWood,  W/2 + 0.02, H/2, 0, { parent: g });

    // Front recessed double-door frame + beveled lower panels + real 3D louvered vents
    const fz = D/2;
    addBox(0.085, H - 0.12, 0.045, matDarkWoodTrim, -W/2 + 0.042, H/2, fz, { parent: g });
    addBox(0.085, H - 0.12, 0.045, matDarkWoodTrim,  W/2 - 0.042, H/2, fz, { parent: g });
    addBox(0.068, H - 0.14, 0.055, matAltarWood, 0,           H/2, fz + 0.008, { parent: g }); // Center astragal strip
    addBox(W, 0.18, 0.045, matDarkWoodTrim, 0, H - 0.11, fz, { parent: g }); // Top rail
    addBox(W, 0.055, 0.05, matAltarWood, 0, 0.60, fz + 0.006, { parent: g }); // Mid lock rail
    // Recessed double lower panels (left & right doors)
    addBox(W - 0.04, 0.50, 0.03, matDarkWoodTrim, 0, 0.34, fz - 0.008, { parent: g });
    [-0.22, 0.22].forEach((px) => {
      addBox(0.32, 0.36, 0.022, matAltarWood, px, 0.35, fz + 0.010, { parent: g });
      addBox(0.24, 0.28, 0.026, matDarkWoodTrim,  px, 0.35, fz + 0.018, { parent: g });
    });
    // Real 3D horizontal louvered slats from y = 0.66 to 1.90 (crisp eye-level sightlines)
    for (let sy = 0.66; sy <= 1.88; sy += 0.092) {
      addBox(W - 0.16, 0.028, 0.034, matDarkWoodTrim, 0, sy, fz, { parent: g, rx: 0.20 });
    }
    // Aged brass keyhole escutcheons & vertical pulls
    [-0.065, 0.065].forEach((hx) => {
      addBox(0.032, 0.14, 0.012, matBrass, hx, 1.12, fz + 0.025, { parent: g });
      addBox(0.016, 0.09, 0.032, matBrass, hx, 1.12, fz + 0.040, { parent: g });
    });

    // World-space inside camera position & exit position
    const fwd = new THREE.Vector3(Math.sin(facingYaw), 0, Math.cos(facingYaw));
    const lookYaw = facingYaw + Math.PI; // Camera looks along -Z at yaw=0, so +PI faces straight OUT through the front slats!
    const insidePos = new THREE.Vector3(x, yBase + 1.48, z).addScaledVector(fwd, 0.16);
    const exitPos   = new THREE.Vector3(x, yBase + 1.62, z).addScaledVector(fwd, 0.95);
    const spot = { id, insidePos, exitPos, facingYaw: lookYaw, worldCenter: new THREE.Vector3(x, yBase + 1.1, z) };
    hideSpots.push(spot);

    // Collider around cabinet (disabled while player is inside so they don't clip)
    const radX = Math.abs(Math.sin(facingYaw)) > 0.5 ? D/2 : W/2;
    const radZ = Math.abs(Math.sin(facingYaw)) > 0.5 ? W/2 : D/2;
    colliders.push({
      minX: x - radX, maxX: x + radX, minZ: z - radZ, maxZ: z + radZ,
      minY: yBase - 0.1, maxY: yBase + H,
      active: () => state.hidingSpot !== spot,
    });

    interactables.push({
      pos: new THREE.Vector3(x, yBase + 1.25, z).addScaledVector(fwd, 0.4),
      radius: 2.1,
      label: () => state.hidingSpot === spot ? loc("Exit hiding", "Bước ra ngoài") : loc(labelEn, labelVi),
      enabled: () => state.hidingSpot === null || state.hidingSpot === spot,
      onInteract: () => toggleHide(spot),
    });
    return spot;
  }

  // =========================================================================
  //  1. FLOOR 4 ARCHITECTURE (y = 0.0) — BLENDER CYCLES BAKED GI SHELL + AUTHENTIC VN PROPS
  // =========================================================================
  const F4Y = 0.0;
  const USE_BAKED_SHELL = !!(AAA.glbs && AAA.glbs.f4_shell_baked && AAA.lightmaps && AAA.lightmaps.lm_f4_corridor);

  if (USE_BAKED_SHELL) {
    const shellClone = AAA.glbs.f4_shell_baked.clone(true);
    const lmMap = {
      Shell_F4_Landing:  AAA.lightmaps.lm_f4_landing,
      Shell_F4_Corridor: AAA.lightmaps.lm_f4_corridor,
      Shell_Stairwell:   AAA.lightmaps.lm_stairwell,
      Shell_Room404:     AAA.lightmaps.lm_room404,
    };
    const makeBakedMat = (pbrId, lmTex, opts = {}) => {
      const m = makePBR(pbrId, {
        rx: opts.rx || 1.0, ry: opts.ry || 1.0,
        ns: opts.ns || 0.95, roughness: opts.roughness || 0.88,
        color: opts.color || 0xffffff, aoInt: 0.55, envInt: opts.envInt || 0.36,
        clearcoat: opts.clearcoat || 0, clearcoatRoughness: opts.clearcoatRoughness || 0.4,
      });
      if (lmTex) {
        m.lightMap = lmTex;
        m.lightMapIntensity = opts.lmInt || 1.75;
      }
      return m;
    };
    shellClone.traverse((child) => {
      if (!child.isMesh) return;
      // Determine owning shell node name (parent or self)
      let pNode = child;
      let lmTex = null;
      while (pNode) {
        for (const k of Object.keys(lmMap)) {
          if (pNode.name && pNode.name.startsWith(k)) { lmTex = lmMap[k]; break; }
        }
        if (lmTex) break;
        pNode = pNode.parent;
      }
      const mName = (child.material && child.material.name) || "";
      const isR404 = (lmTex === AAA.lightmaps.lm_room404);
      const lmScale = isR404 ? 0.48 : 1.35;
      if (mName.includes("Ochre")) {
        child.material = makeBakedMat("plaster_ochre", lmTex, { rx: 0.78, ry: 0.78, roughness: 0.92, color: 0xe6d4ae, lmInt: 1.28 * lmScale });
      } else if (mName.includes("Grime")) {
        child.material = makeBakedMat("plaster_ochre", lmTex, { rx: 0.78, ry: 0.78, roughness: 0.94, color: 0xcab48e, lmInt: 1.18 * lmScale });
      } else if (mName.includes("CementTile")) {
        child.material = makeBakedMat("tile_cement", lmTex, { rx: 1.15, ry: 1.15, roughness: 0.48, color: 0xeadcc8, clearcoat: 0.18, clearcoatRoughness: 0.42, envInt: 0.55, lmInt: 1.25 * lmScale });
      } else if (mName.includes("GachBong")) {
        child.material = makeBakedMat("tile_red", lmTex, { rx: 0.72, ry: 0.72, roughness: 0.52, color: 0xdccbb8, clearcoat: 0.16, clearcoatRoughness: 0.44, envInt: 0.50, lmInt: 1.22 * lmScale });
      } else if (mName.includes("Terrazzo")) {
        child.material = makeBakedMat("concrete_raw", lmTex, { rx: 0.95, ry: 0.95, roughness: 0.76, color: 0xc4b8a4, lmInt: 1.30 * lmScale });
      } else if (mName.includes("Ceiling")) {
        child.material = makeBakedMat("concrete_raw", lmTex, { rx: 0.75, ry: 0.75, roughness: 0.94, color: 0x9e9588, lmInt: 1.24 * lmScale });
      } else {
        child.material = makeBakedMat("concrete_raw", lmTex, { rx: 0.85, ry: 0.85, roughness: 0.90, color: 0xb6aea0, lmInt: 1.26 * lmScale });
      }
      child.castShadow = true;
      child.receiveShadow = true;
    });
    scene.add(shellClone);
  }

  // Stairwell Landing 4 (colliders preserved 100%, static visuals rendered by Cycles baked shell!)
  addBox(5.4, 0.16, 3.95, matTileLand, -0.5, F4Y - 0.08, -0.62, { cast: false, bakedHide: USE_BAKED_SHELL });
  addBox(5.4, 0.20, 5.2,  matCeiling,  -0.5, F4Y + 3.15,  0.0,  { cast: false, bakedHide: USE_BAKED_SHELL });
  addBox(3.35, 1.05, 0.18, matGrimeWall, 0.55, F4Y + 0.52, 1.35, { collide: true, minY: F4Y - 0.2, maxY: F4Y + 2.5, bakedHide: USE_BAKED_SHELL });
  addBox(3.40, 0.08, 0.26, matConcrete,  0.55, F4Y + 1.07, 1.35);
  addBox(0.22, 3.2, 4.0, matGrimeWall, -3.2, F4Y + 1.55, -0.65, { collide: true, minY: F4Y - 0.2, maxY: F4Y + 3.1, bakedHide: USE_BAKED_SHELL });
  addBox(1.95, 3.2, 0.22, matOchreWall, -2.22, F4Y + 1.55, -2.6, { collide: true, minY: F4Y - 0.2, maxY: F4Y + 3.1, bakedHide: USE_BAKED_SHELL });
  addBox(1.0,  3.2, 0.22, matOchreWall,  1.72, F4Y + 1.55, -2.6, { collide: true, minY: F4Y - 0.2, maxY: F4Y + 3.1, bakedHide: USE_BAKED_SHELL });

  // Authentic 3D Vietnamese Breeze-Block Wall (Gạch Bông Gió) casting crisp dotted light!
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.breeze_block_wall) {
    addBox(0.22, 0.65, 3.85, matOchreWall, 2.15, F4Y + 0.325, -0.575, { collide: true, minY: F4Y - 0.2, maxY: F4Y + 3.05, bakedHide: USE_BAKED_SHELL });
    AAA.spawnGLB("breeze_block_wall", { height: 2.38, x: 2.15, y: F4Y + 0.65, z: -0.575, parent: scene, castShadow: true, receiveShadow: true, envMapIntensity: 0.45 });
  } else {
    buildBreezeWall(2.15, -2.5, 1.35, F4Y, F4Y + 3.05);
  }

  // Chipped Pale Sage-Green Folding Iron Accordion Gate (Cửa Sắt Xếp) framing Corridor Entrance (EYNyD8_2!)
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.accordion_gate) {
    AAA.spawnGLB("accordion_gate", { height: 2.68, x: -0.96, y: F4Y, z: -2.62, ry: 0.42, parent: scene, envMapIntensity: 0.62 });
    AAA.spawnGLB("accordion_gate", { height: 2.68, x:  0.96, y: F4Y, z: -2.62, ry: -0.42, parent: scene, envMapIntensity: 0.62 });
  }

  const hauntedStool = createWoodenStool(F4Y);
  hauntedStool.position.set(1.48, F4Y, -0.25);
  hauntedStool.rotation.y = 0.22;

  // Floor 4 Landing Twin Light-Grey Galvanized Electric Meter Boxes + Blue Enamel "TẦNG 4" Plate + Handwritten Chalkboard (EYNyD8_1/2!)
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.electric_meter_box) {
    AAA.spawnGLB("electric_meter_box", { height: 0.56, x: -1.85, y: F4Y + 1.88, z: -2.42, parent: scene, tintHex: 0xe8e6de, roughnessMult: 0.95, envMapIntensity: 0.78 });
    AAA.spawnGLB("electric_meter_box", { height: 0.56, x: -2.32, y: F4Y + 1.88, z: -2.42, parent: scene, tintHex: 0xe8e6de, roughnessMult: 0.95, envMapIntensity: 0.78 });
  }
  if (AAA.artTex && AAA.artTex.tang4_plate) {
    addBox(0.56, 0.28, 0.016, new THREE.MeshStandardMaterial({ map: AAA.artTex.tang4_plate, roughness: 0.34, metalness: 0.20 }), -2.06, F4Y + 1.54, -2.47, { cast: false });
  }
  addBox(0.42, 0.56, 0.012, new THREE.MeshStandardMaterial({ map: noticeTex, roughness: 0.9 }), -2.06, F4Y + 1.02, -2.48, { cast: false });
  if (AAA.artTex && AAA.artTex.chalkboard_notice) {
    addBox(0.032, 0.68, 1.02, new THREE.MeshStandardMaterial({ map: AAA.artTex.chalkboard_notice, roughness: 0.88 }), -3.07, F4Y + 1.58, -0.58, { cast: true });
  }
  // Organic messy tangled black electrical cable bundles crisscrossing stairwell walls & ceiling (EYNyD8_1/2!)
  const wirePaths = [
    [[-3.08, 2.86, 1.15], [-2.85, 2.52, -0.3], [-2.12, 2.74, -2.42], [-1.15, 2.56, -2.60], [0.90, 2.78, -2.60], [1.95, 2.60, -1.2]],
    [[-3.07, 2.72, 1.25], [-2.94, 2.26, -0.1], [-2.26, 2.48, -2.44], [-1.10, 2.38, -2.64], [1.05, 2.62, -2.62]],
    [[-3.08, 2.45, -2.1], [-3.02, 2.08, -0.9], [-3.06, 2.28, 0.45], [-2.98, 2.04, 1.35]],
    [[-3.08, 2.62, -2.35], [-2.65, 2.35, -1.85], [-1.85, 2.58, -2.46], [-0.45, 2.64, -2.55], [1.15, 2.48, -2.50]],
    [[-1.85, 2.44, -2.44], [-1.52, 2.18, -2.48], [-1.18, 2.64, -2.56], [-0.15, 2.74, -2.58], [1.45, 2.68, -2.50]],
    [[-3.08, 2.82, -1.4], [-3.04, 2.46, -0.5], [-3.08, 2.18, 0.75], [-3.05, 1.88, 1.65]],
    [[-2.32, 2.42, -2.42], [-2.78, 2.54, -2.44], [-3.06, 2.34, -1.65], [-3.07, 2.52, 0.15]],
  ];
  wirePaths.forEach((pts, idx) => addCableBundle(pts, 0.007 + (idx % 3) * 0.0035));

  // Long Floor 4 Corridor (colliders preserved 100%, static visuals rendered by Cycles baked shell!)
  addBox(2.55, 0.16, 22.4, matTileCorr, 0, F4Y - 0.08, -13.8, { cast: false, bakedHide: USE_BAKED_SHELL });
  addBox(2.65, 0.20, 22.4, matCeiling,  0, F4Y + 3.15, -13.8, { cast: false, bakedHide: USE_BAKED_SHELL });
  addBox(2.65, 3.2,  0.22, matGrimeWall, 0, F4Y + 1.55, -25.05, { collide: true, minY: F4Y - 0.2, maxY: F4Y + 3.1, bakedHide: USE_BAKED_SHELL });
  addBox(0.20, 3.2, 19.1, matOchreLong, -1.35, F4Y + 1.55, -12.15, { collide: true, minY: F4Y - 0.2, maxY: F4Y + 3.1, bakedHide: USE_BAKED_SHELL });
  addBox(0.20, 3.2, 2.35, matOchreWall, -1.35, F4Y + 1.55, -23.88, { collide: true, minY: F4Y - 0.2, maxY: F4Y + 3.1, bakedHide: USE_BAKED_SHELL });
  addBox(0.20, 0.92, 1.10, matOchreWall, -1.35, F4Y + 2.66, -22.20, { cast: false, bakedHide: USE_BAKED_SHELL });
  // Wooden baseboards & soft wall-floor AO contact strips along both corridor walls
  addBox(0.055, 0.15, 19.0, matBaseboard, -1.23, F4Y + 0.075, -12.15, { cast: false });
  addBox(0.055, 0.15, 22.4, matBaseboard,  1.20, F4Y + 0.075, -13.8,  { cast: false });
  addWallAOStrip(-1.05, F4Y, -13.8, 22.2, 0.42, 0, 0.62);
  addWallAOStrip( 1.05, F4Y, -13.8, 22.2, 0.42, Math.PI, 0.58);

  // Structural concrete pilasters, ceiling cross-beams & angled haunch brackets
  for (let z = -3.0; z >= -24.5; z -= 4.35) {
    addBox(0.22, 3.05, 0.28, matConcrete, -1.16, F4Y + 1.52, z, { bakedHide: USE_BAKED_SHELL });
    addBox(0.26, 3.05, 0.30, matConcrete,  1.26, F4Y + 1.52, z, { bakedHide: USE_BAKED_SHELL });
    addBox(2.60, 0.26, 0.30, matConcrete,  0.0,  F4Y + 2.94, z, { bakedHide: USE_BAKED_SHELL });
    addBox(2.54, 0.045, 0.34, matConcrete, 0.0,  F4Y + 2.80, z, { cast: false });
    addBox(0.26, 0.22, 0.26, matConcrete, -0.98, F4Y + 2.76, z, { rz: 0.45 });
    addBox(0.26, 0.22, 0.26, matConcrete,  1.06, F4Y + 2.76, z, { rz: -0.45 });
  }
  // Weathered plaster crack & damp-stain decals along Floor 4 ochre wall
  [[-4.2, 1.85], [-8.0, 1.62], [-13.6, 1.92], [-19.4, 1.55], [-23.7, 1.78]].forEach(([cz, cy], idx) => {
    addWallCrackDecal(-1.24, F4Y + cy, cz, 1.15 + (idx % 2) * 0.35, 1.35, Math.PI / 2, 0.58);
  });

  // Right open-air parapet + weathered chuồng cọp iron grille + authentic EYNyD8_3 corridor clutter!
  addBox(0.22, 1.06, 22.4, matOchreLong, 1.32, F4Y + 0.53, -13.8, { collide: true, minY: F4Y - 0.2, maxY: F4Y + 3.1, bakedHide: USE_BAKED_SHELL });
  addBox(0.28, 0.08, 22.4, matConcrete,  1.32, F4Y + 1.08, -13.8, { bakedHide: USE_BAKED_SHELL });

  // Warm sunlit golden-brown bamboo mành tre blinds (EYNyD8_3!)
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.bamboo_blind) {
    [-5.2, -13.9, -18.2].forEach((bz) => {
      AAA.spawnGLB("bamboo_blind", { height: 1.42, x: 1.19, y: F4Y + 1.50, z: bz, ry: Math.PI / 2, parent: scene, envMapIntensity: 0.60 });
    });
  }
  // Sun-faded dusty matte terracotta-red basin flush against parapet + leaning weathered green shutter & timber plank (EYNyD8_3!)
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.red_plastic_basin) {
    addContactShadow(1.06, F4Y, -6.40, 0.52, 0.52, 0.50);
    AAA.spawnGLB("red_plastic_basin", { height: 0.21, x: 1.10, y: F4Y + 0.02, z: -6.40, ry: -0.18, rz: 1.16, parent: scene, envMapIntensity: 0.48 });
  }
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.leaning_shutter_plank) {
    addContactShadow(1.08, F4Y, -7.40, 0.40, 1.25, 0.48);
    AAA.spawnGLB("leaning_shutter_plank", { height: 0.72, x: 1.12, y: F4Y, z: -7.40, ry: -Math.PI / 2, parent: scene, envMapIntensity: 0.48 });
  }
  // Lush asymmetric sunlit tropical balcony palm clusters (2-3 organic groups, NOT an even row — EYNyD8_3!)
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.tropical_palm_pot) {
    const palmClusters = [
      // Cluster 1: sunlit pillar bay near Room 401/402
      [-8.35, 1.00, 0.5, 1.18], [-8.92, 0.96, 2.1, 0.84],
      // Cluster 2: mid-corridor balcony corner
      [-13.55, 1.00, 1.4, 1.26], [-14.15, 0.98, 3.0, 0.92], [-14.55, 1.04, 0.2, 0.74],
      // Cluster 3: far corridor end near Room 404
      [-23.25, 0.96, 2.4, 1.12], [-23.85, 1.02, 0.9, 0.82],
    ];
    palmClusters.forEach(([pz, px, pry, ph]) => {
      addContactShadow(px, F4Y, pz, 0.56, 0.56, 0.52);
      AAA.spawnGLB("tropical_palm_pot", { height: ph, x: px, y: F4Y, z: pz, ry: pry, parent: scene, envMapIntensity: 0.58 });
    });
    // Parapet-top sunlit planter catching golden sky light!
    AAA.spawnGLB("tropical_palm_pot", { height: 0.82, x: 1.22, y: F4Y + 1.12, z: -8.60, ry: 1.2, parent: scene, envMapIntensity: 0.65 });
  }
  // Rusted vintage bicycle wheel peeking in sunlit corridor foreground & landing (EYNyD8_3!)
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.bicycle_wheel) {
    AAA.spawnGLB("bicycle_wheel", { height: 0.72, x: 1.08, y: F4Y, z: -3.65, ry: 1.42, rz: 0.14, parent: scene, envMapIntensity: 0.68 });
    AAA.spawnGLB("bicycle_wheel", { height: 0.70, x: 1.06, y: F4Y, z: -5.45, ry: 1.38, rz: 0.16, parent: scene, envMapIntensity: 0.68 });
  }
  // Wooden shoe racks with sandals + white water/gas jug (EYNyD8_1/2/3!)
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.shoe_rack) {
    addContactShadow(-0.98, F4Y, -4.15, 0.55, 0.85, 0.50);
    AAA.spawnGLB("shoe_rack", { height: 0.58, x: -0.98, y: F4Y, z: -4.15, ry: Math.PI / 2, parent: scene, envMapIntensity: 0.55 });
    addContactShadow(-0.98, F4Y, -14.75, 0.55, 0.85, 0.50);
    AAA.spawnGLB("shoe_rack", { height: 0.58, x: -0.98, y: F4Y, z: -14.75, ry: Math.PI / 2, parent: scene, envMapIntensity: 0.55 });
  }
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.ceramic_vase_jug) {
    AAA.spawnGLB("ceramic_vase_jug", { height: 0.46, x: -0.96, y: F4Y, z: -4.78, ry: 0.4, parent: scene, envMapIntensity: 0.60 });
    AAA.spawnGLB("ceramic_vase_jug", { height: 0.46, x: -0.96, y: F4Y, z: -23.15, ry: 1.2, parent: scene, envMapIntensity: 0.60 });
  }
  // Hanging laundry cloths on balcony iron cage (EYNyD8_3!)
  [-3.85, -11.4, -15.6].forEach((lz, i) => {
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.64), matLaundry);
    cloth.position.set(1.22, F4Y + 2.42, lz);
    cloth.rotation.y = Math.PI / 2 + (i % 2 ? 0.12 : -0.10);
    cloth.castShadow = true;
    scene.add(cloth);
    laundryMeshes.push({ mesh: cloth, phase: i * 1.7 });
  });
  for (let z = -3.1; z >= -22.6; z -= 0.28) addBox(0.024, 1.98, 0.024, matRustIron, 1.32, F4Y + 2.07, z, { recv: false });
  addBox(0.038, 0.038, 19.8, matRustIron, 1.32, F4Y + 1.65, -12.8);
  addBox(0.038, 0.038, 19.8, matRustIron, 1.32, F4Y + 2.38, -12.8);
  addBox(0.042, 0.032, 19.8, matRustIron, 1.32, F4Y + 1.15, -12.8); // Lower welded rail
  buildBreezeWall(1.32, -25.0, -22.8, F4Y, F4Y + 3.05);
  [-5.2, -9.6, -14.0, -18.4].forEach((mz) => addMoonlightShaft(0.55, F4Y + 1.55, mz, 2.35, 2.65));
  // Soft golden afternoon sunbeam shafts slanting through Floor 4 breeze-block screen (EYNyD8_2)
  addMoonlightShaft(1.05, F4Y + 1.58, -0.35, 2.20, 2.45);
  addMoonlightShaft(0.85, F4Y + 1.52, -1.45, 2.10, 2.35);

  // Exposed 1990s ceramic-insulator wall wiring & overhead cable bundles
  addCableBundle([[-1.12, 2.75, -2.5], [-1.08, 2.52, -7.2], [-1.14, 2.68, -12.0], [-1.06, 2.48, -17.5], [-1.12, 2.72, -24.5]], 0.019);
  addCableBundle([[-1.10, 2.68, -2.5], [-1.04, 2.44, -8.5], [-1.11, 2.62, -14.2], [-1.05, 2.54, -20.5], [-1.10, 2.66, -24.5]], 0.013);
  addCeramicInsulatorRun(-1.24, F4Y + 2.46, -3.2, -24.0, 1.8);

  const matTransom = new THREE.MeshStandardMaterial({ map: transomTex, roughness: 0.62, metalness: 0.08 });
  function addDoorFrame(zCenter, plaqueNum, yBase = 0) {
    // Deep recessed wooden jambs + stepped outer architrave trim + glazed transom window
    addBox(0.16, 2.62, 0.095, matDarkWoodTrim, -1.21, yBase + 1.31, zCenter - 0.55);
    addBox(0.16, 2.62, 0.095, matDarkWoodTrim, -1.21, yBase + 1.31, zCenter + 0.55);
    addBox(0.18, 0.11, 1.22,  matDarkWoodTrim, -1.20, yBase + 2.22, zCenter); // Transom rail
    addBox(0.18, 0.09, 1.24,  matAltarWood, -1.19, yBase + 2.62, zCenter); // Top lintel molding
    // Glazed/louvered transom above door
    addBox(0.05, 0.34, 1.02, matTransom, -1.24, yBase + 2.42, zCenter, { cast: false });
    // Brass threshold strip
    addBox(0.16, 0.016, 1.04, matBrass, -1.22, yBase + 0.008, zCenter, { cast: false });
    // Iconic blue enamel Vietnamese room plaque
    addBox(0.022, 0.14, 0.27, new THREE.MeshStandardMaterial({ map: makeRoomPlaqueTex(plaqueNum), roughness: 0.50, metalness: 0.28 }), -1.17, yBase + 2.75, zCenter, { cast: false });
  }

  // Room 401 (Sun-Bleached Turquoise-Green Louvered Cửa Chớp Xanh with Round Black Knobs — EYNyD8_3!)
  addDoorFrame(-5.5, "401", F4Y);
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.green_shutter_door) {
    AAA.spawnGLB("green_shutter_door", { height: 2.16, x: -1.22, y: F4Y, z: -5.5, ry: Math.PI / 2, parent: scene, envMapIntensity: 0.56 });
  } else {
    addBox(0.06, 2.16, 1.0, matDoorWorn, -1.22, F4Y + 1.08, -5.5);
  }

  // Hide Spot #2: Louvered Corridor Cabinet beside Room 402
  const hideSpot402 = addHideWardrobe("f4_402", -0.86, F4Y, -9.2, Math.PI / 2, "Trốn vào tủ hành lang", "Hide in corridor cabinet");

  // Room 402 (Ajar — Ghost Peeks Around Here!)
  addDoorFrame(-11.2, "402", F4Y);
  const door402Pivot = new THREE.Group();
  door402Pivot.position.set(-1.24, F4Y, -10.7);
  scene.add(door402Pivot);
  addBox(0.06, 2.16, 1.0, matDoorWorn, 0, 1.08, -0.5, { parent: door402Pivot });
  door402Pivot.rotation.y = 0.28;
  addBox(0.08, 2.18, 1.0, new THREE.MeshBasicMaterial({ color: 0x020204 }), -1.36, F4Y + 1.08, -11.2, { cast: false, recv: false });

  // Room 403 (Colonial Green Louvered Door + Shutter + Sparking Meter Box with Room 404 Key)
  addDoorFrame(-16.5, "403", F4Y);
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.green_shutter_door) {
    AAA.spawnGLB("green_shutter_door", { height: 2.16, x: -1.22, y: F4Y, z: -16.5, ry: Math.PI / 2, parent: scene, envMapIntensity: 0.56 });
  } else {
    addBox(0.06, 2.16, 1.0, matDoorRed, -1.22, F4Y + 1.08, -16.5);
  }
  addBox(0.05, 0.14, 0.04, matBrass, -1.18, F4Y + 1.04, -16.08);
  addBox(0.07, 1.24, 0.96, matShutter, -1.22, F4Y + 1.56, -15.05);
  addBox(0.16, 0.48, 0.36, matMeter, -1.18, F4Y + 1.48, -18.35);
  addBox(0.24, 0.03, 0.44, matDarkWood, -1.12, F4Y + 1.16, -18.35);
  const key404Mesh = new THREE.Group();
  key404Mesh.position.set(-1.12, F4Y + 1.22, -18.35);
  addBox(0.025, 0.09, 0.025, matBrass, 0, 0, 0, { parent: key404Mesh });
  addBox(0.045, 0.045, 0.015, matBrass, 0, 0.05, 0, { parent: key404Mesh });
  scene.add(key404Mesh);

  // Room 404 Door (Enterable!)
  addDoorFrame(-22.2, "404", F4Y);
  addBox(0.07, 1.24, 0.96, matShutter, -1.22, F4Y + 1.56, -20.55);
  const door404Pivot = new THREE.Group();
  door404Pivot.position.set(-1.26, F4Y, -21.70);
  scene.add(door404Pivot);
  addBox(0.06, 2.16, 1.0, matDoorRed, 0, 1.08, -0.50, { parent: door404Pivot });
  addBox(0.06, 0.14, 0.04, matBrass, 0.04, 1.04, -0.88, { parent: door404Pivot });
  let door404Open = false, door404Angle = 0;
  colliders.push({ minX: -1.42, maxX: -1.12, minZ: -22.72, maxZ: -21.68, minY: F4Y - 0.1, maxY: F4Y + 2.5, active: () => !door404Open });

  addPottedPlant(0.95, F4Y, -4.65);
  addPottedPlant(0.95, F4Y, -7.8, true);
  addPottedPlant(0.94, F4Y, -12.6);
  addPottedPlant(0.92, F4Y, -17.5);
  addPottedPlant(0.88, F4Y, -24.4);

  // --- Room 404 Interior (Cycles Baked GI Shell + Altar + Vintage Rạng Đông Thermos + Hiding Wardrobe) ---
  const rMidX = -4.05, rMidZ = -22.0;
  addBox(5.6, 0.16, 5.7, matTileRoom, rMidX, F4Y - 0.08, rMidZ, { cast: false, bakedHide: USE_BAKED_SHELL });
  addBox(5.6, 0.20, 5.7, matCeiling,  rMidX, F4Y + 3.12, rMidZ, { cast: false, bakedHide: USE_BAKED_SHELL });
  addBox(0.22, 3.2, 5.8, matGrimeWall, -6.85, F4Y + 1.55, rMidZ, { collide: true, minY: F4Y - 0.2, maxY: F4Y + 3.1, bakedHide: USE_BAKED_SHELL });
  addBox(5.7,  3.2, 0.22, matOchreWall, rMidX, F4Y + 1.55, -24.85, { collide: true, minY: F4Y - 0.2, maxY: F4Y + 3.1, bakedHide: USE_BAKED_SHELL });
  addBox(5.7,  3.2, 0.22, matOchreWall, rMidX, F4Y + 1.55, -19.15, { collide: true, minY: F4Y - 0.2, maxY: F4Y + 3.1, bakedHide: USE_BAKED_SHELL });
  addBox(0.05, 0.14, 5.6, matBaseboard, -6.72, F4Y + 0.07, rMidZ, { cast: false });

  // LD2: Room 404 chiaroscuro — outer wall edges & ceiling corners fall into deep shadow around the altar focus
  {
    // One soft vignette decal per wall: dark at the outer edges/corners, clear around the altar focus
    const vig = (drawFn) => makeCanvasTex(512, 320, drawFn, false);
    const altarWallVig = vig((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const g = ctx.createRadialGradient(w * 0.5, h * 0.50, h * 0.22, w * 0.5, h * 0.50, w * 0.60);
      g.addColorStop(0.0, "rgba(0,0,0,0)");
      g.addColorStop(0.45, "rgba(0,0,0,0.16)");
      g.addColorStop(0.8, "rgba(0,0,0,0.52)");
      g.addColorStop(1.0, "rgba(0,0,0,0.80)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const t = ctx.createLinearGradient(0, 0, 0, h * 0.35);
      t.addColorStop(0, "rgba(0,0,0,0.55)"); t.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = t; ctx.fillRect(0, 0, w, h * 0.35);
    });
    const sideWallVig = vig((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      // dark toward the altar-wall end (left side of canvas) and toward ceiling
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "rgba(0,0,0,0.78)"); g.addColorStop(0.35, "rgba(0,0,0,0.34)"); g.addColorStop(0.75, "rgba(0,0,0,0.06)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const t = ctx.createLinearGradient(0, 0, 0, h * 0.4);
      t.addColorStop(0, "rgba(0,0,0,0.5)"); t.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = t; ctx.fillRect(0, 0, w, h * 0.4);
    });
    const sideWallVigFlip = vig((ctx, w, h) => {
      ctx.translate(w, 0); ctx.scale(-1, 1);
      ctx.drawImage(sideWallVig.image, 0, 0);
    });
    const decal = (tex, pw, ph, x, y, z, ry) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
      m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 2; scene.add(m);
    };
    const xw = -6.722; // just in front of altar wall inner face (-6.74)
    decal(altarWallVig, 5.6, 3.05, xw, F4Y + 1.52, rMidZ, Math.PI / 2);
    decal(sideWallVig, 5.5, 3.05, rMidX, F4Y + 1.52, -24.725, 0);
    decal(sideWallVigFlip, 5.5, 3.05, rMidX, F4Y + 1.52, -19.275, Math.PI);
  }

  // Hide Spot #1: Wooden Louvered Wardrobe inside Room 404 (North-West corner facing room/altar)
  const hideSpot404 = addHideWardrobe("f4_room404", -5.25, F4Y, -24.32, 0, "Trốn trong tủ quần áo", "Hide in wooden wardrobe");

  // Room 404 Wall-Floor AO strips, ceiling cross-beam & plaster crack decals
  addWallAOStrip(-6.54, F4Y, rMidZ, 5.5, 0.45, 0, 0.65);
  addWallAOStrip(rMidX, F4Y, -24.54, 5.5, 0.45, -Math.PI / 2, 0.55);
  addWallAOStrip(rMidX, F4Y, -19.46, 5.5, 0.45,  Math.PI / 2, 0.55);
  addBox(5.6, 0.22, 0.26, matConcrete, rMidX, F4Y + 2.98, -22.0);
  addWallCrackDecal(-6.72, F4Y + 1.95, -23.35, 1.25, 1.45, Math.PI / 2, 0.68);
  addWallCrackDecal(-6.72, F4Y + 1.85, -20.55, 1.10, 1.35, Math.PI / 2, 0.62);

  // Ancestral Altar (AAA Poly Haven CC0 GLBs + Painted Vietnamese Lacquer Plaque & Portrait)
  addContactShadow(-6.28, F4Y, -22.0, 1.05, 1.92, 0.82);
  let altarTopY = F4Y + 1.08;
  colliders.push({ minX: -6.72, maxX: -5.88, minZ: -22.85, maxZ: -21.15, minY: F4Y - 0.1, maxY: F4Y + 1.5, active: () => true });

  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.chinese_console_table) {
    const tbl = AAA.spawnGLB("chinese_console_table", {
      height: 1.08, x: -6.28, y: F4Y, z: -22.0, ry: Math.PI / 2,
      parent: scene, envMapIntensity: 0.88, tintHex: 0xc8a496
    });
    altarTopY = F4Y + tbl.size.y;
  } else {
    addBox(0.72, 1.08, 1.58, matAltarWood, -6.28, F4Y + 0.54, -22.0);
  }

  // Painted Gilded Red-and-Black Lacquer "PHÚC ĐỨC" Plaque in Beveled Rosewood Frame
  addBox(0.055, 0.66, 1.18, matAltarWood, -6.58, F4Y + 2.06, -22.0);
  const plaqueMat = new THREE.MeshPhysicalMaterial({
    map: (AAA.artTex && AAA.artTex.phuc_duc_plaque) || altarPlaqueTex,
    roughness: 0.52, metalness: 0.14, clearcoat: 0.22, clearcoatRoughness: 0.38, envMapIntensity: 0.55
  });
  const plaquePlane = new THREE.Mesh(new THREE.PlaneGeometry(1.10, 0.60), plaqueMat);
  plaquePlane.position.set(-6.548, F4Y + 2.06, -22.0);
  plaquePlane.rotation.y = Math.PI / 2;
  scene.add(plaquePlane);

  // Grandmother's Vintage Ancestor Portrait on Carved Rosewood Altar Riser (clears the incense urn cleanly!)
  addBox(0.18, 0.14, 0.36, matAltarWood, -6.44, altarTopY + 0.07, -22.0);
  const riserTopY = altarTopY + 0.14;
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.standing_picture_frame_01) {
    AAA.spawnGLB("standing_picture_frame_01", {
      height: 0.38, x: -6.45, y: riserTopY, z: -22.0, ry: Math.PI / 2,
      parent: scene, envMapIntensity: 0.72
    });
  }
  const portraitMat = new THREE.MeshStandardMaterial({
    map: (AAA.artTex && AAA.artTex.ancestor_portrait) || portraitTex,
    roughness: 0.58, metalness: 0.04
  });
  const portraitMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.31), portraitMat);
  portraitMesh.position.set(-6.41, riserTopY + 0.195, -22.0);
  portraitMesh.rotation.y = Math.PI / 2;
  scene.add(portraitMesh);

  // Real Poly Haven Ceramic Incense Urn + 3 Glowing Incense Sticks + Embers
  let urnTopY = altarTopY + 0.21;
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.antique_ceramic_vase_01) {
    const urn = AAA.spawnGLB("antique_ceramic_vase_01", {
      height: 0.21, x: -6.18, y: altarTopY, z: -22.0, ry: 0.4,
      parent: scene, envMapIntensity: 0.90
    });
    urnTopY = altarTopY + urn.size.y;
  }
  const stickMat = new THREE.MeshStandardMaterial({ color: 0x6b281c, roughness: 0.88 });
  const emberMat = new THREE.MeshBasicMaterial({ color: 0xff6e18 });
  const emberGlowTex = makeCanvasTex(64, 64, (ctx, w, h) => {
    const gr = ctx.createRadialGradient(w/2, h/2, 2, w/2, h/2, w/2);
    gr.addColorStop(0, "rgba(255,220,120,1.0)");
    gr.addColorStop(0.35, "rgba(255,96,24,0.75)");
    gr.addColorStop(1, "rgba(255,30,0,0)");
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
  });
  const candleFlameTex = makeCanvasTex(64, 96, (ctx, w, h) => {
    const gr = ctx.createRadialGradient(w/2, h*0.58, 2, w/2, h*0.50, w*0.48);
    gr.addColorStop(0, "rgba(255,252,225,1.0)");
    gr.addColorStop(0.32, "rgba(255,186,66,0.88)");
    gr.addColorStop(0.68, "rgba(255,92,20,0.42)");
    gr.addColorStop(1, "rgba(255,40,0,0)");
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
  });
  const emberGlowSprites = [];
  const altarEmberLight = new THREE.PointLight(0xff6b22, 1.4, 2.8, 1.9);
  altarEmberLight.position.set(-6.12, urnTopY + 0.22, -22.0);
  scene.add(altarEmberLight);
  [-0.030, 0, 0.030].forEach((dz, i) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.23, 6), stickMat);
    st.position.set(-6.18, urnTopY + 0.10, -22.0 + dz);
    st.rotation.z = (i - 1) * 0.05;
    scene.add(st);
    const tipY = urnTopY + 0.215;
    const em = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), emberMat);
    em.position.set(-6.18, tipY, -22.0 + dz); scene.add(em);
    const eg = new THREE.Sprite(new THREE.SpriteMaterial({ map: emberGlowTex, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false }));
    eg.position.set(-6.18, tipY, -22.0 + dz); eg.scale.set(0.10, 0.10, 1); scene.add(eg);
    emberGlowSprites.push(eg);
  });

  // Real Poly Haven Brass Candleholders (Left & Right) + Warm Flickering Flame Sprites
  const candleFlameSprites = [];
  [-22.38, -21.62].forEach((cz, idx) => {
    let chTopY = altarTopY + 0.25;
    if (AAA.spawnGLB && AAA.glbs && AAA.glbs.brass_candleholders) {
      const ch = AAA.spawnGLB("brass_candleholders", {
        nodeName: "brass_candleholder_01", height: 0.26, x: -6.20, y: altarTopY, z: cz, ry: idx === 0 ? 0.3 : -0.4,
        parent: scene, envMapIntensity: 1.15
      });
      chTopY = altarTopY + ch.size.y;
    }
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: candleFlameTex, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false }));
    fl.position.set(-6.20, chTopY + 0.04, cz);
    fl.scale.set(0.15, 0.21, 1);
    scene.add(fl);
    candleFlameSprites.push(fl);
  });

  // Real Poly Haven Brass Diya Oil Lamp on Altar
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.brass_diya_lantern) {
    AAA.spawnGLB("brass_diya_lantern", {
      height: 0.11, x: -6.06, y: altarTopY, z: -21.82, ry: 0.8,
      parent: scene, envMapIntensity: 1.2
    });
  }

  // Real Poly Haven Carved Wooden Offering Plate + Real Apple Models
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.carved_wooden_plate) {
    const plt = AAA.spawnGLB("carved_wooden_plate", {
      height: 0.042, x: -6.16, y: altarTopY, z: -22.58,
      parent: scene, envMapIntensity: 0.85
    });
    const plateTopY = altarTopY + plt.size.y * 0.72;
    if (AAA.glbs.food_apple_01) {
      [[-0.032, -0.025, 0.2], [0.035, -0.015, 1.4], [0.0, 0.032, 2.5]].forEach(([fx, fz, rot]) => {
        AAA.spawnGLB("food_apple_01", {
          height: 0.072, x: -6.16 + fx, y: plateTopY, z: -22.58 + fz, ry: rot,
          parent: scene, envMapIntensity: 0.85
        });
      });
    }
  }

  const altarBulbMat = new THREE.MeshBasicMaterial({ color: 0xff2818 });
  [-22.70, -21.30].forEach((az) => {
    const bm = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), altarBulbMat);
    bm.position.set(-6.34, altarTopY + 0.18, az); scene.add(bm);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: redGlowTex, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.position.set(-6.32, altarTopY + 0.18, az); sp.scale.set(0.46, 0.46, 1); scene.add(sp);
  });
  const keepsakeGroup = new THREE.Group();
  keepsakeGroup.position.set(-6.08, altarTopY + 0.055, -21.34);
  addBox(0.18, 0.09, 0.24, matBrass, 0, 0, 0, { parent: keepsakeGroup });
  addBox(0.19, 0.02, 0.25, matDarkWood, 0, 0.048, 0, { parent: keepsakeGroup });
  scene.add(keepsakeGroup);

  // Room 404 Living Table + Detailed Vintage Phích Rạng Đông Thermos + Porcelain Tray/Cups + Radio
  addContactShadow(-3.75, F4Y, -20.55, 1.30, 1.70, 0.70);
  addContactShadow(-3.05, F4Y, -20.55, 0.56, 0.56, 0.62);
  addBox(0.95, 0.05, 1.35, matDarkWood, -3.75, F4Y + 0.74, -20.55, { collide: true, minY: F4Y - 0.1, maxY: F4Y + 1.2 });
  [[-0.4, -0.58], [0.4, -0.58], [-0.4, 0.58], [0.4, 0.58]].forEach(([lx, lz]) => {
    addBox(0.055, 0.74, 0.055, matDarkWood, -3.75 + lx, F4Y + 0.37, -20.55 + lz);
  });
  const roomStool = createWoodenStool(F4Y);
  roomStool.position.set(-3.05, F4Y, -20.55);

  // Detailed Phích Rạng Đông Thermos (metallic floral body + aluminum shoulder + cup cap + curved handle!)
  const thermosGrp = new THREE.Group();
  thermosGrp.position.set(-3.98, F4Y + 0.765, -20.92);
  scene.add(thermosGrp);
  const tBody = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.27, 16), new THREE.MeshStandardMaterial({ map: thermosTex, roughness: 0.38, metalness: 0.45 }));
  tBody.position.y = 0.145; tBody.castShadow = true; thermosGrp.add(tBody);
  const tBase = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.076, 0.025, 16), matAluminum);
  tBase.position.y = 0.012; thermosGrp.add(tBase);
  const tShoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.069, 0.065, 16), matAluminum);
  tShoulder.position.y = 0.312; thermosGrp.add(tShoulder);
  const tCap = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.043, 0.058, 16), new THREE.MeshStandardMaterial({ color: 0xd6cdb8, roughness: 0.42 }));
  tCap.position.y = 0.372; thermosGrp.add(tCap);
  const tHandle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.009, 6, 12, Math.PI * 1.15), matDarkWood);
  tHandle.position.set(0.062, 0.20, 0); tHandle.rotation.z = -Math.PI / 2; thermosGrp.add(tHandle);

  // Porcelain Tea Tray + Teapot + 2 Saucers & Teacups
  addBox(0.32, 0.015, 0.44, matAltarWood, -3.72, F4Y + 0.772, -20.62);
  [-20.72, -20.52].forEach((cz) => {
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.036, 0.012, 12), matPorcelain);
    saucer.position.set(-3.72, F4Y + 0.785, cz); scene.add(saucer);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.052, 12), matPorcelain);
    cup.position.set(-3.72, F4Y + 0.815, cz); scene.add(cup);
  });
  addBox(0.14, 0.19, 0.34, new THREE.MeshStandardMaterial({ map: radioFaceTex, roughness: 0.6 }), -3.65, F4Y + 0.86, -20.15, { ry: -0.35 });
  addBox(1.18, 1.32, 0.08, matShutter, -4.45, F4Y + 1.62, -19.24);
  addBox(0.38, 0.54, 0.02, new THREE.MeshStandardMaterial({ map: (AAA.artTex && AAA.artTex.hanoi_1994_calendar) || calendarTex, roughness: 0.86 }), -4.05, F4Y + 1.68, -24.72, { cast: false });
  addBox(0.98, 2.14, 0.07, matDoorWorn, -2.55, F4Y + 1.07, -24.72);
  addBox(1.12, 0.10, 0.12, matDarkWood, -2.55, F4Y + 2.18, -24.72);

  // =========================================================================
  //  2. WALKABLE TWO-FLIGHT CONCRETE STAIRWELL (Floor 4 y=0 <-> Floor 3 y=-3.6)
  // =========================================================================
  // Flight 1 (colliders & baked GI shell!)
  for (let i = 0; i < 10; i++) {
    const sy = -0.09 - i * 0.18;
    const sz = 1.48 + i * 0.36;
    addBox(1.92, 0.22, 0.38, matConcrete, -2.15, sy, sz, { cast: false, bakedHide: USE_BAKED_SHELL });
  }
  addBox(0.30, 0.10, 3.95, matConcrete, -2.15, -0.88, 3.1, { rx: 0.465, cast: false, bakedHide: USE_BAKED_SHELL });
  addBox(4.0, 0.22, 1.9, matConcrete, -1.15, -1.91, 5.8, { cast: false, bakedHide: USE_BAKED_SHELL });
  for (let i = 0; i < 10; i++) {
    const sy = -1.89 - i * 0.18;
    const sz = 4.72 - i * 0.36;
    addBox(1.88, 0.22, 0.38, matConcrete, -0.12, sy, sz, { cast: false, bakedHide: USE_BAKED_SHELL });
  }
  addBox(0.16, 4.9, 3.65, matGrimeWall, -1.12, -1.35, 3.1, { collide: true, minY: -3.8, maxY: 1.2, bakedHide: USE_BAKED_SHELL });
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.stair_handrail) {
    AAA.spawnGLB("stair_handrail", { depth: 3.65, x: -1.12, y: -1.80, z: 3.12, ry: Math.PI, parent: scene, envMapIntensity: 0.62 });
  }
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.stair_handrail_up) {
    AAA.spawnGLB("stair_handrail_up", { depth: 3.60, x: -1.04, y: 0.02, z: 3.20, ry: Math.PI, parent: scene, envMapIntensity: 0.62 });
  }
  addBox(0.22, 7.2, 5.6, matGrimeWall, -3.22, -0.35, 4.0, { collide: true, minY: -3.8, maxY: 3.1, bakedHide: USE_BAKED_SHELL });
  addBox(0.22, 7.2, 5.6, matGrimeWall,  0.92, -0.35, 4.0, { collide: true, minY: -3.8, maxY: 3.1, bakedHide: USE_BAKED_SHELL });
  addBox(4.4,  0.22, 5.6, matCeiling,  -1.15,  3.15, 4.0, { cast: false, bakedHide: USE_BAKED_SHELL });
  addBox(4.4, 2.5, 0.22, matGrimeWall, -1.15, -2.55, 6.75, { collide: true, minY: -3.8, maxY: 3.1, bakedHide: USE_BAKED_SHELL });
  addBox(4.4, 1.5, 0.22, matGrimeWall, -1.15,  2.45, 6.75, { bakedHide: USE_BAKED_SHELL });
  addBox(1.4, 3.2, 0.22, matGrimeWall, -2.65,  0.15, 6.75, { bakedHide: USE_BAKED_SHELL });
  addBox(1.4, 3.2, 0.22, matGrimeWall,  0.35,  0.15, 6.75, { bakedHide: USE_BAKED_SHELL });
  // 3 Nested receding concrete frames creating that iconic deep Escher-like architectural lightwell!
  [0, 1, 2].forEach((d) => {
    const zOff = 6.82 + d * 0.42;
    const sc = 1.0 - d * 0.16;
    const w = 1.65 * sc, h = 2.85 * sc;
    addBox(w + 0.18, 0.16, 0.36, matOchreWall, -1.15, 0.15 + h/2, zOff);
    addBox(w + 0.18, 0.16, 0.36, matOchreWall, -1.15, 0.15 - h/2, zOff);
    addBox(0.16, h, 0.36, matOchreWall, -1.15 - w/2, 0.15, zOff);
    addBox(0.16, h, 0.36, matOchreWall, -1.15 + w/2, 0.15, zOff);
  });

  // =========================================================================
  //  3. FLOOR 3 ARCHITECTURE (y = -3.6)
  // =========================================================================
  const F3Y = -3.6;
  // Floor 3 Landing (x: -3.2 .. 2.2, z: -2.6 .. 1.35)
  addBox(5.4, 0.16, 4.0, matTileLand, -0.5, F3Y - 0.08, -0.6, { cast: false });
  addBox(5.4, 0.18, 3.9, matCeiling,  -0.5, F3Y + 3.05, -0.6, { cast: false });
  addBox(0.22, 3.1, 4.0, matGrimeWall, -3.2, F3Y + 1.55, -0.6, { collide: true, minY: F3Y - 0.2, maxY: F3Y + 3.0 });
  addBox(1.95, 3.1, 0.22, matOchreWall, -2.22, F3Y + 1.55, -2.6, { collide: true, minY: F3Y - 0.2, maxY: F3Y + 3.0 });
  addBox(1.0,  3.1, 0.22, matOchreWall,  1.72, F3Y + 1.55, -2.6, { collide: true, minY: F3Y - 0.2, maxY: F3Y + 3.0 });
  addBox(0.22, 3.1, 4.0, matGrimeWall,  2.18, F3Y + 1.55, -0.6, { collide: true, minY: F3Y - 0.2, maxY: F3Y + 3.0 });
  // South wall behind Floor 3 Landing (east of Flight 2 foot)
  addBox(1.4, 3.1, 0.22, matGrimeWall, 1.55, F3Y + 1.55, 1.35, { collide: true, minY: F3Y - 0.2, maxY: F3Y + 3.0 });

  // Ground-Floor Exit Iron Gate (*Cửa Sắt Xếp*) on Floor 3 West under stairs (x: -3.1 .. -1.2, z = 1.32)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(-2.15, F3Y, 1.32);
  scene.add(gateGroup);
  addBox(1.85, 0.07, 0.07, matRustIron, 0, 2.38, 0, { parent: gateGroup });
  addBox(1.85, 0.07, 0.07, matRustIron, 0, 0.08, 0, { parent: gateGroup });
  addBox(1.85, 0.05, 0.05, matRustIron, 0, 1.22, 0, { parent: gateGroup });
  for (let bx = -0.84; bx <= 0.86; bx += 0.16) addBox(0.032, 2.32, 0.032, matRustIron, bx, 1.22, 0, { parent: gateGroup });
  addBox(0.11, 0.15, 0.06, matBrass, 0.72, 1.18, -0.05, { parent: gateGroup });
  // Dark ground-floor steps descending beyond the locked exit gate
  for (let i = 0; i < 6; i++) addBox(1.8, 0.22, 0.36, matConcrete, -2.15, F3Y - 0.16 - i*0.22, 1.6 + i*0.36, { cast: false });
  let gateOpen = false;
  colliders.push({ minX: -3.15, maxX: -1.15, minZ: 1.1, maxZ: 1.55, minY: F3Y - 0.2, maxY: F3Y + 2.5, active: () => !gateOpen });

  // Rusted Vintage Bicycle tucked beside Floor 3 Stairwell (GV_DSC_1695 homage!)
  const bike = new THREE.Group();
  bike.position.set(-2.65, F3Y, -0.35);
  bike.rotation.y = 0.22;
  scene.add(bike);
  const wheelGeo = new THREE.TorusGeometry(0.32, 0.022, 6, 16);
  const w1 = new THREE.Mesh(wheelGeo, matRustIron); w1.position.set(0, 0.34, -0.52); w1.rotation.y = Math.PI/2; bike.add(w1);
  const w2 = new THREE.Mesh(wheelGeo, matRustIron); w2.position.set(0, 0.34,  0.52); w2.rotation.y = Math.PI/2; bike.add(w2);
  addBox(0.03, 0.03, 0.98, matRustIron, 0, 0.66, 0, { parent: bike });
  addBox(0.03, 0.56, 0.03, matRustIron, 0, 0.56, 0.36, { parent: bike, rx: 0.22 });
  addBox(0.42, 0.03, 0.03, matRustIron, 0, 0.86, 0.44, { parent: bike });

  // Floor 3 Electrical Breaker Panel (*Tủ Điện Tổng*) on East Landing Wall + physical animated throw lever
  addBox(0.18, 0.72, 0.54, new THREE.MeshStandardMaterial({ map: breakerTex, roughness: 0.58, metalness: 0.42 }), 2.02, F3Y + 1.48, -1.05);
  const breakerLeverPivot = new THREE.Group();
  breakerLeverPivot.position.set(1.92, F3Y + 1.44, -0.82);
  addBox(0.03, 0.22, 0.03, matRustIron, 0, -0.10, 0, { parent: breakerLeverPivot });
  addBox(0.06, 0.04, 0.08, new THREE.MeshStandardMaterial({ color: 0x8e1e18, roughness: 0.5 }), 0, -0.20, 0, { parent: breakerLeverPivot });
  breakerLeverPivot.rotation.z = -0.55;
  scene.add(breakerLeverPivot);
  let breakerLeverAngle = -0.55;
  const breakerLedMat = new THREE.MeshBasicMaterial({ color: 0xff2218 });
  const breakerLed = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), breakerLedMat);
  breakerLed.position.set(1.91, F3Y + 1.72, -1.05); scene.add(breakerLed);
  const breakerLight = new THREE.PointLight(0xff2618, 0.95, 3.8, 1.8);
  breakerLight.position.set(1.75, F3Y + 1.65, -1.05); scene.add(breakerLight);

  // Floor 3 Corridor (x: -1.25 .. 1.25, z: -18.5 .. -2.6)
  addBox(2.55, 0.16, 15.9, matTileCorrF3, 0, F3Y - 0.08, -10.55, { cast: false });
  addBox(2.65, 0.20, 15.9, matCeiling,    0, F3Y + 3.08, -10.55, { cast: false });
  addBox(2.65, 3.1,  0.22, matGrimeWall,  0, F3Y + 1.55, -18.55, { collide: true, minY: F3Y - 0.2, maxY: F3Y + 3.0 });
  addBox(0.20, 3.1, 15.9, matGrimeWall, -1.35, F3Y + 1.55, -10.55, { collide: true, minY: F3Y - 0.2, maxY: F3Y + 3.0 });
  addBox(0.22, 1.06, 15.9, matOchreLong, 1.32, F3Y + 0.53, -10.55, { collide: true, minY: F3Y - 0.2, maxY: F3Y + 3.0 });
  addBox(0.28, 0.08, 15.9, matConcrete,  1.32, F3Y + 1.08, -10.55);
  for (let z = -3.1; z >= -18.0; z -= 0.30) addBox(0.024, 1.96, 0.024, matRustIron, 1.32, F3Y + 2.04, z, { recv: false });
  for (let z = -3.0; z >= -18.2; z -= 4.4) {
    addBox(0.22, 3.05, 0.28, matConcrete, -1.16, F3Y + 1.52, z);
    addBox(0.26, 3.05, 0.30, matConcrete,  1.26, F3Y + 1.52, z);
    addBox(2.60, 0.24, 0.28, matConcrete,  0.0,  F3Y + 2.95, z);
  }
  addCableBundle([[-1.12, F3Y + 2.7, -2.5], [-1.08, F3Y + 2.48, -9.0], [-1.12, F3Y + 2.66, -18.0]], 0.017);

  // Floor 3 Doors (301, 302, 303)
  addDoorFrame(-5.6, "301", F3Y); addBox(0.06, 2.16, 1.0, matDoorWorn, -1.22, F3Y + 1.08, -5.6);
  // Hide Spot #3: Floor 3 Wooden Storage Closet
  const hideSpotF3 = addHideWardrobe("f3_closet", -0.86, F3Y, -9.4, Math.PI / 2, "Trốn vào tủ kho Tầng 3", "Hide in Floor 3 storage closet");
  addDoorFrame(-12.6, "302", F3Y); addBox(0.06, 2.16, 1.0, matDoorRed, -1.22, F3Y + 1.08, -12.6);
  addDoorFrame(-16.4, "303", F3Y); addBox(0.06, 2.16, 1.0, matDoorWorn, -1.22, F3Y + 1.08, -16.4);

  // Wooden Cabinet outside Room 302 holding the Ceramic Fuse (*Cầu chì sứ*)!
  addBox(0.38, 0.92, 0.76, matDarkWood, -1.04, F3Y + 0.46, -13.9, { collide: true, minY: F3Y - 0.1, maxY: F3Y + 1.2 });
  const fuseMesh = new THREE.Group();
  fuseMesh.position.set(-1.02, F3Y + 0.97, -13.9);
  const fBody = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.12, 10), matPorcelain);
  fBody.rotation.z = Math.PI/2; fuseMesh.add(fBody);
  const fCap1 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.025, 10), matBrass);
  fCap1.rotation.z = Math.PI/2; fCap1.position.x = -0.055; fuseMesh.add(fCap1);
  const fCap2 = fCap1.clone(); fCap2.position.x = 0.055; fuseMesh.add(fCap2);
  scene.add(fuseMesh);
  const fuseGlow = new THREE.PointLight(0xffc978, 0.55, 2.2, 2.0);
  fuseGlow.position.set(-0.92, F3Y + 1.06, -13.9); scene.add(fuseGlow);

  // Hanging Laundry Sheets along Floor 3 Corridor (casting eerie swaying shadows!)
  [-6.8, -11.4, -14.8].forEach((lz, i) => {
    addBox(1.85, 0.015, 0.015, matRustIron, 0.25, F3Y + 2.52, lz);
    const shGeo = new THREE.PlaneGeometry(0.75, 1.08);
    shGeo.translate(0, -0.54, 0);
    const sheet = new THREE.Mesh(shGeo, matLaundry);
    sheet.position.set(0.42 + (i%2)*0.18, F3Y + 2.51, lz);
    sheet.rotation.y = (i%2 ? 0.18 : -0.15);
    sheet.castShadow = true;
    scene.add(sheet);
    laundryMeshes.push({ mesh: sheet, phase: i * 2.1 });
  });
  addPottedPlant(0.85, F3Y, -17.6);

  // Exterior Neighboring Tập Thể Block — LD2: misty opposite 1990s nhà tập thể across the courtyard
  const nightMistTex = makeCanvasTex(512, 512, (ctx, w, h) => {
    // Cool deep midnight-blue / teal atmospheric night mist gradient
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0.00, "#03070f");
    g.addColorStop(0.30, "#07131f");
    g.addColorStop(0.55, "#0d2230");
    g.addColorStop(0.72, "#14303c");
    g.addColorStop(0.86, "#0c1f2b");
    g.addColorStop(1.00, "#050b12");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // Soft drifting mist banks
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * w, y = h * (0.45 + Math.random() * 0.45);
      const rx = 60 + Math.random() * 160, ry = 14 + Math.random() * 36;
      ctx.save(); ctx.translate(x, y); ctx.scale(rx / ry, 1);
      const mg = ctx.createRadialGradient(0, 0, 0, 0, 0, ry);
      mg.addColorStop(0, "rgba(120,160,175," + (0.05 + Math.random() * 0.07) + ")");
      mg.addColorStop(1, "rgba(120,160,175,0)");
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, 0, ry, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    // Faint sodium light pollution glow low over the courtyard
    const sg = ctx.createRadialGradient(w * 0.55, h * 0.80, 0, w * 0.55, h * 0.80, w * 0.45);
    sg.addColorStop(0, "rgba(150,95,40,0.10)"); sg.addColorStop(1, "rgba(150,95,40,0)");
    ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
  });
  const oppBlockTex = makeCanvasTex(1024, 1024, (ctx, w, h) => {
    // Silhouette canvas: x axis = z along the block (mirrored ok), y axis = height. Transparent background.
    ctx.clearRect(0, 0, w, h);
    const floors = 5;
    const top = h * 0.20;          // roof line
    const base = h * 0.985;
    const fh = (base - top) / floors;
    // Main concrete mass (slightly translucent so mist bleeds through = atmospheric depth)
    const mg = ctx.createLinearGradient(0, top, 0, base);
    mg.addColorStop(0, "rgba(9,14,22,0.97)");
    mg.addColorStop(0.6, "rgba(8,13,20,0.96)");
    mg.addColorStop(1, "rgba(6,12,18,0.80)");
    ctx.fillStyle = mg; ctx.fillRect(0, top, w, base - top);
    // Parapet lip on the roof
    ctx.fillStyle = "rgba(14,20,30,0.98)"; ctx.fillRect(0, top - h * 0.012, w, h * 0.014);
    // Rooftop water tank silhouette on stilts + stair bulkhead
    const tx = w * 0.66, tw = w * 0.075, th = h * 0.05;
    ctx.fillStyle = "rgba(7,11,18,0.98)";
    ctx.fillRect(tx, top - h * 0.012 - th - h * 0.035, tw, th);
    ctx.fillRect(tx + tw * 0.1, top - h * 0.012 - h * 0.035, tw * 0.08, h * 0.036);
    ctx.fillRect(tx + tw * 0.82, top - h * 0.012 - h * 0.035, tw * 0.08, h * 0.036);
    ctx.beginPath(); ctx.moveTo(tx - tw * 0.06, top - h * 0.047 - th); ctx.lineTo(tx + tw * 0.5, top - h * 0.075 - th); ctx.lineTo(tx + tw * 1.06, top - h * 0.047 - th); ctx.closePath(); ctx.fill();
    ctx.fillRect(w * 0.30, top - h * 0.012 - h * 0.045, w * 0.07, h * 0.046); // stair bulkhead
    ctx.fillRect(w * 0.12, top - h * 0.012 - h * 0.07, w * 0.004, h * 0.07);  // TV antenna mast
    ctx.fillRect(w * 0.10, top - h * 0.012 - h * 0.06, w * 0.045, h * 0.003);
    // Tiered balcony slabs + balcony railings per floor, with recessed dark balcony shadow band
    const bays = 9;
    const bw = w / bays;
    for (let f = 0; f < floors; f++) {
      const yf = top + f * fh;
      // recessed corridor/balcony shadow under the slab above
      ctx.fillStyle = "rgba(3,6,10,0.55)"; ctx.fillRect(0, yf + fh * 0.10, w, fh * 0.42);
      // balcony railing
      ctx.fillStyle = "rgba(16,22,32,0.95)"; ctx.fillRect(0, yf + fh * 0.40, w, fh * 0.05);
      for (let x = 0; x < w; x += w * 0.012) { ctx.fillStyle = "rgba(15,21,30,0.8)"; ctx.fillRect(x, yf + fh * 0.14, w * 0.003, fh * 0.27); }
      // protruding tiered slab edge
      ctx.fillStyle = "rgba(20,27,38,0.98)"; ctx.fillRect(0, yf + fh * 0.52, w, fh * 0.06);
      ctx.fillStyle = "rgba(2,4,8,0.7)"; ctx.fillRect(0, yf + fh * 0.58, w, fh * 0.035);
      // party-wall pilasters dividing apartments
      for (let b = 0; b <= bays; b++) { ctx.fillStyle = "rgba(12,17,26,0.9)"; ctx.fillRect(b * bw - w * 0.004, yf, w * 0.008, fh); }
    }
    // Faint vertical drainage / rain stains running down the facade
    for (let i = 0; i < 46; i++) {
      const x = Math.random() * w, y0 = top + Math.random() * (base - top) * 0.5;
      const len = (base - y0) * (0.3 + Math.random() * 0.7);
      const sg = ctx.createLinearGradient(0, y0, 0, y0 + len);
      sg.addColorStop(0, "rgba(0,0,0," + (0.35 + Math.random() * 0.3) + ")");
      sg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sg; ctx.fillRect(x, y0, 2 + Math.random() * 7, len);
    }
    // A few hung laundry silhouettes / AC boxes on balconies
    for (let i = 0; i < 10; i++) {
      const b = Math.floor(Math.random() * bays), f = Math.floor(Math.random() * floors);
      ctx.fillStyle = "rgba(4,7,11,0.85)";
      ctx.fillRect(b * bw + bw * (0.15 + Math.random() * 0.4), top + f * fh + fh * 0.16, bw * 0.10, fh * 0.24);
    }
    // Fade the block into mist toward the ground
    ctx.globalCompositeOperation = "destination-in";
    const fade = ctx.createLinearGradient(0, h * 0.72, 0, base);
    fade.addColorStop(0, "rgba(0,0,0,1)"); fade.addColorStop(1, "rgba(0,0,0,0.25)");
    ctx.fillStyle = fade; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
  });
  const oppWindowTex = makeCanvasTex(128, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Soft warm amber / sodium-yellow lit window with slight blur and curtain silhouettes
    ctx.save();
    ctx.filter = "blur(3px)";
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "rgba(255,196,110,0.95)");
    g.addColorStop(0.55, "rgba(236,160,72,0.85)");
    g.addColorStop(1, "rgba(190,118,46,0.70)");
    ctx.fillStyle = g; ctx.fillRect(w * 0.16, h * 0.14, w * 0.68, h * 0.72);
    ctx.restore();
    // Curtain silhouettes (drawn darker, parted in the middle)
    ctx.fillStyle = "rgba(60,30,10,0.55)";
    ctx.beginPath(); ctx.moveTo(w * 0.16, h * 0.14); ctx.lineTo(w * 0.40, h * 0.14); ctx.quadraticCurveTo(w * 0.30, h * 0.5, w * 0.36, h * 0.86); ctx.lineTo(w * 0.16, h * 0.86); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w * 0.84, h * 0.14); ctx.lineTo(w * 0.64, h * 0.14); ctx.quadraticCurveTo(w * 0.74, h * 0.48, w * 0.66, h * 0.86); ctx.lineTo(w * 0.84, h * 0.86); ctx.closePath(); ctx.fill();
    // Window mullion cross
    ctx.fillStyle = "rgba(20,12,6,0.75)";
    ctx.fillRect(w * 0.485, h * 0.14, w * 0.03, h * 0.72);
    ctx.fillRect(w * 0.16, h * 0.50, w * 0.68, h * 0.025);
    ctx.strokeStyle = "rgba(12,8,5,0.8)"; ctx.lineWidth = w * 0.05; ctx.strokeRect(w * 0.16, h * 0.14, w * 0.68, h * 0.72);
  });

  {
    const extX = 13.5;
    const panoTex = (AAA.artTex && AAA.artTex.hanoi_1994_afternoon_panorama) || (AAA.artTex && AAA.artTex.hanoi_1994_night_panorama) || oppBlockTex;
    const panoMat = new THREE.MeshBasicMaterial({
      map: panoTex,
      color: 0xffffff,
      fog: false,
      depthWrite: false
    });
    const pano = new THREE.Mesh(new THREE.PlaneGeometry(46, 25.8), panoMat);
    pano.rotation.y = -Math.PI / 2;
    pano.position.set(extX, 2.2, -13.5);
    pano.renderOrder = -3;
    scene.add(pano);

    const veilTex = makeCanvasTex(64, 256, (ctx, w, h) => {
      const gr = ctx.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, "rgba(38,62,88,0.02)");
      gr.addColorStop(0.55, "rgba(48,78,104,0.14)");
      gr.addColorStop(1, "rgba(24,42,62,0.08)");
      ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    });
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(54, 22), new THREE.MeshBasicMaterial({ map: veilTex, transparent: true, fog: false, depthWrite: false }));
    veil.rotation.y = -Math.PI / 2; veil.position.set(7.5, 1.0, -12.5); scene.add(veil);
  }

  // =========================================================================
  //  4. LIGHTING (Floor 4 Sodium + Floor 3 Fluorescent + Stairwell Lightwell + Flashlight)
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0xa8c8ea, 0x8a6436, 0.58); scene.add(hemiLight);
  const ambLight  = new THREE.AmbientLight(0x4a3e2e, 0.14); scene.add(ambLight);

  // Blazing 4:30 PM Hanoi Golden-Hour Sunlight (4096x4096 PCFSoftShadowMap tightly fitted to Floor 4!)
  const moonDir = new THREE.DirectionalLight(0xfff7e2, 5.6);
  moonDir.position.set(11.5, 7.2, -3.6); moonDir.target.position.set(-1.0, 0.0, -9.5);
  moonDir.castShadow = true; moonDir.shadow.mapSize.set(4096, 4096);
  moonDir.shadow.camera.left = -10; moonDir.shadow.camera.right = 10;
  moonDir.shadow.camera.top = 8; moonDir.shadow.camera.bottom = -8;
  moonDir.shadow.radius = 1.0;
  moonDir.shadow.bias = -0.00022;
  moonDir.shadow.normalBias = 0.008;
  scene.add(moonDir, moonDir.target);

  // Razor-sharp white-gold breeze-block sun projector casting high-contrast geometric sun dots onto stairs, handrail & landing!
  const breezeSpot = new THREE.SpotLight(0xfff6dc, 64.0, 18, Math.PI / 2.85, 0.03, 1.10);
  breezeSpot.position.set(5.4, 2.85, -0.5); breezeSpot.target.position.set(-1.2, -0.3, 1.4);
  breezeSpot.castShadow = true; breezeSpot.shadow.mapSize.set(2048, 2048);
  breezeSpot.shadow.radius = 1.0;
  breezeSpot.shadow.bias = -0.00022;
  breezeSpot.shadow.normalBias = 0.007;
  scene.add(breezeSpot, breezeSpot.target);

  // Cool moonlight streaming down through the Nested Stairwell Lightwell (ND_Oct_0053!)
  const wellSpot = new THREE.SpotLight(0x74aef4, 7.5, 16, Math.PI / 3.2, 0.55, 1.4);
  wellSpot.position.set(-1.15, 0.85, 8.2); wellSpot.target.position.set(-1.15, -2.5, 2.8);
  scene.add(wellSpot, wellSpot.target);

  // Corridor Ceiling Fluorescent Fixtures (Real Poly Haven GLB + Bloom Emissive Tubes)
  const f4Lights = [];
  [-0.6, -7.5, -14.5, -21.5].forEach((bz, idx) => {
    if (AAA.spawnGLB && AAA.glbs && AAA.glbs.mounted_fluorescent_lights) {
      AAA.spawnGLB("mounted_fluorescent_lights", {
        nodeName: "mounted_fluorescent_lights_a", height: 0.09, x: 0, y: F4Y + 2.94, z: bz, ry: Math.PI / 2,
        parent: scene, castShadow: false, receiveShadow: false, envMapIntensity: 0.85
      });
    }
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0x3a2e22 });
    const bulbMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.08, 10), bulbMat);
    bulbMesh.rotation.x = Math.PI / 2;
    bulbMesh.position.set(0, F4Y + 2.93, bz);
    scene.add(bulbMesh);
    const spriteMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffb866, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false });
    const halo = new THREE.Sprite(spriteMat); halo.position.set(0, F4Y + 2.88, bz); halo.scale.set(1.25, 0.85, 1); scene.add(halo);
    const pt = new THREE.PointLight(0xff9c4a, 0.0, 12.5, 1.75);
    pt.position.set(0, F4Y + 2.66, bz);
    if (idx === 1) { pt.castShadow = true; pt.shadow.mapSize.set(512, 512); pt.shadow.bias = -0.001; }
    scene.add(pt);
    f4Lights.push({ pt, bulbMat, spriteMat, halo, baseInt: idx === 2 ? 4.8 : 6.0, flicker: idx === 2, dead: false });
  });

  // Floor 3 Lighting: Dangling Landing Bulb + Flickering Cool-White Fluorescent Tube!
  const f3TubeMat = new THREE.MeshBasicMaterial({ color: 0xe6f4ff });
  if (AAA.spawnGLB && AAA.glbs && AAA.glbs.mounted_fluorescent_lights) {
    AAA.spawnGLB("mounted_fluorescent_lights", {
      nodeName: "mounted_fluorescent_lights_a", height: 0.09, x: 0, y: F3Y + 2.94, z: -8.5, ry: Math.PI / 2,
      parent: scene, castShadow: false, receiveShadow: false
    });
  }
  addBox(0.06, 0.04, 1.25, f3TubeMat, 0, F3Y + 2.86, -8.5, { cast: false });
  const f3FluorLight = new THREE.PointLight(0xb8e0ff, 5.2, 13.5, 1.7);
  f3FluorLight.position.set(0, F3Y + 2.66, -8.5); scene.add(f3FluorLight);
  const f3LandLight = new THREE.PointLight(0xff9c48, 3.6, 10.5, 1.7);
  f3LandLight.position.set(-0.4, F3Y + 2.55, -0.6); scene.add(f3LandLight);
  const f3FarLight = new THREE.PointLight(0x98c2e8, 3.2, 11.0, 1.75);
  f3FarLight.position.set(0, F3Y + 2.65, -15.5); scene.add(f3FarLight);

  // Room 404 Altar Warm Crimson-Amber Lights + Dramatic Key Spot + Shutter Moonlight
  const altarLightL = new THREE.PointLight(0xff381c, 4.2, 7.2, 1.65); altarLightL.position.set(-5.92, F4Y + 1.52, -22.58); scene.add(altarLightL);
  const altarLightR = new THREE.PointLight(0xff381c, 4.2, 7.2, 1.65); altarLightR.position.set(-5.92, F4Y + 1.52, -21.42); scene.add(altarLightR);
  const altarKeySpot = new THREE.SpotLight(0xffa858, 4.4, 7.5, Math.PI / 2.8, 0.72, 1.45);
  altarKeySpot.position.set(-4.35, F4Y + 2.75, -22.0);
  altarKeySpot.target.position.set(-6.28, F4Y + 1.05, -22.0);
  altarKeySpot.castShadow = true; altarKeySpot.shadow.mapSize.set(1024, 1024); altarKeySpot.shadow.bias = -0.0008;
  scene.add(altarKeySpot, altarKeySpot.target);
  const roomMoonLight = new THREE.SpotLight(0x528ad4, 4.4, 11, Math.PI / 3.6, 0.65, 1.45);
  roomMoonLight.position.set(-4.45, F4Y + 2.15, -19.35); roomMoonLight.target.position.set(-4.5, F4Y, -22.2);
  scene.add(roomMoonLight, roomMoonLight.target);

  // Handheld Flashlight + Volumetric Halogen Light Cone (calibrated for Three.js 0.170 physical units)
  const flashlight = new THREE.SpotLight(0xffe9c2, 11.5, 24, Math.PI / 5.4, 0.58, 1.55);
  flashlight.castShadow = true; flashlight.shadow.mapSize.set(1024, 1024); flashlight.shadow.bias = -0.0005;
  scene.add(flashlight);
  const flashTarget = new THREE.Object3D(); scene.add(flashTarget); flashlight.target = flashTarget;
  const flashBounce = new THREE.PointLight(0xffdca0, 0.85, 4.2, 1.8); scene.add(flashBounce);

  const beamLen = 5.4;
  const beamGeo = new THREE.ConeGeometry(1.18, beamLen, 20, 1, true);
  beamGeo.translate(0, -beamLen / 2, 0);
  beamGeo.rotateX(Math.PI / 2); // Tip at origin, opening along +Z so lookAt(flashTarget) aims the cone forward!
  const flashBeamMat = new THREE.MeshBasicMaterial({
    map: flashBeamTex, color: 0xffe2b4, transparent: true, opacity: 0.11,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const flashBeamMesh = new THREE.Mesh(beamGeo, flashBeamMat);
  scene.add(flashBeamMesh);

  // Soft Circular Atmospheric Dust Motes + Dedicated Flashlight-Beam Dust Cloud
  const dustCount = 260;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i*3] = (Math.random()-0.5)*9.0 - 1.6;
    dustPos[i*3+1] = -3.4 + Math.random()*6.3;
    dustPos[i*3+2] = 6.2 - Math.random()*31.0;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dustPoints = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    map: dustMoteTex, color: 0xffe8c8, size: 0.024, transparent: true, opacity: 0.14,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  scene.add(dustPoints);

  const beamDustCount = 85;
  const beamDustOffsets = [];
  const beamDustPos = new Float32Array(beamDustCount * 3);
  for (let i = 0; i < beamDustCount; i++) {
    const dist = 0.75 + Math.random() * 4.4;
    const spread = 0.18 + dist * 0.22;
    beamDustOffsets.push({
      dist,
      ox: (Math.random() - 0.5) * 2 * spread,
      oy: (Math.random() - 0.5) * 2 * spread,
      phase: Math.random() * Math.PI * 2,
      speed: 0.45 + Math.random() * 0.85,
    });
  }
  const beamDustGeo = new THREE.BufferGeometry();
  beamDustGeo.setAttribute("position", new THREE.BufferAttribute(beamDustPos, 3));
  const beamDustMat = new THREE.PointsMaterial({
    map: dustMoteTex, color: 0xfff0d4, size: 0.022, transparent: true, opacity: 0.17,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const beamDustPoints = new THREE.Points(beamDustGeo, beamDustMat);
  beamDustPoints.frustumCulled = false;
  scene.add(beamDustPoints);

  // 24 Layered Rising Curling Incense Smoke Wisps from the 3 Altar Sticks
  const smokeSprites = [];
  for (let i = 0; i < 24; i++) {
    const stickDz = ((i % 3) - 1) * 0.032;
    const sm = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0xe6dfd6, transparent: true, opacity: 0.28, depthWrite: false }));
    sm.userData = {
      age: i / 24,
      stickDz,
      dx: (Math.random() - 0.5) * 0.09,
      dz: (Math.random() - 0.5) * 0.09,
      curlFreq: 2.2 + Math.random() * 1.6,
      curlPhase: Math.random() * Math.PI * 2,
    };
    scene.add(sm); smokeSprites.push(sm);
  }

  // ---------------- Ghost Instance ----------------
  const ghost = new global.GhostEntity(scene, audio);

  // =========================================================================
  //  5. GAME STATE, CHECKPOINTS, HIDING & FULL CHAPTER 1 PROGRESSION
  // =========================================================================
  const SAVE_KEY = "nha_tap_the_save_v1";
  const BEST_KEY_NORMAL = "nha_tap_the_best_time_v1";
  const BEST_KEY_NIGHTMARE = "nha_tap_the_best_time_nightmare_v1";
  const LANG_KEY = "nha_tap_the_lang_v1";

  function loadInitialLang() {
    try {
      const saved = global.localStorage && global.localStorage.getItem(LANG_KEY);
      if (saved === "vi" || saved === "en") return saved;
    } catch (_) {}
    return "en";
  }

  const state = {
    mode: "title", // title | playing | jumpscare | caught | ended
    lang: loadInitialLang(), // en (default) | vi
    difficulty: "normal", // normal | nightmare
    startTime: 0,
    flashlightOn: true,
    flashBattery: 1.0,
    hasFuse: false,
    powerRestored: false,
    hasKey404: false,
    hasGateKey: false,
    climaxActive: false,
    hidingSpot: null,
    hidingEnteredSeen: false,
    dread: 0,
    scaresCount: 0,
    timesHidden: 0,
    deaths: 0,
    notes: [],
    journalOpen: false,
    beat402PeekTriggered: false,
    paused: false,
    adPaused: false,
    graceTimer: 0,
    elapsedOffsetSec: 0,
    floorUnlocked: 4,
    mobileSprint: false,
    currentObjective: {
      vi: "Xuống cầu thang Tầng 3 đóng cầu dao tổng",
      en: "Go down the stairwell to Floor 3 & restore the breaker",
    },
    currentSubtitle: null,
    checkpoint: { pos: new THREE.Vector3(-0.15, 1.62, 0.25), yaw: 0.05 },
  };

  function loc(en, vi) {
    return state.lang === "vi" ? vi : en;
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.round(sec));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  function getElapsedSeconds() {
    if (!state.startTime) return state.elapsedOffsetSec;
    return state.elapsedOffsetSec + Math.max(0, Math.round((performance.now() - state.startTime) / 1000));
  }

  function bestKeyFor(diff) {
    return diff === "nightmare" ? BEST_KEY_NIGHTMARE : BEST_KEY_NORMAL;
  }

  function readBestTime(diff) {
    const key = bestKeyFor(diff || state.difficulty);
    try {
      const raw = global.localStorage && global.localStorage.getItem(key);
      if (!raw) return null;
      const n = Number(raw);
      return Number.isFinite(n) && n > 0 ? n : null;
    } catch (_) { return null; }
  }

  function writeBestTime(sec, diff) {
    const key = bestKeyFor(diff || state.difficulty);
    try {
      if (!global.localStorage) return;
      const prev = readBestTime(diff || state.difficulty);
      if (prev === null || sec < prev) {
        global.localStorage.setItem(key, String(Math.round(sec)));
      }
    } catch (_) {}
  }

  function loadSave() {
    try {
      if (!global.localStorage) return null;
      const raw = global.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.hasCheckpoint || !parsed.checkpoint) return null;
      return parsed;
    } catch (_) { return null; }
  }

  function saveProgress() {
    try {
      if (!global.localStorage) return;
      const payload = {
        v: 2,
        difficulty: state.difficulty,
        hasCheckpoint: true,
        checkpoint: {
          x: state.checkpoint.pos.x,
          y: state.checkpoint.pos.y,
          z: state.checkpoint.pos.z,
          yaw: state.checkpoint.yaw,
        },
        hasFuse: !!state.hasFuse,
        powerRestored: !!state.powerRestored,
        hasKey404: !!state.hasKey404,
        door404Open: !!door404Open,
        hasGateKey: !!state.hasGateKey,
        climaxActive: !!state.climaxActive,
        beat402PeekTriggered: !!state.beat402PeekTriggered,
        floorUnlocked: state.floorUnlocked,
        flashBattery: state.flashBattery,
        notes: state.notes.slice(0, 12),
        timesHidden: state.timesHidden,
        deaths: state.deaths,
        scaresCount: state.scaresCount,
        elapsedSec: getElapsedSeconds(),
      };
      global.localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function clearCheckpoint() {
    try {
      if (global.localStorage) global.localStorage.removeItem(SAVE_KEY);
    } catch (_) {}
  }

  function syncDifficultyUI() {
    const nm = state.difficulty === "nightmare";
    if (btnModeNormal) {
      btnModeNormal.classList.toggle("active", !nm);
      btnModeNormal.setAttribute("aria-pressed", nm ? "false" : "true");
    }
    if (btnModeNightmare) {
      btnModeNightmare.classList.toggle("active", nm);
      btnModeNightmare.setAttribute("aria-pressed", nm ? "true" : "false");
    }
  }

  function applyDifficultyEnvironment() {
    const nm = state.difficulty === "nightmare";
    ghost.setDifficulty(state.difficulty);
    if (state.climaxActive) {
      scene.fog.color.setHex(0x070102);
      scene.fog.density = nm ? 0.105 : 0.088;
      hemiLight.intensity = nm ? 0.12 : 0.24;
      ambLight.intensity = nm ? 0.06 : 0.14;
      moonDir.intensity = nm ? 0.42 : 0.82;
    } else {
      scene.fog.color.setHex(0x04070e);
      scene.fog.density = nm ? 0.068 : 0.05;
      hemiLight.intensity = nm ? 0.16 : 0.28;
      ambLight.intensity = nm ? 0.06 : 0.14;
      moonDir.intensity = nm ? 0.48 : 0.82;
    }
  }

  function setDifficulty(mode) {
    state.difficulty = (mode === "nightmare") ? "nightmare" : "normal";
    syncDifficultyUI();
    applyDifficultyEnvironment();
    syncTitleSaveUI();
  }

  function syncTitleSaveUI() {
    const saved = loadSave();
    if (btnContinue) btnContinue.classList.toggle("hidden", !saved);
    const bestN = readBestTime("normal");
    const bestNm = readBestTime("nightmare");
    if (bestTimeNormalBadge) {
      if (bestN !== null) {
        bestTimeNormalBadge.textContent = loc("NORMAL BEST: ", "KỶ LỤC THƯỜNG: ") + formatTime(bestN);
        bestTimeNormalBadge.classList.remove("hidden");
      } else {
        bestTimeNormalBadge.classList.add("hidden");
      }
    }
    if (bestTimeNightmareBadge) {
      if (bestNm !== null) {
        bestTimeNightmareBadge.textContent = loc("NIGHTMARE BEST: ", "KỶ LỤC ÁC MỘNG: ") + formatTime(bestNm);
        bestTimeNightmareBadge.classList.remove("hidden");
      } else {
        bestTimeNightmareBadge.classList.add("hidden");
      }
    }
  }

  const SVG_VOL_ON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  const SVG_VOL_OFF = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

  function syncMuteUI() {
    const m = audio.isMuted();
    const keyHint = touchHintDevice ? "" : " [M]";
    const fullLabel = m
      ? loc("SOUND: OFF", "ÂM THANH: TẮT") + keyHint
      : loc("SOUND: ON", "ÂM THANH: BẬT") + keyHint;
    if (btnMuteHud) {
      btnMuteHud.innerHTML = m ? SVG_VOL_OFF : SVG_VOL_ON;
      btnMuteHud.setAttribute("aria-pressed", m ? "true" : "false");
      btnMuteHud.classList.toggle("muted", m);
    }
    if (btnMuteTitle) {
      btnMuteTitle.textContent = fullLabel;
      btnMuteTitle.setAttribute("aria-pressed", m ? "true" : "false");
      btnMuteTitle.classList.toggle("muted", m);
    }
    if (btnMutePause) {
      btnMutePause.textContent = fullLabel;
      btnMutePause.setAttribute("aria-pressed", m ? "true" : "false");
      btnMutePause.classList.toggle("muted", m);
    }
  }

  function renderJournalNotes() {
    if (!journalList) return;
    if (!state.notes.length) {
      journalList.innerHTML = "<p style='font-size:13px;color:#9a907e;font-family:system-ui,sans-serif;'>" +
        loc("No notes found yet.", "Chưa có ghi chép nào.") + "</p>";
      return;
    }
    journalList.innerHTML = state.notes.map(n => {
      const t = state.lang === "vi" ? (n.titleVi || n.title || n.titleEn) : (n.titleEn || n.title || n.titleVi);
      const b = state.lang === "vi" ? (n.bodyVi || n.body || n.bodyEn) : (n.bodyEn || n.body || n.bodyVi);
      return "<div class='note-card'><h4>" + t + "</h4><p>" + b + "</p></div>";
    }).join("");
  }

  function applyLanguage() {
    const vi = state.lang === "vi";
    if (document.documentElement) document.documentElement.lang = vi ? "vi" : "en";
    const setTxt = (id, en, v) => { const el = document.getElementById(id); if (el) el.textContent = vi ? v : en; };

    setTxt("title-loc", "HANOI · BLOCK B APARTMENTS", "HÀ NỘI · KHU TẬP THỂ B");
    setTxt("title-eyebrow", "Block B — Floors 3 & 4 · 11:42 PM", "Khu B — Tầng 3 & Tầng 4 · 23:42");
    setTxt("title-h1", "BLOCK B", "NHÀ TẬP THỂ");
    setTxt("title-sub", "The Old Apartment · Nhà Tập Thể", "Khu Tập Thể Cũ · Block B");
    setTxt(
      "title-desc",
      "Power on Floor 4 has been cut. Descend to Floor 3 to find the spare ceramic fuse, flip the main breaker, unlock Room 404 for Grandmother's keepsake — and hide inside wooden wardrobes when you hear the Apparition's footsteps.",
      "Điện Tầng 4 đã bị ngắt. Xuống cầu thang Tầng 3 tìm cầu chì đóng cầu dao, mở Phòng 404 lấy hộp kỷ vật của Bà Nội — và ẩn nấp trong tủ gỗ nếu nghe tiếng bước chân của Bóng Ma."
    );
    setTxt("mode-normal-title", "NORMAL", "CHẾ ĐỘ THƯỜNG");
    setTxt("mode-normal-desc", "Standard stalking & battery", "Tốc độ bóng ma & pin tiêu chuẩn");
    setTxt("mode-nightmare-title", "NIGHTMARE", "ÁC MỘNG");
    setTxt("mode-nightmare-desc", "Faster ghost · Darker halls · Faster drain", "Ma nhanh hơn · Hành lang tối · Hao pin nhanh");
    setTxt("btn-continue", "Continue Checkpoint", "Tiếp tục điểm lưu");
    setTxt("btn-play", "Enter Block B", "Bắt đầu");

    if (btnLangTitle) btnLangTitle.textContent = vi ? "🌐 VI / EN" : "🌐 EN / VI";
    if (btnLangPause) btnLangPause.textContent = vi ? "🌐 NGÔN NGỮ: TIẾNG VIỆT (VI)" : "🌐 LANGUAGE: ENGLISH (EN)";

    const ctrlEl = document.getElementById("title-controls");
    if (ctrlEl) {
      if (touchHintDevice) {
        ctrlEl.innerHTML = "<span class='touch-hint'>" + (vi
          ? "Ngón trái: Di chuyển · Kéo bên phải: Nhìn · Chạm nút: Dùng, Đèn, Trốn, Chạy"
          : "Left thumb: Move · Drag right: Look · Tap buttons: Use, Light, Hide, Run") + "</span>";
      } else
      ctrlEl.innerHTML = vi
        ? "<span><b>WASD / Stick</b> Di chuyển</span><span><b>Chuột / Kéo</b> Nhìn</span><span><b>Shift</b> Chạy</span><span><b>F</b> Đèn pin</span><span><b>E / H</b> Dùng / Trốn</span><span><b>M</b> Âm thanh</span><span><b>J</b> Ghi chép</span>"
        : "<span><b>WASD / Stick</b> Move</span><span><b>Mouse / Drag</b> Look</span><span><b>Shift</b> Sprint</span><span><b>F</b> Flashlight</span><span><b>E / H</b> Use / Hide</span><span><b>M</b> Mute</span><span><b>J</b> Notes</span>";
    }

    // HUD
    setTxt("obj-label", "Objective", "Mục tiêu");
    if (touchHintDevice) {
      setTxt("flash-label", "FLASH", "ĐÈN PIN");
      setTxt("hiding-banner", "HIDING · Tap USE to exit · LIGHT toggles flashlight", "ĐANG ẨN NẤP · Chạm DÙNG để ra · ĐÈN để bật/tắt đèn pin");
    } else {
      setTxt("flash-label", "FLASH [F]", "ĐÈN PIN [F]");
      setTxt("hiding-banner", "HIDING [E: EXIT · F: FLASHLIGHT]", "ĐANG ẨN NẤP [E: RA NGOÀI · F: ĐÈN PIN]");
    }
    if (state.currentObjective) {
      objText.innerHTML = "<strong>" + loc(state.currentObjective.en, state.currentObjective.vi) + "</strong>";
    }

    // Clean localized mobile touch buttons — NO desktop key-letter prefixes on mobile!
    if (btnTouchInteract) { btnTouchInteract.textContent = loc("USE", "DÙNG"); btnTouchInteract.setAttribute("aria-label", loc("Use", "Dùng")); }
    if (btnTouchFlash) { btnTouchFlash.textContent = loc("LIGHT", "ĐÈN"); btnTouchFlash.setAttribute("aria-label", loc("Light", "Đèn")); }
    if (btnTouchHide) { btnTouchHide.textContent = loc("HIDE", "TRỐN"); btnTouchHide.setAttribute("aria-label", loc("Hide", "Trốn")); }
    if (btnTouchSprint) { btnTouchSprint.textContent = loc("RUN", "CHẠY"); btnTouchSprint.setAttribute("aria-label", loc("Run", "Chạy")); }

    // Pause, Journal, Caught, End screens
    setTxt("pause-title", "Paused", "Tạm dừng");
    setTxt("btn-resume", "Resume", "Tiếp tục");
    setTxt("btn-restart-pause", "Restart Game", "Chơi lại từ đầu");
    if (touchHintDevice) setTxt("journal-title", "Notes", "Ghi chép");
    else setTxt("journal-title", "Notes [J / Esc]", "Ghi chép [J / Esc]");
    if (btnNotesHud) btnNotesHud.setAttribute("title", touchHintDevice ? loc("Notes", "Ghi chép") : loc("Notes [J]", "Ghi chép [J]"));
    if (btnMuteHud) btnMuteHud.setAttribute("title", touchHintDevice ? loc("Toggle Mute", "Bật/tắt âm thanh") : "Toggle Mute [M]");
    const btnPauseHudEl = document.getElementById("btn-pause-hud");
    if (btnPauseHudEl) btnPauseHudEl.setAttribute("title", touchHintDevice ? loc("Pause", "Tạm dừng") : "Pause [P / Esc]");
    setTxt("btn-close-journal", "Close", "Đóng");
    setTxt("caught-title", "YOU WERE CAUGHT", "BẠN ĐÃ BỊ BẮT");
    setTxt("caught-sub", "CAUGHT BY THE APPARITION", "BÓNG MA ĐÃ PHÁT HIỆN BẠN");
    setTxt(
      "caught-desc",
      "The Apparition heard your footsteps or spotted your flashlight. Hide inside a wooden wardrobe and turn off your flashlight when you hear ragged breathing nearby.",
      "Bóng Ma phát hiện tiếng chạy hoặc ánh đèn pin của bạn. Hãy chui vào tủ gỗ và tắt đèn pin khi nghe tiếng thở khàn đến gần."
    );
    setTxt(
      "btn-revive-ad",
      "▶ Watch Ad to Revive at Checkpoint (100% Battery + 6s Safe)",
      "▶ Xem quảng cáo hồi sinh tại điểm lưu (100% Pin + 6s An Toàn)"
    );
    setTxt("btn-retry", "Retry Checkpoint", "Thử lại từ điểm lưu");
    setTxt("btn-restart-caught", "Restart Game", "Chơi lại từ đầu");
    setTxt("end-sub", "Chapter I Complete", "Chương I Hoàn Thành");
    setTxt("end-title", "BLOCK B", "NHÀ TẬP THỂ");
    setTxt(
      "end-desc",
      "You survived the Apparition across both floors and escaped through Block B's iron gate with Grandmother's keepsake box.",
      "Bạn đã vượt qua Bóng Ma trên cả hai tầng và thoát khỏi cổng sắt Khu B cùng hộp kỷ vật của Bà Nội."
    );
    setTxt("btn-replay", "Replay", "Chơi lại");

    if (state.currentSubtitle && subtitleTimer > 0) {
      subtitleBox.innerHTML = "<div class='sub-main'>" + loc(state.currentSubtitle.en, state.currentSubtitle.vi) + "</div>";
    }
    renderJournalNotes();
    syncMuteUI();
    syncTitleSaveUI();
  }

  function setLanguage(lang) {
    state.lang = (lang === "vi") ? "vi" : "en";
    try { if (global.localStorage) global.localStorage.setItem(LANG_KEY, state.lang); } catch (_) {}
    applyLanguage();
  }

  function toggleLanguage() {
    setLanguage(state.lang === "en" ? "vi" : "en");
  }

  function handleMuteToggle() {
    audio.toggleMute();
    syncMuteUI();
  }

  CG.setAudioHooks({
    pauseForAd: () => audio.pauseForAd(),
    resumeAfterAd: () => audio.resumeAfterAd(),
  });
  CG.setPauseHooks({
    onAdStart: () => { state.adPaused = true; },
    onAdEnd: () => { state.adPaused = false; },
  });

  let subtitleTimer = 0;
  function showSubtitle(vi, en, duration = 4.6) {
    state.currentSubtitle = { vi, en };
    subtitleBox.innerHTML = "<div class='sub-main'>" + loc(en, vi) + "</div>";
    subtitleBox.classList.add("visible");
    subtitleTimer = duration;
  }
  function setObjective(vi, en) {
    state.currentObjective = { vi, en };
    objText.innerHTML = "<strong>" + loc(en, vi) + "</strong>";
  }
  let scarePulse = 0, cameraShake = 0, door404Vel = 0;
  let hideLerp = null;

  function triggerScarePulse(strength = 0.85) {
    scarePulse = Math.max(scarePulse, Math.min(1.0, strength));
    cameraShake = Math.max(cameraShake, strength * 0.045);
  }

  function addNote(titleVi, bodyVi, titleEn, bodyEn) {
    const key = titleEn || titleVi;
    if (state.notes.some(n => (n.titleEn || n.title) === key || n.titleVi === titleVi)) return;
    audio.playPaperRustle();
    state.notes.push({
      title: key,
      body: bodyEn || bodyVi,
      titleVi,
      bodyVi,
      titleEn: titleEn || titleVi,
      bodyEn: bodyEn || bodyVi,
    });
    renderJournalNotes();
  }

  function setF4Power(on, crimson = false) {
    const nmMult = state.difficulty === "nightmare" ? 0.72 : 1.0;
    f4Lights.forEach((cl, i) => {
      if (!on) {
        cl.dead = true; cl.pt.intensity = 0; cl.bulbMat.color.setHex(0x28201a); cl.spriteMat.opacity = 0;
      } else if (crimson) {
        if (i === 1 || i === 3) {
          cl.dead = true; cl.pt.intensity = 0; cl.bulbMat.color.setHex(0x181010); cl.spriteMat.opacity = 0;
        } else {
          cl.dead = false; cl.pt.color.setHex(0xff1e14); cl.baseInt = 2.0 * nmMult; cl.flicker = true;
          cl.bulbMat.color.setHex(0xff3322); cl.spriteMat.map = redGlowTex; cl.spriteMat.color.setHex(0xff2418); cl.spriteMat.needsUpdate = true;
        }
      } else {
        cl.dead = false; cl.pt.color.setHex(0xff8e36); cl.baseInt = (i === 2 ? 1.05 : 1.25) * nmMult; cl.flicker = (i === 2);
        cl.bulbMat.color.setHex(0xffd28e); cl.spriteMat.map = glowTex; cl.spriteMat.color.setHex(0xffa64d); cl.spriteMat.needsUpdate = true;
      }
    });
  }

  function toggleHide(spot) {
    const entering = state.hidingSpot !== spot;
    audio.playWardrobeLatch(entering);
    if (!entering) {
      state.hidingSpot = null;
      hideLerp = { targetPos: spot.exitPos.clone(), targetYaw: spot.facingYaw, targetPitch: 0, t: 0 };
      audio.setHidingAudio(false);
      hidingBanner.classList.add("hidden");
      interactPrompt.classList.remove("show"); interactPrompt.style.opacity = "";
    } else {
      state.hidingSpot = spot;
      state.timesHidden++;
      state.hidingEnteredSeen = (ghost.state === "chase" && ghost.pos.distanceTo(player.pos) < 8.5);
      hideLerp = { targetPos: spot.insidePos.clone(), targetYaw: spot.facingYaw, targetPitch: -0.04, t: 0 };
      audio.setHidingAudio(true);
      hidingBanner.classList.remove("hidden");
      if (state.flashlightOn) {
        showSubtitle(
          touchHintDevice ? "Tắt đèn pin để Bóng Ma không nhìn thấy qua khe tủ!" : "Tắt đèn pin [F] để Bóng Ma không nhìn thấy qua khe tủ!",
          touchHintDevice ? "Turn off your flashlight so she doesn't spot you through the slats!" : "Turn off your flashlight [F] so she doesn't spot you through the slats!",
          4.0
        );
      }
    }
  }

  // Register Interactables
  interactables.push({
    pos: new THREE.Vector3(-2.05, F4Y + 1.32, -2.42), radius: 2.3,
    label: () => loc("Read eviction notice", "Đọc thông báo giải tỏa"),
    enabled: () => true,
    onInteract: () => {
      addNote(
        "Thông báo giải tỏa Khu B",
        "Cầu dao tổng tầng 4 đã ngắt. Cầu chì sứ dự phòng để ở hành lang Tầng 3. Tuyệt đối không gây tiếng ồn nếu thấy bóng người.",
        "Block B Eviction Notice",
        "Floor 4 main breaker has been cut. A spare ceramic fuse is stored in the Floor 3 corridor. Make no noise if you see a figure in the hall."
      );
      showSubtitle("“Cầu dao tổng đã ngắt... Cầu chì dự phòng cất ở Tầng 3.”", "“Main breaker is cut... Spare ceramic fuse is down on Floor 3.”", 4.6);
    },
  });

  interactables.push({
    pos: new THREE.Vector3(-1.02, F3Y + 1.0, -13.9), radius: 2.2,
    label: () => loc("Take Ceramic Fuse", "Nhặt Cầu chì sứ"),
    enabled: () => !state.hasFuse,
    onInteract: () => {
      state.hasFuse = true;
      fuseMesh.visible = false;
      fuseGlow.intensity = 0;
      audio.playKeyPickup();
      addNote(
        "Cầu chì sứ Tầng 3",
        "Tìm thấy cầu chì sứ gần cửa Phòng 302. Mang về lắp vào tủ điện tổng ngay đầu cầu thang Tầng 3.",
        "Floor 3 Ceramic Fuse",
        "Found the spare ceramic fuse near Room 302. Install it in the main breaker panel by the Floor 3 stairwell."
      );
      showSubtitle("Đã nhặt Cầu chì sứ. Quay lại Tủ Điện Tổng Tầng 3 để đóng điện.", "Picked up Ceramic Fuse. Return to Floor 3 Breaker Panel to restore power.", 4.5);
      state.floorUnlocked = 3;
      state.checkpoint = { pos: new THREE.Vector3(-0.2, F3Y + 1.62, -13.2), yaw: 0.0 };
      saveProgress();
      setObjective("Lắp cầu chì vào Tủ Điện Tổng Tầng 3", "Install the fuse at Floor 3 Breaker Panel");
    },
  });

  interactables.push({
    pos: new THREE.Vector3(1.90, F3Y + 1.48, -1.05), radius: 2.3,
    label: () => state.hasFuse ? loc("Install Fuse & Flip Breaker", "Lắp cầu chì & Đóng cầu dao") : loc("Breaker Panel (Missing Fuse)", "Tủ điện tổng (Thiếu cầu chì sứ)"),
    enabled: () => !state.powerRestored,
    onInteract: () => {
      if (!state.hasFuse) {
        audio.playFlashlightClick();
        showSubtitle("Tủ điện mất cầu chì sứ. Tìm dọc hành lang Tầng 3 gần Phòng 302.", "Missing ceramic fuse. Search along the Floor 3 corridor near Room 302.", 4.4);
        setObjective("Tìm Cầu chì sứ dọc hành lang Tầng 3", "Find the Ceramic Fuse in Floor 3 corridor");
      } else {
        state.powerRestored = true;
        breakerLedMat.color.setHex(0x36ff64);
        breakerLight.color.setHex(0x36ff64);
        setF4Power(true, false);
        audio.playBreakerRestore();
        state.floorUnlocked = 3;
        state.checkpoint = { pos: new THREE.Vector3(0.4, F3Y + 1.62, -1.1), yaw: 0.2 };
        state.scaresCount++;
        triggerScarePulse(0.75);
        saveProgress();
        // Awaken Ghost patrolling Floor 3!
        ghost.startPatrol(10, 7, 10, 1.52);
        showSubtitle("ĐIỆN ĐÃ LÊN! Có tiếng bước chân nặng nề cuối hành lang Tầng 3... TRỐN HOẶC LÊN TẦNG 4 NGAY!", "POWER RESTORED! Heavy footsteps from the end of Floor 3... HIDE OR GET BACK TO FLOOR 4!", 5.5);
        setObjective("Lên lại Tầng 4 · Tìm chìa khóa P.404 (Ẩn nấp bằng [E] nếu cần)", "Return to Floor 4 · Find Room 404 Key (Hide with [E] if needed)");
      }
    },
  });

  interactables.push({
    pos: new THREE.Vector3(-1.14, F4Y + 1.38, -18.35), radius: 2.1,
    label: () => loc("Search electric meter box", "Mở hộp công tơ điện"),
    enabled: () => !state.hasKey404,
    onInteract: () => {
      state.hasKey404 = true;
      key404Mesh.visible = false;
      audio.playKeyPickup();
      state.checkpoint = { pos: new THREE.Vector3(0.0, F4Y + 1.62, -18.2), yaw: 0.0 };
      addNote(
        "Mẩu giấy hộp công tơ 403",
        "“Chìa 404 đây. Trong phòng có tủ quần áo gỗ — nếu nghe tiếng nó tới, chui vào tủ và TẮT ĐÈN PIN.”",
        "Meter Box 403 Note",
        "“Here is the Room 404 key. There is a wooden wardrobe inside — if you hear her coming, hide inside and TURN OFF YOUR FLASHLIGHT.”"
      );
      showSubtitle("Tìm thấy Chìa khóa Phòng 404! (Đã lưu điểm hồi sinh)", "Found Room 404 Key! (Checkpoint saved)", 4.4);
      saveProgress();
      setObjective("Mở cửa vào Phòng 404", "Unlock and enter Room 404");
    },
  });

  interactables.push({
    pos: new THREE.Vector3(-1.22, F4Y + 1.15, -22.2), radius: 2.2,
    label: () => state.hasKey404 ? loc("Unlock Room 404", "Mở cửa Phòng 404") : loc("Room 404 (Locked)", "Cửa Phòng 404 (Đang khóa)"),
    enabled: () => !door404Open,
    onInteract: () => {
      if (!state.hasKey404) {
        audio.playWoodKnock(1, false);
        showSubtitle("Cửa khóa. Chìa dự phòng để trong hộp công tơ ngay cạnh Phòng 403.", "Locked. The spare key is in the electric meter box beside Room 403.", 4.2);
      } else {
        door404Open = true;
        audio.playDoorCreak();
        showSubtitle("Phòng 404... Mùi hương trầm vẫn còn ấm.", "Room 404... The incense still smells warm.", 4.0);
        saveProgress();
        setObjective("Lấy hộp kỷ vật & Chìa cổng sắt trên bàn thờ", "Take Grandmother's keepsake & Gate Key from the altar");
      }
    },
  });

  interactables.push({
    pos: new THREE.Vector3(-6.12, F4Y + 1.25, -21.58), radius: 2.3,
    label: () => loc("Take Keepsake & Ground Gate Key", "Lấy hộp kỷ vật & Chìa cổng sắt"),
    enabled: () => !state.hasGateKey,
    onInteract: () => {
      state.hasGateKey = true;
      keepsakeGroup.visible = false;
      audio.playKeyPickup();
      triggerClimax();
    },
  });

  interactables.push({
    pos: new THREE.Vector3(-2.15, F3Y + 1.2, 1.15), radius: 2.4,
    label: () => state.hasGateKey ? loc("Unlock Exit Gate & Escape", "Mở khóa cổng sắt & Thoát ra ngoài") : loc("Ground Exit Gate (Padlocked)", "Cổng sắt thoát hiểm (Khóa đồng)"),
    enabled: () => !gateOpen,
    onInteract: () => {
      if (!state.hasGateKey) {
        audio.playIronGateSlam();
        showSubtitle("Cổng sắt xuống sân bị khóa chặt. Chìa khóa để trên bàn thờ Phòng 404.", "Ground exit gate is padlocked shut. The key is on Room 404's altar.", 4.2);
      } else {
        gateOpen = true;
        audio.playDoorCreak();
        finishChapter1();
      }
    },
  });

  function triggerClimax() {
    state.climaxActive = true;
    state.dread = 0.88;
    state.scaresCount++;
    state.checkpoint = { pos: new THREE.Vector3(-3.2, F4Y + 1.62, -22.0), yaw: -Math.PI/2 };
    saveProgress();
    audio.playStinger(true);
    setTimeout(() => audio.playWoodKnock(4, true), 500);
    setTimeout(() => audio.playBulbPop(), 900);

    applyDifficultyEnvironment();
    setF4Power(true, true);
    f3FluorLight.color.setHex(0xff2618);
    f3TubeMat.color.setHex(0xff3624);

    // Ghost actively hunts across BOTH Floor 4, Stairwell, and Floor 3!
    ghost.startPatrol(2, 0, 10, 1.72);
    showSubtitle("CẢ KHU NHÀ CHÌM TRONG ĐÈN ĐỎ! CHẠY XUỐNG CỔNG SẮT TẦNG 3 NGAY!", "CRIMSON BLACKOUT! ESCAPE DOWN TO FLOOR 3'S EXIT IRON GATE!", 5.5);
    setObjective("CHẠY THOÁT: Xuống Tầng 3 mở cổng sắt thoát hiểm!", "ESCAPE: Reach Floor 3's Ground Exit Iron Gate!");
  }

  function handlePlayerCaught() {
    if (state.graceTimer > 0) return;
    state.mode = "jumpscare";
    state.deaths++;
    state.dread = 1.0;
    saveProgress();
    CG.gameplayStop();
    vhsGlitch.classList.remove("hidden");
    hud.classList.add("hidden");
    hidingBanner.classList.add("hidden");
    if (graceBanner) graceBanner.classList.add("hidden");
    if (document.pointerLockElement) document.exitPointerLock();
    setTimeout(() => {
      vhsGlitch.classList.add("hidden");
      state.mode = "caught";
      caughtOverlay.classList.remove("hidden");
    }, 1550);
  }

  function retryCheckpoint(withRewardBonus) {
    caughtOverlay.classList.add("hidden");
    if (pauseOverlay) pauseOverlay.classList.add("hidden");
    state.paused = false;
    applyDifficultyEnvironment();
    hud.classList.remove("hidden");
    state.mode = "playing";
    state.hidingSpot = null;
    audio.setHidingAudio(false);
    player.pos.copy(state.checkpoint.pos);
    player.yaw = state.checkpoint.yaw;
    player.pitch = 0;
    if (withRewardBonus) {
      state.flashBattery = 1.0;
      state.flashlightOn = true;
      state.graceTimer = 6.0;
      if (graceBanner) graceBanner.classList.remove("hidden");
      showSubtitle("Đã hồi sinh! Pin đèn pin đầy 100% & 6 giây an toàn khỏi Bóng Ma.", "Revived at checkpoint! 100% Flashlight Battery & 6s Ghost Grace Period!", 4.5);
    } else {
      state.graceTimer = 1.5;
    }
    if (state.climaxActive) {
      ghost.startPatrol(withRewardBonus ? 10 : 3, 0, 10, 1.65);
    } else if (state.powerRestored) {
      ghost.startPatrol(10, 7, 10, 1.50);
    } else {
      ghost.hide();
    }
    CG.gameplayStart();
  }

  function reviveWithRewardAd() {
    if (CG.isAdActive()) return;
    CG.requestRewardedAd(
      () => { retryCheckpoint(true); },
      () => { showSubtitle("Quảng cáo chưa sẵn sàng. Bạn vẫn có thể thử lại từ điểm lưu.", "Ad unavailable right now. You can still retry from checkpoint.", 3.6); }
    );
  }

  function setPaused(paused) {
    if (state.mode !== "playing") return;
    state.paused = !!paused;
    if (pauseOverlay) pauseOverlay.classList.toggle("hidden", !state.paused);
    if (state.paused) {
      CG.gameplayStop();
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      CG.gameplayStart();
      tryPointerLock();
    }
  }

  function fullRestart() {
    clearCheckpoint();
    CG.requestMidgameAd(() => {
      window.location.reload();
    });
  }

  function finishChapter1() {
    state.mode = "ended";
    ghost.hide();
    CG.gameplayStop();
    CG.happytime();
    if (document.pointerLockElement) document.exitPointerLock();
    hud.classList.add("hidden");
    const elapsed = Math.max(1, getElapsedSeconds());
    writeBestTime(elapsed, state.difficulty);
    clearCheckpoint();
    syncTitleSaveUI();
    const best = readBestTime(state.difficulty);
    const modeLabel = state.difficulty === "nightmare" ? loc("Nightmare", "Ác Mộng") : loc("Normal", "Thường");
    endStats.innerHTML =
      "<div><span>" + loc("Mode", "Chế độ") + "</span><strong>" + modeLabel + "</strong></div>" +
      "<div><span>" + loc("Time", "Thời gian") + "</span><strong>" + formatTime(elapsed) + "</strong></div>" +
      "<div><span>" + loc("Best", "Kỷ lục") + "</span><strong>" + formatTime(best || elapsed) + "</strong></div>" +
      "<div><span>" + loc("Hidden", "Ẩn nấp") + "</span><strong>" + state.timesHidden + "</strong></div>" +
      "<div><span>" + loc("Caught", "Bị bắt") + "</span><strong>" + state.deaths + "</strong></div>";
    endOverlay.classList.remove("hidden");
  }

  // =========================================================================
  //  6. SMOOTH MULTI-FLOOR ELEVATION & PLAYER CONTROLS
  // =========================================================================
  const player = {
    pos: new THREE.Vector3(-0.15, 1.62, 0.25),
    yaw: 0.05,
    pitch: -0.04,
    bobPhase: 0,
    stepAccum: 0,
    radius: 0.32,
  };
  const flashDirCurrent = new THREE.Vector3(0, 0, -1);

  function getFloorY(x, z, curFootY) {
    // Mid-landing (z >= 4.85)
    if (z >= 4.85) return -1.8;
    // Stairwell Flights (z between 1.3 and 4.85)
    if (z > 1.3) {
      if (x < -1.12) {
        // Flight 1 (West): Floor 4 (0.0) down to Mid (-1.8)
        const t = Math.max(0, Math.min(1, (z - 1.3) / 3.55));
        return -1.8 * t;
      } else {
        // Flight 2 (East): Mid (-1.8) down to Floor 3 (-3.6)
        const t = Math.max(0, Math.min(1, (4.85 - z) / 3.55));
        return -1.8 - 1.8 * t;
      }
    }
    // Main Floors (z <= 1.3): stay on whichever floor player is currently near
    return curFootY < -1.8 ? -3.6 : 0.0;
  }

  function collidesAt(nx, nz, footY) {
    const r = player.radius;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!c.active()) continue;
      if (footY + 1.55 < c.minY || footY + 0.2 > c.maxY) continue;
      if (nx + r > c.minX && nx - r < c.maxX && nz + r > c.minZ && nz - r < c.maxZ) return true;
    }
    return false;
  }

  const keys = {};
  let isDragging = false, lastMouseX = 0, lastMouseY = 0;

  function triggerHideAction() {
    if (state.mode !== "playing" || state.paused || state.journalOpen) return;
    if (state.hidingSpot) {
      toggleHide(state.hidingSpot);
      return;
    }
    let nearest = null, nearestDist = 2.6;
    for (let i = 0; i < hideSpots.length; i++) {
      const sp = hideSpots[i];
      const d = sp.worldCenter.distanceTo(camera.position);
      if (d < nearestDist) { nearestDist = d; nearest = sp; }
    }
    if (nearest) {
      toggleHide(nearest);
    } else {
      showSubtitle("Không có tủ gỗ gần đây để ẩn nấp.", "No wooden wardrobe nearby to hide in.", 2.4);
    }
  }

  function toggleJournal(forceState) {
    if (state.mode !== "playing" || state.paused) return;
    state.journalOpen = typeof forceState === "boolean" ? forceState : !state.journalOpen;
    journalOverlay.classList.toggle("hidden", !state.journalOpen);
    if (state.journalOpen) {
      CG.gameplayStop();
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      CG.gameplayStart();
      tryPointerLock();
    }
  }

  window.addEventListener("keydown", (e) => {
    keys[e.code] = true;
    if (e.code === "KeyM") {
      handleMuteToggle();
      return;
    }
    if (state.mode !== "playing") return;
    if (e.code === "KeyP") {
      setPaused(!state.paused);
      return;
    }
    if (e.code === "Escape") {
      if (state.journalOpen) { toggleJournal(false); return; }
      setPaused(!state.paused);
      return;
    }
    if (state.paused) return;
    if (e.code === "KeyF") { state.flashlightOn = !state.flashlightOn; audio.playFlashlightClick(); syncTouchButtons(); }
    else if (e.code === "KeyE") {
      if (state.hidingSpot) toggleHide(state.hidingSpot);
      else if (activeInteractable) activeInteractable.onInteract();
    } else if (e.code === "KeyH") {
      triggerHideAction();
    } else if (e.code === "KeyJ" || e.code === "Tab") {
      e.preventDefault();
      toggleJournal();
    }
  });
  window.addEventListener("keyup", (e) => { keys[e.code] = false; });

  function applyLookDelta(dx, dy, sens) {
    player.yaw -= dx * sens;
    if (state.hidingSpot) {
      let rel = player.yaw - state.hidingSpot.facingYaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      rel = Math.max(-0.62, Math.min(0.62, rel));
      player.yaw = state.hidingSpot.facingYaw + rel;
      player.pitch = Math.max(-0.35, Math.min(0.35, player.pitch - dy * sens));
    } else {
      player.pitch = Math.max(-1.25, Math.min(1.25, player.pitch - dy * sens));
    }
  }

  renderer.domElement.addEventListener("mousedown", (e) => {
    if (state.mode !== "playing" || state.journalOpen || state.paused || state.adPaused) return;
    audio.init();
    if (e.button === 0) {
      if (!document.pointerLockElement) tryPointerLock();
      isDragging = true; lastMouseX = e.clientX; lastMouseY = e.clientY;
    }
  });
  window.addEventListener("mouseup", () => { isDragging = false; });
  window.addEventListener("mousemove", (e) => {
    if (state.mode !== "playing" || state.journalOpen || state.paused || state.adPaused) return;
    const dx = document.pointerLockElement === renderer.domElement ? e.movementX : (isDragging ? e.clientX - lastMouseX : 0);
    const dy = document.pointerLockElement === renderer.domElement ? e.movementY : (isDragging ? e.clientY - lastMouseY : 0);
    if (isDragging) { lastMouseX = e.clientX; lastMouseY = e.clientY; }
    if (!dx && !dy) return;
    const sens = document.pointerLockElement === renderer.domElement ? 0.0022 : 0.0042;
    applyLookDelta(dx, dy, sens);
  });

  // ---------------- Mobile Virtual Thumbstick & Touch Look ----------------
  const touchInput = { stickX: 0, stickY: 0, stickId: null, lookId: null, lookX: 0, lookY: 0 };

  function updateStickVisual(nx, ny) {
    if (!stickKnob) return;
    const maxPx = 36;
    stickKnob.style.transform = "translate(" + (nx * maxPx).toFixed(1) + "px, " + (ny * maxPx).toFixed(1) + "px)";
  }

  function handleStickPoint(clientX, clientY) {
    if (!stickZone) return;
    const rect = stickZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(24, rect.width * 0.42);
    let dx = (clientX - cx) / maxR;
    let dy = (clientY - cy) / maxR;
    const mag = Math.hypot(dx, dy);
    if (mag > 1) { dx /= mag; dy /= mag; }
    if (mag < 0.12) { dx = 0; dy = 0; }
    touchInput.stickX = dx;
    touchInput.stickY = dy;
    updateStickVisual(dx, dy);
  }

  if (stickZone) {
    stickZone.addEventListener("touchstart", (e) => {
      if (state.mode !== "playing" || state.paused || state.journalOpen) return;
      e.preventDefault();
      audio.init();
      const t = e.changedTouches[0];
      if (!t) return;
      touchInput.stickId = t.identifier;
      handleStickPoint(t.clientX, t.clientY);
    }, { passive: false });

    stickZone.addEventListener("touchmove", (e) => {
      if (touchInput.stickId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === touchInput.stickId) {
          e.preventDefault();
          handleStickPoint(t.clientX, t.clientY);
          break;
        }
      }
    }, { passive: false });

    const endStick = (e) => {
      if (touchInput.stickId === null) return;
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === touchInput.stickId) {
          touchInput.stickId = null;
          touchInput.stickX = 0;
          touchInput.stickY = 0;
          updateStickVisual(0, 0);
          break;
        }
      }
    };
    stickZone.addEventListener("touchend", endStick, { passive: true });
    stickZone.addEventListener("touchcancel", endStick, { passive: true });
  }

  // Right-half / canvas touch-drag camera look
  renderer.domElement.addEventListener("touchstart", (e) => {
    if (state.mode !== "playing" || state.paused || state.journalOpen || state.adPaused) return;
    audio.init();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === touchInput.stickId) continue;
      if (touchInput.lookId === null) {
        touchInput.lookId = t.identifier;
        touchInput.lookX = t.clientX;
        touchInput.lookY = t.clientY;
        break;
      }
    }
  }, { passive: true });

  renderer.domElement.addEventListener("touchmove", (e) => {
    if (touchInput.lookId === null || state.mode !== "playing" || state.paused || state.journalOpen || state.adPaused) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === touchInput.lookId) {
        e.preventDefault();
        const dx = t.clientX - touchInput.lookX;
        const dy = t.clientY - touchInput.lookY;
        touchInput.lookX = t.clientX;
        touchInput.lookY = t.clientY;
        applyLookDelta(dx, dy, 0.0052);
        break;
      }
    }
  }, { passive: false });

  const endLook = (e) => {
    if (touchInput.lookId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === touchInput.lookId) {
        touchInput.lookId = null;
        break;
      }
    }
  };
  renderer.domElement.addEventListener("touchend", endLook, { passive: true });
  renderer.domElement.addEventListener("touchcancel", endLook, { passive: true });

  function syncTouchButtons() {
    if (btnTouchFlash) btnTouchFlash.classList.toggle("active", !!state.flashlightOn);
    if (btnTouchSprint) btnTouchSprint.classList.toggle("active", !!state.mobileSprint);
    if (btnTouchHide) btnTouchHide.classList.toggle("active", !!state.hidingSpot);
    if (btnTouchInteract) btnTouchInteract.classList.toggle("ready", !!(state.hidingSpot || activeInteractable));
  }

  function bindTouchAction(el, fn) {
    if (!el) return;
    el.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      audio.init();
      fn();
      syncTouchButtons();
    });
  }

  bindTouchAction(btnTouchInteract, () => {
    if (state.mode !== "playing" || state.paused || state.journalOpen) return;
    if (state.hidingSpot) toggleHide(state.hidingSpot);
    else if (activeInteractable) activeInteractable.onInteract();
  });
  bindTouchAction(btnTouchFlash, () => {
    if (state.mode !== "playing" || state.paused || state.journalOpen) return;
    state.flashlightOn = !state.flashlightOn;
    audio.playFlashlightClick();
  });
  bindTouchAction(btnTouchHide, () => triggerHideAction());
  bindTouchAction(btnTouchSprint, () => {
    if (state.mode !== "playing" || state.paused || state.journalOpen) return;
    state.mobileSprint = !state.mobileSprint;
  });

  let activeInteractable = null;
  function updateInteractable() {
    if (state.hidingSpot) {
      interactPrompt.textContent = loc("Exit hiding [E]  ·  Flashlight [F]", "Bước ra ngoài [E]  ·  Đèn pin [F]");
      interactPrompt.classList.add("visible");
      return;
    }
    const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
    let best = null, bestScore = -1;
    for (let i = 0; i < interactables.length; i++) {
      const it = interactables[i];
      if (!it.enabled()) continue;
      const toObj = it.pos.clone().sub(camera.position);
      if (toObj.length() > it.radius) continue;
      const dot = toObj.normalize().dot(lookDir);
      if (dot > 0.60 && dot > bestScore) { bestScore = dot; best = it; }
    }
    activeInteractable = best;
    if (best) {
      interactPrompt.textContent = typeof best.label === "function" ? best.label() : best.label;
      interactPrompt.classList.add("visible"); reticle.classList.add("active");
    } else {
      interactPrompt.classList.remove("visible"); reticle.classList.remove("active");
    }
  }

  function applySavedWorldState(saved) {
    if (saved.difficulty === "nightmare" || saved.difficulty === "normal") {
      state.difficulty = saved.difficulty;
      syncDifficultyUI();
    }
    state.hasFuse = !!saved.hasFuse;
    state.powerRestored = !!saved.powerRestored;
    state.hasKey404 = !!saved.hasKey404;
    door404Open = !!saved.door404Open;
    if (door404Open) { door404Angle = 1.62; door404Pivot.rotation.y = -1.62; }
    state.hasGateKey = !!saved.hasGateKey;
    state.climaxActive = !!saved.climaxActive;
    state.beat402PeekTriggered = !!saved.beat402PeekTriggered;
    state.floorUnlocked = saved.floorUnlocked || 4;
    state.flashBattery = typeof saved.flashBattery === "number" ? Math.max(0.2, Math.min(1, saved.flashBattery)) : 1.0;
    state.timesHidden = saved.timesHidden || 0;
    state.deaths = saved.deaths || 0;
    state.scaresCount = saved.scaresCount || 0;
    state.elapsedOffsetSec = saved.elapsedSec || 0;
    if (Array.isArray(saved.notes)) {
      state.notes = [];
      saved.notes.forEach((n) => {
        if (n && (n.titleVi || n.title)) {
          addNote(n.titleVi || n.title, n.bodyVi || n.body, n.titleEn || n.title, n.bodyEn || n.body);
        }
      });
    }
    if (saved.checkpoint) {
      state.checkpoint = {
        pos: new THREE.Vector3(saved.checkpoint.x, saved.checkpoint.y, saved.checkpoint.z),
        yaw: saved.checkpoint.yaw || 0,
      };
    }

    fuseMesh.visible = !state.hasFuse;
    fuseGlow.intensity = state.hasFuse ? 0 : 0.75;
    key404Mesh.visible = !state.hasKey404;
    keepsakeGroup.visible = !state.hasGateKey;

    if (state.powerRestored) {
      breakerLedMat.color.setHex(0x36ff64);
      breakerLight.color.setHex(0x36ff64);
    }

    applyDifficultyEnvironment();
    if (state.climaxActive) {
      setF4Power(true, true);
      f3FluorLight.color.setHex(0xff2618);
      f3TubeMat.color.setHex(0xff3624);
      ghost.startPatrol(3, 0, 10, 1.65);
      setObjective("CHẠY THOÁT: Xuống Tầng 3 mở cổng sắt thoát hiểm!", "ESCAPE: Reach Floor 3's Ground Exit Iron Gate!");
    } else if (state.powerRestored) {
      setF4Power(true, false);
      ghost.startPatrol(10, 7, 10, 1.50);
      if (door404Open) setObjective("Lấy hộp kỷ vật & Chìa cổng sắt trên bàn thờ", "Take Grandmother's keepsake & Gate Key from the altar");
      else if (state.hasKey404) setObjective("Mở cửa vào Phòng 404", "Unlock and enter Room 404");
      else setObjective("Lên lại Tầng 4 · Tìm chìa khóa P.404 (Ẩn nấp bằng [E] nếu cần)", "Return to Floor 4 · Find Room 404 Key (Hide with [E] if needed)");
    } else if (state.hasFuse) {
      setF4Power(false);
      setObjective("Lắp cầu chì vào Tủ Điện Tổng Tầng 3", "Install the fuse at Floor 3 Breaker Panel");
    } else {
      applyDifficultyEnvironment();
      setF4Power(false);
      setObjective("Xuống cầu thang Tầng 3 đóng cầu dao tổng", "Go down the stairwell to Floor 3 & restore the breaker");
    }

    player.pos.copy(state.checkpoint.pos);
    player.yaw = state.checkpoint.yaw;
    player.pitch = 0;
  }

  function startGame(fromSave) {
    audio.init();
    syncMuteUI();
    state.mode = "playing";
    state.paused = false;
    state.startTime = performance.now();
    titleOverlay.classList.add("hidden");
    hud.classList.remove("hidden");

    const saved = fromSave ? loadSave() : null;
    if (saved) {
      applySavedWorldState(saved);
      showSubtitle("Đã tiếp tục từ điểm lưu gần nhất.", "Resumed from your last checkpoint.", 3.6);
    } else {
      clearCheckpoint();
      state.elapsedOffsetSec = 0;
      state.checkpoint = { pos: new THREE.Vector3(-0.15, 1.62, 0.25), yaw: 0.05 };
      player.pos.copy(state.checkpoint.pos);
      player.yaw = state.checkpoint.yaw;
      player.pitch = -0.04;
      setF4Power(false);
      setObjective("Xuống cầu thang Tầng 3 đóng cầu dao tổng", "Go down the stairwell to Floor 3 & restore the breaker");
      showSubtitle("23:42 — Điện hành lang Tầng 4 đã bị ngắt. Xuống Tầng 3 tìm cầu chì đóng cầu dao trước.", "11:42 PM — Floor 4 power is cut. Head down the stairwell to Floor 3 to restore power.", 5.2);
      saveProgress();
    }
    syncTouchButtons();
    CG.gameplayStart();
  }

  btnPlay.addEventListener("click", () => startGame(false));
  if (btnContinue) btnContinue.addEventListener("click", () => startGame(true));
  btnReplay.addEventListener("click", fullRestart);
  btnRetry.addEventListener("click", () => retryCheckpoint(false));
  if (btnReviveAd) btnReviveAd.addEventListener("click", reviveWithRewardAd);
  if (btnRestartCaught) btnRestartCaught.addEventListener("click", fullRestart);
  if (btnPauseHud) btnPauseHud.addEventListener("click", () => setPaused(!state.paused));
  if (btnResume) btnResume.addEventListener("click", () => setPaused(false));
  if (btnRestartPause) btnRestartPause.addEventListener("click", fullRestart);
  if (btnMuteHud) btnMuteHud.addEventListener("click", handleMuteToggle);
  if (btnMuteTitle) btnMuteTitle.addEventListener("click", handleMuteToggle);
  if (btnMutePause) btnMutePause.addEventListener("click", handleMuteToggle);
  if (btnNotesHud) btnNotesHud.addEventListener("click", () => toggleJournal());
  if (btnCloseJournal) btnCloseJournal.addEventListener("click", () => toggleJournal(false));
  if (btnLangTitle) btnLangTitle.addEventListener("click", toggleLanguage);
  if (btnLangPause) btnLangPause.addEventListener("click", toggleLanguage);
  if (btnModeNormal) btnModeNormal.addEventListener("click", () => setDifficulty("normal"));
  if (btnModeNightmare) btnModeNightmare.addEventListener("click", () => setDifficulty("nightmare"));

  syncDifficultyUI();
  applyLanguage();

  // =========================================================================
  //  7. MAIN LOOP
  // =========================================================================
  let lastT = performance.now(), heartbeatClock = 0;

  // ---------------- Three.js 0.170 EffectComposer Post-Processing ----------------
  let composer = null;
  let ssaoPass = null;
  let bloomPass = null;
  let gradePass = null;
  if (ADDONS.EffectComposer && ADDONS.RenderPass && ADDONS.UnrealBloomPass && ADDONS.OutputPass) {
    composer = new ADDONS.EffectComposer(renderer);
    composer.addPass(new ADDONS.RenderPass(scene, camera));

    if (ADDONS.SSAOPass && !isSmallMobile) {
      ssaoPass = new ADDONS.SSAOPass(scene, camera, window.innerWidth, window.innerHeight);
      ssaoPass.kernelRadius = 0.42;
      ssaoPass.minDistance = 0.0015;
      ssaoPass.maxDistance = 0.085;
      composer.addPass(ssaoPass);
    }

    bloomPass = new ADDONS.UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.18,
      0.35,
      0.92
    );
    composer.addPass(bloomPass);

    if (ADDONS.ShaderPass) {
      const HorrorGradeShader = {
        uniforms: {
          tDiffuse: { value: null },
          uTime: { value: 0 },
          uChroma: { value: 0 },
          uGrain: { value: 0.006 },
          uVignette: { value: 0.20 }
        },
        vertexShader: [
          "varying vec2 vUv;",
          "void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
        ].join("\n"),
        fragmentShader: [
          "uniform sampler2D tDiffuse;",
          "uniform float uTime;",
          "uniform float uChroma;",
          "uniform float uGrain;",
          "uniform float uVignette;",
          "varying vec2 vUv;",
          "float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }",
          "void main() {",
          "  vec2 offset = vec2(uChroma * 0.0045, 0.0);",
          "  float r = texture2D(tDiffuse, vUv + offset).r;",
          "  float g = texture2D(tDiffuse, vUv).g;",
          "  float b = texture2D(tDiffuse, vUv - offset).b;",
          "  vec3 col = vec3(r, g, b);",
          "  float n = (hash(vUv * 640.0 + fract(uTime * 17.3)) - 0.5) * uGrain;",
          "  col += n;",
          "  float d = distance(vUv, vec2(0.5));",
          "  col *= smoothstep(0.95, 0.95 - uVignette, d);",
          "  gl_FragColor = vec4(max(col, 0.0), 1.0);",
          "}"
        ].join("\n")
      };
      gradePass = new ADDONS.ShaderPass(HorrorGradeShader);
      composer.addPass(gradePass);
    }

    composer.addPass(new ADDONS.OutputPass());
  }

  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;

    // Spring-damped Room 404 door swing with tactile settle
    if (door404Open) {
      const targetAngle = 1.62;
      door404Vel += (targetAngle - door404Angle) * 18.0 * dt;
      door404Vel *= Math.exp(-5.8 * dt);
      door404Angle += door404Vel * dt;
      door404Pivot.rotation.y = -door404Angle;
    }
    // Damped Floor 3 breaker lever throw
    const leverTarget = state.powerRestored ? 0.58 : -0.55;
    breakerLeverAngle += (leverTarget - breakerLeverAngle) * Math.min(1, dt * 11.0);
    breakerLeverPivot.rotation.z = breakerLeverAngle;

    // Update diegetic 1990s camcorder timestamp
    if (hudClock) {
      const el = Math.floor(getElapsedSeconds());
      const mm = 42 + Math.floor(el / 60);
      const hh = (23 + Math.floor(mm / 60)) % 24;
      const m2 = String(mm % 60).padStart(2, "0");
      const s2 = String(el % 60).padStart(2, "0");
      hudClock.textContent = "1994 · " + String(hh).padStart(2, "0") + ":" + m2 + ":" + s2;
    }

    // Sway hanging laundry sheets on Floor 3
    laundryMeshes.forEach((l) => {
      l.mesh.rotation.x = Math.sin(now * 0.0018 + l.phase) * 0.09;
    });

    if (state.mode === "title") {
      setF4Power(true, false);
      camera.position.set(Math.sin(now * 0.00035) * 0.18, 1.54, -3.2 + Math.sin(now * 0.00025) * 0.45);
      camera.rotation.set(-0.04, Math.sin(now * 0.0003) * 0.07, 0);
      flashlight.position.copy(camera.position).add(new THREE.Vector3(0.18, -0.14, 0));
      flashTarget.position.set(0, 1.25, -16);
      flashlight.intensity = 10.5;
      flashBeamMesh.visible = true;
      flashBeamMesh.position.copy(flashlight.position);
      flashBeamMesh.lookAt(flashTarget.position);
      flashBeamMat.opacity = 0.095;
      beamDustPoints.visible = true;
    } else if (state.mode === "jumpscare") {
      flashlight.intensity = 0.0;
      flashBounce.intensity = 0.0;
      hemiLight.intensity = 0.02;
      ambLight.intensity = 0.02;
      moonDir.intensity = 0.02;
      const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
      ghost.update(dt, now, { pos: camera.position, lookDir, flashlightOn: false, sprinting: false, hiding: false, hidingEnteredSeen: false });
      camera.position.set(
        player.pos.x + (Math.random() - 0.5) * 0.08,
        player.pos.y - 0.08 + (Math.random() - 0.5) * 0.08,
        player.pos.z + (Math.random() - 0.5) * 0.08
      );
      camera.lookAt(ghost.pos.x, ghost.pos.y + 1.60, ghost.pos.z);
    } else if (state.mode === "playing") {
      if (state.paused || state.adPaused) {
        renderer.render(scene, camera);
        return;
      }
      if (state.graceTimer > 0) {
        state.graceTimer = Math.max(0, state.graceTimer - dt);
        if (graceBanner) {
          if (state.graceTimer > 0) {
            graceBanner.classList.remove("hidden");
            graceBanner.textContent = loc("SAFE GRACE: ", "AN TOÀN: ") + state.graceTimer.toFixed(1) + "s";
          } else {
            graceBanner.classList.add("hidden");
          }
        }
      }
      let sprinting = false, moving = false;
      if (!state.journalOpen && !state.hidingSpot) {
        sprinting = !!(keys["ShiftLeft"] || keys["ShiftRight"] || state.mobileSprint);
        const speed = sprinting ? 3.8 : 2.35;
        let mx = 0, mz = 0;
        if (keys["KeyW"] || keys["ArrowUp"]) mz -= 1;
        if (keys["KeyS"] || keys["ArrowDown"]) mz += 1;
        if (keys["KeyA"] || keys["ArrowLeft"]) mx -= 1;
        if (keys["KeyD"] || keys["ArrowRight"]) mx += 1;
        mx += touchInput.stickX;
        mz += touchInput.stickY;
        moving = Math.hypot(mx, mz) > 0.08;

        const curFootY = player.pos.y - 1.62;
        if (moving) {
          const len = Math.hypot(mx, mz);
          if (len > 1) { mx /= len; mz /= len; }
          const sinY = Math.sin(player.yaw), cosY = Math.cos(player.yaw);
          const vx = (mx * cosY + mz * sinY) * speed * dt;
          const vz = (-mx * sinY + mz * cosY) * speed * dt;
          if (!collidesAt(player.pos.x + vx, player.pos.z, curFootY)) player.pos.x += vx;
          if (!collidesAt(player.pos.x, player.pos.z + vz, curFootY)) player.pos.z += vz;
          player.bobPhase += dt * (sprinting ? 12.5 : 8.2);
          player.stepAccum += dt * (sprinting ? 2.5 : 1.55);
          if (player.stepAccum >= 1.0) { player.stepAccum = 0; audio.playFootstep(sprinting, player.pos.z < 1.3); }
        }
        const targetFootY = getFloorY(player.pos.x, player.pos.z, curFootY);
        player.pos.y += ((targetFootY + 1.62) - player.pos.y) * Math.min(1, dt * 16);
      }

      const bobY = (!state.hidingSpot && moving) ? Math.sin(player.bobPhase) * (sprinting ? 0.05 : 0.03) : Math.sin(now * 0.002) * 0.008;
      if (hideLerp) {
        const k = Math.min(1, dt * 11.5);
        player.pos.lerp(hideLerp.targetPos, k);
        let dYaw = hideLerp.targetYaw - player.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        player.yaw += dYaw * k;
        player.pitch += (hideLerp.targetPitch - player.pitch) * k;
        hideLerp.t += dt;
        if (hideLerp.t > 0.42 || player.pos.distanceTo(hideLerp.targetPos) < 0.015) {
          player.pos.copy(hideLerp.targetPos);
          player.yaw = hideLerp.targetYaw;
          player.pitch = hideLerp.targetPitch;
          hideLerp = null;
        }
      }
      const shX = cameraShake > 0.001 ? (Math.random() - 0.5) * cameraShake : 0;
      const shY = cameraShake > 0.001 ? (Math.random() - 0.5) * cameraShake : 0;
      camera.position.set(player.pos.x + shX, player.pos.y + bobY + shY, player.pos.z);
      camera.rotation.set(player.pitch + shY * 0.4, player.yaw + shX * 0.4, shX * 0.6);

      // Update floor indicator badge
      const fy = player.pos.y - 1.62;
      floorBadge.textContent = fy > -0.7 ? loc("FLOOR 4", "TẦNG 4") : (fy < -2.7 ? loc("FLOOR 3", "TẦNG 3") : loc("STAIRWELL", "CẦU THANG"));

      // Early Doorframe Peek Beat: when player ventures down Floor 4 corridor before restoring power, Ghost peeks from 402!
      if (!state.beat402PeekTriggered && !state.powerRestored && fy > -0.5 && player.pos.z < -4.0) {
        state.beat402PeekTriggered = true;
        state.scaresCount++;
        triggerScarePulse(0.85);
        ghost.setPeek(new THREE.Vector3(-0.98, F4Y, -10.85), Math.PI / 2 - 0.35);
      }

      // Flashlight follow
      const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
      flashDirCurrent.lerp(lookDir, Math.min(1, dt * 14));
      const rVec = new THREE.Vector3(1, 0, 0).applyEuler(camera.rotation);
      flashlight.position.copy(camera.position).addScaledVector(rVec, 0.14).add(new THREE.Vector3(0, -0.14, 0));
      flashTarget.position.copy(flashlight.position).addScaledVector(flashDirCurrent, 8.0);
      flashBounce.position.copy(flashlight.position);
      const drainRate = state.difficulty === "nightmare" ? 0.0095 : 0.0042;
      const rechargeRate = state.difficulty === "nightmare" ? 0.0075 : 0.012;
      if (state.flashlightOn) {
        state.flashBattery = Math.max(0.0, state.flashBattery - dt * drainRate);
        if (state.flashBattery <= 0.005) { state.flashlightOn = false; audio.playFlashlightClick(); }
      } else {
        state.flashBattery = Math.min(1.0, state.flashBattery + dt * rechargeRate);
      }
      const flashActive = state.flashlightOn && state.flashBattery > 0.01;
      flashlight.intensity = flashActive ? (11.5 * (0.45 + 0.55 * state.flashBattery)) : 0.0;
      flashBounce.intensity = flashActive ? 0.85 : 0.0;
      flashBeamMesh.visible = flashActive;
      if (flashActive) {
        flashBeamMesh.position.copy(flashlight.position);
        flashBeamMesh.lookAt(flashTarget.position);
        flashBeamMat.opacity = 0.045 + 0.065 * state.flashBattery;
      }
      beamDustPoints.visible = flashActive;
      beamDustMat.opacity = flashActive ? (0.28 + 0.34 * state.flashBattery) : 0.0;
      batteryFill.style.width = Math.round(state.flashBattery * 100) + "%";

      // Update Active Ghost Stalker AI (respect grace period after rewarded revive)
      ghost.update(dt, now, {
        pos: camera.position, lookDir, flashlightOn: flashActive,
        sprinting, hiding: !!state.hidingSpot || state.graceTimer > 0, hidingEnteredSeen: state.hidingEnteredSeen,
      }, handlePlayerCaught);

      // Dread & Heartbeat (stronger while hiding with ghost nearby or during chase)
      const gDist = ghost.visible ? ghost.pos.distanceTo(camera.position) : 99;
      const targetDread = state.climaxActive ? 0.8 : Math.max(0, 1.0 - gDist / 11.0) * 0.85;
      state.dread += (targetDread - state.dread) * Math.min(1, dt * 3);
      if (state.dread > 0.38 || state.hidingSpot) {
        heartbeatClock += dt;
        const period = state.dread > 0.65 ? 0.62 : 0.95;
        if (heartbeatClock > period) { heartbeatClock = 0; audio.playHeartbeat(state.dread > 0.65); }
      }

      updateInteractable();
      syncTouchButtons();
    }

    // Flicker Floor 4 bulbs & Floor 3 fluorescent tube
    f4Lights.forEach((cl, i) => {
      if (cl.dead) return;
      let mult = cl.flicker ? (Math.sin(now * 0.023 + i * 7) * Math.sin(now * 0.067) > 0.55 ? 0.2 : 0.92) : (0.96 + Math.sin(now * 0.005 + i) * 0.04);
      cl.pt.intensity = cl.baseInt * mult; cl.spriteMat.opacity = 0.68 * mult;
    });
    const fl = Math.sin(now * 0.031) * Math.sin(now * 0.083) > 0.62 ? 0.28 : 1.0;
    f3FluorLight.intensity = (state.climaxActive ? 5.8 : 4.8) * fl;

    // Update drifting flashlight-beam dust motes in front of camera
    if (beamDustPoints.visible) {
      const fwd = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
      const right = new THREE.Vector3(1, 0, 0).applyEuler(camera.rotation);
      const up = new THREE.Vector3(0, 1, 0).applyEuler(camera.rotation);
      const arr = beamDustGeo.attributes.position.array;
      const tSec = now * 0.001;
      for (let i = 0; i < beamDustCount; i++) {
        const o = beamDustOffsets[i];
        const driftX = o.ox + Math.sin(tSec * o.speed + o.phase) * 0.14;
        const driftY = o.oy + Math.cos(tSec * o.speed * 0.8 + o.phase) * 0.11;
        arr[i*3]   = flashlight.position.x + fwd.x * o.dist + right.x * driftX + up.x * driftY;
        arr[i*3+1] = flashlight.position.y + fwd.y * o.dist + right.y * driftX + up.y * driftY;
        arr[i*3+2] = flashlight.position.z + fwd.z * o.dist + right.z * driftX + up.z * driftY;
      }
      beamDustGeo.attributes.position.needsUpdate = true;
    }

    // Layered billowing incense smoke wisps curling upward from the 3 altar sticks + ember flicker
    smokeSprites.forEach((sm) => {
      sm.userData.age = (sm.userData.age + dt * 0.21) % 1.0;
      const a = sm.userData.age;
      const curl = Math.sin(now * 0.0016 + a * sm.userData.curlFreq * 3.0 + sm.userData.curlPhase) * (0.03 + a * 0.10);
      const curlZ = Math.cos(now * 0.0013 + a * 5.2 + sm.userData.curlPhase) * (0.02 + a * 0.08);
      sm.position.set(
        -6.18 + curl + sm.userData.dx * a,
        F4Y + 1.54 + a * 1.18,
        -22.0 + sm.userData.stickDz + curlZ + sm.userData.dz * a
      );
      const sc = 0.08 + a * 0.36;
      sm.scale.set(sc, sc * 1.15, 1);
      sm.material.opacity = Math.sin(a * Math.PI) * 0.34;
      sm.material.color.setRGB(0.95 - a * 0.16, 0.82 - a * 0.04, 0.72 + a * 0.12);
    });
    const emberPulse = 0.85 + Math.sin(now * 0.011) * 0.12 + Math.sin(now * 0.027) * 0.06;
    altarEmberLight.intensity = 1.4 * emberPulse;
    emberGlowSprites.forEach((esp, idx) => {
      const s = 0.11 + Math.sin(now * 0.014 + idx * 2.1) * 0.02;
      esp.scale.set(s, s, 1);
    });
    candleFlameSprites.forEach((flm, idx) => {
      const fy = 0.22 + Math.sin(now * 0.019 + idx * 3.1) * 0.035;
      flm.scale.set(0.16, fy, 1);
    });

    // Decay scare chromatic aberration pulse & camera micro-shake
    if (scarePulse > 0.001 || state.dread > 0.55) {
      scarePulse = Math.max(0, scarePulse - dt * 1.55);
      cameraShake = Math.max(0, cameraShake - dt * 0.12);
      const activeChroma = Math.max(scarePulse, Math.max(0, (state.dread - 0.55) * 0.55) * 0.5);
      if (chromaPulse) {
        chromaPulse.style.opacity = activeChroma.toFixed(3);
        const shift = (activeChroma * 4.5).toFixed(1);
        chromaPulse.style.transform = "translate3d(" + (Math.sin(now * 0.09) * shift).toFixed(1) + "px, 0, 0)";
      }
    } else if (chromaPulse && chromaPulse.style.opacity !== "0") {
      chromaPulse.style.opacity = "0";
    }

    dreadVignette.style.opacity = (0.34 + state.dread * 0.55).toFixed(2);
    if (subtitleTimer > 0) { subtitleTimer -= dt; if (subtitleTimer <= 0) subtitleBox.classList.remove("visible"); }
    if (gradePass) {
      gradePass.uniforms.uTime.value = now * 0.001;
      gradePass.uniforms.uChroma.value = Math.max(scarePulse, Math.max(0, (state.dread - 0.55) * 0.55) * 0.5);
    }
    if (composer) composer.render();
    else renderer.render(scene, camera);
  }

  window.addEventListener("resize", () => {
    camera.fov = getTargetFov();
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (composer) composer.setSize(window.innerWidth, window.innerHeight);
    if (ssaoPass) ssaoPass.setSize(window.innerWidth, window.innerHeight);
    if (bloomPass) bloomPass.resolution.set(window.innerWidth, window.innerHeight);
  });

  // ---------------- Verification Hook for Headless Playwright ----------------
  global.__NHA_DEBUG = {
    audio,
    hasComposer: () => !!composer,
    hasSSAO: () => !!ssaoPass,
    hasBloom: () => !!bloomPass,
    getAssetStats: () => (AAA.stats || null),
    getState() {
      return {
        mode: state.mode,
        lang: state.lang,
        difficulty: state.difficulty,
        bestNormal: readBestTime("normal"),
        bestNightmare: readBestTime("nightmare"),
        paused: state.paused,
        journalOpen: state.journalOpen,
        muted: audio.isMuted(),
        flashlightOn: state.flashlightOn,
        flashBattery: state.flashBattery,
        graceTimer: state.graceTimer,
        hiding: !!state.hidingSpot,
        mobileSprint: state.mobileSprint,
        hasFuse: state.hasFuse,
        powerRestored: state.powerRestored,
        hasKey404: state.hasKey404,
        pos: { x: player.pos.x, y: player.pos.y, z: player.pos.z },
        yaw: player.yaw,
        pitch: player.pitch,
      };
    },
    setLanguage,
    setDifficulty,
    recordBestTime(diff, sec) {
      writeBestTime(sec, diff);
      syncTitleSaveUI();
    },
    toggleJournal,
    setPaused,
    showCaughtScreen() {
      state.mode = "caught";
      state.flashBattery = 0.25;
      titleOverlay.classList.add("hidden");
      hud.classList.add("hidden");
      vhsGlitch.classList.add("hidden");
      if (pauseOverlay) pauseOverlay.classList.add("hidden");
      caughtOverlay.classList.remove("hidden");
    },
    setShot(shotName) {
      state.mode = "playing";
      titleOverlay.classList.add("hidden");
      caughtOverlay.classList.add("hidden");
      vhsGlitch.classList.add("hidden");
      hidingBanner.classList.add("hidden");
      hud.classList.remove("hidden");
      state.hidingSpot = null;
      state.flashlightOn = true;
      subtitleBox.classList.remove("visible");
      interactPrompt.classList.remove("visible");

      if (shotName === "corridor_ld1") {
        setF4Power(true, false);
        ghost.hide();
        player.pos.set(0.12, F4Y + 1.58, -3.55);
        player.yaw = 0.03; player.pitch = -0.04;
        state.flashlightOn = true;
        state.flashBattery = 0.88;
        floorBadge.textContent = loc("FLOOR 4", "TẦNG 4");
        setObjective("Đi dọc hành lang tới Phòng 404", "Walk down the 4th-floor corridor to Room 404");
      } else if (shotName === "altar_ld1") {
        state.dread = 0; scarePulse = 0;
        setF4Power(true, false);
        ghost.hide();
        door404Open = true; door404Angle = 1.62; door404Pivot.rotation.y = -1.62;
        player.pos.set(-3.35, F4Y + 1.56, -21.95);
        player.yaw = 1.48; player.pitch = -0.06;
        state.flashlightOn = true;
        state.flashBattery = 0.84;
        floorBadge.textContent = loc("FLOOR 4", "TẦNG 4");
        setObjective("Lấy hộp kỷ vật & Chìa cổng sắt trên bàn thờ", "Take Grandmother's keepsake & Gate Key from the altar");
      } else if (shotName === "ghost_peek") {
        setF4Power(true, false);
        player.pos.set(0.32, F4Y + 1.62, -9.65);
        player.yaw = 0.34; player.pitch = -0.03;
        ghost.setPeek(new THREE.Vector3(-0.76, F4Y, -11.45), 0.38);
        ghost._animateBody(0.016, 1000, "peeking");
        setObjective("Xuống cầu thang Tầng 3 đóng cầu dao tổng", "Go down the stairwell to Floor 3 & restore the breaker");
      } else if (shotName === "v2_stairwell_stairs") {
        setF4Power(false, false);
        ghost.hide();
        moonDir.intensity = 5.6; breezeSpot.intensity = 64.0; hemiLight.intensity = 0.52;
        player.pos.set(-0.25, F4Y + 2.25, 0.25);
        player.yaw = 2.75; player.pitch = -0.36;
        state.flashlightOn = false;
        floorBadge.textContent = loc("FLOOR 4", "TẦNG 4");
        setObjective("Đi dọc hành lang tới Phòng 404", "Walk down the 4th-floor corridor to Room 404");
      } else if (shotName === "v2_landing_gate") {
        setF4Power(false, false);
        ghost.hide();
        moonDir.intensity = 5.6; breezeSpot.intensity = 64.0; hemiLight.intensity = 0.52;
        player.pos.set(1.42, F4Y + 1.56, 0.92);
        player.yaw = 0.62; player.pitch = -0.06;
        state.flashlightOn = false;
        floorBadge.textContent = loc("FLOOR 4", "TẦNG 4");
        setObjective("Đi dọc hành lang tới Phòng 404", "Walk down the 4th-floor corridor to Room 404");
      } else if (shotName === "v2_corridor_sunlit") {
        setF4Power(false, false);
        ghost.hide();
        moonDir.intensity = 5.6; breezeSpot.intensity = 64.0; hemiLight.intensity = 0.52;
        player.pos.set(-0.22, F4Y + 1.48, -3.45);
        player.yaw = -0.06; player.pitch = -0.03;
        state.flashlightOn = false;
        floorBadge.textContent = loc("FLOOR 4", "TẦNG 4");
        setObjective("Đi dọc hành lang tới Phòng 404", "Walk down the 4th-floor corridor to Room 404");
      } else if (shotName === "stairwell_landing") {
        setF4Power(false, false);
        ghost.hide();
        player.pos.set(0.55, F4Y + 1.62, 1.05);
        player.yaw = 0.56; player.pitch = -0.10;
        state.flashlightOn = false;
        floorBadge.textContent = loc("FLOOR 4", "TẦNG 4");
        setObjective("Đi dọc hành lang tới Phòng 404", "Walk down the 4th-floor corridor to Room 404");
      } else if (shotName === "stairwell_f3") {
        setF4Power(true, false);
        ghost.hide();
        player.pos.set(-2.15, -0.35 + 1.62, 2.0);
        player.yaw = Math.PI - 0.14; player.pitch = -0.24;
        floorBadge.textContent = loc("STAIRWELL", "CẦU THANG");
        setObjective("Xuống cầu thang Tầng 3 đóng cầu dao tổng", "Go down the stairwell to Floor 3 & restore the breaker");
      } else if (shotName === "floor3_breaker") {
        ghost.hide();
        player.pos.set(-1.15, F3Y + 1.62, -0.2);
        player.yaw = -1.18; player.pitch = -0.04;
        floorBadge.textContent = loc("FLOOR 3", "TẦNG 3");
        setObjective("Lắp cầu chì vào Tủ Điện Tổng Tầng 3", "Install the fuse at Floor 3 Breaker Panel");
      } else if (shotName === "hiding_slats") {
        state.hidingSpot = hideSpotF3;
        state.flashlightOn = false;
        player.pos.copy(hideSpotF3.insidePos);
        player.yaw = hideSpotF3.facingYaw; player.pitch = -0.02;
        hidingBanner.classList.remove("hidden");
        floorBadge.textContent = loc("FLOOR 3", "TẦNG 3");
        ghost.visible = true; ghost.root.visible = true; ghost.state = "patrol";
        ghost.pos.set(0.45, F3Y, -9.4); ghost.yaw = -Math.PI/2 + 0.18;
        ghost.root.position.copy(ghost.pos); ghost.root.rotation.y = ghost.yaw;
        ghost._animateBody(0.016, 1800, "patrol");
      } else if (shotName === "room404_upgraded") {
        ghost.hide();
        door404Open = true; door404Angle = 1.62; door404Pivot.rotation.y = -1.62;
        moonDir.intensity = 0.35; breezeSpot.intensity = 0.0; hemiLight.intensity = 0.06; ambLight.intensity = 0.02;
        scene.fog.color.setHex(0x090708); scene.fog.density = 0.032;
        player.pos.set(-2.55, F4Y + 1.56, -21.0);
        player.yaw = 1.30; player.pitch = -0.09;
        state.flashlightOn = false;
        floorBadge.textContent = loc("FLOOR 4", "TẦNG 4");
        setObjective("Lấy hộp kỷ vật & Chìa cổng sắt trên bàn thờ", "Take Grandmother's keepsake & Gate Key from the altar");
      } else if (shotName === "jumpscare") {
        setF4Power(false, false);
        scene.fog.color.setHex(0x040102);
        scene.fog.density = 0.14;
        flashlight.intensity = 0.0;
        flashBounce.intensity = 0.0;
        hemiLight.intensity = 0.02;
        ambLight.intensity = 0.02;
        moonDir.intensity = 0.02;
        state.dread = 1.0;
        dreadVignette.style.opacity = "1.0";
        player.pos.set(0.0, F4Y + 1.54, -12.0);
        player.yaw = 0.0; player.pitch = 0.08;
        camera.position.copy(player.pos); camera.rotation.set(0.08, 0, 0);
        ghost.triggerJumpscare(camera.position, new THREE.Vector3(0, 0, -1));
        ghost._animateBody(0.016, 1200, "jumpscare");
        vhsGlitch.classList.remove("hidden");
        hud.classList.add("hidden");
        camera.lookAt(ghost.pos.x, ghost.pos.y + 1.60, ghost.pos.z);
        renderer.render(scene, camera);
        return;
      }

      camera.position.copy(player.pos);
      camera.rotation.set(player.pitch, player.yaw, 0);
      const look = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
      flashDirCurrent.copy(look);
      const rVec = new THREE.Vector3(1, 0, 0).applyEuler(camera.rotation);
      flashlight.position.copy(camera.position).addScaledVector(rVec, 0.14).add(new THREE.Vector3(0, -0.14, 0));
      flashTarget.position.copy(flashlight.position).addScaledVector(look, 8.0);
      flashlight.intensity = state.flashlightOn ? 11.5 : 0.0;
      flashBounce.position.copy(flashlight.position);
      flashBounce.intensity = state.flashlightOn ? 0.85 : 0.0;
      flashBeamMesh.visible = state.flashlightOn;
      if (state.flashlightOn) {
        flashBeamMesh.position.copy(flashlight.position);
        flashBeamMesh.lookAt(flashTarget.position);
        flashBeamMat.opacity = 0.11;
        const fwd = new THREE.Vector3(0, 0, -1).applyEuler(camera.rotation);
        const right = new THREE.Vector3(1, 0, 0).applyEuler(camera.rotation);
        const up = new THREE.Vector3(0, 1, 0).applyEuler(camera.rotation);
        const arr = beamDustGeo.attributes.position.array;
        for (let i = 0; i < beamDustCount; i++) {
          const o = beamDustOffsets[i];
          arr[i*3]   = flashlight.position.x + fwd.x * o.dist + right.x * o.ox + up.x * o.oy;
          arr[i*3+1] = flashlight.position.y + fwd.y * o.dist + right.y * o.ox + up.y * o.oy;
          arr[i*3+2] = flashlight.position.z + fwd.z * o.dist + right.z * o.ox + up.z * o.oy;
        }
        beamDustGeo.attributes.position.needsUpdate = true;
      }
      beamDustPoints.visible = state.flashlightOn;
      if (gradePass) {
        gradePass.uniforms.uChroma.value = 0.0;
        gradePass.uniforms.uGrain.value = 0.005;
      }
      if (composer) composer.render();
      else renderer.render(scene, camera);
    }
  };

  requestAnimationFrame(animate);
})(window);
