/* ==========================================================================
   海战道具：直升机 / 战斗机 / 残骸 / 探照灯
   ========================================================================== */
const props = { helis: [], jets: [], debris: [], searchlights: [] };

/* ---------------- 战术直升机 ---------------- */
function buildHeli(size, colorBody, colorTrim) {
  const g = new T.Group();
  const s = size;

  const hull = armor(g, new T.SphereGeometry(0.42, 14, 12), colorBody);
  hull.scale.set(1.65, 1.0, 1.0);
  place(hull, 0, 0, 0);

  const cockpit = armor(g, new T.SphereGeometry(0.30, 12, 10), 0x1d3a4a, {
    emissive: 0x2b7f9c, ei: 0.8, ol: false
  });
  cockpit.scale.set(1.15, 0.85, 0.92);
  place(cockpit, 0.42, 0.06, 0);

  const tailBoom = armor(g, new T.CylinderGeometry(0.07, 0.14, 1.30, 8), colorBody);
  place(tailBoom, -0.92, 0.06, 0, 0, 0, Math.PI / 2);

  const tailFin = armor(g, new T.BoxGeometry(0.20, 0.34, 0.05), colorTrim);
  place(tailFin, -1.50, 0.20, 0, 0, 0, 0.35);

  const tailRotor = new T.Group();
  tailRotor.position.set(-1.52, 0.16, 0.08);
  g.add(tailRotor);
  for (let i = 0; i < 2; i++) {
    const b = armor(tailRotor, new T.BoxGeometry(0.05, 0.34, 0.02), 0x9fb0c0, { ol: false });
    b.rotation.z = i * Math.PI / 2;
  }

  /* 主旋翼 */
  const rotor = new T.Group();
  rotor.position.set(0, 0.40, 0);
  g.add(rotor);

  const mast = armor(rotor, new T.CylinderGeometry(0.045, 0.06, 0.20, 8), 0x8794a4, { ol: false });
  place(mast, 0, -0.02, 0);

  for (let i = 0; i < 4; i++) {
    const blade = armor(rotor, new T.BoxGeometry(0.055, 0.018, 1.55), 0x27313d, { ol: false });
    blade.rotation.y = i * Math.PI / 2;
    blade.position.set(0, 0.08, 0);
    blade.rotation.z = 0;
    blade.translateZ(0.78);
  }

  /* 旋翼半透明残影 */
  const blur = new T.Mesh(
    new T.CircleGeometry(1.62, 28),
    new T.MeshBasicMaterial({
      color: 0xa8c6de, transparent: true, opacity: 0.1,
      blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false
    })
  );
  blur.rotation.x = -Math.PI / 2;
  blur.position.y = 0.06;
  rotor.add(blur);

  const blurRing = new T.Mesh(
    new T.RingGeometry(1.42, 1.66, 30),
    new T.MeshBasicMaterial({
      color: 0xd6ecff, transparent: true, opacity: 0.18,
      blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false
    })
  );
  blurRing.rotation.x = -Math.PI / 2;
  blurRing.position.y = 0.07;
  rotor.add(blurRing);

  /* 起落橇 */
  for (let i = -1; i <= 1; i += 2) {
    const skid = armor(g, new T.CylinderGeometry(0.03, 0.03, 1.0, 6), 0x55616f, { ol: false });
    place(skid, 0.05, -0.34, i * 0.30, 0, 0, Math.PI / 2);
    const strut = armor(g, new T.CylinderGeometry(0.025, 0.025, 0.34, 6), 0x55616f, { ol: false });
    place(strut, -0.2, -0.18, i * 0.26, 0, 0, -0.4);
  }

  /* 探照灯 */
  const lampGlow = glowSprite(0xfff2cc, 0.8, 0.95);
  lampGlow.position.set(0.72, -0.02, 0.10);
  g.add(lampGlow);

  const beamMat = new T.MeshBasicMaterial({
    color: 0xfff4d6, transparent: true, opacity: 0.13,
    blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false
  });
  const beamGeo = new T.ConeGeometry(1.5, 9.5, 20, 1, true);
  const beam = new T.Mesh(beamGeo, beamMat);
  beam.position.set(2.6, -4.9, 0.25);
  beam.rotation.z = -1.28;
  g.add(beam);

  const beamCore = new T.Mesh(
    new T.ConeGeometry(0.55, 9.0, 14, 1, true),
    new T.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.1,
      blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false
    })
  );
  beamCore.position.copy(beam.position);
  beamCore.rotation.copy(beam.rotation);
  g.add(beamCore);

  /* 航行灯 */
  const navA = glowSprite(0xff4a4a, 0.32, 0.9);
  navA.position.set(0.2, 0.06, 0.44);
  g.add(navA);
  const navB = glowSprite(0x59ff8a, 0.32, 0.9);
  navB.position.set(0.2, 0.06, -0.44);
  g.add(navB);

  g.scale.setScalar(s);
  g.userData.rotor = rotor;
  g.userData.tailRotor = tailRotor;
  g.userData.blur = blur;
  g.userData.beam = beam;
  g.userData.beamCore = beamCore;
  g.userData.navA = navA;
  g.userData.navB = navB;
  return g;
}

const heliSpecs = [
  { r: 9.4, y: 9.8, speed: 0.26, phase: 0.0, size: 0.58, col: 0x4c5b52, trim: 0xd9a13c },
  { r: 11.6, y: 10.9, speed: -0.19, phase: 2.1, size: 0.48, col: 0x3f4b5a, trim: 0xc84a3c },
  { r: 13.2, y: 8.9, speed: 0.15, phase: 4.0, size: 0.42, col: 0x53604f, trim: 0x9fb2c0 }
];

heliSpecs.forEach(function (sp, i) {
  const h = buildHeli(sp.size, sp.col, sp.trim);
  scene.add(h);
  props.helis.push({ obj: h, spec: sp, tilt: 0 });
});

/* ---------------- 喷气式战斗机 ---------------- */
function buildJet(scale) {
  const g = new T.Group();

  const fuseGeo = new T.CylinderGeometry(0.075, 0.20, 1.9, 10);
  fuseGeo.rotateZ(Math.PI / 2);
  const fuselage = armor(g, fuseGeo, 0x5a6675);
  place(fuselage, 0, 0, 0);

  const nose = armor(g, new T.ConeGeometry(0.10, 0.62, 10), 0x6f7c8b);
  place(nose, 1.20, 0, 0, 0, 0, -Math.PI / 2);

  const wing = armor(g, new T.BoxGeometry(0.52, 0.05, 2.0), 0x4a5562);
  place(wing, -0.10, -0.02, 0);
  const wingSweepL = armor(g, new T.BoxGeometry(0.46, 0.045, 0.7), 0x4a5562);
  place(wingSweepL, 0.16, -0.02, 0.62, 0, 0.42, 0);
  const wingSweepR = armor(g, new T.BoxGeometry(0.46, 0.045, 0.7), 0x4a5562);
  place(wingSweepR, 0.16, -0.02, -0.62, 0, -0.42, 0);

  const tailFin = armor(g, new T.BoxGeometry(0.40, 0.44, 0.05), 0x596573);
  place(tailFin, -0.82, 0.24, 0, 0, 0, 0.30);
  const stab = armor(g, new T.BoxGeometry(0.32, 0.04, 0.86), 0x4a5562);
  place(stab, -0.82, 0.02, 0);

  const canopy = armor(g, new T.SphereGeometry(0.13, 10, 8), 0x2a4a5c, {
    ol: false, emissive: 0x2f8ba8, ei: 0.7
  });
  canopy.scale.set(1.9, 0.85, 0.9);
  place(canopy, 0.44, 0.10, 0);

  /* 尾焰 */
  const flame = new T.Mesh(
    new T.ConeGeometry(0.16, 1.5, 10, 1, true),
    new T.MeshBasicMaterial({
      color: 0x9fe0ff, transparent: true, opacity: 0.5,
      blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false
    })
  );
  flame.position.set(-1.35, 0, 0);
  flame.rotation.z = Math.PI / 2;
  g.add(flame);

  const flameCore = new T.Mesh(
    new T.ConeGeometry(0.08, 0.75, 8, 1, true),
    new T.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 0.8,
      blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false
    })
  );
  flameCore.position.set(-1.15, 0, 0);
  flameCore.rotation.z = Math.PI / 2;
  g.add(flameCore);

  /* 机翼激波气流 */
  const shock = new T.Mesh(
    new T.ConeGeometry(0.62, 2.6, 14, 1, true),
    new T.MeshBasicMaterial({
      color: 0xcfe9ff, transparent: true, opacity: 0.035,
      blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false
    })
  );
  shock.position.set(-0.55, 0, 0);
  shock.rotation.z = -Math.PI / 2;
  g.add(shock);

  g.scale.setScalar(scale || 1);
  g.userData.flame = flame;
  g.userData.flameCore = flameCore;
  g.userData.shock = shock;
  return g;
}

[
  { r: 8.6, y: 4.2, speed: 1.05, phase: 0.4, scale: 0.72 },
  { r: 10.4, y: 5.4, speed: -0.85, phase: 2.7, scale: 0.62 }
].forEach(function (sp) {
  const j = buildJet(sp.scale);
  scene.add(j);
  props.jets.push({ obj: j, spec: sp });
});

/* ---------------- 漂浮机械残片 ---------------- */
(function buildDebris() {
  const mat = toonMat(0x4b5765, {});
  const matD = toonMat(0x2d3843, {});
  const matWarn = toonMat(0xb98a33, {});

  function floatChunk(x, z, s, ry) {
    const g = new T.Group();
    g.position.set(x, 0.05, z);
    g.rotation.y = ry;
    const chunk = new T.Mesh(new T.IcosahedronGeometry(0.42 * s, 0), mat);
    chunk.scale.set(1.2, 0.5, 1.0);
    chunk.position.y = 0.16;
    g.add(chunk);
    const out = new T.Mesh(chunk.geometry, OL_MAT);
    out.scale.copy(chunk.scale).multiplyScalar(1.06);
    out.position.copy(chunk.position);
    g.add(out);
    scene.add(g);
    props.debris.push({ obj: g, base: 0.16, ph: Math.random() * 6.28, amp: 0.09 });
  }

  function plate(x, z, s, ry) {
    const g = new T.Group();
    g.position.set(x, 0.04, z);
    g.rotation.set(-0.06, ry, 0.10);
    const m = new T.Mesh(new T.BoxGeometry(1.5 * s, 0.10 * s, 0.9 * s), mat);
    g.add(m);
    const o = new T.Mesh(m.geometry, OL_MAT);
    o.scale.multiplyScalar(1.05);
    g.add(o);
    for (let i = 0; i < 3; i++) {
      const strip = new T.Mesh(new T.BoxGeometry(1.1 * s, 0.05 * s, 0.14 * s), matWarn);
      strip.position.set(0, 0.07 * s, -0.3 * s + i * 0.3 * s);
      g.add(strip);
    }
    scene.add(g);
    props.debris.push({ obj: g, base: 0.04, ph: Math.random() * 6.28, amp: 0.07 });
  }

  floatChunk(-8.1, 5.6, 1.5, 0.6);
  floatChunk(7.9, -6.2, 1.2, 1.9);
  floatChunk(3.9, 8.4, 0.9, 2.6);
  floatChunk(-6.2, -7.8, 1.1, 0.2);
  plate(-9.2, 1.4, 1.15, 0.5);
  plate(6.4, 6.9, 0.85, 2.2);
  plate(-3.4, 9.1, 0.7, 1.4);

  /* 断裂桁架 */
  const truss = new T.Group();
  truss.position.set(9.4, 0.06, 4.8);
  truss.rotation.set(0.16, 0.7, 0.5);
  const beam1 = new T.Mesh(new T.BoxGeometry(2.4, 0.14, 0.14), matD);
  truss.add(beam1);
  const beam2 = new T.Mesh(new T.BoxGeometry(0.14, 0.14, 1.9), matD);
  beam2.position.set(0.9, 0.20, 0.7);
  beam2.rotation.set(0, 0.4, 0.2);
  truss.add(beam2);
  const beam3 = new T.Mesh(new T.BoxGeometry(1.5, 0.12, 0.12), matD);
  beam3.position.set(-0.6, -0.06, -0.5);
  beam3.rotation.set(0, -0.5, -0.3);
  truss.add(beam3);
  scene.add(truss);
  props.debris.push({ obj: truss, base: 0.06, ph: 1.3, amp: 0.10 });

  /* 半沉船体（远处海战痕迹） */
  const ship = new T.Group();
  ship.position.set(-10.0, -0.9, -6.6);
  ship.rotation.set(0.10, 0.85, 0.34);
  const hull = new T.Mesh(new T.BoxGeometry(3.4, 1.1, 1.5), matD);
  ship.add(hull);
  const hullOut = new T.Mesh(hull.geometry, OL_MAT);
  hullOut.scale.multiplyScalar(1.05);
  ship.add(hullOut);
  const bridge = new T.Mesh(new T.BoxGeometry(1.0, 0.9, 1.1), mat);
  bridge.position.set(0.3, 0.9, 0);
  ship.add(bridge);
  const mast = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 1.3, 6), matD);
  mast.position.set(0.3, 1.9, 0);
  mast.rotation.z = 0.2;
  ship.add(mast);
  scene.add(ship);
  props.debris.push({ obj: ship, base: -0.9, ph: 2.4, amp: 0.06 });

  /* 漂浮物红灯 */
  const buoy = new T.Group();
  buoy.position.set(-4.9, 0.0, 7.6);
  const can = new T.Mesh(new T.CylinderGeometry(0.24, 0.28, 0.5, 10), matWarn);
  can.position.y = 0.1;
  buoy.add(can);
  const lamp = glowSprite(0xff5a3c, 0.9, 0.85);
  lamp.position.y = 0.42;
  buoy.add(lamp);
  scene.add(buoy);
  props.debris.push({ obj: buoy, base: 0.0, ph: 0.6, amp: 0.08 });
  props.buoyLamp = lamp;
})();

/* ==========================================================================
   战斗特效
   ========================================================================== */

/* ---------------- 尾部横扫水墙 ---------------- */
const wallUniforms = {
  uTime: { value: 0 },
  uFlash: { value: 0 }
};

(function buildWaterWall() {
  const SU = 40, SV = 12;
  const pos = [], alpha = [], idx = [];
  const CX = 4.0, CZ = 1.0;

  for (let j = 0; j <= SV; j++) {
    const v = j / SV;
    for (let i = 0; i <= SU; i++) {
      const u = i / SU;
      const ang = -2.55 + u * 2.35;
      const rad = 2.15 + Math.sin(u * Math.PI) * 0.55 + v * 0.35;
      const H = (1.05 + Math.sin(u * Math.PI) * 1.15) * Math.pow(v, 0.85);
      pos.push(
        CX + Math.cos(ang) * rad,
        H,
        CZ + Math.sin(ang) * rad
      );
      alpha.push((1 - v * 0.55) * Math.sin(u * Math.PI));
    }
  }
  for (let j = 0; j < SV; j++) {
    for (let i = 0; i < SU; i++) {
      const a = j * (SU + 1) + i;
      const b = a + 1;
      const c = a + SU + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aAlpha', new T.Float32BufferAttribute(alpha, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const mat = new T.ShaderMaterial({
    uniforms: wallUniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    fog: false,
    vertexShader: [
      'uniform float uTime;',
      'attribute float aAlpha;',
      'varying float vA; varying float vH;',
      'void main(){',
      '  vec3 p = position;',
      '  float w = sin(p.x*1.7 + uTime*2.1)*0.10 + sin(p.z*2.1 - uTime*2.6)*0.08;',
      '  p.y += w * smoothstep(0.0, 1.4, p.y);',
      '  p.x += sin(p.y*1.6 + uTime*1.9)*0.05;',
      '  vA = aAlpha; vH = p.y;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform float uFlash;',
      'varying float vA; varying float vH;',
      'void main(){',
      '  vec3 base = mix(vec3(0.10,0.35,0.48), vec3(0.62,0.90,0.98), smoothstep(0.2, 1.7, vH));',
      '  float foam = smoothstep(0.95, 1.7, vH);',
      '  vec3 col = mix(base, vec3(1.0), foam*0.85);',
      '  col += vec3(0.6,0.85,1.0)*uFlash*0.5;',
      '  gl_FragColor = vec4(col, vA * (0.42 + foam*0.5));',
      '}'
    ].join('\n')
  });

  const wall = new T.Mesh(geo, mat);
  scene.add(wall);
  props.waterWall = wall;
})();

/* ---------------- 涉水涟漪环 ---------------- */
const ripplePool = [];
(function buildRipples() {
  const geo = new T.RingGeometry(0.88, 1.0, 44);
  const spots = [
    { x: -1.05, z: 1.30, s: 1.5, off: 0.0 },
    { x: -2.45, z: -0.60, s: 1.3, off: 0.9 },
    { x: 2.75, z: 0.60, s: 1.7, off: 0.4 },
    { x: 2.15, z: -1.55, s: 1.4, off: 1.3 },
    { x: 4.6, z: 1.9, s: 1.8, off: 2.0 },
    { x: 0.30, z: -0.20, s: 2.4, off: 2.7 }
  ];
  spots.forEach(function (sp) {
    for (let k = 0; k < 2; k++) {
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({
        color: 0xdff4ff, transparent: true, opacity: 0.0,
        blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false
      }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(sp.x, 0.10, sp.z);
      scene.add(m);
      ripplePool.push({ mesh: m, spot: sp, phase: sp.off + k * 0.5, speed: 0.55 + Math.random() * 0.15 });
    }
  });
})();

/* ---------------- 溅射水花（细小白色尖刺） ---------------- */
(function buildSplashes() {
  const mat = new T.MeshBasicMaterial({
    color: 0xeafaff, transparent: true, opacity: 0.75,
    depthWrite: false, fog: false
  });
  const spots = [
    [-1.05, 1.30], [-2.45, -0.60], [2.75, 0.60], [2.15, -1.55], [0.20, -0.30]
  ];
  props.splash = [];
  spots.forEach(function (p, si) {
    for (let i = 0; i < 7; i++) {
      const h = 0.35 + Math.random() * 0.75;
      const cone = new T.Mesh(new T.ConeGeometry(0.06 + Math.random() * 0.07, h, 5), mat.clone());
      const a = Math.random() * Math.PI * 2;
      const r = 0.5 + Math.random() * 0.8;
      cone.position.set(p[0] + Math.cos(a) * r, h / 2 + 0.05, p[1] + Math.sin(a) * r);
      cone.rotation.set(Math.cos(a) * 0.4, a, Math.sin(a) * 0.4);
      scene.add(cone);
      props.splash.push({ mesh: cone, ph: Math.random() * 6.28, baseH: h, si: si });
    }
  });
})();

/* ---------------- 高温装甲蒸汽 ---------------- */
(function buildSteam() {
  const COUNT = 90;
  const pos = new Float32Array(COUNT * 3);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));

  const mat = new T.PointsMaterial({
    map: GLOW_TEX,
    color: 0xdfeef8,
    size: 0.62,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: T.AdditiveBlending,
    sizeAttenuation: true,
    fog: true
  });
  const pts = new T.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);

  const data = [];
  const sources = [
    new T.Vector3(-1.70, 4.60, 1.45),
    new T.Vector3(-1.70, 4.60, -0.55),
    new T.Vector3(-2.45, 3.60, 0.85)
  ];
  for (let i = 0; i < COUNT; i++) {
    const src = sources[i % sources.length];
    data.push({
      x: src.x + rnd(-0.3, 0.3),
      y: src.y + rnd(-0.2, 0.2),
      z: src.z + rnd(-0.3, 0.3),
      life: Math.random(),
      speed: rnd(0.35, 0.95),
      drift: rnd(-0.25, 0.25)
    });
  }
  props.steam = { points: pts, data: data, geo: geo, mat: mat };
})();

/* ---------------- 碰撞火花 ---------------- */
const sparkGroup = new T.Group();
(function buildSparks() {
  sparkGroup.position.set(-1.05, 3.95, -0.85);
  scene.add(sparkGroup);

  const core = glowSprite(0xfff0c0, 1.9, 0.9);
  sparkGroup.add(core);
  props.sparkCore = core;

  const halo = glowSprite(0xffb45a, 3.4, 0.55);
  sparkGroup.add(halo);
  props.sparkHalo = halo;

  props.sparkStreaks = [];
  for (let i = 0; i < 9; i++) {
    const m = new T.Mesh(
      new T.PlaneGeometry(0.07, rnd(0.7, 1.6)),
      new T.MeshBasicMaterial({
        color: 0xfff2cf, transparent: true, opacity: 0.9,
        blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false
      })
    );
    m.rotation.set(rnd(-1, 1), rnd(-1, 1), rnd(0, 6.28));
    m.userData.dir = new T.Vector3(rnd(-1, 1), rnd(-0.6, 1), rnd(-1, 1)).normalize();
    sparkGroup.add(m);
    props.sparkStreaks.push(m);
  }

  const flashLight = new T.PointLight(0xffc978, 0, 12, 2);
  sparkGroup.add(flashLight);
  props.sparkLight = flashLight;
})();

/* ---------------- 低空雨雾涡旋 ---------------- */
(function buildMist() {
  props.mist = [];
  for (let i = 0; i < 5; i++) {
    const m = glowSprite(0x8fb6cc, rnd(9, 14), 0.055);
    m.position.set(rnd(-5, 5), rnd(1.2, 3.6), rnd(-5, 5));
    m.userData.spin = rnd(-0.12, 0.12) || 0.1;
    m.userData.r = rnd(4, 7);
    m.userData.a = Math.random() * 6.28;
    scene.add(m);
    props.mist.push(m);
  }
})();

/* ---------------- 积雨云底（场景上方压顶） ---------------- */
(function buildCeiling() {
  const m = glowSprite(0x36506b, 34, 0.16);
  m.position.set(0, 15.5, 0);
  scene.add(m);
  props.ceiling = m;
})();

/* ==========================================================================
   闪电
   ========================================================================== */
const lightning = {
  timer: 3.2,
  flash: 0,
  bolt: null,
  boltLife: 0
};

(function buildBolt() {
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(3 * 26), 3));
  const mat = new T.LineBasicMaterial({
    color: 0xdfefff, transparent: true, opacity: 0, depthWrite: false,
    blending: T.AdditiveBlending, fog: false
  });
  const line = new T.Line(geo, mat);
  line.frustumCulled = false;
  scene.add(line);
  lightning.bolt = line;

  /* 副枝 */
  const geo2 = new T.BufferGeometry();
  geo2.setAttribute('position', new T.BufferAttribute(new Float32Array(3 * 14), 3));
  const line2 = new T.Line(geo2, mat.clone());
  line2.frustumCulled = false;
  scene.add(line2);
  lightning.branch = line2;
})();

function strikeLightning() {
  const bolt = lightning.bolt;
  const arr = bolt.geometry.attributes.position.array;
  const branchArr = lightning.branch.geometry.attributes.position.array;

  let x = rnd(-26, 26);
  let z = rnd(-34, -20);
  let y = 30;
  for (let i = 0; i < 26; i++) {
    arr[i * 3] = x;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = z;
    y -= 1.35;
    x += rnd(-1.5, 1.5);
    z += rnd(-0.8, 0.8);
  }
  bolt.geometry.attributes.position.needsUpdate = true;

  /* 分支从主干的某点分叉 */
  const bi = 8 + Math.floor(Math.random() * 6);
  let bx = arr[bi * 3];
  let by = arr[bi * 3 + 1];
  let bz = arr[bi * 3 + 2];
  for (let i = 0; i < 14; i++) {
    branchArr[i * 3] = bx;
    branchArr[i * 3 + 1] = by;
    branchArr[i * 3 + 2] = bz;
    by -= 0.9;
    bx += rnd(-1.2, 1.6);
    bz += rnd(-0.7, 0.7);
  }
  lightning.branch.geometry.attributes.position.needsUpdate = true;

  lightning.boltLife = 0.30;
  lightning.flash = 1.0;
}

/* ==========================================================================
   动画主循环
   ========================================================================== */
const clock = new T.Clock();
let elapsed = 0;

mechaAnim.feet = [new T.Vector3(-1.05, 0, 1.30), new T.Vector3(-2.45, 0, -0.60)];
kaijuAnim.feet = [new T.Vector3(2.75, 0, 0.60), new T.Vector3(2.15, 0, -1.55)];

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  updateCamera(dt);

  /* --- 环境 --- */
  waterUniforms.uTime.value = elapsed;
  slabUniforms.uTime.value = elapsed;
  skyUniforms.uTime.value = elapsed;
  wallUniforms.uTime.value = elapsed;
  if (window.__rainMat) window.__rainMat.uniforms.uTime.value = elapsed;

  /* --- 闪电 --- */
  lightning.timer -= dt;
  if (lightning.timer <= 0) {
    strikeLightning();
    lightning.timer = rnd(4.5, 9.5);
  }
  if (lightning.boltLife > 0) {
    lightning.boltLife -= dt;
    if (lightning.boltLife <= 0) lightning.flash = Math.max(lightning.flash, 0.5);
  }
  lightning.flash = Math.max(0, lightning.flash - dt * 2.6);
  const flick = lightning.flash * (0.65 + 0.35 * Math.sin(elapsed * 88));
  lightning.bolt.material.opacity = Math.max(0, lightning.boltLife * 3.2) * 0.95;
  lightning.branch.material.opacity = Math.max(0, lightning.boltLife * 2.4) * 0.55;

  skyUniforms.uFlash.value = flick;
  waterUniforms.uFlash.value = flick;
  slabUniforms.uFlash.value = flick;
  wallUniforms.uFlash.value = flick;
  if (window.__rainMat) window.__rainMat.uniforms.uFlash.value = flick;
  boltLight.intensity = flick * 5.5;

  /* --- 雨雾涡旋 --- */
  props.mist.forEach(function (m, i) {
    m.userData.a += dt * m.userData.spin;
    m.position.x = Math.cos(m.userData.a) * m.userData.r;
    m.position.z = Math.sin(m.userData.a) * m.userData.r;
    m.material.opacity = 0.04 + 0.03 * Math.sin(elapsed * 0.7 + i);
  });

  /* --- 机甲呼吸与能量 --- */
  const breath = Math.sin(elapsed * 2.1);
  mechaAnim.turbine.rotation.z += dt * 6.2;
  const corePulse = 0.85 + 0.35 * Math.sin(elapsed * 3.4);
  mechaAnim.coreGlow.material.opacity = 0.65 * corePulse;
  mechaAnim.coreGlow.scale.setScalar(2.0 * (0.92 + 0.12 * breath));
  mechaAnim.coreGlow2.material.opacity = 0.5 + 0.25 * corePulse;
  mechaAnim.coreLight.intensity = 20 + 8 * corePulse;

  mechaAnim.swordGlow.material.opacity = 0.22 + 0.12 * Math.sin(elapsed * 9.0);
  mechaAnim.swordTrail.material.opacity = 0.10 + 0.06 * Math.sin(elapsed * 7.0 + 1.2);

  const chargePulse = 0.55 + 0.45 * Math.sin(elapsed * 5.2);
  mechaAnim.cannonCharge.material.opacity = 0.35 + 0.45 * chargePulse;
  mechaAnim.cannonCharge.scale.setScalar(1.1 + 0.35 * chargePulse);
  mechaAnim.cannonCore.material.opacity = 0.55 + 0.4 * chargePulse;
  mechaAnim.cannonLight.intensity = 5 + 7 * chargePulse;

  /* 机体轻微发力抖动 */
  mecha.rotation.z = Math.sin(elapsed * 1.15) * 0.006;
  mecha.position.y = Math.abs(Math.sin(elapsed * 1.5)) * 0.02;

  /* --- 哥斯拉能量递进 --- */
  kaijuAnim.spikes.forEach(function (s) {
    const phase = (s.u * 1.0 - elapsed * 0.34) % 1.0;
    const p = phase < 0 ? phase + 1 : phase;
    const wave = Math.pow(Math.max(0, Math.sin(p * Math.PI)), 3.0);
    const target = 0.16 + wave * 1.35;
    s.mat.emissiveIntensity += (target - s.mat.emissiveIntensity) * Math.min(1, dt * 9);
  });

  if (kaijuAnim.spikeDots) {
    kaijuAnim.spikeDots.forEach(function (d) {
      const phase = (d.u * 1.0 - elapsed * 0.34) % 1.0;
      const p = phase < 0 ? phase + 1 : phase;
      const wave = Math.pow(Math.max(0, Math.sin(p * Math.PI)), 3.0);
      d.sprite.material.opacity = 0.18 + wave * 0.72;
      d.sprite.scale.setScalar(0.34 + wave * 0.30);
    });
  }

  const kPulse = 0.5 + 0.5 * Math.sin(elapsed * 1.9 + 0.6);
  kaijuAnim.chestGlow.material.opacity = 0.16 + 0.16 * kPulse;
  kaijuAnim.chestGlow2.material.opacity = 0.18 + 0.22 * kPulse;
  kaijuAnim.spineGlow.material.opacity = 0.12 + 0.14 * kPulse;
  kaijuAnim.atomLight.intensity = 16 + 14 * kPulse;
  kaijuAnim.tailGlow.material.opacity = 0.25 + 0.3 * kPulse;

  const roar = 0.5 + 0.5 * Math.sin(elapsed * 1.35);
  kaijuAnim.jaw.rotation.z = 0.34 + roar * 0.24;
  const throatPulse = 0.55 + 0.45 * Math.sin(elapsed * 3.0);
  kaijuAnim.throatGlow.material.opacity = 0.55 + 0.4 * throatPulse;
  kaijuAnim.throatGlow.scale.setScalar(1.5 + 0.5 * throatPulse);
  kaijuAnim.throatCore.material.opacity = 0.7 + 0.3 * throatPulse;
  kaijuAnim.eyeGlow.forEach(function (e) {
    e.material.opacity = 0.55 + 0.35 * Math.sin(elapsed * 4.0 + 1.0);
  });

  /* 怪兽呼吸起伏 / 尾巴摆动 */
  kaiju.position.y = Math.sin(elapsed * 1.4) * 0.035;
  kaiju.rotation.z = Math.sin(elapsed * 1.05 + 1.0) * 0.008;
  kaijuAnim.tailSegs.forEach(function (seg, i) {
    const t = i / kaijuAnim.tailSegs.length;
    seg.rotation.y = 0.15 + t * 0.12 + Math.sin(elapsed * 1.25 - i * 0.34) * 0.055 * (0.4 + t);
    seg.rotation.z = -0.10 - t * 0.05 + Math.sin(elapsed * 0.9 - i * 0.28) * 0.02;
  });

  /* --- 涟漪 --- */
  ripplePool.forEach(function (r) {
    let t = (elapsed * r.speed + r.phase) % 1;
    const s = 0.30 + t * 1.85 * r.spot.s;
    r.mesh.scale.setScalar(s);
    r.mesh.position.y = 0.10 + 0.02 * Math.sin(elapsed * 2 + r.phase * 6);
    r.mesh.material.opacity = Math.max(0, (1 - t) * 0.26);
  });

  /* --- 溅射水花 --- */
  props.splash.forEach(function (s) {
    const p = (Math.sin(elapsed * 2.2 + s.ph) * 0.5 + 0.5);
    s.mesh.scale.set(0.72, 0.40 + p * 0.85, 0.72);
    s.mesh.position.y = (s.baseH * (0.45 + p * 0.95)) / 2 + 0.03;
    s.mesh.material.opacity = 0.14 + p * 0.26;
  });

  /* --- 蒸汽 --- */
  const st = props.steam;
  const sp = st.geo.attributes.position.array;
  for (let i = 0; i < st.data.length; i++) {
    const d = st.data[i];
    d.life += dt * d.speed * 0.55;
    if (d.life > 1) {
      d.life -= 1;
      d.x = -1.70 + rnd(-0.45, 0.45);
      d.z = 0.45 + rnd(-1.0, 1.0);
      d.y = 4.35 + rnd(-0.2, 0.3);
    }
    sp[i * 3] = d.x + Math.sin(d.life * 6 + i) * 0.18 + d.drift * d.life;
    sp[i * 3 + 1] = d.y + d.life * 2.6;
    sp[i * 3 + 2] = d.z + Math.cos(d.life * 5 + i) * 0.18;
  }
  st.geo.attributes.position.needsUpdate = true;
  st.mat.opacity = 0.13 + 0.05 * Math.sin(elapsed * 1.7);

  /* --- 碰撞火花 --- */
  const sparkPhase = (elapsed * 1.6) % 1;
  const sparkBurst = Math.pow(Math.max(0, Math.sin(sparkPhase * Math.PI * 2)), 4);
  props.sparkCore.material.opacity = 0.55 + sparkBurst * 0.45;
  props.sparkCore.scale.setScalar(1.1 + sparkBurst * 0.8);
  props.sparkHalo.material.opacity = 0.22 + sparkBurst * 0.45;
  props.sparkHalo.scale.setScalar(2.6 + sparkBurst * 1.6);
  props.sparkLight.intensity = 4 + sparkBurst * 16;
  props.sparkStreaks.forEach(function (m, i) {
    const p = (elapsed * 2.4 + i * 0.37) % 1;
    m.position.copy(m.userData.dir).multiplyScalar(p * 1.9);
    m.scale.set(1, 0.4 + p * 1.4, 1);
    m.material.opacity = Math.max(0, (1 - p) * 0.9);
  });

  /* --- 直升机 --- */
  props.helis.forEach(function (h, i) {
    const sp = h.spec;
    const a = sp.phase + elapsed * sp.speed;
    const r = sp.r + Math.sin(elapsed * 0.35 + i) * 0.5;
    h.obj.position.set(
      Math.cos(a) * r,
      sp.y + Math.sin(elapsed * 1.1 + i * 2) * 0.32,
      Math.sin(a) * r
    );
    h.obj.rotation.y = -a + Math.PI / 2 + (sp.speed > 0 ? 0 : Math.PI);
    h.obj.rotation.z = Math.sin(elapsed * 0.8 + i) * 0.04;
    h.obj.rotation.x = Math.cos(elapsed * 0.9 + i) * 0.03;
    h.obj.userData.rotor.rotation.y += dt * 26;
    h.obj.userData.tailRotor.rotation.x += dt * 34;
    const nav = (Math.sin(elapsed * 6 + i * 2) > 0.6) ? 0.95 : 0.25;
    h.obj.userData.navA.material.opacity = nav;
    h.obj.userData.navB.material.opacity = 1.0 - nav * 0.6;
    h.obj.userData.beam.material.opacity = 0.10 + 0.05 * Math.sin(elapsed * 1.6 + i);
    h.obj.userData.beamCore.material.opacity = 0.07 + 0.04 * Math.sin(elapsed * 1.9 + i);
  });

  /* --- 战斗机 --- */
  props.jets.forEach(function (j, i) {
    const sp = j.spec;
    const a = sp.phase + elapsed * sp.speed;
    j.obj.position.set(Math.cos(a) * sp.r, sp.y + Math.sin(elapsed * 0.8 + i) * 0.25, Math.sin(a) * sp.r);
    const dir = sp.speed > 0 ? 1 : -1;
    j.obj.rotation.y = -a + (dir > 0 ? 0 : Math.PI);
    j.obj.rotation.z = Math.sin(elapsed * 1.2 + i) * 0.05;
    j.obj.rotation.x = 0.12 * dir;
    j.obj.userData.flame.material.opacity = 0.36 + 0.22 * Math.sin(elapsed * 22 + i);
    j.obj.userData.flame.scale.set(1, 0.85 + 0.25 * Math.sin(elapsed * 26 + i), 1);
    j.obj.userData.shock.material.opacity = 0.02 + 0.015 * Math.sin(elapsed * 3.1 + i);
  });

  /* --- 残骸起伏 --- */
  props.debris.forEach(function (d) {
    d.obj.position.y = d.base + Math.sin(elapsed * 1.05 + d.ph) * d.amp;
    d.obj.rotation.z = Math.sin(elapsed * 0.85 + d.ph) * 0.05;
    d.obj.rotation.x = Math.cos(elapsed * 0.95 + d.ph) * 0.04;
  });
  if (props.buoyLamp) {
    props.buoyLamp.material.opacity = Math.sin(elapsed * 2.8) > 0.2 ? 0.9 : 0.08;
  }

  renderer.render(scene, camera);
}

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

window.addEventListener('resize', resize);
resize();
animate();
