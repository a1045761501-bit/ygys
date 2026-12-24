// PROTOTYPE - NOT FOR PRODUCTION
// Question: 从一只箕畚挖到请来神话帮手，看着山一点点矮下去，这种由小到大的荒诞感能不能撑满一局？
// Date: 2026-12-21
// hud.js: everything drawn flat on top of the 3D view. Ink on paper panels, the stall, the title,
// pause and ending screens, the vermilion milestone seals, and the hints that teach by doing.
'use strict';

const INK = '#1b1a18', INK2 = '#4a463f', PAPER = 'rgba(241,234,218,0.9)', VERM = '#b8321c';
const SONG = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","SimSun",serif';
const KAI = '"Kaiti SC","STKaiti","KaiTi","BiauKai","Songti SC",serif';
let hudRows = []; // the stall's rows on screen, for the mouse

function txt(s, x, y, size, color, align, font, bold) {
  ctx.fillStyle = color || INK; ctx.font = `${bold ? 'bold ' : ''}${size}px ${font || SONG}`;
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function textW(s, size, font) { ctx.font = `${size}px ${font || SONG}`; return ctx.measureText(s).width; }
function wrap(s, maxW, size, font) {
  const out = []; let line = '';
  for (const ch of s) { if (textW(line + ch, size, font) > maxW && line) { out.push(line); line = ch; } else line += ch; }
  if (line) out.push(line);
  return out;
}
function panel(x, y, w, h, fill) {
  ctx.fillStyle = fill || PAPER; ctx.strokeStyle = 'rgba(27,26,24,0.85)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill(); ctx.stroke();
}
function bar(x, y, w, h, f, color) {
  ctx.fillStyle = 'rgba(27,26,24,0.12)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color || INK2; ctx.fillRect(x, y, w * clamp(f, 0, 1), h);
  ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
}
/** A brush arrow pointing at angle a (0 = up the screen). */
function inkArrow(x, y, a, size) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = INK; ctx.beginPath();
  ctx.moveTo(0, -size); ctx.lineTo(size * 0.62, -size * 0.1); ctx.lineTo(size * 0.2, -size * 0.18);
  ctx.lineTo(size * 0.14, size * 0.9); ctx.lineTo(-size * 0.14, size * 0.9); ctx.lineTo(-size * 0.2, -size * 0.18);
  ctx.lineTo(-size * 0.62, -size * 0.1); ctx.closePath(); ctx.fill();
  ctx.restore();
}
/** A vermilion seal with its characters cut out in white (阴文). */
function seal(cx, cy, size, s, alpha) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(cx, cy); ctx.rotate(-0.06);
  ctx.fillStyle = VERM; ctx.beginPath(); ctx.roundRect(-size / 2, -size / 2, size, size, size * 0.08); ctx.fill();
  ctx.strokeStyle = '#f6efe2'; ctx.lineWidth = size * 0.035; ctx.strokeRect(-size * 0.4, -size * 0.4, size * 0.8, size * 0.8);
  const chars = [...s], n = chars.length, cols = n > 2 ? 2 : 1, rows = Math.ceil(n / cols), cs = size * 0.72 / Math.max(rows, cols);
  chars.forEach((ch, i) => {
    const c = cols === 1 ? 0 : (cols - 1 - Math.floor(i / rows)), r = i % rows;
    txt(ch, (cols === 1 ? 0 : (c - 0.5) * cs), (r - (rows - 1) / 2) * cs, cs * 0.92, '#f6efe2', 'center', KAI, true);
  });
  ctx.restore();
}
const _pv = new THREE.Vector3();
function project(x, y, z) {
  _pv.set(x, y, z).project(W3.camera);
  return { x: (_pv.x + 1) / 2 * W, y: (1 - _pv.y) / 2 * H, on: _pv.z < 1 && Math.abs(_pv.x) < 1.05 && Math.abs(_pv.y) < 1.05 };
}

// ---- What to do next: one hint at a time, taught by doing -------------------------------------------
function currentHint(st) {
  const p = st.p, ds = dumpSpot(st), cap = famCap(st) * st.heir;
  const dDump = Math.hypot(p.x - ds.x, p.z - ds.z), dStall = Math.hypot(p.x - W3.stallPos.x, p.z - W3.stallPos.z);
  if (p.load > 0 && dDump < tune.dumpRange) return { text: `E　把土倒进${ds.name === '渤海' ? '渤海' : '渠边的船里'}` };
  if (dStall < 4.2) return { text: canPass(st) ? 'E　摊子：买东西，或者传位给下一代' : 'E　摊子：买工具、运法、帮手' };
  if (p.load >= cap - 1e-6) return { text: `筐满了：顺着路往东，挑到${ds.name}`, target: ds };
  if (st.moved === 0 && p.load === 0) return { text: p.target ? '按住左键（或空格）挖土' : '走到山壁跟前，按住左键（或空格）挖土' };
  const cheapest = shopItems(st).filter(i => !i.done && !i.locked && i.id !== 'pass').reduce((m, i) => Math.min(m, i.cost), 1e30);
  if (st.bought === 0 && st.gong >= cheapest) return { text: '功够了：回山脚的摊子买东西', target: { x: W3.stallPos.x, z: W3.stallPos.z, name: '摊子' } };
  if (canPass(st) && st.gensPassed === 0) return { text: `${HEADS[0]}满百岁了：去摊子传位给下一代`, target: { x: W3.stallPos.x, z: W3.stallPos.z, name: '摊子' } };
  if (st.jam < 1) return { text: '路上堵了：去摊子修路，或者请个头大的帮手' };
  if (st.bought > 0 && !st.jobsTouched) return { text: '按 1、2、3 给三个子孙换活' };
  if (p.load > 0) return { text: `挑满了再走更划算；挑到${ds.name}就能换功`, target: p.load >= cap * 0.5 ? ds : null };
  return null;
}

// ---- The play HUD -------------------------------------------------------------------------------------
function drawHUD(st) {
  const p = st.p, f = fearOf(st), yr = years(st), head = HEADS[Math.min(st.gen - 1, 8)];
  const age = Math.floor(HEAD_AGE[Math.min(st.gen - 1, 8)] + yr);
  const season = '春夏秋冬'[Math.floor((st.t / tune.yearSeconds % 1) * 4)];
  // top left: the calendar
  panel(14, 12, 318, 96);
  txt(`第${'一二三四五六七八九'[Math.min(st.gen - 1, 8)]}代 · ${head} · ${age} 岁`, 28, 34, 22, INK, 'left', KAI, true);
  txt(`第 ${Math.floor(st.t / tune.yearSeconds) + 1} 年 · ${season}　当家 ${Math.min(Math.floor(yr), tune.generationYears)}/${tune.generationYears} 年`, 28, 62, 17, INK);
  const walker = st.counts.bot ? 'bot' : 'son';
  txt(`挑一趟往返：${tripText(cycleTime(walker, st, st.jam))}`, 28, 88, 17, INK);
  // top centre: progress
  const ms = MILESTONES[Math.min(st.milestone, MILESTONES.length - 1)], prev = st.milestone ? MILESTONES[st.milestone - 1][0] : 0;
  panel(W / 2 - 230, 12, 460, 96);
  txt(`已移 ${fmt(st.moved)} 担`, W / 2, 36, 28, INK, 'center', KAI, true);
  bar(W / 2 - 200, 56, 400, 8, st.milestone >= MILESTONES.length ? 1 : (Math.log10(1 + st.moved) - Math.log10(1 + prev)) / (Math.log10(1 + ms[0]) - Math.log10(1 + prev)));
  txt(st.milestone >= MILESTONES.length ? '再挑下去，山神要受不了了' : `下一个目标：${ms[1]}（还差 ${fmt(ms[0] - st.moved)} 担）`, W / 2, 78, 16, INK);
  txt(`太形、王屋尚高 ${fmt(Math.round(10000 * W3.taixing.group.scale.y))} 仞`, W / 2, 98, 15, INK2);
  // top right: merit and pace
  panel(W - 290, 12, 276, 96);
  txt(`功 ${fmt(st.gong)}`, W - 276, 36, 26, INK, 'left', KAI, true);
  txt(`全家一年挑 ${fmt(familyRate(st) * tune.yearSeconds)} 担`, W - 276, 64, 17, INK);
  txt(st.heir > 1.001 ? `祖传加成 ${fmtX(st.heir)} 倍` : '还没有祖传加成', W - 276, 88, 17, INK2);
  if (muted) txt('静音', W - 34, 36, 16, INK2, 'right');
  // right edge: the mountain god's fear, moving soil in ink and generations in vermilion
  panel(W - 92, 122, 78, 330);
  txt('山神', W - 53, 142, 17, INK, 'center', KAI, true);
  txt('惶恐', W - 53, 162, 17, INK, 'center', KAI, true);
  const bx = W - 64, by = 178, bh = 234;
  ctx.fillStyle = 'rgba(27,26,24,0.12)'; ctx.fillRect(bx, by, 22, bh);
  const hm = bh * f.move / 100, hg = bh * Math.min(f.gen, 100 - f.move) / 100;
  ctx.fillStyle = INK2; ctx.fillRect(bx, by + bh - hm, 22, hm);
  ctx.fillStyle = VERM; ctx.fillRect(bx, by + bh - hm - hg, 22, hg);
  ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.strokeRect(bx, by, 22, bh);
  txt(`${Math.floor(st.fear)}%`, W - 53, 432, 17, INK, 'center');
  // bottom left: the three sons
  panel(14, 548, 338, 158);
  txt('子孙（机器人）· 按 1 2 3 换活', 28, 570, 16, INK2);
  const names = SON_NAMES[Math.min(st.gen - 1, SON_NAMES.length - 1)];
  const jobDesc = { carry: '自己挑去渤海', ken: '往土堆里挖土', kou: `全家挖得快 +${Math.round(tune.kouBonus * 100)}%` };
  st.jobs.forEach((j, i) => {
    txt(`${i + 1}`, 30, 600 + i * 28, 19, INK, 'left', KAI, true);
    txt(`${names[i]}　${JOBS[j]}`, 52, 600 + i * 28, 19, INK, 'left', KAI);
    txt(jobDesc[j], 186, 600 + i * 28, 15, INK2);
  });
  txt(`山脚土堆 ${fmt(st.pile)} 担　土层：${LAYERS[layerIndex(st.moved)].name}`, 28, 686, 15, INK2);
  // bottom right: helpers and the road
  const rows = [];
  for (const [k, n] of [['kid', '邻家小孩'], ['bot', '偃师机关人'], ['turtle', '巨鳌'], ['giant', '龙伯国巨人']]) if (st.counts[k]) rows.push(`${n}　${st.counts[k]} 位`);
  rows.push(`路：${ROAD_NAMES[st.road]}　路上 ${Math.round(walkersOnRoad(st))}/${roadRoom(st.road)} 人`);
  if (st.canal) rows.push(`渠：${CANAL_NAMES[st.canal].replace('开渠·', '')}`);
  if (st.jam < 1) rows.push(`路上堵了，只能走 ${Math.round(st.jam * 100)}% 的快`);
  const rh = 24, ph = 18 + rows.length * rh;
  panel(W - 310, H - 14 - ph, 296, ph);
  rows.forEach((r, i) => txt(r, W - 296, H - 14 - ph + 21 + i * rh, 16, i === rows.length - 1 && st.jam < 1 ? VERM : INK));
  // the crosshair, and what the hoe is pointed at
  const cx = W / 2, cy = H / 2;
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, p.target ? 9 : 4, 0, Math.PI * 2); ctx.stroke();
  if (p.target) {
    const L = layerIndex(st.moved), hard = L > 0 && !st.tools[LAYERS[L].tool];
    const lt = LAYERS[L].name + (hard ? ` · 要${LAYERS[L].toolName}` : ''), lw = textW(lt, 16) + 18;
    panel(cx - lw / 2, cy + 18, lw, 24, 'rgba(241,234,218,0.86)'); txt(lt, cx, cy + 30, 16, INK, 'center');
  }
  if (p.denyT > 0) { panel(cx - 240, cy + 46, 480, 34); txt(p.deny, cx, cy + 63, 17, INK, 'center'); }
  // the basket
  const cap = famCap(st) * st.heir;
  panel(W / 2 - 170, H - 58, 340, 44);
  txt(`筐里 ${fmt(p.load)} / ${fmt(cap)} 担`, W / 2 - 154, H - 36, 17, INK);
  bar(W / 2 - 6, H - 42, 160, 12, p.load / cap, '#7a4c2c');
  // the hint, with an arrow towards where to go
  const hint = st.shop.open ? null : currentHint(st);
  if (hint) {
    const w = Math.max(300, textW(hint.text, 19) + 40);
    panel(W / 2 - w / 2, H - 104, w, 36);
    txt(hint.text, W / 2, H - 86, 19, INK, 'center');
    if (hint.target) {
      const dx = hint.target.x - p.x, dz = hint.target.z - p.z;
      const rel = Math.atan2(dx, -dz) + p.yaw; // 0 = straight ahead
      inkArrow(cx, cy - 74, rel, 22);
      const tl = `${hint.target.name} ${Math.round(Math.hypot(dx, dz))} 步`, tw = textW(tl, 16) + 18;
      panel(cx - tw / 2, cy - 48, tw, 24, 'rgba(241,234,218,0.86)'); txt(tl, cx, cy - 36, 16, INK, 'center');
    }
  }
  drawFloating(st);
}

/** Things tied to the world: name tags over the sons, soil counts popping up, subtitles, seals. */
function drawFloating(st) {
  const taken = [];
  const free = (x, y, w, h) => { for (const r of taken) if (x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1]) return false; taken.push([x, y, w, h]); return true; };
  // keep tags clear of the panels and the middle of the screen
  taken.push([0, 0, 340, 112], [W / 2 - 236, 0, 472, 112], [W - 296, 0, 296, 112], [W - 96, 118, 96, 340], [0, 540, 360, 180], [W - 316, 520, 316, 200], [W / 2 - 176, H - 112, 352, 112], [W / 2 - 120, H / 2 - 110, 240, 170]);
  const names = SON_NAMES[Math.min(st.gen - 1, SON_NAMES.length - 1)];
  st.agents.son.forEach((a, i) => {
    const d = Math.hypot(a.x - st.p.x, a.z - st.p.z);
    if (d > 40) return;
    const s = project(a.x, a.y + 2.15, a.z);
    const label = `${names[i]}·机器人`, w = textW(label, 15) + 12;
    if (s.on && free(s.x - w / 2, s.y - 12, w, 24)) { panel(s.x - w / 2, s.y - 12, w, 24, 'rgba(241,234,218,0.82)'); txt(label, s.x, s.y, 15, INK, 'center'); }
  });
  for (const pp of st.pops) {
    const s = project(pp.x, pp.y + pp.t * 1.6, pp.z), w = textW(pp.text, 20, KAI) + 10;
    if (s.on && free(s.x - w / 2, s.y - 13, w, 26)) txt(pp.text, s.x, s.y, 20, INK, 'center', KAI, true);
  }
  // subtitles: who speaks, and the line
  const sub = st.subs[0];
  if (sub) {
    const lines = wrap((sub.who ? sub.who + '：' : '') + sub.text, 700, 20, KAI);
    const h = 16 + lines.length * 28;
    panel(W / 2 - 370, H - 160 - h, 740, h, 'rgba(241,234,218,0.93)');
    lines.forEach((l, i) => txt(l, W / 2, H - 160 - h + 22 + i * 28, 20, sub.who === '操蛇之神' ? VERM : INK, 'center', KAI));
  }
  for (const s of st.seals) {
    const k = s.t < 0.22 ? 2.4 - 1.4 * (s.t / 0.22) : 1, a = s.t > 2.1 ? Math.max(0, 1 - (s.t - 2.1) / 0.5) : 1;
    seal(W - 220, 300, 104 * k, s.text, a);
  }
}

// ---- The stall --------------------------------------------------------------------------------------
function drawShop(st) {
  const items = shopItems(st);
  hudRows = [];
  ctx.fillStyle = 'rgba(27,26,24,0.28)'; ctx.fillRect(0, 0, W, H);
  panel(70, 40, W - 140, H - 80, 'rgba(241,234,218,0.97)');
  txt('山脚的摊子', 100, 76, 28, INK, 'left', KAI, true);
  txt(`功 ${fmt(st.gong)}`, W - 100, 76, 26, INK, 'right', KAI, true);
  const cols = [['工具', 92, 262], ['运法', 372, 262], ['帮手', 652, 286], ['传位', 956, 254]];
  cols.forEach(([n, x]) => txt(n, x + 10, 116, 21, INK, 'left', KAI, true));
  const counters = [0, 0, 0, 0];
  items.forEach((it, idx) => {
    const [, x, w] = cols[it.col], r = counters[it.col]++;
    const y = 134 + r * (it.col === 3 ? 0 : 94), h = it.col === 3 ? 300 : 88;
    const sel = st.shop.sel === idx, hover = st.shop.hover === idx;
    const afford = !it.done && !it.locked && st.gong >= it.cost;
    ctx.fillStyle = it.done ? 'rgba(27,26,24,0.05)' : sel || hover ? 'rgba(154,91,52,0.16)' : 'rgba(255,255,255,0.35)';
    ctx.strokeStyle = sel ? INK : 'rgba(27,26,24,0.45)'; ctx.lineWidth = sel ? 2.5 : 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill(); ctx.stroke();
    hudRows.push({ x, y, w, h, idx });
    const dim = it.done || it.locked ? INK2 : INK;
    txt(it.name, x + 10, y + 18, 18, dim, 'left', KAI, true);
    if (it.col === 3) {
      let yy = y + 46;
      for (const l of wrap(it.desc, w - 20, 15)) { txt(l, x + 10, yy, 15, INK2); yy += 22; }
      yy += 6;
      for (const l of wrap(it.eff, w - 20, 15)) { txt(l, x + 10, yy, 15, INK); yy += 22; }
      txt(it.locked ? it.locked : 'Enter 或点击：传位', x + 10, y + h - 20, 16, it.locked ? INK2 : VERM, 'left', KAI, true);
      return;
    }
    txt(it.locked || it.desc, x + 10, y + 42, 15, INK2);
    if (it.eff && !it.locked) txt(it.eff, x + 10, y + 63, 15, INK);
    if (!it.done) txt(`${fmt(it.cost)} 功`, x + w - 10, y + 18, 17, afford ? INK : INK2, 'right', SONG, afford);
    else if (it.cost === 0 && it.col !== 3 && !it.eff) { /* finished line */ } else txt('已有', x + w - 10, y + 18, 16, INK2, 'right');
  });
  txt('点一下或 Enter 买；方向键选；E 或 Esc 关上。不关摊子，家里人也照样在挑。', W / 2, H - 62, 16, INK2, 'center');
  if (st.shop.msgT > 0) { panel(W / 2 - 200, H - 120, 400, 36); txt(st.shop.msg, W / 2, H - 102, 18, INK, 'center', KAI, true); }
  return items;
}

// ---- Screens -----------------------------------------------------------------------------------------
function drawTitle(save) {
  ctx.fillStyle = 'rgba(241,234,218,0.35)'; ctx.fillRect(0, 0, W, H);
  txt('愚公移山', W / 2, 150, 104, INK, 'center', KAI, true);
  txt('太形、王屋二山，方七百里，高万仞。北山愚公者，年且九十，面山而居。', W / 2, 238, 21, INK, 'center', KAI);
  panel(W / 2 - 300, 272, 600, 246);
  CONTROLS.forEach((c, i) => txt(c, W / 2, 302 + i * 34, 19, INK, 'center'));
  if (save) {
    txt(`Enter　接着挖（第${'一二三四五六七八九'[Math.min(save.gen - 1, 8)]}代 · 已移 ${fmt(save.moved)} 担）`, W / 2, 556, 24, INK, 'center', KAI, true);
    txt('N　新开一局（清掉存档）', W / 2, 594, 19, INK2, 'center', KAI);
  } else txt('Enter　开始挖山', W / 2, 562, 28, INK, 'center', KAI, true);
  txt('这一版：你是愚公，三个子孙由机器人扮演；和朋友联机要服务器，这一版不做。', W / 2, H - 40, 16, INK2, 'center');
}
function drawPause(confirmR) {
  ctx.fillStyle = 'rgba(27,26,24,0.3)'; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 320, 120, 640, 470, 'rgba(241,234,218,0.97)');
  txt('歇一歇', W / 2, 170, 44, INK, 'center', KAI, true);
  txt('P 或点一下画面：接着挖　M：静音', W / 2, 220, 19, INK, 'center');
  CONTROLS.forEach((c, i) => txt(c, W / 2, 268 + i * 32, 17, INK2, 'center'));
  txt(confirmR ? '再按一次 R：清掉存档，从头再来' : 'R：重新开始', W / 2, 540, 19, confirmR ? VERM : INK, 'center', KAI, true);
}
function drawResults(st, realSec) {
  ctx.fillStyle = 'rgba(241,234,218,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 360, 110, 720, 470, 'rgba(241,234,218,0.97)');
  txt('自此，冀之南，汉之阴，无陇断焉。', W / 2, 170, 36, INK, 'center', KAI, true);
  const lines = [
    `一家人共移土 ${fmt(st.moved)} 担`,
    `传了 ${st.gensPassed} 代，历时 ${Math.floor(st.t / tune.yearSeconds)} 年（你实打实挖了 ${Math.floor(realSec / 60)} 分 ${Math.floor(realSec % 60)} 秒）`,
    `帮手最多时 ${st.stats.maxHelpers} 位，你亲手挑了 ${st.stats.trips} 趟`,
    `最后一代祖传加成 ${fmtX(st.heir)} 倍`,
  ];
  lines.forEach((l, i) => txt(l, W / 2, 248 + i * 42, 21, INK, 'center'));
  seal(W / 2, 460, 92, '移山', 1);
  txt('Enter　再从一只箕畚挖起', W / 2, 548, 22, INK, 'center', KAI, true);
}
