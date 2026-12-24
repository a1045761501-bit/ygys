// PROTOTYPE - NOT FOR PRODUCTION
// Question: 从一只箕畚挖到请来神话帮手，看着山一点点矮下去，这种由小到大的荒诞感能不能撑满一局？
// Date: 2026-12-21
// art.js: the look. Ink-wash palette, paper and wave textures drawn in code, and every figure and
// prop built from primitives with an ink outline (a slightly larger black copy drawn back-faces only).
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

// ---- Figures from primitives -----------------------------------------------------------------
// A part: [shape, dims, pos, rot, color, scale?]. Shapes: b box [w,h,d], c cylinder [rTop,rBot,h,seg],
// k cone [r,h,seg], s sphere [r,wSeg,hSeg], i icosahedron [r,detail], t torus [R,r,radialSeg,tubeSeg,arc].
function primGeo(shape, d, grow) {
  const t = grow || 0;
  switch (shape) {
    case 'b': return new THREE.BoxGeometry(d[0] + 2 * t, d[1] + 2 * t, d[2] + 2 * t);
    case 'c': return new THREE.CylinderGeometry(d[0] + t, d[1] + t, d[2] + 2 * t, d[3] || 8);
    case 'k': return new THREE.ConeGeometry(d[0] + t * 1.5, d[1] + 2.5 * t, d[2] || 8);
    case 's': return new THREE.SphereGeometry(d[0] + t, d[1] || 8, d[2] || 6);
    case 'i': return new THREE.IcosahedronGeometry(d[0] + t, d[1] || 0);
    case 't': return new THREE.TorusGeometry(d[0], d[1] + t, d[2] || 6, d[3] || 12, d[4] || Math.PI * 2);
  }
  throw new Error('shape ' + shape);
}
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

/** Merge parts into one non-indexed geometry with a colour per vertex. grow > 0 makes the outline hull. */
function buildGeo(parts, grow) {
  const pos = [], nor = [], col = [];
  for (const p of parts) {
    let g = primGeo(p[0], p[1], grow);
    if (g.index) g = g.toNonIndexed();
    const r = p[3] || [0, 0, 0], sc = p[5] || [1, 1, 1];
    _m4.compose(_v.set(p[2][0], p[2][1], p[2][2]), _q.setFromEuler(_e.set(r[0], r[1], r[2])), _s.set(sc[0], sc[1], sc[2]));
    g.applyMatrix4(_m4);
    const c = C(p[4] === undefined ? PAL.ink3 : p[4]);
    const pa = g.attributes.position.array, na = g.attributes.normal.array;
    for (let i = 0; i < pa.length; i++) { pos.push(pa[i]); nor.push(na[i]); }
    for (let i = 0; i < pa.length / 3; i++) col.push(c.r, c.g, c.b);
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

const MAT = {
  body: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  hull: new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide }),
};

/** A static prop: one coloured mesh and its ink hull. */
function makeProp(parts, outline) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(buildGeo(parts, 0), MAT.body));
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

// ---- The figure kinds (local units are metres, facing +z, feet at y = 0) ------------------------
const leg = (len, r, col, foot) => [['c', [r, r * 0.85, len, 6], [0, -len / 2, 0], 0, col], ['b', [r * 2.2, r * 1.2, r * 3.4], [0, -len + r * 0.5, r * 0.8], 0, foot || PAL.ink2]];
const arm = (len, r, col, hand) => [['c', [r, r * 0.8, len, 6], [0, -len / 2, 0], 0, col], ['s', [r * 1.25, 6, 4], [0, -len, 0], 0, hand || PAL.skin]];
const heap = (x, y, z, r, col) => ['s', [r, 7, 4], [x, y, z], 0, col || PAL.soil, [1, 0.55, 1]];

const KINDS = {
  yugong: { // 愚公: bent old man, straw hat, long white beard, holding the 箕畚
    name: '愚公', outline: 0.025,
    body: [
      ['c', [0.17, 0.27, 0.55, 8], [0, 0.72, 0], 0, PAL.robe],
      ['b', [0.4, 0.5, 0.26], [0, 1.1, 0.06], [0.42, 0, 0], PAL.cloth],
      ['s', [0.13, 8, 6], [0, 1.38, 0.24], 0, PAL.skin],
      ['k', [0.09, 0.36, 6], [0, 1.2, 0.33], [Math.PI, 0, 0], PAL.white],
      ['k', [0.36, 0.14, 10], [0, 1.53, 0.22], [0.25, 0, 0], PAL.straw],
      ['c', [0.025, 0.025, 1.5, 5], [0.32, 0.75, 0.35], [0.1, 0, -0.12], PAL.woodDark],
    ],
    legs: { parts: leg(0.62, 0.065, PAL.ink3), pivots: [[-0.1, 0.62, 0], [0.1, 0.62, 0]], amp: 0.45 },
    arms: { parts: arm(0.48, 0.05, PAL.cloth), pivots: [[-0.24, 1.22, 0.16], [0.24, 1.22, 0.16]], amp: 0.3, rest: -0.6 },
    load: [['c', [0.24, 0.17, 0.16, 10], [0, 0.88, 0.5], 0, PAL.straw], heap(0, 0.97, 0.5, 0.2)],
  },
  son: { // 子孙 (robots for the empty seats): upright, head-cloth, 石青 sash, shoulder pole when loaded
    name: '子孙·机器人', outline: 0.025,
    body: [
      ['b', [0.44, 0.58, 0.26], [0, 1.2, 0], 0, PAL.cloth],
      ['b', [0.46, 0.1, 0.28], [0, 0.98, 0], 0, PAL.qing],
      ['c', [0.2, 0.24, 0.3, 8], [0, 0.82, 0], 0, PAL.ink3],
      ['s', [0.13, 8, 6], [0, 1.64, 0.02], 0, PAL.skin],
      ['b', [0.28, 0.1, 0.28], [0, 1.74, 0], 0, PAL.ink2],
      ['s', [0.06, 6, 4], [0, 1.72, -0.17], 0, PAL.ink2],
    ],
    legs: { parts: leg(0.7, 0.07, PAL.ink3), pivots: [[-0.11, 0.72, 0], [0.11, 0.72, 0]], amp: 0.55 },
    arms: { parts: arm(0.55, 0.055, PAL.cloth), pivots: [[-0.27, 1.43, 0], [0.27, 1.43, 0]], amp: 0.4 },
    load: [
      ['b', [1.7, 0.05, 0.05], [0, 1.52, 0], 0, PAL.wood],
      ['c', [0.02, 0.02, 0.45, 4], [-0.8, 1.3, 0], 0, PAL.ink2], ['c', [0.02, 0.02, 0.45, 4], [0.8, 1.3, 0], 0, PAL.ink2],
      ['c', [0.2, 0.15, 0.2, 10], [-0.8, 1.02, 0], 0, PAL.straw], ['c', [0.2, 0.15, 0.2, 10], [0.8, 1.02, 0], 0, PAL.straw],
      heap(-0.8, 1.13, 0, 0.17), heap(0.8, 1.13, 0, 0.17),
    ],
  },
  kid: { // 邻家小孩 (京城氏遗男): small, big head, two hair buns, a back basket
    name: '邻家小孩', outline: 0.02,
    body: [
      ['b', [0.28, 0.32, 0.18], [0, 0.6, 0], 0, PAL.ochre2],
      ['s', [0.15, 8, 6], [0, 0.88, 0.01], 0, PAL.skin],
      ['s', [0.065, 6, 4], [-0.11, 1.02, 0], 0, PAL.ink2], ['s', [0.065, 6, 4], [0.11, 1.02, 0], 0, PAL.ink2],
      ['b', [0.26, 0.06, 0.2], [0, 0.95, -0.03], 0, PAL.ink2],
    ],
    legs: { parts: leg(0.4, 0.05, PAL.cloth), pivots: [[-0.07, 0.44, 0], [0.07, 0.44, 0]], amp: 0.7 },
    arms: { parts: arm(0.3, 0.04, PAL.ochre2), pivots: [[-0.18, 0.72, 0], [0.18, 0.72, 0]], amp: 0.7 },
    load: [['c', [0.15, 0.1, 0.28, 8], [0, 0.66, -0.2], 0, PAL.straw], heap(0, 0.82, -0.2, 0.13)],
  },
  bot: { // 偃师机关人: wooden automaton, box mask, ball joints, a crank wheel, a back frame of soil
    name: '偃师机关人', outline: 0.03,
    body: [
      ['b', [0.5, 0.62, 0.32], [0, 1.25, 0], 0, PAL.wood],
      ['b', [0.36, 0.2, 0.26], [0, 0.88, 0], 0, PAL.woodDark],
      ['s', [0.09, 6, 4], [0, 1.6, 0], 0, PAL.woodDark],
      ['b', [0.28, 0.32, 0.27], [0, 1.82, 0], 0, PAL.ochre2],
      ['b', [0.2, 0.04, 0.02], [0, 1.86, 0.145], 0, PAL.ink], ['b', [0.12, 0.03, 0.02], [0, 1.75, 0.145], 0, PAL.ink],
      ['t', [0.16, 0.035, 5, 10], [0, 1.3, -0.2], 0, PAL.woodDark],
      ['s', [0.08, 6, 4], [-0.3, 1.5, 0], 0, PAL.woodDark], ['s', [0.08, 6, 4], [0.3, 1.5, 0], 0, PAL.woodDark],
    ],
    legs: { parts: [['s', [0.08, 6, 4], [0, 0, 0], 0, PAL.woodDark], ['c', [0.07, 0.06, 0.4, 6], [0, -0.22, 0], 0, PAL.wood], ['s', [0.07, 6, 4], [0, -0.44, 0], 0, PAL.woodDark], ['c', [0.06, 0.05, 0.36, 6], [0, -0.64, 0], 0, PAL.wood], ['b', [0.13, 0.06, 0.22], [0, -0.83, 0.04], 0, PAL.woodDark]], pivots: [[-0.13, 0.86, 0], [0.13, 0.86, 0]], amp: 0.4 },
    arms: { parts: [['c', [0.055, 0.05, 0.62, 6], [0, -0.31, 0], 0, PAL.wood], ['b', [0.1, 0.12, 0.08], [0, -0.66, 0], 0, PAL.woodDark]], pivots: [[-0.32, 1.5, 0], [0.32, 1.5, 0]], amp: 0.3 },
    load: [['b', [0.56, 0.7, 0.08], [0, 1.4, -0.3], 0, PAL.woodDark], ['b', [0.6, 0.06, 0.42], [0, 1.06, -0.45], 0, PAL.woodDark], heap(0, 1.25, -0.48, 0.34)],
  },
  turtle: { // 巨鳌: domed plated shell, long neck; a whole hill rides on its back
    name: '巨鳌', outline: 0.06,
    body: [
      ['s', [2, 10, 6], [0, 0.95, 0], 0, PAL.ink3, [1, 0.5, 1.2]],
      ['t', [1.95, 0.16, 6, 16], [0, 0.85, 0], [Math.PI / 2, 0, 0], PAL.qing, [1, 1.2, 1]],
      ['c', [0.32, 0.4, 1.0, 8], [0, 0.95, 2.5], [1.2, 0, 0], PAL.qing2],
      ['s', [0.5, 8, 6], [0, 1.25, 3.05], 0, PAL.qing2, [1, 0.8, 1.2]],
      ['s', [0.08, 5, 4], [-0.25, 1.38, 3.4], 0, PAL.ink], ['s', [0.08, 5, 4], [0.25, 1.38, 3.4], 0, PAL.ink],
      ['k', [0.3, 0.9, 6], [0, 0.7, -2.6], [-1.8, 0, 0], PAL.qing2],
      ['i', [0.55, 0], [-0.7, 1.75, 0.3], 0, PAL.ink4, [1, 0.35, 1]], ['i', [0.55, 0], [0.7, 1.75, -0.3], 0, PAL.ink4, [1, 0.35, 1]], ['i', [0.6, 0], [0, 1.9, -0.9], 0, PAL.ink4, [1, 0.3, 1]],
    ],
    legs: { parts: [['b', [0.5, 0.22, 1.4], [0, -0.2, 0.55], [0.2, 0, 0], PAL.qing2]], pivots: [[-1.75, 0.7, 1.2], [1.75, 0.7, 1.2]], amp: 0.5 },
    arms: { parts: [['b', [0.45, 0.2, 1.0], [0, -0.2, -0.35], [-0.2, 0, 0], PAL.qing2]], pivots: [[-1.6, 0.7, -1.4], [1.6, 0.7, -1.4]], amp: 0.5 },
    load: [['k', [1.5, 2.1, 7], [0, 2.9, 0], 0, PAL.soilDry], ['i', [0.6, 0], [0.5, 2.5, 0.6], 0, PAL.stone], ['c', [0.06, 0.08, 0.5, 4], [-0.2, 4.0, 0], 0, PAL.woodDark], ['k', [0.35, 0.5, 6], [-0.2, 4.35, 0], 0, PAL.pine]],
  },
  giant: { // 龙伯国巨人: built 2.2 m tall, drawn ten times bigger; long arms hugging a mountain top
    name: '龙伯国巨人', outline: 0.025,
    body: [
      ['c', [0.24, 0.36, 0.7, 8], [0, 0.95, 0], 0, PAL.ochre],
      ['b', [0.56, 0.6, 0.32], [0, 1.45, 0], 0, PAL.ochre2],
      ['b', [0.6, 0.08, 0.34], [0, 1.2, 0], 0, PAL.ink2],
      ['s', [0.15, 8, 6], [0, 1.9, 0.02], 0, PAL.skin],
      ['s', [0.08, 6, 4], [0, 2.1, -0.04], 0, PAL.ink2], ['c', [0.03, 0.03, 0.18, 4], [0, 2.1, -0.04], [0, 0, Math.PI / 2], PAL.wood],
    ],
    legs: { parts: leg(0.62, 0.09, PAL.ink3), pivots: [[-0.14, 0.66, 0], [0.14, 0.66, 0]], amp: 0.55 },
    arms: { parts: arm(0.78, 0.07, PAL.ochre2), pivots: [[-0.36, 1.68, 0], [0.36, 1.68, 0]], amp: 0.2, rest: -0.9 },
    load: [['i', [0.5, 0], [0, 1.45, 0.62], 0, PAL.ink4, [1.2, 0.8, 1]], ['k', [0.32, 0.4, 6], [0.08, 1.8, 0.6], 0, PAL.soilDry], ['k', [0.1, 0.18, 5], [-0.2, 1.88, 0.62], 0, PAL.pine]],
  },
  zhisou: { // 河曲智叟: sits on a rock by the river, tall black hat, wide sleeves, a fishing rod
    name: '河曲智叟', outline: 0.025,
    body: [
      ['i', [0.45, 0], [0, 0.22, -0.1], 0, PAL.ink4, [1.1, 0.55, 1]],
      ['b', [0.42, 0.55, 0.3], [0, 0.82, -0.05], 0, PAL.cloth],
      ['b', [0.4, 0.16, 0.5], [-0.11, 0.55, 0.22], 0, PAL.robe], ['b', [0.16, 0.16, 0.5], [0.11, 0.55, 0.22], 0, PAL.robe],
      ['b', [0.14, 0.42, 0.14], [-0.12, 0.3, 0.44], 0, PAL.robe], ['b', [0.14, 0.42, 0.14], [0.12, 0.3, 0.44], 0, PAL.robe],
      ['b', [0.22, 0.3, 0.3], [-0.3, 0.8, 0.08], [0, 0, 0.2], PAL.cloth], ['b', [0.22, 0.3, 0.3], [0.3, 0.8, 0.08], [0, 0, -0.2], PAL.cloth],
      ['s', [0.12, 8, 6], [0, 1.22, -0.02], 0, PAL.skin],
      ['c', [0.1, 0.12, 0.32, 8], [0, 1.45, -0.04], 0, PAL.ink], ['b', [0.34, 0.03, 0.08], [0, 1.6, -0.04], 0, PAL.ink],
      ['k', [0.05, 0.4, 5], [0, 0.98, 0.1], [Math.PI, 0, 0], PAL.white],
      ['c', [0.015, 0.02, 2.6, 4], [0.35, 1.25, 1.0], [1.0, 0, 0], PAL.woodDark],
    ],
  },
  god: { // 操蛇之神: vermilion, flame hair, a snake coiled in each fist
    name: '操蛇之神', outline: 0.03,
    body: [
      ['c', [0.22, 0.34, 0.8, 8], [0, 0.6, 0], 0, PAL.verm2],
      ['b', [0.54, 0.62, 0.3], [0, 1.25, 0], 0, PAL.verm],
      ['s', [0.16, 8, 6], [0, 1.72, 0.02], 0, PAL.verm],
      ['k', [0.07, 0.3, 4], [-0.12, 1.95, 0], [0, 0, 0.5], PAL.ink], ['k', [0.07, 0.34, 4], [0, 1.98, -0.02], 0, PAL.ink], ['k', [0.07, 0.3, 4], [0.12, 1.95, 0], [0, 0, -0.5], PAL.ink],
      ['b', [0.06, 0.03, 0.02], [-0.06, 1.75, 0.16], 0, PAL.ink], ['b', [0.06, 0.03, 0.02], [0.06, 1.75, 0.16], 0, PAL.ink],
      ['c', [0.05, 0.05, 0.6, 6], [-0.45, 1.45, 0], [0, 0, 0.9], PAL.verm], ['c', [0.05, 0.05, 0.6, 6], [0.45, 1.45, 0], [0, 0, -0.9], PAL.verm],
      ['t', [0.16, 0.04, 5, 12, 5.5], [-0.72, 1.82, 0], [0, Math.PI / 2, 0], PAL.pine], ['s', [0.06, 5, 4], [-0.72, 1.98, 0.05], 0, PAL.pine],
      ['t', [0.16, 0.04, 5, 12, 5.5], [0.72, 1.82, 0], [0, -Math.PI / 2, 0], PAL.pine], ['s', [0.06, 5, 4], [0.72, 1.98, 0.05], 0, PAL.pine],
    ],
  },
  kuae: { // 夸娥氏之子: colossal, plated shoulders, helmet crest, long ribbons behind
    name: '夸娥氏之子', outline: 0.03,
    body: [
      ['c', [0.3, 0.42, 0.9, 8], [0, 0.95, 0], 0, PAL.qing],
      ['b', [0.66, 0.72, 0.36], [0, 1.6, 0], 0, PAL.gold],
      ['s', [0.2, 8, 6], [-0.42, 1.92, 0], 0, PAL.qing], ['s', [0.2, 8, 6], [0.42, 1.92, 0], 0, PAL.qing],
      ['s', [0.17, 8, 6], [0, 2.18, 0.02], 0, PAL.skin],
      ['k', [0.2, 0.34, 8], [0, 2.42, 0], 0, PAL.gold], ['b', [0.04, 0.3, 0.2], [0, 2.6, -0.04], 0, PAL.ink],
      ['b', [0.08, 1.4, 0.03], [-0.3, 1.3, -0.4], [0.35, 0, 0.1], PAL.white], ['b', [0.08, 1.4, 0.03], [0.3, 1.3, -0.4], [0.35, 0, -0.1], PAL.white],
      ['c', [0.07, 0.06, 0.8, 6], [-0.5, 1.45, 0.1], [0.3, 0, 0.15], PAL.gold], ['c', [0.07, 0.06, 0.8, 6], [0.5, 1.45, 0.1], [0.3, 0, -0.15], PAL.gold],
      ['c', [0.12, 0.11, 0.7, 6], [-0.16, 0.35, 0], 0, PAL.ink3], ['c', [0.12, 0.11, 0.7, 6], [0.16, 0.35, 0], 0, PAL.ink3],
    ],
  },
  boat: { // 渠里的小船: a sampan with an arched mat roof and a heap of soil
    name: '运土小船', outline: 0.03,
    body: [
      ['b', [0.9, 0.3, 2.6], [0, 0.15, 0], 0, PAL.woodDark],
      ['k', [0.45, 0.7, 4], [0, 0.18, 1.6], [Math.PI / 2, Math.PI / 4, 0], PAL.woodDark, [1, 1, 0.45]],
      ['t', [0.42, 0.05, 4, 8, Math.PI], [0, 0.3, -0.6], 0, PAL.straw, [1, 1.1, 1]],
    ],
    load: [heap(0, 0.4, 0.3, 0.5, PAL.soilDry)],
  },
};

// ---- Props -----------------------------------------------------------------------------------
const PROPS = {
  house: () => makeProp([
    ['b', [5, 2.3, 3.6], [0, 1.15, 0], 0, PAL.cloth],
    ['c', [2.6, 2.6, 6, 3], [0, 3.0, 0], [0, 0, Math.PI / 2], PAL.ink2, [0.7, 1, 0.82]],
    ['b', [0.9, 1.6, 0.1], [0.8, 0.8, 1.82], 0, PAL.ink2],
    ['b', [0.7, 0.6, 0.1], [-1.4, 1.4, 1.82], 0, PAL.woodDark],
    ['c', [0.12, 0.12, 2.3, 5], [-2.5, 1.15, 1.8], 0, PAL.woodDark], ['c', [0.12, 0.12, 2.3, 5], [2.5, 1.15, 1.8], 0, PAL.woodDark],
  ], 0.06),
  stall: () => makeProp([
    ['b', [2.6, 0.12, 1.2], [0, 0.9, 0], 0, PAL.wood],
    ['b', [0.12, 0.9, 0.12], [-1.2, 0.45, -0.5], 0, PAL.woodDark], ['b', [0.12, 0.9, 0.12], [1.2, 0.45, -0.5], 0, PAL.woodDark],
    ['b', [0.12, 0.9, 0.12], [-1.2, 0.45, 0.5], 0, PAL.woodDark], ['b', [0.12, 0.9, 0.12], [1.2, 0.45, 0.5], 0, PAL.woodDark],
    ['c', [0.05, 0.05, 2.6, 5], [-1.35, 1.3, 0.6], 0, PAL.woodDark], ['c', [0.05, 0.05, 2.6, 5], [1.35, 1.3, 0.6], 0, PAL.woodDark],
    ['c', [0.05, 0.05, 2.2, 5], [-1.35, 1.1, -0.6], 0, PAL.woodDark], ['c', [0.05, 0.05, 2.2, 5], [1.35, 1.1, -0.6], 0, PAL.woodDark],
    ['b', [3.0, 0.06, 1.7], [0, 2.4, 0], [0.22, 0, 0], PAL.cloth],
    ['c', [0.05, 0.05, 3.6, 5], [1.9, 1.8, 0.7], 0, PAL.woodDark], ['b', [0.06, 1.3, 0.55], [1.9, 2.9, 1.0], 0, PAL.ochre],
    ['c', [0.2, 0.16, 0.4, 8], [-0.8, 1.16, 0], 0, PAL.ochre2], ['c', [0.16, 0.12, 0.3, 8], [-0.3, 1.11, 0.1], 0, PAL.straw],
    ['b', [1.5, 0.05, 0.05], [0.5, 1.0, -0.2], [0, 0.3, 0], PAL.wood], ['b', [0.12, 0.3, 0.02], [0.4, 1.15, 0.3], [0.2, 0, 0], PAL.ink3],
  ], 0.05),
  pine: (h) => {
    const parts = [['c', [0.18 * h, 0.28 * h, 2.4 * h, 6], [0, 1.2 * h, 0], [0, 0, (arand() - 0.5) * 0.25], PAL.woodDark]];
    for (let i = 0; i < 4; i++) {
      const y = (1.7 + i * 0.75) * h, r = (1.6 - i * 0.3) * h;
      parts.push(['k', [r, 0.55 * h, 7], [(arand() - 0.5) * 0.5 * h, y, (arand() - 0.5) * 0.5 * h], 0, PAL.pine, [1, 1, 0.8]]);
    }
    return makeProp(parts, 0.05 * h);
  },
  rock: (r) => makeProp([['i', [r, 0], [0, r * 0.4, 0], [arand(), arand(), arand()], PAL.ink4, [1, 0.6 + arand() * 0.4, 1]]], 0.04 * r + 0.02),
  dock: () => makeProp([
    ['b', [3.2, 0.16, 2.6], [0, 0.15, 0], 0, PAL.wood],
    ['c', [0.1, 0.1, 1.6, 5], [-1.5, 0.3, -1.2], 0, PAL.woodDark], ['c', [0.1, 0.1, 1.6, 5], [1.5, 0.3, -1.2], 0, PAL.woodDark],
    ['c', [0.1, 0.1, 1.6, 5], [-1.5, 0.3, 1.2], 0, PAL.woodDark], ['c', [0.1, 0.1, 1.6, 5], [1.5, 0.3, 1.2], 0, PAL.woodDark],
    ['c', [0.06, 0.06, 3.2, 5], [1.2, 1.6, 1.0], 0, PAL.woodDark], ['b', [0.05, 0.9, 0.5], [1.2, 2.7, 1.3], 0, PAL.qing],
  ], 0.04),
  pier: (len) => {
    const parts = [['b', [2.2, 0.16, len], [0, 0.3, 0], 0, PAL.wood]];
    for (let z = -len / 2 + 0.5; z <= len / 2; z += 2.5) parts.push(['c', [0.1, 0.1, 2, 5], [-1, -0.4, z], 0, PAL.woodDark], ['c', [0.1, 0.1, 2, 5], [1, -0.4, z], 0, PAL.woodDark]);
    return makeProp(parts, 0.04);
  },
  jam: () => makeProp([ // 堵: a post and a board crossed out in ink
    ['c', [0.06, 0.06, 2.4, 5], [0, 1.2, 0], 0, PAL.woodDark],
    ['b', [1.0, 0.7, 0.06], [0, 2.1, 0], 0, PAL.cloth],
    ['b', [1.05, 0.1, 0.07], [0, 2.1, 0.01], [0, 0, 0.6], PAL.ink], ['b', [1.05, 0.1, 0.07], [0, 2.1, 0.01], [0, 0, -0.6], PAL.ink],
  ], 0.03),
  pile: () => makeProp([['k', [1.6, 1.1, 9], [0, 0.55, 0], 0, PAL.soil], ['i', [0.3, 0], [0.7, 0.2, 0.5], 0, PAL.stone], ['i', [0.25, 0], [-0.6, 0.15, -0.4], 0, PAL.soilDry]], 0.04),
  hut: () => makeProp([['b', [3.2, 1.8, 2.4], [0, 0.9, 0], 0, PAL.cloth], ['c', [1.8, 1.8, 4, 3], [0, 2.3, 0], [0, 0, Math.PI / 2], PAL.ink3, [0.6, 1, 0.8]]], 0.05),
};

/** The first-person tools, held at the bottom right: one model per carrying tool. */
const HELD = {
  jiben: [['c', [0.2, 0.14, 0.14, 10], [0, 0, 0], 0, PAL.straw], ['t', [0.2, 0.02, 4, 12, Math.PI], [0, 0.02, 0], [0, 0, 0], PAL.woodDark]],
  biandan: [['b', [0.05, 0.05, 1.4], [0, 0.18, 0], 0, PAL.wood], ['c', [0.19, 0.14, 0.16, 10], [0, -0.06, 0.62], 0, PAL.straw], ['c', [0.19, 0.14, 0.16, 10], [0, -0.06, -0.62], 0, PAL.straw], ['c', [0.012, 0.012, 0.25, 4], [0, 0.06, 0.62], 0, PAL.ink2], ['c', [0.012, 0.012, 0.25, 4], [0, 0.06, -0.62], 0, PAL.ink2]],
  cart: [['b', [0.5, 0.22, 0.7], [0, 0, 0], 0, PAL.wood], ['t', [0.2, 0.04, 5, 12], [0, -0.15, 0.45], [0, Math.PI / 2, 0], PAL.woodDark], ['b', [0.04, 0.04, 0.8], [-0.2, 0.05, -0.6], 0, PAL.woodDark], ['b', [0.04, 0.04, 0.8], [0.2, 0.05, -0.6], 0, PAL.woodDark]],
  bigcart: [['b', [0.8, 0.3, 1.0], [0, 0, 0], 0, PAL.wood], ['t', [0.28, 0.05, 5, 12], [-0.45, -0.2, 0], [0, Math.PI / 2, 0], PAL.woodDark], ['t', [0.28, 0.05, 5, 12], [0.45, -0.2, 0], [0, Math.PI / 2, 0], PAL.woodDark], ['b', [0.05, 0.05, 1.0], [-0.25, 0.1, -0.9], 0, PAL.woodDark], ['b', [0.05, 0.05, 1.0], [0.25, 0.1, -0.9], 0, PAL.woodDark]],
  hoe: [['c', [0.02, 0.025, 0.9, 5], [0, 0, 0], 0, PAL.wood], ['b', [0.2, 0.04, 0.16], [0, 0.45, 0.07], 0, PAL.ink3]],
};
