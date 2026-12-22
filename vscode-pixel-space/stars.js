// 🌌 Sooy Starfield — builds the star layer and launches shooting stars
(function () {
  const STAR_COUNT = 70;              // 별 개수 (은은하게)
  const METEOR_MIN_GAP = 9000;        // 별똥별 최소 간격 (ms)
  const METEOR_MAX_GAP = 22000;       // 별똥별 최대 간격 (ms)
  const UFO_FIRST = [20000, 60000];   // 켜고 나서 첫 UFO 등장 (ms 범위)
  const UFO_GAP = [120000, 300000];   // 이후 UFO 간격 (2~5분)
  const ASTRO_FIRST = [40000, 90000]; // 켜고 나서 첫 우주비행사 등장 (ms 범위)
  const ASTRO_GAP = [180000, 360000]; // 이후 우주비행사 간격 (3~6분)
  const SPARKLE = true;               // 타이핑 스파클 on/off

  // Dracula palette, weighted: white > purple > pink > cyan > yellow
  const PALETTE = [
    ['#f8f8f2', 38],
    ['#bd93f9', 30],
    ['#ff79c6', 18],
    ['#8be9fd', 10],
    ['#f1fa8c', 4],
  ];
  const TOTAL = PALETTE.reduce((s, [, w]) => s + w, 0);
  const pickColor = () => {
    let r = Math.random() * TOTAL;
    for (const [c, w] of PALETTE) { if ((r -= w) <= 0) return c; }
    return PALETTE[0][0];
  };
  const rand = (a, b) => a + Math.random() * (b - a);

  // 🪐 픽셀 행성 — 종류별 표면 + 자전
  const PX = 2;          // 도트 1칸 = 몇 px (더 투박하게: 3)
  const SPIN_TICK = 300; // 자전 프레임 간격 (ms) — 클수록 더 뚝뚝

  // [그림자, 어두움, 기본, 하이라이트]
  const PAL = {
    satA:  ['#3a2862', '#5f43a0', '#c4a3f3', '#f1e6ff'],
    satB:  ['#4a2650', '#87487f', '#e7a6cf', '#ffe3f2'],
    satC:  ['#16304e', '#2d6f9a', '#8be9fd', '#e6fbff'],
    satD:  ['#1f2a55', '#4a5fb0', '#a9b8ff', '#eef1ff'],
    ocean: ['#0b2140', '#1c5688', '#46aee6', '#b8f0ff'],
    land:  ['#0f2a22', '#28694a', '#50d27b', '#c9ffd8'],
    ice:   ['#454b66', '#98a1c6', '#e6ecff', '#ffffff'],
    rust:  ['#36122a', '#86305a', '#ff79c6', '#ffd3ec'],
    rustDk:['#220a1a', '#5a1d3e', '#b84d8c', '#ff9fd4'],
    venA:  ['#3f3612', '#948a32', '#f1fa8c', '#fffde0'],
    venB:  ['#2e2810', '#6f6724', '#c9cf6a', '#f4f7bf'],
  };
  const RING = { dark: '#6a3a6e', mid: '#c77dbb', hi: '#ffc6e6' };

  // ── 3D value noise (구 표면 무늬용)
  const hash = (x, y, z, s) => {
    const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.3) * 43758.5453;
    return h - Math.floor(h);
  };
  const smooth = (t) => t * t * (3 - 2 * t);
  function noise(x, y, z, s) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = smooth(x - xi), yf = smooth(y - yi), zf = smooth(z - zi);
    const lerp = (a, b, t) => a + (b - a) * t;
    const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz, s);
    return lerp(
      lerp(lerp(c(0, 0, 0), c(1, 0, 0), xf), lerp(c(0, 1, 0), c(1, 1, 0), xf), yf),
      lerp(lerp(c(0, 0, 1), c(1, 0, 1), xf), lerp(c(0, 1, 1), c(1, 1, 1), xf), yf), zf);
  }
  const fbm = (x, y, z, s) => noise(x, y, z, s) * 0.65 + noise(x * 2.1, y * 2.1, z * 2.1, s + 5) * 0.35;

  // ── 표면 종류: 구 위의 점(X,Y,Z) → 팔레트
  const SURFACE = {
    saturn: (X, Y, Z, s, p) => {
      const b = Y * 2.8 + 0.35 * noise(X * 2.5, Y * 2.5, Z * 2.5, s);
      const [a, c] = p.bands || [PAL.satA, PAL.satB];
      return Math.floor(b + 10) % 2 ? a : c;
    },
    terran: (X, Y, Z, s) => {
      if (Math.abs(Y) > 0.78) return PAL.ice;
      return fbm(X * 2.2 + 3, Y * 2.2, Z * 2.2, s) > 0.5 ? PAL.land : PAL.ocean;
    },
    rocky: (X, Y, Z, s) => {
      if (Y < -0.8) return PAL.ice;
      return fbm(X * 2.6, Y * 2.6, Z * 2.6, s) < 0.38 ? PAL.rustDk : PAL.rust;
    },
    venus: (X, Y, Z, s) => {
      const w = Y * 3 + Math.sin(X * 3 + Z * 2) * 0.8 + noise(X * 2, Y * 2, Z * 2, s);
      return Math.floor(w + 10) % 2 ? PAL.venA : PAL.venB;
    },
  };

  // r: 반지름(도트 칸) / spin: 자전 주기(초, 0이면 정지) / atmo: 대기 테두리 색
  const PLANETS = [
    { type: 'saturn', x: 88, y: 14, r: 5.5, op: 0.65, glow: '#bd93f9', spin: 70, ring: true },
    { type: 'saturn', x: 9,  y: 52, r: 4.5, op: 0.65, glow: '#8be9fd', spin: 60, ring: true, tilt: 14,
      bands: [PAL.satC, PAL.satD], ringCol: { mid: '#7aa7e8', hi: '#d2f7ff' } },
    { type: 'terran', x: 7,  y: 78, r: 3.5, op: 0.6,  glow: '#8be9fd', spin: 40, moon: true, atmo: 'rgba(139,233,253,0.55)' },
    { type: 'rocky',  x: 94, y: 70, r: 2.5, op: 0.6,  glow: '#ff79c6', spin: 55 },
    { type: 'venus',  x: 15, y: 27, r: 2.5, op: 0.5,  glow: '#f1fa8c', spin: 90, atmo: 'rgba(241,250,140,0.4)' },
  ];

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
  const L = (() => { const v = [-0.45, -0.5, 0.74]; const n = Math.hypot(...v); return v.map((c) => c / n); })();
  const toneOf = (l) => (l > 0.9 ? 3 : l > 0.42 ? 2 : l > 0.12 ? 1 : 0);

  function makeRenderer(p, seed) {
    const r = p.r;
    const ring = p.ring ? { rx: r * 2.2, ry: r * 0.55, a: (p.tilt ?? -10) * Math.PI / 180 } : null;
    const D = ring ? Math.ceil(2 * ring.rx) + 2 : Math.ceil(2 * r) + 4;
    const C = D / 2;
    const cv = document.createElement('canvas');
    cv.width = cv.height = D;
    const ctx = cv.getContext('2d');
    const surf = SURFACE[p.type];

    // 고리: 타원을 촘촘히 샘플링해서 끊김 없이 찍음 (뒤/앞 분리)
    const ringBack = new Map(), ringFront = new Map();
    if (ring) {
      const ca = Math.cos(ring.a), sa = Math.sin(ring.a);
      const rc = p.ringCol || RING;
      const bands = [[0.7, rc.mid], /* 카시니 간극 */ [0.9, rc.hi], [0.97, rc.hi]];
      for (const [s, col] of bands) {
        for (let k = 0; k < 720; k++) {
          const th = (k / 720) * Math.PI * 2;
          const ex = Math.cos(th) * ring.rx * s, ey = Math.sin(th) * ring.ry * s;
          const i = Math.floor(C + ex * ca - ey * sa), j = Math.floor(C + ex * sa + ey * ca);
          if (i < 0 || j < 0 || i >= D || j >= D) continue;
          (Math.sin(th) > 0 ? ringFront : ringBack).set(j * D + i, col);
        }
      }
    }

    return {
      cv, D,
      draw(rot) {
        ctx.clearRect(0, 0, D, D);
        const cr = Math.cos(rot), sr = Math.sin(rot);
        for (let j = 0; j < D; j++) {
          for (let i = 0; i < D; i++) {
            const idx = j * D + i;
            const x = i + 0.5 - C, y = j + 0.5 - C;
            const d2 = x * x + y * y;
            let color = ringBack.get(idx) || null;
            let alpha = 1;

            if (d2 <= r * r) {
              const nx = x / r, ny = y / r, nz = Math.sqrt(Math.max(0, 1 - d2 / (r * r)));
              const X = nx * cr + nz * sr, Z = -nx * sr + nz * cr; // 자전
              const pal = surf(X, ny, Z, seed, p);
              let t = toneOf(nx * L[0] + ny * L[1] + nz * L[2] + BAYER[(j % 4) * 4 + (i % 4)] * 0.14);
              if (ringFront.has(idx - D) && !ringFront.has(idx)) t = Math.max(0, t - 2); // 고리 그림자
              color = pal[t];
            } else if (p.atmo && d2 <= (r + 0.75) * (r + 0.75)) {
              const lit = (x * L[0] + y * L[1]) / Math.sqrt(d2);
              if (lit > 0.35 && !color) { color = p.atmo; alpha = 1; }
            }

            if (ringFront.has(idx)) color = ringFront.get(idx);
            if (color) { ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fillRect(i, j, 1, 1); }
          }
        }
      },
    };
  }

  const spinning = [];

  function addPlanet(field, p, n) {
    const rd = makeRenderer(p, n * 7 + Math.floor(rand(0, 1000)));
    const state = { rd, rot: rand(0, Math.PI * 2), step: p.spin ? (Math.PI * 2) / ((p.spin * 1000) / SPIN_TICK) : 0 };
    rd.draw(state.rot);
    if (state.step) spinning.push(state);

    const el = document.createElement('div');
    el.className = 'sooy-planet';
    el.style.left = (p.x + rand(-3, 3)) + '%';
    el.style.top = (p.y + rand(-4, 4)) + '%';
    el.style.setProperty('--w', rd.D * PX + 'px');
    el.style.setProperty('--px', PX + 'px');
    el.style.setProperty('--c', p.glow);
    el.style.setProperty('--op', p.op);
    // 둥실 이동도 도트 단위로 뚝뚝
    const k = Math.floor(rand(3, 7));
    el.style.setProperty('--fsteps', k);
    el.style.setProperty('--dx', (Math.random() < 0.5 ? -1 : 1) * k * PX + 'px');
    el.style.setProperty('--dy', (Math.random() < 0.5 ? -1 : 1) * Math.floor(rand(1, k + 1)) * PX + 'px');
    el.style.setProperty('--fdur', rand(18, 32).toFixed(1) + 's');
    el.style.setProperty('--fdelay', (-rand(0, 20)).toFixed(1) + 's');
    el.appendChild(rd.cv);

    if (p.moon) {
      const orbit = document.createElement('div');
      orbit.className = 'sooy-orbit';
      orbit.style.setProperty('--orbit', Math.round(p.r * 2 * PX * 2.1) + 'px');
      orbit.style.setProperty('--odur', rand(14, 22).toFixed(1) + 's');
      const moon = document.createElement('div');
      moon.className = 'sooy-moon';
      orbit.appendChild(moon);
      el.appendChild(orbit);
    }
    field.appendChild(el);
  }

  function startSpin() {
    if (!spinning.length) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setInterval(() => {
      if (document.hidden) return;
      for (const s of spinning) { s.rot += s.step; s.rd.draw(s.rot); }
    }, SPIN_TICK);
  }

  const REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const snap = (v) => Math.round(v / PX) * PX;

  function build() {
    if (document.getElementById('sooy-starfield')) return;
    const field = document.createElement('div');
    field.id = 'sooy-starfield';
    field.style.setProperty('--px', PX + 'px');

    // ✨ 픽셀 별
    for (let i = 0; i < STAR_COUNT; i++) {
      const s = document.createElement('div');
      const roll = Math.random();
      const kind = roll < 0.12 ? ' big' : roll < 0.45 ? ' tiny' : '';
      s.className = 'sooy-star' + kind;
      s.style.left = rand(0, 100).toFixed(2) + '%';
      s.style.top = rand(0, 100).toFixed(2) + '%';
      s.style.setProperty('--c', pickColor());
      s.style.setProperty('--peak', kind === ' big' ? '1' : rand(0.6, 0.9).toFixed(2));
      s.style.setProperty('--dur', (kind === ' big' ? rand(4, 8) : rand(2.5, 6.5)).toFixed(2) + 's');
      s.style.setProperty('--delay', (-rand(0, 8)).toFixed(2) + 's');
      field.appendChild(s);
    }

    PLANETS.forEach((p, n) => addPlanet(field, p, n));
    startSpin();

    document.body.appendChild(field);
    if (REDUCED) return;
    scheduleMeteor(field);
    scheduleUfo(field, UFO_FIRST);
    scheduleAstro(field, ASTRO_FIRST);
    if (SPARKLE) installSparkle(field);
  }

  // 🌠 픽셀 별똥별 — 기울기 1:2 계단 꼬리, 머리는 왼쪽 아래
  function meteorCanvas() {
    const len = randInt(28, 50), pad = 2;
    const W = len + pad * 2 + 1, H = Math.ceil(len / 2) + pad * 2 + 1;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    const dot = (x, y, c, a) => { ctx.globalAlpha = a; ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); };
    const hx = pad, hy = H - pad - 2;

    for (let k = 0; k < len; k++) {
      const t = k / len;
      if (t > 0.4 && Math.random() < (t - 0.4) * 1.5) continue; // 꼬리 끝은 도트가 듬성듬성
      const x = hx + 2 + k, y = hy + 1 - Math.floor(k / 2);
      const c = t < 0.08 ? '#f8f8f2' : t < 0.3 ? '#ff79c6' : '#bd93f9';
      dot(x, y, c, t < 0.08 ? 1 : Math.max(0.2, 1 - t));
      if (t < 0.2) dot(x, y + 1, '#ff79c6', 0.45); // 앞쪽 꼬리는 두껍게
    }
    // 머리: 2x2 흰 도트 + 둘레 글로우
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([dx, dy]) => dot(hx + dx, hy + dy, '#f8f8f2', 1));
    [[-1, 0], [-1, 1], [0, -1], [1, -1], [0, 2], [1, 2], [2, 0]].forEach(([dx, dy]) => dot(hx + dx, hy + dy, '#ff79c6', 0.4));
    return { cv, W, H };
  }

  function launchMeteor(field) {
    if (document.hidden) return;
    const { cv, W, H } = meteorCanvas();
    cv.className = 'sooy-meteor';
    cv.style.width = W * PX + 'px';
    cv.style.height = H * PX + 'px';
    cv.style.left = rand(45, 100) + '%';
    cv.style.top = rand(-5, 35) + '%';
    const steps = randInt(60, 110); // 한 스텝 = 왼쪽 2칸, 아래 1칸
    cv.style.setProperty('--msteps', steps);
    cv.style.setProperty('--mx', -steps * 2 * PX + 'px');
    cv.style.setProperty('--my', steps * PX + 'px');
    cv.style.setProperty('--mdur', rand(1.2, 1.9).toFixed(2) + 's');
    cv.addEventListener('animationend', (e) => { if (e.target === cv) cv.remove(); });
    field.appendChild(cv);
  }

  function scheduleMeteor(field) {
    setTimeout(() => {
      launchMeteor(field);
      scheduleMeteor(field);
    }, rand(METEOR_MIN_GAP, METEOR_MAX_GAP));
  }

  // 🛸 UFO
  const UFO_ROWS = [
    '.....ccccc.....',
    '....cwwcccc....',
    '...cwccccccc...',
    '.mmmmmmmmmmmmm.',
    'mppLppLpLppLppm',
    '.mmmmmmmmmmmmm.',
    '...ddddddddd...',
  ];
  const UFO_COL = { c: 'rgba(139,233,253,0.9)', w: '#e6fbff', m: '#6272a4', p: '#bd93f9', d: '#44475a' };
  const LIGHTS = ['#f1fa8c', '#ff79c6'];

  function drawUfo(ctx, frame) {
    ctx.clearRect(0, 0, 15, 7);
    let k = 0;
    UFO_ROWS.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === '.') return;
      ctx.fillStyle = ch === 'L' ? LIGHTS[(k++ + frame) % 2] : UFO_COL[ch];
      ctx.fillRect(x, y, 1, 1);
    }));
  }

  function beamCanvas() {
    const W = 15, H = 16;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    for (let y = 0; y < H; y++) {
      const half = 2 + (y / (H - 1)) * 5.5;
      for (let x = 0; x < W; x++) {
        if (Math.abs(x + 0.5 - W / 2) > half) continue;
        if (y > 3 && (x + y) % 2) continue; // 아래로 갈수록 체커 디더링
        ctx.globalAlpha = 0.75 - (y / H) * 0.5;
        ctx.fillStyle = y % 4 === 0 ? '#f1fa8c' : '#8be9fd';
        ctx.fillRect(x, y, 1, 1);
      }
    }
    cv.style.width = W * PX + 'px';
    cv.style.height = H * PX + 'px';
    return cv;
  }

  function launchUfo(field) {
    if (document.hidden) return;
    const ufo = document.createElement('div');
    ufo.className = 'sooy-ufo';
    const bob = document.createElement('div');
    bob.className = 'sooy-ufo-bob';
    const body = document.createElement('canvas');
    body.className = 'sooy-ufo-body';
    body.width = 15; body.height = 7;
    body.style.width = 15 * PX + 'px';
    body.style.height = 7 * PX + 'px';
    const ctx = body.getContext('2d');
    let frame = 0;
    drawUfo(ctx, frame);
    const beam = beamCanvas();
    beam.className = 'sooy-beam';
    bob.append(body, beam);
    ufo.appendChild(bob);

    const vw = window.innerWidth, w = 15 * PX;
    const ltr = Math.random() < 0.5;
    const from = ltr ? -w - 20 : vw + 20, to = ltr ? vw + 20 : -w - 20;
    const dur = rand(16, 24);
    ufo.style.setProperty('--y', rand(8, 45).toFixed(1) + '%');
    ufo.style.setProperty('--from', snap(from) + 'px');
    ufo.style.setProperty('--to', snap(to) + 'px');
    ufo.style.setProperty('--usteps', Math.round(Math.abs(to - from) / PX));
    ufo.style.setProperty('--udur', dur.toFixed(1) + 's');

    const blink = setInterval(() => drawUfo(ctx, ++frame), 350);
    const beamAt = setTimeout(() => {
      ufo.classList.add('beaming');
    }, dur * 1000 * rand(0.3, 0.6));
    ufo.addEventListener('animationend', (e) => {
      if (e.target !== ufo) return;
      clearInterval(blink); clearTimeout(beamAt); ufo.remove();
    });
    field.appendChild(ufo);
  }

  function scheduleUfo(field, gap) {
    setTimeout(() => {
      launchUfo(field);
      scheduleUfo(field, UFO_GAP);
    }, rand(gap[0], gap[1]));
  }

  // 👨‍🚀 우주비행사 — 회전 프레임을 도트 단위로 미리 계산 (CSS rotate는 도트가 뭉개져서)
  const ASTRO_ROWS = [
    '....WWWW....',
    '...WWWWWWG..',
    '..WWVVVVWG..',
    '..WVHVVVVG..',
    '..WVVVVVVG..',
    '..WWVVVVWG..',
    '.BWWWWWWWWB.',
    'WWWWWPPWWWGG',
    'WG.WWWWWWG.G',
    '...WWWWWWG..',
    '...WWG.WWG..',
    '...WWG.WWG..',
    '...DDD.DDD..',
  ];
  const ASTRO_COL = { W: '#f8f8f2', G: '#a9a6c8', V: '#7b5fc4', H: '#e6fbff', B: '#6272a4', P: '#ff79c6', D: '#44475a' };
  const ASTRO_FRAMES = 16;

  const astroFrames = (() => {
    const h = ASTRO_ROWS.length, w = ASTRO_ROWS[0].length;
    const S = Math.ceil(Math.hypot(w, h)) + 2;
    const frames = [];
    for (let f = 0; f < ASTRO_FRAMES; f++) {
      const a = (f / ASTRO_FRAMES) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const dots = [];
      for (let j = 0; j < S; j++) {
        for (let i = 0; i < S; i++) {
          // 3x3 슈퍼샘플링 → 가장 많이 걸린 색 (덜 뭉개지게)
          const cnt = {};
          let filled = 0;
          for (let u = 0; u < 3; u++) {
            for (let v = 0; v < 3; v++) {
              const x = i + (u + 0.5) / 3 - S / 2, y = j + (v + 0.5) / 3 - S / 2;
              const sx = Math.floor(x * ca + y * sa + w / 2), sy = Math.floor(-x * sa + y * ca + h / 2);
              const ch = sy >= 0 && sy < h && sx >= 0 && sx < w ? ASTRO_ROWS[sy][sx] : '.';
              if (ch !== '.') { cnt[ch] = (cnt[ch] || 0) + 1; filled++; }
            }
          }
          if (filled >= 5) {
            const ch = Object.keys(cnt).reduce((a, b) => (cnt[a] >= cnt[b] ? a : b));
            dots.push([i, j, ASTRO_COL[ch]]);
          }
        }
      }
      frames.push(dots);
    }
    return { S, frames };
  })();

  function launchAstro(field) {
    if (document.hidden) return;
    const { S, frames } = astroFrames;
    const cv = document.createElement('canvas');
    cv.className = 'sooy-astro';
    cv.width = cv.height = S;
    cv.style.width = cv.style.height = S * PX + 'px';
    const ctx = cv.getContext('2d');
    const dir = Math.random() < 0.5 ? 1 : -1;               // 회전 방향
    let f = randInt(0, ASTRO_FRAMES - 1);
    const draw = () => {
      ctx.clearRect(0, 0, S, S);
      for (const [i, j, c] of frames[f]) { ctx.fillStyle = c; ctx.fillRect(i, j, 1, 1); }
    };
    draw();

    const vw = window.innerWidth, vh = window.innerHeight, size = S * PX;
    const ltr = Math.random() < 0.5;
    const x0 = ltr ? -size - 10 : vw + 10, x1 = ltr ? vw + 10 : -size - 10;
    const y0 = rand(0.15, 0.75) * vh, y1 = y0 + rand(-0.15, 0.15) * vh;
    const dur = rand(70, 100);
    cv.style.setProperty('--ax0', snap(x0) + 'px');
    cv.style.setProperty('--ay0', snap(y0) + 'px');
    cv.style.setProperty('--ax1', snap(x1) + 'px');
    cv.style.setProperty('--ay1', snap(y1) + 'px');
    cv.style.setProperty('--asteps', Math.round(Math.abs(x1 - x0) / PX));
    cv.style.setProperty('--adur', dur.toFixed(1) + 's');

    const spin = setInterval(() => {
      f = (f + dir + ASTRO_FRAMES) % ASTRO_FRAMES;
      draw();
    }, rand(2000, 3000)); // 한 바퀴 약 30~50초
    cv.addEventListener('animationend', () => { clearInterval(spin); cv.remove(); });
    field.appendChild(cv);
  }

  function scheduleAstro(field, gap) {
    setTimeout(() => {
      launchAstro(field);
      scheduleAstro(field, ASTRO_GAP);
    }, rand(gap[0], gap[1]));
  }

  // ⌨️ 타이핑 스파클 — 에디터 커서 위치에서 도트 별가루
  const SPARK_MAX = 80;
  let sparkLive = 0, lastSpark = 0;

  function cursorRect() {
    const c = document.querySelector('.monaco-editor.focused .cursors-layer .cursor');
    if (!c) return null;
    const r = c.getBoundingClientRect();
    return r.width || r.height ? r : null;
  }

  function burst(field) {
    const r = cursorRect();
    if (!r) return;
    const ox = snap(r.left + r.width / 2), oy = snap(r.top + r.height / 2);
    const n = randInt(2, 4);
    for (let i = 0; i < n && sparkLive < SPARK_MAX; i++) {
      const sp = document.createElement('div');
      sp.className = 'sooy-spark' + (Math.random() < 0.25 ? ' x' : '');
      sp.style.left = ox + 'px';
      sp.style.top = oy + 'px';
      sp.style.setProperty('--c', pickColor());
      sp.style.setProperty('--tx', snap(rand(-20, 20)) + 'px');
      sp.style.setProperty('--ty', snap(rand(-24, 6)) + 'px');
      sp.style.setProperty('--sdur', randInt(450, 800) + 'ms');
      sparkLive++;
      sp.addEventListener('animationend', () => { sparkLive--; sp.remove(); });
      field.appendChild(sp);
    }
  }

  function installSparkle(field) {
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (!(e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace' || e.key === 'Tab')) return;
      const now = performance.now();
      if (now - lastSpark < 40) return;
      lastSpark = now;
      setTimeout(() => burst(field), 20); // 커서가 옮겨간 뒤 위치를 잡도록 살짝 늦게
    }, true);
  }

  if (document.body) build();
  else document.addEventListener('DOMContentLoaded', build);
})();
