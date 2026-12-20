// Articulated 3D Horror Apparition ("Bóng Ma") + Active Stalker AI & Jumpscare
(function(global) {
  "use strict";

  function makeCanvasTex(w, h, drawFn, isColor = true) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    drawFn(ctx, w, h);
    const t = new THREE.CanvasTexture(c);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  class GhostEntity {
    constructor(scene, audio) {
      this.scene = scene;
      this.audio = audio;
      this.state = "hidden"; // hidden | peeking | patrol | chase | jumpscare
      this.pos = new THREE.Vector3(0, -3.6, -15);
      this.yaw = 0;
      this.visible = false;
      this.speed = 1.45;
      this.nightmare = false;
      this.stepAccum = 0;
      this.twitchTimer = 0;
      this.twitchAngle = 0;
      this.twitchPitch = 0;
      this.peekRetreatTimer = 0;
      this.peekSeen = false;
      this.alertTimer = 0;
      this.lastSawPlayerHide = false;
      this.jumpscareTimer = 0;

      // Multi-floor connected waypoint graph (Floor 4 y=0, Mid y=-1.8, Floor 3 y=-3.6)
      this.waypoints = [
        { id: 0,  pos: new THREE.Vector3(-0.05,  0.0, -21.8), next: [1] },     // F4 Room 404
        { id: 1,  pos: new THREE.Vector3(-0.05,  0.0, -15.5), next: [0, 2] },  // F4 Room 403
        { id: 2,  pos: new THREE.Vector3( 0.05,  0.0,  -9.5), next: [1, 3] },  // F4 Room 402
        { id: 3,  pos: new THREE.Vector3( 0.05,  0.0,  -3.2), next: [2, 4] },  // F4 Corridor Entrance
        { id: 4,  pos: new THREE.Vector3(-2.10,  0.0,   1.0), next: [3, 5] },  // F4 Stair Top
        { id: 5,  pos: new THREE.Vector3(-2.10, -1.8,   5.4), next: [4, 6] },  // Stair Mid-Landing West
        { id: 6,  pos: new THREE.Vector3(-0.10, -1.8,   5.4), next: [5, 7] },  // Stair Mid-Landing East
        { id: 7,  pos: new THREE.Vector3(-0.10, -3.6,   0.8), next: [6, 8] },  // F3 Stair Foot
        { id: 8,  pos: new THREE.Vector3( 0.05, -3.6,  -3.2), next: [7, 9] },  // F3 Corridor Entrance
        { id: 9,  pos: new THREE.Vector3( 0.05, -3.6,  -9.5), next: [8, 10] }, // F3 Storage Closet
        { id: 10, pos: new THREE.Vector3( 0.05, -3.6, -15.8), next: [9] },     // F3 Far Corridor
      ];
      this.currentWp = 10;
      this.targetWp = 9;
      this.patrolMinWp = 7;
      this.patrolMaxWp = 10;

      this._buildMesh();
    }

    _buildMesh() {
      this.root = new THREE.Group();
      this.root.visible = false;
      this.scene.add(this.root);

      // Harsh low-angle chiaroscuro horror under-light + crimson rim light for jumpscare
      this.jumpLight = new THREE.PointLight(0x9ec0d8, 0, 1.15, 2.2);
      this.scene.add(this.jumpLight);
      this.jumpRimLight = new THREE.PointLight(0xc8120c, 0, 1.35, 2.2);
      this.scene.add(this.jumpRimLight);

      // 1. Gritty mottled corpse-skin texture & bump map (ZERO drawn cartoon lines/dots — 100% real 3D anatomy + vertex AO!)
      const skinNoiseTex = makeCanvasTex(512, 512, (ctx, w, h) => {
        ctx.fillStyle = "#7a756f"; ctx.fillRect(0, 0, w, h);
        // Fine gritty pixel-level corpse mottling (NO big circular spots!)
        const img = ctx.getImageData(0, 0, w, h);
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) {
          const n = (Math.random() - 0.5) * 34;
          d[i]     = Math.max(0, Math.min(255, d[i] + n));
          d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n - 2));
          d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n - 4));
        }
        ctx.putImageData(img, 0, 0);
        // Soft vertical corpse-grime streaks & pallid shadows
        for (let i = 0; i < 140; i++) {
          const x = Math.random() * w, y = Math.random() * h;
          const g = ctx.createLinearGradient(x, y, x, y + 60 + Math.random() * 110);
          g.addColorStop(0, "rgba(18,14,16,0)");
          g.addColorStop(0.5, "rgba(18,14,16," + (0.06 + Math.random() * 0.12) + ")");
          g.addColorStop(1, "rgba(18,14,16,0)");
          ctx.fillStyle = g;
          ctx.fillRect(x, y, 2 + Math.random() * 6, 120);
        }
        // Subtle dark capillary veins
        ctx.strokeStyle = "rgba(24, 15, 18, 0.24)";
        for (let i = 0; i < 55; i++) {
          ctx.lineWidth = 0.6 + Math.random() * 0.9;
          let x = Math.random() * w, y = Math.random() * h;
          ctx.beginPath(); ctx.moveTo(x, y);
          for (let s = 0; s < 5; s++) {
            x += (Math.random() - 0.5) * 26; y += (Math.random() - 0.5) * 26;
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      });

      // Tattered alpha-frayed rotting dark áo dài shroud texture (jagged bottom & tears — zero straight geometric hems!)
      const clothTex = makeCanvasTex(256, 512, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0.0, "#120f12");
        g.addColorStop(0.42, "#1c1114");
        g.addColorStop(0.80, "#0e090b");
        g.addColorStop(1.0, "#060405");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h * 0.84);
        // Ragged jagged tattered hem strips along bottom 16%
        for (let x = 0; x < w; x += 4) {
          const drop = (Math.sin(x * 0.17) * 0.5 + 0.5) * h * 0.15 + Math.random() * h * 0.06;
          ctx.fillRect(x, h * 0.80, 4, drop);
        }
        // Damp vertical folds & dark mildew stains
        for (let x = 0; x < w; x += 5) {
          ctx.fillStyle = x % 10 === 0 ? "rgba(0,0,0,0.42)" : "rgba(55,28,32,0.09)";
          ctx.fillRect(x, 0, 2.5, h);
        }
        for (let i = 0; i < 85; i++) {
          ctx.fillStyle = "rgba(5,3,4," + (0.16 + Math.random() * 0.28) + ")";
          ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h * 0.88, 6 + Math.random() * 22, 0, Math.PI * 2); ctx.fill();
        }
      });

      const matFace = new THREE.MeshStandardMaterial({
        map: skinNoiseTex, bumpMap: skinNoiseTex, bumpScale: 0.006,
        vertexColors: true, roughness: 0.90, metalness: 0.02
      });
      const matSkinDark = new THREE.MeshStandardMaterial({
        map: skinNoiseTex, color: 0x3b3634, roughness: 0.94, metalness: 0.02
      });
      const matClawTip = new THREE.MeshStandardMaterial({
        color: 0x161213, roughness: 0.88, metalness: 0.05
      });
      const matHairWet = new THREE.MeshStandardMaterial({
        color: 0x040406, roughness: 0.80, metalness: 0.04
      });
      const matCloth = new THREE.MeshStandardMaterial({
        map: clothTex, roughness: 0.96, metalness: 0.02, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide
      });
      const matClothSolid = new THREE.MeshStandardMaterial({
        color: 0x110c0f, roughness: 0.97, metalness: 0.02, side: THREE.DoubleSide
      });
      const matEyeWet = new THREE.MeshStandardMaterial({
        color: 0x060709, roughness: 0.05, metalness: 0.15
      });
      const matEyeGlint = new THREE.MeshStandardMaterial({
        color: 0x7c8a92, roughness: 0.12, metalness: 0.1
      });

      // Pelvis & draped lower body
      this.pelvis = new THREE.Group();
      this.pelvis.position.set(0, 1.00, 0);
      this.root.add(this.pelvis);

      const legGeo = new THREE.CylinderGeometry(0.052, 0.032, 0.86, 8);
      const legL = new THREE.Mesh(legGeo, matClothSolid); legL.position.set(-0.082, -0.45, 0); this.pelvis.add(legL);
      const legR = new THREE.Mesh(legGeo, matClothSolid); legR.position.set( 0.082, -0.45, 0); this.pelvis.add(legR);

      // Hunched organic torso
      this.spine = new THREE.Group();
      this.spine.position.set(0, 0.04, 0);
      this.pelvis.add(this.spine);

      // Tapered organic hunched upper body (no rigid cylinder/cone seams!)
      const torsoGeo = new THREE.SphereGeometry(0.165, 16, 14);
      torsoGeo.scale(0.95, 1.85, 0.68);
      const torso = new THREE.Mesh(torsoGeo, matClothSolid);
      torso.position.set(0, 0.30, 0);
      this.spine.add(torso);

      // Ragged draped tattered cloth strips hanging organically over shoulders & chest
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const sg = new THREE.PlaneGeometry(0.20, 0.56);
        sg.translate(0, -0.28, 0);
        const strip = new THREE.Mesh(sg, matCloth);
        strip.position.set(Math.sin(a) * 0.135, 0.54, Math.cos(a) * 0.095);
        strip.rotation.y = a;
        strip.rotation.x = 0.08;
        this.spine.add(strip);
      }

      // Gaunt forward-craned neck
      this.neck = new THREE.Group();
      this.neck.position.set(0, 0.56, 0.04);
      this.spine.add(this.neck);

      const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.13, 10), matSkinDark);
      neckMesh.position.set(0, 0.045, 0);
      this.neck.add(neckMesh);

      // =========================================================================
      //  2. SCULPTED 3D ANATOMICAL GAUNT HORROR SKULL (Vertex-Deformed + Vertex AO!)
      // =========================================================================
      this.head = new THREE.Group();
      this.head.position.set(0, 0.155, 0.025);
      this.neck.add(this.head);

      const headGeo = new THREE.SphereGeometry(0.135, 36, 36);
      const pos = headGeo.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      const gauss = (dx, dy, sx, sy) => Math.exp(-(dx * dx) / (2 * sx * sx) - (dy * dy) / (2 * sy * sy));

      for (let i = 0; i < pos.count; i++) {
        let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);

        // Base gaunt human skull proportions (front = +Z)
        x *= 0.77;
        y *= 1.24;
        z *= 0.93;

        // Taper lower jaw into an emaciated, elongated skeletal chin
        if (y < -0.01) {
          const t = Math.min(1, (-y - 0.01) / 0.16);
          x *= (1.0 - t * 0.44);
          y -= t * 0.028;
          if (z > 0) z *= (1.0 - t * 0.12);
        }

        // Base ashen corpse skin vertex color (subtle top-down darkening)
        let cr = 0.64, cg = 0.62, cb = 0.59;

        if (z > 0.015) {
          // Protruding bony brow ridge (casts deep black shadows over sockets!)
          const brow = gauss(x, y - 0.056, 0.056, 0.015);
          z += brow * 0.019;

          // Deeply recessed 3D concave eye sockets (LARGE, pitch-black skeletal hollows!)
          const eyeL = gauss(x + 0.035, y - 0.022, 0.024, 0.020);
          const eyeR = gauss(x - 0.035, y - 0.022, 0.024, 0.020);
          const eye = Math.min(1, eyeL + eyeR);
          z -= eye * 0.056;
          cr *= (1 - Math.min(0.995, eye * 1.18)); cg *= (1 - Math.min(0.995, eye * 1.18)); cb *= (1 - Math.min(0.995, eye * 1.17));

          // Dark bruised under-eye tear-trough hollows
          const underEye = Math.min(1, gauss(x + 0.036, y - 0.002, 0.022, 0.015) + gauss(x - 0.036, y - 0.002, 0.022, 0.015));
          cr *= (1 - underEye * 0.42); cg *= (1 - underEye * 0.44); cb *= (1 - underEye * 0.42);

          // Protruding gaunt cheekbones
          const cheekBone = Math.min(1, gauss(x + 0.058, y + 0.006, 0.022, 0.018) + gauss(x - 0.058, y + 0.006, 0.022, 0.018));
          z += cheekBone * 0.014;
          x += Math.sign(x) * cheekBone * 0.009;

          // Emaciated sunken hollow cheeks underneath cheekbones
          const hollow = Math.min(1, gauss(x + 0.044, y + 0.052, 0.020, 0.028) + gauss(x - 0.044, y + 0.052, 0.020, 0.028));
          z -= hollow * 0.022;
          x -= Math.sign(x) * hollow * 0.010;
          cr *= (1 - hollow * 0.48); cg *= (1 - hollow * 0.50); cb *= (1 - hollow * 0.48);

          // Sculpted 3D bony nasal bridge & gaunt nose tip (NO drawn line!)
          const noseBridge = gauss(x, y - 0.006, 0.010, 0.026);
          const noseTip    = gauss(x, y + 0.018, 0.013, 0.012);
          z += noseBridge * 0.016 + noseTip * 0.014;
          // Dark recessed nostrils underneath nose tip
          const nostrils = Math.min(1, gauss(x + 0.008, y + 0.028, 0.006, 0.005) + gauss(x - 0.008, y + 0.028, 0.006, 0.005));
          z -= nostrils * 0.012;
          cr *= (1 - nostrils * 0.85); cg *= (1 - nostrils * 0.85); cb *= (1 - nostrils * 0.85);

          // WIDE, DEEP 3D gaping screaming Ju-On / Grudge mouth void (pushed deeply INWARD into pitch black!)
          const mouthPit = gauss(x, y + 0.076, 0.030, 0.044);
          z -= mouthPit * 0.072;
          cr *= (1 - Math.min(0.998, mouthPit * 1.35)); cg *= (1 - Math.min(0.998, mouthPit * 1.36)); cb *= (1 - Math.min(0.998, mouthPit * 1.36));

          // Taut, gaunt skeletal lip rim around the open mouth
          const lipRim = gauss(x, y + 0.046, 0.026, 0.008) + gauss(x, y + 0.104, 0.024, 0.009);
          z += Math.min(1, lipRim) * 0.008;
        } else {
          // Back of skull stays pitch dark under hair
          cr = 0.08; cg = 0.07; cb = 0.08;
        }

        // Darken hairline & temples smoothly into black hair
        if (y > 0.072) {
          const ht = Math.min(1, (y - 0.072) / 0.045);
          cr *= (1 - ht * 0.88); cg *= (1 - ht * 0.88); cb *= (1 - ht * 0.86);
        }

        pos.setXYZ(i, x, y, z);
        colors[i * 3] = cr; colors[i * 3 + 1] = cg; colors[i * 3 + 2] = cb;
      }
      headGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      headGeo.computeVertexNormals();
      const headMesh = new THREE.Mesh(headGeo, matFace);
      this.head.add(headMesh);

      // Deeply sunken pitch-black wet eyeballs (pure specular catchlight only — ZERO white dots!) + black inner screaming throat void
      for (const sx of [-0.035, 0.035]) {
        const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 10), matEyeWet);
        eyeball.position.set(sx, 0.022, 0.070);
        this.head.add(eyeball);
      }
      const mouthVoid = new THREE.Mesh(
        new THREE.SphereGeometry(0.034, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0x020001 })
      );
      mouthVoid.scale.set(0.86, 1.32, 0.65);
      mouthVoid.position.set(0, -0.076, 0.058);
      this.head.add(mouthVoid);

      // =========================================================================
      //  3. ORGANIC CASCADING SADAKO / JU-ON HAIR CURTAIN (44 Curved 3D Tubes!)
      // =========================================================================
      // Dense matte-black crown cap hugging the upper-back skull (ZERO overlap with front face!)
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), matHairWet);
      crown.scale.set(0.88, 1.18, 0.96);
      crown.position.set(0, 0.032, -0.015);
      crown.rotation.x = -0.35;
      this.head.add(crown);

      this.hairStrands = [];
      const addHairLock = (pts, radius) => {
        const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, radius * 0.72, 5, false), matHairWet);
        this.head.add(tube);
        this.hairStrands.push({ mesh: tube, baseRx: 0, phase: Math.random() * 6.28 });
      };

      // 32 thick cascading back & side hair locks wrapping naturally down over shoulders & chest
      for (let i = 0; i < 32; i++) {
        const ang = (i / 32) * Math.PI * 2;
        if (Math.cos(ang) > 0.62) continue; // Keep central face open for partial draping locks below
        const sx = Math.sin(ang), cz = Math.cos(ang);
        const len = 0.44 + (i % 5) * 0.065;
        const rad = 0.0085 + (i % 3) * 0.003;
        const sway = (Math.sin(i * 2.3) * 0.024);
        addHairLock([
          [sx * 0.03, 0.165, cz * 0.03 - 0.01],
          [sx * 0.105, 0.105, cz * 0.108 - 0.01],
          [sx * 0.118 + sway * 0.4, -0.04, cz * 0.112 + (cz > 0 ? 0.01 : 0)],
          [sx * 0.132 + sway, -len * 0.58, cz * 0.095 + 0.02],
          [sx * 0.145 - sway * 0.6, -len, cz * 0.075 + 0.03],
        ], rad);
      }

      // 14 tangled wet front locks draping over forehead, temples & partially veiling her left eye (classic Sadako!)
      const frontConfigs = [
        // Left-side heavy curtain partially crossing left eye & cheek
        [-0.088, 0.112, 0.072, -0.092, -0.46, 0.095, 0.0095],
        [-0.072, 0.118, 0.086, -0.068, -0.40, 0.108, 0.0085],
        [-0.056, 0.124, 0.096, -0.048, -0.34, 0.112, 0.0072],
        [-0.040, 0.128, 0.102, -0.034, -0.24, 0.115, 0.0055],
        [-0.024, 0.130, 0.106, -0.032, -0.11, 0.116, 0.0045],
        // Wispy matted forehead strands hanging down toward brow
        [-0.008, 0.132, 0.108, -0.012,  0.035, 0.118, 0.0038],
        [ 0.012, 0.131, 0.107,  0.018,  0.040, 0.117, 0.0040],
        [ 0.030, 0.128, 0.103,  0.042,  0.010, 0.114, 0.0048],
        // Right-side draped curtain framing cheekbone & jaw (leaving haunting glimpse of right eye + screaming jaw!)
        [ 0.052, 0.124, 0.096,  0.064, -0.32, 0.110, 0.0075],
        [ 0.068, 0.118, 0.086,  0.078, -0.42, 0.104, 0.0088],
        [ 0.084, 0.110, 0.072,  0.094, -0.48, 0.092, 0.0098],
        [ 0.096, 0.098, 0.052,  0.112, -0.52, 0.076, 0.0100],
      ];
      frontConfigs.forEach(([x0, y0, z0, x1, y1, z1, rad], idx) => {
        const xm = (x0 + x1) * 0.5 + Math.sin(idx * 1.9) * 0.009;
        const ym = (y0 + y1) * 0.5;
        const zm = Math.max(z0, z1) + 0.010;
        addHairLock([
          [x0 * 0.45, 0.165, z0 * 0.35],
          [x0, y0, z0],
          [xm, ym, zm],
          [x1, y1, z1],
        ], rad);
      });

      // =========================================================================
      //  4. FLOWING TATTERED SLEEVES & CURVED 2-SEGMENT DARK CLAW HANDS
      // =========================================================================
      const buildArm = (side) => {
        const sh = new THREE.Group();
        sh.position.set(side * 0.165, 0.47, 0.01);

        // Tapered tattered upper sleeve
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.36, 8), matClothSolid);
        upper.position.y = -0.18;
        sh.add(upper);

        const elbow = new THREE.Group();
        elbow.position.set(0, -0.35, 0);
        sh.add(elbow);

        // Flowing tapered forearm sleeve down to wrist + ragged hanging cuff cloth
        const foreSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.32, 8), matClothSolid);
        foreSleeve.position.y = -0.15;
        elbow.add(foreSleeve);
        const cuffDrape = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.16), matCloth);
        cuffDrape.position.set(0, -0.29, -0.02);
        elbow.add(cuffDrape);

        // Dark, grimy gaunt wrist & narrow bony palm
        const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.014, 0.055, 7), matSkinDark);
        wrist.position.y = -0.325;
        elbow.add(wrist);

        const palm = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.058, 0.014), matSkinDark);
        palm.position.set(0, -0.368, 0.006);
        elbow.add(palm);

        // 5 organically splayed, curved 2-segment hooked skeletal claw fingers (ZERO straight gray forks!)
        const fingerSpecs = [
          { x: -0.017, len1: 0.040, len2: 0.034, splayZ: -0.22, curl1: 0.38, curl2: 0.62 }, // pinky
          { x: -0.008, len1: 0.048, len2: 0.040, splayZ: -0.09, curl1: 0.34, curl2: 0.58 }, // ring
          { x:  0.000, len1: 0.052, len2: 0.044, splayZ:  0.00, curl1: 0.32, curl2: 0.55 }, // middle
          { x:  0.009, len1: 0.047, len2: 0.038, splayZ:  0.10, curl1: 0.36, curl2: 0.60 }, // index
          { x:  0.020, len1: 0.034, len2: 0.028, splayZ:  0.48, curl1: 0.45, curl2: 0.55, yOff: 0.022 }, // thumb
        ];
        fingerSpecs.forEach((fs) => {
          const base = new THREE.Group();
          base.position.set(fs.x * side, -0.395 + (fs.yOff || 0), 0.008);
          base.rotation.z = fs.splayZ * side;
          base.rotation.x = fs.curl1;

          const ph1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0030, fs.len1, 5), matSkinDark);
          ph1.position.y = -fs.len1 / 2;
          base.add(ph1);

          const joint = new THREE.Group();
          joint.position.y = -fs.len1;
          joint.rotation.x = fs.curl2;
          const ph2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0030, 0.0012, fs.len2, 5), matClawTip);
          ph2.position.y = -fs.len2 / 2;
          joint.add(ph2);
          base.add(joint);

          elbow.add(base);
        });

        return { sh, elbow };
      };
      this.armL = buildArm(-1); this.spine.add(this.armL.sh);
      this.armR = buildArm( 1); this.spine.add(this.armR.sh);

      // Layered ragged-hem tattered trailing áo dài skirt panels
      this.skirtPanels = [];
      const panelAngles = [0, Math.PI, Math.PI * 0.34, -Math.PI * 0.34, Math.PI * 0.70, -Math.PI * 0.70];
      panelAngles.forEach((a, idx) => {
        const pw = idx < 2 ? 0.34 : 0.25;
        const ph = idx < 2 ? 1.06 : 0.96;
        const pg = new THREE.PlaneGeometry(pw, ph);
        pg.translate(0, -ph / 2, 0);
        const pm = new THREE.Mesh(pg, matCloth);
        pm.position.set(Math.sin(a) * 0.125, 0.06, Math.cos(a) * 0.115);
        pm.rotation.y = a;
        this.pelvis.add(pm);
        this.skirtPanels.push({ mesh: pm, baseRx: 0.05, phase: idx * 1.1 });
      });
    }

    setPeek(pos, yaw) {
      this.state = "peeking";
      this.pos.copy(pos);
      this.yaw = yaw;
      this.visible = true;
      this.root.visible = true;
      this.peekSeen = false;
      this.peekRetreatTimer = 0;
      this.root.position.copy(this.pos);
      this.root.rotation.y = this.yaw;
    }

    startPatrol(startWp, minWp, maxWp, speed = 1.48) {
      this.state = "patrol";
      this.currentWp = startWp;
      this.patrolMinWp = minWp;
      this.patrolMaxWp = maxWp;
      this.speed = speed;
      this.pos.copy(this.waypoints[startWp].pos);
      this.targetWp = this._pickNextWp(startWp);
      this.visible = true;
      this.root.visible = true;
      this.alertTimer = 0;
    }

    setDifficulty(mode) {
      this.nightmare = (mode === "nightmare");
    }

    hide() {
      this.state = "hidden";
      this.visible = false;
      this.root.visible = false;
      this.jumpLight.intensity = 0;
      this.jumpRimLight.intensity = 0;
      this.audio.setGhostProximity(0);
    }

    _pickNextWp(fromId, biasPos = null) {
      const candidates = this.waypoints[fromId].next.filter(id => id >= this.patrolMinWp && id <= this.patrolMaxWp);
      if (!candidates.length) return fromId;
      if (biasPos) {
        let best = candidates[0], bestD = Infinity;
        for (const id of candidates) {
          const d = this.waypoints[id].pos.distanceTo(biasPos);
          if (d < bestD) { bestD = d; best = id; }
        }
        return best;
      }
      return candidates[Math.floor(Math.random() * candidates.length)];
    }

    _animateBody(dt, now, mode) {
      // Jerky P.T. / Ju-On neck twitch & head snap
      this.twitchTimer -= dt;
      if (this.twitchTimer <= 0) {
        const intense = (mode === "chase" || mode === "jumpscare");
        this.twitchTimer = intense ? (0.06 + Math.random()*0.14) : (0.55 + Math.random()*1.8);
        this.twitchAngle = (Math.random() - 0.5) * (intense ? 0.75 : 0.48);
        this.twitchPitch = (Math.random() - 0.5) * (intense ? 0.32 : 0.16);
      }
      this.neck.rotation.z += (this.twitchAngle - this.neck.rotation.z) * Math.min(1, dt * 24);
      this.neck.rotation.x += (this.twitchPitch - this.neck.rotation.x) * Math.min(1, dt * 24);

      if (mode === "peeking") {
        this.spine.rotation.z = 0.36; // Leaning eerily out around doorframe!
        this.spine.rotation.x = 0.16;
        this.neck.rotation.z = 0.32;
        this.armL.sh.rotation.set(-0.25, 0, 0.15);
        this.armR.sh.rotation.set(-0.45, 0, -0.18);
        this.armL.elbow.rotation.x = -0.3;
        this.armR.elbow.rotation.x = -0.6;
        this.pelvis.position.y = 0.95 + Math.sin(now * 0.003) * 0.015;
      } else if (mode === "jumpscare") {
        this.spine.rotation.z = -0.12 + Math.sin(now * 0.055) * 0.08;
        this.spine.rotation.x = 0.22;
        this.neck.rotation.z = 0.28 + Math.sin(now * 0.07) * 0.08;
        this.neck.rotation.x = -0.14; // Tilted slightly downward looking UP through hair!
        // Curved bony claw hands reaching up from lower-left & lower-right screen corners
        this.armL.sh.rotation.set(-1.62 + Math.sin(now*0.04)*0.12, 0.15, -0.22);
        this.armR.sh.rotation.set(-1.62 - Math.sin(now*0.04)*0.12, -0.15, 0.22);
        this.armL.elbow.rotation.x = -0.58;
        this.armR.elbow.rotation.x = -0.58;
        this.pelvis.position.y = 0.98;
      } else {
        const isChase = (mode === "chase");
        const stride = now * (isChase ? 0.011 : 0.0055);
        this.spine.rotation.z = Math.sin(stride) * (isChase ? 0.11 : 0.055);
        this.spine.rotation.x = isChase ? 0.28 : 0.16;
        this.pelvis.position.y = 0.95 + Math.abs(Math.sin(stride)) * (isChase ? 0.055 : 0.025);

        if (isChase) {
          this.armL.sh.rotation.set(-1.25 + Math.sin(stride)*0.25, 0.1, -0.1);
          this.armR.sh.rotation.set(-1.25 - Math.sin(stride)*0.25, -0.1, 0.1);
          this.armL.elbow.rotation.x = -0.35;
          this.armR.elbow.rotation.x = -0.35;
        } else {
          // Unnaturally low hanging limp arms swaying slowly
          this.armL.sh.rotation.set(-0.18 + Math.sin(stride)*0.16, 0, 0.06);
          this.armR.sh.rotation.set(-0.18 - Math.sin(stride)*0.16, 0, -0.06);
          this.armL.elbow.rotation.x = -0.22;
          this.armR.elbow.rotation.x = -0.22;
        }
      }

      // Sway tattered cloth panels & hair strands
      this.skirtPanels.forEach((p, idx) => {
        p.mesh.rotation.x = (idx === 0 ? -0.06 : 0.06) + Math.sin(now * 0.004 + idx * 1.5) * 0.06;
      });
      this.hairStrands.forEach((h) => {
        h.mesh.rotation.x = h.baseRx + Math.sin(now * 0.005 + h.phase) * 0.05;
      });
    }

    update(dt, now, playerInfo, onCatch) {
      if (this.state === "hidden" || !this.visible) return;

      const { pos: pPos, lookDir, flashlightOn, sprinting, hiding, hidingEnteredSeen } = playerInfo;
      const dist = this.pos.distanceTo(pPos);
      const sameFloor = Math.abs(this.pos.y - (pPos.y - 1.62)) < 1.35;

      // Proximity raspy ghost breath audio
      const prox = Math.max(0, 1.0 - dist / 14.0);
      this.audio.setGhostProximity(prox * (this.state === "chase" ? 0.24 : 0.15));

      if (this.state === "peeking") {
        this._animateBody(dt, now, "peeking");
        // Check if player aims flashlight at peeking ghost
        const toGhost = this.pos.clone().add(new THREE.Vector3(0, 1.5, 0)).sub(pPos).normalize();
        if (!this.peekSeen && dist < 11.5 && lookDir.dot(toGhost) > 0.86 && flashlightOn) {
          this.peekSeen = true;
          this.peekRetreatTimer = 0.55;
          this.audio.playPeekGasp();
          this.audio.playDoorCreak();
        }
        if (this.peekSeen) {
          this.peekRetreatTimer -= dt;
          this.pos.x -= dt * 1.45; // Snap back into Room 402 darkness!
          this.root.position.copy(this.pos);
          if (this.peekRetreatTimer <= 0) this.hide();
        }
        return;
      }

      if (this.state === "jumpscare") {
        this.jumpscareTimer -= dt;
        this._animateBody(dt, now, "jumpscare");
        // Harsh low-angle horror chiaroscuro strobe (cold sickly blue-white under-light + deep crimson rim!)
        const strobe = (Math.floor(now / 60) % 2 === 0);
        this.jumpLight.color.setHex(strobe ? 0x9ec4de : 0xd82218);
        this.jumpLight.intensity = strobe ? 3.8 : 2.6;
        this.jumpRimLight.intensity = strobe ? 3.2 : 4.6;
        return;
      }

      // Detection logic (Patrol <-> Chase)
      const playerExposed = !hiding || hidingEnteredSeen;
      const toPlayer = pPos.clone().sub(this.pos);
      const horizDist = Math.hypot(toPlayer.x, toPlayer.z);
      const nm = !!this.nightmare;
      const hearsSprint = sprinting && dist < (nm ? 12.5 : 9.5) && sameFloor;
      const seesLight = flashlightOn && dist < (nm ? 15.5 : 12.5) && sameFloor && Math.abs(toPlayer.x) < 2.4;
      const seesClose = dist < (nm ? 7.6 : 6.2) && sameFloor && Math.abs(toPlayer.x) < 2.2;

      if (playerExposed && (hearsSprint || seesLight || seesClose)) {
        if (this.state !== "chase") {
          this.state = "chase";
          this.audio.playStinger(false);
        }
        this.alertTimer = nm ? 10.5 : 7.5;
      } else if (this.state === "chase") {
        this.alertTimer -= dt;
        if (this.alertTimer <= 0 || !playerExposed) {
          this.state = "patrol";
          let bestWp = this.patrolMinWp, bestD = Infinity;
          for (let i = this.patrolMinWp; i <= this.patrolMaxWp; i++) {
            const d = this.waypoints[i].pos.distanceTo(this.pos);
            if (d < bestD) { bestD = d; bestWp = i; }
          }
          this.currentWp = bestWp;
          this.targetWp = this._pickNextWp(bestWp);
        }
      }

      // Catch check!
      if (playerExposed && sameFloor && horizDist < 1.25 && Math.abs(toPlayer.x) < 1.45) {
        if (onCatch) onCatch();
        return;
      }

      // Movement along waypoints (or direct corridor pursuit in Chase)
      const patrolSpd = this.speed * (nm ? 1.32 : 1.0);
      const moveSpeed = (this.state === "chase") ? Math.max(patrolSpd * (nm ? 1.62 : 1.48), nm ? 3.05 : 2.35) : patrolSpd;
      let goal;
      if (this.state === "chase" && sameFloor && Math.abs(pPos.x - this.pos.x) < 2.3 && pPos.z < 1.2) {
        goal = new THREE.Vector3(pPos.x, this.pos.y, pPos.z);
      } else {
        goal = this.waypoints[this.targetWp].pos;
        if (this.pos.distanceTo(goal) < 0.35) {
          this.currentWp = this.targetWp;
          this.targetWp = this._pickNextWp(this.currentWp, this.state === "chase" ? pPos : null);
          goal = this.waypoints[this.targetWp].pos;
        }
      }

      const dir = goal.clone().sub(this.pos);
      const d = dir.length();
      if (d > 0.01) {
        dir.divideScalar(d);
        this.pos.addScaledVector(dir, Math.min(d, moveSpeed * dt));
        const targetYaw = Math.atan2(dir.x, dir.z);
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 8);
      }

      this.root.position.copy(this.pos);
      this.root.rotation.y = this.yaw;
      this._animateBody(dt, now, this.state);

      // Heavy concrete ghost footsteps
      this.stepAccum += dt * (this.state === "chase" ? 2.4 : 1.25);
      if (this.stepAccum >= 1.0) {
        this.stepAccum = 0;
        this.audio.playGhostStep(dist);
      }
    }

    triggerJumpscare(camPos, camForward) {
      this.state = "jumpscare";
      this.visible = true;
      this.root.visible = true;
      this.jumpscareTimer = 1.45;
      const fwd = camForward.clone().normalize();
      const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
      this.pos.copy(camPos).addScaledVector(fwd, 0.72);
      this.pos.y = camPos.y - 1.62;
      this.yaw = Math.atan2(-fwd.x, -fwd.z);
      this.root.position.copy(this.pos);
      this.root.rotation.y = this.yaw;
      // Harsh low-angle under-lighting illuminating ONLY her sculpted skull & claws out of pitch black
      this.jumpLight.position.copy(camPos).addScaledVector(fwd, 0.50).addScaledVector(right, -0.16).add(new THREE.Vector3(0, -0.28, 0));
      this.jumpLight.color.setHex(0x8eb4cc);
      this.jumpLight.intensity = 2.3;
      this.jumpRimLight.position.copy(camPos).addScaledVector(fwd, 0.82).addScaledVector(right, 0.24).add(new THREE.Vector3(0, 0.18, 0));
      this.jumpRimLight.color.setHex(0xb80e0a);
      this.jumpRimLight.intensity = 2.6;
      this.audio.playJumpscare();
    }
  }

  global.GhostEntity = GhostEntity;
})(window);
