// آلپ و آیسل — بازی دو نفره که آلپ طراحی کرده است
'use strict';
(() => {
const $ = s => document.querySelector(s);
const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const approach = (v, t, s) => v < t ? Math.min(v + s, t) : Math.max(v - s, t);
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const rnd = (a, b) => a + Math.random() * (b - a);

const cv = $('#c'), ctx = cv.getContext('2d');
const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
const FONT = 'Vazirmatn, Tahoma, sans-serif';

// ---------- تصاویر ----------
const IMG = {};
['alp', 'aysel', 'boss', 'blob1', 'blob2', 'giant', 'ball', 'dollb', 'dollo'].forEach(n => { const i = new Image(); i.src = 'assets/' + n + '.png'; IMG[n] = i; });

// ---------- ثابت‌ها ----------
const VH = 470, GRAV = 2000, SPEED = 270, JUMPV = 770, DT = 1 / 120;
const COL = { alp: '#f28c28', aysel: '#2f8fe0' };

// =====================================================================
//                                صدا و موسیقی
// =====================================================================
const Audio = (() => {
  let ac = null, master, musicGain, sfxGain, timer = null, song = null, step = 0, nextT = 0, muted = false;
  try { muted = localStorage.getItem('alpMute') === '1'; } catch (e) {}
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = muted ? 0 : 0.8; master.connect(ac.destination);
    musicGain = ac.createGain(); musicGain.gain.value = 0.32; musicGain.connect(master);
    sfxGain = ac.createGain(); sfxGain.gain.value = 0.6; sfxGain.connect(master);
    const len = ac.sampleRate * 0.5, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    Audio.noise = b;
  }
  function tone(t, freq, dur, type, vol, dest, slideTo) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || musicGain); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, vol, hp, dest) {
    const s = ac.createBufferSource(); s.buffer = Audio.noise;
    const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || musicGain); s.start(t); s.stop(t + dur + 0.02);
  }
  // آهنگ‌ها: هر خانه یک «هشتم» است. null = سکوت
  const _ = null;
  const SONGS = {
    main: {
      bpm: 138,
      chords: [60, 67, 57, 65, 60, 67, 57, 65, 65, 60, 67, 60, 65, 60, 67, 67], // ریشه‌ی آکورد در هر میزان
      minor: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      mel: [
        72, 76, 79, 76, 72, 76, 79, 84, 74, 79, 83, 79, 74, 79, 83, 86,
        76, 72, 69, 72, 76, 79, 76, 72, 77, 76, 74, 72, 74, _, 72, _,
        79, _, 79, 81, 79, 76, 72, _, 79, _, 79, 81, 83, 81, 79, _,
        76, _, 76, 77, 76, 74, 72, 74, 77, 76, 74, 76, 72, _, _, _,
        77, _, 81, _, 84, 81, 77, 81, 79, _, 76, _, 72, 76, 79, 76,
        74, 76, 77, 79, 81, 79, 77, 74, 76, 72, 76, 79, 84, _, 79, _,
        77, 77, 81, 81, 84, 84, 81, 77, 76, 76, 79, 79, 84, 84, 79, 76,
        74, _, 79, _, 83, _, 86, _, 84, _, 72, _, 84, _, _, _
      ]
    },
    boss: {
      bpm: 156,
      chords: [57, 53, 60, 55, 57, 53, 60, 64],
      minor: [1, 0, 0, 0, 1, 0, 0, 0],
      mel: [
        69, 72, 76, 72, 69, 72, 76, 81, 77, 76, 74, 72, 74, 72, 69, 72,
        72, 76, 79, 76, 84, 79, 76, 79, 79, 77, 76, 74, 71, 74, 79, 83,
        81, _, 81, 79, 81, 84, 81, 79, 77, _, 77, 76, 77, 81, 77, 76,
        76, _, 79, _, 84, _, 79, 76, 80, 80, 83, 83, 88, _, 83, _
      ]
    }
  };
  function schedule() {
    if (!song || !ac) return;
    const sp = 60 / song.bpm / 2; // هر هشتم
    while (nextT < ac.currentTime + 0.15) {
      const t = nextT, bar = Math.floor(step / 8) % song.chords.length, beat = step % 8;
      const root = song.chords[bar], minor = song.minor[bar];
      const m = song.mel[step % song.mel.length];
      if (m != null) { tone(t, mtof(m), sp * 0.9, 'square', 0.12); tone(t, mtof(m + 12), sp * 0.5, 'triangle', 0.05); }
      // بیس
      const bn = root - 24 + (beat % 2 ? 12 : 0);
      tone(t, mtof(bn), sp * 0.8, 'triangle', 0.32);
      // آرپژ
      const third = minor ? 3 : 4, arp = [0, third, 7, 12][beat % 4];
      tone(t, mtof(root + arp), sp * 0.4, 'sawtooth', 0.025);
      // درام
      if (beat % 4 === 0) tone(t, 140, 0.18, 'sine', 0.6, musicGain, 40);
      if (beat % 4 === 2) noise(t, 0.12, 0.25, 1800);
      noise(t, 0.04, beat % 2 ? 0.05 : 0.09, 7000);
      nextT += sp; step++;
    }
  }
  return {
    init,
    play(name) {
      init(); if (!ac) return;
      if (song === SONGS[name]) return;
      song = SONGS[name]; step = 0; nextT = ac.currentTime + 0.1;
      if (!timer) timer = setInterval(schedule, 25);
    },
    stop() { song = null; },
    get muted() { return muted; },
    toggle() {
      muted = !muted; try { localStorage.setItem('alpMute', muted ? '1' : '0'); } catch (e) {}
      if (master) master.gain.value = muted ? 0 : 0.8;
      return muted;
    },
    sfx(name) {
      if (!ac || muted) return; const t = ac.currentTime, d = sfxGain;
      switch (name) {
        case 'jump': tone(t, 380, 0.16, 'square', 0.15, d, 760); break;
        case 'star': tone(t, 1046, 0.09, 'square', 0.15, d); tone(t + 0.08, 1568, 0.18, 'square', 0.15, d); break;
        case 'stomp': tone(t, 300, 0.2, 'square', 0.2, d, 60); noise(t, 0.12, 0.3, 800, d); break;
        case 'hurt': tone(t, 500, 0.3, 'sawtooth', 0.15, d, 120); break;
        case 'click': tone(t, 900, 0.06, 'square', 0.15, d); tone(t + 0.05, 1200, 0.06, 'square', 0.12, d); break;
        case 'door': tone(t, 200, 0.25, 'triangle', 0.3, d, 400); break;
        case 'boom': tone(t, 120, 0.5, 'sine', 0.7, d, 30); noise(t, 0.35, 0.4, 200, d); break;
        case 'zap': tone(t, 300, 0.6, 'sawtooth', 0.2, d, 1800); tone(t, 600, 0.6, 'square', 0.12, d, 2400); break;
        case 'poof': noise(t, 0.25, 0.25, 2500, d); break;
        case 'flag': [660, 880, 1100].forEach((f, i) => tone(t + i * 0.07, f, 0.12, 'triangle', 0.2, d)); break;
        case 'win': [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(t + i * 0.11, f, 0.2, 'square', 0.15, d)); break;
      }
    }
  };
})();

// =====================================================================
//                                مراحل
// =====================================================================
// کمک‌کننده‌ها
function block(x, y, w, h, kind) { return { x, y, w, h, kind: kind || 'ground' }; }

const LEVELS = [
  // ---------------- مرحله ۱: باغ شاد ----------------
  () => {
    const G = 560, LH = 720, B = LH + 60;
    return {
      name: 'مرحله ۱: باغ شاد', theme: 'garden', W: 3300, H: LH,
      solids: [
        block(0, G, 900, B - G), block(1020, G, 1280, B - G), block(2300, 390, 400, B - 390),
        block(2700, G, 600, B - G),
        block(420, 450, 130, 26, 'float'), block(640, 370, 110, 26, 'float'),
        block(1180, 470, 110, 26, 'float'),
        block(-40, -200, 40, B + 200, 'wall'), block(3300, -200, 40, B + 200, 'wall'),
      ],
      plates: [{ id: 'a', x: 1540, y: G }, { id: 'b', x: 1810, y: G }, { id: 'lv', x: 2440, y: 390, latch: true }],
      devices: [
        { type: 'gate', x: 1700, y: -200, w: 34, h: G + 200, link: ['a', 'b'] },
        { type: 'appear', rects: [{ x: 2170, y: 500, w: 62, h: 60 }, { x: 2232, y: 445, w: 68, h: 115 }], link: ['lv'] },
      ],
      stars: [[200, 500], [485, 400], [695, 320], [960, 450], [1235, 420], [1400, 500], [1760, 480], [2500, 330], [2900, 500], [3050, 470]],
      blobs: [{ x: 1300, y: G, x0: 1100, x1: 1500, img: 'blob1' }, { x: 2900, y: G, x0: 2760, x1: 3080, img: 'blob2' }],
      checkpoints: [{ x: 90, y: G }, { x: 1080, y: G }, { x: 1880, y: G }, { x: 2760, y: G }],
      signs: [
        { x: 260, y: G, t: 'با هم برید تا خونه! 🏠' },
        { x: 1440, y: G, t: 'یکی روی دکمه بایسته،\nاون یکی رد بشه!' },
        { x: 2040, y: G, t: 'یکی بره رو سرِ\nاون یکی و بپره بالا!' },
        { x: 2600, y: 390, t: 'اهرم رو بزن\nتا پله بیاد!' },
      ],
      goal: { x: 3120, y: G },
      boosts: [{ standX: 2256, wallX: 2300, topY: 390, zoneX0: 1950, link: 'lv' }],
      start: [{ x: 120, y: G }, { x: 60, y: G }],
    };
  },
  // ---------------- مرحله ۲: سرزمین ابرها ----------------
  () => {
    const G = 900, LH = 1040, B = LH + 60, T = 560;
    return {
      name: 'مرحله ۲: سرزمین ابرها', theme: 'clouds', W: 2800, H: LH,
      solids: [
        block(0, G, 800, B - G), block(800, T, 700, B - T),
        block(260, 790, 120, 26, 'float'), block(450, 710, 110, 26, 'float'),
        block(1590, 540, 150, 30, 'cloud'),
        block(2200, T, 600, B - T),
        block(-40, -200, 40, B + 200, 'wall'), block(2800, -200, 40, B + 200, 'wall'),
      ],
      plates: [{ id: 'pb', x: 560, y: G }, { id: 'pt', x: 880, y: T }, { id: 'c', x: 2290, y: T }, { id: 'd', x: 2520, y: T }],
      devices: [
        { type: 'lift', x: 700, w: 100, h: 22, yDown: G - 22, yUp: T, link: ['pb', 'pt'], bottomPlate: 'pb', topPlate: 'pt' },
        { type: 'mover', x0: 1765, x1: 2030, y: 520, w: 170, h: 28, speed: 100 },
        { type: 'gate', x: 2420, y: -200, w: 34, h: T + 200, link: ['c', 'd'] },
      ],
      stars: [[150, 850], [320, 740], [505, 660], [750, 600], [1000, 500], [1200, 500], [1665, 480], [1900, 440], [2350, 500], [2650, 500]],
      blobs: [{ x: 1150, y: T, x0: 980, x1: 1440, img: 'blob2' }, { x: 300, y: G, x0: 120, x1: 520, img: 'blob1' }],
      checkpoints: [{ x: 80, y: G }, { x: 960, y: T }, { x: 1700, y: 540 }, { x: 2240, y: T }],
      signs: [
        { x: 420, y: G, t: 'یکی رو دکمه بایسته\nتا آسانسور بره بالا' },
        { x: 1300, y: T, t: 'رو ابرِ متحرک بپر!\nمواظب باش نیفتی' },
        { x: 2350, y: T, t: 'باز هم کمکِ هم!' },
      ],
      goal: { x: 2620, y: T },
      start: [{ x: 110, y: G }, { x: 50, y: G }],
    };
  },
  // ---------------- مرحله ۳: غول صورتی ----------------
  () => {
    const G = 560, LH = 720, B = LH + 60;
    return {
      name: 'مرحله ۳: غول صورتی!', theme: 'boss', W: 1300, H: LH, boss: true,
      solids: [
        block(0, G, 1300, B - G),
        block(240, 420, 150, 24, 'float'), block(910, 420, 150, 24, 'float'), block(560, 320, 180, 24, 'float'),
        block(-40, -200, 80, B + 200, 'wall'), block(1260, -200, 80, B + 200, 'wall'),
      ],
      plates: [{ id: 'bl', x: 80, y: G }, { id: 'br', x: 1156, y: G }],
      devices: [], stars: [], blobs: [],
      checkpoints: [{ x: 200, y: G }],
      signs: [{ x: 650, y: G, t: 'وقتی غول گیج شد، هر دو\nروی دکمه‌ها بایستید!', small: true }],
      start: [{ x: 1000, y: G }, { x: 260, y: G }],
    };
  },
  // ---------------- مرحله ۴: فرار از غول زرد (طراحی آلپ) ----------------
  () => {
    const G = 560, LH = 720, B = LH + 60;
    return {
      name: 'مرحله ۴: فرار از غول زرد!', theme: 'chase', kind: 'chase', W: 2900, H: LH, giantStop: 1900, fence: 1905,
      solids: [
        block(0, G, 1150, B - G), block(1270, G, 1630, B - G),
        block(500, 450, 120, 26, 'float'), block(860, 430, 120, 26, 'float'), block(1500, 450, 140, 26, 'float'),
        block(-40, -200, 40, B + 200, 'wall'), block(2860, -200, 80, B + 200, 'wall'),
      ],
      plates: [{ id: 'k1', x: 2560, y: G }, { id: 'k2', x: 2770, y: G }],
      devices: [{ type: 'gate', x: 2700, y: -200, w: 34, h: G + 200, link: ['k1', 'k2'], keyGate: true }],
      stars: [[300, 500], [560, 400], [920, 380], [1210, 440], [1400, 500], [1570, 400], [1800, 500], [2100, 500], [2250, 500], [2620, 470]],
      blobs: [{ x: 1700, y: G, x0: 1600, x1: 1880, img: 'blob1' }],
      checkpoints: [{ x: 160, y: G }, { x: 1300, y: G }, { x: 2000, y: G }],
      signs: [
        { x: 300, y: G, t: 'فرار کنید!\nغول زرد داره میاد! 🏃' },
        { x: 2080, y: G, t: 'غول از حصار رد نمیشه 😅\nحالا کلید فانوس رو پیدا کنید' },
        { x: 2490, y: G, t: 'یکی دکمه رو نگه داره،\nاون یکی کلید رو بیاره 🔑' },
      ],
      goal: { x: 2230, y: G, lantern: true, needKey: true },
      key: { x: 2820, y: 480, got: false },
      start: [{ x: 360, y: G }, { x: 300, y: G }],
    };
  },
  // ---------------- مرحله ۵: داخل فانوس ----------------
  () => {
    const G = 560, LH = 720, B = LH + 60;
    return {
      name: 'مرحله ۵: داخل فانوس', theme: 'lantern', kind: 'giant', arena: true, W: 1300, H: LH,
      solids: [
        block(0, G, 1300, B - G),
        block(300, 420, 140, 24, 'float'), block(860, 420, 140, 24, 'float'),
        block(-40, -200, 80, B + 200, 'wall'), block(1260, -200, 80, B + 200, 'wall'),
      ],
      plates: [{ id: 'dl', x: 44, y: G }, { id: 'dr', x: 1192, y: G }, { id: 'pk', x: 618, y: G }],
      devices: [], stars: [], blobs: [],
      checkpoints: [{ x: 500, y: G }],
      signs: [
        { x: 330, y: G, t: 'رو دکمه‌ی عروسک بایست\nتا غول بره سراغ عروسک!', low: true },
        { x: 960, y: G, t: 'غول گیج شد؟ دکمه‌ی وسط رو بزن\nتا غول صورتی کمک کنه! 💗', low: true },
      ],
      start: [{ x: 1000, y: G }, { x: 260, y: G }],
    };
  },
  // ---------------- مرحله ۶: توپ سیاه ----------------
  () => {
    const G = 560, LH = 720, B = LH + 60;
    return {
      name: 'مرحله ۶: توپ سیاه', theme: 'ball', kind: 'ball', arena: true, boss: true, W: 1300, H: LH,
      solids: [
        block(0, G, 1300, B - G),
        block(160, 440, 170, 26, 'float'), block(565, 440, 170, 26, 'float'), block(970, 440, 170, 26, 'float'),
        block(360, 320, 170, 26, 'float'), block(770, 320, 170, 26, 'float'),
        block(-40, -200, 80, B + 200, 'wall'), block(1260, -200, 80, B + 200, 'wall'),
      ],
      plates: [], devices: [], blobs: [],
      stars: [[245, 400], [650, 400], [1055, 400], [445, 280], [855, 280]],
      checkpoints: [{ x: 600, y: G }],
      signs: [{ x: 650, y: G, t: 'تفنگ‌ها خودشون شلیک می‌کنن!\nهر دو با هم بزنید، رو سکوها تندتر 🔫', low: true }],
      start: [{ x: 1000, y: G }, { x: 260, y: G }],
    };
  },
];

// =====================================================================
//                                وضعیت بازی
// =====================================================================
const S = {
  mode: '2p', li: 0, state: 'menu', lv: null, players: [], parts: [], t: 0, shake: 0,
  cams: [{ x: 0, y: 0 }, { x: 0, y: 0 }], cp: null, starsGot: 0, starsTotal: 0, boss: null, waves: [],
  beam: 0, doneT: 0, msgs: [],
};
let unlocked = 1;
try { unlocked = Math.max(1, +localStorage.getItem('alpUnlocked') || 1); } catch (e) {}

function makePlayer(i, pos) {
  const isAlp = i === 0;
  return {
    i, name: isAlp ? 'آلپ' : 'آیسل', img: isAlp ? 'alp' : 'aysel', color: isAlp ? COL.alp : COL.aysel,
    x: pos.x, y: pos.y - 54, w: 40, h: 54, vx: 0, vy: 0, face: 1, onGround: false, ground: null,
    coyote: 0, jumpCD: 0, hurt: 0, dx: 0, dy: 0, anim: 0, squash: 0, wasGround: true,
    ai: !isAlp && S.mode === '1p', aiJ: 0, aiStuck: 0, aiLastX: 0, aiWait: 0,
  };
}

function loadLevel(li) {
  S.li = li; const L = LEVELS[li](); S.lv = L;
  L.plates.forEach(p => { p.w = 64; p.pressed = false; p.on = false; });
  L.devices.forEach(d => {
    d.active = false; d.t = 0;
    if (d.type === 'lift') { d.y = d.yDown; d.dx = 0; d.dy = 0; }
    if (d.type === 'mover') { d.x = d.x0; d.dir = 1; d.dx = 0; d.dy = 0; }
  });
  L.stars = L.stars.map(([x, y]) => ({ x, y, got: false }));
  L.blobs = L.blobs.map(b => mkBlob(b.x, b.y, b.x0, b.x1, b.img));
  L.checkpoints.forEach((c, k) => c.on = k === 0);
  S.cp = L.checkpoints[0];
  S.players = [makePlayer(0, L.start[0]), makePlayer(1, L.start[1])];
  S.starsGot = 0; S.starsTotal = L.stars.length; S.parts = []; S.waves = []; S.beam = 0; S.doneT = 0; S.msgs = [];
  S.boss = L.boss ? mkBoss() : null;
  if (S.boss && L.kind === 'ball') { S.boss.evil = true; S.boss.hp = 0; }
  S.giant = L.kind === 'chase' ? mkGiant(-260, 560) : null;
  S.gb = L.kind === 'giant' ? { giant: Object.assign(mkGiant(565, 560), { state: 'wait' }), dolls: [{ x: 150, plate: 'dl', img: 'dollb', cool: 0, knock: 0 }, { x: 1150, plate: 'dr', img: 'dollo', cool: 0, knock: 0 }], pink: null } : null;
  S.ball = L.kind === 'ball' ? { x: 650, y: 235, t: 0, hp: 6, last: [-9, -9], flash: 0, good: false } : null;
  S.shots = [];
  buildArt(L);
  S.players.forEach((p, k) => { const c = S.cams[k]; c.x = p.x - 300; c.y = p.y - 330; });
  S.state = 'play';
  Audio.play(L.boss ? 'boss' : 'main');
  toast(L.name);
  updateHud();
}

function mkBlob(x, G, x0, x1, img) {
  return { x, y: G - 50, w: 50, h: 50, x0, x1, dir: Math.random() < .5 ? -1 : 1, speed: 70, alive: true, dead: 0, img, vy: 0, air: false, t: Math.random() * 6 };
}

// =====================================================================
//                                ورودی
// =====================================================================
const keys = {};
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (S.state === 'play') pauseGame(); else if (S.state === 'pause') resumeGame(); }
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; pointers.clear(); });

const pointers = new Map();
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); Audio.init();
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
});
cv.addEventListener('pointermove', e => { const p = pointers.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; } });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => cv.addEventListener(n, e => pointers.delete(e.pointerId)));
cv.addEventListener('contextmenu', e => e.preventDefault());

let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
}
addEventListener('resize', resize); resize();

// نماها: در حالت دو نفره صفحه دو نیم می‌شود. چپ = آیسل، راست = آلپ (مثل نقاشی آلپ)
function views() {
  if (S.lv && S.lv.arena) return [{ x: 0, w: W, p: 0, shared: true }];
  if (S.mode === '1p') return [{ x: 0, w: W, p: 0 }];
  const hw = W / 2;
  return [{ x: 0, w: hw, p: 1 }, { x: hw, w: W - hw, p: 0 }];
}
function viewScale() { return S.lv && S.lv.arena ? Math.min(H / VH, W / 1300) : H / VH; }

function buttons() {
  if (S.mode === '1p' || !isTouch) return [];
  const r = clamp(Math.min(H * 0.1, W * 0.055), 30, 62), out = [];
  const hw = W / 2;
  for (const v of [{ x: 0, w: hw, p: 1 }, { x: hw, w: W - hw, p: 0 }]) {
    const y = H - r * 1.35;
    out.push({ x: v.x + r * 1.3, y, r, p: v.p, act: 'l' });
    out.push({ x: v.x + r * 3.75, y, r, p: v.p, act: 'r' });
    out.push({ x: v.x + v.w - r * 1.4, y: H - r * 1.5, r: r * 1.12, p: v.p, act: 'j' });
  }
  return out;
}

function readInput() {
  const ins = [{ l: 0, r: 0, j: 0, tx: null }, { l: 0, r: 0, j: 0, tx: null }];
  const k = keys;
  if (S.mode === '1p') {
    ins[0].l = k.ArrowLeft || k.KeyA; ins[0].r = k.ArrowRight || k.KeyD; ins[0].j = k.ArrowUp || k.KeyW || k.Space;
    // ماوس / لمس: هر جا نگه داری، آلپ می‌رود؛ بالاتر = پرش
    const ptr = pointers.values().next().value;
    if (ptr) {
      const p = S.players[0], s = viewScale(), cam = S.cams[0];
      const wx = ptr.x / s + cam.x, wy = ptr.y / s + cam.y;
      ins[0].tx = wx;
      if (wy < p.y - 25) ins[0].j = 1;
      S.ptrMark = { x: wx, y: wy };
    } else S.ptrMark = null;
  } else {
    ins[0].l = k.ArrowLeft; ins[0].r = k.ArrowRight; ins[0].j = k.ArrowUp || k.Enter;
    ins[1].l = k.KeyA; ins[1].r = k.KeyD; ins[1].j = k.KeyW || k.Space;
    const bs = buttons();
    for (const b of bs) b.down = false;
    for (const ptr of pointers.values()) {
      for (const b of bs) {
        if (Math.hypot(ptr.x - b.x, ptr.y - b.y) < b.r * 1.3) { ins[b.p][b.act] = 1; b.down = true; }
      }
    }
    S.btns = bs;
  }
  if (window.__botInput) ins[0] = window.__botInput(S);
  return ins;
}

// =====================================================================
//                                فیزیک
// =====================================================================
function plateById(id) { return S.lv.plates.find(p => p.id === id); }
function devActive(d) { return d.link.some(id => plateById(id).on); }

function solidsFor() {
  const L = S.lv, out = L.solids.slice();
  for (const d of L.devices) {
    if (d.type === 'gate') { const h = d.h * (1 - d.t); if (h > 2) out.push({ x: d.x, y: d.y, w: d.w, h, dev: d }); }
    else if (d.type === 'appear') { if (d.t > 0.3) d.rects.forEach(r => out.push(r)); }
    else if (d.type === 'lift' || d.type === 'mover') out.push(d);
  }
  return out;
}

function updateDevices(dt) {
  const L = S.lv;
  // دکمه‌ها
  for (const pl of L.plates) {
    const was = pl.pressed;
    pl.pressed = S.players.some(p => p.onGround && Math.abs(p.y + p.h - pl.y) < 6 && p.x + p.w > pl.x + 8 && p.x < pl.x + pl.w - 8);
    if (pl.pressed && !was) Audio.sfx('click');
    if (pl.latch) { if (pl.pressed) pl.on = true; } else pl.on = pl.pressed;
  }
  for (const d of L.devices) {
    if (d.type === 'gate') {
      const blockedBelow = S.players.some(p => p.x + p.w > d.x && p.x < d.x + d.w);
      const want = devActive(d) || (blockedBelow && d.t > 0.05) ? 1 : 0;
      if (want !== d.active) { d.active = want; if (want) Audio.sfx('door'); }
      d.t = approach(d.t, want, dt * 3.5);
    } else if (d.type === 'appear') {
      const on = devActive(d);
      if (on && d.t === 0) { Audio.sfx('flag'); d.rects.forEach(r => puff(r.x + r.w / 2, r.y + r.h / 2, '#fff', 12)); }
      d.t = approach(d.t, on ? 1 : 0, dt * 4);
      if (d.t > 0.3) for (const r of d.rects) for (const p of S.players) if (overlap(p, r)) { p.y = r.y - p.h; p.vy = 0; }
    } else if (d.type === 'lift') {
      d.active = devActive(d);
      const target = d.active ? d.yUp : d.yDown;
      let ny = approach(d.y, target, 160 * dt);
      if (ny > d.y) for (const p of S.players) if (p.ground !== d && overlap(p, { x: d.x, y: ny, w: d.w, h: d.h })) {
        if (p.y + p.h <= ny + 4) { p.ground = d; continue; }
        p.x = d.x - p.w - 1; p.vx = -60; // از زیر آسانسور بیرون برود
      }
      d.dy = ny - d.y; d.dx = 0; d.y = ny;
      if (d.dy < 0) for (const p of S.players) if (p.ground !== d && overlap(p, d) && p.y + p.h < d.y + d.h + 4) { p.y = d.y - p.h; p.vy = 0; }
    } else if (d.type === 'mover') {
      let nx = d.x + d.dir * d.speed * dt;
      if (nx > d.x1) { nx = d.x1; d.dir = -1; } if (nx < d.x0) { nx = d.x0; d.dir = 1; }
      d.dx = nx - d.x; d.dy = 0; d.x = nx;
    }
  }
}

function updatePlayer(p, inp, dt, solids) {
  const ox = p.x, oy = p.y;
  if (p.ground) {
    if (p.ground.dx !== undefined) { p.x += p.ground.dx || 0; p.y += p.ground.dy || 0; }
  }
  let move = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
  if (inp.tx != null) { const d = inp.tx - (p.x + p.w / 2); move = Math.abs(d) > 14 ? Math.sign(d) : 0; }
  if (p.hurt > 0.85) move = 0;
  const tv = move * SPEED;
  if (p.hurt <= 0.85) p.vx += (tv - p.vx) * Math.min(1, dt * (p.onGround ? 16 : 8));
  if (move) p.face = move;
  p.coyote = p.onGround ? 0.1 : p.coyote - dt;
  p.jumpCD -= dt;
  if (inp.j && p.coyote > 0 && p.jumpCD <= 0) {
    p.vy = -JUMPV; p.coyote = 0; p.jumpCD = 0.25; p.onGround = false; p.ground = null; p.squash = -0.25;
    Audio.sfx('jump');
  }
  if (!inp.j && p.vy < -300 && !p.ai) p.vy += 2600 * dt; // پرش کوتاه وقتی دکمه زود ول شود
  p.vy = Math.min(p.vy + GRAV * dt, 1300);
  // حرکت افقی
  p.wasGround = p.onGround; p.x += p.vx * dt; p.blocked = false;
  for (const s of solids) {
    if (overlap(p, s)) {
      if (p.wasGround && p.y + p.h - s.y <= 24 && p.y + p.h - s.y > 0 && !s.dev) { p.y = s.y - p.h; continue; }
      if (p.x + p.w / 2 < s.x + s.w / 2) p.x = s.x - p.w; else p.x = s.x + s.w;
      p.blocked = true; p.vx = 0;
    }
  }
  // حرکت عمودی
  const prevBottom = p.y + p.h;
  p.y += p.vy * dt;
  const wasGround = p.onGround; p.wasGround = wasGround; p.onGround = false; p.ground = null;
  for (const s of solids) {
    if (!overlap(p, s)) continue;
    if (p.vy >= 0 && prevBottom <= s.y + 14) { p.y = s.y - p.h; p.vy = 0; p.onGround = true; p.ground = s; }
    else if (p.vy < 0 && p.y > s.y + s.h - 30) { p.y = s.y + s.h; p.vy = 0; }
    else if (p.y + p.h / 2 < s.y + s.h / 2) { p.y = s.y - p.h; p.vy = 0; p.onGround = true; p.ground = s; }
  }
  // ایستادن روی سرِ دوست
  const o = S.players[1 - p.i];
  if (p.vy >= 0 && prevBottom <= o.y + 6 && p.y + p.h > o.y && p.x + p.w > o.x + 6 && p.x < o.x + o.w - 6) {
    p.y = o.y - p.h; p.vy = 0; p.onGround = true; p.ground = o;
  }
  if (p.onGround && !wasGround) { p.squash = 0.22; }
  p.squash = approach(p.squash, 0, dt * 1.6);
  p.anim += Math.abs(p.vx) * dt * 0.06;
  if (p.hurt > 0) p.hurt -= dt;
  p.dx = p.x - ox; p.dy = p.y - oy;
  // افتادن به پایین
  if (p.y > S.lv.H + 80) respawn(p);
}

function respawn(p) {
  const o = S.players[1 - p.i];
  if (p.ai && o.onGround && o.y < S.lv.H) { p.x = o.x - 40 * o.face; p.y = o.y - 30; }
  else { const c = S.cp; p.x = c.x + (p.i ? -24 : 24); p.y = c.y - p.h - 6; }
  if (S.giant && S.giant.x + S.giant.w > p.x - 250) S.giant.x = p.x - 650;
  p.vx = 0; p.vy = 0; p.hurt = 1.0; p.ground = null;
  puff(p.x + p.w / 2, p.y + p.h / 2, p.color, 16); Audio.sfx('poof');
}

function hurt(p, dir) {
  if (p.hurt > 0) return;
  p.hurt = 1.4; p.vx = dir * 380; p.vy = -460; p.onGround = false; p.ground = null;
  Audio.sfx('hurt'); puff(p.x + p.w / 2, p.y + p.h / 2, '#fff', 8);
  say(p, 'اوخ!');
}

function say(p, t) { S.msgs.push({ p, t, life: 1.2 }); }

// =====================================================================
//                    هوش مصنوعی آیسل (حالت یک نفره)
// =====================================================================
function aiThink(ai, dt) {
  const L = S.lv, alp = S.players[0];
  const inp = { l: 0, r: 0, j: 0, tx: null };
  const acx = ai.x + ai.w / 2, pcx = alp.x + alp.w / 2;
  let target = pcx - 70 * (alp.face || 1), hold = false, still = false, noJump = false;
  ai.waitPlate = null;

  const sp = aiSpecial(ai, alp);
  if (sp && sp.target != null) { target = sp.target; hold = !!sp.hold; still = !!sp.still; if (sp.jumpUnder) ai.aiJ = 0.3; }
  else if (L.boss) {
    const b = S.boss, bcx = b.x + b.w / 2;
    const pl = L.plates;
    if (b.state === 'tired') {
      const mine = Math.abs(pcx - (pl[0].x + 32)) < Math.abs(pcx - (pl[1].x + 32)) ? pl[1] : pl[0];
      target = mine.x + 32; hold = true;
    } else {
      target = bcx < 650 ? 1060 : 240;
      if (Math.abs(target - pcx) < 120) target += target < 650 ? 120 : -120;
    }
  } else {
    // دروازه‌ها
    for (const d of L.devices) {
      if (d.type !== 'gate' || d.keyGate) continue;
      const gl = d.x, gr = d.x + d.w;
      const aiLeft = acx < gl, alpLeft = pcx < gl;
      const plates = d.link.map(plateById);
      if (aiLeft && alpLeft && gl - pcx < 260 && gl - pcx > 0 && Math.abs(alp.y + alp.h - d.y - d.h) < 120) {
        const pl = plates.find(q => q.x < gl); if (pl) { target = pl.x + 32; hold = true; }
      } else if (!aiLeft && alpLeft && acx - gr < 500) {
        const pl = plates.find(q => q.x > gr); if (pl) { target = pl.x + 32; hold = true; }
      } else if (aiLeft && !alpLeft && gl - acx < 600) {
        if (d.t < 0.8) { target = gl - 50; ai.waitPlate = plates.find(q => q.x > gr) || null; }
        else target = gr + 80;
      }
    }
    // آسانسور
    for (const d of L.devices) {
      if (d.type !== 'lift') continue;
      const bottom = plateById(d.bottomPlate), top = plateById(d.topPlate);
      const aiLow = ai.y + ai.h > d.yUp + 60, alpLow = alp.y + alp.h > d.yUp + 60;
      const alpOnLift = alp.ground === d || (alp.x + alp.w > d.x && alp.x < d.x + d.w && Math.abs(alp.y + alp.h - d.y) < 8);
      if (aiLow && alpOnLift) { target = bottom.x + 32; hold = true; }
      else if (aiLow && !alpLow && acx < d.x + d.w + 200) {
        target = d.x + d.w / 2; ai.waitPlate = d.y > d.yUp + 4 && ai.ground === d ? top : null;
        if (ai.ground !== d && d.y < d.yDown - 4) { target = d.x - 30; hold = true; ai.waitPlate = null; }
        if (ai.ground === d) { still = true; ai.waitPlate = top; }
      }
    }
    // سکوی بلند (رو سر هم پریدن)
    for (const bo of (L.boosts || [])) {
      const lv = plateById(bo.link);
      if (lv.on) continue;
      const alpLow = alp.y + alp.h > bo.topY + 30, aiLow = ai.y + ai.h > bo.topY + 30;
      if (aiLow && alpLow && pcx > bo.zoneX0 && pcx < bo.wallX) { target = bo.standX + 20; noJump = true; if (Math.abs(acx - target) < 14) still = true; }
      else if (aiLow && !alpLow && pcx > bo.wallX - 20) { target = bo.standX - 50; ai.waitPlate = lv; }
    }
  }
  // روی دکمه‌ها بی‌دلیل نایستد
  if (!hold && !still) for (const pl of L.plates) if (target > pl.x - 30 && target < pl.x + pl.w + 30) target = pl.x - 40;
  // اجرا
  const dx = target - acx;
  if (!still && Math.abs(dx) > (hold ? 6 : 26)) { if (dx > 0) inp.r = 1; else inp.l = 1; }
  const dir = inp.r ? 1 : inp.l ? -1 : 0;
  if (ai.onGround && dir && !still) {
    const solids = solidsFor();
    const probe = { x: dir > 0 ? ai.x + ai.w + 2 : ai.x - 14, y: ai.y + 6, w: 12, h: ai.h - 12 };
    const wall = solids.some(s => overlap(probe, s));
    const fx = dir > 0 ? ai.x + ai.w + 24 : ai.x - 34;
    const gapProbe = { x: fx, y: ai.y + ai.h + 2, w: 10, h: 70 };
    const gap = !solids.some(s => overlap(gapProbe, s));
    if (wall || gap) ai.aiJ = 0.3;
    // دشمن جلوی پا
    for (const b of L.blobs) if (b.alive && Math.abs(b.x + 25 - (acx + dir * 70)) < 50 && Math.abs(b.y + b.h - (ai.y + ai.h)) < 40) ai.aiJ = 0.3;
  }
  if (ai.onGround && !hold && !still && alp.onGround && alp.ground !== ai && alp.y + alp.h < ai.y + ai.h - 60 && Math.abs(pcx - acx) < 170) ai.aiJ = 0.3;
  if (ai.ground === alp) { inp.l = 0; inp.r = 0; if (pcx < acx || acx > S.lv.W - 100) inp.l = 1; else inp.r = 1; still = false; }
  if (noJump) ai.aiJ = 0;
  // موج غول
  for (const w of S.waves) if (Math.abs(w.x - acx) < 120 && Math.sign(acx - w.x) === w.dir && ai.y + ai.h > 500 && ai.onGround) ai.aiJ = 0.3;
  if (S.boss && S.boss.state !== 'tired') for (const b of L.blobs) if (b.alive && Math.abs(b.x + 25 - acx) < 90 && ai.onGround) ai.aiJ = 0.3;
  if (ai.aiJ > 0) { inp.j = 1; ai.aiJ -= dt; }
  // گیر کردن → پرش جادویی کنار آلپ
  const far = Math.hypot(pcx - acx, alp.y - ai.y);
  if (!hold && !ai.waitPlate && !still && far > 220 && Math.abs(ai.x - ai.aiLastX) < 1) ai.aiStuck += dt; else ai.aiStuck = Math.max(0, ai.aiStuck - dt);
  if (ai.waitPlate) ai.aiWait += dt; else ai.aiWait = 0;
  ai.aiLastX = ai.x;
  if ((ai.aiStuck > 3.5 || far > 1100 || ai.aiWait > 25) && alp.onGround && !L.arena) {
    puff(acx, ai.y + 27, COL.aysel, 14);
    ai.x = alp.x - 46 * alp.face; ai.y = alp.y - 4; ai.vx = 0; ai.vy = 0; ai.aiStuck = 0; ai.aiWait = 0;
    puff(ai.x + 20, ai.y + 27, COL.aysel, 14); Audio.sfx('poof');
  }
  return inp;
}

// =====================================================================
//                                غول صورتی
// =====================================================================
function mkBoss() {
  return { x: 575, y: -300, w: 150, h: 112, vx: 0, vy: 0, state: 'enter', t: 0, hp: 3, hops: 3, onGround: false, face: -1, throws: 0, flash: 0, rot: 0, speedUp: 1 };
}
function updateBoss(dt) {
  const b = S.boss, L = S.lv, G = 560;
  b.t += dt; if (b.flash > 0) b.flash -= dt;
  const grounded = () => b.y + b.h >= G;
  const land = () => {
    b.y = G - b.h; b.vy = 0; b.vx = 0;
    if (!b.onGround) { b.onGround = true; S.shake = 0.35; Audio.sfx('boom'); S.waves.push({ x: b.x + 10, dir: -1 }, { x: b.x + b.w - 10, dir: 1 }); }
  };
  const physics = () => {
    b.vy += GRAV * 0.9 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    b.x = clamp(b.x, 40, 1260 - b.w);
    if (grounded() && b.vy >= 0) land(); else b.onGround = false;
  };
  switch (b.state) {
    case 'enter': physics(); if (b.onGround && b.t > 1.6) { b.state = 'crouch'; b.t = 0; } break;
    case 'crouch':
      if (b.t > 0.5 / b.speedUp) {
        const alive = S.players; const tp = alive[Math.random() < 0.5 ? 0 : 1];
        const tx = clamp(tp.x + 20 - b.w / 2, 150, 1150 - b.w);
        b.vy = -980; const T = 2 * 980 / (GRAV * 0.9);
        b.vx = (tx - b.x) / T; b.face = Math.sign(b.vx) || b.face; b.onGround = false;
        b.state = 'hop'; b.t = 0;
      }
      break;
    case 'hop':
      physics();
      if (b.onGround && b.t > 0.1) { b.hops--; b.t = 0; b.state = b.hops > 0 ? 'crouch' : b.evil ? 'rest' : 'throw'; b.throws = 0; }
      break;
    case 'throw':
      if (b.t > 0.7 && b.throws < 2) {
        b.t = 0; b.throws++;
        const bl = mkBlob(b.x + b.w / 2 - 25, G, 60, 1240, Math.random() < .5 ? 'blob1' : 'blob2');
        bl.y = b.y - 20; bl.air = true; bl.vy = -650; bl.vx = (b.throws === 1 ? -1 : 1) * rnd(160, 260); bl.dir = Math.sign(bl.vx);
        if (L.blobs.filter(x => x.alive).length < 4) L.blobs.push(bl);
        Audio.sfx('jump');
      }
      if (b.throws >= 2 && b.t > 0.8) { b.state = 'tired'; b.t = 0; toast('غول گیج شد! هر دو روی دکمه‌ها! 🔴🔴'); }
      break;
    case 'rest':
      if (b.t > 2) { b.state = 'crouch'; b.t = 0; b.hops = 3; }
      break;
    case 'friend2':
      b.vx = 0; physics();
      break;
    case 'tired':
      if (L.plates.every(p => p.pressed)) {
        S.beam = 1.0; b.hp--; b.flash = 1.2; b.state = 'hurt'; b.t = 0; Audio.sfx('zap'); S.shake = 0.5;
        updateHud();
      } else if (b.t > 7) { b.state = 'crouch'; b.t = 0; b.hops = 3; }
      break;
    case 'hurt':
      if (b.t > 1.4) {
        if (b.hp <= 0) { b.state = 'defeat'; b.t = 0; Audio.sfx('win'); Audio.stop(); }
        else { b.state = 'crouch'; b.t = 0; b.hops = 3; b.speedUp += 0.25; toast('آفرین! باز هم!'); }
      }
      break;
    case 'defeat':
      b.rot += dt * 6;
      if (b.t > 1.5) { b.state = 'friend'; b.t = 0; b.rot = 0; toast('غول صورتی دوست شما شد! 💖'); }
      break;
    case 'friend':
      if (Math.random() < 0.5) confetti(rnd(100, 1200), rnd(150, 300));
      if (b.t > 4) finishLevel();
      break;
  }
  // آسیب زدن
  if (['enter', 'hop', 'crouch', 'throw', 'rest'].includes(b.state)) {
    const hb = { x: b.x + 14, y: b.y + 10, w: b.w - 28, h: b.h - 10 };
    for (const p of S.players) if (overlap(p, hb)) hurt(p, p.x + p.w / 2 < b.x + b.w / 2 ? -1 : 1);
  }
  // موج‌ها
  for (const w of S.waves) {
    w.x += w.dir * 380 * dt;
    for (const p of S.players) if (p.y + p.h > G - 26 && Math.abs(p.x + p.w / 2 - w.x) < 22) hurt(p, w.dir);
  }
  S.waves = S.waves.filter(w => w.x > 40 && w.x < 1260);
}

// =====================================================================
//                                به‌روزرسانی
// =====================================================================
function step(dt) {
  const L = S.lv;
  S.t += dt;
  const ins = readInput();
  if (S.mode === '1p') ins[1] = aiThink(S.players[1], dt);
  updateDevices(dt);
  const solids = solidsFor();
  S.players.forEach((p, k) => updatePlayer(p, ins[k], dt, solids));

  // ستاره‌ها
  for (const s of L.stars) if (!s.got) for (const p of S.players) {
    if (Math.hypot(p.x + p.w / 2 - s.x, p.y + p.h / 2 - s.y) < 38) { s.got = true; S.starsGot++; Audio.sfx('star'); puff(s.x, s.y, '#ffe04a', 10); updateHud(); break; }
  }
  // دشمن‌ها
  for (const b of L.blobs) {
    b.t += dt;
    if (!b.alive) { b.dead += dt; continue; }
    const G = groundUnder(b, solids);
    if (b.air) {
      b.vy += GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.x = clamp(b.x, b.x0, b.x1);
      if (b.y + b.h >= G && b.vy > 0) { b.y = G - b.h; b.air = false; }
    } else {
      b.x += b.dir * b.speed * dt;
      if (b.x < b.x0) { b.x = b.x0; b.dir = 1; } if (b.x + b.w > b.x1) { b.x = b.x1 - b.w; b.dir = -1; }
    }
    for (const p of S.players) {
      if (!overlap(p, { x: b.x + 6, y: b.y + 6, w: b.w - 12, h: b.h - 6 })) continue;
      if (p.vy > 0 && p.y + p.h - p.vy * dt <= b.y + 22) {
        b.alive = false; p.vy = -560; p.onGround = false; Audio.sfx('stomp'); puff(b.x + 25, b.y + 30, '#e6c23a', 14);
      } else hurt(p, p.x + p.w / 2 < b.x + b.w / 2 ? -1 : 1);
    }
  }
  L.blobs = L.blobs.filter(b => b.alive || b.dead < 0.5);
  // پرچم‌ها
  L.checkpoints.forEach((c, k) => {
    if (!c.on && S.players.some(p => p.x > c.x - 20 && Math.abs(p.y + p.h - c.y) < 140)) {
      c.on = true; if (L.checkpoints.indexOf(S.cp) < k) S.cp = c; Audio.sfx('flag');
    }
  });
  if (S.boss) updateBoss(dt);
  if (S.giant) updateChase(dt);
  if (S.gb) updateGiantBoss(dt);
  if (S.ball) updateBall(dt);
  if (S.beam > 0) S.beam -= dt;
  // خانه (پایان مرحله)
  if (L.goal && S.state === 'play') {
    const g = L.goal, inG = p => p.x + p.w > g.x + 20 && p.x < g.x + 140 && Math.abs(p.y + p.h - g.y) < 20;
    let a = inG(S.players[0]), b = inG(S.players[1]);
    g.near = a || b;
    if (g.needKey && !L.key.got) { a = b = false; }
    g.wait = a !== b ? (a ? 1 : 0) : -1;
    if (a && b) { S.doneT += dt; if (S.doneT > 0.6) finishLevel(); }
  }
  // ذرات
  for (const q of S.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += (q.g || 600) * dt; q.life -= dt; }
  S.parts = S.parts.filter(q => q.life > 0);
  for (const m of S.msgs) m.life -= dt;
  S.msgs = S.msgs.filter(m => m.life > 0);
  if (S.shake > 0) S.shake -= dt;
}

function groundUnder(b, solids) {
  let best = 1e9;
  for (const s of solids) if (b.x + b.w > s.x && b.x < s.x + s.w && s.y >= b.y + b.h - 20 && s.y < best) best = s.y;
  return best;
}

function puff(x, y, color, n) {
  for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), v = rnd(60, 240); S.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 80, life: rnd(0.3, 0.7), color, r: rnd(3, 7) }); }
}
function confetti(x, y) {
  const c = ['#f28c28', '#2f8fe0', '#e2457a', '#ffe04a', '#43a047'];
  for (let i = 0; i < 4; i++) S.parts.push({ x, y, vx: rnd(-120, 120), vy: rnd(-200, 50), life: rnd(1, 2), color: c[i % 5], r: rnd(4, 8), g: 250, sq: 1 });
}

// =====================================================================
//                                طراحی (مدادشمعی)
// =====================================================================
let ART = [];
function seeded(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const THEMES = {
  chase: { sky: ['#ffc27a', '#fff1d0'], top: '#6cbf3a', body: '#a8703e', hatch: '#7a4c25', float: '#c98b4f', hill: '#e8b45a', hill2: '#d49a3a' },
  lantern: { sky: ['#7a3a0a', '#e8962a'], top: '#ffcf4a', body: '#8a5a2b', hatch: '#5a3a1a', float: '#c98a00', hill: '#a8551a', hill2: '#c4661f' },
  ball: { sky: ['#2a1a4a', '#8a5fb8'], top: '#b8d830', body: '#7a2a1a', hatch: '#4a1a0a', float: '#8a2a1a', hill: '#4a3070', hill2: '#5a3a85' },
  garden: { sky: ['#8fd3ff', '#e6f7ff'], top: '#5cbf3a', body: '#a8703e', hatch: '#7a4c25', float: '#c98b4f', hill: '#9be07a', hill2: '#6cc35a' },
  clouds: { sky: ['#c9a7ff', '#ffe0f0'], top: '#ffffff', body: '#f4f1ff', hatch: '#b8b0ff', float: '#ffffff', hill: '#ffffff', hill2: '#f6dfff' },
  boss: { sky: ['#ff9a6b', '#ffe08a'], top: '#b46ad8', body: '#7d4aa6', hatch: '#55307a', float: '#9b6bc6', hill: '#d98ab8', hill2: '#c46fa5' },
};
function wobblyRect(r, rand) {
  const p = new Path2D(), pts = [];
  const seg = (x0, y0, x1, y1) => { const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 26)); for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n + rnd2(rand), y0 + (y1 - y0) * i / n + rnd2(rand)]); };
  seg(r.x, r.y, r.x + r.w, r.y); seg(r.x + r.w, r.y, r.x + r.w, r.y + r.h); seg(r.x + r.w, r.y + r.h, r.x, r.y + r.h); seg(r.x, r.y + r.h, r.x, r.y);
  pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p;
}
function rnd2(rand) { return (rand() - 0.5) * 3.5; }
function buildArt(L) {
  const th = THEMES[L.theme], rand = seeded(7 + S.li);
  ART = [];
  const all = L.solids.slice();
  for (const d of L.devices) if (d.type === 'appear') d.rects.forEach(r => all.push(Object.assign({ kind: 'appear', dev: d }, r)));
  for (const s of all) {
    if (s.kind === 'wall') continue;
    const body = wobblyRect(s, rand), hatch = new Path2D();
    for (let x = s.x - s.h; x < s.x + s.w; x += 9) {
      const x0 = Math.max(s.x, x), y0 = s.y + (x0 - x), x1 = Math.min(s.x + s.w, x + s.h), y1 = s.y + (x1 - x);
      if (y1 > y0 && y0 + 14 < s.y + s.h) { hatch.moveTo(x0 + rnd2(rand), y0 + 14); hatch.lineTo(x1 + rnd2(rand), Math.max(y0 + 14, y1)); }
    }
    const top = new Path2D();
    if (s.kind === 'ground' || s.kind === 'float') {
      const th2 = s.kind === 'ground' ? 18 : 12;
      top.moveTo(s.x - 2, s.y - 3);
      for (let x = s.x; x <= s.x + s.w; x += 12) top.lineTo(x, s.y + th2 + (rand() * 7));
      top.lineTo(s.x + s.w + 2, s.y - 3); top.closePath();
    }
    ART.push({ s, body, hatch, top });
  }
  // تپه‌ها و ابرها برای پس‌زمینه
  L.bg = [];
  for (let i = 0; i < 14; i++) L.bg.push({ x: i * 330 + rand() * 120, r: 140 + rand() * 160, c: rand() < .5 ? th.hill : th.hill2 });
  L.clouds = [];
  for (let i = 0; i < 10; i++) L.clouds.push({ x: i * 420 + rand() * 200, y: 40 + rand() * 180, s: 0.6 + rand() * 0.7 });
}

function drawWorld(cam, vw, vh, follow) {
  const L = S.lv, th = THEMES[L.theme];
  // آسمان
  const g = ctx.createLinearGradient(0, cam.y, 0, cam.y + vh);
  g.addColorStop(0, th.sky[0]); g.addColorStop(1, th.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(cam.x, cam.y, vw, vh);
  // خورشید
  if (L.theme === 'garden' || L.theme === 'boss' || L.theme === 'chase') {
    const sx = cam.x + vw - 110, sy = cam.y + 90;
    ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.arc(sx, sy, 46, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffb000'; ctx.lineWidth = 5;
    for (let i = 0; i < 10; i++) { const a = i * 0.628 + S.t * 0.3; ctx.beginPath(); ctx.moveTo(sx + Math.cos(a) * 58, sy + Math.sin(a) * 58); ctx.lineTo(sx + Math.cos(a) * 76, sy + Math.sin(a) * 76); ctx.stroke(); }
  }
  // ابرها (پارالاکس)
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (const c of L.clouds) {
    const x = cam.x * 0.7 + c.x + S.t * 8, y = cam.y * 0.8 + c.y;
    cloud(x, y, c.s);
  }
  // تپه‌ها
  for (const h of L.bg) {
    const x = cam.x * 0.5 + h.x, base = cam.y * 0.4 + L.H * 0.62 + 200;
    ctx.fillStyle = h.c; ctx.beginPath(); ctx.arc(x, base, h.r, Math.PI, 0); ctx.fill();
  }
  // تابلوها
  ctx.direction = 'rtl'; ctx.textAlign = 'center';
  for (const s of L.signs) drawSign(s);
  // پرچم‌ها
  for (const c of L.checkpoints) {
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x, c.y - 90); ctx.stroke();
    const fy = c.on ? c.y - 90 : c.y - 30, wv = Math.sin(S.t * 6) * 5;
    ctx.fillStyle = c.on ? '#43a047' : '#c62828';
    ctx.beginPath(); ctx.moveTo(c.x, fy); ctx.quadraticCurveTo(c.x + 25, fy + 6 + wv, c.x + 46, fy + 14); ctx.lineTo(c.x, fy + 28); ctx.fill();
  }
  // خانه
  if (L.goal) { if (L.goal.lantern) drawLantern(L.goal, !L.key.got); else drawHouse(L.goal); }
  // زمین
  for (const a of ART) {
    const s = a.s;
    if (s.x > cam.x + vw + 50 || s.x + s.w < cam.x - 50) continue;
    if (s.kind === 'appear') { if (s.dev.t <= 0) continue; ctx.save(); ctx.globalAlpha = s.dev.t; }
    const isCloud = s.kind === 'cloud';
    ctx.fillStyle = s.kind === 'float' ? th.float : s.kind === 'appear' ? '#ffcf4a' : isCloud ? '#fff' : th.body;
    ctx.fill(a.body);
    ctx.strokeStyle = s.kind === 'appear' ? '#c98a00' : th.hatch; ctx.globalAlpha *= 0.35; ctx.lineWidth = 3; ctx.stroke(a.hatch); ctx.globalAlpha /= 0.35;
    if (s.kind === 'ground' || s.kind === 'float') { ctx.fillStyle = th.top; ctx.fill(a.top); }
    ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 3.5; ctx.stroke(a.body);
    if (s.kind === 'appear') ctx.restore();
  }
  // وسایل
  for (const d of L.devices) {
    if (d.type === 'gate') drawGate(d);
    else if (d.type === 'lift') drawPlatform(d, '#ffcf4a', '#c98a00', true);
    else if (d.type === 'mover') drawCloudPlat(d);
  }
  for (const p of L.plates) drawPlate(p);
  // ستاره‌ها
  for (const s of L.stars) if (!s.got) drawStar(s.x, s.y + Math.sin(S.t * 3 + s.x) * 5, 16, S.t * 1.5 + s.x);
  // دشمن‌ها
  for (const b of L.blobs) drawBlob(b);
  // غول
  drawExtras();
  if (S.boss) drawBoss();
  for (const w of S.waves) drawWave(w);
  // پرتو
  if (S.beam > 0 && S.boss) {
    const b = S.boss, bx = b.x + b.w / 2, by = b.y + b.h / 2;
    L.plates.forEach(pl => {
      const p = S.players.find(q => Math.abs(q.x + 20 - pl.x - 32) < 50) || S.players[0];
      ctx.strokeStyle = p.color; ctx.lineWidth = 18 * S.beam + 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pl.x + 32, pl.y - 30); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * S.beam + 1; ctx.stroke();
    });
  }
  // بازیکن‌ها
  const order = S.players.slice().sort((a, b) => (a === follow) - (b === follow));
  for (const p of order) drawPlayer(p);
  // ذرات
  for (const q of S.parts) {
    ctx.globalAlpha = Math.min(1, q.life * 2); ctx.fillStyle = q.color;
    if (q.sq) ctx.fillRect(q.x, q.y, q.r, q.r * 0.6); else { ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  // حرف‌ها
  for (const m of S.msgs) bubble(m.p.x + 20, m.p.y - 30 - (1.2 - m.life) * 20, m.t, m.p.color);
  // راهنمای کمک (حالت یک نفره)
  const ai = S.players[1];
  if (S.mode === '1p' && ai.waitPlate) {
    const pl = ai.waitPlate, by = pl.y - 70 + Math.sin(S.t * 6) * 10;
    arrowDown(pl.x + 32, by, '#e2457a');
    bubble(pl.x + 32, by - 40, 'اینجا بایست!', '#e2457a');
    if (S.t % 3 < 1.5) bubble(ai.x + 20, ai.y - 30, 'کمکم کن! 🙏', COL.aysel);
  }
  if (S.ptrMark && S.mode === '1p') {
    ctx.strokeStyle = 'rgba(242,140,40,.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(S.ptrMark.x, S.ptrMark.y, 16 + Math.sin(S.t * 10) * 3, 0, 7); ctx.stroke();
  }
}

function cloud(x, y, s) {
  ctx.beginPath(); ctx.arc(x, y, 30 * s, 0, 7); ctx.arc(x + 35 * s, y - 15 * s, 38 * s, 0, 7); ctx.arc(x + 75 * s, y, 30 * s, 0, 7); ctx.rect(x, y - 5, 75 * s, 30 * s); ctx.fill();
}
function drawSign(s) {
  const lines = s.t.split('\n'), fs = 20;
  ctx.font = `bold ${fs}px ${FONT}`;
  const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 36, h = lines.length * 28 + 18;
  const pole = s.low ? 6 : 70, x = s.x, y = s.y - pole - h;
  ctx.fillStyle = '#7a4c25'; ctx.fillRect(x - 5, y + h, 10, pole);
  ctx.fillStyle = '#f3d29a'; ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 4;
  roundRect(x - w / 2, y, w, h, 10); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#4a2a10'; ctx.font = `bold ${fs}px ${FONT}`; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => ctx.fillText(l, x, y + 22 + i * 28));
}
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function drawHouse(g) {
  const x = g.x, y = g.y;
  ctx.fillStyle = '#ffe9b0'; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 4;
  ctx.fillRect(x, y - 130, 160, 130); ctx.strokeRect(x, y - 130, 160, 130);
  ctx.fillStyle = '#e2457a'; ctx.beginPath(); ctx.moveTo(x - 20, y - 125); ctx.lineTo(x + 80, y - 210); ctx.lineTo(x + 180, y - 125); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8b5a2b'; ctx.fillRect(x + 55, y - 85, 50, 85); ctx.strokeRect(x + 55, y - 85, 50, 85);
  ctx.fillStyle = '#8fd3ff'; ctx.fillRect(x + 12, y - 110, 32, 30); ctx.strokeRect(x + 12, y - 110, 32, 30); ctx.fillRect(x + 116, y - 110, 32, 30); ctx.strokeRect(x + 116, y - 110, 32, 30);
  ctx.fillStyle = '#2b2118'; ctx.font = `bold 22px ${FONT}`; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillText('خانه 🏠', x + 80, y - 150);
  if (g.wait >= 0) bubble(x + 80, y - 240 + Math.sin(S.t * 4) * 4, g.wait === 1 ? 'منتظر آیسل...' : 'منتظر آلپ...', g.wait === 1 ? COL.aysel : COL.alp);
}
function drawGate(d) {
  const h = d.h * (1 - d.t), bottom = d.y + h;
  if (h < 2) return;
  ctx.save(); ctx.beginPath(); ctx.rect(d.x - 10, d.y, d.w + 20, h); ctx.clip();
  for (let y = bottom; y > d.y; y -= 34) {
    ctx.fillStyle = '#9c6b3d'; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 3;
    ctx.fillRect(d.x, y - 34, d.w, 34); ctx.strokeRect(d.x, y - 34, d.w, 34);
  }
  ctx.restore();
  ctx.fillStyle = '#c62828'; ctx.beginPath(); ctx.arc(d.x + d.w / 2, bottom - 18, 8, 0, 7); ctx.fill();
}
function drawPlatform(d, c1, c2) {
  ctx.fillStyle = c1; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 3.5;
  roundRect(d.x, d.y, d.w, d.h, 6); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = c2; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(d.x + d.w / 2, d.y); ctx.lineTo(d.x + d.w / 2, d.y - 2000); ctx.setLineDash([8, 8]); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#2b2118'; ctx.font = `bold 16px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('⬆⬇', d.x + d.w / 2, d.y + 16);
}
function drawCloudPlat(d) {
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#8a7bd6'; ctx.lineWidth = 3;
  ctx.beginPath(); for (let i = 0; i < 4; i++) ctx.arc(d.x + 18 + i * 34, d.y + 12, 20, 0, 7); ctx.fill();
  roundRect(d.x, d.y, d.w, d.h, 12); ctx.fill(); ctx.stroke();
}
function drawPlate(p) {
  const down = p.on ? 6 : 0, glow = S.boss && S.boss.state === 'tired';
  if (glow) { ctx.fillStyle = `rgba(255,230,80,${0.4 + Math.sin(S.t * 10) * 0.3})`; ctx.beginPath(); ctx.ellipse(p.x + 32, p.y - 6, 52, 22, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#555'; ctx.fillRect(p.x - 4, p.y - 6, p.w + 8, 6);
  ctx.fillStyle = p.latch ? (p.on ? '#43a047' : '#ffb300') : (p.on ? '#8e1d1d' : '#e53935');
  ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 3;
  roundRect(p.x + 6, p.y - 18 + down, p.w - 12, 14 - down, 5); ctx.fill(); ctx.stroke();
  if (p.latch) {
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(p.x + 32, p.y - 10);
    ctx.lineTo(p.x + 32 + (p.on ? 22 : -22), p.y - 46); ctx.stroke();
    ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(p.x + 32 + (p.on ? 22 : -22), p.y - 48, 8, 0, 7); ctx.fill();
  }
}
function drawStar(x, y, r, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(rot) * 0.3);
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  ctx.closePath(); ctx.fillStyle = '#ffe04a'; ctx.fill(); ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
}
function drawImg(img, cx, bottom, h, flip, sq, rot, alpha) {
  const im = IMG[img]; if (!im.complete || !im.naturalWidth) return;
  const w = h * im.naturalWidth / im.naturalHeight;
  ctx.save(); ctx.translate(cx, bottom); if (rot) ctx.rotate(rot);
  ctx.scale((flip ? -1 : 1) * (1 + (sq || 0)), 1 - (sq || 0));
  if (alpha != null) ctx.globalAlpha = alpha;
  ctx.drawImage(im, -w / 2, -h, w, h); ctx.restore();
}
function drawBlob(b) {
  const sq = b.alive ? Math.sin(b.t * 8) * 0.06 : Math.min(0.7, b.dead * 3);
  drawImg(b.img, b.x + b.w / 2, b.y + b.h + 2, 62, b.dir < 0, b.alive ? sq : -0.0, 0, b.alive ? 1 : 1 - b.dead * 2);
}
function drawPlayer(p) {
  const blink = p.hurt > 0 && Math.floor(p.hurt * 12) % 2 === 0;
  const walk = p.onGround && Math.abs(p.vx) > 30;
  const bob = walk ? Math.abs(Math.sin(p.anim * 3)) * -4 : 0, rot = walk ? Math.sin(p.anim * 3) * 0.07 : p.onGround ? 0 : p.vy * 0.00008 * p.face;
  // سایه رنگی زیر پا
  ctx.fillStyle = p.color + '55'; ctx.beginPath(); ctx.ellipse(p.x + p.w / 2, p.y + p.h, 26, 6, 0, 0, 7); ctx.fill();
  const h = p.img === 'alp' ? 64 : 74;
  drawImg(p.img, p.x + p.w / 2, p.y + p.h + 3 + bob, h, p.face < 0, p.squash, rot, blink ? 0.3 : 1);
  if (S.ball && !S.ball.good) { const gx = p.x + p.w / 2 + p.face * 20; ctx.fillStyle = '#2b2118'; ctx.fillRect(gx - 12, p.y + 22 + bob, 24, 11); ctx.fillStyle = '#e53935'; ctx.fillRect(gx - 4, p.y + 33 + bob, 6, 6); }
  // نشان نام
  ctx.fillStyle = p.color; ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center'; ctx.direction = 'rtl';
  ctx.fillText(p.name + (p.ai ? ' 💻' : ''), p.x + p.w / 2, p.y - 28 + bob);
}
function drawBoss() {
  const b = S.boss;
  let sq = 0;
  if (b.state === 'crouch') sq = Math.min(0.2, b.t * 0.5);
  if (b.state === 'hop') sq = -0.1;
  const flash = b.flash > 0 && Math.floor(b.flash * 14) % 2 === 0;
  const rot = b.state === 'tired' ? Math.sin(S.t * 3) * 0.12 : b.state === 'defeat' ? b.rot : 0;
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(b.x + b.w / 2, 560, 70, 10, 0, 0, 7); ctx.fill();
  drawImg('boss', b.x + b.w / 2, b.y + b.h + 4, 150, b.face > 0, sq, rot, flash ? 0.35 : 1);
  if (b.state === 'tired') for (let i = 0; i < 3; i++) { const a = S.t * 4 + i * 2.1; drawStar(b.x + b.w / 2 + Math.cos(a) * 60, b.y - 20 + Math.sin(a) * 14, 10, a); }
  if (b.state === 'friend' || b.state === 'friend2') { ctx.font = `30px ${FONT}`; for (let i = 0; i < 3; i++) ctx.fillText('💖', b.x + 20 + i * 55, b.y - 20 - Math.abs(Math.sin(S.t * 4 + i)) * 20); }
}
function drawWave(w) {
  ctx.strokeStyle = '#e2457a'; ctx.lineWidth = 5; ctx.fillStyle = 'rgba(226,69,122,.35)';
  ctx.beginPath(); ctx.moveTo(w.x - 22, 560); ctx.quadraticCurveTo(w.x, 520, w.x + 22, 560); ctx.closePath(); ctx.fill(); ctx.stroke();
}
function bubble(x, y, t, color) {
  ctx.font = `bold 17px ${FONT}`; ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const w = ctx.measureText(t).width + 22;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = color; ctx.lineWidth = 3; roundRect(x - w / 2, y - 16, w, 32, 14); ctx.fill(); ctx.stroke();
  ctx.fillStyle = color; ctx.fillText(t, x, y + 1); ctx.textBaseline = 'alphabetic';
}
function arrowDown(x, y, c) {
  ctx.fillStyle = c; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 10, y - 24); ctx.lineTo(x + 10, y - 24); ctx.lineTo(x + 10, y); ctx.lineTo(x + 22, y); ctx.lineTo(x, y + 22); ctx.lineTo(x - 22, y); ctx.lineTo(x - 10, y); ctx.closePath(); ctx.fill(); ctx.stroke();
}

function render(dt) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#2b2118'; ctx.fillRect(0, 0, W, H);
  if (!S.lv) return;
  const s = viewScale(), L = S.lv, vs = views();
  for (let k = 0; k < vs.length; k++) {
    const v = vs[k], p = S.players[v.p], cam = S.cams[v.p];
    const vw = v.w / s, vh = v.shared ? H / s : VH;
    let tx = p.x + p.w / 2 - vw / 2 + p.face * vw * 0.08, ty = p.y + p.h - vh * 0.74;
    if (S.mode === '1p') { const o = S.players[1]; tx = tx * 0.8 + (o.x + 20 - vw / 2) * 0.2; }
    if (S.boss && S.mode === '1p' && vw >= L.W) tx = (L.W - vw) / 2;
    tx = L.W <= vw ? (L.W - vw) / 2 : clamp(tx, 0, L.W - vw);
    ty = clamp(ty, 0, Math.max(0, L.H - vh));
    if (v.shared) {
      const xs = S.players.map(q => q.x + 20);
      tx = (Math.min(...xs) + Math.max(...xs)) / 2 - vw / 2;
      tx = L.W <= vw ? (L.W - vw) / 2 : clamp(tx, 0, L.W - vw);
      ty = 560 - vh * 0.7;
    }
    if (dt === 0) { cam.x = tx; cam.y = ty; } else { cam.x += (tx - cam.x) * Math.min(1, dt * 6); cam.y += (ty - cam.y) * Math.min(1, dt * 5); }
    let shx = 0, shy = 0; if (S.shake > 0) { shx = rnd(-8, 8); shy = rnd(-8, 8); }
    ctx.save();
    ctx.beginPath(); ctx.rect(v.x, 0, v.w, H); ctx.clip();
    ctx.translate(v.x, 0); ctx.scale(s, s); ctx.translate(-cam.x + shx, -cam.y + shy);
    drawWorld(cam, vw, vh, p);
    ctx.restore();
    // نشانگر دوستِ بیرون از صفحه
    if (S.mode === '2p' && !v.shared) {
      const o = S.players[1 - v.p];
      const sx = (o.x + 20 - cam.x) * s + v.x, sy = (o.y + 27 - cam.y) * s;
      if (sx < v.x || sx > v.x + v.w || sy < 0 || sy > H) {
        const cx = clamp(sx, v.x + 30, v.x + v.w - 30), cy = clamp(sy, 60, H - 30);
        ctx.fillStyle = o.color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, cy, 20, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `bold 13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'rtl'; ctx.fillText(o.name, cx, cy + 1); ctx.textBaseline = 'alphabetic';
      }
      // نام هر نیمه
      ctx.fillStyle = p.color; ctx.globalAlpha = 0.9; roundRect(v.x + v.w / 2 - 50, H * 0.012 + 54, 100, 30, 12); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff'; ctx.font = `bold 18px ${FONT}`; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillText(p.name, v.x + v.w / 2, H * 0.012 + 76);
    }
  }
  if (S.mode === '2p') {
    if (!L.arena) {
    // خط وسط مثل نقاشی آلپ
    ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(W / 2, 0);
    for (let y = 0; y <= H; y += 30) ctx.lineTo(W / 2 + Math.sin(y * 0.05) * 3, y); ctx.stroke();
    }
    // دکمه‌ها
    for (const b of (S.btns || buttons())) {
      ctx.globalAlpha = b.down ? 0.75 : 0.42;
      ctx.fillStyle = S.players[b.p].color; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 7); ctx.fill();
      ctx.globalAlpha = b.down ? 1 : 0.8; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `bold ${b.r * 0.9}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.direction = 'ltr';
      ctx.fillText(b.act === 'l' ? '◀' : b.act === 'r' ? '▶' : '▲', b.x, b.y + 2);
      ctx.textBaseline = 'alphabetic'; ctx.globalAlpha = 1;
    }
  }
}

// =====================================================================
//                                حلقه‌ی اصلی
// =====================================================================
let last = performance.now(), acc = 0;
function frame(now) {
  let dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (S.state === 'play' || S.state === 'ending') {
    acc += dt; let n = 0;
    while (acc >= DT && n < 12) { step(DT); acc -= DT; n++; }
    render(dt);
  } else if (S.lv) render(0.0001);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// =====================================================================
//                                صفحه‌ها
// =====================================================================
const screens = ['intro', 'menu', 'levels', 'pause', 'done', 'win'];
function show(id) {
  screens.forEach(s => $('#' + s).classList.toggle('show', s === id));
  const inGame = !id;
  $('#hud').classList.toggle('show', inGame);
  $('#pauseBtn').classList.toggle('show', inGame);
  $('#muteBtn').classList.toggle('show', true);
}
let toastT = null;
function toast(t) {
  const el = $('#toast'); el.textContent = t; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2600);
}
function updateHud() {
  $('#hudStars').textContent = S.starsTotal ? `⭐ ${fa(S.starsGot)} از ${fa(S.starsTotal)}` : '';
  $('#hudBoss').textContent = S.ball ? 'توپ سیاه: ' + '⚫'.repeat(Math.max(0, S.ball.hp))
    : S.gb ? 'غول زرد: ' + '💛'.repeat(Math.max(0, S.gb.giant.hp))
    : S.boss ? 'غول: ' + '💗'.repeat(Math.max(0, S.boss.hp)) : '';
}
function startLevel(li) { show(null); pointers.clear(); loadLevel(li); }
function finishLevel() {
  if (S.state !== 'play') return;
  S.state = 'done'; Audio.sfx('win');
  if (S.li + 1 >= unlocked && S.li + 1 < LEVELS.length) { unlocked = S.li + 2; try { localStorage.setItem('alpUnlocked', unlocked); } catch (e) {} }
  if (S.li === LEVELS.length - 1) { show('win'); Audio.play('main'); return; }
  $('#doneStars').textContent = `ستاره‌هایی که با هم جمع کردید: ⭐ ${fa(S.starsGot)} از ${fa(S.starsTotal)}`;
  show('done');
}
function pauseGame() { if (S.state !== 'play') return; S.state = 'pause'; show('pause'); }
function resumeGame() { S.state = 'play'; show(null); last = performance.now(); acc = 0; }

function buildLevelButtons() {
  const box = $('#levelBtns'); box.innerHTML = '';
  ['۱ باغ شاد 🌳', '۲ سرزمین ابرها ☁️', '۳ غول صورتی 👾', '۴ فرار از غول زرد 🏃', '۵ داخل فانوس 🏮', '۶ توپ سیاه ⚫'].forEach((t, i) => {
    const b = document.createElement('button'); b.className = 'btn ' + ['', 'blue', 'orange'][i % 3];
    b.textContent = (i < unlocked ? '' : '🔒 ') + t; b.disabled = i >= unlocked;
    b.onclick = () => startLevel(i); box.appendChild(b);
  });
  $('#modeHelp').innerHTML = S.mode === '1p'
    ? 'تو <b style="color:#f27d1a">آلپ</b> هستی و کامپیوتر <b style="color:#2f8fe0">آیسل</b> را بازی می‌کند.<br>با ماوس هر جا کلیک کنی و نگه داری، آلپ می‌رود آنجا. بالای سرِ آلپ کلیک کنی، می‌پرد!<br>(کلیدهای جهت‌نما هم کار می‌کنند)'
    : (isTouch ? 'صفحه دو نیمه می‌شود: نیمه‌ی چپ برای <b style="color:#2f8fe0">آیسل</b> و نیمه‌ی راست برای <b style="color:#f27d1a">آلپ</b>. هر کس دکمه‌های نیمه‌ی خودش را می‌زند.<br>'
      : '') + 'روی کیبورد: <b style="color:#f27d1a">آلپ</b> با ← → و ↑ (پرش) — <b style="color:#2f8fe0">آیسل</b> با A و D و W (پرش)';
}

$('#startBtn').onclick = () => {
  Audio.init(); Audio.play('main');
  if (isTouch) { const de = document.documentElement; const rf = de.requestFullscreen || de.webkitRequestFullscreen; if (rf) { try { const pr = rf.call(de); if (pr && pr.then) pr.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (e) {} } }
  show('menu');
};
$('#m2').onclick = () => { S.mode = '2p'; buildLevelButtons(); show('levels'); };
$('#m1').onclick = () => { S.mode = '1p'; buildLevelButtons(); show('levels'); };
$('#backMenu').onclick = () => show('menu');
$('#pauseBtn').onclick = pauseGame;
$('#resumeBtn').onclick = resumeGame;
$('#restartBtn').onclick = () => startLevel(S.li);
$('#toMenuBtn').onclick = () => { S.state = 'menu'; Audio.play('main'); show('menu'); };
$('#nextBtn').onclick = () => startLevel(S.li + 1);
$('#doneMenuBtn').onclick = () => { S.state = 'menu'; show('menu'); };
$('#againBtn').onclick = () => { S.state = 'menu'; show('menu'); };
const muteBtn = $('#muteBtn');
muteBtn.textContent = Audio.muted ? '🔇' : '🔊';
muteBtn.onclick = () => { Audio.init(); muteBtn.textContent = Audio.toggle() ? '🔇' : '🔊'; };
$('#menuHelp').textContent = isTouch ? 'گوشی یا تبلت را افقی بگیرید.' : 'در کامپیوتر: دو نفره با کیبورد، یا یک نفره با ماوس (کامپیوتر نقش آیسل را بازی می‌کند).';
muteBtn.classList.add('show');
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });

// =====================================================================
//         مرحله‌های جدید آلپ: غول زرد، داخل فانوس، توپ سیاه
// =====================================================================
function mkGiant(x, G) { return { x, y: G - 190, w: 170, h: 190, face: 1, t: 0, state: 'walk', hp: 3, flash: 0, rot: 0, scale: 1, target: null }; }

// ---------- مرحله ۴: فرار از غول زرد ----------
function updateChase(dt) {
  const L = S.lv, g = S.giant;
  g.t += dt;
  if (g.t > 2.5 && g.x + g.w < L.giantStop) g.x += 150 * dt;
  if (g.x + g.w > L.giantStop) g.x = L.giantStop - g.w;
  const hb = { x: g.x + 20, y: g.y + 20, w: g.w - 40, h: g.h - 20 };
  for (const p of S.players) if (overlap(p, hb) && p.hurt <= 0) {
    hurt(p, 1); p.vx = 560; p.vy = -560;
    g.x = Math.max(-400, g.x - 260);
  }
  // کلید
  const k = L.key;
  if (k && !k.got) for (const p of S.players) if (Math.hypot(p.x + 20 - k.x, p.y + 27 - k.y) < 42) {
    k.got = true; k.by = p; Audio.sfx('win'); puff(k.x, k.y, '#ffd23a', 16); toast('کلید پیدا شد! برید سمت فانوس 🏮');
  }
}

// ---------- مرحله ۵: داخل فانوس ----------
function updateGiantBoss(dt) {
  const L = S.lv, gb = S.gb, g = gb.giant, G = 560;
  g.t += dt; if (g.flash > 0) g.flash -= dt;
  for (const d of gb.dolls) {
    if (d.cool > 0) d.cool -= dt;
    d.lit = plateById(d.plate).pressed && d.cool <= 0 && g.state === 'walk';
    if (d.knock > 0) d.knock -= dt;
  }
  const gcx = g.x + g.w / 2;
  if (g.state === 'wait') { if (g.t > 2) { g.state = 'walk'; g.t = 0; } }
  else if (g.state === 'walk') {
    const lit = gb.dolls.find(d => d.lit);
    let tx;
    if (lit) tx = lit.x + (lit.x < 650 ? 120 : -120);
    else { const near = S.players.slice().sort((a, b) => Math.abs(a.x - gcx) - Math.abs(b.x - gcx))[0]; tx = near.x + 20; }
    const sp = lit ? 140 : 75;
    if (Math.abs(tx - gcx) > 8) { g.face = Math.sign(tx - gcx); g.x += g.face * sp * dt; }
    g.x = clamp(g.x, 40, 1260 - g.w);
    if (lit && Math.abs(tx - (g.x + g.w / 2)) < 14) { g.state = 'smash'; g.t = 0; g.doll = lit; }
  } else if (g.state === 'smash') {
    if (g.t > 0.5 && !g.smashed) { g.smashed = true; g.doll.knock = 1.5; g.doll.cool = 3; S.shake = 0.3; Audio.sfx('boom'); puff(g.doll.x, 500, '#fff', 12); }
    if (g.t > 0.9) { g.state = 'dizzy'; g.t = 0; g.smashed = false; toast('غول زرد گیج شد! دکمه‌ی صورتی رو بزنید! 💗'); }
  } else if (g.state === 'dizzy') {
    if (plateById('pk').pressed && !gb.pink) { gb.pink = { t: 0, x0: -150, y0: 120 }; Audio.sfx('jump'); }
    if (g.t > 7 && !gb.pink) { g.state = 'walk'; g.t = 0; }
  } else if (g.state === 'hurt') {
    if (g.t > 1.3) {
      if (g.hp <= 0) { g.state = 'defeat'; g.t = 0; Audio.sfx('win'); toast('غول زرد شکست خورد! 🎉'); }
      else { g.state = 'walk'; g.t = 0; toast('آفرین! باز هم!'); }
    }
  } else if (g.state === 'defeat') {
    g.scale = Math.max(0, 1 - g.t * 0.6); g.rot += dt * 8;
    if (Math.random() < 0.5) confetti(rnd(100, 1200), rnd(150, 300));
    if (g.t > 3.2) finishLevel();
  }
  // غول صورتی کمک می‌کند
  if (gb.pink) {
    const pk = gb.pink; pk.t += dt;
    const f = Math.min(1, pk.t / 1.1), tx = g.x + g.w / 2 - 75, ty = g.y - 100;
    pk.x = pk.x0 + (tx - pk.x0) * f; pk.y = pk.y0 + (ty - pk.y0) * f - Math.sin(f * Math.PI) * 220;
    if (f >= 1 && !pk.hit) {
      pk.hit = true; g.hp--; g.flash = 1.2; g.state = 'hurt'; g.t = 0; S.shake = 0.5; Audio.sfx('boom'); Audio.sfx('stomp');
      puff(g.x + g.w / 2, g.y + 20, '#e2457a', 20); updateHud();
    }
    if (pk.t > 2.2) gb.pink = null;
  }
  if (g.state === 'walk' || g.state === 'smash') {
    const hb = { x: g.x + 25, y: g.y + 30, w: g.w - 50, h: g.h - 30 };
    for (const p of S.players) if (overlap(p, hb)) hurt(p, p.x + 20 < g.x + g.w / 2 ? -1 : 1);
  }
}

// ---------- مرحله ۶: توپ سیاه ----------
function updateBall(dt) {
  const L = S.lv, bl = S.ball, b = S.boss;
  bl.t += dt; if (bl.flash > 0) bl.flash -= dt;
  if (!bl.good) { bl.x = 650 + Math.sin(bl.t * 0.45) * 470; bl.y = 235 + Math.sin(bl.t * 1.3) * 30; }
  else { bl.y = approach(bl.y, 230, dt * 60); }
  // تفنگ‌ها: روی سکو خودکار شلیک می‌کنند
  if (!bl.good) for (const p of S.players) {
    p.gunT = (p.gunT || 0) - dt;
    const onPlat = p.onGround && p.ground && p.ground.kind === 'float';
    if (p.gunT <= 0 && p.hurt <= 0.85) {
      p.gunT = onPlat ? 0.35 : 0.6;
      const sx = p.x + 20, sy = p.y + 10, d = Math.hypot(bl.x - sx, bl.y - sy) || 1;
      S.shots.push({ x: sx, y: sy, vx: (bl.x - sx) / d * 650, vy: (bl.y - sy) / d * 650, c: p.color, i: p.i, life: 1.5 });
      Audio.sfx('click');
    }
  }
  for (const s of S.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (!bl.good && Math.hypot(s.x - bl.x, s.y - bl.y) < 42) {
      s.life = 0; bl.last[s.i] = S.t; puff(s.x, s.y, s.c, 5);
      if (S.t - bl.last[0] < 2 && S.t - bl.last[1] < 2) {
        bl.last = [-9, -9]; bl.hp--; bl.flash = 0.6; Audio.sfx('zap'); S.shake = 0.25; updateHud();
        if (bl.hp <= 0) { bl.good = true; bl.t2 = 0; b.state = 'friend2'; b.t = 0; S.waves = []; Audio.sfx('win'); toast('توپ سیاه خوب شد! غول صورتی دوباره مهربون شد 💖'); }
      }
    }
  }
  S.shots = S.shots.filter(s => s.life > 0);
  if (bl.good) {
    bl.t2 += dt;
    if (Math.random() < 0.5) confetti(rnd(100, 1200), rnd(150, 300));
    if (bl.t2 > 4.5) finishLevel();
  }
}

function drawGiant(g, bottomY) {
  const flash = g.flash > 0 && Math.floor(g.flash * 14) % 2 === 0;
  const bob = g.state === 'walk' ? Math.abs(Math.sin(g.t * 5)) * -6 : 0;
  const rot = g.state === 'dizzy' ? Math.sin(S.t * 3) * 0.1 : g.state === 'smash' ? -0.25 * g.face : g.rot || 0;
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(g.x + g.w / 2, bottomY, 90 * (g.scale || 1), 12, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(g.x + g.w / 2, bottomY); ctx.scale(g.scale || 1, g.scale || 1); ctx.translate(-(g.x + g.w / 2), -bottomY);
  drawImg('giant', g.x + g.w / 2, bottomY + 6 + bob, 225, g.face > 0, 0, rot, flash ? 0.35 : 1);
  ctx.restore();
  if (g.state === 'dizzy') for (let i = 0; i < 3; i++) { const a = S.t * 4 + i * 2.1; drawStar(g.x + g.w / 2 + Math.cos(a) * 70, g.y - 10 + Math.sin(a) * 14, 11, a); }
}
function drawKey(x, y) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(S.t * 3) * 0.2);
  ctx.fillStyle = '#ffd23a'; ctx.strokeStyle = '#7a5a00'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(-14, 0, 11, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillRect(-4, -4, 30, 8); ctx.strokeRect(-4, -4, 30, 8);
  ctx.fillRect(16, 4, 5, 9); ctx.fillRect(23, 4, 5, 6);
  ctx.fillStyle = '#7a5a00'; ctx.beginPath(); ctx.arc(-14, 0, 4, 0, 7); ctx.fill();
  ctx.restore();
}
function drawLantern(g, locked) {
  const x = g.x, y = g.y, glow = 0.5 + Math.sin(S.t * 4) * 0.15;
  ctx.fillStyle = `rgba(255,210,80,${0.25 * glow})`; ctx.beginPath(); ctx.arc(x + 80, y - 120, 150, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 4;
  ctx.fillStyle = '#c98a00'; roundRect(x + 10, y - 22, 140, 22, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = `rgba(255,236,150,${0.75})`; ctx.fillRect(x + 22, y - 200, 116, 178); ctx.strokeRect(x + 22, y - 200, 116, 178);
  ctx.fillStyle = '#ff9a1a'; ctx.beginPath(); ctx.ellipse(x + 80, y - 130 + Math.sin(S.t * 9) * 3, 16, 30, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe04a'; ctx.beginPath(); ctx.ellipse(x + 80, y - 122, 8, 16, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#c98a00'; ctx.beginPath(); ctx.moveTo(x, y - 198); ctx.lineTo(x + 80, y - 260); ctx.lineTo(x + 160, y - 198); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + 80, y - 272, 14, 0, 7); ctx.stroke();
  for (const bx of [x + 22, x + 61, x + 99, x + 138]) { ctx.beginPath(); ctx.moveTo(bx, y - 200); ctx.lineTo(bx, y - 22); ctx.stroke(); }
  ctx.fillStyle = '#8b5a2b'; ctx.fillRect(x + 58, y - 90, 44, 68); ctx.strokeRect(x + 58, y - 90, 44, 68);
  if (locked) {
    ctx.fillStyle = '#888'; roundRect(x + 66, y - 66, 28, 24, 4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 80, y - 68, 9, Math.PI, 0); ctx.stroke();
  }
  ctx.fillStyle = '#2b2118'; ctx.font = `bold 22px ${FONT}`; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillText('فانوس 🏮', x + 80, y - 290);
  if (g.wait >= 0) bubble(x + 80, y - 330 + Math.sin(S.t * 4) * 4, g.wait === 1 ? 'منتظر آیسل...' : 'منتظر آلپ...', g.wait === 1 ? COL.aysel : COL.alp);
  if (locked && g.near) bubble(x + 80, y - 330, 'کلید لازمه! 🔑', '#c98a00');
}
function drawFence(x, G) {
  ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 3; ctx.fillStyle = '#b07a43';
  for (let i = 0; i < 4; i++) { ctx.fillRect(x + i * 22, G - 110, 14, 110); ctx.strokeRect(x + i * 22, G - 110, 14, 110); }
  ctx.fillRect(x - 6, G - 90, 90, 12); ctx.strokeRect(x - 6, G - 90, 90, 12); ctx.fillRect(x - 6, G - 45, 90, 12); ctx.strokeRect(x - 6, G - 45, 90, 12);
}
function drawExtras() {
  const L = S.lv;
  if (L.fence) drawFence(L.fence, 560);
  if (L.key) { const k = L.key; if (!k.got) drawKey(k.x, k.y + Math.sin(S.t * 3) * 6); else drawKey(k.by.x + 20, k.by.y - 50); }
  if (S.giant) drawGiant(S.giant, 560);
  if (S.gb) {
    const gb = S.gb;
    for (const d of gb.dolls) {
      ctx.fillStyle = '#555'; ctx.fillRect(d.x - 30, 552, 60, 8);
      if (d.lit) { ctx.fillStyle = `rgba(255,230,80,${0.4 + Math.sin(S.t * 12) * 0.3})`; ctx.beginPath(); ctx.arc(d.x, 500, 60, 0, 7); ctx.fill(); ctx.font = `24px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('🎵', d.x + Math.sin(S.t * 8) * 20, 420); }
      drawImg(d.img, d.x, 560, 100, false, d.lit ? Math.sin(S.t * 14) * 0.05 : 0, d.knock > 0 ? (d.x < 650 ? -1.2 : 1.2) * Math.min(1, d.knock) : 0);
    }
    drawGiant(gb.giant, 560);
    if (gb.pink) drawImg('boss', gb.pink.x + 75, gb.pink.y + 112, 140, true, 0, Math.sin(S.t * 10) * 0.2);
    const pkp = plateById('pk');
    if (gb.giant.state === 'dizzy') { ctx.font = `30px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('💗', pkp.x + 32, pkp.y - 40 - Math.abs(Math.sin(S.t * 5)) * 12); }
  }
  if (S.ball) {
    const bl = S.ball, b = S.boss;
    if (!bl.good) { ctx.strokeStyle = '#f28c28'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(b.x + b.w * 0.8, b.y + 40); ctx.quadraticCurveTo((b.x + bl.x) / 2, bl.y + 200, bl.x, bl.y + 38); ctx.stroke(); }
    if (bl.good) {
      ctx.fillStyle = '#fff'; ctx.strokeStyle = '#2b2118'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(bl.x, bl.y, 36, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2b2118'; ctx.beginPath(); ctx.arc(bl.x - 11, bl.y - 8, 4, 0, 7); ctx.arc(bl.x + 11, bl.y - 8, 4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(bl.x, bl.y + 4, 14, 0.2, Math.PI - 0.2); ctx.stroke();
      ctx.strokeStyle = '#ffe04a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(bl.x, bl.y - 46, 26, 8, 0, 0, 7); ctx.stroke();
    } else drawImg('ball', bl.x, bl.y + 46, 92, false, 0, Math.sin(S.t * 2) * 0.2, bl.flash > 0 && Math.floor(bl.flash * 14) % 2 === 0 ? 0.3 : 1);
    for (const s of S.shots) { ctx.fillStyle = s.c; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, 7, 0, 7); ctx.fill(); ctx.stroke(); }
  }
}

// هوش مصنوعی آیسل در مرحله‌های جدید (اگر هدف خاصی دارد برمی‌گرداند)
function aiSpecial(ai, alp) {
  const L = S.lv, acx = ai.x + 20, pcx = alp.x + 20;
  if (L.kind === 'giant') {
    const g = S.gb.giant, pk = plateById('pk');
    const alpLure = S.gb.dolls.some(d => plateById(d.plate).pressed && Math.abs(pcx - plateById(d.plate).x - 32) < 40);
    if (g.state === 'dizzy' || g.state === 'smash') {
      if (alpLure) return { target: pk.x + 32, hold: true };
      const myDoll = S.gb.dolls.find(d => Math.abs(acx - plateById(d.plate).x - 32) < 40);
      if (myDoll) { ai.waitPlate = g.state === 'dizzy' && !plateById('pk').pressed ? pk : null; return { target: acx, hold: true, still: true }; }
      return { target: pk.x + 32, hold: true };
    }
    if (alpLure) return { target: clamp(g.x + g.w / 2 < 650 ? 1000 : 300, 100, 1200), hold: false };
    const far = S.gb.dolls.map(d => plateById(d.plate)).sort((a, b) => Math.abs(b.x - pcx) - Math.abs(a.x - pcx))[0];
    return { target: far.x + 32, hold: true };
  }
  if (L.kind === 'ball') {
    const plats = L.solids.filter(s => s.kind === 'float');
    if (ai.onGround && ai.ground && ai.ground.kind === 'float' && !S.ball.good) return { target: ai.ground.x + ai.ground.w / 2, hold: true };
    const bx = S.boss.x + S.boss.w / 2;
    const low = plats.filter(s => s.y > 400).sort((a, b) => Math.abs(b.x + 85 - bx) - Math.abs(a.x + 85 - bx));
    const pick = low.find(s => !(alp.ground === s)) || low[0];
    const tx = pick.x + pick.w / 2;
    return { target: tx, hold: true, jumpUnder: Math.abs(tx - acx) < 90 && ai.onGround && ai.y + ai.h > pick.y + 20 };
  }
  if (L.kind === 'chase') {
    const d = L.devices.find(q => q.keyGate); if (!d) return null;
    const gl = d.x, aiLeft = acx < gl;
    const pa = plateById(d.link[0]);
    if (aiLeft && (pcx > gl || (!L.key.got && gl - pcx < 300 && pcx < gl && pcx > gl - 400))) return { target: pa.x + 32, hold: true };
    if (!aiLeft && pcx < gl) return { target: plateById(d.link[1]).x + 32, hold: true };
    if (L.key.got && aiLeft) return { skipGates: true };
  }
  return null;
}

// حالت آزمایشی برای تست خودکار
window.__alp = { S, startLevel, aiThink, LEVELS };

// نصب برای کار آفلاین
if ('serviceWorker' in navigator && location.protocol === 'https:' && window.top === window) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
})();
