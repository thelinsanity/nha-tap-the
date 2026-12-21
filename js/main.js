// Block B: The Old Apartment (Nhà Tập Thể) — ArtStation Cycles-Baked GI & Three.js 0.170 ESM Bootstrap
import * as THREE from "three";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { SSAOPass } from "three/addons/postprocessing/SSAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

window.THREE = THREE;
window.__THREE_ADDONS = {
  RGBELoader, GLTFLoader, EffectComposer, RenderPass,
  SSAOPass, UnrealBloomPass, ShaderPass, OutputPass
};

const loaderBar = document.getElementById("aaa-loader-fill");
const loaderText = document.getElementById("aaa-loader-status");
const loaderOverlay = document.getElementById("aaa-loader");

const PBR_IDS = [
  "yellow_plaster",
  "damaged_plaster",
  "dirty_concrete",
  "terracotta_floor_tiles",
  "wood_peeling_paint_weathered",
  "rust_coarse_01",
  "rosewood_veneer1",
  "gach_bong_floor",
  "hanoi_ochre_weathered",
  "colonial_green_wood",
  "cement_tile_landing",
];

const ART_IDS = [
  "hanoi_1994_night_panorama",
  "phuc_duc_plaque",
  "ancestor_portrait",
  "hanoi_1994_calendar",
  "tang4_plate",
  "chalkboard_notice",
  "hanoi_1994_afternoon_panorama",
];

const LIGHTMAP_IDS = [
  "lm_f4_landing",
  "lm_f4_corridor",
  "lm_stairwell",
  "lm_room404",
];

const GLB_IDS = [
  "potted_plant_01",
  "wooden_bucket_01",
  "mounted_fluorescent_lights",
  "chinese_console_table",
  "chinese_stool",
  "brass_candleholders",
  "antique_ceramic_vase_01",
  "standing_picture_frame_01",
  "carved_wooden_plate",
  "food_apple_01",
  "brass_diya_lantern",
  "f4_shell_baked",
  "breeze_block_wall",
  "accordion_gate",
  "green_shutter_door",
  "bamboo_blind",
  "red_plastic_basin",
  "shoe_rack",
  "electric_meter_box",
  "bicycle_wheel",
  "stair_handrail",
  "stair_handrail_up",
  "leaning_shutter_plank",
  "tropical_palm_pot",
  "ceramic_vase_jug",
];

const stats = {
  hdriLoaded: false,
  pbrLoaded: 0,
  artLoaded: 0,
  lightmapsLoaded: 0,
  glbLoaded: 0,
  failed: [],
  totalTasks: 1 + PBR_IDS.length * 4 + ART_IDS.length + LIGHTMAP_IDS.length + GLB_IDS.length,
  doneTasks: 0,
};

function tickProgress(label) {
  stats.doneTasks++;
  const pct = Math.min(100, Math.round((stats.doneTasks / stats.totalTasks) * 100));
  if (loaderBar) loaderBar.style.width = pct + "%";
  if (loaderText && label) loaderText.textContent = label + " (" + pct + "%)";
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error("Failed to load script: " + src));
    document.body.appendChild(s);
  });
}

async function boot() {
  const texLoader = new THREE.TextureLoader();
  const rgbeLoader = new RGBELoader();
  const gltfLoader = new GLTFLoader();

  const loadTex = (url, isColor, opts = {}) => new Promise((resolve) => {
    texLoader.load(
      url,
      (tex) => {
        tex.wrapS = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        tex.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
        if (opts.flipY === false) tex.flipY = false;
        tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        tex.needsUpdate = true;
        tickProgress();
        resolve(tex);
      },
      undefined,
      (err) => {
        console.error("Texture load failed:", url, err);
        stats.failed.push(url);
        tickProgress();
        resolve(null);
      }
    );
  });

  // 1. HDRI
  const hdriPromise = new Promise((resolve) => {
    rgbeLoader.load(
      "./assets/hdri/creepy_bathroom_1k.hdr",
      (tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        stats.hdriLoaded = true;
        tickProgress("Loaded HDRI environment");
        resolve(tex);
      },
      undefined,
      (err) => {
        console.error("HDRI load failed:", err);
        stats.failed.push("creepy_bathroom_1k.hdr");
        tickProgress();
        resolve(null);
      }
    );
  });

  // 2. PBR Texture Sets
  const pbrSets = {};
  const pbrPromises = PBR_IDS.map(async (id) => {
    const base = "./assets/textures/" + id + "/";
    const [diff, nor, rough, ao] = await Promise.all([
      loadTex(base + "diff.webp", true),
      loadTex(base + "nor.webp", false),
      loadTex(base + "rough.webp", false),
      loadTex(base + "ao.webp", false),
    ]);
    pbrSets[id] = { diff, nor, rough, ao };
    if (diff) stats.pbrLoaded++;
  });

  // 3. Painted 1994 Hanoi Artworks & Signage
  const artTex = {};
  const artPromises = ART_IDS.map(async (id) => {
    const t = await loadTex("./assets/art/" + id + ".webp", true, { clamp: true });
    if (t) {
      artTex[id] = t;
      stats.artLoaded++;
    }
  });

  // 4. Blender Cycles Baked GI Lightmaps (glTF UV1 uses flipY = false!)
  const lightmaps = {};
  const lmPromises = LIGHTMAP_IDS.map(async (id) => {
    const t = await loadTex("./assets/lightmaps/" + id + ".webp", true, { clamp: true, flipY: false });
    if (t) {
      t.channel = 1;
      lightmaps[id] = t;
      stats.lightmapsLoaded++;
    }
  });

  // 5. GLB Models (Poly Haven CC0 + Custom Blender Nhà Tập Thể Architectural & Prop GLBs)
  const glbs = {};
  const glbPromises = GLB_IDS.map((id) => new Promise((resolve) => {
    gltfLoader.load(
      "./assets/models/" + id + ".glb",
      (gltf) => {
        glbs[id] = gltf.scene;
        stats.glbLoaded++;
        tickProgress("Loaded 3D architecture & props");
        resolve();
      },
      undefined,
      (err) => {
        console.error("GLB load failed:", id, err);
        stats.failed.push(id + ".glb");
        tickProgress();
        resolve();
      }
    );
  }));

  const [hdriTex] = await Promise.all([
    hdriPromise,
    Promise.all(pbrPromises),
    Promise.all(artPromises),
    Promise.all(lmPromises),
    Promise.all(glbPromises),
  ]);

  // Grounded, bounding-box-normalized GLB spawner (bottom sits at exact y = 0 in local space!)
  function spawnGLB(id, opts = {}) {
    const src = glbs[id];
    if (!src) {
      console.warn("Missing GLB:", id);
      return { group: new THREE.Group(), size: new THREE.Vector3(0.2, 0.2, 0.2) };
    }
    let target = src;
    if (opts.nodeName) {
      const found = src.getObjectByName(opts.nodeName);
      if (found) target = found;
    }
    const clone = target.clone(true);
    clone.position.set(0, 0, 0);
    const box0 = new THREE.Box3().setFromObject(clone);
    const size0 = new THREE.Vector3();
    box0.getSize(size0);

    let scale = 1.0;
    if (opts.height && size0.y > 0.0001) {
      scale = opts.height / size0.y;
    } else if (opts.width && size0.x > 0.0001) {
      scale = opts.width / size0.x;
    } else if (opts.depth && size0.z > 0.0001) {
      scale = opts.depth / size0.z;
    } else if (opts.scale) {
      scale = opts.scale;
    }
    clone.scale.multiplyScalar(scale);

    if (opts.scaleX) clone.scale.x *= opts.scaleX;
    if (opts.scaleY) clone.scale.y *= opts.scaleY;
    if (opts.scaleZ) clone.scale.z *= opts.scaleZ;

    clone.updateMatrixWorld(true);
    const box1 = new THREE.Box3().setFromObject(clone);
    const center1 = new THREE.Vector3();
    const size1 = new THREE.Vector3();
    box1.getCenter(center1);
    box1.getSize(size1);

    clone.position.x -= center1.x;
    clone.position.z -= center1.z;
    clone.position.y -= box1.min.y;

    const cast = opts.castShadow !== false;
    const recv = opts.receiveShadow !== false;
    const envInt = opts.envMapIntensity !== undefined ? opts.envMapIntensity : 0.72;

    clone.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = cast;
        child.receiveShadow = recv;
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            if (m.envMapIntensity !== undefined) m.envMapIntensity = envInt;
            if (opts.emissiveHex && m.emissive) {
              m.emissive.setHex(opts.emissiveHex);
              m.emissiveIntensity = opts.emissiveIntensity || 0.5;
            }
            if (opts.tintHex && m.color) {
              m.color.multiply(new THREE.Color(opts.tintHex));
            }
            if (opts.roughnessMult && m.roughness !== undefined) {
              m.roughness = Math.min(1, Math.max(0.05, m.roughness * opts.roughnessMult));
            }
          });
        }
      }
    });

    const wrapper = new THREE.Group();
    wrapper.add(clone);
    wrapper.position.set(opts.x || 0, opts.y || 0, opts.z || 0);
    if (opts.rx) wrapper.rotation.x = opts.rx;
    if (opts.ry) wrapper.rotation.y = opts.ry;
    if (opts.rz) wrapper.rotation.z = opts.rz;
    if (opts.parent) opts.parent.add(wrapper);

    return { group: wrapper, size: size1 };
  }

  window.__AAA_ASSETS = {
    hdriTex,
    pbrSets,
    artTex,
    lightmaps,
    glbs,
    stats,
    spawnGLB,
  };

  if (loaderText) loaderText.textContent = "Entering Block B…";

  await loadScript("./js/ghost.js");
  await loadScript("./js/game.js");

  window.__AAA_READY = true;
  if (loaderOverlay) {
    loaderOverlay.classList.add("fade-out");
    setTimeout(() => { loaderOverlay.style.display = "none"; }, 380);
  }
}

boot().catch((err) => {
  console.error("AAA Boot Error:", err);
  if (loaderText) loaderText.textContent = "Failed to initialize 3D engine: " + err.message;
});
