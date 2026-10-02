'use strict';
/* 湖畔花园的四季来信 · 生命：树木、花草、人物、小船、候鸟与蝴蝶
   植物全部为持久实例，形态由季节参数驱动，不换季重建。 */
G.life = (function () {
  const K = G.kit;
  const L = {};
  const TAU = Math.PI * 2;

  /* 树种调色板：春芽 / 盛夏 / 秋色（0樱 1枫 2银杏 3松） */
  const SPECIES = [
    { leafS: 0xc7de8a, leaf: 0x6aa257, leafA: 0xd98f66, trunk: 0x8a6a52, pine: false },
    { leafS: 0xbcd07e, leaf: 0x55924b, leafA: 0xc05a28, trunk: 0x7a563e, pine: false },
    { leafS: 0xc9d97e, leaf: 0x7aa851, leafA: 0xe3b83e, trunk: 0x96806a, pine: false },
    { leafS: 0x4e7d5b, leaf: 0x4a7a58, leafA: 0x4a7a58, trunk: 0x6b503c, pine: true }
  ];
  const BLOSSOM = K.col(0xf5c9d4), BLOSSOM2 = K.col(0xfadde4);

  let leafMesh, leafData, blossomMesh, blossomData, grassMesh, grassData;
  let flowerMesh, flowerHeadMesh, flowerHeadData, lilyMesh, lilyData;
  const canopies = []; /* {x,y,z,r,sp,top} 供粒子取用 */
  L.canopies = canopies;

  const leaves = [], blossoms = [], grass = [], flowers = [], lilies = [];

  function planVegetation() {
    const trees = G.world.trees;
    const rand = K.rng(20260214);
    /* 树冠叶团 */
    trees.forEach((t, ti) => {
      const sp = SPECIES[t.sp];
      const cx = t.x, cz = t.z, gy = G.world.groundY(t.x, t.z);
      const R = (sp.pine ? 1.7 : 1.9) * t.s, H = (sp.pine ? 3.6 : 2.8) * t.s;
      const cy = gy + H * 0.62;
      const count = sp.pine ? 84 : 76;
      for (let k = 0; k < count; k++) {
        const a = rand() * TAU, rr = Math.sqrt(rand());
        let lx = Math.cos(a) * rr * R, lz = Math.sin(a) * rr * R, ly = (rand() - 0.35) * H * 0.6;
        if (sp.pine) { /* 松：三层塔形 */
          const tier = Math.floor(rand() * 3);
          const tr = R * (1 - tier * 0.27);
          lx = Math.cos(a) * rr * tr; lz = Math.sin(a) * rr * tr;
          ly = (tier - 1) * 0.85 * t.s + (rand() - 0.5) * 0.4;
        }
        const size = (sp.pine ? 0.62 : 0.58) * t.s * (0.75 + rand() * 0.5);
        leaves.push({
          x: cx + lx, y: cy + ly + (sp.pine ? 0.6 : 0), z: cz + lz, s: size,
          sp: t.sp, ti, j: rand(), j2: rand(), tint: 0.9 + rand() * 0.2
        });
      }
      if (t.sp === 0) { /* 樱：花团 */
        for (let k = 0; k < 34; k++) {
          const a = rand() * TAU, rr = Math.sqrt(rand()) * R * 0.95;
          blossoms.push({
            x: cx + Math.cos(a) * rr, y: cy + (rand() - 0.4) * H * 0.55 + 0.25, z: cz + Math.sin(a) * rr,
            s: 0.4 * t.s * (0.7 + rand() * 0.6), j: rand()
          });
        }
      }
      canopies.push({ x: cx, y: cy + 0.3, z: cz, r: R, sp: t.sp, top: cy + H * 0.35 });
    });
    /* 草丛 */
    const cells = G.world.landCells;
    for (const c of cells) {
      if (c.type !== 'grass' && c.type !== 'island') continue;
      if (K.hash1(c.i * 17.3 + c.j * 9.1, 31) > 0.42) continue;
      const n = 1 + Math.floor(K.hash1(c.i + c.j * 3.7, 33) * 3);
      for (let k = 0; k < n; k++) {
        grass.push({
          x: c.x + (K.hash1(c.i * 5.1 + k, 35) - 0.5) * 0.8, y: c.h,
          z: c.z + (K.hash1(c.j * 7.7 + k, 37) - 0.5) * 0.8,
          s: 0.5 + K.hash1(k * 3.3 + c.i, 39) * 0.5, j: rand()
        });
      }
    }
    /* 花 */
    const beds = G.world.flowerBeds;
    for (const b of beds) {
      if (b.kind === 'tulip') {
        for (let k = 0; k < b.n; k++) {
          flowers.push({
            x: b.x + (rand() - 0.5) * b.w, z: b.z + (rand() - 0.5) * b.d,
            kind: 0, j: rand(), s: 0.8 + rand() * 0.4
          });
        }
      }
    }
    /* 雏菊：小径边缘散布（小巧、克制） */
    for (const c of cells) {
      if (c.type !== 'path' && c.type !== 'grass') continue;
      const r = K.hash1(c.i * 23.7 + c.j * 11.3, 41);
      if (r > 0.045) continue;
      flowers.push({
        x: c.x + (K.hash1(c.i * 3.9, 43) - 0.5) * 1.4, z: c.z + (K.hash1(c.j * 6.1, 45) - 0.5) * 1.4,
        kind: 1, j: rand(), s: 0.5 + rand() * 0.3
      });
    }
    /* 绣球：书屋与花房旁（注意避开湖面） */
    const hyd = [[11.4, -6.9], [16.8, 5.2], [-13.2, 8.8]];
    for (const [hx, hz] of hyd) {
      const gy = G.world.groundY(hx, hz);
      for (let k = 0; k < 8; k++) {
        const a = rand() * TAU, rr = Math.sqrt(rand()) * 1.0;
        flowers.push({
          x: hx + Math.cos(a) * rr, y: gy, z: hz + Math.sin(a) * rr,
          kind: 2, j: rand(), s: 0.62 + rand() * 0.25
        });
      }
    }
    /* 雪滴花：冬末第一簇（码头边小径） */
    for (let k = 0; k < 14; k++) {
      const x = 7.2 + (rand() - 0.5) * 2.6, z = 0.4 + (rand() - 0.5) * 3.2;
      flowers.push({ x, z, kind: 3, j: rand(), s: 0.7 + rand() * 0.5 });
    }
    /* 睡莲 */
    const lilySpots = [[-1, -2.5], [1, -1], [-2.5, -4], [0.5, -3.5], [-4, -3.5], [2, 0.5], [-5.5, -2.5], [3, -2]];
    for (const [lx, lz] of lilySpots) {
      lilies.push({ x: lx, z: lz, j: rand(), has: rand() > 0.35 });
      if (rand() > 0.5) lilies.push({ x: lx + 0.7, z: lz + 0.5, j: rand(), has: rand() > 0.6 });
    }
  }

  function buildVegetation() {
    const rand = K.rng(998877);
    /* 树干与枝干（静态合并） */
    const tb = K.builder();
    for (const t of G.world.trees) {
      const sp = SPECIES[t.sp], gy = G.world.groundY(t.x, t.z);
      const H = (sp.pine ? 3.6 : 2.8) * t.s;
      tb.box(t.x, gy + H * 0.28, t.z, 0.44 * t.s, H * 0.62, 0.44 * t.s, sp.trunk, { jitter: 0.07 });
      if (!sp.pine) {
        for (let b = 0; b < 3; b++) {
          const a = b * 2.1 + t.x;
          tb.box(t.x + Math.cos(a) * 0.55 * t.s, gy + H * 0.58 + b * 0.18, t.z + Math.sin(a) * 0.55 * t.s,
            0.26 * t.s, 0.7 * t.s, 0.26 * t.s, sp.trunk, { jitter: 0.07, rotY: a });
        }
      }
    }
    const trunkMesh = new THREE.Mesh(tb.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    trunkMesh.castShadow = true;
    G.scene.add(trunkMesh);

    /* 叶团实例 */
    {
      const geo = new THREE.BoxGeometry(1, 1, 1);
      const chunk = 'transformed *= max(aData.x, 0.001);';
      const mat = K.scaleMat({}, chunk);
      leafData = new Float32Array(leaves.length * 4);
      const cols = new Float32Array(leaves.length * 3);
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
      leafMesh = K.imesh(geo, mat, leaves.length);
      leaves.forEach((lf, k) => {
        E.set(0, lf.j * TAU, 0); Q.setFromEuler(E);
        M.compose(new THREE.Vector3(lf.x, lf.y, lf.z), Q, new THREE.Vector3(lf.s, lf.s * 0.9, lf.s));
        leafMesh.setMatrixAt(k, M);
        leafData[k * 4] = 1; leafData[k * 4 + 1] = lf.j; leafData[k * 4 + 2] = lf.j2; leafData[k * 4 + 3] = lf.sp;
        const c = K.col(SPECIES[lf.sp].leaf);
        cols[k * 3] = c.r * lf.tint; cols[k * 3 + 1] = c.g * lf.tint; cols[k * 3 + 2] = c.b * lf.tint;
      });
      geo.setAttribute('aData', new THREE.InstancedBufferAttribute(leafData, 4));
      leafMesh.instanceColor.array.set(cols);
      leafMesh.instanceColor.needsUpdate = true;
      leafMesh.castShadow = true;
      leafMesh.customDepthMaterial = mat.userData.depthMat;
      G.scene.add(leafMesh);
    }
    /* 樱花团实例 */
    {
      const geo = new THREE.BoxGeometry(1, 0.8, 1);
      const mat = K.scaleMat({}, 'transformed *= max(aData.x, 0.001);');
      blossomData = new Float32Array(blossoms.length * 4);
      const cols = new Float32Array(blossoms.length * 3);
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
      blossomMesh = K.imesh(geo, mat, blossoms.length);
      blossoms.forEach((b, k) => {
        E.set(0, b.j * TAU, 0); Q.setFromEuler(E);
        M.compose(new THREE.Vector3(b.x, b.y, b.z), Q, new THREE.Vector3(b.s, b.s, b.s));
        blossomMesh.setMatrixAt(k, M);
        blossomData[k * 4] = 0; blossomData[k * 4 + 1] = b.j;
        const c = K.mixCol(new THREE.Color(), BLOSSOM, BLOSSOM2, b.j);
        cols[k * 3] = c.r; cols[k * 3 + 1] = c.g; cols[k * 3 + 2] = c.b;
      });
      geo.setAttribute('aData', new THREE.InstancedBufferAttribute(blossomData, 4));
      blossomMesh.instanceColor.array.set(cols);
      blossomMesh.instanceColor.needsUpdate = true;
      G.scene.add(blossomMesh);
    }
    /* 草丛 */
    {
      const geo = new THREE.BoxGeometry(0.16, 1, 0.16);
      geo.translate(0, 0.5, 0);
      const mat = K.scaleMat({}, 'transformed.y *= aData.x; transformed.xz *= (0.6 + 0.4*aData.x);');
      grassData = new Float32Array(grass.length * 4);
      const M = new THREE.Matrix4();
      grassMesh = K.imesh(geo, mat, grass.length);
      grass.forEach((g, k) => {
        M.makeRotationY(g.j * TAU);
        M.setPosition(g.x, g.y, g.z);
        grassMesh.setMatrixAt(k, M);
        grassData[k * 4] = 0.4; grassData[k * 4 + 1] = g.j;
      });
      geo.setAttribute('aData', new THREE.InstancedBufferAttribute(grassData, 4));
      G.scene.add(grassMesh);
    }
    /* 花茎 + 花头 */
    {
      const geo = new THREE.BoxGeometry(0.08, 1, 0.08);
      geo.translate(0, 0.5, 0);
      const mat = K.scaleMat({}, 'transformed.y *= aData.x;');
      const M = new THREE.Matrix4();
      flowerMesh = K.imesh(geo, mat, flowers.length);
      const fData = new Float32Array(flowers.length * 4);
      flowers.forEach((f, k) => {
        const gy = G.world.groundY(f.x, f.z);
        M.makeRotationY(f.j * TAU);
        M.setPosition(f.x, gy, f.z);
        flowerMesh.setMatrixAt(k, M);
        fData[k * 4] = 0.6; fData[k * 4 + 1] = f.kind; fData[k * 4 + 2] = f.j;
      });
      geo.setAttribute('aData', new THREE.InstancedBufferAttribute(fData, 4));
      for (let k = 0; k < flowers.length; k++) {
        const v = 0.85 + 0.3 * K.hash1(k * 5.1, 55);
        flowerMesh.instanceColor.array[k * 3] = 0.24 * v;
        flowerMesh.instanceColor.array[k * 3 + 1] = 0.42 * v;
        flowerMesh.instanceColor.array[k * 3 + 2] = 0.20 * v;
      }
      flowerMesh.instanceColor.needsUpdate = true;
      G.scene.add(flowerMesh);
      L.flowerStemData = fData;

      const hgeo = new THREE.BoxGeometry(1, 0.55, 1);
      hgeo.translate(0, 0.28, 0);
      const hmat = K.scaleMat({}, 'transformed *= max(aData.x, 0.001);');
      flowerHeadMesh = K.imesh(hgeo, hmat, flowers.length);
      flowerHeadData = new Float32Array(flowers.length * 4);
      const cols = new Float32Array(flowers.length * 3);
      const pal = [K.col(0xe8788e), K.col(0xf3f0e4), K.col(0x8fa8e0), K.col(0xf5f2ea)];
      flowers.forEach((f, k) => {
        const gy = G.world.groundY(f.x, f.z);
        M.makeRotationY(f.j * TAU);
        M.setPosition(f.x, gy + 0.55 * f.s, f.z);
        flowerHeadMesh.setMatrixAt(k, M);
        flowerHeadData[k * 4] = 0; flowerHeadData[k * 4 + 1] = f.kind; flowerHeadData[k * 4 + 2] = f.j;
        const c = pal[f.kind];
        const v = 0.85 + 0.3 * K.hash1(k * 1.7, 51);
        cols[k * 3] = c.r * v; cols[k * 3 + 1] = c.g * v; cols[k * 3 + 2] = c.b * v;
      });
      hgeo.setAttribute('aData', new THREE.InstancedBufferAttribute(flowerHeadData, 4));
      flowerHeadMesh.instanceColor.array.set(cols);
      flowerHeadMesh.instanceColor.needsUpdate = true;
      G.scene.add(flowerHeadMesh);
    }
    /* 睡莲 */
    {
      const geo = new THREE.BoxGeometry(0.9, 0.06, 0.8);
      const mat = K.scaleMat({}, 'transformed *= max(aData.x, 0.001);');
      lilyData = new Float32Array(lilies.length * 4);
      const cols = new Float32Array(lilies.length * 3);
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
      lilyMesh = K.imesh(geo, mat, lilies.length);
      lilies.forEach((l, k) => {
        E.set(0, l.j * TAU, 0); Q.setFromEuler(E);
        M.compose(new THREE.Vector3(l.x, -0.27, l.z), Q, new THREE.Vector3(1, 1, 1));
        lilyMesh.setMatrixAt(k, M);
        lilyData[k * 4] = 0; lilyData[k * 4 + 1] = l.has ? 1 : 0; lilyData[k * 4 + 2] = l.j;
        const c = K.col(0x4f8a52);
        cols[k * 3] = c.r; cols[k * 3 + 1] = c.g; cols[k * 3 + 2] = c.b;
      });
      geo.setAttribute('aData', new THREE.InstancedBufferAttribute(lilyData, 4));
      lilyMesh.instanceColor.array.set(cols);
      lilyMesh.instanceColor.needsUpdate = true;
      G.scene.add(lilyMesh);
    }
  }

  /* ---------- 人物 ---------- */
  function makePerson(opt) {
    const b = K.builder();
    const grp = new THREE.Group();
    const parts = {};
    const skin = opt.skin || 0xe8c39e, hair = opt.hair, cloth = opt.cloth, pants = opt.pants || 0x5a5a66;
    /* 躯干+头（一体） */
    const torso = K.builder();
    torso.box(0, 0.78, 0, 0.52, 0.6, 0.3, cloth, { jitter: 0.04 });
    torso.box(0, 1.22, 0, 0.34, 0.32, 0.3, skin, { jitter: 0.02 });
    torso.box(0, 1.36, -0.06, 0.36, 0.14, 0.34, hair, { jitter: 0.03 });
    torso.box(-0.08, 1.2, 0.16, 0.05, 0.05, 0.02, 0x2c2620, { jitter: 0 });
    torso.box(0.08, 1.2, 0.16, 0.05, 0.05, 0.02, 0x2c2620, { jitter: 0 });
    if (opt.hat) { torso.box(0, 1.44, 0, 0.42, 0.08, 0.42, opt.hat, { jitter: 0.03 }); torso.box(0, 1.52, 0, 0.28, 0.12, 0.28, opt.hat, { jitter: 0.03 }); }
    const torsoMesh = new THREE.Mesh(torso.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    torsoMesh.castShadow = true;
    grp.add(torsoMesh);
    parts.torso = torsoMesh;
    /* 四肢（各自为轴心在顶部的盒子） */
    const limb = (w, h, hex, foot) => {
      const lb = K.builder();
      lb.box(0, -h / 2, 0, w, h, w, hex, { jitter: 0.04 });
      if (foot) lb.box(0, -h - 0.04, 0.05, w, 0.1, w + 0.14, 0x4a3a30, { jitter: 0.03 });
      const m = new THREE.Mesh(lb.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
      m.castShadow = true;
      return m;
    };
    parts.lArm = limb(0.14, 0.5, cloth, false); parts.lArm.position.set(-0.33, 1.02, 0);
    parts.rArm = limb(0.14, 0.5, cloth, false); parts.rArm.position.set(0.33, 1.02, 0);
    parts.lLeg = limb(0.17, 0.52, pants, true); parts.lLeg.position.set(-0.14, 0.5, 0);
    parts.rLeg = limb(0.17, 0.52, pants, true); parts.rLeg.position.set(0.14, 0.5, 0);
    Object.values(parts).forEach(p => { if (p !== torsoMesh) grp.add(p); });
    /* 手持物 */
    if (opt.book) {
      const bb = K.builder(); bb.box(0, 0, 0, 0.34, 0.05, 0.26, opt.book, { jitter: 0.02 });
      const bk = new THREE.Mesh(bb.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
      bk.position.set(0, 0.92, 0.34);
      grp.add(bk);
    }
    if (opt.palette) {
      const bb = K.builder(); bb.box(0.12, 0.86, 0.3, 0.3, 0.04, 0.24, 0xe8dcc0, { jitter: 0.02 });
      bb.box(0.18, 0.89, 0.32, 0.07, 0.02, 0.07, 0xc86a5a, { jitter: 0 });
      bb.box(0.08, 0.89, 0.26, 0.07, 0.02, 0.07, 0x6a8ac0, { jitter: 0 });
      const pm = new THREE.Mesh(bb.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
      grp.add(pm);
    }
    G.scene.add(grp);
    return { grp, parts, opt,
      pose: { legSwing: 0, armSwing: 0, sit: 0, bend: 0, armUp: 0, y: 0 },
      target: { legSwing: 0, armSwing: 0, sit: 0, bend: 0, armUp: 0, y: 0 } };
  }

  const people = [];
  function planPeople() {
    const loop = G.world.pathLoop;
    const P = (arr, i) => new THREE.Vector3(arr[i][0], 0, arr[i][1]);
    /* 漫步者：沿环路 */
    people.push({
      person: makePerson({ cloth: 0x6a8ac0, pants: 0x4a4a56, hair: 0x4a3a30 }),
      route: loop.map((p, i) => ({ pos: new THREE.Vector3(p[0], 0, p[1]), act: 'walk' })),
      loop: true, speed: 1.15, phase: 0
    });
    /* 读书人：茶亭桌前 ↔ 湖心岛长椅 */
    const readerRoute = [
      { pos: new THREE.Vector3(-7.0, 0, -10.6), act: 'walk' },
      { pos: new THREE.Vector3(-7.6, 0, -11.2), act: 'sit', face: Math.PI * 0.75, dwell: 14 },
      { pos: new THREE.Vector3(-6.2, 0, -9.4), act: 'walk' },
      { pos: new THREE.Vector3(-9.6, 0, -9.8), act: 'walk' },
      { pos: new THREE.Vector3(-13.8, 0, 0.6), act: 'walk' },
      { pos: new THREE.Vector3(-16.2, 0, 1.4), act: 'walk' },
      { pos: new THREE.Vector3(-8.2, 0, 1.5), act: 'walk', bridge: true },
      { pos: new THREE.Vector3(-5.6, 0, 0.62), act: 'sit', face: 0.1, dwell: 18, bench: true },
      { pos: new THREE.Vector3(-8.2, 0, 1.5), act: 'walk', bridge: true },
      { pos: new THREE.Vector3(-16.2, 0, 1.4), act: 'walk' },
      { pos: new THREE.Vector3(-13.8, 0, 0.6), act: 'walk' },
      { pos: new THREE.Vector3(-9.6, 0, -9.8), act: 'walk' }
    ];
    people.push({ person: makePerson({ cloth: 0xb5563f, pants: 0x6a5a4a, hair: 0x2c2620, book: 0x8a5a34 }), route: readerRoute, loop: true, speed: 0.9, phase: 0.2 });
    /* 写生者：画架前 */
    const ez = G.world.easelSpot;
    people.push({
      person: makePerson({ cloth: 0x5a7263, pants: 0x4a4a56, hair: 0x6a5a4a, palette: true }),
      route: [
        { pos: new THREE.Vector3(ez.x, 0, ez.z), act: 'paint', face: ez.face, dwell: 16 },
        { pos: new THREE.Vector3(ez.x - 0.6, 0, ez.z + 1.2), act: 'stand', face: ez.face - 0.5, dwell: 4 },
        { pos: new THREE.Vector3(ez.x, 0, ez.z), act: 'paint', face: ez.face, dwell: 14 },
        { pos: new THREE.Vector3(ez.x + 0.4, 0, ez.z - 1.0), act: 'stand', face: ez.face + 0.6, dwell: 4 }
      ],
      loop: true, speed: 0.7, phase: 0.5
    });
    /* 园艺人：花圃间 */
    people.push({
      person: makePerson({ cloth: 0xc2a45a, pants: 0x5a6a4a, hair: 0x8a7a6a, hat: 0xd8c9a8 }),
      route: [
        { pos: new THREE.Vector3(10.8, 0, 6.2), act: 'tend', face: 0, dwell: 10 },
        { pos: new THREE.Vector3(11.6, 0, 8.8), act: 'walk' },
        { pos: new THREE.Vector3(12.2, 0, 9.6), act: 'tend', face: Math.PI, dwell: 9 },
        { pos: new THREE.Vector3(11.6, 0, 8.8), act: 'walk' },
        { pos: new THREE.Vector3(9.6, 0, 6.6), act: 'walk' },
        { pos: new THREE.Vector3(10.8, 0, 6.2), act: 'stand', face: 0.6, dwell: 3 }
      ],
      loop: true, speed: 0.8, phase: 0.8
    });
  }

  function groundYAt(x, z) { return G.world.groundY(x, z); }

  function tickPeople(dt, S) {
    for (const p of people) {
      const P = p.person, T = P.target;
      /* 路线推进 */
      const seg = p.route[p.seg || 0];
      if (!p.pos) { p.pos = seg.pos.clone(); p.pos.y = groundYAt(p.pos.x, p.pos.z); p.seg = 0; p.timer = 0; p.mode = seg.act; }
      if (p.mode === 'walk') {
        const to = seg.pos;
        const dx = to.x - p.pos.x, dz = to.z - p.pos.z;
        const dist = Math.hypot(dx, dz);
        const spd = p.speed * (1 - 0.25 * S.winter);
        if (dist < 0.12) {
          p.mode = seg.act;
          p.timer = 0;
          if (seg.act === 'walk') { p.seg = (p.seg + 1) % p.route.length; p.mode = p.route[p.seg].act; }
          else { T.legSwing = 0; T.armSwing = 0; }
        } else {
          p.pos.x += dx / dist * spd * dt;
          p.pos.z += dz / dist * spd * dt;
          const face = Math.atan2(dx, dz);
          p.face = p.face == null ? face : p.face + K.wrapDelta(face - p.face) * Math.min(1, dt * 6);
          const wph = p.wph = (p.wph || 0) + dt * spd * 3.4;
          T.legSwing = Math.sin(wph) * 0.55;
          T.armSwing = Math.sin(wph) * 0.4;
          T.sit = 0; T.bend = 0; T.armUp = 0;
        }
      } else {
        p.timer += dt;
        const ease = Math.min(1, dt * 5);
        if (seg.act === 'sit') {
          p.pos.x = seg.pos.x; p.pos.z = seg.pos.z;
          p.face = p.face == null ? seg.face : p.face + K.wrapDelta(seg.face - p.face) * ease;
          T.sit = 1; T.legSwing = 0; T.armSwing = 0; T.bend = 0;
          T.armUp = 0.55; /* 持书 */
        } else if (seg.act === 'tend') {
          p.face = p.face == null ? seg.face : p.face + K.wrapDelta(seg.face - p.face) * ease;
          T.bend = 0.5 + Math.sin(p.timer * 1.4) * 0.14;
          T.sit = 0; T.legSwing = 0; T.armSwing = 0; T.armUp = 0.2;
        } else if (seg.act === 'paint') {
          p.face = p.face == null ? seg.face : p.face + K.wrapDelta(seg.face - p.face) * ease;
          T.armUp = 0.95 + Math.sin(p.timer * 2.1) * 0.12;
          T.sit = 0; T.bend = 0.08;
        } else { /* stand */
          p.face = p.face == null ? seg.face : p.face + K.wrapDelta(seg.face - p.face) * ease;
          T.sit = 0; T.bend = 0; T.armUp = 0; T.legSwing = 0; T.armSwing = 0;
        }
        if (p.timer >= (seg.dwell || 3)) {
          p.seg = (p.seg + 1) % p.route.length;
          p.mode = p.route[p.seg].act;
          p.timer = 0;
        }
      }
      /* 姿态缓动 */
      const pose = P.pose, k = Math.min(1, dt * 5);
      pose.legSwing += (T.legSwing - pose.legSwing) * k;
      pose.armSwing += (T.armSwing - pose.armSwing) * k;
      pose.sit += (T.sit - pose.sit) * k;
      pose.bend += (T.bend - pose.bend) * k;
      pose.armUp += (T.armUp - pose.armUp) * k;
      /* 应用 */
      const g = P.grp;
      const gy = groundYAt(p.pos.x, p.pos.z);
      g.position.set(p.pos.x, gy + pose.sit * 0.42, p.pos.z);
      g.rotation.y = p.face || 0;
      const pr = P.parts;
      pr.lLeg.rotation.x = pose.legSwing * (1 - pose.sit) - pose.sit * 1.45;
      pr.rLeg.rotation.x = -pose.legSwing * (1 - pose.sit) - pose.sit * 1.45;
      pr.lArm.rotation.x = -pose.armSwing - pose.armUp * 1.1 - pose.sit * 0.35;
      pr.rArm.rotation.x = pose.armSwing - pose.armUp * 1.1 - pose.sit * 0.35;
      pr.torso.rotation.x = pose.bend;
    }
  }

  /* ---------- 小船 ---------- */
  let boat, boatPos, boatRoute, boatT = 0;
  function buildBoat() {
    const b = K.builder();
    b.box(0, 0.1, 0, 1.5, 0.24, 2.7, 0x9a6a48, { jitter: 0.06 });
    b.box(-0.68, 0.2, 0, 0.14, 0.3, 2.7, 0x8a5a3e, { jitter: 0.05 });
    b.box(0.68, 0.2, 0, 0.14, 0.3, 2.7, 0x8a5a3e, { jitter: 0.05 });
    b.box(0, 0.24, -1.32, 1.4, 0.3, 0.16, 0x8a5a3e, { jitter: 0.05 });
    b.box(0, 0.24, 1.32, 1.4, 0.3, 0.16, 0x8a5a3e, { jitter: 0.05 });
    b.box(0, 0.26, 0.3, 1.3, 0.08, 0.4, 0xa97b52, { jitter: 0.04 });
    const oar = K.builder();
    oar.box(0, 0, 0, 0.08, 0.06, 1.5, 0xa97b52, { jitter: 0.04 });
    oar.box(0, 0, -0.85, 0.16, 0.04, 0.4, 0x8a5a3e, { jitter: 0.04 });
    boat = { grp: new THREE.Group(), oarL: new THREE.Mesh(oar.build(), new THREE.MeshLambertMaterial({ vertexColors: true })), oarR: new THREE.Mesh(oar.build(), new THREE.MeshLambertMaterial({ vertexColors: true })) };
    boat.hull = new THREE.Mesh(b.build(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    boat.hull.castShadow = true;
    boat.grp.add(boat.hull);
    boat.oarL.position.set(-0.5, 0.3, 0.2); boat.oarL.rotation.z = 0.5;
    boat.oarR.position.set(0.5, 0.3, -0.2); boat.oarR.rotation.z = -0.5;
    boat.grp.add(boat.oarL, boat.oarR);
    G.scene.add(boat.grp);
    boatRoute = [[2.8, 4.2], [0.5, 6.5], [-3.5, 7.0], [-8.0, 5.5], [-10.5, 2.0], [-9.5, -2.0], [-5.5, -4.5], [-1.0, -4.0], [2.5, -1.5]];
    boatPos = new THREE.Vector3(2.8, 0, 4.2);
  }
  function tickBoat(dt, S, time) {
    const go = S.boatGo;
    const target = go > 0.5 ? boatRoute[boat.idx || 0] : boatRoute[0];
    const dx = target[0] - boatPos.x, dz = target[1] - boatPos.z;
    const dist = Math.hypot(dx, dz);
    const spd = 0.65;
    if (dist > 0.25) {
      const mv = Math.min(dist, spd * dt * (0.4 + 0.6 * go));
      boatPos.x += dx / dist * mv; boatPos.z += dz / dist * mv;
      const face = Math.atan2(dx, dz);
      boat.yaw = boat.yaw == null ? face : boat.yaw + K.wrapDelta(face - boat.yaw) * Math.min(1, dt * 1.2);
    } else if (go > 0.5) {
      boat.idx = ((boat.idx || 0) + 1) % boatRoute.length;
    }
    const bobA = 0.05 * (1 - S.ice * 0.9);
    boat.grp.position.set(boatPos.x, -0.18 + Math.sin(time * 1.1) * bobA, boatPos.z);
    boat.grp.rotation.set(Math.sin(time * 0.9) * bobA * 0.6, boat.yaw || 0, Math.cos(time * 0.7) * bobA * 0.5);
    const rowing = go > 0.5 && dist > 0.4;
    boat.oarL.rotation.x = rowing ? Math.sin(time * 2.2) * 0.35 : 0.9;
    boat.oarR.rotation.x = rowing ? Math.sin(time * 2.2 + 3.1) * 0.35 : 0.9;
    boat.oarL.visible = boat.oarR.visible = true;
  }

  /* ---------- 候鸟 / 蝴蝶 ---------- */
  const birds = [], butterflies = [];
  let birdMat, birdGroup;
  function buildCritters() {
    birdGroup = new THREE.Group();
    birdMat = new THREE.MeshLambertMaterial({ color: 0x6a6a72, transparent: true, opacity: 0 });
    for (let i = 0; i < 5; i++) {
      const b = K.builder();
      b.box(0, 0, 0, 0.34, 0.14, 0.5, 0x6a6a72, { jitter: 0.04 });
      const wing = K.builder();
      wing.box(0.3, 0.02, 0, 0.6, 0.03, 0.26, 0x7a7a82, { jitter: 0.04 });
      const g = new THREE.Group();
      g.add(new THREE.Mesh(b.build(), birdMat));
      const wl = new THREE.Mesh(wing.build(), birdMat); wl.position.set(-0.05, 0.06, 0);
      const wr = new THREE.Mesh(wing.build(), birdMat); wr.position.set(0.05, 0.06, 0); wr.scale.x = -1;
      g.add(wl, wr);
      birdGroup.add(g);
      birds.push({ g, wl, wr, off: i * 0.06, slot: i });
    }
    G.scene.add(birdGroup);
    /* 蝴蝶 */
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      const mat = new THREE.MeshLambertMaterial({ color: [0xd98ac0, 0xe0b23e, 0x88a8d8][i % 3], side: THREE.DoubleSide });
      const body = (() => { const bb = K.builder(); bb.box(0, 0, 0, 0.07, 0.07, 0.26, 0x4a4038, { jitter: 0 }); return new THREE.Mesh(bb.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); })();
      g.add(body);
      const wgeo = new THREE.PlaneGeometry(0.3, 0.2);
      const wl = new THREE.Mesh(wgeo, mat); wl.position.x = -0.16; wl.rotation.y = Math.PI / 2;
      const wr = new THREE.Mesh(wgeo, mat); wr.position.x = 0.16; wr.rotation.y = -Math.PI / 2;
      g.add(wl, wr);
      g.visible = false;
      G.scene.add(g);
      butterflies.push({ g, wl, wr, seed: i * 1.7, anchor: i % 3 });
    }
  }

  const FLOWER_ANCHORS = [[10.8, 7.4], [4.8, 6.8], [-10.2, 4.8]];
  function tickCritters(dt, S, time) {
    /* 候鸟：春去春回 */
    const birdAmt = Math.max(S.birdsS, S.birdsA);
    birdMat.opacity = birdAmt;
    birdGroup.visible = birdAmt > 0.02;
    if (birdGroup.visible) {
      for (const b of birds) {
        const u = (time * 0.055 + b.off) % 1;
        const x = -52 + u * 104;
        const y = 13.5 + Math.sin(u * Math.PI) * 2.5 + Math.sin(time * 1.3 + b.slot) * 0.2;
        const z = -14 + b.slot * 2.2 - Math.abs(b.slot - 2) * 0.8 + Math.sin(u * 3.1) * 1.2;
        b.g.position.set(x, y, z);
        b.g.rotation.y = -Math.PI / 2;
        const flap = Math.sin(time * 7 + b.slot * 1.3) * 0.55;
        b.wl.rotation.x = flap; b.wr.rotation.x = -flap;
      }
    }
    /* 蝴蝶 */
    const bfAmt = S.butterfly;
    for (const bf of butterflies) {
      const vis = bfAmt > 0.03;
      bf.g.visible = vis;
      if (!vis) continue;
      const a = FLOWER_ANCHORS[bf.anchor];
      const wx = a[0] + Math.sin(time * 0.35 + bf.seed) * 2.4 + Math.sin(time * 0.9 + bf.seed * 2.0) * 0.7;
      const wz = a[1] + Math.cos(time * 0.28 + bf.seed * 1.3) * 2.2 + Math.cos(time * 0.7 + bf.seed) * 0.6;
      const wy = groundYAt(wx, wz) + 0.9 + Math.sin(time * 1.7 + bf.seed) * 0.35;
      bf.g.position.set(wx, wy, wz);
      bf.g.rotation.y = Math.atan2(Math.cos(time * 0.35 + bf.seed), -Math.sin(time * 0.28 + bf.seed * 1.3)) + Math.PI / 2;
      bf.g.scale.setScalar(Math.min(1, bfAmt * 1.6));
      const flap = Math.sin(time * 16 + bf.seed * 5) * 0.9;
      bf.wl.rotation.z = flap; bf.wr.rotation.z = -flap;
    }
  }

  /* ---------- 季节着色 ---------- */
  const _c = new THREE.Color(), _c2 = new THREE.Color();
  const SPAL = SPECIES.map(sp => ({
    spring: K.col(sp.leafS), summer: K.col(sp.leaf), autumn: K.col(sp.leafA)
  }));
  const SNOWLEAF = K.col(0xdfe8ee), SNOWGRASS = K.col(0xeef3f8);
  const gSpring = K.col(0x9ccf6d), gSummer = K.col(0x63a658), gAutumn = K.col(0xc2a45a), gWinter = K.col(0xb0a88f);
  function updateVegetation(t, S) {
    /* 叶：春芽 → 盛夏 → 按叶变色 → 脱落；松树常绿染雪 */
    const arr = leafMesh.geometry.attributes.aData.array;
    const cols = leafMesh.instanceColor.array;
    for (let k = 0; k < leaves.length; k++) {
      const lf = leaves[k];
      const pal = SPAL[lf.sp];
      let scale;
      if (SPECIES[lf.sp].pine) {
        scale = 1;
        K.mixCol(_c, pal.summer, SNOWLEAF, S.snowGround * 0.65);
      } else {
        const win = G.season.leafWin(t, lf.j);
        const drop = G.season.leafDrop(t, lf.j2);
        scale = win * (1 - drop * 0.96);
        const autumn = G.season.leafAutumn(t, lf.j2, lf.sp * 0.13);
        K.mixCol(_c, pal.summer, pal.autumn, autumn);
        if (S.springTint > 0.01) K.mixCol(_c, _c, pal.spring, S.springTint * (1 - autumn) * 0.85);
      }
      arr[k * 4] = Math.max(scale, 0.001);
      const v = lf.tint;
      cols[k * 3] = _c.r * v; cols[k * 3 + 1] = _c.g * v; cols[k * 3 + 2] = _c.b * v;
    }
    leafMesh.geometry.attributes.aData.needsUpdate = true;
    leafMesh.instanceColor.needsUpdate = true;
    /* 樱花团 */
    const barr = blossomMesh.geometry.attributes.aData.array;
    for (let k = 0; k < blossoms.length; k++) {
      barr[k * 4] = Math.max(G.season.blossom(t, blossoms[k].j), 0.001);
    }
    blossomMesh.geometry.attributes.aData.needsUpdate = true;
    /* 草 */
    const garr = grassMesh.geometry.attributes.aData.array;
    const gcols = grassMesh.instanceColor.array;
    for (let k = 0; k < grass.length; k++) {
      const g = grass[k];
      const grow = S.grassGrow * (0.65 + 0.35 * g.j) * (1 - S.snowGround * 0.75);
      garr[k * 4] = Math.max(0.12 * g.s + 0.88 * grow * g.s, 0.06);
      K.mixCol(_c, gWinter, gAutumn, S.grassDry * 0.8);
      K.mixCol(_c, _c, gSummer, S.grassGrow * 0.9 * (1 - S.grassDry));
      if (S.springTint > 0.01) K.mixCol(_c, _c, gSpring, S.springTint * 0.6);
      if (S.snowGround > 0.01) K.mixCol(_c, _c, SNOWGRASS, S.snowGround * 0.85);
      const v = 0.88 + 0.24 * g.j;
      gcols[k * 3] = _c.r * v; gcols[k * 3 + 1] = _c.g * v; gcols[k * 3 + 2] = _c.b * v;
    }
    grassMesh.geometry.attributes.aData.needsUpdate = true;
    grassMesh.instanceColor.needsUpdate = true;
    /* 花 */
    const fwin = [S.flowers.tulip, S.flowers.daisy, S.flowers.hydrangea, S.flowers.snowdrop];
    const sarr = L.flowerStemData, harr = flowerHeadData;
    for (let k = 0; k < flowers.length; k++) {
      const f = flowers[k];
      const w = fwin[f.kind];
      const open = w * (0.55 + 0.45 * K.hash1(k * 3.1 + f.j * 10, 61));
      sarr[k * 4] = Math.max(0.15 * f.s + 0.85 * f.s * S.grassGrow * 0.9, 0.1);
      harr[k * 4] = Math.max(open * f.s, 0.001);
    }
    flowerMesh.geometry.attributes.aData.needsUpdate = true;
    flowerHeadMesh.geometry.attributes.aData.needsUpdate = true;
    /* 睡莲 */
    const larr = lilyData;
    for (let k = 0; k < lilies.length; k++) {
      const l = lilies[k];
      let sc = S.flowers.lily * (0.75 + 0.25 * l.j);
      if (l.has) sc *= 1.15;
      larr[k * 4] = Math.max(Math.min(sc, 1.1), 0.001);
    }
    lilyMesh.geometry.attributes.aData.needsUpdate = true;
  }

  L.updateSeason = function (t, S) { updateVegetation(t, S); };
  L.tick = function (dt, S, time) {
    tickPeople(dt, S);
    tickBoat(dt, S, time);
    tickCritters(dt, S, time);
  };

  L.init = function () {
    planVegetation();
    buildVegetation();
    planPeople();
    buildBoat();
    buildCritters();
  };

  return L;
})();
