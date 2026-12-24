// PROTOTYPE - NOT FOR PRODUCTION
// Question: 从一只箕畚挖到请来神话帮手，看着山一点点矮下去，这种由小到大的荒诞感能不能撑满一局？
// Date: 2026-12-21
// art.js: paper, landscape washes and instanced Blender meshes with reverse ink shells.
'use strict';

const PAL = {
  paper: 0xefe7d6, paper2: 0xe2d5bd, ink: 0x1b1a18, ink2: 0x34312d, ink3: 0x56524b, ink4: 0x847e75,
  ink5: 0xb2aa9b, ochre: 0x9a5b34, ochre2: 0xbf8a5b, soil: 0x7a4c2c, soilDry: 0xa87650, stone: 0x8c8b86,
  qing: 0x5b7c8c, qing2: 0x7f9fae, sea: 0x93b3b7, verm: 0xc23b22, verm2: 0x9e2c18, skin: 0xd6ad86,
  wood: 0x765030, woodDark: 0x4e3520, straw: 0xc9a764, cloth: 0xebe2cf, robe: 0x6c6964, pine: 0x2b3430,
  gold: 0xb08d4a, white: 0xf4efe4,
};
const C = hex => new THREE.Color(hex);

// Art randomness: a fixed stream so the scenery is the same every run (gameplay uses rng()).
function artRng(s) {
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const arand = artRng(20261221);

// ---- Textures drawn in code ------------------------------------------------------------------
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

/** Paper grain for the page overlay: fibres and blots, multiplied over the 3D view. */
function paperDataURL() {
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#fbf6ec'; g.fillRect(0, 0, 256, 256);
  const img = g.getImageData(0, 0, 256, 256), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (arand() - 0.5) * 22;
    d[i] += n; d[i + 1] += n; d[i + 2] += n * 1.2;
  }
  g.putImageData(img, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) { // fibres
    g.strokeStyle = `rgba(120,100,70,${0.05 + arand() * 0.08})`;
    g.lineWidth = 0.6 + arand() * 0.8;
    const x = arand() * 256, y = arand() * 256, a = arand() * Math.PI, l = 6 + arand() * 22;
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + (arand() - 0.5) * 6, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
  for (let i = 0; i < 14; i++) { // faint blots
    const x = arand() * 256, y = arand() * 256, r = 8 + arand() * 30;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(150,125,90,0.06)'); gr.addColorStop(1, 'rgba(150,125,90,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return c.toDataURL();
}

function canvasTexture(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  t.anisotropy = 4;
  return t;
}

/** Sky: warm paper at the horizon, a little darker overhead, faint ink clouds. */
function skyTexture() {
  const c = makeCanvas(512, 256), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, '#d9cbb0'); gr.addColorStop(0.42, '#e9dfcb'); gr.addColorStop(0.5, '#efe7d6'); gr.addColorStop(1, '#efe7d6');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 22; i++) { // long dry-brush cloud strokes
    const y = 40 + arand() * 70, x = arand() * 512, w = 60 + arand() * 160;
    g.fillStyle = `rgba(150,140,125,${0.05 + arand() * 0.06})`;
    g.beginPath(); g.ellipse(x, y, w, 3 + arand() * 5, 0, 0, Math.PI * 2); g.fill();
  }
  return canvasTexture(c);
}

/** Sea: pale 石青 wash with rows of ink wave crests. */
function waveTexture() {
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#9dbbbd'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(40,60,70,0.55)'; g.lineCap = 'round';
  for (let row = 0; row < 8; row++) {
    for (let k = 0; k < 4; k++) {
      const cx = k * 64 + (row % 2) * 32 + 16, cy = row * 32 + 16;
      g.lineWidth = 1.6;
      g.beginPath(); g.arc(cx, cy + 6, 12, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      g.lineWidth = 1;
      g.beginPath(); g.arc(cx, cy + 9, 7, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    }
  }
  return canvasTexture(c, [60, 60]);
}

/** Road surfaces, one per level: dirt footpath, packed earth, flagstones, paved highway, the sky street. */
function roadTexture(level) {
  const c = makeCanvas(128, 128), g = c.getContext('2d');
  const base = ['#b38a5e', '#a77b51', '#9a968c', '#8c8780', '#c9b58a'][level];
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(40,30,20,${arand() * 0.18})`;
    g.fillRect(arand() * 128, arand() * 128, 1 + arand() * 2, 1 + arand() * 2);
  }
  g.strokeStyle = 'rgba(30,26,22,0.75)';
  if (level === 2 || level === 4) { // flagstones with ink joints
    g.lineWidth = 2;
    for (let y = 0; y < 128; y += 32) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke();
      for (let x = (y / 32) % 2 ? 0 : 32; x < 128; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); }
    }
  } else if (level === 3) { // wheel ruts
    g.lineWidth = 3; [36, 92].forEach(x => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); });
  } else if (level === 1) {
    g.lineWidth = 1.2; for (let i = 0; i < 6; i++) { const x = 10 + arand() * 108; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (arand() - 0.5) * 8, 128); g.stroke(); }
  }
  return canvasTexture(c, [1, 1]);
}

/** 皴法: long dry strokes down the slope and moss dots, white elsewhere so the ink colours show. */
function rockTexture() {
  const c = makeCanvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
  g.lineCap = 'round';
  for (let i = 0; i < 90; i++) { // 披麻皴: long, slightly bent, broken strokes
    const x = arand() * 256, y = arand() * 256, l = 14 + arand() * 40, bend = (arand() - 0.5) * 12;
    g.strokeStyle = `rgba(40,36,32,${0.18 + arand() * 0.3})`; g.lineWidth = 0.8 + arand() * 1.8;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + bend, y + l / 2, x + bend * 0.3, y + l); g.stroke();
  }
  for (let i = 0; i < 70; i++) { // 点苔
    g.fillStyle = `rgba(25,24,22,${0.35 + arand() * 0.4})`;
    g.beginPath(); g.ellipse(arand() * 256, arand() * 256, 1 + arand() * 2.2, 0.8 + arand() * 1.4, arand() * 3, 0, Math.PI * 2); g.fill();
  }
  return canvasTexture(c, [1, 1]);
}

/** Soft white band for mist on the mountain's waist. */
function mistTexture() {
  const c = makeCanvas(256, 64), g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 32, 4, 128, 32, 128);
  gr.addColorStop(0, 'rgba(244,239,228,0.95)'); gr.addColorStop(0.6, 'rgba(244,239,228,0.45)'); gr.addColorStop(1, 'rgba(244,239,228,0)');
  g.fillStyle = gr; g.save(); g.scale(1, 0.25); g.fillRect(0, 0, 256, 256); g.restore();
  return canvasTexture(c);
}


// ---- Blender atlas and indexed meshes --------------------------------------------------------
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
// Keep the one-shot inspection mode in sync with the asynchronous PNG decode.
const modelAtlas = new THREE.Texture();
const modelAtlasReady = typeof Image === 'undefined' ? Promise.resolve() : new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => {
    modelAtlas.image = image;
    modelAtlas.needsUpdate = true;
    resolve();
  };
  image.onerror = () => reject(new Error('Blender 贴图解码失败'));
  image.src = YG_MODELS.atlas;
});
modelAtlas.colorSpace = THREE.SRGBColorSpace;
modelAtlas.anisotropy = 4;
const MAT = {
  body: new THREE.MeshLambertMaterial({ vertexColors: true, map: modelAtlas, color: C(0xffffff).multiplyScalar(1.23) }),
  hull: new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide }),
};

const modelBuffers = new Map();
function unpackBytes(encoded) {
  const raw = atob(encoded), bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new DataView(bytes.buffer);
}

/** Decode each Blender part once. The hull shares the index but uses welded offsets
 * across hard edges and UV seams. Layout mirrors blender/export.py. */
function buildGeo(key, grow) {
  if (!modelBuffers.has(key)) {
    const [model, part = 'body'] = key.split('/');
    const [vertices, triangles] = YG_MODELS.meshes[model][part];
    const v = unpackBytes(vertices), idx = unpackBytes(triangles), stride = 26;
    if (v.byteLength % stride || idx.byteLength % 6) throw new Error('模型格式错误 ' + key);
    const count = v.byteLength / stride;
    const pos = new Float32Array(count * 3), normal = new Int8Array(count * 3);
    const uv = new Uint16Array(count * 2), rgb = new Float32Array(count * 3);
    const index = new Uint16Array(idx.byteLength / 2), ink = new Int8Array(count * 3);
    const tint = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const p = i * stride;
      for (let j = 0; j < 3; j++) {
        pos[3 * i + j] = v.getFloat32(p + 4 * j, true);
        normal[3 * i + j] = v.getInt8(p + 12 + j);
        ink[3 * i + j] = v.getInt8(p + 22 + j);
      }
      uv[2 * i] = v.getUint16(p + 15, true);
      uv[2 * i + 1] = v.getUint16(p + 17, true);
      tint.setRGB(v.getUint8(p + 19) / 255, v.getUint8(p + 20) / 255, v.getUint8(p + 21) / 255, THREE.SRGBColorSpace);
      tint.toArray(rgb, i * 3);
    }
    for (let i = 0; i < index.length; i++) index[i] = idx.getUint16(2 * i, true);
    const body = new THREE.BufferGeometry();
    body.setIndex(new THREE.BufferAttribute(index, 1));
    body.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    body.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
    body.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true));
    body.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    modelBuffers.set(key, { body, ink, shells: new Map() });
  }
  const { body, ink, shells } = modelBuffers.get(key);
  if (!grow) return body;
  if (!shells.has(grow)) {
    const hull = new THREE.BufferGeometry(), pos = body.attributes.position.array.slice();
    for (let i = 0; i < pos.length; i++) pos[i] += grow * ink[i] / 127;
    hull.setIndex(body.index);
    hull.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    shells.set(grow, hull);
  }
  return shells.get(grow);
}

/** A prop has one opaque surface and an optional reverse shell. */
function makeProp(parts, outline) {
  const g = new THREE.Group(), body = new THREE.Mesh(buildGeo(parts, 0), MAT.body);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  if (outline) g.add(new THREE.Mesh(buildGeo(parts, outline), MAT.hull));
  return g;
}

/**
 * Many copies of one figure kind, drawn with a few instanced meshes: body, a pair of legs, a pair
 * of arms and the load it carries, each with an ink hull. Call begin(), add() per unit, end().
 */
class Figure {
  constructor(kind, max, scene) {
    this.kind = kind; this.max = max; this.parts = [];
    const t = kind.outline;
    const mk = (parts, count) => {
      const body = new THREE.InstancedMesh(buildGeo(parts, 0), MAT.body, count);
      const hull = new THREE.InstancedMesh(buildGeo(parts, t), MAT.hull, count);
      body.frustumCulled = hull.frustumCulled = false;
      body.castShadow = body.receiveShadow = true;
      body.count = hull.count = 0;
      scene.add(body); scene.add(hull);
      return { body, hull, n: 0 };
    };
    this.bodyM = mk(kind.body, max);
    this.legM = kind.legs ? mk(kind.legs.parts, max * 2) : null;
    this.armM = kind.arms ? mk(kind.arms.parts, max * 2) : null;
    this.loadM = kind.load ? mk(kind.load, max) : null;
    this.M = new THREE.Matrix4(); this.L = new THREE.Matrix4(); this.R = new THREE.Matrix4();
  }
  begin() { for (const m of [this.bodyM, this.legM, this.armM, this.loadM]) if (m) m.n = 0; }
  set(m, mat) {
    if (m.n >= m.body.instanceMatrix.count) return;
    m.body.setMatrixAt(m.n, mat); m.hull.setMatrixAt(m.n, mat); m.n++;
  }
  /** One unit: position, facing (yaw), size, walk phase (rad), how much the limbs swing (0..1), carrying? */
  add(x, y, z, yaw, scale, phase, swing, carrying, lean) {
    if (this.bodyM.n >= this.max) return;
    _m4.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(lean || 0, yaw, 0, 'YXZ')), _s.set(scale, scale, scale));
    this.M.copy(_m4);
    this.set(this.bodyM, this.M);
    if (carrying && this.loadM) this.set(this.loadM, this.M);
    for (const [m, def, opp] of [[this.legM, this.kind.legs, 0], [this.armM, this.kind.arms, 1]]) {
      if (!m) continue;
      for (let side = 0; side < 2; side++) {
        const p = def.pivots[side];
        const a = Math.sin(phase + (side ^ opp) * Math.PI) * def.amp * swing + (def.rest || 0);
        this.L.makeRotationX(a); this.L.setPosition(p[0], p[1], p[2]);
        this.R.multiplyMatrices(this.M, this.L);
        this.set(m, this.R);
      }
    }
  }
  end() {
    for (const m of [this.bodyM, this.legM, this.armM, this.loadM]) {
      if (!m) continue;
      m.body.count = m.hull.count = m.n;
      m.body.instanceMatrix.needsUpdate = m.hull.instanceMatrix.needsUpdate = true;
    }
  }
  set visible(v) { for (const m of [this.bodyM, this.legM, this.armM, this.loadM]) if (m) m.body.visible = m.hull.visible = v; }
}

// Keep the public rig descriptors independent of the packed buffers.
const KINDS = {};
for (const key of ['yugong', 'son', 'kid', 'bot', 'turtle', 'giant', 'zhisou', 'god', 'kuae', 'boat']) {
  const rig = YG_MODELS.rig[key], kind = KINDS[key] = { ...rig, body: key };
  if (rig.load) kind.load = key + '/load';
  for (const limb of ['legs', 'arms']) {
    if (rig[limb]) kind[limb] = { ...rig[limb], parts: key + '/' + limb };
  }
}

function scaledProp(key, width, scale) {
  const g = makeProp(key, width);
  g.scale.setScalar(scale);
  return g;
}

const PROPS = {
  house: () => makeProp('house', 0.06),
  hut: () => makeProp('hut', 0.05),
  pine: (h = 1) => scaledProp('pine', 0.038, h),
  rock: (r = 1) => scaledProp('rock', 0.027, r),
  stall: () => makeProp('stall', 0.04),
  dock: () => makeProp('dock', 0.04),
  pier: (len = 14) => {
    const g = makeProp('pier', 0.04);
    g.scale.z = len / 14;
    return g;
  },
  jam: () => makeProp('jam', 0.016),
  pile: () => makeProp('pile', 0.04),
};

function carriedSoil() { return makeProp('heap', 0.019); }
const HELD = { jiben: 'jiben', biandan: 'biandan', cart: 'cart', bigcart: 'bigcart', hoe: 'hoe' };
