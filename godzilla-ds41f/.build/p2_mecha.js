/* ==========================================================================
   危险流浪者（机甲）—— 半蹲发力搏杀姿态
   局部坐标：面向 +X，Y 向上，Z 为肩宽方向
   ========================================================================== */
const COL = {
  steel: 0x2d3c58,
  steelD: 0x18202f,
  panel: 0x6b7e99,
  panelD: 0x475569,
  warn: 0xe8a93e,
  warnD: 0x9c6a1c,
  dark: 0x141a24,
  joint: 0x1e2733,
  glowAmber: 0xffa14a,
  glowCyan: 0x7bf0ff,
  glowBlue: 0x4fc8ff
};

const mecha = new T.Group();
mecha.position.set(-2.30, 0, 0.55);
mecha.rotation.y = -0.26;
mecha.scale.setScalar(1.06);
scene.add(mecha);

const mechaAnim = {
  turbine: null,
  coreGlow: null,
  coreGlow2: null,
  coreLight: null,
  swordGlow: null,
  swordTrail: null,
  cannonCharge: null,
  cannonCore: null,
  cannonLight: null,
  steamVent: [],
  feet: []
};

/* 锥形装甲板：底部尺寸 (bx,bz)，顶部按 (tx,tz) 收缩，顶部可沿 X 前倾 */
function tbox(bx, h, bz, tx, tz, tfx) {
  const g = new T.BoxGeometry(bx, h, bz);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > 0) {
      pos.setX(i, pos.getX(i) * tx + (tfx || 0));
      pos.setZ(i, pos.getZ(i) * tz);
    }
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

function armor(parent, geo, color, o) {
  const g = cel(geo, color, o);
  if (parent) parent.add(g);
  return g;
}

function seam(parent, w, h, d, x, y, z, rx, ry, rz) {
  const s = armor(parent, new T.BoxGeometry(w, h, d), COL.dark, { ol: false });
  place(s, x, y, z, rx, ry, rz);
  return s;
}

function warningStripes(parent, w, h, x, y, z, ry) {
  const g = new T.Group();
  place(g, x, y, z, 0, ry || 0, 0);
  armor(g, new T.BoxGeometry(w, h, 0.05), COL.warnD, { ol: false });
  for (let i = 0; i < 3; i++) {
    const s = armor(g, new T.BoxGeometry(w * 0.2, h * 0.92, 0.03), COL.warn, { ol: false });
    place(s, -w * 0.3 + i * w * 0.3, 0, 0.04, 0, 0, 0.42);
  }
  parent.add(g);
  return g;
}

(function buildMecha() {

  /* ---------------- 骨盆 ---------------- */
  const pelvis = armor(mecha, tbox(0.82, 0.60, 1.20, 1.10, 1.06), COL.steelD);
  place(pelvis, 0, 2.46, 0);

  const pelvisFront = armor(mecha, tbox(0.30, 0.52, 0.92, 1.05, 1.10, 0.04), COL.steel);
  place(pelvisFront, 0.42, 2.42, 0);
  seam(pelvisFront, 0.05, 0.10, 0.76, 0.15, 0.14, 0);

  const waist = armor(mecha, new T.CylinderGeometry(0.40, 0.48, 0.34, 14), COL.joint);
  place(waist, 0, 2.82, 0);

  for (let i = -1; i <= 1; i++) {
    const rib = armor(mecha, new T.BoxGeometry(0.10, 0.26, 0.12), COL.panelD, { ol: false });
    place(rib, -0.30, 2.78, i * 0.30);
  }

  /* ---------------- 躯干 ---------------- */
  const body = new T.Group();
  body.position.set(0, 2.96, 0);
  body.rotation.z = 0.15;
  mecha.add(body);

  /* 上宽下窄的 V 形胸廓 */
  const torso = armor(body, tbox(0.88, 1.30, 1.02, 1.16, 1.62), COL.steel);
  place(torso, 0, 0.70, 0);

  /* 前胸甲（斜面） */
  const chestFront = armor(body, tbox(0.26, 0.95, 0.92, 1.10, 1.30, 0.05), COL.panel);
  place(chestFront, 0.50, 0.86, 0, 0, 0, -0.05);
  seam(chestFront, 0.06, 0.05, 0.86, 0.10, 0.36, 0);
  seam(chestFront, 0.06, 0.05, 0.86, 0.10, 0.06, 0);

  /* 后背包 */
  const backPack = armor(body, tbox(0.34, 0.95, 0.95, 1.10, 0.80), COL.steelD);
  place(backPack, -0.56, 0.82, 0);
  for (let i = 0; i < 2; i++) {
    const vent = armor(body, new T.CylinderGeometry(0.11, 0.11, 0.42, 8), COL.panelD, { ol: false });
    place(vent, -0.70, 1.02, -0.28 + i * 0.56, 0, 0, Math.PI / 2);
  }

  /* 腹部节段 */
  for (let i = 0; i < 3; i++) {
    const ab = armor(body, tbox(0.34, 0.20, 0.62 + i * 0.05, 1.0, 1.0, 0.02), COL.steelD, { ol: i === 0 });
    place(ab, 0.30, 0.10 + i * 0.22, 0, 0, 0, -0.06);
  }

  /* ---------------- 胸口涡轮反应堆 ---------------- */
  const rX = 0.60, rY = 0.88;
  const housing = armor(body, new T.CylinderGeometry(0.40, 0.44, 0.26, 18), COL.joint);
  place(housing, rX, rY, 0, 0, 0, Math.PI / 2);

  const ring = armor(body, new T.TorusGeometry(0.375, 0.05, 8, 22), COL.warn, {
    ol: false, emissive: 0xff9a3c, ei: 0.55
  });
  place(ring, rX + 0.13, rY, 0, 0, Math.PI / 2, 0);

  const turbine = new T.Group();
  turbine.position.set(rX + 0.14, rY, 0);
  turbine.rotation.y = Math.PI / 2;
  body.add(turbine);
  for (let i = 0; i < 7; i++) {
    const blade = armor(turbine, tbox(0.075, 0.26, 0.045, 1, 1), COL.panel, { ol: false, emissive: 0xff8a3a, ei: 0.4 });
    blade.position.set(Math.cos(i * Math.PI / 3.5) * 0.15, Math.sin(i * Math.PI / 3.5) * 0.15, 0);
    blade.rotation.z = i * Math.PI / 3.5;
  }
  const hub = armor(turbine, new T.CylinderGeometry(0.09, 0.09, 0.10, 10), COL.warn, {
    ol: false, emissive: 0xffb066, ei: 1.1
  });
  place(hub, 0, 0, 0.04, Math.PI / 2, 0, 0);

  const coreGlow = glowSprite(COL.glowAmber, 1.05, 0.55);
  coreGlow.position.set(rX + 0.20, rY, 0);
  body.add(coreGlow);
  const coreGlow2 = glowSprite(0xffe4bc, 0.46, 0.85);
  coreGlow2.position.set(rX + 0.17, rY, 0);
  body.add(coreGlow2);

  const coreLight = new T.PointLight(0xff7a2e, 16, 11, 2);
  coreLight.position.set(rX + 0.2, rY, 0);
  body.add(coreLight);

  mechaAnim.turbine = turbine;
  mechaAnim.coreGlow = coreGlow;
  mechaAnim.coreGlow2 = coreGlow2;
  mechaAnim.coreLight = coreLight;

  /* ---------------- 头部 ---------------- */
  const neck = armor(body, new T.CylinderGeometry(0.16, 0.22, 0.20, 12), COL.joint);
  place(neck, 0.0, 1.38, 0);

  const head = new T.Group();
  head.position.set(0.02, 1.46, 0);
  head.rotation.z = -0.14;
  body.add(head);

  const skull = armor(head, tbox(0.44, 0.34, 0.50, 0.80, 0.74, 0.02), COL.steel);
  place(skull, 0.02, 0.04, 0);

  const crest = armor(head, tbox(0.16, 0.20, 0.30, 0.55, 0.55, -0.02), COL.warn);
  place(crest, -0.04, 0.24, 0);

  const jawPlate = armor(head, tbox(0.28, 0.14, 0.40, 0.85, 0.8, 0.03), COL.panelD);
  place(jawPlate, 0.12, -0.14, 0, 0, 0, 0.10);

  /* 面罩（发光横条） */
  const visor = armor(head, new T.BoxGeometry(0.09, 0.085, 0.42), COL.glowCyan, {
    ol: false, emissive: COL.glowCyan, ei: 1.8
  });
  place(visor, 0.245, 0.05, 0);

  for (let i = 0; i < 2; i++) {
    const ant = armor(head, new T.CylinderGeometry(0.012, 0.020, 0.40, 6), COL.panelD, { ol: false });
    place(ant, -0.14, 0.30, (i ? 1 : -1) * 0.20, 0, 0, -0.34);
  }

  /* ---------------- 肩甲 ---------------- */
  function pauldron(side) {
    const g = new T.Group();
    g.position.set(0.0, 1.26, side * 0.90);
    g.rotation.x = side * -0.12;
    g.rotation.z = -0.06;
    body.add(g);

    const shell = armor(g, tbox(0.86, 0.56, 0.62, 0.94, 0.86, 0.04), COL.steel);
    place(shell, 0, 0.02, side * 0.14, 0, 0, -0.04);

    const cap = armor(g, tbox(0.70, 0.20, 0.66, 0.80, 0.80, 0.03), COL.panel);
    place(cap, -0.02, 0.28, side * 0.12, 0, 0, -0.10);

    const lip = armor(g, tbox(0.16, 0.32, 0.66, 0.9, 0.9), COL.warnD);
    place(lip, 0.40, -0.02, side * 0.12);

    warningStripes(g, 0.30, 0.17, 0.40, 0.12, side * 0.46, 0);
    seam(g, 0.82, 0.05, 0.05, 0, 0.10, side * 0.44);
    return g;
  }
  pauldron(1);
  pauldron(-1);

  /* ---------------- 右臂：高频链剑 ---------------- */
  const armR = new T.Group();
  armR.position.set(0.02, 1.22, 1.06);
  armR.rotation.z = 0.55;
  armR.rotation.x = -0.42;
  body.add(armR);

  armor(armR, new T.SphereGeometry(0.26, 14, 12), COL.joint);

  const upperR = armor(armR, tbox(0.36, 0.86, 0.40, 0.92, 0.90), COL.steel);
  place(upperR, 0, -0.44, 0);
  const upperPlateR = armor(armR, tbox(0.14, 0.52, 0.42, 0.85, 0.9), COL.panel);
  place(upperPlateR, 0.18, -0.40, 0.02);

  const elbowR = new T.Group();
  elbowR.position.set(0, -0.90, 0);
  elbowR.rotation.z = -1.95;
  armR.add(elbowR);

  armor(elbowR, new T.CylinderGeometry(0.20, 0.20, 0.40, 12), COL.joint).rotation.x = Math.PI / 2;

  const foreR = armor(elbowR, tbox(0.44, 0.92, 0.42, 0.86, 0.84), COL.steelD);
  place(foreR, 0, -0.46, 0);
  const forePlateR = armor(elbowR, tbox(0.16, 0.62, 0.44, 0.86, 0.9), COL.panel);
  place(forePlateR, 0.20, -0.40, 0);
  seam(elbowR, 0.05, 0.05, 0.40, 0.24, -0.14, 0);
  warningStripes(elbowR, 0.24, 0.13, 0.22, -0.80, 0.20, 0);

  const handR = armor(elbowR, tbox(0.30, 0.24, 0.34, 0.9, 0.9), COL.steelD);
  place(handR, 0.02, -0.98, 0);

  /* 高频链剑：向前斜挑，确保在 3/4 视角中形成剪影 */
  const sword = new T.Group();
  sword.position.set(0.10, -1.04, 0.02);
  sword.rotation.z = -0.95;
  elbowR.add(sword);

  const bladeGeo = new T.CylinderGeometry(0.020, 0.105, 3.75, 4);
  const blade = armor(sword, bladeGeo, COL.panel);
  place(blade, 0, -1.86, 0, 0, Math.PI / 4, 0);
  blade.scale.set(1, 1, 0.34);

  const bladeGlow = armor(sword, new T.CylinderGeometry(0.012, 0.060, 3.66, 4), 0x2a6f8c, {
    ol: false, emissive: 0x63e6ff, ei: 1.8
  });
  place(bladeGlow, 0, -1.87, 0, 0, Math.PI / 4, 0);
  bladeGlow.scale.set(1, 1, 0.42);

  for (let i = 0; i < 10; i++) {
    const t = i / 9;
    const w = 0.075 * (1 - t) + 0.016;
    const tooth = armor(sword, new T.ConeGeometry(w, 0.15, 4), COL.dark, {
      ol: false, emissive: 0x8ef0ff, ei: 1.1
    });
    place(tooth, 0.090 * (1 - t) + 0.015, -0.14 - t * 3.56, 0, 0, 0, Math.PI / 2);
  }

  /* 剑根护手 */
  const guard = armor(sword, tbox(0.22, 0.14, 0.34, 0.7, 0.8), COL.dark);
  place(guard, 0, -0.10, 0);

  const swordHalo = glowSprite(0x6fe4ff, 2.0, 0.26);
  swordHalo.position.set(0.02, -1.7, 0);
  swordHalo.scale.set(0.50, 3.8, 1);
  sword.add(swordHalo);

  const trail = new T.Mesh(
    new T.PlaneGeometry(0.62, 2.9),
    new T.MeshBasicMaterial({
      color: 0x9df2ff, transparent: true, opacity: 0.12, side: T.DoubleSide,
      blending: T.AdditiveBlending, depthWrite: false, fog: false
    })
  );
  trail.position.set(0.06, -1.72, 0);
  sword.add(trail);

  mechaAnim.swordGlow = swordHalo;
  mechaAnim.swordTrail = trail;

  /* ---------------- 左臂：等离子炮 ---------------- */
  const armL = new T.Group();
  armL.position.set(0.02, 1.22, -1.06);
  armL.rotation.z = 0.30;
  armL.rotation.x = 0.24;
  body.add(armL);

  armor(armL, new T.SphereGeometry(0.26, 14, 12), COL.joint);

  const upperL = armor(armL, tbox(0.36, 0.78, 0.40, 0.92, 0.90), COL.steel);
  place(upperL, 0, -0.42, 0);
  const upperPlateL = armor(armL, tbox(0.14, 0.48, 0.42, 0.85, 0.9), COL.panel);
  place(upperPlateL, 0.18, -0.38, -0.02);

  const elbowL = new T.Group();
  elbowL.position.set(0, -0.82, 0);
  elbowL.rotation.z = 1.58;
  armL.add(elbowL);

  armor(elbowL, new T.CylinderGeometry(0.21, 0.21, 0.42, 12), COL.joint).rotation.x = Math.PI / 2;

  /* 炮身 */
  const cannonBody = armor(elbowL, tbox(0.50, 0.98, 0.54, 0.86, 0.86), COL.steelD);
  place(cannonBody, 0, -0.54, 0);

  const cannonShell = armor(elbowL, tbox(0.26, 0.74, 0.58, 0.88, 0.92), COL.steel);
  place(cannonShell, 0.28, -0.56, 0);
  seam(cannonShell, 0.05, 0.58, 0.05, 0.12, 0, 0.28);
  warningStripes(elbowL, 0.22, 0.11, 0.28, -0.28, 0.31, 0);

  const muzzle = new T.Group();
  muzzle.position.set(0, -1.04, 0);
  elbowL.add(muzzle);

  [[0, 0.13], [0.12, -0.06], [-0.12, -0.06]].forEach(function (b) {
    armor(muzzle, new T.CylinderGeometry(0.070, 0.085, 0.58, 10), COL.panelD).position.set(b[0], -0.28, b[1]);
    const r = armor(muzzle, new T.TorusGeometry(0.082, 0.020, 6, 12), COL.warn, {
      ol: false, emissive: 0x7fe8ff, ei: 0.9
    });
    place(r, b[0], -0.55, b[1], Math.PI / 2, 0, 0);
  });

  const chargeGlow = glowSprite(0x8fe8ff, 1.15, 0.7);
  chargeGlow.position.set(0, -0.52, 0.02);
  muzzle.add(chargeGlow);
  const chargeCore = glowSprite(0xf2ffff, 0.40, 0.9);
  chargeCore.position.set(0, -0.50, 0.02);
  muzzle.add(chargeCore);

  const cannonLight = new T.PointLight(0x66d8ff, 7, 8, 2);
  cannonLight.position.set(0, -0.6, 0);
  muzzle.add(cannonLight);

  mechaAnim.cannonCharge = chargeGlow;
  mechaAnim.cannonCore = chargeCore;
  mechaAnim.cannonLight = cannonLight;

  /* ---------------- 双腿：半蹲弓步 ---------------- */
  function leg(side, front) {
    const hip = new T.Group();
    hip.position.set(front ? 0.16 : -0.14, 2.42, side * 0.56);
    mecha.add(hip);

    armor(hip, new T.SphereGeometry(0.27, 14, 12), COL.joint);

    const thigh = new T.Group();
    thigh.rotation.z = front ? 0.40 : -0.36;
    thigh.rotation.x = side * 0.07;
    hip.add(thigh);

    const thighArmor = armor(thigh, tbox(0.58, 1.02, 0.64, 0.86, 0.84), COL.steel);
    place(thighArmor, 0, -0.50, 0);
    const thighPlate = armor(thigh, tbox(0.16, 0.70, 0.56, 0.84, 0.88), COL.panel);
    place(thighPlate, 0.30, -0.52, 0);
    seam(thighPlate, 0.05, 0.05, 0.52, 0.09, 0.20, 0);
    warningStripes(thigh, 0.20, 0.11, 0.33, -0.14, 0.28, side > 0 ? 0.2 : -0.2);

    const knee = new T.Group();
    knee.position.set(0, -1.02, 0);
    knee.rotation.z = front ? -0.70 : 0.56;
    thigh.add(knee);

    armor(knee, new T.CylinderGeometry(0.25, 0.25, 0.54, 12), COL.joint).rotation.x = Math.PI / 2;
    const kneeCap = armor(knee, tbox(0.26, 0.34, 0.56, 0.7, 0.8), COL.panel);
    place(kneeCap, 0.18, 0.02, 0);

    const shin = armor(knee, tbox(0.50, 1.00, 0.56, 1.06, 0.98), COL.steel);
    place(shin, 0, -0.50, 0);
    const greave = armor(knee, tbox(0.18, 0.76, 0.50, 1.0, 0.94), COL.panelD);
    place(greave, 0.27, -0.52, 0);
    seam(knee, 0.54, 0.05, 0.05, 0, -0.16, 0.28);

    const ankle = new T.Group();
    ankle.position.set(0, -1.00, 0);
    ankle.rotation.z = front ? 0.30 : -0.18;
    knee.add(ankle);

    const foot = armor(ankle, tbox(0.94, 0.30, 0.78, 0.88, 0.94), COL.steelD);
    place(foot, 0.18, -0.14, 0);
    const toe = armor(ankle, tbox(0.36, 0.22, 0.70, 0.7, 1.02, 0.06), COL.panel);
    place(toe, 0.56, -0.18, 0, 0, 0, 0.05);
    const heel = armor(ankle, tbox(0.26, 0.24, 0.42, 0.8, 0.9), COL.dark);
    place(heel, -0.30, -0.18, 0);
    for (let i = -1; i <= 1; i++) {
      const claw = armor(ankle, new T.ConeGeometry(0.08, 0.22, 5), COL.panelD, { ol: false });
      place(claw, 0.72, -0.20, i * 0.21, 0, 0, -1.42);
    }
    return ankle;
  }
  leg(1, true);
  leg(-1, false);

  /* 髋部推进器 */
  [-1, 1].forEach(function (s) {
    const thr = armor(mecha, new T.CylinderGeometry(0.15, 0.18, 0.30, 10), COL.dark, {
      ol: false, emissive: 0xff7a2e, ei: 0.55
    });
    place(thr, -0.44, 2.36, s * 0.54, 0, 0, Math.PI / 2);
  });

  mechaAnim.steamVent.push(new T.Vector3(-0.55, 4.3, 0.3), new T.Vector3(-0.55, 4.3, -0.3));
})();
