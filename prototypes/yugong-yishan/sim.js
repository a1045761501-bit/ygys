// PROTOTYPE - NOT FOR PRODUCTION
// Question: 从一只箕畚挖到请来神话帮手，看着山一点点矮下去，这种由小到大的荒诞感能不能撑满一局？
// Date: 2026-12-21
// sim.js: the game's rules. Digging, carrying to 渤海, the sons' jobs, helpers on the road and the
// jams, tools, roads and the canal, layers of rock, passing on, the mountain god's fear, saving.
'use strict';

const LAYERS = [
  { name: '表土', color: PAL.soil },
  { name: '碎石', color: 0x86796a, tool: 'cha', toolName: '铁锸' },
  { name: '青石', color: PAL.qing, tool: 'zao', toolName: '锤凿' },
];
const MILESTONES = [[10, '十担'], [100, '百担'], [1e3, '千担'], [1e4, '万担'], [1e5, '十万担'], [1e6, '百万担'], [1e7, '千万担'], [1e8, '一亿担']];
const ZHISOU = [ // 河曲智叟: his lines get shorter as the mountain gets lower
  '甚矣，汝之不惠！九十岁的人了，一筐一筐地挑，挑到哪年是个头？',
  '十担？山上少了一根毛没有？老夫是没看出来。',
  '还请来个小孩。孀妻弱子，也跟着凑热闹。',
  '……千担。山，好像是矮了那么一点。',
  '机关人？巨鳌？你们家……算了。',
  '……',
  '（河曲智叟亡以应。）',
];
const HEADS = ['愚公', '愚公之子', '愚公之孙', '曾孙', '玄孙', '来孙', '晜孙', '仍孙', '云孙'];
const HEAD_AGE = [90, 66, 44, 26, 22, 22, 22, 22, 22];
const SON_NAMES = [['长子', '次子', '长孙'], ['长孙', '次孙', '曾孙'], ['曾孙', '曾孙', '玄孙'], ['玄孙', '玄孙', '来孙']];
const JOBS = { carry: '挑担', ken: '垦壤', kou: '叩石' };
const JOB_ORDER = ['carry', 'ken', 'kou'];
const SAVE_KEY = 'yugong-yishan-save-v1';

// ---- Values that come from config (each read live through tune.*) ---------------------------------
const roadSpeed = l => [1, tune.road1Speed, tune.road2Speed, tune.road3Speed, tune.road4Speed][l];
const roadRoom = l => [tune.road0Room, tune.road1Room, tune.road2Room, tune.road3Room, tune.road4Room][l];
const roadCost = l => [0, tune.road1Cost, tune.road2Cost, tune.road3Cost, tune.road4Cost][l];
const ROAD_NAMES = ['羊肠小道', '土路', '石板路', '驰道', '天街'];
const canalCut = l => [0, tune.canal1Cut, tune.canal2Cut, tune.canal3Cut, tune.canal4Cut][l];
const canalCost = l => [0, tune.canal1Cost, tune.canal2Cost, tune.canal3Cost, tune.canal4Cost][l];
const CANAL_NAMES = ['', '开渠·一段', '开渠·二段', '开渠·三段', '开渠·直到山脚'];

function famCap(st) { const t = st.tools; return t.bigcart ? tune.bigCartCap : t.cart ? tune.cartCap : t.biandan ? tune.biandanCap : 1; }
function digMult(st) { return (st.tools.cha ? tune.chaDig : 1) * (st.tools.zao ? tune.zaoDig : 1); }
function layerIndex(moved) { return moved >= tune.stoneAt ? 2 : moved >= tune.gravelAt ? 1 : 0; }
function layerFactor(st) {
  const L = layerIndex(st.moved);
  if (L === 0) return 1;
  if (L === 1) return st.tools.cha ? tune.gravelHard : tune.gravelNoTool;
  return st.tools.zao ? tune.stoneHard : tune.stoneNoTool;
}
function kouF(st) { return 1 + tune.kouBonus * st.jobs.filter(j => j === 'kou').length; }
function sDock(st) { return PATH_LEN * (1 - canalCut(st.canal)); }
function years(st) { return (st.t - st.genStart) / tune.yearSeconds; }
function canPass(st) { return years(st) >= tune.generationYears && !st.ending; }
function nextHeir(st) { return st.heir * (1 + tune.heirGain * Math.log10(1 + st.movedGen / 100)); }
function cost(type, st) { return tune[type + 'Cost'] * Math.pow(tune.costGrowth, st.counts[type]); }

/** Speed, load and dig rate of one helper of a kind, with tools, layer and the family blessing. */
function unitStats(type, st) {
  const h = st.heir, lf = layerFactor(st), k = kouF(st);
  switch (type) {
    case 'son': return { cap: famCap(st) * h, v: tune.sonSpeed, dig: tune.sonDig * digMult(st) * h * lf * k };
    case 'kid': return { cap: tune.kidCap * h, v: tune.kidSpeed, dig: tune.kidDig * digMult(st) * h * lf * k };
    case 'bot': return { cap: tune.botCap * h, v: tune.botSpeed, dig: tune.botDig * digMult(st) * h * lf * k };
    case 'turtle': return { cap: tune.turtleCap * h, v: tune.turtleCrawl, swim: tune.turtleSwim, dig: tune.turtleDig * h };
    case 'giant': return { cap: tune.giantCap * h, v: tune.giantSpeed, dig: tune.giantDig * h };
  }
}
const GIANT_DIST = 190;
/** Seconds for one round trip of one unit, at today's road, canal and jam. */
function cycleTime(type, st, jam) {
  const u = unitStats(type, st), sd = sDock(st);
  const load = u.cap / u.dig;
  if (type === 'turtle') return load + 2 * (sd / u.v + (PATH_LEN + 30 - sd) / u.swim) + 1;
  if (type === 'giant') return load + 2 * GIANT_DIST / u.v + 1;
  return load + 2 * sd / (u.v * roadSpeed(st.road) * (jam || 1)) + 0.5;
}
/** 担 per second the whole family moves without the player. */
function familyRate(st) {
  let r = 0;
  st.jobs.forEach(j => { if (j === 'carry') r += unitStats('son', st).cap / cycleTime('son', st, st.jam); });
  for (const k of ['kid', 'bot', 'turtle', 'giant']) if (st.counts[k]) r += st.counts[k] * unitStats(k, st).cap / cycleTime(k, st, k === 'kid' || k === 'bot' ? st.jam : 1);
  return r;
}

// ---- State --------------------------------------------------------------------------------------
function newState() {
  return {
    t: 0, moved: 0, movedGen: 0, gong: 0, gen: 1, heir: 1, gensPassed: 0, genStart: 0,
    tools: {}, road: 0, canal: 0, counts: { kid: 0, bot: 0, turtle: 0, giant: 0 },
    jobs: ['carry', 'carry', 'ken'], jobsTouched: false, pile: 0, jam: 1,
    p: { x: 1, y: 1.6, z: -7.5, foot: 0, yaw: 0, pitch: 0.12, load: 0, swing: 0, swingAnim: 0, bob: 0, moving: 0, tripStart: -1, lastTrip: 0, deny: '' },
    agents: { son: [], kid: [], bot: [], turtle: [], giant: [] },
    boats: [], milestone: 0, fearSeen: 0, fear: 0, H: 1, firstKid: false, bought: 0,
    subs: [], seals: [], pops: [], shop: { open: false, sel: 0, hover: -1, msg: '', msgT: 0 },
    ending: null, outlinePulse: 0, zhisouLine: -1, godT: 0, godLine: '',
    stats: { trips: 0, best: 0, maxHelpers: 0 }, saveT: 0, offlineMsg: '',
    score: 0, gained: '',
  };
}
function say(st, who, text, dur) { st.subs.push({ who, text, t: 0, dur: dur || Math.max(4, text.length * 0.22) }); if (st.subs.length > 4) st.subs.shift(); }
function pop(st, x, y, z, text) { st.pops.push({ x, y, z, text, t: 0 }); if (st.pops.length > 12) st.pops.shift(); }

// ---- Agents -------------------------------------------------------------------------------------
function faceStand(x) { // where someone stands to dig at x: a step in front of the mountain
  for (let z = -6; z > -60; z -= 0.5) if (mountainH(W3.taixing, x, z) > 0.9) return z + 1.1;
  return -16;
}
function newAgent(type, i) {
  const a = { type, i, st: 'load', s: 0, timer: 0, carry: 0, mult: 1, phase: rng() * 6, lat: (rng() - 0.5) * 1.2, x: 0, y: 0, z: 0, yaw: 0, digT: rng() };
  if (type === 'giant') a.spotX = -34 + (i % 8) * 10 + rng() * 4;
  else if (type === 'turtle') a.spotX = 16 + (i % 6) * 3.2 + rng();
  else a.spotX = -9 + rng() * 17;
  a.standZ = faceStand(a.spotX) + (type === 'giant' ? 3 : 0); a.timer = 0.2 + rng() * 2;
  a.x = a.spotX; a.z = a.standZ; a.y = groundH(a.x, a.z); a.yaw = Math.PI;
  return a;
}
/** Keep one drawn agent per unit up to a cap; past it, each drawn agent stands for a group. */
function syncAgents(st) {
  const caps = { kid: 30, bot: 30, turtle: 12, giant: 8 };
  for (const k of Object.keys(caps)) {
    const want = Math.min(st.counts[k], caps[k]), arr = st.agents[k];
    while (arr.length < want) arr.push(newAgent(k, arr.length));
    arr.length = want;
    for (const a of arr) a.mult = st.counts[k] / Math.max(1, want);
  }
  while (st.agents.son.length < 3) st.agents.son.push(newAgent('son', st.agents.son.length));
}
function credit(st, amt, x, z, show) {
  if (amt <= 0) return;
  st.moved += amt; st.movedGen += amt; st.gong += amt * tune.gongPerDan;
  if (show) pop(st, x, 2.5, z, '+' + fmt(amt));
}
function agentPos(a, st) {
  const p = pathPoint(Math.max(0, a.s), a.type === 'turtle' ? -14 : a.lat);
  const k = smooth(0, 7, a.s);
  a.x = lerp(a.spotX, p.x, k); a.z = lerp(a.standZ, p.z, k);
  return p;
}
function beginLoad(a, st, us) {
  a.st = 'load'; a.standZ = faceStand(a.spotX);
  const need = us.cap * a.mult;
  if (st.pile >= need) { st.pile -= need; a.timer = 0.35; } else a.timer = need / (us.dig * a.mult);
}
function stepWalker(a, st, dt, us) {
  const sd = sDock(st);
  if (a.st === 'load') {
    a.timer -= dt; a.digT -= dt;
    if (a.digT <= 0) { a.digT = 1.1; digMountain(W3.taixing, a.spotX, a.standZ - 1.6, 1.4, 0.05, LAYERS[layerIndex(st.moved)].color); }
    if (a.timer <= 0) { a.carry = us.cap * a.mult; a.st = 'go'; }
  } else if (a.st === 'go' || a.st === 'back') {
    const v = us.v * roadSpeed(st.road) * st.jam;
    a.s += (a.st === 'go' ? 1 : -1) * v * dt; a.phase += v * dt * 2.2;
    if (a.st === 'go' && a.s >= sd) { a.s = sd; a.st = 'dump'; a.timer = 0.5; }
    if (a.st === 'back' && a.s <= 0) { a.s = 0; beginLoad(a, st, us); }
  } else if (a.st === 'dump') {
    a.timer -= dt;
    if (a.timer <= 0) {
      const p = pathPoint(sd, 0);
      credit(st, a.carry, p.x, p.z, false);
      if (st.canal === 0) splash(p.x + 2, p.z, 0.6);
      a.carry = 0; a.st = 'back';
    }
  }
  const p = agentPos(a, st);
  const dir = a.st === 'back' ? -1 : 1;
  a.yaw = a.st === 'load' ? Math.PI : Math.atan2(p.dx * dir, p.dz * dir);
  a.y = groundH(a.x, a.z);
}
function stepTurtle(a, st, dt, us) {
  const sd = sDock(st), end = PATH_LEN + 30;
  if (a.st === 'load') {
    a.timer -= dt; a.digT -= dt;
    if (a.digT <= 0) { a.digT = 1.5; digMountain(W3.taixing, a.spotX, a.standZ - 3, 3.2, 0.25, LAYERS[layerIndex(st.moved)].color); }
    if (a.timer <= 0) { a.carry = us.cap * a.mult; a.st = 'go'; }
  } else if (a.st === 'go' || a.st === 'back') {
    const v = a.s < sd ? us.v : us.swim;
    a.s += (a.st === 'go' ? 1 : -1) * v * dt; a.phase += v * dt * 1.2;
    if (a.st === 'go' && a.s >= end) { a.s = end; a.st = 'dump'; a.timer = 1; }
    if (a.st === 'back' && a.s <= 0) { a.s = 0; a.st = 'load'; a.standZ = faceStand(a.spotX); a.timer = us.cap * a.mult / (us.dig * a.mult); }
  } else if (a.st === 'dump') {
    a.timer -= dt;
    if (a.timer <= 0) { credit(st, a.carry, a.x, a.z, true); splash(a.x, a.z, 3); a.carry = 0; a.st = 'back'; }
  }
  const s = Math.min(a.s, PATH_LEN), over = a.s - s;
  const w = smooth(sd - 5, sd + 1, a.s);
  const p = pathPoint(s, lerp(-14, CANAL_LAT, w));
  const k = smooth(0, 9, a.s);
  a.x = lerp(a.spotX, p.x + p.dx * over, k); a.z = lerp(a.standZ - 1, p.z + p.dz * over, k);
  a.y = lerp(groundH(a.x, a.z), Math.max(groundH(a.x, a.z), SEA_Y) - 0.7, w);
  const dir = a.st === 'back' ? -1 : 1;
  a.yaw = a.st === 'load' ? Math.PI : Math.atan2(p.dx * dir, p.dz * dir);
}
function giantEnds(a) {
  return { sx: a.spotX, sz: a.standZ, dx: 150 + (a.i % 4) * 14, dz: 26 + (a.i % 5) * 9 };
}
function stepGiant(a, st, dt, us) {
  const e = giantEnds(a), L = Math.hypot(e.dx - e.sx, e.dz - e.sz);
  if (a.st === 'load') {
    a.timer -= dt; a.digT -= dt;
    if (a.digT <= 0) { a.digT = 2; digMountain(W3.taixing, a.spotX, e.sz - 26, 9, 1.2, LAYERS[layerIndex(st.moved)].color); }
    if (a.timer <= 0) { a.carry = us.cap * a.mult; a.st = 'go'; }
  } else if (a.st === 'go' || a.st === 'back') {
    a.s += (a.st === 'go' ? 1 : -1) * us.v * dt; a.phase += us.v * dt * 0.22;
    if (a.st === 'go' && a.s >= L) { a.s = L; a.st = 'dump'; a.timer = 1; }
    if (a.st === 'back' && a.s <= 0) { a.s = 0; a.st = 'load'; a.timer = us.cap / us.dig; }
  } else if (a.st === 'dump') {
    a.timer -= dt;
    if (a.timer <= 0) { credit(st, a.carry, a.x, a.z, true); splash(a.x, a.z, 9); a.carry = 0; a.st = 'back'; }
  }
  const u = a.s / L;
  a.x = lerp(e.sx, e.dx, u); a.z = lerp(e.sz, e.dz, u);
  a.y = Math.max(groundH(a.x, a.z), SEA_Y - 2);
  a.yaw = a.st === 'load' ? Math.PI : Math.atan2((e.dx - e.sx) * (a.st === 'back' ? -1 : 1), (e.dz - e.sz) * (a.st === 'back' ? -1 : 1));
}
function stepSon(a, st, dt, us) {
  const job = st.jobs[a.i];
  if (job === 'carry') { if (a.st === 'ken' || a.st === 'kou') beginLoad(a, st, us); stepWalker(a, st, dt, us); return; }
  // 垦壤 and 叩石 stay at the face: walk back there first if out on the road
  if (a.s > 0) { a.s = Math.max(0, a.s - us.v * dt * roadSpeed(st.road)); a.carry && a.s <= 0 && (st.pile += a.carry, a.carry = 0); a.st = 'back'; a.phase += us.v * dt * 2; agentPos(a, st); a.y = groundH(a.x, a.z); return; }
  a.st = job; a.x = a.spotX; a.z = a.standZ; a.y = groundH(a.x, a.z); a.yaw = Math.PI; a.phase += dt * 7;
  if (job === 'ken') st.pile += tune.kenRate * digMult(st) * st.heir * layerFactor(st) * kouF(st) * dt;
  a.digT -= dt;
  if (a.digT <= 0) { a.digT = job === 'kou' ? 0.8 : 1.2; digMountain(W3.taixing, a.spotX, a.standZ - 1.6, 1.3, 0.04, LAYERS[layerIndex(st.moved)].color); throwBits(a.spotX, 1.2, a.standZ - 1.2, 2, 0, 2, 1.5, 1.5, 0.12); }
}
function stepBoats(st, dt) {
  if (st.canal === 0) { st.boats.length = 0; return; }
  while (st.boats.length < 6) st.boats.push({ u: st.boats.length / 6, dir: 1 });
  const s0 = sDock(st), len = PATH_LEN + 12 - s0;
  for (const b of st.boats) {
    b.u += b.dir * dt * 7 / len;
    if (b.u >= 1) { b.u = 1; b.dir = -1; } if (b.u <= 0) { b.u = 0; b.dir = 1; }
  }
}

// ---- The player ---------------------------------------------------------------------------------
function terrainH(x, z) {
  let h = Math.max(groundH(x, z), mountainH(W3.taixing, x, z));
  if (x > SHORE_X - 6 && x < 97 && Math.abs(z - 9) < 1.15) h = Math.max(h, SEA_Y + 0.38);
  return h;
}
function walkable(x, z, foot) {
  if (x < -70 || x > 97 || z < -45 || z > 70) return false;
  const h = terrainH(x, z);
  if (h < SEA_Y - 0.05) return false;
  return h - foot < 0.55;
}
function lookDir(p) { const cp = Math.cos(p.pitch); return { x: -Math.sin(p.yaw) * cp, y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * cp }; }
function digTarget(p) {
  const d = lookDir(p);
  for (let r = 0.3; r <= tune.reach; r += 0.08) {
    const x = p.x + d.x * r, y = p.y + d.y * r, z = p.z + d.z * r;
    if (y < mountainH(W3.taixing, x, z) && mountainH(W3.taixing, x, z) > groundH(x, z) + 0.05) return { x, y, z };
  }
  return null;
}
function dumpSpot(st) { // the nearest place to tip a load: the pier end, or the canal dock
  const pier = { x: 95, z: 9, name: '渤海' };
  if (st.canal > 0) { const d = pathPoint(sDock(st), -4); const dock = { x: d.x, z: d.z, name: '渠边码头' }; return Math.hypot(st.p.x - dock.x, st.p.z - dock.z) < Math.hypot(st.p.x - pier.x, st.p.z - pier.z) ? dock : pier; }
  return pier;
}
function playerStep(st, dt) {
  const p = st.p, locked = st.shop.open || st.ending;
  const fwd = (down.has('KeyW') ? 1 : 0) - (down.has('KeyS') ? 1 : 0), side = (down.has('KeyD') ? 1 : 0) - (down.has('KeyA') ? 1 : 0);
  if (!locked) {
    p.yaw += mouse.dx * tune.mouseSens * -1; p.pitch -= mouse.dy * tune.mouseSens;
    p.yaw += ((down.has('ArrowLeft') ? 1 : 0) - (down.has('ArrowRight') ? 1 : 0)) * tune.turnSpeed * dt;
    p.pitch += ((down.has('ArrowUp') ? 1 : 0) - (down.has('ArrowDown') ? 1 : 0)) * tune.turnSpeed * 0.6 * dt;
    p.pitch = clamp(p.pitch, -1.45, 1.45);
  }
  mouse.dx = mouse.dy = 0;
  p.moving = 0;
  if (!locked && (fwd || side)) {
    const onRoad = pathNearest(p.x, p.z).d < (W3.roadWidth || 1.6) / 2 + 0.8;
    const sp = (down.has('ShiftLeft') || down.has('ShiftRight') ? tune.runSpeed : tune.walkSpeed) * (onRoad ? roadSpeed(st.road) : 1);
    const l = Math.hypot(fwd, side), sx = Math.sin(p.yaw), cz = Math.cos(p.yaw);
    const mx = (-sx * fwd + cz * side) / l * sp * dt, mz = (-cz * fwd - sx * side) / l * sp * dt;
    if (walkable(p.x + mx, p.z + mz, p.foot)) { p.x += mx; p.z += mz; }
    else if (walkable(p.x + mx, p.z, p.foot)) p.x += mx;
    else if (walkable(p.x, p.z + mz, p.foot)) p.z += mz;
    p.moving = sp; p.bob += sp * dt * 1.6;
  }
  p.foot = terrainH(p.x, p.z);
  p.y = lerp(p.y, p.foot + 1.58, Math.min(1, dt * 12));
  const cap = famCap(st) * st.heir;
  p.swing = Math.max(0, p.swing - dt); p.swingAnim = Math.max(0, p.swingAnim - dt * 3.2);
  p.target = locked ? null : digTarget(p);
  if (!locked && (down.has('Mouse0') || down.has('Space')) && p.swing <= 0) {
    p.swing = tune.swingTime; p.swingAnim = 1;
    const hit = p.target;
    if (hit) {
      const lf = layerFactor(st), L = layerIndex(st.moved);
      const amt = tune.digPerSwing * digMult(st) * lf * kouF(st) * st.heir;
      const room = Math.max(0, cap - p.load);
      p.load += Math.min(room, amt); if (amt > room) st.pile += amt - room;
      if (p.load > 0 && p.tripStart < 0) p.tripStart = st.t;
      digMountain(W3.taixing, hit.x, hit.z, 1.5, 0.07 * Math.min(2, 0.5 + amt), LAYERS[L].color);
      const d = lookDir(p);
      throwBits(hit.x, hit.y, hit.z, 5, -d.x * 3, 3, -d.z * 3, 2.2, 0.1);
      if (L > 0 && !st.tools[LAYERS[L].tool]) { p.deny = LAYERS[L].name + '太硬：要' + LAYERS[L].toolName + '，现在只能一点点抠'; p.denyT = 2.5; sfx.clink(); }
      else (L > 0 ? sfx.clink : sfx.dig)();
    } else sfx.whiff();
  }
  if (p.denyT > 0) p.denyT -= dt;
  // E: tip the load, or open the stall
  if (!st.ending && pressed('KeyE')) {
    const ds = dumpSpot(st);
    if (st.shop.open) closeShop(st);
    else if (p.load > 0 && Math.hypot(p.x - ds.x, p.z - ds.z) < tune.dumpRange) {
      credit(st, p.load, ds.x, ds.z, true); st.stats.trips++;
      if (p.tripStart >= 0) { p.lastTrip = st.t - p.tripStart; p.tripStart = -1; }
      if (ds.name === '渤海') splash(ds.x + 1.5, ds.z, 1.2);
      const d = lookDir(p); throwBits(p.x + d.x * 1.2, p.y - 0.4, p.z + d.z * 1.2, 10, d.x * 3, 1, d.z * 3, 1.6, 0.14);
      p.load = 0; sfx.splash(); sfx.coin();
      if (st.stats.trips === 1) setTimeout0(() => { st.zhisouLine = 0; say(st, '河曲智叟', ZHISOU[0], 7); });
    } else if (Math.hypot(p.x - W3.stallPos.x, p.z - W3.stallPos.z) < 4.2) openShop(st);
  }
}
const later = [];
function setTimeout0(fn) { later.push(fn); } // runs on the next step, never on a timer

// ---- The shop ------------------------------------------------------------------------------------
function openShop(st) { st.shop.open = true; st.shop.msg = ''; releasePointer(); sfx.open(); }
function closeShop(st) { st.shop.open = false; if (!st.ending) lockPointer(); } // back to looking around
/** Every row of the stall, by column: tools, ways to move soil, helpers; then passing on. */
function shopItems(st) {
  const h = st.heir, yr = tune.yearSeconds, items = [];
  const tool = (id, name, desc, eff, c, req) => items.push({ col: 0, id, name, desc, eff, cost: c, done: !!st.tools[id], locked: req && !st.tools[req] ? '要先有' + ({ biandan: '扁担', cart: '独轮车' })[req] : '', buy: () => { st.tools[id] = true; } });
  tool('biandan', '扁担', '一根扁担挑两筐', `每趟 ${fmt(famCap(st) * h)} 担，换后 ${fmt(tune.biandanCap * h)} 担`, tune.biandanCost);
  tool('cha', '铁锸', '铁打的锸，碎石也挖得动', `全家挖得快 ${tune.chaDig} 倍，能挖碎石`, tune.chaCost);
  tool('cart', '独轮车', '一个人推得比挑得多', `每趟 ${fmt(tune.cartCap * h)} 担`, tune.cartCost, 'biandan');
  tool('zao', '锤凿', '叩石用的锤子和凿子', `再快 ${tune.zaoDig} 倍，能挖青石`, tune.zaoCost);
  tool('bigcart', '大车', '套上牛，一车顶一屋', `每趟 ${fmt(tune.bigCartCap * h)} 担`, tune.bigCartCost, 'cart');
  if (st.road < 4) { const l = st.road + 1; items.push({ col: 1, id: 'road', name: '修路：' + ROAD_NAMES[l], desc: `现在是${ROAD_NAMES[st.road]}，能容 ${roadRoom(st.road)} 人`, eff: `走得快 ${roadSpeed(l)} 倍，能容 ${roadRoom(l)} 人`, cost: roadCost(l), buy: () => { st.road = l; setRoad(l); } }); }
  else items.push({ col: 1, id: 'road', name: '天街已成', desc: '路修到头了', eff: '', cost: 0, done: true });
  if (st.canal < 4) { const l = st.canal + 1; items.push({ col: 1, id: 'canal', name: CANAL_NAMES[l], desc: '从渤海往山脚挖渠，船把土运走', eff: `只走 ${Math.round((1 - canalCut(l)) * 100)}% 的路就能卸土`, cost: canalCost(l), buy: () => { st.canal = l; setCanal(canalCut(l)); } }); }
  else items.push({ col: 1, id: 'canal', name: '渠已通到山脚', desc: '', eff: '', cost: 0, done: true });
  const helper = (k, name, desc, lock) => {
    const r = unitStats(k, st).cap / cycleTime(k, st, k === 'kid' || k === 'bot' ? st.jam : 1) * yr;
    const jamWarn = (k === 'kid' || k === 'bot') && walkersOnRoad(st) + 1 > roadRoom(st.road) ? '，路会更堵' : '';
    items.push({ col: 2, id: k, name: `${name}（有 ${st.counts[k]}）`, desc, eff: `每位一年多挑 ${fmt(r)} 担${jamWarn}`, cost: cost(k, st), locked: lock, buy: () => { st.counts[k]++; syncAgents(st); } });
  };
  helper('kid', '邻家小孩', '京城氏家的孩子，跳着就来了');
  helper('bot', '偃师机关人', '偃师造的木头人，不吃不睡', st.moved < tune.botUnlock ? `移满 ${fmt(tune.botUnlock)} 担，偃师来献艺` : '');
  helper('turtle', '巨鳌', '驮着山游回归墟', st.canal < 1 ? '巨鳌走水路：先开渠' : st.moved < tune.turtleUnlock ? `移满 ${fmt(tune.turtleUnlock)} 担，巨鳌才肯来` : '');
  helper('giant', '龙伯国巨人', '几步就到渤海，一抱就是一个山头', st.moved < tune.giantUnlock ? `移满 ${fmt(tune.giantUnlock)} 担，巨人才肯来` : '');
  const y = years(st), nh = nextHeir(st);
  items.push({
    col: 3, id: 'pass', name: '传位给下一代', desc: canPass(st) ? `${HEADS[Math.min(st.gen - 1, 8)]}当家满 ${tune.generationYears} 年了` : `当家 ${Math.floor(y)} 年，满 ${tune.generationYears} 年才能传位`,
    eff: `祖传加成 ${fmtX(st.heir)} 倍，传后 ${fmtX(nh)} 倍；山神惶恐多 ${tune.fearPerGen}%；没花完的功带不走，帮手各回各家；工具、路、渠都留给子孙`,
    cost: 0, locked: canPass(st) ? '' : '还没到时候', buy: () => passOn(st),
  });
  return items;
}
function buyItem(st, it) {
  if (it.done) { st.shop.msg = '已经有了'; st.shop.msgT = 1.5; return; }
  if (it.locked) { st.shop.msg = it.locked; st.shop.msgT = 2; sfx.deny(); return; }
  if (st.gong < it.cost) { st.shop.msg = `功不够：还差 ${fmt(it.cost - st.gong)}`; st.shop.msgT = 2; sfx.deny(); return; }
  st.gong -= it.cost; it.buy(); st.bought++; sfx.buy();
  st.shop.msg = it.id === 'pass' ? '' : '买下了：' + it.name.replace(/（.*/, ''); st.shop.msgT = 1.6;
}
function walkersOnRoad(st) {
  let n = 0;
  for (const k of ['son', 'kid', 'bot']) for (const a of st.agents[k]) if (a.st === 'go' || a.st === 'back' || a.st === 'dump') n += a.mult;
  return n;
}

// ---- Passing on: 子子孙孙无穷匮也 ---------------------------------------------------------------
function passOn(st) {
  const nh = nextHeir(st), old = HEADS[Math.min(st.gen - 1, 8)];
  st.heir = nh; st.gensPassed++; st.gen++; st.genStart = st.t; st.movedGen = 0;
  st.gong = 0; st.pile = 0;
  for (const k of ['kid', 'bot', 'turtle', 'giant']) st.counts[k] = 0;
  st.agents.kid = []; st.agents.bot = []; st.agents.turtle = []; st.agents.giant = [];
  st.agents.son = []; syncAgents(st);
  closeShop(st);
  st.seals.push({ text: '传家', t: 0 }); st.outlinePulse = 1; sfx.seal();
  if (st.gensPassed === 1) {
    say(st, old, '虽我之死，有子存焉；子又生孙，孙又生子；子子孙孙无穷匮也，而山不加增，何苦而不平？', 9);
    say(st, '河曲智叟', '……', 3);
  } else say(st, old, '扁担交给你了。山不加增，接着挖。', 5);
}

// ---- One step of play ------------------------------------------------------------------------------
function fearOf(st) {
  const mv = tune.fearMoveMax * Math.min(1, Math.log10(1 + st.moved / 10) / Math.log10(1 + tune.fearFullAt / 10));
  return { move: mv, gen: st.gensPassed * tune.fearPerGen, total: Math.min(100, mv + st.gensPassed * tune.fearPerGen) };
}
function heightOf(st) { return 1 - tune.shrinkMax * Math.min(1, Math.log10(1 + st.moved / 10) / Math.log10(1 + tune.fearFullAt / 10)); }

function simStep(st, dt) {
  while (later.length) later.shift()();
  st.t += dt;
  syncAgents(st);
  // the jam: walkers on the road past what it holds slow everyone down
  const n = walkersOnRoad(st), room = roadRoom(st.road);
  st.jam = n > room ? room / n : 1;
  playerStep(st, dt);
  st.agents.son.forEach(a => stepSon(a, st, dt, unitStats('son', st)));
  for (const k of ['kid', 'bot']) { const us = unitStats(k, st); st.agents[k].forEach(a => stepWalker(a, st, dt, us)); }
  { const us = unitStats('turtle', st); st.agents.turtle.forEach(a => stepTurtle(a, st, dt, us)); }
  { const us = unitStats('giant', st); st.agents.giant.forEach(a => stepGiant(a, st, dt, us)); }
  stepBoats(st, dt);
  // 京城氏遗男 jumps in
  if (!st.firstKid && st.gen === 1 && st.t >= tune.firstKidAt) {
    st.firstKid = true; st.counts.kid++; syncAgents(st);
    say(st, '', '邻人京城氏之孀妻有遗男，始龀，跳往助之。', 6);
    st.zhisouLine = Math.max(st.zhisouLine, 2); say(st, '河曲智叟', ZHISOU[2], 5);
  }
  // milestones: a seal, the far outline re-inked, and 智叟 says less
  while (st.milestone < MILESTONES.length && st.moved >= MILESTONES[st.milestone][0]) {
    const [, name] = MILESTONES[st.milestone];
    st.seals.push({ text: name, t: 0 }); st.outlinePulse = 1; sfx.seal();
    const zl = Math.min(ZHISOU.length - 1, st.milestone + 1);
    if (zl > st.zhisouLine) { st.zhisouLine = zl; say(st, '河曲智叟', ZHISOU[zl], 5); }
    st.milestone++;
  }
  // the mountain god
  const f = fearOf(st); st.fear = f.total; st.H = heightOf(st);
  const godLines = [[25, '山神：这家人……不会停吧？'], [50, '山神：子子孙孙……无穷匮也？'], [75, '山神：不行，得去禀告天帝。']];
  for (let i = 0; i < godLines.length; i++) if (st.fear >= godLines[i][0] && st.fearSeen <= i) { st.fearSeen = i + 1; st.godT = 7; say(st, '操蛇之神', godLines[i][1].replace('山神：', ''), 6); sfx.god(); }
  st.godT = Math.max(0, st.godT - dt);
  if (st.fear >= 100 && !st.ending) startEnding(st);
  if (st.ending) stepEnding(st, dt);
  // timers
  for (const s of st.subs) s.t += dt;
  while (st.subs.length && st.subs[0].t > st.subs[0].dur) st.subs.shift();
  for (const s of st.seals) s.t += dt; st.seals = st.seals.filter(s => s.t < 2.6);
  for (const p of st.pops) p.t += dt; st.pops = st.pops.filter(p => p.t < 1.6);
  st.outlinePulse = Math.max(0, st.outlinePulse - dt * 0.8);
  st.shop.msgT = Math.max(0, st.shop.msgT - dt);
  st.stats.maxHelpers = Math.max(st.stats.maxHelpers, st.counts.kid + st.counts.bot + st.counts.turtle + st.counts.giant);
  st.score = Math.floor(st.moved);
  st.saveT += dt; if (st.saveT > 10) { st.saveT = 0; saveGame(st); }
}

// ---- The ending: 帝感其诚，命夸娥氏二子负二山 --------------------------------------------------------
function startEnding(st) {
  st.ending = { t: 0, stage: 0 }; closeShop(st); releasePointer();
  say(st, '', '操蛇之神闻之，惧其不已也，告之于帝。', 4.5);
  sfx.god(); saveGame(st, true);
}
function stepEnding(st, dt) {
  const e = st.ending; e.t += dt;
  if (e.stage === 0 && e.t > 4.5) { e.stage = 1; say(st, '', '帝感其诚，命夸娥氏二子负二山——', 5); sfx.seal(); }
  if (e.stage === 1 && e.t > 10.5) { e.stage = 2; say(st, '', '一厝朔东，一厝雍南。', 5); }
  if (e.stage === 2 && e.t > 17) {
    e.stage = 3; st.seals.push({ text: '移山', t: 0 }); sfx.seal();
    st.gained = '自此，冀之南，汉之阴，无陇断焉。';
  }
}

// ---- Numbers, as people read them ------------------------------------------------------------------
function fmt(n) {
  if (!isFinite(n)) return '0';
  if (n < 10) return String(Math.floor(n * 10) / 10);
  if (n < 1e4) return String(Math.floor(n));
  for (const [u, c] of [[1e16, '京'], [1e12, '兆'], [1e8, '亿'], [1e4, '万']]) if (n >= u) { const v = n / u; return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v)) + ' ' + c; }
}
function fmtX(n) { return n < 10 ? n.toFixed(1) : fmt(n); }
function tripText(sec) {
  const y = sec / tune.yearSeconds;
  if (y >= 0.95) return `约 ${y.toFixed(1)} 年`;
  if (y * 12 >= 1) return `约 ${Math.round(y * 12)} 个月`;
  if (y * 365 >= 1) return `约 ${Math.round(y * 365)} 天`;
  return '转眼之间';
}

// ---- Saving, and what the family did while you were away ---------------------------------------
const canSave = !CHEAP && params.get('nosave') !== '1';
function saveGame(st, force) {
  if (!canSave || (!force && st.ending)) return;
  const keep = ['t', 'moved', 'movedGen', 'gong', 'gen', 'heir', 'gensPassed', 'genStart', 'tools', 'road', 'canal', 'counts', 'jobs', 'jobsTouched', 'milestone', 'fearSeen', 'firstKid', 'bought', 'zhisouLine', 'stats'];
  const o = { at: Date.now(), ended: !!st.ending };
  for (const k of keep) o[k] = st[k];
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) { /* storage full or blocked: play on */ }
}
function readSave() {
  if (!canSave) return null;
  try { const o = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return o && !o.ended ? o : null; } catch (e) { return null; }
}
function clearSave() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* nothing saved */ } }
/** Load a save into a fresh state; the time away is paid out once, at half pace, up to a cap. */
function loadSave(st, o) {
  for (const k of Object.keys(o)) if (k in st) st[k] = o[k];
  st.p.yaw = 0; setRoad(st.road); setCanal(canalCut(st.canal)); syncAgents(st);
  st.H = heightOf(st);
  const away = Math.min(tune.offlineCapSeconds, Math.max(0, (Date.now() - o.at) / 1000));
  if (away > 30) {
    const got = familyRate(st) * away * tune.offlineRate;
    if (got > 0) { credit(st, got, 0, 0, false); st.offlineMsg = `你不在的 ${Math.round(away / 60)} 分钟里，一家人又挑了 ${fmt(got)} 担。`; say(st, '', st.offlineMsg, 6); }
  }
  for (let i = 0; i < Math.min(60, st.moved / 50); i++) digMountain(W3.taixing, -10 + hash2(i, 3) * 22, faceStand(0) - 1.5 - hash2(i, 7) * 3, 2, 0.4, LAYERS[layerIndex(st.moved)].color);
}
