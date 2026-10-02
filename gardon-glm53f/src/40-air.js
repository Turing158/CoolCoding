'use strict';
/* 湖畔花园的四季来信 · 大气：昼夜天光、云雨雪雾、花瓣萤火与灯晕
   粒子全部为预分配实例池，运动在顶点着色器内完成，CPU 零逐粒更新。 */
G.air = (function () {
  const K = G.kit;
  const TAU = Math.PI * 2;
  const A = {};

  let dome, domeU, starMat, cloudMat, clouds = [];
  let hemi, sunL, moonL, amb, fill;
  const glows = [], steams = [];
  let fog;
  A.horizon = K.col(0xd8e8ea);
  A.nightF = 0;

  /* ---------- 天空 ---------- */
  function buildSky() {
    domeU = {
      uTop: { value: K.col(0x9fc3dc) }, uHorizon: { value: K.col(0xd8e8ea) },
      uSunDir: { value: new THREE.Vector3(0.5, 0.8, 0.2) }, uSunCol: { value: K.col(0xfff2dd) },
      uSunI: { value: 1 }, uMoonDir: { value: new THREE.Vector3(-0.4, 0.6, -0.3) }, uMoonI: { value: 0 }
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: domeU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: `
        varying vec3 vDir;
        void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 uTop, uHorizon, uSunCol, uSunDir, uMoonDir;
        uniform float uSunI, uMoonI;
        varying vec3 vDir;
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uTop, pow(smoothstep(0.0, 0.5, h), 0.75));
          float sdot = max(dot(d, uSunDir), 0.0);
          col += uSunCol * (pow(sdot, 700.0)*1.3 + pow(sdot, 22.0)*0.22) * uSunI;
          float mdot = max(dot(d, uMoonDir), 0.0);
          col += vec3(0.86,0.90,1.0) * pow(mdot, 1100.0) * 1.0 * uMoonI;
          col += vec3(0.45,0.55,0.75) * pow(mdot, 46.0) * 0.12 * uMoonI;
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    dome = new THREE.Mesh(new THREE.SphereGeometry(120, 40, 20), mat);
    G.scene.add(dome);
    A.sunDirNow = domeU.uSunDir.value;
    A.sunColNow = K.col(0xfff2dd);
    /* 星星 */
    const rand = K.rng(777);
    const n = 340, pp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rand() * TAU, e = Math.asin(rand() * 0.95 + 0.05);
      pp[i * 3] = Math.cos(a) * Math.cos(e) * 112;
      pp[i * 3 + 1] = Math.sin(e) * 112;
      pp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 112;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    starMat = new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
    G.scene.add(new THREE.Points(sg, starMat));
  }

  /* ---------- 光照 ---------- */
  function buildLights() {
    hemi = new THREE.HemisphereLight(0xcfe0ea, 0x9a9a80, 0.75);
    G.scene.add(hemi);
    amb = new THREE.AmbientLight(0xfff0e0, 0.22);
    G.scene.add(amb);
    sunL = new THREE.DirectionalLight(0xfff2dd, 2.2);
    sunL.castShadow = true;
    sunL.shadow.mapSize.set(2048, 2048);
    const sc = sunL.shadow.camera;
    sc.left = -28; sc.right = 28; sc.top = 28; sc.bottom = -28; sc.near = 8; sc.far = 95;
    sunL.shadow.bias = -0.0004;
    sunL.shadow.normalBias = 0.02;
    G.scene.add(sunL);
    G.scene.add(sunL.target);
    moonL = new THREE.DirectionalLight(0x8fa3c8, 0);
    G.scene.add(moonL);
    fill = new THREE.DirectionalLight(0xffe8d0, 0.5);
    fill.position.set(-14, 18, 20);
    G.scene.add(fill);
    fog = new THREE.FogExp2(0xd8e8ea, 0.012);
    G.scene.fog = fog;
  }

  /* ---------- 云 ---------- */
  function buildClouds() {
    cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
    const rand = K.rng(4242);
    for (let c = 0; c < 5; c++) {
      const b = K.builder();
      const s = 0.8 + rand() * 0.7;
      const puff = (dx, dy, dz, sx, sy, sz) => b.box(dx, dy, dz, sx * s, sy * s, sz * s, 0xffffff, { jitter: 0.05, seed: c * 17 + dx });
      puff(0, 0, 0, 3.4, 1.1, 1.8);
      for (let k = 0; k < 7; k++) {
        puff((rand() - 0.5) * 6, (rand() - 0.3) * 0.9, (rand() - 0.5) * 2.6, 1.2 + rand() * 1.8, 0.8 + rand() * 0.8, 1.0 + rand() * 1.2);
      }
      const m = new THREE.Mesh(b.build(), cloudMat);
      m.position.set((rand() - 0.5) * 70, 10.5 + rand() * 3.5, (rand() - 0.5) * 50);
      m.userData.spd = 0.25 + rand() * 0.35;
      G.scene.add(m);
      clouds.push(m);
    }
  }

  /* ---------- 粒子基座 ---------- */
  function particleMesh(count, geoSize, frag, vert, uniforms, opts) {
    opts = opts || {};
    const geo = new THREE.PlaneGeometry(geoSize[0], geoSize[1]);
    const seeds = new Float32Array(count * 4);
    const rand = K.rng(opts.seed || 1234);
    for (let i = 0; i < count * 4; i++) seeds[i] = rand();
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: false,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: vert, fragmentShader: frag
    });
    const m = new THREE.Mesh(geo, mat);
    m.frustumCulled = false;
    m.renderOrder = opts.order || 6;
    G.scene.add(m);
    return { mesh: m, seeds, uniforms };
  }

  const NOISE_GLSL = `
    float phash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float pnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
      return mix(mix(phash(i),phash(i+vec2(1,0)),f.x), mix(phash(i+vec2(0,1)),phash(i+vec2(1,1)),f.x), f.y); }`;

  let petals, rainP, snowP, leavesP, fireflies, mistP;

  function buildParticles() {
    /* 花瓣（樱花吹雪，wind 吹向湖面）；uCan 固定 8 项，不足补零 */
    const pad8 = arr => {
      const out = arr.slice(0, 8);
      while (out.length < 8) out.push(new THREE.Vector4(0, -999, 0, 0));
      return out;
    };
    const cherryCan = G.life.canopies.filter(c => c.sp === 0).slice(0, 8);
    const canArr = pad8(cherryCan.map(c => new THREE.Vector4(c.x, c.y, c.z, 0)));
    petals = particleMesh(240, [0.2, 0.16], `
      uniform vec3 uColA, uColB;
      varying float vA; varying vec3 vC;
      void main(){
        gl_FragColor = vec4(vC, vA);
      }`, `
      attribute vec4 aSeed;
      uniform float uTime, uRate, uWind;
      uniform vec4 uCan[8];
      varying float vA; varying vec3 vC;
      uniform vec3 uColA2, uColB2;
      void main(){
        int ci = int(aSeed.x * 7.999);
        vec4 can = uCan[ci];
        float ph = fract(aSeed.y + uTime * (0.045 + aSeed.z * 0.02));
        vec3 p;
        p.x = can.x + (aSeed.z - 0.5) * 4.0;
        p.z = can.z + (fract(aSeed.y * 7.31) - 0.5) * 4.0;
        float fall = ph * ph;
        p.y = can.y + 0.4 - fall * 4.8;
        p.x += sin(uTime * 1.3 + aSeed.y * 40.0) * 0.55 + uWind * ph * ph * 3.0;
        p.z += cos(uTime * 1.05 + aSeed.y * 23.0) * 0.45;
        float gate = step(aSeed.w, uRate);
        vA = gate * smoothstep(0.0, 0.06, ph) * (1.0 - smoothstep(0.82, 1.0, ph)) * smoothstep(-0.30, -0.24, p.y) * 0.9;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float ang = uTime * (1.2 + aSeed.z * 1.6) + aSeed.y * 6.28;
        float cs = cos(ang), sn = sin(ang);
        mv.xy += mat2(cs, -sn, sn, cs) * position.xy;
        gl_Position = projectionMatrix * mv;
        vC = mix(uColA2, uColB2, fract(aSeed.y * 13.7));
      }`, {
      uTime: { value: 0 }, uRate: { value: 0 }, uWind: { value: 0.4 },
      uCan: { value: canArr }, uColA2: { value: K.col(0xf7cdd8) }, uColB2: { value: K.col(0xf2b3c4) }
    }, { seed: 31, order: 6 });

    /* 落叶（秋，各树种） */
    const fallCan = G.life.canopies.filter(c => c.sp !== 3).slice(0, 8);
    const canArr2 = pad8(fallCan.map(c => new THREE.Vector4(c.x, c.y, c.z, c.sp)));
    leavesP = particleMesh(180, [0.17, 0.14], `
      varying float vA; varying vec3 vC;
      uniform vec3 uP0, uP1, uP2;
      void main(){
        gl_FragColor = vec4(vC, vA);
      }`, `
      attribute vec4 aSeed;
      uniform float uTime, uRate, uWind;
      uniform vec4 uCan[8];
      uniform vec3 uP0, uP1, uP2;
      varying float vA; varying vec3 vC;
      void main(){
        int ci = int(aSeed.x * 7.999);
        vec4 can = uCan[ci];
        float ph = fract(aSeed.y + uTime * (0.05 + aSeed.z * 0.022));
        vec3 p;
        p.x = can.x + (aSeed.z - 0.5) * 4.4;
        p.z = can.z + (fract(aSeed.y * 9.13) - 0.5) * 4.4;
        p.y = can.y + 0.3 - ph * ph * 5.0;
        p.x += sin(uTime * 1.1 + aSeed.y * 50.0) * 0.7 + uWind * ph * 2.6;
        p.z += cos(uTime * 0.9 + aSeed.y * 31.0) * 0.6;
        float gate = step(aSeed.w, uRate);
        vA = gate * smoothstep(0.0, 0.05, ph) * (1.0 - smoothstep(0.9, 1.0, ph)) * smoothstep(0.4, 0.7, p.y) * 0.95;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float ang = uTime * (1.8 + aSeed.z * 2.4) + aSeed.y * 6.28;
        float cs = cos(ang), sn = sin(ang);
        mv.xy += mat2(cs, -sn, sn, cs) * position.xy * (1.0 + 0.5 * sin(uTime * 3.0 + aSeed.y * 20.0));
        gl_Position = projectionMatrix * mv;
        int sp = int(can.w + 0.5);
        vC = sp == 0 ? uP0 : (sp == 1 ? uP1 : uP2);
      }`, {
      uTime: { value: 0 }, uRate: { value: 0 }, uWind: { value: 0.4 },
      uCan: { value: canArr2 },
      uP0: { value: K.col(0xd9925a) }, uP1: { value: K.col(0xc86432) }, uP2: { value: K.col(0xe0b23e) }
    }, { seed: 41, order: 6 });

    /* 雨 */
    rainP = particleMesh(520, [0.045, 0.62], `
      varying float vA;
      void main(){ gl_FragColor = vec4(0.72, 0.78, 0.85, vA); }`, `
      attribute vec4 aSeed;
      uniform float uTime, uRain, uWindX;
      varying float vA;
      void main(){
        vec3 p;
        p.x = (fract(aSeed.x * 61.7) * 2.0 - 1.0) * 25.0;
        p.z = (fract(aSeed.y * 47.3) * 2.0 - 1.0) * 21.0;
        float sp = 13.0 + aSeed.z * 9.0;
        float fall = fract(aSeed.y * 3.7 + uTime / sp * 3.0);
        p.y = 12.5 - fall * 13.6;
        p.x += (12.5 - p.y) * 0.16 * uWindX;
        float gate = step(aSeed.w, uRain);
        vA = gate * 0.38 * smoothstep(0.0, 0.03, fall) * (1.0 - smoothstep(0.94, 1.0, fall));
        float ang = aSeed.z * 6.28;
        float cs = cos(ang), sn = sin(ang);
        vec3 off = vec3(position.x * cs, position.y, -position.x * sn);
        vec4 mv = modelViewMatrix * vec4(p + off, 1.0);
        gl_Position = projectionMatrix * mv;
      }`, {
      uTime: { value: 0 }, uRain: { value: 0 }, uWindX: { value: 0.4 }
    }, { seed: 51, order: 7 });

    /* 雪 */
    snowP = particleMesh(700, [0.1, 0.1], `
      varying float vA;
      void main(){ gl_FragColor = vec4(0.96, 0.97, 1.0, vA); }`, `
      attribute vec4 aSeed;
      uniform float uTime, uSnow;
      varying float vA;
      void main(){
        vec3 p;
        p.x = (fract(aSeed.x * 71.3) * 2.0 - 1.0) * 26.0;
        p.z = (fract(aSeed.y * 37.9) * 2.0 - 1.0) * 22.0;
        float sp = 1.1 + aSeed.z * 0.9;
        float fall = fract(aSeed.y * 5.1 + uTime / sp * 0.28);
        p.y = 11.5 - fall * 12.6;
        p.x += sin(uTime * 0.7 + aSeed.y * 40.0 + p.y * 0.4) * 0.9;
        p.z += cos(uTime * 0.55 + aSeed.x * 30.0 + p.y * 0.3) * 0.7;
        float gate = step(aSeed.w, uSnow);
        vA = gate * 0.85 * smoothstep(0.0, 0.05, fall) * (1.0 - smoothstep(0.93, 1.0, fall)) * smoothstep(-1.0, 0.3, p.y);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        mv.xy += position.xy * (0.7 + 0.6 * aSeed.z);
        gl_Position = projectionMatrix * mv;
      }`, {
      uTime: { value: 0 }, uSnow: { value: 0 }
    }, { seed: 61, order: 7 });

    /* 萤火虫 */
    fireflies = particleMesh(64, [0.22, 0.22], `
      varying float vA;
      void main(){ gl_FragColor = vec4(0.82, 0.95, 0.55, vA); }`, `
      attribute vec4 aSeed;
      uniform float uTime, uFire;
      varying float vA;
      void main(){
        vec3 a = vec3(-12.0 + aSeed.x * 14.0, 0.0, -2.0 + aSeed.z * 10.0);
        vec3 p;
        p.x = a.x + sin(uTime * 0.5 + aSeed.y * 40.0) * 2.2 + sin(uTime * 1.7 + aSeed.x * 30.0) * 0.4;
        p.z = a.z + cos(uTime * 0.42 + aSeed.x * 35.0) * 2.0 + cos(uTime * 1.3 + aSeed.y * 20.0) * 0.4;
        p.y = 0.9 + sin(uTime * 0.8 + aSeed.y * 50.0) * 0.5;
        float pulse = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(uTime * 2.4 + aSeed.y * 80.0), 2.0);
        float gate = step(aSeed.w, uFire);
        vA = gate * pulse;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        mv.xy += position.xy;
        gl_Position = projectionMatrix * mv;
      }`, {
      uTime: { value: 0 }, uFire: { value: 0 }
    }, { seed: 71, order: 8, additive: true });

    /* 晨雾 sheets */
    const mistU = { uTime: { value: 0 }, uMist: { value: 0 } };
    const mgeo = new THREE.PlaneGeometry(30, 8);
    mgeo.rotateX(-Math.PI / 2);
    const mmat = new THREE.ShaderMaterial({
      uniforms: mistU, transparent: true, depthWrite: false,
      vertexShader: `
        varying vec2 vP;
        void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime, uMist;
        varying vec2 vP;
        ${NOISE_GLSL}
        void main(){
          float n = pnoise(vP * 0.10 + vec2(uTime * 0.045, uTime * 0.02));
          float edge = smoothstep(14.0, 6.0, abs(vP.x)) * smoothstep(4.0, 1.6, abs(vP.y));
          float a = uMist * (0.25 + 0.75 * n) * edge * 0.34;
          gl_FragColor = vec4(0.93, 0.95, 0.96, a);
        }`
    });
    mistP = { meshes: [], uniforms: mistU };
    for (let k = 0; k < 7; k++) {
      const m = new THREE.Mesh(mgeo, mmat);
      m.position.set(-14 + (k % 4) * 9, 0.85 + (k % 3) * 0.35, -8 + (k % 5) * 5);
      m.renderOrder = 9;
      G.scene.add(m);
      mistP.meshes.push(m);
    }
  }

  /* ---------- 光晕 / 蒸汽 / 炊烟 ---------- */
  function buildGlows() {
    const tex = K.softDisc(128, 'rgba(255,214,150,0.95)', 'rgba(255,190,120,0.32)', 0.35);
    for (const g of G.world.glows) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.position.set(g.x, g.y, g.z);
      sp.scale.set(g.s, g.s, 1);
      sp.renderOrder = 10;
      G.scene.add(sp);
      glows.push({ sp, s: g.s, phase: K.hash1(g.x * 3.7 + g.z, 5) * TAU });
    }
  }
  function buildSteam() {
    const tex = K.softDisc(96, 'rgba(255,255,255,0.65)', 'rgba(255,255,255,0.22)', 0.4);
    for (const s of G.world.steamSpots) {
      for (let k = 0; k < 3; k++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false }));
        sp.renderOrder = 10;
        G.scene.add(sp);
        steams.push({ sp, base: s, off: k / 3, smoke: false, phase: K.hash1(k * 7.3 + s.x, 9) });
      }
    }
    /* 书屋炊烟（冬季） */
    const ch = G.world.chimneySpot;
    if (ch) for (let k = 0; k < 3; k++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: 0xc8ccd2 }));
      sp.renderOrder = 10;
      G.scene.add(sp);
      steams.push({ sp, base: ch, off: k / 3, smoke: true, phase: K.hash1(k * 3.1, 11) });
    }
  }

  /* ---------- 季节调色 ---------- */
  const TOPS = [0x9fc3dc, 0x9cc4e4, 0xa3bfcc, 0xa9b6c6].map(h => K.col(h));
  const HORZ = [0xd8e8ea, 0xd4e6ec, 0xe2dccc, 0xd8dde4].map(h => K.col(h));
  const NTOP = K.col(0x141c30), NHOR = K.col(0x232f4a), DUSK = K.col(0xf0b080);
  const _t = K.col(0), _h = K.col(0);

  function updateSeason(S) {
    K.blend4(_t, TOPS, S.w);
    K.blend4(_h, HORZ, S.w);
    A.seasonTop = _t.clone(); A.seasonHor = _h.clone();
    A.rainAmt = S.rain; A.snowAmt = S.snowFall;
    A.petalAmt = S.petalRate;
    A.fireflyAmt = S.firefly;
    A.mistAmt = S.mistSeason;
    A.fallLeafAmt = G.season.cwin(S.t, 0.545, 0.80, 0.06);
  }

  /* ---------- 每帧 ---------- */
  const _sun = K.col(0), _hs = K.col(0);
  const SUNHI = K.col(0xfff4e2), SUNLO = K.col(0xffab6e);
  function tick(dt, ambTime, simTime, dayInfo, S, weather) {
    const { el, ang, dayF, dusk, night, sunMax, rise, set } = dayInfo;
    const wK = weather;
    /* 太阳方向 */
    const sd = domeU.uSunDir.value;
    sd.set(Math.cos(ang), 0.10 + el * sunMax * 1.25, 0.35).normalize();
    /* 天色 */
    const top = A.seasonTop || TOPS[0], hor = A.seasonHor || HORZ[0];
    domeU.uTop.value.copy(NTOP).lerp(top, dayF);
    _h.copy(NHOR).lerp(hor, dayF);
    _h.lerp(DUSK, dusk * 0.28 * Math.max(dayF, 0.25));
    domeU.uHorizon.value.copy(_h);
    A.horizon.copy(_h);
    domeU.uSunI.value = dayF * (0.4 + 0.8 * el) + dusk * 0.35;
    domeU.uMoonI.value = night;
    domeU.uMoonDir.value.set(-Math.cos(ang) * 0.8, 0.62, -0.35).normalize();
    starMat.opacity = Math.pow(night, 1.6) * 0.9;
    /* 灯光 */
    K.mixCol(_sun, SUNLO, SUNHI, Math.min(1, el * 1.6));
    sunL.color.copy(_sun);
    sunL.intensity = dayF * 2.3 * (0.35 + 0.65 * el) + dusk * 0.5;
    sunL.position.copy(sd).multiplyScalar(46);
    sunL.target.position.set(0, 0, 0);
    moonL.intensity = night * 0.5;
    moonL.position.set(-Math.cos(ang) * 40, 30, -18);
    hemi.intensity = 0.28 + dayF * 0.55;
    K.mixCol(_hs, K.col(0x2c3a52), top, Math.max(dayF, 0.15));
    hemi.color.copy(_hs);
    amb.intensity = 0.16 + night * 0.14;
    fill.intensity = 0.34 + dayF * 0.28;
    A.nightF = night;
    A.sunColNow.copy(_sun).multiplyScalar(Math.min(1, dayF * 1.5 + 0.1));
    /* 雾：基线极淡；晨雾集中在清晨与深秋隆冬；雨雪略增 */
    fog.density = 0.005
      + 0.016 * A.mistAmt * (0.2 + 0.8 * (dayInfo.morning || 0))
      + A.rainAmt * 0.006 + A.snowAmt * 0.0025;
    fog.color.copy(_h);
    /* 云 */
    const rainI = A.rainAmt * Math.min(weather, 1.2);
    cloudMat.opacity = 0.7 + 0.25 * S.cloud;
    K.mixCol(_t, K.col(0xffffff), K.col(0x8d97a2), Math.min(1, rainI * 1.6 + S.cloud * 0.35));
    if (S.winter > 0.3) _t.lerp(K.col(0xcdd2da), (S.winter - 0.3) * 0.6);
    cloudMat.color.copy(_t);
    for (const c of clouds) {
      c.position.x += c.userData.spd * dt * (0.6 + 0.4 * weather);
      if (c.position.x > 58) c.position.x = -58;
      c.visible = S.cloud > 0.12 || rainI > 0.02;
    }
    /* 粒子（uTime 用模拟时间：暂停时雪花与花瓣一并停驻） */
    const U = (p) => p.uniforms;
    U(petals).uTime.value = simTime;
    U(petals).uRate.value = Math.min(1, A.petalAmt * 1.25);
    U(petals).uWind.value = 0.3 + 0.25 * weather;
    U(leavesP).uTime.value = simTime;
    U(leavesP).uRate.value = Math.min(1, A.fallLeafAmt * (0.5 + 0.5 * S.autumn) * 1.3);
    U(leavesP).uWind.value = 0.3 + 0.25 * weather;
    U(rainP).uTime.value = simTime;
    U(rainP).uRain.value = Math.min(1, A.rainAmt * weather);
    U(rainP).uWindX.value = 0.4 + 0.2 * weather;
    U(snowP).uTime.value = simTime;
    U(snowP).uSnow.value = Math.min(1, A.snowAmt * weather);
    U(fireflies).uTime.value = simTime;
    U(fireflies).uFire.value = A.fireflyAmt * night;
    mistP.uniforms.uTime.value = ambTime;
    mistP.uniforms.uMist.value = A.mistAmt * (dayInfo.morning || 0) * Math.min(weather, 1.2);
    /* 光晕与窗灯 */
    const lampOn = Math.min(1, Math.max(0, (night - 0.25) / 0.4)) + dusk * 0.3;
    G.world.emitMat.emissiveIntensity = 0.05 + lampOn * 1.5;
    for (const g of glows) {
      g.sp.material.opacity = Math.min(1, lampOn) * (0.42 + 0.10 * Math.sin(ambTime * 2.3 + g.phase));
    }
    /* 蒸汽与炊烟 */
    for (const s of steams) {
      const cyc = (ambTime * (s.smoke ? 0.14 : 0.3) + s.off + s.phase) % 1;
      const rise2 = cyc;
      s.sp.position.set(
        s.base.x + Math.sin(rise2 * 5 + s.phase * 9) * 0.22 * rise2,
        s.base.y + rise2 * (s.smoke ? 3.4 : 1.5),
        s.base.z + Math.cos(rise2 * 4 + s.phase * 7) * 0.18 * rise2
      );
      const sc = (s.smoke ? 0.7 : 0.34) * (0.5 + rise2 * 1.4) * s.base.s;
      s.sp.scale.set(sc, sc, 1);
      const bell = Math.sin(Math.PI * Math.min(1, rise2 * 1.15));
      s.sp.material.opacity = bell * (s.smoke ? Math.min(0.5, S.winter * 0.55) : 0.34) * (s.smoke ? 1 : Math.min(1, S.summer + 0.4));
    }
  }

  A.updateSeason = updateSeason;
  A.tick = tick;

  A.init = function () {
    buildSky();
    buildLights();
    buildClouds();
    buildParticles();
    buildGlows();
    buildSteam();
  };

  return A;
})();
