// PROTOTYPE - NOT FOR PRODUCTION
// Question: 从一只箕畚挖到请来神话帮手，看着山一点点矮下去，这种由小到大的荒诞感能不能撑满一局？
// Date: 2026-12-21
// art.js: the look. Ink-wash palette, paper and wave textures drawn in code, and every figure and
// prop built from swept profiles and brush strokes with an ink outline (a slightly larger black copy drawn back-faces only).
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

// ---- Ink modelling --------------------------------------------------------------------------
// Loft rings run around +Y from +Z towards +X. The same strip builder also takes non-circular
// sections (planks, blades, eaves). Share normals across a wash, split them at the cut edges.
const TAU = 2 * Math.PI;
const P = PAL;
const vec = p => new THREE.Vector3(...p);
function surface(rows, color, ink = 0.46, closed = true, caps = true, wash = []) {
  const n = rows[0].length, xyz = [], rgb = [], indices = [], base = C(color);
  function vertex(p, tint) {
    xyz.push(...p);
    rgb.push(base.r * tint, base.g * tint, base.b * tint);
  }
  rows.forEach((row, j) => {
    row.forEach((p, i) => {
      vertex(p, wash[j] ?? 1);
      if (!j || (!closed && i === n - 1)) return;
      const a = (j - 1) * n + i, b = (j - 1) * n + (i + 1) % n;
      indices.push(a, b, a + n, b, b + n, a + n);
    });
  });
  if (caps) for (const j of [0, rows.length - 1]) {
    const start = xyz.length / 3;
    rows[j].forEach(p => vertex(p, wash[j] ?? 1));
    for (let i = 1; i < n - 1; i++) {
      if (!j) indices.push(start, start + i + 1, start + i);
      else indices.push(start, start + i, start + i + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return { g, ink };
}

// Profile rows: height, half-width, half-depth, forward shift, lateral shift, wash intensity.
function loft(color, n, profile, ink, shape) {
  const rows = profile.map(([y, w, d = w, z = 0, x = 0], j) =>
    Array.from({ length: n }, (_, i) => {
      const a = TAU * i / n;
      const p = [w * Math.sin(a), y, d * Math.cos(a)];
      if (shape) shape(p, a, i, j);
      return [p[0] + x, p[1], p[2] + z];
    }));
  return surface(rows, color, ink, true, true, profile.map(r => r[5]));
}

function primitive(g, color, ink) {
  const c = C(color), rgb = [];
  for (let i = 0; i < g.attributes.position.count; i++) rgb.push(c.r, c.g, c.b);
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  return { g, ink };
}
function oval(color, x, y, z, w, h, d, ink = 0.32, n = 6, rings = 4) {
  return primitive(new THREE.SphereGeometry(1, n, rings).scale(w, h, d).translate(x, y, z), color, ink);
}
function plank(color, x, y, z, w, h, d, ink = 0.36, tilt = 0) {
  return primitive(new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z), color, ink);
}
function place(parts, x, y, z, scale = 1, yaw = 0, pitch = 0, roll = 0) {
  for (const { g } of parts) {
    g.scale(scale, scale, scale).rotateZ(roll).rotateX(pitch).rotateY(yaw).translate(x, y, z);
  }
  return parts;
}

// Tapered brush or pole, with a parallel-transported frame along the centreline.
function stroke(color, r, points, ink = 0, n = 5) {
  let u;
  const path = points.map(vec);
  const rows = path.map((p, j) => {
    const t = path[Math.min(path.length - 1, j + 1)].clone().sub(path[Math.max(0, j - 1)]).normalize();
    if (!u) u = Math.abs(t.z) < 0.9 ? vec([0, 0, 1]) : vec([0, 1, 0]);
    const v = t.clone().cross(u).normalize();
    u = v.clone().cross(t);
    const radius = points[j][3] ?? r;
    return Array.from({ length: n }, (_, i) => {
      const a = TAU * i / n;
      return p.clone().addScaledVector(u, radius * Math.cos(a)).addScaledVector(v, radius * Math.sin(a)).toArray();
    });
  });
  // Fine painted lines are too narrow for their end faces to show.
  return surface(rows, color, ink, true, r >= .009);
}

// A double-sided brush mark or a folded strip of fabric. Each pair is one cross section.
function strip(color, pairs, frontOnly = false) {
  const part = surface(pairs, color, 0, false, false);
  const g = part.g, idx = g.index.array;
  if (frontOnly) {
    if (g.attributes.normal.getZ(0) < 0) {
      g.setIndex(Array.from(idx).reverse());
      g.computeVertexNormals();
    }
  } else g.setIndex([...idx, ...Array.from(idx).reverse()]);
  return part;
}
function mark(color, a, b, w, end = 0.001) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const pair = (p, r) => [-r, r].map(t => [p[0] - t * dy / l, p[1] + t * dx / l, p[2]]);
  return strip(color, [pair(a, w), pair(b, end)], true);
}

const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();

// Merge once at creation. Expand along welded normals for an unbroken reverse shell even at
// a hard edge. Small brush details keep their colour and need no second draw or black border.
function buildGeo(parts, grow) {
  const pos = [], nor = [], col = [];
  for (const { g, ink } of parts) {
    if (grow && !ink) continue;
    const { position, normal, color } = g.attributes;
    const smooth = new Map(), out = [];
    if (grow) for (let i = 0; i < position.count; i++) {
      const p = _v.fromBufferAttribute(position, i);
      const key = [p.x, p.y, p.z].map(x => Math.round(x * 1e5)).join(',');
      if (!smooth.has(key)) smooth.set(key, new THREE.Vector3());
      out[i] = smooth.get(key).add(_v.fromBufferAttribute(normal, i));
    }
    for (let k = 0; k < (g.index ? g.index.count : position.count); k++) {
      const i = g.index ? g.index.getX(k) : k;
      _v.fromBufferAttribute(position, i);
      if (grow) _v.addScaledVector(out[i].normalize(), grow * ink);
      pos.push(_v.x, _v.y, _v.z);
      nor.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      col.push(color.getX(i), color.getY(i), color.getZ(i));
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

const MAT = {
  body: new THREE.MeshLambertMaterial({ vertexColors: true, color: C(0xffffff).multiplyScalar(1.55) }),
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

// ---- People ---------------------------------------------------------------------------------
const sides = [-1, 1];
function face(x, y, z, size, mood, skin = P.skin) {
  const old = mood === 'elder' || mood === 'scholar',
    alarm = mood === 'alarm';
  const hair = old ? P.white : P.ink;
  const a = [
    loft(
      skin,
      10,
      [
        [-0.147, 0.047, 0.063, 0.028],
        [-0.097, 0.104, 0.106, 0.016],
        [0.014, 0.136, 0.133],
        [0.106, 0.116, 0.11],
        [0.147, 0.068, 0.077],
      ],
      0.32
    ),
    loft(hair, 9, [[-0.078, 0.115, 0.065, -0.05], [0.068, 0.145, 0.116, -0.029], [0.13, 0.105, 0.099, -0.02]], 0.28),
    stroke(old ? P.ochre2 : P.ochre, 0.012, [[0, 0.018, 0.13, 0.004], [0.002, -0.041, 0.15], [0.02, -0.043, 0.135, 0.002]], 0, 4),
  ];
  for (const s of sides) {
    a.push(oval(skin, s * 0.129, -0.023, 0.007, 0.026, 0.042, 0.024, 0, 5, 3));
    const eye = s * 0.054,
      h = mood === 'child' ? 0.022 : alarm ? 0.024 : 0.011;
    if (alarm) a.push(oval(P.white, eye, 0, 0.127, 0.043, 0.035, 0.012, 0, 6, 3));
    a.push(
      oval(P.ink, eye, 0.001, alarm ? 0.139 : 0.126, 0.016, h, 0.01, 0, 5, 3),
      mark(P.ink, [s * 0.028, 0.029, 0.139], [s * 0.107, mood === 'scholar' ? 0.046 : 0.023, 0.102], 0.008, 0.003),
      mark(
        hair,
        [s * 0.018, alarm ? 0.074 : 0.043, 0.139],
        [s * 0.096, alarm ? 0.019 : old ? 0.063 : mood === 'child' ? 0.032 : 0.052, 0.097],
        old ? 0.017 : 0.013,
        0.004
      )
    );
    if (old) a.push(mark(P.ochre, [s * 0.08, -0.021, 0.12], [s * 0.106, -0.046, 0.086], 0.004));
    if (old || mood === 'hero') {
      a.push(
        stroke(hair, 0.016, [[s * 0.004, -0.062, 0.142], [s * 0.063, -0.074, 0.135], [s * 0.105, -0.12, 0.127, 0.002]], 0, 4)
      );
    }
  }
  if (old) {
    const l = mood === 'elder' ? 0.416 : 0.327;
    a.push(
      loft(
        P.white,
        8,
        [
          [-l, 0.006, 0.009, 0.221, -0.056],
          [-0.235, 0.062, 0.046, 0.145],
          [-0.128, 0.099, 0.079, 0.077],
          [-0.084, 0.085, 0.045, 0.088],
        ],
        0.23
      ),
      mark(P.ink5, [0.043, -0.15, 0.16], [0.012, -l * 0.86, 0.204], 0.009),
      mark(P.ink5, [-0.051, -0.141, 0.155], [-0.064, -0.25, 0.188], 0.007),
      mark(P.white, [0.032, -0.191, 0.157], [0.025, -l * 0.941, 0.223], 0.031)
    );
  }
  if (alarm) a.push(oval(P.ink, 0, -0.086, 0.129, 0.036, 0.04, 0.014, 0));
  else if (mood === 'child')
    a.push(
      mark(P.ink, [-0.031, -0.069, 0.131], [0, -0.083, 0.131], 0.003, 0.006),
      mark(P.ink, [0, -0.083, 0.131], [0.03, -0.062, 0.13], 0.006, 0.003)
    );
  else a.push(mark(P.ink, [-0.031, -0.079, 0.128], [0.03, -0.076, 0.13], 0.005, 0.003));
  return place(a, x, y, z, size);
}

// Cut the hem on a bias and pinch alternating folds towards the sash.
function robe(color, profile, n = 12) {
  const part = loft(color, n, profile, 0.51, (p, a, i, j) => {
    const f = (i % 2 ? -0.065 : 0.045) / (j + 1);
    p[0] *= 1 + f;
    p[2] *= 1 + f;
    if (!j) p[1] += 0.026 * Math.sin(3 * a + 0.4) - 0.017 * Math.cos(a);
  });
  const shade = part.g.attributes.color;
  for (let i = 0; i < n * profile.length; i++) {
    const f = (i % 2 ? 0.69 : 1.13) * (i < n ? 0.84 : 1);
    shade.setXYZ(i, shade.getX(i) * f, shade.getY(i) * f, shade.getZ(i) * f);
  }
  return part;
}

function jacket(color, belt, trim, bend = 0) {
  return [
    robe(color, [
      [0.66, 0.267, 0.18, 0, 0, 0.73],
      [0.743, 0.244, 0.177],
      [0.99, 0.184, 0.143],
      [1.27, 0.226, 0.158, bend * 0.55],
      [1.405, 0.263, 0.154, bend],
      [1.49, 0.112, 0.099, bend],
    ]),
    loft(belt, 10, [[0.948, 0.214, 0.166], [1.043, 0.205, 0.162, 0.01]], 0.25),
    strip(trim, [
      [
        [-0.144, 1.456, 0.125 + bend],
        [-0.08, 1.49, 0.116 + bend],
      ],
      [
        [-0.105, 1.394, 0.158 + bend],
        [-0.031, 1.435, 0.172 + bend],
      ],
      [
        [-0.03, 1.279, 0.172 + bend * 0.57],
        [0.039, 1.318, 0.181 + bend * 0.7],
      ],
    ]),
    strip(trim, [
      [
        [0.089, 1.48, 0.114 + bend],
        [0.149, 1.456, 0.134 + bend],
      ],
      [
        [0.03, 1.418, 0.171 + bend],
        [0.094, 1.38, 0.162 + bend],
      ],
      [
        [-0.041, 1.295, 0.185 + bend * 0.62],
        [0.008, 1.237, 0.181 + bend * 0.47],
      ],
      [
        [-0.158, 1.069, 0.114],
        [-0.105, 1.043, 0.144],
      ],
    ]),
    mark(belt, [-0.096, 0.979, 0.165], [-0.193, 0.667, 0.142], 0.04, 0.019),
    mark(trim, [-0.08, 0.93, 0.164], [0.098, 0.694, 0.198], 0.012, 0.004),
    mark(P.ink3, [0.136, 0.695, 0.177], [0.112, 0.873, 0.147], 0.012),
    mark(P.ink3, [-0.128, 0.677, 0.176], [-0.11, 0.813, 0.148], 0.009),
    loft(P.skin, 7, [[1.412, 0.087, 0.078, bend], [1.577, 0.083, 0.08, bend + 0.018]], 0),
  ];
}

function legs(h, x, radius, color, amp) {
  const r = radius;
  const parts = [
    loft(
      color,
      6,
      [
        [-h * 0.9, r * 0.58, r * 0.68],
        [-h * 0.55, r * 0.75, r * 0.74, 0.016],
        [-h * 0.485, r * 1.04, r * 1.07, 0.012],
        [-h * 0.23, r * 1.14, r * 1.18],
        [0, r, r],
      ],
      0.41
    ),
    loft(
      P.ink2,
      6,
      [
        [-h, r * 0.88, r * 1.55, 0.61 * r],
        [-h + r * 0.43, r * 0.93, r * 1.68, 0.67 * r],
        [-h + r * 1.02, r * 0.73, r * 0.95, 0.18 * r],
      ],
      0.36
    ),
    ...sides.map((s) =>
      strip(
        s === 1 ? P.paper2 : P.ink5,
        [-1, 0, 1].map((t) => [-1, 1].map((k) => [t * r * 0.61, h * (-0.736 + 0.066 * t * s + 0.022 * k), r * (t ? 0.518 : 0.888)])),
        true
      )
    ),
  ];
  return {
    parts,
    pivots: [
      [-x, h, 0],
      [x, h, 0],
    ],
    amp,
  };
}

function arms(y, x, z, size, color, trim, amp, rest = -0.12) {
  const parts = [
    loft(
      color,
      6,
      [
        [-0.408, 0.11, 0.121, 0.04],
        [-0.352, 0.117, 0.126, 0.023],
        [-0.232, 0.086, 0.1, -0.006],
        [-0.08, 0.104, 0.111],
        [0.014, 0.068, 0.084],
      ],
      0.42
    ),
    loft(trim, 6, [[-0.414, 0.115, 0.127, 0.041], [-0.376, 0.119, 0.13, 0.03]], 0.17),
    loft(P.skin, 5, [[-0.534, 0.048, 0.059, 0.095], [-0.382, 0.064, 0.071, 0.046]], 0.23),
    oval(P.skin, 0, -0.557, 0.11, 0.061, 0.087, 0.061, 0.27, 6, 3),
    oval(P.skin, 0.027, -0.545, 0.158, 0.027, 0.049, 0.028, 0, 4, 2),
  ];
  return {
    parts: place(parts, 0, 0, 0, size),
    pivots: [
      [-x, y, z],
      [x, y, z],
    ],
    amp,
    rest,
  };
}

function earth(x, y, z, w, h, d, color = P.soil) {
  return loft(
    color,
    8,
    [
      [y, w, d, z, x, 0.65],
      [y + h * 0.62, w * 0.73, d * 0.76, z, x + w * 0.09],
      [y + h, w * 0.33, d * 0.41, z - d * 0.08, x - w * 0.12, 1.25],
    ],
    0.24,
    (p, a, i, j) => {
      if (j) p[1] += h * 0.09 * Math.sin(3 * a + j);
    }
  );
}

function hamper(x, y, z, r, h) {
  const parts = [
    loft(
      P.straw,
      9,
      [
        [0, r * 0.7, r * 0.7, 0, 0, 0.49],
        [h * 0.42, r * 0.84, r * 0.84],
        [h * 0.85, r, r, 0, 0, 0.74],
        [h, r, r, 0, 0, 1.22],
        [h * 0.98, r * 0.87, r * 0.87, 0, 0, 0.36],
        [h * 0.2, r * 0.64, r * 0.64, 0, 0, 0.48],
      ],
      0.37
    ),
  ];
  for (let i = 0; i < 9; i++) {
    const a = (TAU * i) / 9,
      pt = (b, k, v) => [r * k * Math.sin(b), h * v, r * k * Math.cos(b)];
    parts.push(
      strip(P.wood, [
        [pt(a - 0.048, 0.71, 0.02), pt(a + 0.048, 0.71, 0.02)],
        [pt(a - 0.048, 1.02, 0.91), pt(a + 0.048, 1.02, 0.91)],
      ])
    );
  }
  return place(parts, x, y, z);
}

function elder() {
  const hat = [
    loft(P.straw, 12, [[-0.015, 0.351, 0.344, 0, 0, 0.46], [0.008, 0.363, 0.35], [0.083, 0.192, 0.19], [0.142, 0.068, 0.07]], 0.45),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    hat.push(
      stroke(P.wood, 0.005, [[0.358 * Math.sin(a), 0.012, 0.349 * Math.cos(a)], [0.062 * Math.sin(a), 0.144, 0.062 * Math.cos(a), 0.001]], 0, 3)
    );
  }
  const body = [
    ...place(jacket(P.robe, P.woodDark, P.paper2, 0.198), 0, -0.022, 0, 0.91),
    ...face(0, 1.352, 0.238, 1.02, 'elder'),
    ...place(hat, 0, 1.46, 0.23, 1, 0, -0.055, -0.095),
    stroke(
      P.woodDark,
      0.026,
      [
        [0.285, 0, 0.33],
        [0.283, 0.86, 0.484],
        [0.34, 1.32, 0.51, 0.034],
        [0.38, 1.402, 0.5, 0.039],
        [0.413, 1.39, 0.487, 0.02],
      ],
      0.41,
      6
    ),
    ...hamper(-0.051, 0.734, 0.524, 0.223, 0.184),
    stroke(P.wood, 0.013, [[-0.278, 0.905, 0.49], [-0.252, 1.002, 0.49], [-0.1, 1.042, 0.49], [0.094, 1.024, 0.49], [0.172, 0.908, 0.49]], 0.15, 4),
  ];
  return {
    name: '愚公',
    outline: 0.025,
    body,
    legs: legs(0.63, 0.1, 0.091, P.ink3, 0.45),
    arms: arms(1.249, 0.257, 0.161, 0.81, P.cloth, P.ink3, 0.17, -0.62),
    load: [earth(-0.05, 0.88, 0.524, 0.195, 0.126, 0.18)],
  };
}

function farmer() {
  const load = [
    stroke(P.wood, 0.029, [[-0.873, 1.437, -0.091], [-0.45, 1.486, -0.099], [0, 1.512, -0.104], [0.42, 1.501, -0.1], [0.873, 1.446, -0.09]], 0.34, 6),
  ];
  for (const s of sides) {
    const x = s * 0.789;
    load.push(...hamper(x, 0.838, -0.063, 0.205, 0.218), earth(x, 1.031, -0.063, 0.18, 0.105, 0.178));
    for (const dx of sides)
      load.push(
        stroke(P.woodDark, 0.011, [[x + dx * 0.191, 1.04, -0.06], [x, 1.476, -0.09]], 0.12, 4)
      );
  }
  return {
    name: '子孙·机器人',
    outline: 0.025,
    body: [
      ...jacket(P.cloth, P.qing, P.ink3),
      ...face(0, 1.621, 0.032, 1, 'farmer'),
      loft(P.ink2, 10, [[1.674, 0.151, 0.146, 0.017], [1.756, 0.148, 0.141, 0, -0.019], [1.799, 0.091, 0.084, -0.012, -0.037]], 0.37),
      strip(
        P.qing,
        [
          [
            [-0.12, 1.681, 0.116],
            [-0.125, 1.71, 0.114],
          ],
          [
            [0, 1.694, 0.169],
            [0, 1.726, 0.166],
          ],
          [
            [0.117, 1.714, 0.118],
            [0.115, 1.733, 0.12],
          ],
        ],
        true
      ),
      oval(P.ink2, -0.132, 1.704, -0.082, 0.069, 0.051, 0.066),
      mark(P.ink2, [-0.16, 1.706, -0.09], [-0.254, 1.535, -0.118], 0.04, 0.016),
    ],
    legs: legs(0.769, 0.115, 0.097, P.ink3, 0.55),
    arms: arms(1.418, 0.255, 0, 1, P.cloth, P.qing, 0.4),
    load,
  };
}

function child() {
  const body = [
    ...place(jacket(P.ochre2, P.ink3, P.paper), 0, -0.02, 0, 0.522),
    ...face(0, 0.873, 0.03, 1.09, 'child'),
    loft(P.ink, 10, [[0.941, 0.164, 0.151, 0.031], [0.995, 0.135, 0.137, 0.022], [1.044, 0.065, 0.085, 0.018]], 0.33),
    ...hamper(0, 0.453, -0.183, 0.142, 0.32),
  ];
  for (const s of sides) {
    body.push(
      oval(P.ink, s * 0.139, 1.024, 0.007, 0.079, 0.085, 0.082, 0.34, 8, 5),
      mark(P.straw, [s * 0.086, 1.026, 0.093], [s * 0.148, 0.968, 0.085], 0.01, 0.016),
      mark(P.ink, [s * 0.071, 0.972, 0.164], [s * 0.119, 0.864, 0.14], 0.049),
      mark(P.ink, [s * 0.027, 0.97, 0.177], [s * 0.078, 0.924, 0.162], 0.032),
      stroke(P.woodDark, 0.014, [[s * 0.094, 0.68, -0.19], [s * 0.1, 0.747, 0], [s * 0.082, 0.656, 0.08], [s * 0.127, 0.496, 0.036]], 0, 4)
    );
  }
  return {
    name: '邻家小孩',
    outline: 0.02,
    body,
    legs: legs(0.41, 0.07, 0.059, P.paper2, 0.7),
    arms: arms(0.72, 0.153, 0, 0.559, P.ochre2, P.ink3, 0.65),
    load: [earth(0, 0.746, -0.18, 0.136, 0.091, 0.132)],
  };
}

// Paired dowels at each hinge, through-tenons, cut grain and a working side handle.
function automaton() {
  function link(l, r) {
    return [
      stroke(P.woodDark, r * 1.24, [[-r * 1.3, 0, 0], [r * 1.3, 0, 0]], 0.31, 8),
      stroke(P.straw, r * 0.53, [[-r * 1.47, 0, 0], [r * 1.47, 0, 0]], 0.17, 4),
      loft(P.ochre2, 6, [[-l, r * 0.64, r * 0.71], [-l * 0.74, r * 0.91, r * 0.95], [-0.07, r, r]], 0.45),
      mark(P.wood, [-0.02, -0.074, r], [0, -l * 0.86, r * 0.85], 0.008),
    ];
  }
  const body = [
    loft(P.wood, 8, [[0.764, 0.191, 0.119], [0.919, 0.22, 0.148], [1.026, 0.161, 0.13], [1.393, 0.308, 0.183], [1.542, 0.242, 0.16]], 0.45),
    plank(P.woodDark, 0, 1.457, 0, 0.68, 0.099, 0.134),
    plank(P.straw, 0, 1.016, 0, 0.401, 0.064, 0.308),
    stroke(P.woodDark, 0.08, [[0, 1.51, 0], [0, 1.711, 0]], 0.35),
    loft(P.ochre2, 8, [[1.642, 0.077, 0.091, 0.057], [1.739, 0.148, 0.143, 0.032], [1.938, 0.167, 0.167], [1.995, 0.105, 0.105]], 0.46),
    plank(P.woodDark, 0, 1.91, 0.155, 0.327, 0.04, 0.04),
    plank(P.woodDark, 0, 1.987, 0, 0.377, 0.033, 0.252),
    plank(P.gold, 0, 2.032, 0, 0.078, 0.063, 0.072),
    plank(P.ink, 0, 1.737, 0.174, 0.126, 0.019, 0.011, 0),
    plank(P.gold, 0, 1.829, 0.183, 0.031, 0.103, 0.041),
    primitive(new THREE.TorusGeometry(0.154, 0.026, 4, 12).translate(0, 1.269, 0.192), P.straw, 0.22),
    stroke(P.woodDark, 0.045, [[0, 1.269, 0.115], [0, 1.269, 0.249]], 0.12, 7),
    stroke(P.gold, 0.023, [[0, 1.269, 0.233], [0.128, 1.182, 0.237], [0.128, 1.182, 0.319]], 0.19),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    body.push(plank(P.gold, Math.sin(a) * 0.182, 1.269 + Math.cos(a) * 0.182, 0.171, 0.052, 0.055, 0.04, 0.18, -a));
    if (i < 4) body.push(plank(P.straw, 0, 1.269, 0.175, 0.017, 0.31, 0.031, 0, a));
  }
  for (const s of sides) {
    body.push(
      oval(P.ink, s * 0.073, 1.851, 0.165, 0.033, 0.033, 0.014, 0, 6, 3),
      oval(P.straw, s * 0.073, 1.851, 0.18, 0.01, 0.01, 0.006, 0, 4, 3),
      plank(P.woodDark, s * 0.17, 1.834, 0, 0.043, 0.119, 0.079),
      plank(P.gold, s * 0.215, 1.408, 0.123, 0.058, 0.071, 0.046),
      mark(P.woodDark, [0.098 * s, 1.968, 0.096], [0.056 * s, 1.745, 0.164], 0.008),
      mark(P.ochre2, [0.223 * s, 1.379, 0.119], [0.134 * s, 1.104, 0.119], 0.014)
    );
  }
  const load = [plank(P.woodDark, 0, 1.071, -0.41, 0.599, 0.084, 0.48), earth(0, 1.11, -0.427, 0.302, 0.423, 0.29)];
  for (const s of sides)
    load.push(plank(P.wood, s * 0.214, 1.37, -0.246, 0.072, 0.71, 0.092), plank(P.ochre2, s * 0.272, 1.233, -0.412, 0.043, 0.099, 0.45));
  load.push(plank(P.wood, 0, 1.24, -0.634, 0.593, 0.101, 0.053));
  return {
    name: '偃师机关人',
    outline: 0.03,
    body,
    load,
    legs: {
      pivots: [
        [-0.133, 0.847, 0],
        [0.133, 0.847, 0],
      ],
      amp: 0.4,
      parts: [
        ...link(0.402, 0.074),
        ...place(link(0.39, 0.068), 0, -0.409, 0),
        loft(P.woodDark, 6, [[-0.847, 0.096, 0.159, 0.061], [-0.78, 0.092, 0.164, 0.054], [-0.733, 0.064, 0.084]], 0.26),
      ],
    },
    arms: {
      pivots: [
        [-0.336, 1.457, 0],
        [0.336, 1.457, 0],
      ],
      amp: 0.3,
      parts: [
        ...link(0.314, 0.064),
        ...place(link(0.265, 0.063), 0, -0.317, 0, 1, 0, -0.31),
        ...sides.map((s) => plank(P.woodDark, 0.032 * s, -0.616, 0.098, 0.047, 0.14, 0.082, 0.26, s * 0.12)),
      ],
    },
  };
}

// Crags with shifted summits, broken planes and trailing dark fissures.
function crag(x, y, z, w, h, d, color = P.ink4, seed = 1) {
  const rand = artRng(seed),
    n = 9;
  const section = Array.from({ length: n }, (_, i) => {
    const a = (i * TAU) / n,
      r = 0.87 + rand() * 0.22;
    return [r * Math.sin(a), r * Math.cos(a)];
  });
  const rows = [
    [0, 1, 0],
    [0.36, 0.966, 0.016],
    [0.81, 0.657, -0.17],
    [0.991, 0.355, -0.134],
  ].map(([v, k, l], j) =>
    section.map(([u, b]) => [x + w * (u * k + l), y + h * (v + (j ? (rand() - 0.5) * (j === 3 ? 0.055 : 0.212) : 0)), z + d * b * k])
  );
  const parts = [surface(rows, color, 0.49, true, true, [0.42, 0.77, 1.08, 1.33])];
  for (const i of [0, 2, 4, 7]) {
    const point = (j, f) =>
      vec(rows[j][i])
        .lerp(vec(rows[j][(i + 1) % n]), f)
        .toArray();
    const pairs = [
      [0, 0.006],
      [1, 0.105],
      [2, 0.05],
      [3, 0.009],
    ].map(([j, b]) => [point(j, -0.016), point(j, b)]);
    // Ink follows the creases, with shorter, fading striations between them.
    const crease = surface(pairs, P.ink2, 0, false, false);
    crease.g.translate(-x, -y, -z).scale(1.014, 1, 1.014).translate(x, y, z);
    parts.push(crease);
    const line = surface(
      [1, 2, 3].map((j) => [point(j, 0.254), point(j, j === 2 ? 0.308 : 0.259)]),
      P.ink3,
      0,
      false,
      false
    );
    line.g.translate(-x, -y, -z).scale(1.035, 1.012, 1.035).translate(x, y, z);
    parts.push(line);
  }
  return parts;
}

function greatTurtle() {
  const body = [
    loft(P.ink2, 14, [[0.11, 1.09, 1.5], [0.55, 1.912, 2.293], [0.874, 2, 2.394], [1.51, 1.536, 1.842], [1.939, 0.661, 0.797]], 0.54),
    loft(P.straw, 14, [[0.67, 1.944, 2.37], [0.78, 2.035, 2.46], [0.881, 2.008, 2.422]], 0.31),
    stroke(P.qing, 0.38, [[0, 0.674, 1.64, 0.515], [0, 0.713, 2.46], [0, 1.089, 2.918, 0.346]], 0.41, 8),
    oval(P.qing2, 0, 1.206, 3.085, 0.494, 0.424, 0.592, 0.48, 10, 5),
    oval(P.paper2, 0, 1.033, 3.297, 0.417, 0.182, 0.419, 0.3, 8, 4),
    stroke(P.qing, 0.245, [[0, 0.51, -1.97], [0, 0.452, -2.473], [0.163, 0.616, -2.955, 0.024]], 0.4),
  ];
  // Inset scutes with dark gutters, not a second spherical shell.
  for (const [count, y0, y1, r0, r1, shift] of [
    [12, 0.891, 1.503, 2.053, 1.573, 0],
    [8, 1.52, 1.918, 1.632, 0.789, 0.22],
  ]) {
    for (let i = 0; i < count; i++) {
      const a = (TAU * i) / count + shift;
      const rows = [
        [y0, r0, 0.69],
        [(y0 + y1) / 2, (r0 + r1) * 0.526, 0.965],
        [y1, r1, 0.68],
      ].map(([y, r, k]) =>
        [-1, 0, 1].map((s) => [r * Math.sin(a + (s * k * Math.PI) / count), y, 1.2 * r * Math.cos(a + (s * k * Math.PI) / count)])
      );
      body.push(surface(rows, i % 3 ? P.qing : P.ink4, 0, false, false, [0.6, 1, 1.3]));
    }
  }
  for (const s of sides) {
    body.push(
      oval(P.straw, s * 0.318, 1.336, 3.484, 0.111, 0.111, 0.083, 0.17),
      oval(P.ink, s * 0.329, 1.345, 3.535, 0.071, 0.077, 0.062, 0, 6, 3),
      stroke(P.ink2, 0.025, [[0, 1.133, 3.698], [s * 0.24, 1.121, 3.633], [s * 0.389, 1.169, 3.452, 0.009]], 0, 4),
      stroke(P.qing, 0.057, [[s * 0.106, 1.491, 3.476], [s * 0.312, 1.486, 3.413], [s * 0.485, 1.42, 3.131, 0.021]], 0.22)
    );
  }
  function fin(front) {
    const k = front ? 1 : -0.76;
    return [
      loft(
        P.qing2,
        8,
        [
          [-0.704, 0.081, 0.127, k * 1.412],
          [-0.61, 0.303, 0.471, k * 0.981],
          [-0.341, 0.389, 0.408, k * 0.46],
          [0, 0.218, 0.388],
        ],
        0.46
      ),
    ];
  }
  const load = [
    ...crag(0, 1.62, 0, 1.458, 1.865, 1.42, P.soilDry, 3),
    ...crag(0.534, 1.741, 0.51, 0.851, 1.123, 0.852, P.ink4, 8),
    ...crag(-0.376, 2.795, -0.107, 0.551, 1.219, 0.586, P.soil, 6),
    stroke(P.woodDark, 0.063, [[-0.4, 3.86, 0], [-0.362, 4.233, 0], [-0.169, 4.475, 0, 0.031]], 0.3),
    oval(P.pine, -0.537, 4.258, 0.016, 0.399, 0.112, 0.244),
    oval(P.pine, -0.117, 4.478, 0, 0.334, 0.121, 0.213),
    stroke(P.ink2, 0.043, [[-0.392, 4.071, 0], [-0.139, 4.087, 0.03], [0.082, 4.18, 0, 0.022]], 0.29, 4),
    oval(P.pine, 0.13, 4.19, 0.044, 0.229, 0.089, 0.182, 0.27, 6, 3),
  ];
  return {
    name: '巨鳌',
    outline: 0.06,
    body,
    load,
    legs: {
      parts: fin(true),
      pivots: [
        [-1.845, 0.704, 1.101],
        [1.845, 0.704, 1.101],
      ],
      amp: 0.35,
    },
    arms: {
      parts: fin(false),
      pivots: [
        [-1.699, 0.704, -1.382],
        [1.699, 0.704, -1.382],
      ],
      amp: 0.35,
    },
  };
}

function strongman() {
  const body = [
    robe(P.ochre, [
      [0.528, 0.374, 0.286],
      [0.791, 0.318, 0.244],
      [1.106, 0.227, 0.199],
    ]),
    loft(
      P.ochre2,
      12,
      [
        [1.014, 0.209, 0.183],
        [1.264, 0.247, 0.206],
        [1.569, 0.369, 0.256],
        [1.684, 0.369, 0.204],
        [1.77, 0.137, 0.14],
        [1.866, 0.111, 0.108],
      ],
      0.46
    ),
    loft(P.ink2, 10, [[1.018, 0.259, 0.235], [1.168, 0.254, 0.226]], 0.32),
    ...face(0, 1.914, 0.045, 1.118, 'hero'),
    oval(P.ink, 0, 2.057, -0.018, 0.122, 0.119, 0.106),
    stroke(P.straw, 0.016, [[-0.187, 2.095, 0], [0.18, 2.042, 0]], 0.21),
    strip(P.ink3, [
      [
        [-0.366, 1.681, 0.115],
        [-0.214, 1.737, 0.143],
      ],
      [
        [-0.103, 1.439, 0.249],
        [0.06, 1.559, 0.261],
      ],
      [
        [0.147, 1.156, 0.178],
        [0.214, 1.203, 0.148],
      ],
    ]),
  ];
  for (const s of sides)
    body.push(
      mark(P.woodDark, [s * 0.22, 0.557, 0.236], [s * 0.142, 0.886, 0.205], 0.028),
      mark(P.straw, [s * 0.202, 0.568, 0.248], [s * 0.25, 0.587, 0.232], 0.021, 0.023),
      mark(P.ink, [s * 0.049, 1.915, 0.185], [s * 0.119, 1.954, 0.148], 0.016, 0.004)
    );
  const parts = [
    loft(
      P.ochre2,
      8,
      [
        [-0.808, 0.082, 0.093, 0.283],
        [-0.67, 0.109, 0.124, 0.158],
        [-0.47, 0.144, 0.131, 0.043],
        [-0.367, 0.101, 0.111],
        [-0.223, 0.149, 0.152],
        [0, 0.166, 0.151],
        [0.099, 0.074, 0.084],
      ],
      0.4
    ),
    loft(P.ink3, 7, [[-0.712, 0.116, 0.135, 0.196], [-0.579, 0.144, 0.141, 0.11]], 0.26),
    oval(P.skin, 0, -0.818, 0.304, 0.112, 0.124, 0.109),
  ];
  return {
    name: '龙伯国巨人',
    outline: 0.025,
    body,
    legs: legs(0.752, 0.166, 0.126, P.ink3, 0.48),
    arms: {
      parts,
      pivots: [
        [-0.366, 1.64, 0],
        [0.366, 1.64, 0],
      ],
      amp: 0.117,
      rest: -0.626,
    },
    load: [...crag(0, 1.022, 0.642, 0.488, 0.561, 0.422, P.ink4, 13), ...crag(0.147, 1.321, 0.6, 0.314, 0.31, 0.319, P.stone, 4)],
  };
}

function scholar() {
  const body = [
    ...crag(0, 0, -0.143, 0.464, 0.499, 0.412, P.ink4, 31),
    ...place(jacket(P.cloth, P.ink3, P.qing), 0, -0.43, -0.063, 1, 0, -0.055),
    robe(P.robe, [
      [0.064, 0.289, 0.169, 0.436],
      [0.45, 0.235, 0.171, 0.406],
      [0.513, 0.273, 0.391, 0.183],
      [0.635, 0.234, 0.325, 0.169],
    ]),
    ...place(face(0, 0, 0, 1.05, 'scholar'), 0, 1.193, -0.091, 1, -0.274, -0.135),
    loft(P.ink, 9, [[1.274, 0.158, 0.144, -0.11], [1.376, 0.126, 0.119, -0.134], [1.561, 0.147, 0.112, -0.18]], 0.43),
    plank(P.ink, 0, 1.567, -0.168, 0.384, 0.032, 0.194),
    loft(P.gold, 10, [[1.319, 0.152, 0.142, -0.12], [1.339, 0.15, 0.139, -0.12]], 0),
    stroke(
      P.wood,
      0.02,
      [
        [0.289, 0.554, -0.067],
        [0.304, 0.866, 0.298],
        [0.353, 1.591, 1.325, 0.016],
        [0.368, 1.855, 1.926, 0.012],
        [0.373, 1.905, 2.105, 0.006],
      ],
      0.25
    ),
    stroke(P.ink3, 0.004, [[0.373, 1.905, 2.105], [0.373, 0.072, 2.11]], 0, 3),
    oval(P.straw, 0.373, 0.264, 2.11, 0.021, 0.055, 0.021, 0),
  ];
  for (const s of sides) {
    body.push(
      oval(P.ink2, 0.144 * s, 0.058, 0.507, 0.109, 0.057, 0.175),
      loft(
        P.cloth,
        9,
        [
          [0.458, 0.112, 0.153, 0.209, s * 0.291],
          [0.574, 0.146, 0.199, 0.161, s * 0.314],
          [0.823, 0.117, 0.218, 0.113, s * 0.282],
          [0.997, 0.099, 0.13, -0.061, s * 0.22],
        ],
        0.41
      ),
      loft(P.qing, 8, [[0.509, 0.148, 0.19, 0.182, s * 0.31], [0.557, 0.15, 0.197, 0.169, s * 0.314]], 0.14),
      oval(P.skin, s * 0.291, 0.788, 0.282, 0.072, 0.065, 0.081),
      mark(P.ink3, [s * 0.102, 0.492, 0.573], [s * 0.18, 0.124, 0.559], 0.018)
    );
  }
  return { name: '河曲智叟', outline: 0.025, body };
}

function snakeGod() {
  const body = [
    robe(P.verm2, [
      [0.041, 0.389, 0.311, 0, 0, 0.59],
      [0.197, 0.341, 0.267],
      [0.551, 0.249, 0.217],
      [0.943, 0.207, 0.161],
    ]),
    robe(P.verm, [
      [0.789, 0.256, 0.21],
      [0.975, 0.203, 0.169],
      [1.366, 0.318, 0.192],
      [1.486, 0.204, 0.149],
      [1.578, 0.118, 0.114],
    ]),
    loft(P.ink2, 10, [[0.864, 0.251, 0.208], [0.978, 0.221, 0.187]], 0.25),
    oval(P.gold, 0, 0.919, 0.211, 0.083, 0.067, 0.031, 0),
    ...face(0, 1.697, 0.032, 1.18, 'alarm', P.verm),
    stroke(P.ink, 0.114, [[0, 1.781, 0], [0.026, 1.942, 0, 0.092], [-0.012, 2.074, 0, 0.058], [0.042, 2.186, 0, 0.003]], 0.27),
  ];
  for (const s of sides) {
    body.push(
      stroke(P.ink, 0.073, [[s * 0.092, 1.758, 0], [s * 0.172, 1.921, 0], [s * 0.149, 2.063, 0, 0.005]], 0.28),
      mark(P.straw, [s * 0.165, 1.495, 0.166], [0, 1.145, 0.23], 0.027, 0.013),
      mark(P.verm, [s * 0.09, 0.866, 0.188], [s * 0.275, 0.111, 0.237], 0.044, 0.006),
      strip(P.straw, [
        [
          [s * 0.018, 0.216, 0.294],
          [s * 0.017, 0.239, 0.293],
        ],
        [
          [s * 0.147, 0.291, 0.252],
          [s * 0.149, 0.324, 0.249],
        ],
        [
          [s * 0.213, 0.253, 0.212],
          [s * 0.218, 0.279, 0.208],
        ],
        [
          [s * 0.17, 0.187, 0.264],
          [s * 0.16, 0.207, 0.267],
        ],
        [
          [s * 0.129, 0.227, 0.279],
          [s * 0.128, 0.233, 0.278],
        ],
      ]),
      mark(P.ink, [s * 0.042, 1.581, 0.186], [s * 0.183, 1.497, 0.16], 0.039),
      mark(P.gold, [s * 0.101, 1.799, 0.176], [s * 0.204, 1.985, 0.084], 0.023, 0.005),
      loft(
        P.verm,
        7,
        [
          [0.984, 0.065, 0.09, 0, s * 0.476],
          [1.158, 0.156, 0.147, 0, s * 0.431],
          [1.383, 0.218, 0.163, 0, s * 0.343],
          [1.584, 0.071, 0.107, 0.067, s * 0.576],
        ],
        0.41
      ),
      stroke(P.gold, 0.081, [[s * 0.509, 1.452, 0.06], [s * 0.572, 1.539, 0.066]], 0.26),
      oval(P.verm, s * 0.613, 1.575, 0.074, 0.094, 0.109, 0.085),
      stroke(
        P.pine,
        0.047,
        [
          [s * 0.744, 1.15, 0, 0.006],
          [s * 0.773, 1.259, 0.044, 0.031],
          [s * 0.636, 1.348, 0.082],
          [s * 0.58, 1.466, 0.104],
          [s * 0.649, 1.607, 0.118],
          [s * 0.788, 1.744, 0.078],
          [s * 0.803, 1.89, 0.041],
          [s * 0.708, 1.969, 0.046],
          [s * 0.586, 1.934, 0.07, 0.036],
          [s * 0.536, 1.854, 0.082, 0.031],
        ],
        0.26
      ),
      oval(P.pine, s * 0.527, 1.829, 0.105, 0.061, 0.083, 0.059, 0.22, 6, 3),
      oval(P.straw, s * 0.51, 1.85, 0.16, 0.016, 0.016, 0.013, 0, 4, 3),
      mark(P.ink, [s * 0.526, 1.752, 0.123], [s * 0.443, 1.684, 0.13], 0.009)
    );
  }
  return { name: '操蛇之神', outline: 0.03, body };
}

function celestial() {
  const body = [
    robe(P.qing, [
      [0.479, 0.409, 0.269, 0, 0, 0.55],
      [0.571, 0.398, 0.27],
      [1.207, 0.278, 0.234],
      [1.631, 0.351, 0.217],
      [1.901, 0.403, 0.224],
      [2.027, 0.13, 0.125],
    ]),
    loft(P.gold, 10, [[1.259, 0.301, 0.251], [1.37, 0.328, 0.263], [1.754, 0.404, 0.265], [1.863, 0.379, 0.249], [1.945, 0.164, 0.209]], 0.32),
    ...face(0, 2.124, 0.021, 1.19, 'hero'),
    loft(P.gold, 10, [[2.186, 0.199, 0.189], [2.302, 0.182, 0.172], [2.423, 0.081, 0.102]], 0.4),
    stroke(P.ink, 0.067, [[0, 2.355, 0], [0, 2.566, -0.089], [0, 2.655, -0.318, 0.056], [0, 2.587, -0.531, 0.003]], 0.24),
    primitive(new THREE.TorusGeometry(0.427, 0.022, 3, 20).translate(0, 2.238, -0.244), P.straw, 0.17),
    oval(P.qing, 0, 1.603, 0.254, 0.149, 0.157, 0.041, 0.21, 8, 4),
    oval(P.straw, 0, 1.603, 0.3, 0.084, 0.089, 0.022, 0),
    strip(P.paper, [
      [
        [-0.069, 1.322, 0.271],
        [0.069, 1.322, 0.271],
      ],
      [
        [-0.112, 0.651, 0.287],
        [0.112, 0.651, 0.287],
      ],
      [
        [0, 0.432, 0.302],
        [0.022, 0.432, 0.302],
      ],
    ]),
  ];
  for (const s of sides)
    body.push(
      loft(
        P.qing,
        8,
        [
          [1.647, 0.155, 0.173, 0, s * 0.459],
          [1.784, 0.197, 0.209, 0, s * 0.453],
          [1.94, 0.154, 0.152, 0, s * 0.406],
          [2.121, 0.021, 0.052, 0, s * 0.599],
        ],
        0.41
      ),
      stroke(P.straw, 0.024, [[s * 0.293, 1.762, 0.176], [s * 0.459, 1.809, 0.211], [s * 0.629, 1.955, 0.079, 0.008]], 0.21),
      stroke(P.ink3, 0.115, [[s * 0.453, 1.747, 0.011], [s * 0.533, 1.395, 0.061], [s * 0.524, 1.133, 0.274, 0.074]], 0.32, 7),
      stroke(P.gold, 0.121, [[s * 0.533, 1.407, 0.065], [s * 0.532, 1.237, 0.222, 0.107]], 0.29, 7),
      oval(P.skin, s * 0.537, 1.104, 0.279, 0.085, 0.107, 0.095),
      strip(P.white, [
        [
          [s * 0.312, 1.935, -0.124],
          [s * 0.404, 1.919, -0.134],
        ],
        [
          [s * 0.53, 1.644, -0.427],
          [s * 0.668, 1.732, -0.434],
        ],
        [
          [s * 0.354, 1.204, -0.538],
          [s * 0.506, 1.247, -0.551],
        ],
        [
          [s * 0.553, 0.94, -0.65],
          [s * 0.689, 1.032, -0.61],
        ],
        [
          [s * 0.655, 0.718, -0.624],
          [s * 0.663, 0.724, -0.625],
        ],
      ]),
      stroke(
        P.gold,
        0.011,
        [
          [s * 0.404, 1.919, -0.134],
          [s * 0.668, 1.732, -0.434],
          [s * 0.506, 1.247, -0.551],
          [s * 0.689, 1.032, -0.61],
          [s * 0.663, 0.724, -0.625, 0.002],
        ],
        0,
        3
      ),
      mark(P.straw, [s * 0.033, 2.207, 0.226], [s * 0.177, 2.402, 0.077], 0.035, 0.004),
      mark(P.ink2, [s * 0.184, 1.776, 0.25], [s * 0.304, 1.852, 0.207], 0.024, 0.011),
      mark(P.straw, [s * 0.057, 1.348, 0.277], [s * 0.237, 1.487, 0.245], 0.014, 0.005),
      mark(P.gold, [s * 0.203, 1.204, 0.19], [s * 0.283, 0.535, 0.231], 0.022, 0.01)
    );
  return { name: '夸娥氏之子', outline: 0.03, body, legs: legs(0.689, 0.168, 0.131, P.ink3, 0.35) };
}

function sampan() {
  const body = [];
  // Stations run stern to bow, curled up at both ends. The gunwale folds back into the hold.
  const stations = [
    [-1.35, 0.181, 0.126],
    [-1.14, 0.357, 0.061],
    [-0.68, 0.443, 0.005],
    [0.31, 0.468, 0],
    [0.981, 0.391, 0.046],
    [1.51, 0.216, 0.16],
    [1.86, 0.039, 0.287],
  ];
  const hull = stations.map(([z, w, h]) => [
    [-w * 0.64, h, z],
    [w * 0.64, h, z],
    [w, 0.304 + h, z],
    [w * 0.915, 0.308 + h, z],
    [w * 0.69, 0.104 + h, z],
    [-w * 0.69, 0.104 + h, z],
    [-w * 0.915, 0.308 + h, z],
    [-w, 0.304 + h, z],
  ]);
  body.push(surface(hull, P.wood, 0.41));
  for (const s of sides) {
    for (const k of [0.36, 0.68, 1])
      body.push(
        stroke(
          k === 1 ? P.ochre2 : P.woodDark,
          k === 1 ? 0.028 : 0.012,
          stations.map(([z, w, h]) => [s * w * (0.645 + 0.36 * k), h + 0.301 * k, z]),
          0.16,
          4
        )
      );
    body.push(
      stroke(P.woodDark, 0.032, [[s * 0.319, 0.282, -0.299], [s * 0.419, 0.39, -0.278]], 0.26)
    );
  }
  for (const z of [-0.97, -0.66, -0.35, -0.14, 0.94]) body.push(plank(P.ochre2, 0, 0.239, z, 0.728, 0.042, 0.104));
  const arch = (z, r) =>
    Array.from({ length: 13 }, (_, i) => [r * Math.cos((i * Math.PI) / 12), 0.299 + 0.524 * Math.sin((i * Math.PI) / 12), z]);
  const front = arch(-0.258, 0.408);
  body.push(
    strip(P.straw, arch(-0.952, 0.408).map((p, i) => [p, front[i]]))
  );
  for (let i = 1; i < 12; i++) body.push(stroke(P.wood, 0.007, [arch(-0.95, 0.413)[i], arch(-0.259, 0.413)[i]], 0, 3));
  for (const z of [-0.956, -0.732, -0.484, -0.254]) body.push(stroke(P.woodDark, 0.021, arch(z, 0.41), 0.21, 4));
  return {
    name: '运土小船',
    outline: 0.03,
    body,
    load: [earth(0, 0.144, 0.357, 0.371, 0.367, 0.611, P.soilDry), earth(0.094, 0.286, 0.526, 0.242, 0.261, 0.373)],
  };
}
const KINDS = {
  yugong: elder(),
  son: farmer(),
  kid: child(),
  bot: automaton(),
  turtle: greatTurtle(),
  giant: strongman(),
  zhisou: scholar(),
  god: snakeGod(),
  kuae: celestial(),
  boat: sampan(),
};

// ---- Village and shore -----------------------------------------------------------------------
function pine(h) {
  // Keep the original nine draws per tree so the positions of the roadside rocks stay stable.
  const lean = (arand() - 0.5) * 0.441,
    spread = 0.943 + 0.128 * arand(),
    z = arand() * 0.23;
  const twist = arand() * 0.3,
    rand = artRng(Math.floor(arand() * 1e6));
  const drift = Array.from({ length: 4 }, () => (arand() - 0.5) * 0.14);
  const parts = [
    stroke(
      P.woodDark,
      0.117,
      [
        [0, 0, 0, 0.242],
        [-0.124, 0.619, 0.052, 0.173],
        [0.15, 1.55, 0, 0.133],
        [lean - 0.209, 2.27, -0.086],
        [lean + 0.19, 3.141, 0.122, 0.093],
        [lean + 0.097, 3.53, 0.091, 0.059],
        [lean + 0.384, 3.952, 0, 0.026],
      ],
      0.43,
      6
    ),
  ];
  // Alternating limbs split into scalloped fans. A dark underside joins the foliage to the twigs.
  for (const [x, y, b, w, tx, ty] of [
    [-1.049, 1.895, 0.218, 0.682, 0.124, 1.331],
    [0.874, 2.242, -0.439, 0.756, -0.088, 1.979],
    [-0.421, 2.462, -0.761, 0.516, -0.099, 2.122],
    [-0.817, 2.963, 0.462, 0.665, -0.112, 2.452],
    [0.852, 3.384, 0.417, 0.568, 0.093, 2.941],
    [-0.274, 3.677, -0.093, 0.581, 0.146, 3.237],
    [0.298, 4.061, -0.04, 0.687, 0.179, 3.443],
  ]) {
    const cx = x * spread + lean * 0.42,
      cz = b + z - 0.11 + drift[Math.floor(y) - 1];
    parts.push(
      stroke(P.ink2, 0.064, [[tx + lean * 0.49, ty, 0], [cx * 0.78, y - 0.311, cz * 0.59, 0.051], [cx, y, cz, 0.023]], 0.35, 4)
    );
    const ring = Array.from({ length: 12 }, (_, i) => {
      const a = (i * TAU) / 12 + twist,
        r = w * (i % 2 ? 0.736 : 1.09) * (0.84 + rand() * 0.35);
      return [cx + r * Math.sin(a), y + rand() * 0.121 - 0.099, cz + r * Math.cos(a) * 0.846];
    });
    const tip = [cx - 0.104, y + 0.231, cz + 0.031],
      base = [cx + 0.031, y - 0.168, cz];
    for (let i = 0; i < 12; i += 3) {
      const p = ring[i],
        q = ring[(i + 1) % 12];
      const brush = [p[0] * 0.58 + q[0] * 0.42, p[1] + 0.14, p[2] * 0.58 + q[2] * 0.42];
      parts.push(
        strip(P.pine, [
          [p, q],
          [brush, [brush[0] + 0.037, brush[1] + 0.019, brush[2]]],
        ])
      );
    }
    // A pair of fans avoids extra rings around the ragged edge.
    for (const [p, c] of [
      [tip, P.pine],
      [base, P.ink2],
    ]) {
      const geo = new THREE.BufferGeometry().setFromPoints([p, ...ring].map(vec));
      const ids = [];
      for (let i = 1; i <= 12; i++) {
        const j = (i % 12) + 1;
        ids.push(0, p === tip ? i : j, p === tip ? j : i);
      }
      geo.setIndex(ids);
      geo.computeVertexNormals();
      parts.push(primitive(geo, c, 0.24));
    }
  }
  for (const { g } of parts) g.scale(0.942, 1, 1.025);
  return makeProp(place(parts, 0, 0, 0, h), 0.05 * h);
}

function roadsideRock(r) {
  // The old placement reserved a rotated volume for each stone. Measure that
  // footprint only, then fit both outcrops to it. The reference never enters a mesh.
  const a = arand(),
    b = arand(),
    c = arand(),
    height = 0.6 + arand() * 0.4;
  const ref = new THREE.IcosahedronGeometry(r, 0);
  ref
    .scale(1, height, 1)
    .applyQuaternion(_q.setFromEuler(_e.set(a, b, c)))
    .translate(0, r * 0.4, 0);
  ref.computeBoundingBox();
  const target = ref.boundingBox;
  ref.dispose();
  const seed = Math.floor(a * 1e6);
  const parts = [...crag(0, 0, 0, 0.91, 1.51, 0.874, P.ink4, seed), ...crag(0.565, 0.184, 0.335, 0.402, 0.748, 0.447, P.ink3, seed + 7)];
  place(parts, 0, 0, 0, 1, b * TAU, c * 0.118);
  const box = new THREE.Box3();
  for (const { g } of parts) {
    g.computeBoundingBox();
    box.union(g.boundingBox);
  }
  const f = target.getSize(new THREE.Vector3()).divide(box.getSize(new THREE.Vector3()));
  const offset = target.min.clone().sub(box.min.multiply(f));
  for (const { g } of parts) g.scale(f.x, f.y, f.z).translate(offset.x, offset.y, offset.z);
  return makeProp(parts, 0.04 * r + 0.02);
}

function dwelling(small) {
  const parts = [
    plank(P.cloth, 0, 1.268, 0, 4.918, 2.531, 3.34),
    plank(P.ink4, 0, 0.254, 0, 5.011, 0.485, 3.456),
    plank(P.woodDark, 0, 2.296, 0, 5.283, 0.188, 3.571),
    plank(P.ink2, 0.738, 1.081, 1.755, 1.021, 2.127, 0.109),
    plank(P.woodDark, 0.738, 2.073, 1.867, 1.483, 0.114, 0.129),
    plank(P.wood, 0.393, 0.994, 1.831, 0.307, 1.977, 0.078),
    plank(P.ink3, 0.734, 0.104, 1.879, 1.44, 0.208, 0.521),
    plank(P.woodDark, -1.177, 1.428, 1.731, 1.324, 1.051, 0.1),
    plank(P.paper2, -1.177, 1.428, 1.79, 1.196, 0.874, 0.034, 0),
  ];
  for (let i = 0; i < 5; i++) parts.push(plank(P.wood, -1.683 + i * 0.253, 1.428, 1.818, 0.048, 0.919, 0.039, 0.1));
  for (const y of [1.211, 1.625]) parts.push(plank(P.wood, -1.177, y, 1.82, 1.253, 0.053, 0.06, 0.1));
  const rand = artRng(164);
  for (const s of sides) {
    for (const k of sides)
      parts.push(
        stroke(P.woodDark, 0.104, [[s * 2.417, 0, k * 1.663], [s * 2.415, 2.58, k * 1.673]], 0.44, 6)
      );
    parts.push(
      plank(P.woodDark, 0.745 + s * 0.539, 1.032, 1.823, 0.107, 2.066, 0.147),
      plank(P.wood, s * 2.512, 2.435, 0, 0.204, 0.15, 3.99),
      strip(P.paper2, [
        [
          [s * 2.443, 2.437, -1.717],
          [s * 2.443, 2.437, 1.717],
        ],
        [
          [s * 2.443, 4.013, -0.045],
          [s * 2.443, 4.013, 0.045],
        ],
      ])
    );
    const eave = (x, t) => [x, 4.241 - 2.498 * t + 0.713 * t * t + 0.221 * (x / 3) ** 4, s * 2.041 * t];
    const rows = [-3, -2.52, -1.53, 0, 1.53, 2.52, 3].map((x) => {
      const top = [0, 0.51, 1].map((t) => eave(x, t));
      return [
        ...top,
        ...top
          .slice()
          .reverse()
          .map(([a, b, c]) => [a, b - 0.248, c]),
      ];
    });
    if (s < 0) rows.reverse();
    parts.push(surface(rows, small ? P.ink3 : P.wood, 0.52));
    for (let i = 0; i < 48; i++) {
      const x = -2.947 + i * 0.124,
        t = 0.65 + 0.309 * rand();
      const pt = (v, dx, dy) => {
        const p = eave(x + dx, v);
        p[1] += dy;
        return p;
      };
      parts.push(
        strip(i % 3 === 0 ? P.woodDark : P.ochre2, [
          [pt(t, -0.034, 0.061), pt(t, 0.018, 0.062)],
          [pt(1, -0.045, 0.036), pt(1, 0.061, 0.034)],
          [pt(1.024, -0.015, -0.147 - rand() * 0.221), pt(1.023, 0.02, -0.156)],
        ])
      );
    }
  }
  parts.push(
    stroke(P.ink2, 0.115, [[-3.079, 4.551, 0], [-2.428, 4.37, 0], [0, 4.297, 0], [2.424, 4.37, 0], [3.079, 4.551, 0]], 0.34, 7)
  );
  if (small) for (const { g } of parts) g.scale(0.656, 0.69, 0.679);
  return makeProp(parts, small ? 0.05 : 0.06);
}

function flag(color, x, y, z, h, w) {
  return [
    stroke(P.woodDark, 0.054, [[x, 0, z], [x, y, z]], 0.43),
    strip(color, [
      [
        [x, y - 0.08, z],
        [x, y - h, z],
      ],
      [
        [x - 0.127, y - 0.126, z + w * 0.46],
        [x - 0.131, y - h - 0.032, z + w * 0.46],
      ],
      [
        [x + 0.02, y - 0.042, z + w],
        [x + 0.034, y - h + 0.116, z + w],
      ],
    ]),
  ];
}

function market() {
  const parts = [plank(P.wood, 0, 0.871, 0, 2.718, 0.163, 1.194), ...flag(P.ochre, 1.869, 3.592, 0.574, 1.289, 0.661)];
  for (const s of sides) {
    for (const k of sides) {
      parts.push(
        stroke(P.woodDark, 0.061, [[1.298 * s, 0, 0.567 * k], [1.298 * s, 2.468 + 0.183 * k, 0.567 * k]], 0.42, 6),
        plank(P.woodDark, 1.143 * s, 0.643, 0.509 * k, 0.089, 0.562, 0.087, 0.31, s * 0.673)
      );
    }
    parts.push(
      stroke(P.wood, 0.05, [[-1.583, 2.434 + 0.181 * s, s * 0.617], [1.583, 2.434 + 0.181 * s, s * 0.617]], 0.25)
    );
  }
  for (let i = 0; i < 7; i++) {
    const x = -1.556 + i * 0.444;
    const edges = [
      [-0.883, 2.218],
      [0, 2.348],
      [0.646, 2.657],
      [0.884, 2.671],
      [0.912, 2.409],
    ];
    parts.push(
      strip(i % 2 ? P.qing : P.paper, edges.map(([z, y]) => [[x, y, z], [x + 0.444, y, z]])),
      mark(P.ink2, [x, 2.415, 0.918], [x + 0.444, 2.415, 0.918], 0.019, 0.017)
    );
  }
  for (const [x, r, c] of [
    [-0.941, 0.248, P.ochre],
    [-0.414, 0.181, P.qing],
    [0.031, 0.15, P.ink3],
  ]) {
    parts.push(
      loft(
        c,
        10,
        [
          [0.951, r * 0.6, r * 0.6, 0, x],
          [1.143, r, r, 0, x],
          [1.236 + r * 0.66, r * 0.78, r * 0.78, 0, x],
          [1.274 + r * 0.76, r * 0.48, r * 0.48, 0, x],
          [1.305 + r * 0.76, r * 0.59, r * 0.59, 0, x],
        ],
        0.25
      )
    );
  }
  parts.push(...hamper(0.68, 0.953, 0.03, 0.292, 0.251), earth(0.68, 1.16, 0.03, 0.268, 0.119, 0.262));
  return makeProp(parts, 0.05);
}

function landing(len, dock) {
  const parts = [],
    w = dock ? 1.6 : 1.1,
    y = dock ? 0.15 : 0.3,
    n = Math.ceil(len / 0.389);
  for (let i = 0; i < n; i++)
    parts.push(plank(i % 3 ? P.wood : P.soilDry, 0, y, ((i + 0.5) * len) / n - len / 2, w * 2, 0.153, len / n - 0.017, 0.18));
  for (const s of sides) {
    const x = s * (w - 0.107);
    parts.push(plank(P.woodDark, x, y - 0.115, 0, 0.132, 0.163, len));
    for (let z = -len / 2 + (dock ? 0.1 : 0.5); z <= len / 2; z += dock ? 2.4 : 2.5) {
      parts.push(
        stroke(P.woodDark, 0.106, [[x, dock ? -0.5 : -1.4, z], [x, dock ? 1.1 : 0.6, z]], 0.35, 7),
        stroke(P.straw, 0.119, [[x, dock ? 0.762 : 0.444, z], [x, dock ? 0.83 : 0.487, z]], 0.19, 7)
      );
    }
  }
  if (dock) parts.push(...flag(P.qing, 1.203, 3.204, 0.936, 0.925, 0.574));
  return makeProp(parts, 0.04);
}

function jamSign() {
  const parts = [
    stroke(P.wood, 0.056, [[0, 0, 0], [0, 2.412, 0]], 0.41, 7),
  ];
  for (let i = 0; i < 3; i++) parts.push(plank(P.paper2, 0, 1.874 + i * 0.231, 0, i === 1 ? 1.05 : 0.977, 0.223, 0.087, 0.29));
  for (const s of sides)
    for (const k of sides)
      parts.push(
        ...place(
          [mark(P.ink, [-0.417, 2.097 + s * 0.264, 0.051], [0.429, 2.096 - s * 0.268, 0.051], 0.079, 0.032)],
          0,
          0,
          0,
          1,
          k === 1 ? 0 : Math.PI
        )
      );
  return makeProp(parts, 0.03);
}
const PROPS = {
  house: () => dwelling(false),
  hut: () => dwelling(true),
  pine,
  rock: roadsideRock,
  stall: market,
  dock: () => landing(2.6, true),
  pier: (len) => landing(len, false),
  jam: jamSign,
  pile: () =>
    makeProp(
      [
        earth(0, 0, 0, 1.513, 1.045, 1.476),
        earth(-0.714, 0, 0.614, 0.869, 0.578, 0.786, P.soilDry),
        ...crag(0.719, 0, 0.73, 0.484, 0.397, 0.471),
        ...crag(-0.249, 0.882, 0, 0.325, 0.228, 0.242, P.soilDry),
      ],
      0.04
    ),
};

// ---- Close-up tools -------------------------------------------------------------------------
// Broad split bamboo weavers pass alternately over and under the upright stakes.
function wovenBasket() {
  const parts = [
    loft(P.wood, 32, [[-0.073, 0.136, 0.13], [0.068, 0.201, 0.183], [0.068, 0.193, 0.175], [-0.061, 0.129, 0.123]], 0.38),
  ];
  const pt = (i, t, bias) => {
    const a = (TAU * i) / 32;
    return [(0.136 + 0.065 * t + bias) * Math.sin(a), -0.073 + 0.141 * t, (0.13 + 0.053 * t + bias) * Math.cos(a)];
  };
  for (const side of sides) {
    for (let j = 0; j < 8; j++) {
      const rows = Array.from({ length: 33 }, (_, i) => {
        const r = (side === 1 ? 0.003 : -0.012) + ((i + j) % 2 ? -0.002 : 0.003) * side;
        return [pt(i, (j + 0.072) / 8, r), pt(i, (j + 0.944) / 8, r)];
      });
      if (side > 0) rows.reverse();
      parts.push(
        surface(
          rows,
          j % 3 ? P.straw : P.ochre2,
          0,
          false,
          false,
          rows.map((_, i) => ((j + i) % 2 ? 0.73 : 1.14))
        )
      );
    }
    for (let i = 0; i < 32; i++) {
      const rows = Array.from({ length: 9 }, (_, j) => {
        const r = (side === 1 ? 0.003 : -0.012) + ((i + j) % 2 ? 0.003 : -0.002) * side;
        return [pt(i - 0.134, j / 8, r), pt(i + 0.134, j / 8, r)];
      });
      if (side < 0) rows.reverse();
      parts.push(
        surface(
          rows,
          P.straw,
          0,
          false,
          false,
          rows.map((_, j) => ((i + j) % 2 ? 1.1 : 0.65))
        )
      );
    }
  }
  for (const t of [0.011, 0.963, 1.051]) {
    const ring = Array.from({ length: 33 }, (_, i) => pt(i, t, 0));
    parts.push(stroke(t === 0.963 ? P.wood : P.straw, 0.009, ring, 0.13, 6));
  }
  for (let i = 0; i < 32; i += 2)
    parts.push(stroke(P.woodDark, 0.004, [pt(i, 0.87, 0.008), pt(i + 0.14, 1.132, 0), pt(i + 0.19, 0.89, -0.014)], 0, 4));
  for (let j = -4; j <= 4; j++) {
    const x = 0.026 * j,
      z = Math.sqrt(0.124 ** 2 - x * x);
    parts.push(
      strip(P.ochre2, [
        [
          [x - 0.011, -0.059, -z],
          [x + 0.011, -0.059, -z],
        ],
        [
          [x - 0.011, -0.059, z],
          [x + 0.011, -0.059, z],
        ],
      ])
    );
  }
  const handle = Array.from({ length: 21 }, (_, i) => {
    const a = (i * Math.PI) / 20;
    return [0.207 * Math.cos(a), 0.039 + 0.208 * Math.sin(a), -0.007 - 0.033 * Math.sin(a)];
  });
  parts.push(
    stroke(P.wood, 0.014, handle, 0.25, 8),
    stroke(P.straw, 0.003, handle.map(([x, y, z]) => [x, y, z + 0.014]), 0, 4)
  );
  for (const s of sides)
    for (let i = 0; i < 4; i++) {
      const y = 0.076 + i * 0.009;
      parts.push(
        stroke(P.straw, 0.016, [[0.203 * s, y, -0.015], [0.2 * s, y + 0.006, -0.015]], 0.08, 8)
      );
    }
  return parts;
}

function ironHoe() {
  const parts = [
    loft(P.wood, 12, [[-0.45, 0.024], [-0.274, 0.022], [0.067, 0.02, 0.021, 0, 0.006], [0.292, 0.018], [0.384, 0.023], [0.47, 0.022]], 0.32),
    loft(P.ink2, 12, [[0.374, 0.024], [0.391, 0.032], [0.449, 0.034], [0.462, 0.029]], 0.31),
    stroke(P.ink3, 0.035, [[0, 0.423, 0], [0, 0.43, 0.064]], 0.29, 8),
    oval(P.ink4, 0, 0.421, 0.033, 0.01, 0.01, 0.006, 0),
  ];
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9;
    parts.push(
      stroke(
        i % 2 ? P.ochre2 : P.woodDark,
        0.002,
        [
          [0.022 * Math.sin(a), -0.314, 0.022 * Math.cos(a)],
          [0.006 + 0.021 * Math.sin(a), 0.071, 0.021 * Math.cos(a)],
          [0.018 * Math.sin(a), 0.326, 0.019 * Math.cos(a), 0.0004],
        ],
        0,
        3
      )
    );
  }
  for (let i = 0; i < 6; i++) {
    const y = 0.302 + i * 0.012;
    parts.push(
      stroke(i % 2 ? P.ochre2 : P.straw, 0.022, [[0, y, 0], [0, y + 0.009, 0]], 0.051, 9)
    );
  }
  // Hammered neck widens to a slightly crowned edge, with a separate pale bevel.
  const section = (z, y, w, t) => [
    [-w, y - t, z],
    [0, y - t * 1.5, z + 0.009],
    [w, y - t, z],
    [w, y + t, z],
    [0, y + t, z + 0.009],
    [-w, y + t, z],
  ];
  const lip = section(0.127, 0.398, 0.098, 0.009);
  parts.push(
    surface(
      [section(0.027, 0.438, 0.031, 0.027), section(0.061, 0.439, 0.062, 0.023), section(0.104, 0.423, 0.088, 0.017), lip],
      P.ink3,
      0.33,
      true,
      true,
      [0.64, 0.86, 1.09, 1.28]
    ),
    surface([lip, section(0.145, 0.384, 0.1, 0.002)], P.ink5, 0.18),
    stroke(P.ink4, 0.009, [[0, 0.452, 0.032], [0, 0.455, 0.088], [0, 0.419, 0.141, 0.001]], 0, 5)
  );
  return parts;
}

function shoulderPole() {
  const parts = [
    stroke(P.wood, 0.024, [[0, 0.143, -0.726], [0, 0.174, -0.34], [0, 0.192, 0], [0, 0.184, 0.31], [0, 0.136, 0.724]], 0.31, 7),
  ];
  for (const s of sides) {
    parts.push(...hamper(0, -0.142, s * 0.62, 0.189, 0.16));
    for (const k of sides)
      parts.push(
        stroke(P.woodDark, 0.009, [[k * 0.182, 0.01, s * 0.62], [0, 0.165, s * 0.62]], 0.12)
      );
  }
  return parts;
}

function handcart(big) {
  const w = big ? 0.382 : 0.232,
    l = big ? 0.477 : 0.331,
    h = big ? 0.141 : 0.101,
    r = big ? 0.278 : 0.199;
  const parts = [plank(P.woodDark, 0, -h, 0, w * 2, 0.041, 2 * l)];
  for (const s of sides) {
    for (const k of sides) {
      parts.push(
        plank(k === 1 ? P.wood : P.soilDry, s * w, k * h * 0.491, 0, 0.036, h * 0.922, 2 * l),
        plank(k === 1 ? P.wood : P.soilDry, 0, k * h * 0.491, s * l, 2 * w, 0.916 * h, 0.033),
        plank(P.woodDark, s * (w - 0.022), 0, k * (l - 0.047), 0.048, 2.21 * h, 0.05)
      );
    }
    parts.push(
      stroke(P.woodDark, 0.029, [[s * (w - 0.036), -0.109, 0.431], [s * w, -0.052, -l], [s * (w - 0.069), 0.074, big ? -1.404 : -0.998]], 0.29, 7)
    );
  }
  for (const x of big ? [-0.453, 0.453] : [0]) {
    const y = big ? -0.203 : -0.15,
      z = big ? 0 : 0.447;
    parts.push(
      primitive(new THREE.TorusGeometry(r, 0.033, 6, 18).rotateY(Math.PI / 2).translate(x, y, z), P.woodDark, 0.32),
      stroke(P.ochre2, 0.058, [[x - 0.087, y, z], [x + 0.087, y, z]], 0.28, 8)
    );
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 6;
      parts.push(
        stroke(P.wood, 0.014, sides.map((s) => [x, y + s * r * Math.cos(a), z + s * r * Math.sin(a)]), 0.11)
      );
    }
  }
  if (big)
    parts.push(
      stroke(P.woodDark, 0.048, [[-0.466, -0.2, 0], [0.466, -0.2, 0]], 0.24, 7)
    );
  else
    parts.push(
      stroke(P.woodDark, 0.03, [[-0.237, -0.15, 0.447], [0.237, -0.15, 0.447]], 0.23, 7)
    );
  for (const s of sides) {
    for (const k of sides)
      parts.push(
        stroke(P.straw, 0.031, [[s * w, -0.051, k * l], [s * (w + 0.011), 0.061, k * l]], 0.09, 6)
      );
    parts.push(
      stroke(P.wood, 0.025, [[s * w, 0.079, l * 0.65], [s * (big ? 0.381 : 0.191), big ? -0.204 : -0.15, big ? 0 : 0.447]], 0.24, 6)
    );
  }
  return parts;
}
// Unit fill, scaled by placeHands. The top stays broken up as the load grows.
function carriedSoil() {
  return makeProp(
    [
      loft(
        P.soil,
        10,
        [
          [-1.51, 0.648, 0.68, 0, 0, 0.52],
          [-0.49, 0.95, 0.941, 0, 0, 0.71],
          [0.253, 0.862, 0.834, 0, -0.03, 0.88],
          [0.736, 0.442, 0.476, 0, 0.042, 1.13],
        ],
        0.21
      ),
      earth(-0.276, 0.222, 0.133, 0.492, 0.729, 0.512, P.soilDry),
      earth(0.384, 0.143, -0.214, 0.438, 0.588, 0.458),
      ...crag(0.214, 0.549, 0.31, 0.167, 0.357, 0.165, P.ink4, 21),
      ...crag(-0.464, 0.616, -0.098, 0.126, 0.295, 0.134, P.ink3, 24),
    ],
    0.019
  );
}
const HELD = { jiben: wovenBasket(), biandan: shoulderPole(), cart: handcart(false), bigcart: handcart(true), hoe: ironHoe() };
