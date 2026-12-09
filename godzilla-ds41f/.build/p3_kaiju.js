/* ==========================================================================
   哥斯拉（怪兽）—— 咆哮、利爪相撞、长尾横扫
   局部坐标：面向 +X，Y 向上，Z 为侧向
   ========================================================================== */
const KC = {
  skin: 0x2b3d40,
  skinD: 0x1d2b2f,
  belly: 0x6d7a68,
  bellyD: 0x53604f,
  plate: 0x22384c,
  plateTip: 0x4c7791,
  claw: 0xb9c3ba,
  mouth: 0x3a1620,
  eye: 0xffcf4d
};

const kaiju = new T.Group();
kaiju.position.set(2.15, 0, -0.55);
kaiju.rotation.y = Math.PI - 0.10;
scene.add(kaiju);

const kaijuAnim = {
  spikes: [],
  spikeDots: [],
  jaw: null,
  throatGlow: null,
  throatCore: null,
  eyeGlow: [],
  tailSegs: [],
  tailGlow: null,
  chestGlow: null,
  chestGlow2: null,
  spineGlow: null,
  atomLight: null
};

kaiju.scale.setScalar(1.06);

/* 枫叶形背鳍轮廓 */
function plateGeo(depth) {
  const s = new T.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.34, 0.16);
  s.lineTo(0.22, 0.40);
  s.lineTo(0.40, 0.60);
  s.lineTo(0.16, 0.74);
  s.lineTo(0.05, 1.00);
  s.lineTo(-0.12, 0.76);
  s.lineTo(-0.40, 0.60);
  s.lineTo(-0.24, 0.38);
  s.lineTo(-0.36, 0.16);
  s.closePath();
  const g = new T.ExtrudeGeometry(s, { depth: depth, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
}

(function buildKaiju() {

  /* ---------------- 骨盆 / 双腿 ---------------- */
  const hipsGeo = new T.SphereGeometry(1.0, 18, 14);
  const hips = armor(kaiju, hipsGeo, KC.skin);
  hips.scale.set(1.04, 0.92, 1.14);
  place(hips, -0.35, 2.42, 0);

  function kaijuLeg(side) {
    const hip = new T.Group();
    hip.position.set(-0.22, 2.22, side * 1.12);
    hip.rotation.z = side > 0 ? 0.16 : -0.12;
    kaiju.add(hip);

    const hipJ = armor(hip, new T.SphereGeometry(0.50, 12, 10), KC.skin);
    place(hipJ, 0, 0, 0);

    /* 大腿：粗壮，向前下 */
    const thigh = new T.Group();
    thigh.rotation.z = 0.26;
    hip.add(thigh);

    const thighGeo = new T.SphereGeometry(0.62, 14, 12);
    const thighMesh = armor(thigh, thighGeo, KC.skin);
    thighMesh.scale.set(1.05, 1.45, 0.95);
    place(thighMesh, 0.06, -0.62, 0);

    /* 小腿 */
    const knee = new T.Group();
    knee.position.set(0.16, -1.24, 0);
    knee.rotation.z = -0.40;
    thigh.add(knee);

    const kneeJ = armor(knee, new T.SphereGeometry(0.40, 12, 10), KC.skinD);
    place(kneeJ, 0, 0, 0);

    const shinGeo = new T.CylinderGeometry(0.30, 0.46, 1.15, 14);
    const shinMesh = armor(knee, shinGeo, KC.skin);
    place(shinMesh, 0.02, -0.60, 0);

    /* 脚掌 + 三趾 */
    const ankle = new T.Group();
    ankle.position.set(0.0, -1.16, 0);
    ankle.rotation.z = 0.18;
    knee.add(ankle);

    const foot = armor(ankle, new T.BoxGeometry(1.30, 0.38, 1.06), KC.skinD);
    place(foot, 0.24, -0.14, 0);
    for (let i = -1; i <= 1; i++) {
      const toe = armor(ankle, new T.ConeGeometry(0.14, 0.46, 6), KC.claw, { ol: i === 0 });
      place(toe, 0.86, -0.16, i * 0.34, 0, 0, -1.46);
    }
    return ankle;
  }
  kaijuLeg(1);
  kaijuLeg(-1);

  /* ---------------- 躯干 ---------------- */
  const body = new T.Group();
  body.position.set(0.05, 3.30, 0);
  body.rotation.z = -0.06;
  kaiju.add(body);

  const torso = armor(body, new T.SphereGeometry(1.30, 20, 16), KC.skin);
  torso.scale.set(0.98, 1.20, 0.98);
  place(torso, 0.06, 0, 0);

  const chest = armor(body, new T.SphereGeometry(1.05, 18, 14), KC.skin);
  chest.scale.set(0.96, 0.98, 0.98);
  place(chest, 0.26, 0.68, 0);

  /* 腹部层叠甲板 */
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const w = 0.60 + Math.sin(t * Math.PI) * 0.30;
    const row = new T.Group();
    row.position.set(0.98 + Math.sin(t * Math.PI) * 0.26, -0.55 + t * 1.55, 0);
    row.rotation.z = -0.42 + t * 0.30;
    body.add(row);
    const plate = armor(row, new T.BoxGeometry(0.26, 0.19, w * 2.0), KC.belly);
    place(plate, 0, 0, 0);
    const groove = armor(row, new T.BoxGeometry(0.07, 0.05, w * 1.85), KC.bellyD, { ol: false });
    place(groove, 0.13, -0.075, 0);
  }

  /* 腹部原子微光 */
  const chestGlow = glowSprite(0x3fd2ff, 3.0, 0.26);
  chestGlow.position.set(1.24, -0.10, 0);
  body.add(chestGlow);
  kaijuAnim.chestGlow = chestGlow;

  const chestGlow2 = glowSprite(0xa5f2ff, 1.35, 0.30);
  chestGlow2.position.set(1.34, -0.30, 0);
  body.add(chestGlow2);
  kaijuAnim.chestGlow2 = chestGlow2;

  const atomLight = new T.PointLight(0x2fd4ff, 22, 15, 2);
  atomLight.position.set(1.30, 0.0, 0);
  body.add(atomLight);
  kaijuAnim.atomLight = atomLight;

  /* ---------------- 颈 + 头 ---------------- */
  const neck = new T.Group();
  neck.position.set(0.42, 1.34, 0);
  neck.rotation.z = 0.62;
  body.add(neck);

  const neckMesh = armor(neck, new T.CylinderGeometry(0.56, 0.80, 1.40, 14), KC.skin);
  place(neckMesh, 0.04, 0.52, 0);

  const throat = armor(neck, new T.CylinderGeometry(0.40, 0.54, 0.85, 12), KC.bellyD);
  place(throat, 0.30, 0.44, 0, 0, 0, -0.05);

  const head = new T.Group();
  head.position.set(0.10, 1.20, 0);
  head.rotation.z = -0.50;
  neck.add(head);

  const skull = armor(head, new T.SphereGeometry(0.66, 18, 14), KC.skin);
  skull.scale.set(1.40, 0.94, 0.92);
  place(skull, 0.20, 0.14, 0);

  /* 长吻 */
  const snout = armor(head, new T.BoxGeometry(1.10, 0.42, 0.66), KC.skin);
  place(snout, 0.86, 0.06, 0);
  const snoutTip = armor(head, new T.BoxGeometry(0.34, 0.32, 0.52), KC.skinD);
  place(snoutTip, 1.42, 0.04, 0);

  /* 眉脊 / 眼 / 鼻孔 */
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1;
    const brow = armor(head, new T.BoxGeometry(0.54, 0.18, 0.22), KC.skinD);
    place(brow, 0.60, 0.38, side * 0.34, 0, 0, 0.14);

    const eye = armor(head, new T.SphereGeometry(0.115, 12, 10), KC.eye, {
      ol: false, emissive: KC.eye, ei: 1.8
    });
    place(eye, 0.84, 0.22, side * 0.34);

    const eg = glowSprite(0xffd257, 0.8, 0.75);
    eg.position.set(0.88, 0.22, side * 0.34);
    head.add(eg);
    kaijuAnim.eyeGlow.push(eg);

    const nostril = armor(head, new T.SphereGeometry(0.07, 8, 6), KC.skinD, { ol: false });
    place(nostril, 1.48, 0.14, side * 0.16);
  }

  /* 上颚牙 */
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    for (let s = -1; s <= 1; s += 2) {
      const fang = armor(head, new T.ConeGeometry(0.055, 0.24 + 0.10 * Math.sin(t * Math.PI), 5), KC.claw, { ol: false });
      place(fang, 0.60 + t * 0.76, -0.12, s * (0.31 - t * 0.10), 0, 0, Math.PI);
    }
  }

  /* 下颚（张口咆哮） */
  const jaw = new T.Group();
  jaw.position.set(0.26, -0.20, 0);
  jaw.rotation.z = 0.40;
  head.add(jaw);
  kaijuAnim.jaw = jaw;

  const jawBone = armor(jaw, new T.BoxGeometry(1.14, 0.26, 0.58), KC.skin);
  place(jawBone, 0.56, -0.08, 0);
  const jawChin = armor(jaw, new T.BoxGeometry(0.98, 0.18, 0.46), KC.bellyD);
  place(jawChin, 0.54, -0.22, 0);

  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    for (let s = -1; s <= 1; s += 2) {
      const fang = armor(jaw, new T.ConeGeometry(0.05, 0.22, 5), KC.claw, { ol: false });
      place(fang, 0.24 + t * 0.72, 0.02, s * (0.27 - t * 0.09), 0, 0, 0);
    }
  }

  /* 口腔 + 原子能量 */
  const mouthCavity = armor(head, new T.SphereGeometry(0.32, 12, 10), KC.mouth, { ol: false });
  mouthCavity.scale.set(1.9, 0.72, 0.92);
  place(mouthCavity, 0.86, -0.10, 0);

  const throatGlow = glowSprite(0xff8a3a, 1.7, 0.85);
  throatGlow.position.set(1.02, -0.12, 0);
  head.add(throatGlow);
  kaijuAnim.throatGlow = throatGlow;

  const throatCore = glowSprite(0xfff0d0, 0.75, 0.95);
  throatCore.position.set(1.08, -0.12, 0);
  head.add(throatCore);
  kaijuAnim.throatCore = throatCore;

  /* ---------------- 前肢 / 利爪 ---------------- */
  function kaijuArm(side, reach) {
    const shoulder = new T.Group();
    shoulder.position.set(0.52, 0.32, side * 0.94);
    body.add(shoulder);

    const joint = armor(shoulder, new T.SphereGeometry(0.32, 12, 10), KC.skin);
    place(joint, 0, 0, 0);

    const upper = new T.Group();
    upper.rotation.z = reach ? 1.02 : 1.30;
    upper.rotation.x = side * -0.20;
    shoulder.add(upper);

    const upperMesh = armor(upper, new T.CylinderGeometry(0.19, 0.27, 1.00, 12), KC.skin);
    place(upperMesh, 0, -0.50, 0);

    const elbow = new T.Group();
    elbow.position.set(0, -1.00, 0);
    elbow.rotation.z = reach ? -1.72 : -1.44;
    upper.add(elbow);

    const elbowJ = armor(elbow, new T.SphereGeometry(0.20, 10, 8), KC.skinD);
    place(elbowJ, 0, 0, 0);

    const foreMesh = armor(elbow, new T.CylinderGeometry(0.14, 0.21, 0.92, 12), KC.skin);
    place(foreMesh, 0, -0.46, 0);

    const palm = new T.Group();
    palm.position.set(0, -0.92, 0);
    palm.rotation.z = reach ? 0.62 : 0.95;
    elbow.add(palm);

    const palmMesh = armor(palm, new T.BoxGeometry(0.34, 0.24, 0.42), KC.skinD);
    place(palmMesh, 0.06, -0.06, 0);

    for (let i = -1; i <= 1; i++) {
      const claw = armor(palm, new T.ConeGeometry(0.08, 0.62, 6), KC.claw);
      place(claw, 0.10, -0.36, i * 0.14, 0, 0, 0.20 + (reach ? 0.30 : 0));
      claw.rotation.y = i * 0.16;
    }
    return palm;
  }
  kaijuArm(1, true);
  kaijuArm(-1, false);

  /* ---------------- 长尾 ---------------- */
  const tailRoot = new T.Group();
  tailRoot.position.set(-1.15, 2.45, 0);
  tailRoot.rotation.z = 0.12;
  kaiju.add(tailRoot);

  let parent = tailRoot;
  const SEG = 11;
  for (let i = 0; i < SEG; i++) {
    const t = i / SEG;
    const seg = new T.Group();
    seg.position.set(-(0.82 - t * 0.30), 0, 0);
    seg.rotation.y = 0.16 + t * 0.11;
    seg.rotation.z = -0.10 - t * 0.05;
    parent.add(seg);

    const r0 = 0.70 - t * 0.54;
    const r1 = r0 * 0.80;
    const geo = new T.CylinderGeometry(r1, r0, 0.92 - t * 0.22, 10);
    geo.rotateZ(Math.PI / 2);
    const segMesh = armor(seg, geo, KC.skin);
    place(segMesh, -0.46, 0, 0);

    /* 尾部小背鳍 */
    if (i > 0 && i % 2 === 0) {
      const ts = 1 - t;
      const mat = toonMat(KC.plateTip, { emissive: 0x2fd6ff, ei: 0.3 }).clone();
      const pg = cel(plateGeo(0.05), 0, { mat: mat, olSize: 1.10 });
      pg.scale.set(0.30 + ts * 0.26, 0.30 + ts * 0.30, 1);
      pg.position.set(-0.44, r0 * 0.80, 0);
      pg.rotation.z = 0.55;
      seg.add(pg);
      kaijuAnim.spikes.push({ mesh: pg, mat: mat, u: t * 0.5 });
    }

    kaijuAnim.tailSegs.push(seg);
    parent = seg;
  }

  const tailGlow = glowSprite(0x3fd9ff, 1.3, 0.45);
  tailGlow.position.set(-0.7, 0.05, 0);
  parent.add(tailGlow);
  kaijuAnim.tailGlow = tailGlow;

  /* ---------------- 背脊骨刺（枫叶形，沿脊背弧线递进） ---------------- */
  const curve = new T.CatmullRomCurve3([
    new T.Vector3(-1.42, -0.55, 0),
    new T.Vector3(-1.32, 0.42, 0),
    new T.Vector3(-0.95, 1.10, 0),
    new T.Vector3(-0.30, 1.52, 0),
    new T.Vector3(0.30, 1.52, 0),
    new T.Vector3(0.68, 1.32, 0)
  ]);

  const PLATE_N = 9;
  for (let i = 0; i < PLATE_N; i++) {
    const t = i / (PLATE_N - 1);
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    const tilt = Math.atan2(tan.y, tan.x);

    /* 中列大鳍 */
    const scaleMid = 0.36 + Math.sin(Math.min(1, t * 1.08) * Math.PI * 0.92) * 0.62;
    const matMid = toonMat(KC.plate, { emissive: 0x2fd6ff, ei: 0.10 }).clone();
    const mid = cel(plateGeo(0.07), 0, { mat: matMid, olSize: 1.09 });
    mid.scale.setScalar(scaleMid);
    mid.position.set(p.x - 0.10, p.y + 0.10, 0);
    mid.rotation.z = tilt + 0.10;
    body.add(mid);
    kaijuAnim.spikes.push({ mesh: mid, mat: matMid, u: 0.44 + t * 0.56 });

    /* 左右侧列小鳍 */
    for (const side of [-1, 1]) {
      const matSide = toonMat(KC.plateTip, { emissive: 0x2fd6ff, ei: 0.09 }).clone();
      const sidePlate = cel(plateGeo(0.055), 0, { mat: matSide, olSize: 1.09 });
      sidePlate.scale.setScalar(scaleMid * 0.50);
      sidePlate.position.set(p.x - 0.04, p.y - 0.16, side * 0.44 * (0.9 + scaleMid * 0.2));
      sidePlate.rotation.z = tilt + 0.04;
      sidePlate.rotation.y = side * 0.34;
      body.add(sidePlate);
      kaijuAnim.spikes.push({ mesh: sidePlate, mat: matSide, u: 0.44 + t * 0.56 });
    }
  }

  /* 背脊辉光带 */
  const spineGlow = glowSprite(0x49dfff, 3.0, 0.13);
  spineGlow.position.set(-0.55, 1.05, 0);
  spineGlow.scale.set(2.2, 2.6, 1);
  body.add(spineGlow);
  kaijuAnim.spineGlow = spineGlow;

  /* 鳍尖光点 */
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const p = curve.getPoint(t * 0.92 + 0.04);
    const dot = glowSprite(0xa9f4ff, 0.42, 0.5);
    dot.position.set(p.x - 0.12, p.y + 0.34, 0);
    body.add(dot);
    kaijuAnim.spikeDots.push({ sprite: dot, u: 0.44 + t * 0.56 });
  }

  kaijuAnim.feet = [new T.Vector3(2.9, 0, 0.7), new T.Vector3(2.3, 0, -1.7)];
})();
