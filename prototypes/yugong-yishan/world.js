// PROTOTYPE - NOT FOR PRODUCTION
// Question: 从一只箕畚挖到请来神话帮手，看着山一点点矮下去，这种由小到大的荒诞感能不能撑满一局？
// Date: 2026-12-21
// world.js: the 3D world. Paper sky and fog, ink ranges far away, 太形 (dug into and shrinking) and
// 王屋, the ground, the road to 渤海, the canal, the sea, the village and the stall.
'use strict';

// ---- Noise (scenery only: fixed, never rng()) -------------------------------------------------
function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, oct) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < (oct || 4); i++) { s += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return s / (1 - Math.pow(0.5, oct || 4)); }
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---- The road: one polyline from the dig face to the end of the pier ----------------------------
const PATH = [[1, -15.5], [12, -10], [28, -3], [46, 4], [64, 8], [82, 9], [96, 9]];
const PATH_S = [0];
for (let i = 1; i < PATH.length; i++) PATH_S.push(PATH_S[i - 1] + Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]));
const PATH_LEN = PATH_S[PATH_S.length - 1];
const SHORE_X = 84, SEA_Y = -0.35;

/** A point on the road s metres from the face, lat metres to its left (north). */
function pathPoint(s, lat, out) {
  s = clamp(s, 0, PATH_LEN);
  let i = 1; while (i < PATH.length - 1 && PATH_S[i] < s) i++;
  const a = PATH[i - 1], b = PATH[i], seg = PATH_S[i] - PATH_S[i - 1], t = (s - PATH_S[i - 1]) / seg;
  const dx = (b[0] - a[0]) / seg, dz = (b[1] - a[1]) / seg;
  out = out || {};
  out.x = a[0] + (b[0] - a[0]) * t - dz * lat; out.z = a[1] + (b[1] - a[1]) * t + dx * lat;
  out.dx = dx; out.dz = dz;
  return out;
}
/** Distance from (x, z) to the road's centre line, and how far along it the nearest point is. */
function pathNearest(x, z) {
  let best = 1e9, bs = 0;
  for (let i = 1; i < PATH.length; i++) {
    const a = PATH[i - 1], b = PATH[i], ex = b[0] - a[0], ez = b[1] - a[1], l2 = ex * ex + ez * ez;
    const t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / l2, 0, 1);
    const d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t);
    if (d < best) { best = d; bs = PATH_S[i - 1] + t * Math.sqrt(l2); }
  }
  return { d: best, s: bs };
}

// ---- Heights ----------------------------------------------------------------------------------
function groundH(x, z) {
  let h = (fbm(x * 0.018, z * 0.018, 3) - 0.5) * 1.6 * smooth(10, 40, Math.hypot(x - 10, z + 2));
  h += (fbm(x * 0.07 + 9, z * 0.07, 2) - 0.5) * 0.25;
  if (x > SHORE_X - 1) h -= (x - (SHORE_X - 1)) * 0.16;
  return Math.max(h, -3);
}
const bump = (x, z, px, pz, h, r, e) => { const d = Math.hypot(x - px, z - pz); return d >= r ? 0 : h * Math.pow(1 - d / r, e); };
function taixingH0(x, z) {
  const wx = x + (fbm(x * 0.02, z * 0.02, 3) - 0.5) * 30, wz = z + (fbm(x * 0.02 + 40, z * 0.02, 3) - 0.5) * 30;
  let h = bump(wx, wz, 8, -122, 84, 108, 1.45) + bump(wx, wz, 46, -96, 34, 56, 1.3) + bump(wx, wz, -42, -100, 40, 62, 1.25);
  h += bump(x, z, 0, -38, 16, 21.5, 0.55);
  h += (fbm(x * 0.05, z * 0.05, 4) - 0.5) * Math.min(h, 40) * 0.35;
  return h - 0.08;
}
function wangwuH0(x, z) {
  const wx = x + (fbm(x * 0.025 + 7, z * 0.025, 3) - 0.5) * 24;
  let h = bump(wx, z, -125, -175, 66, 78, 1.5) + bump(wx, z, -95, -150, 26, 40, 1.2);
  h += (fbm(x * 0.06, z * 0.06, 4) - 0.5) * Math.min(h, 30) * 0.35;
  return h - 0.08;
}

// Earth wash with dry brush strokes, pale flecks and small dark chips. The same
// tile is used for the ground and the red channel of the cliff's surface map.
function earthWash() {
  const rand = artRng(202612241);
  const canvas = makeCanvas(512, 512), g = canvas.getContext('2d');
  g.fillStyle = '#f9f7f1'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1550; i++) {
    const x = rand() * 512, y = rand() * 512;
    const size = i < 130 ? 4 + rand() * 21 : 0.6 + rand() * 2.7;
    g.fillStyle = rand() < 0.25 ? '#ffffff' : '#644a33';
    g.globalAlpha = i < 130 ? 0.06 : 0.1 + rand() * 0.29;
    g.beginPath(); g.ellipse(x, y, size, size * (0.14 + 0.48 * rand()), rand() - 0.5, 0, Math.PI * 2); g.fill();
  }
  return canvas;
}

/** Pack loose soil, angular gravel and rock brushwork into one RGB texture.
 * Surface colour tracks the existing excavation paint, including saved digs.
 * Usage: new THREE.Mesh(geo, cliffMaterial()). */
function cliffMaterial() {
  if (!W3.cliffMap) {
    const rand = artRng(202612242);
    const c = makeCanvas(512, 512), g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(W3.earthMap ? W3.earthMap.image : earthWash(), 0, 0);
    const layers = g.getImageData(0, 0, 512, 512);
    g.fillStyle = '#fafafa'; g.fillRect(0, 0, 512, 512);
    g.lineWidth = 1.5;
    for (let i = 0; i < 900; i++) {
      const x = rand() * 512, y = rand() * 512, r = 1 + rand() ** 2 * 12;
      g.fillStyle = rand() < 0.45 ? '#ffffff' : '#e0e0e0';
      g.strokeStyle = '#a7a7a7';
      g.beginPath(); g.moveTo(x - r, y);
      g.lineTo(x - r * 0.4, y - r * 0.6); g.lineTo(x + r * 0.7, y - r * rand());
      g.lineTo(x + r, y); g.lineTo(x - r * rand(), y + r * 0.55);
      g.closePath(); g.fill(); g.stroke();
    }
    const gravel = g.getImageData(0, 0, 512, 512).data;
    g.drawImage(rockTexture().image, 0, 0, 512, 512);
    const stone = g.getImageData(0, 0, 512, 512).data;
    for (let i = 0; i < layers.data.length; i += 4) {
      layers.data[i + 1] = gravel[i]; layers.data[i + 2] = stone[i];
    }
    g.putImageData(layers, 0, 0);
    W3.cliffMap = canvasTexture(c, [1, 1]);
  }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: W3.cliffMap });
  // Project from three axes so strokes retain their length on steep cuts. The
  // linear blue/red ratio is ~0.13 for soil, 0.60 for gravel and 2.5 for 青石.
  mat.onBeforeCompile = shader => {
    const varying = 'varying vec3 vRockPoint, vRockNormal;\n';
    shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvRockPoint = position / 6.0; vRockNormal = normal;');
    shader.fragmentShader = varying + shader.fragmentShader.replace('#include <map_fragment>', `
      vec3 axis = pow(abs(vRockNormal), vec3(4.0));
      axis /= max(dot(axis, vec3(1.0)), 0.001);
      vec3 grain = texture2D(map, vRockPoint.zy).rgb * axis.x
                 + texture2D(map, vRockPoint.xz).rgb * axis.y
                 + texture2D(map, vRockPoint.xy).rgb * axis.z;
      float cool = vColor.b / max(vColor.r, 0.001);
      float grit = mix(grain.r, grain.g, smoothstep(0.2, 0.54, cool));
      diffuseColor.rgb *= mix(grit, grain.b, smoothstep(0.72, 1.34, cool));
    `);
  };
  return mat;
}

/** A mountain as a height grid: the base heights, what has been dug away, and its two meshes. */
function makeMountain(cx, cz, size, n, h0fn, outline) {
  const geo = new THREE.PlaneGeometry(size, size, n - 1, n - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, cnt = pos.count;
  const h0 = new Float32Array(cnt), dug = new Float32Array(cnt), col = new Float32Array(cnt * 3), base = new Float32Array(cnt * 3);
  const soil = C(PAL.soilDry), gravel = C(0xb1a18b), stone = C(0x77919e), tmp = new THREE.Color();
  for (let i = 0; i < cnt; i++) {
    const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
    h0[i] = h0fn(x, z); pos.setY(i, h0[i]);
  }
  const step = size / (n - 1);
  for (let i = 0; i < cnt; i++) {
    const ix = i % n, iz = (i / n) | 0;
    const hx = h0[Math.min(ix + 1, n - 1) + iz * n] - h0[Math.max(ix - 1, 0) + iz * n];
    const hz = h0[ix + Math.min(iz + 1, n - 1) * n] - h0[ix + Math.max(iz - 1, 0) * n];
    const slope = Math.hypot(hx, hz) / (2 * step);
    const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
    const wash = fbm(x * 0.03 + 3, z * 0.09, 3);                 // 皴: dry streaks across the slope
    const seam = h0[i] + 4 * (wash - 0.5) + 0.95 * Math.sin(0.34 * x + z * 0.12);
    tmp.copy(soil).lerp(gravel, smooth(2, 5, seam)).lerp(stone, smooth(8, 13, seam));
    tmp.multiplyScalar(1.12 - 0.34 * smooth(0.2, 1.2, slope) - 0.42 * smooth(0.57, 0.83, wash));
    base[i * 3] = col[i * 3] = tmp.r; base[i * 3 + 1] = col[i * 3 + 1] = tmp.g; base[i * 3 + 2] = col[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, cliffMaterial());
  mesh.receiveShadow = true;
  const hullMat = new THREE.MeshBasicMaterial({ color: PAL.ink, side: THREE.BackSide });
  const uOut = { value: outline };
  hullMat.onBeforeCompile = sh => {
    sh.uniforms.uOut = uOut;
    sh.vertexShader = 'uniform float uOut;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * uOut;');
  };
  const hull = new THREE.Mesh(geo, hullMat);
  const group = new THREE.Group(); group.add(mesh); group.add(hull); group.position.set(cx, 0, cz);
  return { group, geo, h0, dug, col, base, cx, cz, size, n, step, uOut, outline, dirty: 0, normalsDirty: 0 };
}
/** Height of a mountain's surface at (x, z) in world space, with what was dug and its shrink. */
function mountainH(m, x, z) {
  const fx = (x - (m.cx - m.size / 2)) / m.step, fz = (z - (m.cz - m.size / 2)) / m.step;
  if (fx < 0 || fz < 0 || fx >= m.n - 1 || fz >= m.n - 1) return -10;
  const ix = fx | 0, iz = fz | 0, tx = fx - ix, tz = fz - iz, n = m.n, h0 = m.h0, d = m.dug;
  const i = ix + iz * n;
  const a = h0[i] - d[i], b = h0[i + 1] - d[i + 1], c = h0[i + n] - d[i + n], e = h0[i + n + 1] - d[i + n + 1];
  return (a + (b - a) * tx + (c - a) * tz + (a - b - c + e) * tx * tz) * m.group.scale.y + m.group.position.y;
}
/** Dig a dent: radius in metres, depth in metres at the centre, coloured as the layer it reaches. */
function digMountain(m, x, z, radius, depth, layerColor) {
  const n = m.n, r = Math.ceil(radius / m.step) + 1;
  const fx = Math.round((x - (m.cx - m.size / 2)) / m.step), fz = Math.round((z - (m.cz - m.size / 2)) / m.step);
  const lc = C(layerColor), pos = m.geo.attributes.position;
  for (let iz = Math.max(0, fz - r); iz <= Math.min(n - 1, fz + r); iz++) {
    for (let ix = Math.max(0, fx - r); ix <= Math.min(n - 1, fx + r); ix++) {
      const i = ix + iz * n, vx = pos.getX(i) + m.cx, vz = pos.getZ(i) + m.cz;
      const d = Math.hypot(vx - x, vz - z) / radius;
      if (d >= 1 || m.h0[i] < 0.3) continue;
      const w = (1 - d * d) * (1 - d * d);
      const lim = Math.min(m.h0[i] * 0.88, 34);
      m.dug[i] = Math.min(lim, m.dug[i] + depth * w);
      pos.setY(i, m.h0[i] - m.dug[i]);
      const k = Math.min(1, w * 1.4) * smooth(0.02, 0.4, m.dug[i]);
      m.col[i * 3] = lerp(m.col[i * 3], lc.r, k); m.col[i * 3 + 1] = lerp(m.col[i * 3 + 1], lc.g, k); m.col[i * 3 + 2] = lerp(m.col[i * 3 + 2], lc.b, k);
    }
  }
  m.dirty = 1; m.normalsDirty = 1;
}
function refreshMountain(m, now) {
  if (m.dirty && now - (m.lastPush || 0) > 0.1) {
    m.geo.attributes.position.needsUpdate = true; m.geo.attributes.color.needsUpdate = true;
    m.dirty = 0; m.lastPush = now;
  }
  if (m.normalsDirty && now - (m.lastNormals || 0) > 1.2) { m.geo.computeVertexNormals(); m.normalsDirty = 0; m.lastNormals = now; }
}
function resetMountain(m) {
  m.dug.fill(0); m.col.set(m.base);
  const pos = m.geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, m.h0[i]);
  m.dirty = 1; m.normalsDirty = 1; m.lastNormals = -9;
}

// ---- Ribbons along a polyline (road, canal, stream) -------------------------------------------
function ribbonGeo(pts, width, yFn, vScale) {
  const P = [], N = [], U = [], I = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const w = typeof width === 'function' ? width(i) : width;
    for (const side of [-1, 1]) {
      const x = pts[i][0] - dz * w / 2 * side, z = pts[i][1] + dx * w / 2 * side;
      P.push(x, yFn(x, z), z); N.push(0, 1, 0); U.push(side < 0 ? 0 : 1, pts[i][2] / vScale);
    }
    if (i > 0) { const k = i * 2; I.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  return g;
}
/** Points along the road from s0 to s1, every step metres, lat to the left; each point carries its s. */
function pathPts(s0, s1, lat, step) {
  const out = [], p = {};
  for (let s = s0; s < s1; s += step) { pathPoint(s, lat, p); out.push([p.x, p.z, s]); }
  pathPoint(s1, lat, p); out.push([p.x, p.z, s1]);
  return out;
}

// ---- The world ----------------------------------------------------------------------------------
const W3 = {};
const sunlight = new THREE.Vector3(-54, 79, 41);
const lightRight = new THREE.Vector3(sunlight.z, 0, -sunlight.x).normalize();
const lightUp = new THREE.Vector3().crossVectors(sunlight, lightRight).normalize();

/** Follow the player in whole shadow texels to avoid shimmer. Call updateSun(camera) before render. */
function updateSun(camera) {
  if (CHEAP) return;
  const sun = W3.sun, target = sun.target.position;
  const texel = 2 * sun.shadow.camera.right / sun.shadow.mapSize.x;
  target.set(camera.position.x, 0, camera.position.z);
  const u = target.dot(lightRight), v = target.dot(lightUp);
  target.addScaledVector(lightRight, Math.round(u / texel) * texel - u);
  target.addScaledVector(lightUp, Math.round(v / texel) * texel - v);
  sun.position.copy(target).add(sunlight);
}

// Keep a clear corridor for the widest road, the full canal, 智叟 and the first
// dig. Vegetation is static and never contributes to walkability or game RNG.
function plantValley(scene, stream) {
  const rand = artRng(202612243);
  const rows = { pine: [], bamboo: [], bush: [], grass: [], rock: [] };
  const radius = { pine: 1.7, bamboo: 1.3, bush: 0.85, grass: 0.35, rock: 0.9 };
  const clear = [[-17, 3, 4], [-24, 13, 3], [8, -8.5, 3.2], [-4.5, -13, 2.7], [50, 27, 2.3], [1, -7.5, 2.6]];
  function plant(key, x, z, scale) {
    const r = radius[key] * scale;
    if (x + r > SHORE_X - 1) return;
    const corridor = key === 'grass' ? 1.45 : 4;
    if (Math.abs(x - 1) < corridor + r && z < -4 && z > -22) return;
    if (clear.some(([cx, cz, width]) => Math.hypot(x - cx, z - cz) < width + r)) return;
    const road = pathNearest(x, z), canal = pathPoint(road.s, CANAL_LAT);
    if (road.d < 4.8 + r || Math.hypot(x - canal.x, z - canal.z) < 2.9 + r) return;
    for (let i = 1; i < stream.length; i++) {
      const [ax, az] = stream[i - 1], [bx, bz] = stream[i], dx = bx - ax, dz = bz - az;
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      if (Math.hypot(x - ax - t * dx, z - az - t * dz) < 1.7 + r) return;
    }
    const y = groundH(x, z);
    if (mountainH(W3.taixing, x, z) > y + 0.06) return;
    rows[key].push([x, y - 0.025 * scale, z, rand() * Math.PI * 2, scale, rand()]);
  }

  // Pines frame the village. Leave a pale opening behind the hill to keep
  // its sinking silhouette distinct even late in the game.
  const pines = [[-22, -6], [-9, 9], [-27, 2], [17, 5], [36, 16], [53, 30], [42, 35],
    [70, 18], [-13, -14], [26, -16], [60, -6], [-32, 22], [8, 22], [75, -4]];
  for (const [x, z] of pines) plant('pine', x, z, 0.96 + rand() * 0.53);
  for (let i = 0; i < 65; i++) {
    const x = i < 42 ? -86 + rand() * 165 : -60 - rand() * 31;
    const z = i < 42 ? 46 + rand() * 44 : -31 + rand() * 82;
    plant('pine', x, z, 1.05 + rand() * 1.38);
  }
  for (const [x, z] of [[-13, -6], [-28, 9], [-21, 18], [13, 4], [34, 31], [62, 20], [45, -12], [73, -9]]) {
    for (let i = 0; i < 4; i++) plant('bamboo', x + 4 * rand() - 2, z + 3 * rand() - 1.5, 0.64 + 0.56 * rand());
  }
  // Groups of grasses and stones break up open space, with denser tufts
  // clustered along the river bank, footpaths and the courtyard edges.
  for (let i = 0; i < 155; i++) {
    let x = -45 + rand() * 128, z = -18 + rand() * 63;
    if (i < 40) {
      const p = pathPoint(2 + rand() * 82, 5.8 + rand() * 3);
      x = p.x; z = p.z;
    } else if (i < 74) {
      x = -16 + rand() * 30; z = -16 + rand() * 28;
    } else if (i < 92) {
      const p = stream[3 + Math.floor(rand() * 3)];
      x = p[0] + 11 * rand() - 5; z = p[1] + 3 + 2 * rand();
    }
    if (i % 4 === 0) plant('rock', x, z, 0.36 + rand() * 0.92);
    if (i % 3 === 1) plant('bush', x, z, 0.61 + rand() * 0.77);
    for (let j = 0; j < 5; j++) {
      plant('grass', x + rand() * 3.5 - 1.75, z + rand() * 2 - 1, 0.55 + rand() * 0.91);
    }
  }
  for (const [x, z] of [[-1.8, -10.3], [-1.37, -10.61], [-1.08, -10.21], [3.2, -9.25]]) {
    plant('grass', x, z, 0.73 + rand() * 0.2);
  }
  // The first bend occupies most of the opening view. Dress the shoulders of
  // the current path and retire only the plants displaced by a later upgrade.
  const nearFace = [
    ['pine', -7.95, -16.82, 1.12], ['bamboo', -9.4, -17.7, 1.09],
    ['bamboo', -6.51, -16.76, 0.72], ['bamboo', -8.82, -15.55, 0.84],
    ['pine', 9.23, -16.13, 1.04], ['bamboo', 10.99, -16.41, 1.13],
    ['bamboo', 7.61, -16.06, 0.72], ['rock', -6.15, -16.1, 0.83],
    ['rock', 7.27, -15.64, 0.65], ['rock', -2.78, -15.61, 0.56],
    ['bush', -6.94, -15.54, 0.91], ['bush', -4.35, -15.94, 0.67],
    ['bush', 6.09, -15.64, 0.72], ['bush', 8.47, -15.25, 1.04],
    ['bush', -2.08, -11.11, 0.54],
  ];
  for (const [cx, cz] of [[-2.1, -10.8], [-1.25, -12.7], [-2.8, -15.7], [-6.6, -15.8],
    [3.9, -10.85], [5.65, -15.56], [7.7, -15.6], [0.06, -10.11], [2.32, -11.83]]) {
    for (let j = 0; j < 7; j++) {
      nearFace.push(['grass', cx + rand() * 1.7 - 0.85, cz + rand() - 0.5, 0.51 + rand() * 0.68]);
    }
  }
  for (const [key, x, z, scale] of nearFace) {
    const r = radius[key] * scale, road = pathNearest(x, z);
    const hill = mountainH(W3.taixing, x, z);
    if (hill > 0.12 || road.d < 1.02 + r || Math.hypot(x + 4.5, z + 13) < 1.85 + r) continue;
    if (key === 'grass' && Math.abs(x - 1) < 1.06) continue;
    const canal = pathPoint(road.s, CANAL_LAT);
    const edge = { clearance: road.d - r, canal: Math.hypot(x - canal.x, z - canal.z) < 2.9 + r,
      s: road.s + 4 + r };
    const y = Math.max(groundH(x, z), hill) - 0.03 * scale;
    rows[key].push([x, y, z, rand() * Math.PI * 2, scale, rand(), edge]);
  }

  const transform = new THREE.Matrix4(), size = new THREE.Vector3(), tint = new THREE.Color();
  W3.vergeBatches = [];
  for (const [key, list] of Object.entries(rows)) {
    const keep = CHEAP ? list.filter((p, i) => (p[6] && key !== 'grass') || i % 3 === 0 || (key === 'pine' && i < pines.length)) : list;
    if (!keep.length) continue;
    const outline = { pine: 0.038, rock: 0.027, bamboo: 0.013, bush: 0.017, grass: 0 }[key];
    const source = makeProp(key, outline);
    for (const mesh of source.children) {
      const body = mesh === source.children[0];
      if (!body && CHEAP && key !== 'pine' && key !== 'rock') continue;
      const batch = new THREE.InstancedMesh(mesh.geometry, mesh.material, keep.length);
      batch.name = key + (body ? '' : '-ink');
      batch.castShadow = body && !CHEAP && key !== 'grass';
      batch.receiveShadow = body && !CHEAP;
      const update = () => {
        let count = 0;
        for (const [x, y, z, yaw, scale, shade, edge] of keep) {
          if (edge && (edge.clearance < W3.roadWidth / 2 + 0.2 ||
              (edge.canal && edge.s >= W3.canalStart))) continue;
          transform.makeRotationY(yaw).scale(size.setScalar(scale)).setPosition(x, y, z);
          batch.setMatrixAt(count, transform);
          if (body) batch.setColorAt(count, tint.setRGB(0.75 + 0.46 * shade, 0.82 + 0.27 * shade, 1.02 - 0.2 * shade));
          count++;
        }
        batch.count = count;
        batch.instanceMatrix.needsUpdate = true;
        if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
        batch.computeBoundingSphere();
      };
      W3.vergeBatches.push(update);
      update();
      scene.add(batch);
    }
  }
}

function buildWorld() {
  const scene = new THREE.Scene();
  W3.scene = scene;
  scene.fog = new THREE.Fog(PAL.paper, 40, 580);
  scene.add(new THREE.HemisphereLight(0xeaf4ff, 0xb0a195, 1.55));
  const sun = W3.sun = new THREE.DirectionalLight(0xffedcf, 1.9);
  sun.position.copy(sunlight); scene.add(sun, sun.target);
  sun.castShadow = !CHEAP;
  if (!CHEAP) {
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -32, right: 32, bottom: -32, top: 32, near: 1, far: 200 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.023;
    sun.shadow.bias = -0.00008;
    sun.shadow.radius = 1.65;
  }

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1800, 24, 12), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false }));
  scene.add(sky); W3.sky = sky;

  // ground
  // Concentrate the visible ground samples around the valley. Re-use groundH
  // unchanged so feet and paths still land on the same simulation surface.
  const gg = new THREE.PlaneGeometry(1000, 1000, 160, 160); gg.rotateX(-Math.PI / 2);
  const focus = a => a * 0.22 + Math.sign(a) * 390 * (Math.abs(a) / 500) ** 12;
  const gp = gg.attributes.position, gc = [], c1 = C(PAL.paper2), c2 = C(PAL.ochre2), c3 = C(0x9fa98b), t = new THREE.Color();
  for (let i = 0; i < gp.count; i++) {
    const x = 10 + focus(gp.getX(i)), z = focus(gp.getZ(i)); gp.setXYZ(i, x, groundH(x, z), z);
    gg.attributes.uv.setXY(i, x / 7, z / 7);
    t.copy(c1).lerp(c2, smooth(0.55, 0.8, fbm(x * 0.03, z * 0.03, 3)) * 0.35).lerp(c3, smooth(0.34, 0.73, fbm(x * 0.063 + 5, z * 0.063, 3)) * 0.88);
    gc.push(t.r, t.g, t.b);
  }
  gg.setAttribute('color', new THREE.Float32BufferAttribute(gc, 3)); gg.computeVertexNormals();
  W3.earthMap = canvasTexture(earthWash(), [1, 1]);
  const ground = new THREE.Mesh(gg, new THREE.MeshLambertMaterial({ vertexColors: true, map: W3.earthMap }));
  ground.receiveShadow = true; scene.add(ground);

  // mountains
  W3.taixing = makeMountain(0, -132, 264, 133, taixingH0, 0.32);
  W3.wangwu = makeMountain(-118, -172, 180, 61, wangwuH0, 0.4);
  scene.add(W3.taixing.group); scene.add(W3.wangwu.group);

  // far ranges, fading into the paper
  const far = new THREE.Group();
  for (let i = 0; i < 22; i++) {
    const a = THREE.MathUtils.degToRad(95 + i * 11 + arand() * 6), r = 330 + arand() * 380;
    const h = 60 + arand() * 120, rad = h * (0.9 + arand() * 0.6);
    const g = new THREE.ConeGeometry(rad, h, 7, 3); const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) if (p.getY(k) < h / 2 - 1) { p.setX(k, p.getX(k) * (0.8 + arand() * 0.45)); p.setZ(k, p.getZ(k) * (0.8 + arand() * 0.45)); p.setY(k, p.getY(k) + (arand() - 0.5) * h * 0.12); }
    g.computeVertexNormals();
    const col = C(PAL.ink4).lerp(C(PAL.ink5), arand());
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: col, flatShading: true }));
    const hull = new THREE.Mesh(g, MAT.hull); hull.scale.setScalar(1.012);
    const grp = new THREE.Group(); grp.add(m); grp.add(hull);
    grp.position.set(Math.cos(a) * r + 10, h / 2 - 6, Math.sin(a) * r - 80);
    grp.rotation.y = arand() * 6;
    far.add(grp);
  }
  scene.add(far);

  // mist on the mountain's waist
  const mt = mistTexture(); W3.mist = [];
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mt, transparent: true, depthWrite: false, opacity: 0.85 }));
    s.position.set(-140 + i * 38 + arand() * 20, 16 + arand() * 26, -70 - arand() * 70);
    s.scale.set(150, 30, 1); s.userData.vx = 0.6 + arand() * 0.8;
    scene.add(s); W3.mist.push(s);
  }

  // sea
  const wt = waveTexture();
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshLambertMaterial({ map: wt, color: 0xd2dedb }));
  sea.rotation.x = -Math.PI / 2; sea.position.set(SHORE_X - 20 + 800, SEA_Y, 0);
  sea.receiveShadow = true; scene.add(sea); W3.sea = sea; W3.waveTex = wt;

  // stream by the river bend, where 智叟 sits
  const streamPts = [[18, 80], [30, 48], [42, 30], [52, 22], [64, 24], [78, 26], [100, 24]];
  const sp = []; let ss = 0;
  for (let i = 0; i < streamPts.length; i++) { if (i) ss += Math.hypot(streamPts[i][0] - streamPts[i - 1][0], streamPts[i][1] - streamPts[i - 1][1]); sp.push([streamPts[i][0], streamPts[i][1], ss]); }
  const smooth3 = []; for (let i = 0; i < sp.length - 1; i++) for (let k = 0; k < 6; k++) { const a = sp[i], b = sp[i + 1], u = k / 6; smooth3.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)]); }
  smooth3.push(sp[sp.length - 1]);
  const streamTex = waveTexture(); streamTex.repeat.set(1, 1);
  const stream = new THREE.Mesh(ribbonGeo(smooth3, 3.2, (x, z) => Math.max(groundH(x, z), SEA_Y) + 0.06, 6), new THREE.MeshLambertMaterial({ map: streamTex, color: 0xe0e8e4 }));
  stream.receiveShadow = true; scene.add(stream);
  W3.streamTex = streamTex;

  // the road and canal (rebuilt when they are upgraded)
  W3.roadTex = [0, 1, 2, 3, 4].map(roadTexture);
  W3.roadWidth = 1.6; W3.canalStart = Infinity;
  W3.road = null; W3.canal = null; W3.canalTex = waveTexture(); W3.canalTex.repeat.set(1, 1);
  W3.inkMat = new THREE.MeshBasicMaterial({ color: PAL.ink2 });

  // pier, dock, village, stall, trees, rocks
  const pier = PROPS.pier(14); pier.position.set(90, SEA_Y, 9); pier.rotation.y = Math.PI / 2; scene.add(pier);
  W3.dock = PROPS.dock(); scene.add(W3.dock); W3.dock.visible = false;
  const house = PROPS.house(); house.position.set(-17, groundH(-17, 3), 3); house.rotation.y = Math.PI / 2; scene.add(house);
  const hut = PROPS.hut(); hut.position.set(-24, groundH(-24, 13), 13); hut.rotation.y = 0.4; scene.add(hut);
  W3.stallPos = new THREE.Vector3(8, 0, -8.5);
  const stall = PROPS.stall(); stall.position.set(8, groundH(8, -8.5), -8.5); stall.rotation.y = -Math.PI / 2 + 0.3; scene.add(stall);
  plantValley(scene, streamPts);
  const zs = PROPS.rock(0.9); zs.position.set(50, groundH(50, 33), 33); scene.add(zs);

  // the soil pile at the face, and the jam signs on the road
  W3.pile = PROPS.pile(); W3.pile.position.set(-4.5, groundH(-4.5, -13), -13); scene.add(W3.pile);
  W3.jams = [0.28, 0.5, 0.72].map(f => { const j = PROPS.jam(); const p = pathPoint(PATH_LEN * f, 2.6); j.position.set(p.x, groundH(p.x, p.z), p.z); j.rotation.y = Math.atan2(p.dx, p.dz) + Math.PI / 2; j.visible = false; scene.add(j); return j; });

  // figures
  W3.figs = {};
  for (const [k, max] of [['son', 3], ['kid', 30], ['bot', 30], ['turtle', 12], ['giant', 8], ['zhisou', 1], ['god', 1], ['kuae', 2], ['boat', 10]]) W3.figs[k] = new Figure(KINDS[k], max, scene);

  // splashes and flying soil
  W3.rings = [];
  for (let i = 0; i < 14; i++) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 28), new THREE.MeshBasicMaterial({ color: PAL.ink2, transparent: true, opacity: 0, depthWrite: false }));
    r.rotation.x = -Math.PI / 2; r.visible = false; scene.add(r); W3.rings.push({ mesh: r, t: 1, size: 1 });
  }
  W3.bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: PAL.soil }), 160);
  W3.bits.frustumCulled = false; W3.bits.count = 0; scene.add(W3.bits);
  W3.bitList = [];

  // the first-person hands: drawn in a second pass so they never sink into the mountain
  W3.vmScene = new THREE.Scene();
  W3.vmScene.add(new THREE.HemisphereLight(0xeaf4ff, 0xb0a195, 1.55));
  const vs = new THREE.DirectionalLight(0xffedcf, 1.9); vs.position.set(1, 2, 1); W3.vmScene.add(vs);
  W3.vm = new THREE.Group(); W3.vmScene.add(W3.vm);
  W3.vmHoe = new THREE.Group(); W3.vmHoe.add(makeProp(HELD.hoe, 0.012)); W3.vm.add(W3.vmHoe);
  W3.vmCarry = new THREE.Group(); W3.vm.add(W3.vmCarry);
  W3.vmHeap = carriedSoil();
  W3.vmCarry.add(W3.vmHeap);
  W3.vmTool = '';
  return scene;
}

/** Rebuild the road ribbon for a level: width, surface and ink edges. */
function setRoad(level) {
  if (W3.road) { W3.scene.remove(W3.road); W3.road.traverse(o => o.geometry && o.geometry.dispose()); }
  const width = [1.6, 2.8, 4.2, 6.5, 9][level];
  const sEnd = pathNearest(SHORE_X, 9).s;
  const pts = pathPts(0, sEnd, 0, 1.5), yf = (x, z) => groundH(x, z) + 0.06;
  const grp = new THREE.Group();
  grp.add(new THREE.Mesh(ribbonGeo(pts, width, yf, 5), new THREE.MeshLambertMaterial({ map: W3.roadTex[level] })));
  for (const side of [-1, 1]) grp.add(new THREE.Mesh(ribbonGeo(pathPts(0, sEnd, side * width / 2, 1.5), 0.16, (x, z) => groundH(x, z) + 0.08, 5), W3.inkMat));
  grp.children[0].receiveShadow = true;
  W3.scene.add(grp); W3.road = grp; W3.roadWidth = width;
  W3.vergeBatches.forEach(update => update());
}
/** Rebuild the canal from the dock (cut share of the road from the sea end) to the sea. */
const CANAL_LAT = -8;
function setCanal(cut) {
  if (W3.canal) { W3.scene.remove(W3.canal); W3.canal.traverse(o => o.geometry && o.geometry.dispose()); W3.canal = null; }
  W3.dock.visible = cut > 0;
  W3.canalStart = cut > 0 ? PATH_LEN * (1 - cut) : Infinity;
  W3.vergeBatches.forEach(update => update());
  if (cut <= 0) return;
  const s0 = PATH_LEN * (1 - cut);
  const grp = new THREE.Group(), yf = (x, z) => Math.max(groundH(x, z) + 0.1, SEA_Y + 0.05);
  grp.add(new THREE.Mesh(ribbonGeo(pathPts(s0, PATH_LEN, CANAL_LAT, 1.5), 4.2, yf, 4), new THREE.MeshLambertMaterial({ map: W3.canalTex, color: 0xe2ebe7 })));
  for (const side of [-1, 1]) grp.add(new THREE.Mesh(ribbonGeo(pathPts(s0, PATH_LEN, CANAL_LAT + side * 2.2, 1.5), 0.2, (x, z) => yf(x, z) + 0.03, 4), W3.inkMat));
  grp.children[0].receiveShadow = true;
  W3.scene.add(grp); W3.canal = grp;
  const p = pathPoint(s0, -4);
  W3.dock.position.set(p.x, groundH(p.x, p.z) + 0.05, p.z); W3.dock.rotation.y = Math.atan2(p.dx, p.dz);
}

function splash(x, z, size) {
  const r = W3.rings.find(r => r.t >= 1) || W3.rings[0];
  r.t = 0; r.size = size; r.mesh.position.set(x, SEA_Y + 0.04, z); r.mesh.visible = true;
}
/** Flying soil: n bits from (x,y,z) with a push; fall back to the ground and vanish. */
function throwBits(x, y, z, n, vx, vy, vz, spread, size) {
  for (let i = 0; i < n; i++) {
    if (W3.bitList.length >= 160) W3.bitList.shift();
    W3.bitList.push({ x, y, z, vx: vx + (arand() - 0.5) * spread, vy: vy + arand() * spread, vz: vz + (arand() - 0.5) * spread, t: 0, s: size * (0.6 + arand() * 0.8), r: arand() * 6 });
  }
}
function updateFx(dt, now) {
  for (const r of W3.rings) {
    if (r.t >= 1) continue;
    r.t = Math.min(1, r.t + dt / 1.4);
    r.mesh.scale.setScalar(r.size * (0.4 + r.t * 2.6)); r.mesh.material.opacity = 0.65 * (1 - r.t);
    if (r.t >= 1) r.mesh.visible = false;
  }
  const m = W3.bits, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
  let n = 0;
  W3.bitList = W3.bitList.filter(b => b.t < 1.6);
  for (const b of W3.bitList) {
    b.t += dt; b.vy -= 14 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const g = Math.max(groundH(b.x, b.z), SEA_Y);
    if (b.y < g) { b.y = g; b.vx *= 0.5; b.vz *= 0.5; b.vy = 0; }
    M.compose(V.set(b.x, b.y, b.z), Q.setFromEuler(E.set(b.r + b.t * 5, b.r, 0)), S.setScalar(b.s * Math.min(1, (1.6 - b.t) * 3)));
    m.setMatrixAt(n++, M);
  }
  m.count = n; m.instanceMatrix.needsUpdate = true;
  W3.waveTex.offset.x = now * 0.004; W3.waveTex.offset.y = now * 0.002;
  W3.canalTex.offset.y = -now * 0.12; W3.streamTex.offset.y = -now * 0.08;
  for (const s of W3.mist) { s.position.x += s.userData.vx * dt; if (s.position.x > 180) s.position.x = -180; }
}
