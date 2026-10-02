'use strict';
/* 湖畔花园的四季来信 · 基础工具：数学、确定性随机、体素合并、实例化辅助 */
var G = globalThis.GARDEN = globalThis.GARDEN || {};
G.kit = (function () {
  const K = {};
  const TAU = Math.PI * 2;

  K.TAU = TAU;
  K.clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  K.lerp = (a, b, t) => a + (b - a) * t;
  K.ss = (a, b, x) => { const t = K.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  K.wrap01 = x => x - Math.floor(x);
  K.wrapDelta = d => { d = K.wrap01(d); return d > 0.5 ? d - 1 : d; };

  /* mulberry32 —— 布局完全确定 */
  K.rng = seed => {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  K.hash1 = (i, s) => { const x = Math.sin(i * 127.1 + (s || 0) * 311.7) * 43758.5453; return x - Math.floor(x); };

  /* ---------- 颜色 ---------- */
  K.col = hex => new THREE.Color(hex);
  K.copyCol = (dst, src) => { dst.r = src.r; dst.g = src.g; dst.b = src.b; return dst; };
  K.mixCol = (dst, a, b, t) => { dst.r = a.r + (b.r - a.r) * t; dst.g = a.g + (b.g - a.g) * t; dst.b = a.b + (b.b - a.b) * t; return dst; };
  /* 四季调色板按权重混合 */
  K.blend4 = (dst, pals, w) => {
    dst.r = pals[0].r * w[0] + pals[1].r * w[1] + pals[2].r * w[2] + pals[3].r * w[3];
    dst.g = pals[0].g * w[0] + pals[1].g * w[1] + pals[2].g * w[2] + pals[3].g * w[3];
    dst.b = pals[0].b * w[0] + pals[1].b * w[1] + pals[2].b * w[2] + pals[3].b * w[3];
    return dst;
  };

  /* ---------- 画布纹理 ---------- */
  K.canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };

  /* 柔光圆点（光晕 / 粒子） */
  K.softDisc = (size, inner, outer, mid) => K.canvasTex(size, size, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, inner);
    g.addColorStop(mid || 0.4, outer);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

  /* 文字精灵（旋钮标签） */
  K.textSprite = (text, opt) => {
    opt = opt || {};
    const fs = opt.fs || 34;
    const pad = 12;
    const c = document.createElement('canvas');
    const ctx = c.getContext('2d');
    ctx.font = `${fs}px "Songti SC","STSong","SimSun",serif`;
    const tw = Math.ceil(ctx.measureText(text).width);
    c.width = tw + pad * 2; c.height = fs + pad * 2;
    const ctx2 = c.getContext('2d');
    ctx2.font = `${fs}px "Songti SC","STSong","SimSun",serif`;
    ctx2.fillStyle = opt.color || 'rgba(74,64,56,0.92)';
    ctx2.textBaseline = 'middle';
    ctx2.fillText(text, pad, c.height / 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    const s = opt.scale || 0.011;
    sp.scale.set(c.width * s, c.height * s, 1);
    return sp;
  };

  /* ---------- 体素合并构建器 ----------
     addBox 后 build() 输出带顶点色的单一 BufferGeometry */
  K.builder = function () {
    const pos = [], nrm = [], col = [];
    const c = new THREE.Color();
    const faces = [
      { n: [1, 0, 0], v: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
      { n: [-1, 0, 0], v: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
      { n: [0, 1, 0], v: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
      { n: [0, -1, 0], v: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
      { n: [0, 0, 1], v: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
      { n: [0, 0, -1], v: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] }
    ];
    function box(cx, cy, cz, sx, sy, sz, hex, opt) {
      opt = opt || {};
      const rot = opt.rotY || 0;
      const cr = Math.cos(rot), sr = Math.sin(rot);
      c.setHex(hex, THREE.SRGBColorSpace);
      const j = opt.jitter != null ? opt.jitter : 0.05;
      const seed = opt.seed != null ? opt.seed : (cx * 12.9898 + cy * 3.71 + cz * 78.233);
      const m = 1 - j / 2 + j * K.hash1(seed, opt.seedK || 7);
      const R = c.r * m, Gc = c.g * m, B = c.b * m;
      const hx = sx / 2, hy = sy / 2, hz = sz / 2;
      for (let f = 0; f < 6; f++) {
        const fc = faces[f];
        const nx = fc.n[0] * cr + fc.n[2] * sr;
        const nz = -fc.n[0] * sr + fc.n[2] * cr;
        const idx = [0, 1, 2, 0, 2, 3];
        for (let q = 0; q < 6; q++) {
          const vi = fc.v[idx[q]];
          const vx = vi[0] * hx, vy = vi[1] * hy, vz = vi[2] * hz;
          const rx = vx * cr + vz * sr, rz = -vx * sr + vz * cr;
          pos.push(cx + rx, cy + vy, cz + rz);
          nrm.push(nx, fc.n[1], nz);
          col.push(R, Gc, B);
        }
      }
    }
    function cyl(cx, cy, cz, r, h, hex, opt) { /* 近似圆柱：8 段棱柱 */
      opt = opt || {};
      const seg = opt.seg || 8;
      c.setHex(hex, THREE.SRGBColorSpace);
      const j = opt.jitter != null ? opt.jitter : 0.04;
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * TAU, a1 = ((i + 1) / seg) * TAU;
        const x0 = Math.cos(a0) * r, z0 = Math.sin(a0) * r;
        const x1 = Math.cos(a1) * r, z1 = Math.sin(a1) * r;
        const am = 1 - j / 2 + j * K.hash1(i * 3.3 + cx, 9);
        const R = c.r * am, Gc = c.g * am, B = c.b * am;
        const hy = h / 2;
        /* 侧面 */
        const side = [[x0, -hy, z0], [x1, -hy, z1], [x1, hy, z1], [x0, hy, z0]];
        const n0 = [(x0 + x1) / 2, 0, (z0 + z1) / 2];
        const nl = Math.hypot(n0[0], n0[2]) || 1;
        const idx = [0, 1, 2, 0, 2, 3];
        for (let q = 0; q < 6; q++) {
          const vi = side[idx[q]];
          pos.push(cx + vi[0], cy + vi[1], cz + vi[2]);
          nrm.push(n0[0] / nl, 0, n0[2] / nl);
          col.push(R, Gc, B);
        }
        /* 顶面扇形 */
        for (let q = 1; q < seg - 1; q++) {
          const a2 = ((q + 1) / seg) * TAU;
          const x2 = Math.cos(a2) * r, z2 = Math.sin(a2) * r;
          pos.push(cx, cy + hy, cz, cx + Math.cos((q / seg) * TAU) * r, cy + hy, cz + Math.sin((q / seg) * TAU) * r, cx + x2, cy + hy, cz + z2);
          nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
          col.push(R, Gc, B, R, Gc, B, R, Gc, B);
        }
      }
    }
    function build() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      return g;
    }
    return { box, cyl, build, count: () => pos.length / 3 };
  };

  /* ---------- 实例化辅助 ---------- */
  K.imesh = function (geo, mat, count) {
    const m = new THREE.InstancedMesh(geo, mat, count);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    m.instanceColor.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    return m;
  };

  /* 通过 aData.x 在顶点着色器里缩放实例（生长 / 积雪 / 落叶），
     同时给阴影深度材质打同样补丁，保证影子随之缩放。
     customProgramCacheKey 必须按 chunk 区分：
     否则各闭包 toString 相同，three 会共用第一个编译的程序，补丁互相串味。 */
  K.scaleMat = function (params, chunk) {
    const mk = m => {
      m.onBeforeCompile = sh => {
        sh.vertexShader = 'attribute vec4 aData;\n' + sh.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n' + chunk
        );
      };
      m.customProgramCacheKey = () => 'aData:' + chunk;
      return m;
    };
    const mat = mk(new THREE.MeshLambertMaterial(params));
    const depth = mk(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    mat.userData.depthMat = depth;
    return mat;
  };

  return K;
})();
