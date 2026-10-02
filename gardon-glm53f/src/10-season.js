'use strict';
/* 湖畔花园的四季来信 · 季节模型
   全部季节表现为年份相位 t∈[0,1) 的连续周期函数：
   平滑窗口 cwin（C1 连续、首尾相接）、周期值噪声 pn、确定性抖动。
   本文件不依赖 THREE / DOM，可在 Node 中独立加载做连续性校验。 */
G.season = (function () {
  const TAU = Math.PI * 2;
  const wrap01 = x => x - Math.floor(x);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* 圆环上的平滑窗口 [a,b]（可跨界），e 为两侧过渡带宽 */
  function cwin(t, a, b, e) {
    e = e || 0.05;
    t = wrap01(t - a);
    const len = wrap01(b - a);
    if (len <= 2 * e) return ss(0, len / 2, t) * (1 - ss(len / 2, len, t));
    return ss(0, e, t) * (1 - ss(len - e, len, t));
  }
  /* 周期值噪声：cells 段哈希 + 平滑插值，周期恰为 1 */
  function hash1(i, s) { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); }
  function pn(t, s, cells) {
    cells = cells || 24;
    t = wrap01(t);
    const x = t * cells, i = Math.floor(x), f = x - i;
    const a = hash1(((i % cells) + cells) % cells, s);
    const b = hash1((((i + 1) % cells) + cells) % cells, s);
    const u = f * f * (3 - 2 * f);
    return a + (b - a) * u;
  }

  /* ---------- 分季节窗口（互相重叠，节奏错开） ---------- */
  const SPRING = t => cwin(t, 0.965, 0.24, 0.09);   // 跨年：冬末初芽已算春意
  const SUMMER = t => cwin(t, 0.22, 0.50, 0.09);
  const AUTUMN = t => cwin(t, 0.48, 0.76, 0.09);
  const WINTER = t => cwin(t, 0.74, 0.03, 0.09);

  /* ---------- 各生态节奏（各自独立的窗口与滞后） ---------- */

  /* 地面积雪：向阳处（sunExp→1）先化，背阴后化；jitter 造成参差 */
  function cellSnow(t, sunExp, jitter) {
    return cwin(t + jitter * 0.018, 0.752, 0.088 - sunExp * 0.055, 0.05);
  }
  /* 树冠存叶窗口（j 为单株/单叶确定性偏移；松树常绿由调用方特判） */
  function leafWin(t, j) { return cwin(t, 0.082 + j * 0.055, 0.762 + j * 0.045, 0.062); }
  /* 早春回落因子：冬末→初叶期把秋色压回 0（环绕窗口，跨界连续） */
  const springReset = t => 1 - cwin(t, 0.955, 0.105, 0.045);

  /* 秋叶变色进度（叶尖先变 → 每叶阈值不同；树种调用方再错开）。
     仲秋即见浓色；跨年连续：入冬保持 1，早春新叶萌出前回落到 0 */
  function leafAutumn(t, j, sp) {
    return ss(0.475 + j * 0.11 + sp * 0.04, 0.585 + j * 0.11 + sp * 0.04, t) * springReset(t);
  }
  /* 单叶脱落（0.54 起零星，0.80 落尽；早春回归 0 保持跨界连续） */
  function leafDrop(t, j) { return ss(0.545 + j * 0.17, 0.655 + j * 0.17, t) * springReset(t); }
  /* 落叶铺地 */
  const litter = t => cwin(t, 0.55, 0.985, 0.07);
  /* 樱花与花瓣 */
  const blossom = (t, j) => cwin(t + j * 0.02, 0.102, 0.248, 0.032);
  const petalRate = t => cwin(t, 0.115, 0.268, 0.045);
  /* 花期（各成一片、彼此错开） */
  const fTulip = t => cwin(t, 0.122, 0.325, 0.04);
  const fDaisy = t => cwin(t, 0.158, 0.365, 0.04);
  const fHydrangea = t => cwin(t, 0.30, 0.482, 0.05);
  const fLily = t => cwin(t, 0.30, 0.482, 0.05);
  const fSnowdrop = t => cwin(t, 0.962, 0.115, 0.045); /* 跨年：冬末第一簇 */
  /* 草地 */
  const grassGrow = t => cwin(t, 0.09, 0.72, 0.10);
  const grassDry = t => cwin(t, 0.55, 0.96, 0.12);
  /* 湖冰：岸→中心由着色器按岸距推进；crack/melt 集中在冬末回暖 */
  const ice = t => cwin(t, 0.835, 0.05, 0.065);
  const crack = t => cwin(t, 0.945, 0.075, 0.05);
  const frost = t => cwin(t, 0.715, 0.10, 0.06);
  /* 天气 */
  function shower(t) { return cwin(t, 0.115, 0.55, 0.08) * ss(0.62, 0.80, pn(t, 7, 40)); }
  const snowFall = t => cwin(t, 0.75, 0.09, 0.06) * (0.30 + 0.70 * ss(0.25, 0.75, pn(t, 11, 28)));
  const cloudBase = t => 0.28 + 0.42 * pn(t, 5, 14);
  /* 生物 */
  const birdsS = t => cwin(t, 0.015, 0.115, 0.035);
  const birdsA = t => cwin(t, 0.515, 0.645, 0.035);
  const butterfly = t => cwin(t, 0.235, 0.505, 0.055);
  const firefly = t => cwin(t, 0.295, 0.485, 0.055);
  /* 小船：结冰前归航（ice→1 时出航度→0），融冰后再出航 */
  const boatGo = (t) => 1 - ss(0.02, 0.10, ice(t));
  /* 晨雾权重：深秋隆冬的清晨 */
  const mistSeason = t => cwin(t, 0.60, 0.13, 0.10);

  /* ---------- 主状态 ---------- */
  function state(t) {
    t = wrap01(t);
    const cosYear = Math.cos(TAU * (t - 0.375));
    const temp = 0.62 * cosYear + 0.20 * (pn(t, 3, 24) - 0.5) * 2;
    const sp = SPRING(t), su = SUMMER(t), au = AUTUMN(t), wi = WINTER(t);
    const wsum = sp + su + au + wi;
    const dayLen = 0.5 + 0.21 * cosYear;            /* 昼长占比：夏至约 0.71，冬至约 0.29 */
    const sunMax = 0.44 + 0.27 * cosYear;           /* 正午太阳高度因子 */
    return {
      t, temp,
      w: [sp / wsum, su / wsum, au / wsum, wi / wsum],
      spring: sp, summer: su, autumn: au, winter: wi,
      snowGround: cwin(t, 0.752, 0.088, 0.05),
      ice: ice(t), crack: crack(t), frost: frost(t),
      leafBase: cwin(t, 0.082, 0.762, 0.062),
      autumnMix: ss(0.475, 0.60, t) * springReset(t),
      springTint: cwin(t, 0.09, 0.30, 0.08),
      blossom: blossom(t, 0), petalRate: petalRate(t),
      flowers: {
        tulip: fTulip(t), daisy: fDaisy(t), hydrangea: fHydrangea(t),
        lily: fLily(t), snowdrop: fSnowdrop(t)
      },
      grassGrow: grassGrow(t), grassDry: grassDry(t),
      litter: litter(t),
      dayLen, sunMax,
      fogBase: 0.010 + 0.026 * cwin(t, 0.60, 0.13, 0.10),
      rain: shower(t), snowFall: snowFall(t),
      cloud: Math.min(1, cloudBase(t) + 0.38 * shower(t) + 0.10 * WINTER(t)),
      mistSeason: mistSeason(t),
      birdsS: birdsS(t), birdsA: birdsA(t),
      butterfly: butterfly(t), firefly: firefly(t),
      boatGo: boatGo(t),
      cellSnow, leafWin, leafAutumn, leafDrop, blossom, petalRate
    };
  }

  /* ---------- 昼夜（独立循环，dayT∈[0,1)） ---------- */
  function sun(dayT, t) {
    const dl = 0.5 + 0.21 * Math.cos(TAU * (wrap01(t) - 0.375));
    const sunMax = 0.44 + 0.27 * Math.cos(TAU * (wrap01(t) - 0.375));
    const rise = (1 - dl) / 2, set = (1 + dl) / 2;
    const dayF = ss(rise, rise + 0.055, dayT) * (1 - ss(set - 0.055, set, dayT));
    let el = 0;
    if (dayT > rise && dayT < set) el = Math.sin(Math.PI * (dayT - rise) / dl);
    /* 晨昏带（日出日落附近的暖光权重） */
    const dusk = ss(rise - 0.05, rise, dayT) * (1 - ss(rise + 0.02, rise + 0.10, dayT))
               + ss(set - 0.10, set - 0.02, dayT) * (1 - ss(set, set + 0.05, dayT));
    const ang = Math.PI * clamp((dayT - rise) / Math.max(dl, 1e-4), 0, 1);
    return { el, ang, dayF, dusk, night: 1 - dayF, dl, rise, set, sunMax };
  }

  return { state, sun, cwin, pn, ss, wrap01, TAU, cellSnow, leafWin, leafAutumn, leafDrop, blossom, petalRate };
})();
