'use strict';
/* 湖畔花园的四季来信 · 世界：地形、湖泊与溪流、建筑、桥与码头、桌面与旋钮 */
G.world = (function () {
  const K = G.kit;
  const W = {};
  const NX = 46, NZ = 38;

  /* ---------- 湖体场 ---------- */
  const LAKE = { cx: -4.5, cz: 1.5, rx: 11.5, rz: 8.0, ir: 3.6 };
  function lakeD(x, z) {
    const nx = (x - LAKE.cx) / LAKE.rx, nz = (z - LAKE.cz) / LAKE.rz;
    const a = Math.atan2(nz, nx);
    const wob = 0.055 * Math.sin(3 * a + 1.7) + 0.035 * Math.sin(5 * a - 0.6);
    return nx * nx + nz * nz + wob;
  }
  const islD = (x, z) => Math.hypot(x - LAKE.cx, z - LAKE.cz) / LAKE.ir;

  /* 小溪：自西北丘脚入湖 */
  const STREAM_PTS = [[-17.6, -12.8], [-16.8, -9.0], [-16.0, -5.4], [-15.6, -2.2], [-15.0, -0.4]];
  function streamDist(x, z) {
    let best = 1e9;
    for (let i = 0; i < STREAM_PTS.length - 1; i++) {
      const [ax, az] = STREAM_PTS[i], [bx, bz] = STREAM_PTS[i + 1];
      const dx = bx - ax, dz = bz - az;
      const L2 = dx * dx + dz * dz;
      let u = ((x - ax) * dx + (z - az) * dz) / L2;
      u = Math.max(0, Math.min(1, u));
      best = Math.min(best, Math.hypot(x - (ax + dx * u), z - (az + dz * u)));
    }
    return best;
  }

  /* 树木布局（life 模块消费；此处用于树荫遮挡计算） */
  const TREES = [
    { x: -16.2, z: 4.6, sp: 0, s: 1.0 }, { x: 4.8, z: 7.8, sp: 0, s: 0.95 },
    { x: -17.4, z: -4.2, sp: 0, s: 0.95 }, { x: -3.4, z: 2.9, sp: 0, s: 0.7 },
    { x: 11.2, z: -4.6, sp: 1, s: 1.05 }, { x: 16.8, z: -2.6, sp: 1, s: 0.9 },
    { x: 8.2, z: -12.4, sp: 1, s: 1.0 },
    { x: -8.2, z: -8.2, sp: 2, s: 1.0 }, { x: -17.8, z: 7.0, sp: 2, s: 0.95 },
    { x: -19.4, z: -12.6, sp: 3, s: 1.1 }, { x: -15.8, z: -14.8, sp: 3, s: 0.95 },
    { x: -21.0, z: -8.6, sp: 3, s: 1.0 }, { x: 18.8, z: -14.6, sp: 3, s: 1.05 }
  ];
  W.trees = TREES;

  /* 小径环路 + 花房支线 */
  const PATH_LOOP = [
    [8.2, 3.4], [9.6, -0.6], [8.4, -5.4], [5.0, -9.0], [0.4, -10.8], [-4.8, -11.2],
    [-9.6, -9.8], [-12.6, -6.4], [-13.2, -2.4], [-13.8, 0.6], [-16.2, 1.4],
    [-8.2, 1.5], [-4.6, 1.5], [-1.0, 1.5], [6.5, 1.5], [7.8, 2.8]
  ];
  const PATH_SPUR = [[8.2, 3.4], [10.8, 5.2], [13.4, 6.3]];
  /* 桥面（供路径高度与积雪） */
  const BRIDGES = [
    { x0: -16.6, x1: -8.0, z: 1.5, arc: 0.30, base: 0.62 },
    { x0: -0.9, x1: 6.6, z: 1.5, arc: 0.26, base: 0.60 }
  ];
  function bridgeY(x) {
    for (const b of BRIDGES) {
      if (x >= b.x0 && x <= b.x1 && Math.abs(0) < 9) {
        const k = (x - b.x0) / (b.x1 - b.x0);
        if (Math.abs(k * 2 - 1) <= 1.02) return b.base + b.arc * Math.sin(Math.PI * k);
      }
    }
    return null;
  }
  W.bridgeY = bridgeY;

  /* ---------- 网格单元 ---------- */
  const cells = [];
  const cellAt = (x, z) => {
    const i = Math.floor(x - X0), j = Math.floor(z - Z0);
    return (i < 0 || j < 0 || i >= NX || j >= NZ) ? null : cells[i * NZ + j];
  };
  const X0 = -NX / 2, Z0 = -NZ / 2;
  W.cellAt = cellAt;
  const groundY = (x, z) => {
    const by = bridgeY(x);
    if (by != null && Math.abs(z - 1.5) < 0.95) return by; /* 桥上 */
    const c = cellAt(x, z);
    if (!c) return 0.55;
    if (c.type === 'water' || c.type === 'bed') return -0.35;
    return c.h;
  };
  W.groundY = groundY;

  function classify() {
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const x = X0 + i + 0.5, z = Z0 + j + 0.5;
      const d = lakeD(x, z), id = islD(x, z);
      let type = 'grass', h = 0.55;
      if (d < 1 && id > 1) type = 'water';
      else if (id <= 1 && d < 1.4) { type = 'island'; h = 0.62; }
      else if (d < 1.14) { type = 'sand'; h = 0.44; }
      if (x < -13.5 && z < -9 && type === 'grass') h = 0.9;
      cells.push({ i, j, x, z, type, h, sun: 1, melt: K.hash1(i * 7.3 + j * 3.1, 5) });
    }
    /* 溪谷下切与两岸 */
    for (const c of cells) {
      const sd = streamDist(c.x, c.z);
      if (sd < 0.72 && c.type !== 'island') { c.type = 'bed'; c.h = 0.30; c.stream = true; }
      else if (sd < 1.5 && (c.type === 'grass' || c.type === 'sand')) { c.type = 'sand'; c.bank = true; }
    }
    /* 小径 */
    const mark = (ax, az, bx, bz, w) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L * 2);
      for (let s = 0; s <= n; s++) {
        const u = s / n, px = ax + (bx - ax) * u, pz = az + (bz - az) * u;
        const ci = Math.floor(px - X0), cj = Math.floor(pz - Z0);
        for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
          const i = ci + di, j = cj + dj;
          if (i < 0 || j < 0 || i >= NX || j >= NZ) continue;
          const c = cells[i * NZ + j];
          const dd = Math.hypot(c.x - px, c.z - pz);
          if (dd < w && (c.type === 'grass' || c.type === 'sand' || c.type === 'island')) {
            c.type = 'path'; if (c.type === 'island') c.h = 0.62; else c.h = Math.max(c.h, 0.55);
          }
        }
      }
    };
    for (let k = 0; k < PATH_LOOP.length; k++) {
      const a = PATH_LOOP[k], b = PATH_LOOP[(k + 1) % PATH_LOOP.length];
      mark(a[0], a[1], b[0], b[1], 0.85);
    }
    for (let k = 0; k < PATH_SPUR.length - 1; k++) mark(PATH_SPUR[k][0], PATH_SPUR[k][1], PATH_SPUR[k + 1][0], PATH_SPUR[k + 1][1], 0.8);
    /* 桥两端引道 */
    mark(-16.4, 1.5, -17.2, 1.5, 0.85); mark(6.4, 1.5, 7.2, 1.7, 0.85);
    /* 树荫与屋影（影响融雪节奏） */
    const shades = [
      { x: 13.5, z: -9.5, r: 4.4 }, { x: 14.5, z: 7.5, r: 4.6 }, { x: -4.5, z: -13.5, r: 3.4 }
    ];
    for (const c of cells) {
      if (c.type === 'water' || c.type === 'bed') continue;
      let s = 1;
      for (const t of TREES) { const d = Math.hypot(c.x - t.x, c.z - t.z); if (d < 2.6) s = Math.min(s, 0.3 + 0.28 * (d / 2.6)); }
      for (const b of shades) { const d = Math.max(Math.abs(c.x - b.x) - b.r * 0.5, Math.abs(c.z - b.z) - b.r * 0.38); if (d < 1.6) s = Math.min(s, 0.42); }
      c.sun = s;
    }
  }

  /* ---------- 构建 ---------- */
  const vox = K.builder(), emit = K.builder(), glass = K.builder(), bed = K.builder();
  const snowSpots = [], glows = [];
  W.glows = glows;
  W.steamSpots = [];
  W.emitMat = null; W.snowMesh = null; W.litterMesh = null;

  const woodDark = 0x7a563e, woodMid = 0xa97b52, woodLight = 0xc49a6c;
  const plankA = 0xb98d63, plankB = 0xa87f58, stone = 0x9a938c;

  function buildTray() {
    vox.box(0, -1.2, 0, 48.6, 0.3, 40.6, woodDark, { jitter: 0.03 });
    const wallW = 0.8, H = 1.95;
    vox.box(0, -1.05 + H / 2, -19.9, 48.6, H, wallW, woodMid, { jitter: 0.04 });
    vox.box(0, -1.05 + H / 2, 19.9, 48.6, H, wallW, woodMid, { jitter: 0.04 });
    vox.box(-24.3, -1.05 + H / 2, 0, wallW, H, 40.6, woodMid, { jitter: 0.04 });
    vox.box(24.3, -1.05 + H / 2, 0, wallW, H, 40.6, woodMid, { jitter: 0.04 });
    vox.box(0, 0.96, -19.9, 49.4, 0.14, 1.2, woodLight, { jitter: 0.03 });
    vox.box(0, 0.96, 19.9, 49.4, 0.14, 1.2, woodLight, { jitter: 0.03 });
    vox.box(-24.3, 0.96, 0, 1.2, 0.14, 40.6, woodLight, { jitter: 0.03 });
    vox.box(24.3, 0.96, 0, 1.2, 0.14, 40.6, woodLight, { jitter: 0.03 });
    /* 桌面与桌腿 */
    vox.box(0, -2.25, 0, 88, 1.8, 62, 0xd9b98a, { jitter: 0.02 });
    for (const [lx, lz] of [[-40, -26], [40, -26], [-40, 26], [40, 26]])
      vox.box(lx, -7.5, lz, 2.6, 11.4, 2.6, 0xb08a5e, { jitter: 0.04 });
  }

  function buildTerrain() {
    const list = [];
    for (const c of cells) {
      if (c.type === 'water' || c.type === 'bed') {
        bed.box(c.x, -0.78, c.z, 1.02, 0.56, 1.02, c.stream ? 0x2a4a50 : 0x24424c, { jitter: 0.10 });
        continue;
      }
      list.push(c);
    }
    W.landCells = list;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({});
    const m = K.imesh(geo, mat, list.length);
    const M = new THREE.Matrix4();
    list.forEach((c, k) => {
      const sy = c.h + 1.05;
      M.makeScale(1.02, sy, 1.02);
      M.setPosition(c.x, -1.05 + sy / 2, c.z);
      m.setMatrixAt(k, M);
      m.setColorAt(k, K.col(0x8fca6f));
    });
    m.receiveShadow = true;
    m.castShadow = false;
    G.scene.add(m);
    W.terrainMesh = m;
    /* 积雪薄层 */
    for (const c of list) snowSpots.push({ x: c.x, y: c.h, z: c.z, sx: 1, sz: 1, sun: c.sun, jit: c.melt, kind: 0 });
  }

  function buildWater() {
    /* 岸距场（多源 BFS + 一次平滑） */
    const dist = new Float32Array(NX * NZ).fill(-1);
    const q = [];
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const c = cells[i * NZ + j];
      if (c.type !== 'water' && c.type !== 'bed') continue;
      let shore = false;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i2 = i + di, j2 = j + dj;
        if (i2 < 0 || j2 < 0 || i2 >= NX || j2 >= NZ) { shore = true; continue; }
        const c2 = cells[i2 * NZ + j2];
        if (c2.type !== 'water' && c2.type !== 'bed') shore = true;
      }
      if (shore) { dist[i * NZ + j] = 0; q.push(i, j); }
    }
    let head = 0, maxD = 1;
    while (head < q.length) {
      const i = q[head++], j = q[head++];
      const d = dist[i * NZ + j];
      maxD = Math.max(maxD, d);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const i2 = i + di, j2 = j + dj;
        if (i2 < 0 || j2 < 0 || i2 >= NX || j2 >= NZ) continue;
        const c2 = cells[i2 * NZ + j2];
        if ((c2.type !== 'water' && c2.type !== 'bed') || dist[i2 * NZ + j2] >= 0) continue;
        dist[i2 * NZ + j2] = d + 1; q.push(i2, j2);
      }
    }
    for (let k = 0; k < dist.length; k++) dist[k] = dist[k] < 0 ? 0 : dist[k] / maxD;
    /* 平滑一次 */
    const sm = new Float32Array(dist);
    for (let i = 1; i < NX - 1; i++) for (let j = 1; j < NZ - 1; j++) {
      if (dist[i * NZ + j] <= 0) continue;
      sm[i * NZ + j] = (dist[i * NZ + j] * 4 + dist[(i + 1) * NZ + j] + dist[(i - 1) * NZ + j] + dist[i * NZ + j + 1] + dist[i * NZ + j - 1]) / 8;
    }
    W.shoreSample = (x, z) => {
      const fx = x - X0 - 0.5, fz = z - Z0 - 0.5;
      const i = Math.max(0, Math.min(NX - 2, Math.floor(fx))), j = Math.max(0, Math.min(NZ - 2, Math.floor(fz)));
      const u = K.clamp(fx - i, 0, 1), v = K.clamp(fz - j, 0, 1);
      const a = sm[i * NZ + j], b = sm[(i + 1) * NZ + j], c2 = sm[i * NZ + j + 1], d2 = sm[(i + 1) * NZ + j + 1];
      return (a * (1 - u) + b * u) * (1 - v) + (c2 * (1 - u) + d2 * u) * v;
    };

    /* 湖面 */
    const lw = 24.4, ld = 17.6;
    const geo = new THREE.PlaneGeometry(lw, ld, 78, 56);
    geo.rotateX(-Math.PI / 2);
    const posA = geo.attributes.position;
    const shore = new Float32Array(posA.count), flow = new Float32Array(posA.count);
    for (let k = 0; k < posA.count; k++) {
      shore[k] = W.shoreSample(posA.getX(k) - 4.6, posA.getZ(k) + 1.5);
    }
    geo.setAttribute('aShore', new THREE.BufferAttribute(shore, 1));
    geo.setAttribute('aFlow', new THREE.BufferAttribute(flow, 1));
    geo.translate(-4.6, -0.34, 1.5);
    const mat = waterMaterial();
    const lake = new THREE.Mesh(geo, mat);
    lake.renderOrder = 2;
    G.scene.add(lake);

    /* 溪流带 */
    const curve = new THREE.CatmullRomCurve3(STREAM_PTS.map(p => new THREE.Vector3(p[0], -0.30, p[1])));
    const N = 44, hw = 0.55;
    const sp = [], sn = [], ss2 = [], su = [], sf = [], si = [];
    for (let s = 0; s <= N; s++) {
      const u = s / N;
      const p = curve.getPoint(u), t = curve.getTangent(u);
      const px = -t.z, pz = t.x;
      sp.push(p.x - px * hw, p.y, p.z - pz * hw, p.x + px * hw, p.y, p.z + pz * hw);
      for (let r = 0; r < 2; r++) { sn.push(0, 1, 0); ss2.push(0.5); sf.push(1); }
      su.push(0, u, 1, u);
    }
    for (let s = 0; s < N; s++) {
      const a = s * 2, b = a + 1, c2 = a + 2, d2 = a + 3;
      si.push(a, c2, b, b, c2, d2);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    sg.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3));
    sg.setAttribute('aShore', new THREE.Float32BufferAttribute(ss2, 1));
    sg.setAttribute('aFlow', new THREE.Float32BufferAttribute(sf, 1));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2));
    sg.setIndex(si);
    const stream = new THREE.Mesh(sg, mat);
    stream.renderOrder = 2;
    G.scene.add(stream);
    W.waterUniforms = mat.uniforms;
  }

  function waterMaterial() {
    const uni = {
      uTime: { value: 0 }, uIceFront: { value: -0.12 }, uFlow: { value: 1 },
      uCrack: { value: 0 }, uMeltP: { value: 0 }, uSnowIce: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.5, 0.8, 0.2) }, uSunCol: { value: K.col(0xfff2dd) },
      uDeep: { value: K.col(0x3d7f95) }, uShallow: { value: K.col(0x7cc0cc) },
      uSky: { value: K.col(0xcfe6f2) },
      fogColor: { value: K.col(0xcfe6f2) }, fogDensity: { value: 0.012 }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: uni,
      transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
      vertexShader: `
        attribute float aShore; attribute float aFlow;
        uniform float uTime, uIceFront;
        varying vec3 vWP; varying float vShore, vIce, vFlow; varying vec3 vN; varying vec2 vUv;
        #include <fog_pars_vertex>
        float wH(vec2 p, float t){
          float w = sin(p.x*0.85 + t*1.12)*0.040 + sin(p.y*1.35 - t*0.92)*0.032 + sin((p.x+p.y)*0.5 + t*0.6)*0.026;
          w += sin(p.x*2.2 - t*1.6)*sin(p.y*1.8 + t*1.05)*0.014;
          return w;
        }
        void main(){
          vUv = uv; vShore = aShore; vFlow = aFlow;
          float iceMask = 1.0 - smoothstep(uIceFront, uIceFront + 0.16, aShore);
          vIce = iceMask;
          vec3 p = position;
          float amp = 0.055 * (1.0 - iceMask*0.94);
          float h  = wH(p.xz, uTime);
          float hx = wH(p.xz + vec2(0.18,0.0), uTime);
          float hz = wH(p.xz + vec2(0.0,0.18), uTime);
          p.y += h*amp;
          vN = normalize(vec3(-(hx-h)*amp/0.18, 1.0, -(hz-h)*amp/0.18));
          vec4 wp = modelMatrix * vec4(p,1.0);
          vWP = wp.xyz;
          vec4 mvPosition = viewMatrix * wp;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform vec3 uDeep, uShallow, uSky, uSunDir, uSunCol;
        uniform float uTime, uCrack, uMeltP, uSnowIce, uFlow;
        varying vec3 vWP; varying float vShore, vIce, vFlow; varying vec3 vN; varying vec2 vUv;
        #include <fog_pars_fragment>
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float fnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
        void main(){
          vec3 n = normalize(vN);
          vec3 V = normalize(cameraPosition - vWP);
          float fres = pow(1.0 - max(dot(n,V),0.0), 3.0);
          vec3 base = mix(uDeep, uShallow, smoothstep(0.0,0.8,vShore));
          vec3 col = mix(base, uSky, fres*0.5);
          vec3 R = reflect(-uSunDir, n);
          float spec = pow(max(dot(R,V),0.0), 130.0);
          float shim = 0.5 + 0.5*sin(uTime*2.2 + dot(vWP.xz, vec2(2.7,3.1)));
          col += uSunCol * spec * (0.9 + 0.9*shim) * (1.0 - vIce);
          float foam = smoothstep(0.11, 0.015, vShore) * (0.5 + 0.5*sin(uTime*1.5 + vWP.x*2.2 + vWP.z*1.9));
          col = mix(col, vec3(0.92,0.95,0.95), foam*0.34*(1.0-vIce));
          /* 溪流：顺流微光 */
          float streak = smoothstep(0.68, 1.0, fnoise(vec2(vUv.x*2.5, vUv.y*30.0 - uTime*1.1)));
          col += vec3(0.75,0.88,0.9) * streak * vFlow * uFlow * 0.30 * (1.0-vIce);
          /* 冰 */
          float n1 = fnoise(vWP.xz*0.42);
          vec3 iceCol = mix(vec3(0.78,0.87,0.91), vec3(0.94,0.97,0.99), clamp(uSnowIce,0.0,1.0));
          col = mix(col, iceCol, vIce*0.93);
          float cr = smoothstep(0.05, 0.0, abs(fnoise(vWP.xz*0.55 + 7.3) - 0.5));
          col = mix(col, vec3(0.52,0.70,0.78), cr * uCrack * vIce * 0.85);
          float mw = uMeltP * smoothstep(0.55, 0.82, fnoise(vWP.xz*0.24 + 3.1)) * vIce;
          col = mix(col, uDeep*0.85, mw*0.7);
          float alpha = mix(0.85, 0.97, vIce);
          alpha = mix(alpha, 0.78, mw);
          gl_FragColor = vec4(col, alpha);
          #include <fog_fragment>
        }`
    });
    return mat;
  }

  function buildBridges() {
    for (const b of BRIDGES) {
      const n = Math.round((b.x1 - b.x0) / 0.66);
      for (let k = 0; k <= n; k++) {
        const x = b.x0 + (b.x1 - b.x0) * k / n;
        const y = b.base + b.arc * Math.sin(Math.PI * k / n);
        vox.box(x, y, b.z, 0.7, 0.14, 1.6, woodMid, { jitter: 0.06 });
        if (k % 3 === 0) {
          for (const dz of [-0.72, 0.72]) {
            vox.box(x, y + 0.34, b.z + dz, 0.16, 0.62, 0.16, woodDark, { jitter: 0.05 });
            snowSpots.push({ x, y: y + 0.66, z: b.z + dz, sx: 0.2, sz: 0.2, sun: 0.9, jit: 0.5, kind: 0 });
          }
        }
      }
      for (const dz of [-0.72, 0.72]) for (let k = 0; k < n; k += 2) {
        const x0 = b.x0 + (b.x1 - b.x0) * k / n;
        const x1 = b.x0 + (b.x1 - b.x0) * Math.min(k + 2, n) / n;
        const ym = b.base + b.arc * Math.sin(Math.PI * (k + 1) / n) + 0.58;
        vox.box((x0 + x1) / 2, ym, b.z + dz, Math.abs(x1 - x0) + 0.1, 0.09, 0.09, woodDark, { jitter: 0.05 });
      }
      snowSpots.push({ x: (b.x0 + b.x1) / 2, y: b.base + b.arc + 0.09, z: b.z, sx: (b.x1 - b.x0) * 0.8, sz: 1.3, sun: 0.95, jit: 0.3, kind: 0 });
    }
  }

  function buildDock() {
    for (let k = 0; k < 7; k++) {
      const x = 6.5 - k * 0.64;
      vox.box(x, 0.36, 4.0, 0.66, 0.12, 1.8, woodLight, { jitter: 0.07 });
    }
    for (const [px, pz] of [[6.3, 3.25], [6.3, 4.75], [3.0, 3.25], [3.0, 4.75], [2.85, 4.0]])
      vox.box(px, -0.25, pz, 0.16, 1.5, 0.16, woodDark, { jitter: 0.05 });
    vox.box(2.8, 0.62, 4.0, 0.16, 0.5, 0.16, woodDark, {});
    snowSpots.push({ x: 4.6, y: 0.43, z: 4.0, sx: 3.6, sz: 1.5, sun: 0.9, jit: 0.4, kind: 0 });
    W.dockSpot = { x: 2.9, y: 0.42, z: 4.0, face: Math.PI };
  }

  function lantern(x, z, y) {
    vox.cyl(x, y + 0.75, z, 0.09, 1.5, 0x4c3a2c, { jitter: 0.04 });
    vox.box(x, y + 1.56, z, 0.4, 0.34, 0.4, 0x35291f, { jitter: 0.05 });
    emit.box(x, y + 1.55, z, 0.28, 0.24, 0.28, 0xffc98a, { jitter: 0 });
    vox.box(x, y + 1.78, z, 0.46, 0.08, 0.46, 0x35291f, { jitter: 0.05 });
    glows.push({ x, y: y + 1.55, z, s: 2.6 });
    snowSpots.push({ x, y: y + 1.84, z, sx: 0.4, sz: 0.4, sun: 0.9, jit: 0.5, kind: 0 });
  }

  /* 局部坐标构建器（支持整体 rotY 的建筑） */
  function localBoxer(cx, cz, rot) {
    const c = Math.cos(rot), s = Math.sin(rot);
    return (lx, y, lz, sx, sy, sz, hex, opt) => {
      const wx = cx + lx * c + lz * s, wz = cz - lx * s + lz * c;
      vox.box(wx, y, wz, sx, sy, sz, hex, Object.assign({ rotY: rot }, opt || {}));
    };
  }
  function localEmiter(cx, cz, rot) {
    const c = Math.cos(rot), s = Math.sin(rot);
    return (lx, y, lz, sx, sy, sz, hex) => {
      emit.box(cx + lx * c + lz * s, y, cz - lx * s + lz * c, sx, sy, sz, hex, { rotY: rot, jitter: 0 });
    };
  }
  function localGlasser(cx, cz, rot) {
    const c = Math.cos(rot), s = Math.sin(rot);
    return (lx, y, lz, sx, sy, sz) => {
      glass.box(cx + lx * c + lz * s, y, cz - lx * s + lz * c, sx, sy, sz, 0xdfeef1, { rotY: rot, jitter: 0 });
    };
  }

  /* 坡屋顶（阶梯体素，同时给出逐排积雪位） */
  function gableRoof(boxer, cx, cz, rot, w, d, wallH, peakH, hex) {
    const rows = 4, c = Math.cos(rot), s = Math.sin(rot);
    const L2W = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
    for (let side = -1; side <= 1; side += 2) {
      for (let r = 0; r < rows; r++) {
        const zr = side * (d / 2) * (1 - r / rows) - side * 0.18;
        const y = wallH + peakH * (r / (rows - 1)) + 0.09;
        boxer(0, y, zr, w + 0.7, 0.18, (d / 2) / rows + 0.16, hex, { jitter: 0.06 });
        const wp = L2W(0, zr);
        snowSpots.push({ x: wp[0], y: y + 0.12, z: wp[1], rx: side * 0.36, rot, sx: w + 0.5, sz: (d / 2) / rows + 0.3, sun: 0.62, jit: 0.15 + 0.1 * r, kind: 2 });
      }
    }
    boxer(0, wallH + peakH + 0.16, 0, w + 0.7, 0.14, 0.5, 0x6d4c3a, { jitter: 0.05 });
  }

  function buildBookHouse() {
    const cx = 13.5, cz = -9.5, rot = -0.55, B = localBoxer(cx, cz, rot), E = localEmiter(cx, cz, rot);
    const w = 5.6, d = 4.6, wallH = 1.85;
    /* 墙体（前后左右，交错木板） */
    for (let r = 0; r < 3; r++) {
      const y = 0.55 + 0.32 + r * 0.62;
      B(0, y, -d / 2, w, 0.6, 0.24, r % 2 ? plankA : plankB, { jitter: 0.05 });
      B(0, y, d / 2, w - 1.6, 0.6, 0.24, r % 2 ? plankB : plankA, { jitter: 0.05 });
      B(-w / 2, y, 0, 0.24, 0.6, d, r % 2 ? plankB : plankA, { jitter: 0.05 });
      B(w / 2, y, 0, 0.24, 0.6, d, r % 2 ? plankA : plankB, { jitter: 0.05 });
    }
    /* 山墙 */
    for (let g = 0; g < 3; g++) {
      const y = wallH + 0.55 + 0.3 + g * 0.5;
      const dd = d * (1 - g * 0.28);
      B(-w / 2, y, 0, 0.24, 0.48, dd, plankA, { jitter: 0.05 });
      B(w / 2, y, 0, 0.24, 0.48, dd, plankB, { jitter: 0.05 });
    }
    gableRoof(B, cx, cz, rot, w, d, wallH + 0.85, 0.85, 0x7a5642);
    /* 烟囱 */
    B(-1.7, wallH + 1.35, -0.9, 0.62, 1.7, 0.62, stone, { jitter: 0.08 });
    B(-1.7, wallH + 2.28, -0.9, 0.74, 0.18, 0.74, 0x5a5651, { jitter: 0.05 });
    const L2W = (lx, lz) => { const c = Math.cos(rot), s = Math.sin(rot); return [cx + lx * c + lz * s, cz - lx * s + lz * c]; };
    const chp = L2W(-1.7, -0.9);
    snowSpots.push({ x: chp[0], y: wallH + 2.42, z: chp[1], sx: 0.6, sz: 0.6, sun: 0.55, jit: 0.4, kind: 0 });
    W.chimneySpot = { x: chp[0], y: wallH + 2.55, z: chp[1] };
    /* 门与窗 */
    B(-0.6, 1.06, d / 2 + 0.06, 0.9, 1.7, 0.1, 0x6b4a34, { jitter: 0.04 });
    B(1.2, 1.62, d / 2 + 0.05, 0.8, 0.8, 0.08, 0x2c2620, { jitter: 0 });
    B(1.2, 1.62, d / 2 + 0.10, 0.66, 0.66, 0.05, 0xffd9a0, { jitter: 0 });
    B(w / 2 + 0.06, 1.62, 0.6, 0.08, 0.8, 0.8, 0x2c2620, { jitter: 0 });
    B(w / 2 + 0.11, 1.62, 0.6, 0.05, 0.66, 0.66, 0xffd9a0, { jitter: 0 });
    let gp = L2W(1.2, d / 2 + 0.4);
    glows.push({ x: gp[0], y: 1.6, z: gp[1], s: 2.2 });
    gp = L2W(w / 2 + 0.4, 0.6);
    glows.push({ x: gp[0], y: 1.6, z: gp[1], s: 2.0 });
    /* 门廊 */
    B(-0.6, 0.62, d / 2 + 0.75, 1.5, 0.14, 1.1, woodLight, { jitter: 0.05 });
    for (const px of [-1.25, 0.05]) B(px, 1.55, d / 2 + 1.15, 0.14, 1.7, 0.14, woodDark, {});
    B(-0.6, 2.5, d / 2 + 0.85, 2.0, 0.12, 1.5, 0x7a5642, { jitter: 0.05 });
    /* 招牌 */
    B(-1.6, 1.9, d / 2 + 0.32, 0.7, 0.5, 0.08, 0xe8dcc0, { jitter: 0.04 });
    const sign = K.textSprite('书屋', { fs: 40, scale: 0.008, color: 'rgba(90,64,44,0.95)' });
    sign.position.set(cx - 1.6 * Math.cos(rot) + (d / 2 + 0.4) * Math.sin(rot), 2.35, cz + 1.6 * Math.sin(rot) + (d / 2 + 0.4) * Math.cos(rot));
    W.signMeshes = W.signMeshes || []; W.signMeshes.push(sign);
  }

  function buildGreenhouse() {
    const cx = 14.5, cz = 7.5, rot = -0.35, B = localBoxer(cx, cz, rot), Gs = localGlasser(cx, cz, rot);
    const w = 6.4, d = 4.6, wallH = 1.5, peak = 1.15;
    /* 基座 */
    B(0, 0.66, 0, w, 0.22, d, 0xb8b0a4, { jitter: 0.05 });
    /* 框架柱与梁 */
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      B(sx * (w / 2 - 0.1), 0.66 + wallH / 2, sz * (d / 2 - 0.1), 0.16, wallH, 0.16, 0xe6e8e2, { jitter: 0.03 });
    }
    for (const sz of [-1, 1]) B(0, 0.66 + wallH, sz * (d / 2 - 0.1), w, 0.12, 0.12, 0xe6e8e2, { jitter: 0.03 });
    B(0, 0.66 + wallH + peak, 0, w, 0.14, 0.16, 0xe6e8e2, { jitter: 0.03 });
    for (const sx of [-1, 1]) for (let k = -2; k <= 2; k++)
      B(sx * (w / 2 - 0.1), 0.66 + wallH + peak * (1 - Math.abs(k) / 2.5) * 0.9, k * (d / 5), 0.1, 0.1, 0.1, 0xe6e8e2, { jitter: 0.03 });
    /* 玻璃：墙 + 两坡 */
    for (const sz of [-1, 1]) {
      Gs(0, 0.66 + wallH / 2, sz * (d / 2), w - 0.2, wallH - 0.2, 0.05);
      const rows = 3;
      for (let r = 0; r < rows; r++) {
        const y = 0.66 + wallH + (peak * (r + 0.5)) / rows;
        const dep = (d / 2) / rows;
        const zr = sz * (d / 2) * (1 - (r + 0.5) / rows);
        Gs(0, y, zr, w - 0.2, 0.05, dep * 1.15);
      }
    }
    for (const sx of [-1, 1]) {
      Gs(sx * (w / 2), 0.66 + wallH / 2, 0, 0.05, wallH - 0.2, d - 0.2);
      for (let g = 0; g < 3; g++) {
        const y = 0.66 + wallH + 0.2 + g * (peak - 0.3) / 3;
        Gs(sx * (w / 2), y, 0, 0.05, 0.5, d * (1 - g * 0.26));
      }
    }
    /* 内部苗床（花房四季常青） */
    for (const bz of [-1.1, 0.9]) {
      B(0, 1.05, bz, 4.6, 0.1, 1.0, 0xcfc6b4, { jitter: 0.04 });
      for (const px of [-1.9, 1.9]) B(px, 0.86, bz, 0.12, 0.4, 0.12, 0x8a8a84, { jitter: 0.04 });
      for (let k = 0; k < 6; k++) B(-1.9 + k * 0.76, 1.28, bz + (k % 2 ? 0.16 : -0.16), 0.34, 0.34, 0.34, 0x6fae5e, { jitter: 0.12 });
    }
    /* 门（东端朝小径） */
    B(w / 2 - 0.06, 1.35, 0.8, 0.12, 1.35, 0.9, 0xdfeef1, { jitter: 0 });
    B(w / 2 + 0.02, 1.35, -0.85, 0.1, 1.35, 0.85, 0xdfeef1, { jitter: 0 });
    glows.push({ x: cx, y: 1.6, z: cz, s: 4.2 });
    glows.push({ x: cx - 1.5, y: 1.3, z: cz - 1.0, s: 2.6 });
    const L2Wg = (lx, lz) => { const c = Math.cos(rot), s = Math.sin(rot); return [cx + lx * c + lz * s, cz - lx * s + lz * c]; };
    for (const sz2 of [-1, 1]) for (const r of [0, 2]) {
      const y = 0.66 + wallH + (peak * (r + 0.5)) / 3;
      const zr = sz2 * (d / 2) * (1 - (r + 0.5) / 3);
      const wp = L2Wg(0, zr);
      snowSpots.push({ x: wp[0], y: y + 0.09, z: wp[1], rx: sz2 * 0.34, rot, sx: w - 0.6, sz: (d / 2) / 3 + 0.2, sun: 0.9, jit: 0.3, kind: 2 });
    }
  }

  function buildKiosk() {
    const cx = -4.5, cz = -13.5, rot = 0.18, B = localBoxer(cx, cz, rot), E = localEmiter(cx, cz, rot);
    /* 柜台与后架 */
    B(0, 1.0, -0.9, 3.6, 0.9, 0.8, plankA, { jitter: 0.05 });
    B(0, 1.5, -0.9, 3.8, 0.1, 1.0, woodLight, { jitter: 0.04 });
    B(0, 1.7, -1.85, 3.6, 2.4, 0.18, plankB, { jitter: 0.05 });
    for (let k = 0; k < 5; k++) B(-1.3 + k * 0.65, 2.35, -1.72, 0.3, 0.42, 0.3, [0xc46a4f, 0x6a8a5c, 0xd8c9a8, 0x8a6ea0, 0xd9a83e][k], { jitter: 0.08 });
    for (let k = 0; k < 4; k++) B(-1.0 + k * 0.68, 1.55, -1.72, 0.32, 0.34, 0.32, 0xe8e2d4, { jitter: 0.06 });
    /* 立柱与顶 */
    for (const px of [-1.9, 1.9]) for (const pz of [-1.8, 1.4]) B(px, 1.9, pz, 0.16, 2.6, 0.16, woodDark, { jitter: 0.04 });
    B(0, 3.3, -0.2, 4.6, 0.16, 4.2, 0x7a5642, { jitter: 0.05 });
    snowSpots.push({ x: cx, y: 3.41, z: cz - 0.2, rot, sx: 4.3, sz: 3.9, sun: 0.85, jit: 0.3, kind: 0 });
    /* 条纹雨棚 */
    for (let k = 0; k < 5; k++)
      B(-2.0 + k * 1.0, 3.02, 1.9, 0.98, 0.1, 1.6, k % 2 ? 0xcf7d6e : 0xefe3d2, { jitter: 0.03 });
    /* 菜单板 */
    B(1.6, 2.2, -1.7, 1.0, 0.8, 0.08, 0x2f2a24, { jitter: 0.03 });
    B(1.6, 2.42, -1.64, 0.7, 0.07, 0.03, 0xf0ead8, { jitter: 0 });
    B(1.6, 2.2, -1.64, 0.55, 0.07, 0.03, 0xf0ead8, { jitter: 0 });
    /* 柜台灯 */
    E(-1.4, 1.78, -0.75, 0.5, 0.22, 0.36, 0xffcf96, { jitter: 0 });
    glows.push({ x: cx - 1.4 * Math.cos(rot), y: 1.9, z: cz + 1.4 * Math.sin(rot), s: 2.4 });
    /* 桌椅与伞 */
    for (const [tx, tz] of [[-7.6, -11.2], [-1.6, -11.4]]) {
      vox.cyl(tx, 0.85, tz, 0.72, 0.12, woodLight, { jitter: 0.05 });
      vox.cyl(tx, 0.5, tz, 0.1, 0.72, woodDark, { jitter: 0.04 });
      for (const a of [0.6, 2.4, 4.4]) {
        vox.box(tx + Math.cos(a) * 1.05, 0.62, tz + Math.sin(a) * 1.05, 0.4, 0.5, 0.4, plankB, { jitter: 0.06 });
      }
      vox.cyl(tx, 2.0, tz, 0.05, 2.6, woodDark, { jitter: 0.03 });
      for (let u = 0; u < 4; u++)
        vox.box(tx, 2.9 + u * 0.22, tz, 2.6 - u * 0.6, 0.16, 2.6 - u * 0.6, u % 2 ? 0xd9a0a0 : 0xefe3d2, { jitter: 0.04 });
      snowSpots.push({ x: tx, y: 3.85, z: tz, sx: 1.0, sz: 1.0, sun: 0.9, jit: 0.5, kind: 0 });
    }
    /* 桌上咖啡杯（蒸汽点） */
    W.steamSpots.push({ x: -7.6, y: 1.1, z: -11.2, s: 0.5 });
  }

  function buildIsland() {
    /* 长椅 */
    vox.box(-5.6, 1.06, 0.6, 1.5, 0.1, 0.44, woodLight, { jitter: 0.05 });
    vox.box(-5.6, 1.24, 0.38, 1.5, 0.42, 0.09, woodMid, { jitter: 0.05 });
    for (const dx of [-0.6, 0.6]) vox.box(-5.6 + dx, 0.86, 0.6, 0.12, 0.42, 0.4, woodDark, { jitter: 0.04 });
    lantern(-3.5, 0.4, 0.62);
    for (const [rx, rz] of [[-6.6, 2.4], [-2.4, 2.6]]) {
      vox.box(rx, 0.72, rz, 0.8, 0.5, 0.7, 0x8d8d92, { jitter: 0.08 });
      vox.box(rx + 0.3, 1.0, rz + 0.2, 0.5, 0.3, 0.45, 0x7c7f85, { jitter: 0.08 });
    }
    W.benchSpot = { x: -5.6, y: 1.12, z: 0.62, face: 0.1 };
  }

  function buildFencesAndRocks() {
    /* 花房前花圃栅栏 */
    const fence = (ax, az, bx, bz) => {
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.9));
      for (let k = 0; k <= n; k++) {
        const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n;
        vox.box(x, groundY(x, z) + 0.42, z, 0.1, 0.8, 0.1, woodLight, { jitter: 0.06 });
      }
      vox.box((ax + bx) / 2, groundY((ax + bx) / 2, (az + bz) / 2) + 0.6, (az + bz) / 2, Math.hypot(bx - ax, bz - az), 0.08, 0.07, woodLight, { jitter: 0.05 });
      vox.box((ax + bx) / 2, groundY((ax + bx) / 2, (az + bz) / 2) + 0.3, (az + bz) / 2, Math.hypot(bx - ax, bz - az), 0.08, 0.07, woodLight, { jitter: 0.05 });
    };
    fence(9.4, 6.0, 9.4, 8.6); fence(9.4, 8.6, 12.2, 8.6); fence(12.2, 8.6, 12.2, 6.0); fence(12.2, 6.0, 9.4, 6.0);
    fence(10.0, -6.6, 12.6, -6.6); fence(10.0, -6.6, 10.0, -8.2); fence(12.6, -6.6, 12.6, -8.2);
    /* 岸边石 */
    const rockSpots = [[-13.4, 6.2], [-12.0, 7.4], [3.2, -5.6], [6.0, -3.2], [-2.0, 6.8], [1.0, 4.6], [-16.8, -6.0]];
    for (const [x, z] of rockSpots) {
      vox.box(x, groundY(x, z) + 0.2, z, 0.7, 0.42, 0.6, 0x8d8d92, { jitter: 0.09, rotY: K.hash1(x * 3.1 + z, 2) * 3 });
      vox.box(x + 0.25, groundY(x, z) + 0.42, z + 0.15, 0.4, 0.26, 0.4, 0x7c7f85, { jitter: 0.09 });
    }
    /* 路灯 */
    lantern(-16.6, 0.8, groundY(-16.6, 0.8));
    lantern(-6.8, -10.4, groundY(-6.8, -10.4));
    lantern(7.6, 2.2, groundY(7.6, 2.2));
    /* 画架（写生位） */
    const ex2 = -15.0, ez2 = -4.0, ey2 = groundY(ex2, ez2);
    for (const [dx, dz] of [[-0.45, -0.2], [0.45, -0.2], [0, 0.4]])
      vox.box(ex2 + dx, ey2 + 0.75, ez2 + dz, 0.1, 1.5, 0.1, woodDark, { jitter: 0.05 });
    vox.box(ex2, ey2 + 1.05, ez2 + 0.18, 1.1, 0.85, 0.07, 0xf3efe2, { rotY: -0.12, jitter: 0.02 });
    vox.box(ex2, ey2 + 1.52, ez2 + 0.18, 1.0, 0.12, 0.06, woodMid, { jitter: 0.04 });
    W.easelSpot = { x: ex2 - 1.0, y: ey2, z: ez2 + 0.1, face: Math.PI / 2 };
  }

  /* ---------- 花圃位置（life 模块消费） ---------- */
  W.flowerBeds = [
    { x: 10.8, z: 7.3, w: 2.2, d: 1.8, kind: 'tulip', n: 14 },
    { x: 10.6, z: -7.4, w: 1.9, d: 1.2, kind: 'tulip', n: 8 },
    { kind: 'daisy' }, { kind: 'hydrangea' }, { kind: 'lily' }, { kind: 'snowdrop' }
  ];
  W.benchSpots = null;

  /* ---------- 桌面陈设与旋钮 ---------- */
  const knobs = [];
  function buildDesk() {
    const deskY = -1.35;
    /* 诗集 */
    const book = (x, z, w, d, h, hex, rot) => {
      vox.box(x, deskY + h / 2, z, w, h, d, hex, { rotY: rot, jitter: 0.03 });
      vox.box(x, deskY + h / 2, z, w - 0.3, h - 0.14, d + 0.06, 0xf3ead8, { rotY: rot, jitter: 0.01 });
    };
    book(-31.5, 7.5, 7.2, 5.2, 0.85, 0xb5563f, 0.16);
    book(-31.2, 8.2, 6.6, 4.8, 0.7, 0x5a7263, -0.1);
    book(-31.8, 6.8, 6.0, 4.4, 0.6, 0xd8c9a8, 0.3);
    /* 信封与明信片 */
    vox.box(-27.5, deskY + 0.05, 15.5, 5.2, 0.1, 3.5, 0xf6f1e6, { rotY: -0.3, jitter: 0.01 });
    vox.box(-27.5, deskY + 0.11, 15.5, 5.2, 0.02, 3.5, 0xe8e0d0, { rotY: -0.3, jitter: 0.01 });
    /* 花瓶与花 */
    vox.cyl(30.5, deskY + 1.7, -17, 1.15, 3.4, 0xe8e0d2, { jitter: 0.03 });
    vox.cyl(30.5, deskY + 3.45, -17, 0.95, 0.25, 0xded4c4, { jitter: 0.03 });
    for (const [dx, dz, hex] of [[-0.3, 0.2, 0xe8a8b8], [0.25, -0.1, 0xf3e2b8], [0.0, 0.4, 0xffffff]]) {
      vox.box(30.5 + dx * 1.4, deskY + 4.6, -17 + dz * 1.4, 0.1, 1.8, 0.1, 0x6f8f5a, { jitter: 0.04 });
      vox.box(30.5 + dx * 1.4, deskY + 5.6, -17 + dz * 1.4, 0.42, 0.42, 0.42, hex, { jitter: 0.05 });
      vox.box(30.5 + dx * 1.4, deskY + 5.85, -17 + dz * 1.4, 0.24, 0.16, 0.24, 0xf0c04a, { jitter: 0.05 });
    }
    /* 茶杯 */
    vox.cyl(31.5, deskY + 0.09, 9.5, 1.5, 0.18, 0xf0ece4, { jitter: 0.02 });
    vox.cyl(31.5, deskY + 0.75, 9.5, 0.85, 1.15, 0xf0ece4, { jitter: 0.02 });
    vox.cyl(31.5, deskY + 1.28, 9.5, 0.7, 0.1, 0x8a5a34, { jitter: 0.02 });
    vox.box(32.45, deskY + 0.95, 9.5, 0.35, 0.12, 0.12, 0xf0ece4, { jitter: 0.02 });
    vox.box(32.6, deskY + 0.82, 9.5, 0.12, 0.4, 0.12, 0xf0ece4, { jitter: 0.02 });
    W.steamSpots.push({ x: 31.5, y: deskY + 1.5, z: 9.5, s: 0.8 });
    /* 明信片画 */
    const postcard = (x, z, rot, draw) => {
      const tex = K.canvasTex(128, 90, draw);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.24), new THREE.MeshLambertMaterial({ map: tex }));
      mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = rot;
      mesh.position.set(x, deskY + 0.16, z);
      G.scene.add(mesh);
    };
    postcard(-27.8, 12.2, 0.4, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#cfe6f0'); g.addColorStop(0.62, '#e8e2d2');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#7fa8b8'; c.beginPath(); c.ellipse(w * 0.42, h * 0.62, w * 0.3, h * 0.16, 0, 0, 7); c.fill();
      c.fillStyle = '#8fb573'; c.beginPath(); c.ellipse(w * 0.2, h * 0.58, w * 0.16, h * 0.12, 0, 0, 7); c.fill();
      c.fillStyle = '#c88a92'; c.beginPath(); c.arc(w * 0.82, h * 0.24, w * 0.05, 0, 7); c.fill();
      c.strokeStyle = 'rgba(120,100,80,0.6)'; c.strokeRect(4, 4, w - 8, h - 8);
    });
    postcard(-26.4, 11.0, -0.2, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#f2d9c8'); g.addColorStop(1, '#d8c2b0');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#5a7263';
      for (let k = 0; k < 5; k++) { c.save(); c.translate(w * (0.15 + k * 0.18), h * 0.62); c.fillRect(-2, -h * 0.3, 4, h * 0.3); c.beginPath(); c.arc(0, -h * 0.34, 6 + k, 0, 7); c.fill(); c.restore(); }
      c.strokeStyle = 'rgba(120,100,80,0.6)'; c.strokeRect(4, 4, w - 8, h - 8);
      c.fillStyle = '#c86a5a'; c.fillRect(w - 26, 10, 16, 18);
    });
    /* 三个旋钮：流年速度 / 时节 / 风雨（嵌在沙盘后缘木框顶上，默认视角可见） */
    const defs = [
      { name: '流年', x: 0.5, min: 0, max: 3, val: 1 },
      { name: '时节', x: 6.5, min: 0, max: 1, val: 0.09 },
      { name: '风雨', x: 12.5, min: 0, max: 1.6, val: 1 }
    ];
    for (const d of defs) {
      const grp = new THREE.Group();
      grp.position.set(d.x, 1.03, -19.85);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.12, 0.18, 24), new THREE.MeshLambertMaterial({ color: 0x8a7a5e }));
      base.position.y = 0.09;
      const kn = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.74, 0.52, 20), new THREE.MeshLambertMaterial({ color: 0x5d4632 }));
      kn.position.y = 0.44;
      kn.castShadow = true;
      const ptr = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.58), new THREE.MeshLambertMaterial({ color: 0xf3ead8 }));
      ptr.position.set(0, 0.26, 0.36);
      kn.add(ptr);
      for (let k = 0; k <= 8; k++) {
        const a = -2.35 + (k / 8) * 4.7;
        const tk = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.07), new THREE.MeshLambertMaterial({ color: k === 4 ? 0xb5563f : 0x8a7a5e }));
        tk.position.set(Math.sin(a) * 1.28, 0.2, Math.cos(a) * 1.28);
        tk.rotation.y = a;
        grp.add(tk);
      }
      const label = K.textSprite(d.name, { fs: 42, scale: 0.0085 });
      label.position.set(0, 1.45, 0);
      grp.add(base, kn, label);
      grp.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
      G.scene.add(grp);
      knobs.push({ name: d.name, group: grp, knob: kn, min: d.min, max: d.max, value: d.val, pick: kn, baseRot: -2.35, range: 4.7 });
    }
  }
  W.knobs = knobs;

  /* ---------- 季节着色（低频更新） ---------- */
  const _c = new THREE.Color(), _pals = [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()];
  const GRASS = [0x9ccf6d, 0x5fa254, 0xb3985a, 0xa89f86].map(h => K.col(h));
  const PATHC = [0xd2c2a8, 0xcbb9a0, 0xc2ad8e, 0xb5ab97].map(h => K.col(h));
  const SANDC = [0xe2d2ae, 0xddcba8, 0xd2bd98, 0xc7b899].map(h => K.col(h));
  const SNOWC = K.col(0xeef3f8), FROSTC = K.col(0xe9edf0);
  const DEEP = [0x3d7f95, 0x35788f, 0x46707f, 0x2c4a5e].map(h => K.col(h));
  const SHAL = [0x7cc0cc, 0x79becb, 0x8fb3a8, 0x5d8291].map(h => K.col(h));
  const LITTER = [0xd9a05a, 0xc87a42, 0xb8863e, 0x9a6a3a].map(h => K.col(h));

  function updateTerrain(t, S) {
    const m = W.terrainMesh;
    const arr = m.instanceColor.array;
    for (let k = 0; k < W.landCells.length; k++) {
      const c = W.landCells[k];
      const pal = c.type === 'path' ? PATHC : c.type === 'sand' ? SANDC : GRASS;
      K.blend4(_c, pal, S.w);
      const jit = 0.94 + 0.12 * K.hash1(c.i * 7.3 + c.j * 3.1, 9);
      _c.r *= jit; _c.g *= jit; _c.b *= jit;
      if (c.bank) { _c.r = _c.r * 0.85 + 0.13; _c.g = _c.g * 0.85 + 0.12; _c.b = _c.b * 0.85 + 0.08; }
      if (S.frost > 0.01) { const f = S.frost * 0.4 * (0.6 + 0.4 * c.sun); _c.r += (FROSTC.r - _c.r) * f; _c.g += (FROSTC.g - _c.g) * f; _c.b += (FROSTC.b - _c.b) * f; }
      const sn = G.season.cellSnow(t, c.sun, c.melt);
      if (sn > 0.005) { _c.r += (SNOWC.r - _c.r) * sn * 0.72; _c.g += (SNOWC.g - _c.g) * sn * 0.72; _c.b += (SNOWC.b - _c.b) * sn * 0.72; }
      arr[k * 3] = _c.r; arr[k * 3 + 1] = _c.g; arr[k * 3 + 2] = _c.b;
    }
    m.instanceColor.needsUpdate = true;
    K.blend4(W.waterUniforms.uDeep.value, DEEP, S.w);
    K.blend4(W.waterUniforms.uShallow.value, SHAL, S.w);
    W.waterUniforms.uSnowIce.value = S.snowGround;
    W.waterUniforms.uCrack.value = S.crack;
    W.waterUniforms.uMeltP.value = S.crack;
    W.waterUniforms.uIceFront.value = -0.12 + 1.44 * S.ice;
    W.waterUniforms.uFlow.value = 1 - S.ice;
  }

  function buildSnowAndLitter() {
    /* 积雪薄层：地面 + 屋顶 + 屋檐小品
       归零时整体缩没（仅压平 y 会留下贴地平面） */
    const geo = new THREE.BoxGeometry(1, 0.14, 1);
    geo.translate(0, 0.07, 0);
    const chunk = 'float sw = aData.x; transformed.y *= sw; transformed.xz *= (0.45 + 0.55*sw) * smoothstep(0.012, 0.07, sw);';
    const mat = K.scaleMat({ color: 0xf4f8fb }, chunk);
    const n = snowSpots.length;
    const m = K.imesh(geo, mat, n);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), QX = new THREE.Quaternion(), QY = new THREE.Quaternion();
    const xAxis = new THREE.Vector3(1, 0, 0), yAxis = new THREE.Vector3(0, 1, 0);
    const aData = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) {
      const s = snowSpots[k];
      QX.setFromAxisAngle(xAxis, s.rx || 0);
      QY.setFromAxisAngle(yAxis, s.rot || 0);
      Q.copy(QY).multiply(QX); /* 先俯仰后水平转向 */
      M.compose(new THREE.Vector3(s.x, s.y, s.z), Q, new THREE.Vector3(s.sx || 1, 1, s.sz || 1));
      m.setMatrixAt(k, M);
      aData[k * 4] = 0;
      aData[k * 4 + 1] = s.sun; aData[k * 4 + 2] = s.jit; aData[k * 4 + 3] = s.kind;
    }
    geo.setAttribute('aData', new THREE.InstancedBufferAttribute(aData, 4));
    for (let k = 0; k < n; k++) {
      const v = 0.93 + 0.07 * K.hash1(k * 2.3, 25);
      m.instanceColor.array[k * 3] = v; m.instanceColor.array[k * 3 + 1] = v; m.instanceColor.array[k * 3 + 2] = Math.min(1, v + 0.02);
    }
    m.instanceColor.needsUpdate = true;
    m.receiveShadow = true;
    G.scene.add(m);
    W.snowMesh = m; W.snowData = aData; W.snowSpots = snowSpots;
    W.snowMat = mat;

    /* 落叶铺地 */
    const lgeo = new THREE.BoxGeometry(0.5, 0.05, 0.42);
    const lmat = K.scaleMat({ vertexColors: false }, 'transformed *= max(aData.x, 0.001);');
    const spots = [];
    for (const c of W.landCells) {
      if (c.type !== 'path' && c.type !== 'grass') continue;
      let near = -1;
      for (const tr of TREES) { const d = Math.hypot(c.x - tr.x, c.z - tr.z); if (d < 3.4 && (near < 0 || d < near)) near = d; }
      const r = K.hash1(c.i * 13.7 + c.j * 5.3, 21);
      const keep = c.type === 'path' ? 0.55 : 0.34;
      if (r < keep || near >= 0 && near < 2.6) {
        spots.push({ x: c.x + (K.hash1(c.i + c.j, 3) - 0.5) * 0.7, y: c.h + 0.03, z: c.z + (K.hash1(c.j * 3.3 + c.i, 4) - 0.5) * 0.7,
          rot: K.hash1(c.i * 9.7 + c.j, 6) * Math.PI, sp: 0, jit: r });
      }
    }
    for (const tr of TREES) {
      if (tr.sp === 3) continue;
      for (let k = 0; k < 14; k++) {
        const a = K.hash1(k * 7.7 + tr.x, 8) * Math.PI * 2, rr = 0.8 + K.hash1(k * 3.1, 11) * 2.2;
        spots.push({ x: tr.x + Math.cos(a) * rr, y: groundY(tr.x + Math.cos(a) * rr, tr.z + Math.sin(a) * rr) + 0.03,
          z: tr.z + Math.sin(a) * rr, rot: K.hash1(k * 5.3, 9) * Math.PI, sp: tr.sp, jit: 0.2 + K.hash1(k, 13) * 0.8 });
      }
    }
    const lm = K.imesh(lgeo, lmat, spots.length);
    const laData = new Float32Array(spots.length * 4);
    const lcol = new Float32Array(spots.length * 3);
    const M2 = new THREE.Matrix4(), Q2 = new THREE.Quaternion(), E2 = new THREE.Euler();
    spots.forEach((s, k) => {
      E2.set(0, s.rot, 0); Q2.setFromEuler(E2);
      M2.compose(new THREE.Vector3(s.x, s.y, s.z), Q2, new THREE.Vector3(1, 1, 1));
      lm.setMatrixAt(k, M2);
      laData[k * 4] = 0; laData[k * 4 + 1] = s.sp; laData[k * 4 + 2] = s.jit;
      const pc = LITTER[s.sp % 4];
      const v = 0.85 + 0.3 * K.hash1(k * 1.7, 17);
      lcol[k * 3] = pc.r * v; lcol[k * 3 + 1] = pc.g * v; lcol[k * 3 + 2] = pc.b * v;
    });
    lgeo.setAttribute('aData', new THREE.InstancedBufferAttribute(laData, 4));
    lm.instanceColor.array.set(lcol);
    lm.instanceColor.needsUpdate = true;
    lm.castShadow = false; lm.receiveShadow = true;
    G.scene.add(lm);
    W.litterMesh = lm; W.litterData = laData;
  }

  function updateSnow(t, S) {
    const arr = W.snowData;
    const spots = W.snowSpots;
    for (let k = 0; k < spots.length; k++) {
      const s = spots[k];
      arr[k * 4] = s.kind === 2
        ? G.season.cellSnow(t + 0.004, 0.62, s.jit)
        : G.season.cellSnow(t, s.sun, s.jit) * ((s.sx || 1) < 0.6 ? 0.8 : 1);
    }
    W.snowMesh.geometry.attributes.aData.needsUpdate = true;
    /* 落叶 */
    const la = W.litterData;
    for (let k = 0; k < la.length / 4; k++) {
      const sp = la[k * 4 + 1], jit = la[k * 4 + 2];
      let vis = G.season.cwin(t, 0.55 + sp * 0.03, 0.99 - jit * 0.06, 0.07);
      vis *= (1 - S.snowGround * 0.92);
      la[k * 4] = vis;
    }
    W.litterMesh.geometry.attributes.aData.needsUpdate = true;
  }

  /* ---------- 初始化 ---------- */
  W.init = function () {
    classify();
    buildTray();
    buildTerrain();
    buildWater();
    buildBridges();
    buildDock();
    buildBookHouse();
    buildGreenhouse();
    buildKiosk();
    buildIsland();
    buildFencesAndRocks();
    buildDesk();
    buildSnowAndLitter();
    const vm = new THREE.MeshLambertMaterial({ color: 0x241c14, emissive: 0xffb45e, emissiveIntensity: 0 });
    const emitMesh = new THREE.Mesh(emit.build(), vm);
    emitMesh.castShadow = false;
    G.scene.add(emitMesh);
    W.emitMat = vm;
    const gm = new THREE.MeshPhongMaterial({ color: 0xd6ecf0, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false, shininess: 90, specular: 0x9fd4dd });
    const glassMesh = new THREE.Mesh(glass.build(), gm);
    glassMesh.renderOrder = 3;
    G.scene.add(glassMesh);
    const bedMesh = new THREE.Mesh(bed.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    bedMesh.receiveShadow = true;
    G.scene.add(bedMesh);
    const wm = new THREE.MeshLambertMaterial({ vertexColors: true });
    const worldMesh = new THREE.Mesh(vox.build(), wm);
    worldMesh.castShadow = true; worldMesh.receiveShadow = true;
    G.scene.add(worldMesh);
    if (W.signMeshes) W.signMeshes.forEach(s => G.scene.add(s));
    W.pathLoop = PATH_LOOP; W.pathSpur = PATH_SPUR;
    W.benchSpots = { island: W.benchSpot, dock: W.dockSpot };
  };

  W.updateSeason = function (t, S) {
    updateTerrain(t, S);
    updateSnow(t, S);
  };

  return W;
})();
