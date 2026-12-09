/* ==========================================================================
   暴风雨海面 · 危险流浪者大战哥斯拉  ——  三渲二微缩景观
   ========================================================================== */
'use strict';
const T = window.THREE;

/* ---------- 画布 / 渲染器 ---------- */
const canvas = document.createElement('canvas');
document.body.appendChild(canvas);

const renderer = new T.WebGLRenderer({
  canvas: canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.setClearColor(0x0a1420, 1);

const scene = new T.Scene();
scene.fog = new T.FogExp2(0x0d1826, 0.0150);

const camera = new T.PerspectiveCamera(41, 1, 0.1, 260);

/* ---------- 三渲二 材质工具 ---------- */
const TOON_GRAD = (function () {
  const steps = [0.26, 0.5, 0.74, 0.94];
  const data = new Uint8Array(steps.length * 4);
  steps.forEach(function (s, i) {
    const v = Math.round(s * 255);
    data[i * 4] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  });
  const tex = new T.DataTexture(data, steps.length, 1, T.RGBAFormat);
  tex.minFilter = T.NearestFilter;
  tex.magFilter = T.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
})();

const OL_MAT = new T.MeshBasicMaterial({
  color: 0x0a0d15,
  side: T.BackSide
});

const _matCache = new Map();

function toonMat(color, o) {
  o = o || {};
  const emissive = o.emissive !== undefined ? o.emissive : 0x000000;
  const ei = o.ei !== undefined ? o.ei : 0;
  const opacity = o.opacity !== undefined ? o.opacity : 1;
  const key = [color, emissive, ei, opacity, o.flat ? 1 : 0].join('|');
  let m = _matCache.get(key);
  if (m) return m;
  m = new T.MeshToonMaterial({
    color: color,
    gradientMap: TOON_GRAD,
    emissive: emissive,
    emissiveIntensity: ei,
    transparent: opacity < 1,
    opacity: opacity
  });
  _matCache.set(key, m);
  return m;
}

/* 卡通分件：主网格 + 反壳描边 */
function cel(geo, color, o) {
  o = o || {};
  const g = new T.Group();
  const m = new T.Mesh(geo, o.mat || toonMat(color, o));
  g.add(m);
  g.userData.mesh = m;
  if (o.ol !== false) {
    const s = o.olSize || 1.055;
    const om = new T.Mesh(geo, OL_MAT);
    om.scale.multiplyScalar(s);
    g.add(om);
    g.userData.outline = om;
  }
  return g;
}

function place(obj, x, y, z, rx, ry, rz) {
  obj.position.set(x || 0, y || 0, z || 0);
  obj.rotation.set(rx || 0, ry || 0, rz || 0);
  return obj;
}

const rnd = function (a, b) { return a + Math.random() * (b - a); };
const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

/* 发光贴图（柔光膨胀点） */
const GLOW_TEX = (function () {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.72)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.24)');
  g.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
})();

function glowSprite(color, size, opacity) {
  const m = new T.SpriteMaterial({
    map: GLOW_TEX,
    color: color,
    transparent: true,
    opacity: opacity === undefined ? 0.85 : opacity,
    blending: T.AdditiveBlending,
    depthWrite: false,
    fog: false
  });
  const s = new T.Sprite(m);
  s.scale.setScalar(size || 1);
  return s;
}

/* ---------- 自由观察控制（旋转 / 缩放 / 平移） ---------- */
const view = { theta: 0.42, phi: 1.02, radius: 24.0, ty: 2.2 };
const viewGoal = { theta: 0.42, phi: 1.02, radius: 24.0, ty: 2.2 };
const panOffset = new T.Vector3(0, 0, 0);
const panGoal = new T.Vector3(0, 0, 0);
window.__view = viewGoal;  // 调试/测试钩子
const target = new T.Vector3(0, 2.2, 0);

(function bindControls() {
  const pointers = new Map();
  let mode = 0; // 1 = rotate, 2 = pan
  let lastX = 0, lastY = 0, pinchDist = 0;

  function startPinch() {
    const it = pointers.values();
    const a = it.next().value, b = it.next().value;
    pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
  }

  canvas.addEventListener('pointerdown', function (e) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastX = e.clientX;
    lastY = e.clientY;
    if (pointers.size === 1) mode = (e.button === 2 || e.shiftKey) ? 2 : 1;
    if (pointers.size === 2) { mode = 3; startPinch(); }
  });

  canvas.addEventListener('pointermove', function (e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (mode === 3 && pointers.size >= 2) {
      const it = pointers.values();
      const a = it.next().value, b = it.next().value;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDist > 0) {
        viewGoal.radius = clamp(viewGoal.radius * (pinchDist / Math.max(d, 1)), 8.5, 44);
      }
      pinchDist = d;
      return;
    }

    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;

    if (mode === 1) {
      viewGoal.theta -= dx * 0.0062;
      viewGoal.phi = clamp(viewGoal.phi - dy * 0.0052, 0.24, 1.45);
    } else if (mode === 2) {
      const k = viewGoal.radius * 0.0016;
      const ct = Math.cos(viewGoal.theta), st = Math.sin(viewGoal.theta);
      panGoal.x -= (ct * dx) * k;
      panGoal.z -= (st * dx) * k;
      panGoal.y += dy * k;
      panGoal.y = clamp(panGoal.y, -4, 8);
      panGoal.x = clamp(panGoal.x, -8, 8);
      panGoal.z = clamp(panGoal.z, -8, 8);
    }
  });

  function release(e) {
    pointers.delete(e.pointerId);
    if (pointers.size === 0) mode = 0;
    else if (pointers.size === 1) { mode = 1; const p = pointers.values().next().value; lastX = p.x; lastY = p.y; }
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', release);
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    viewGoal.radius = clamp(viewGoal.radius * (1 + e.deltaY * 0.0011), 8.5, 44);
  }, { passive: false });
})();

function updateCamera(dt) {
  const k = 1 - Math.pow(0.0018, dt);
  view.theta += (viewGoal.theta - view.theta) * k;
  view.phi += (viewGoal.phi - view.phi) * k;
  view.radius += (viewGoal.radius - view.radius) * k;
  panOffset.lerp(panGoal, k);

  target.set(panOffset.x, 2.2 + panOffset.y, panOffset.z);
  const sinP = Math.sin(view.phi);
  camera.position.set(
    target.x + view.radius * sinP * Math.sin(view.theta),
    target.y + view.radius * Math.cos(view.phi),
    target.z + view.radius * sinP * Math.cos(view.theta)
  );
  camera.lookAt(target);
}

/* ---------- 灯光 ---------- */
const hemi = new T.HemisphereLight(0x3c5578, 0x05080f, 0.70);
scene.add(hemi);

const keyLight = new T.DirectionalLight(0x9dbcff, 1.28);
keyLight.position.set(14, 20, 11);
scene.add(keyLight);

const rimLight = new T.DirectionalLight(0x2aa8cc, 1.35);
rimLight.position.set(-13, 7, -14);
scene.add(rimLight);

const bounceLight = new T.DirectionalLight(0x0f2740, 0.6);
bounceLight.position.set(0, -6, 4);
scene.add(bounceLight);

const boltLight = new T.DirectionalLight(0xcfe4ff, 0);
boltLight.position.set(-18, 16, -24);
scene.add(boltLight);

/* ==========================================================================
   天空 / 风暴
   ========================================================================== */
const skyUniforms = {
  uTime: { value: 0 },
  uFlash: { value: 0 },
  uTop: { value: new T.Color(0x05090f) },
  uMid: { value: new T.Color(0x0d1c2c) },
  uLow: { value: new T.Color(0x1b2f42) },
  uGlow: { value: new T.Color(0x6d8ea8) }
};

const sky = new T.Mesh(
  new T.SphereGeometry(96, 40, 24),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: skyUniforms,
    vertexShader: [
      'varying vec3 vDir;',
      'void main(){',
      '  vDir = normalize(position);',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform float uTime; uniform float uFlash;',
      'uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uLow; uniform vec3 uGlow;',
      'varying vec3 vDir;',
      'float hash(vec2 p){ p = fract(p*vec2(233.31,431.77)); p += dot(p, p+37.19); return fract(p.x*p.y); }',
      'float noise(vec2 p){',
      '  vec2 i = floor(p); vec2 f = fract(p);',
      '  f = f*f*(3.0-2.0*f);',
      '  float a = hash(i), b = hash(i+vec2(1.0,0.0)), c = hash(i+vec2(0.0,1.0)), d = hash(i+vec2(1.0,1.0));',
      '  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);',
      '}',
      'void main(){',
      '  float h = clamp(vDir.y*0.5+0.5, 0.0, 1.0);',
      '  vec3 col = mix(uLow, uMid, smoothstep(0.46, 0.62, h));',
      '  col = mix(col, uTop, smoothstep(0.6, 0.95, h));',
      '  float hor = 1.0 - smoothstep(0.44, 0.56, h);',
      '  col = mix(col, uGlow, hor*0.5);',
      // 云带
      '  vec2 uv = vDir.xz / max(abs(vDir.y)+0.22, 0.16);',
      '  float t = uTime*0.035;',
      '  float n1 = noise(uv*1.15 + vec2(t*1.6, t*0.7));',
      '  float n2 = noise(uv*2.7 - vec2(t*2.4, t*1.2));',
      '  float cl = smoothstep(0.46, 0.86, n1*0.65 + n2*0.45);',
      '  cl *= smoothstep(0.5, 0.75, h);',
      '  vec3 cloudCol = mix(col*0.42, col*1.25 + vec3(0.06,0.09,0.13), cl);',
      '  vec3 c2 = smoothstep(0.66, 0.98, n2*0.8 + n1*0.3) * cloudCol * 0.55;',
      '  col = mix(cloudCol, col, 0.18) + c2*0.35;',
      // 闪电
      '  col += vec3(0.72,0.82,1.0) * uFlash * (0.35 + cl*0.9);',
      '  col += vec3(0.05,0.12,0.2) * hor;',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n')
  })
);
scene.add(sky);

/* 云层雾片（低空翻卷） */
const cloudSheet = new T.Group();
(function buildClouds() {
  const geo = new T.PlaneGeometry(1, 1);
  const mat = new T.MeshBasicMaterial({
    map: GLOW_TEX,
    color: 0x4a6a8c,
    transparent: true,
    opacity: 0.1,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false
  });
  for (let i = 0; i < 14; i++) {
    const m = new T.Mesh(geo, mat);
    const a = (i / 14) * Math.PI * 2 + rnd(-0.2, 0.2);
    const r = rnd(26, 42);
    m.position.set(Math.cos(a) * r, rnd(6, 16), Math.sin(a) * r);
    m.scale.set(rnd(20, 34), rnd(5, 10), 1);
    m.rotation.z = rnd(-0.3, 0.3);
    m.userData.spin = rnd(-0.02, 0.02);
    cloudSheet.add(m);
  }
})();
scene.add(cloudSheet);

/* ==========================================================================
   正方形深海切片底座
   ========================================================================== */
const BASE = 20;        // 海面边长
const BASE_HALF = BASE / 2;
const SLAB_DEPTH = 6.4; // 切片厚度
const battleCenter = new T.Vector3(0, 0, 0);

const slabUniforms = {
  uTime: { value: 0 },
  uFlash: { value: 0 },
  uTop: { value: new T.Color(0x10344a) },
  uDeep: { value: new T.Color(0x0a2333) },
  uAbyss: { value: new T.Color(0x061420) },
  uRock: { value: new T.Color(0x1b2230) },
  uLight: { value: new T.Color(0x4aa6c4) }
};

const slabMat = new T.ShaderMaterial({
  uniforms: slabUniforms,
  vertexShader: [
    'varying vec3 vW; varying vec3 vN;',
    'void main(){',
    '  vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  vW = wp.xyz;',
    '  vN = normalize(mat3(modelMatrix) * normal);',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n'),
  fragmentShader: [
    'uniform float uTime; uniform float uFlash;',
    'uniform vec3 uTop; uniform vec3 uDeep; uniform vec3 uAbyss; uniform vec3 uRock; uniform vec3 uLight;',
    'varying vec3 vW; varying vec3 vN;',
    'float hash(vec2 p){ p = fract(p*vec2(127.1,311.7)); p += dot(p,p+34.7); return fract(p.x*p.y); }',
    'void main(){',
    '  float y = vW.y;',
    '  float t = clamp((y + 7.0)/7.0, 0.0, 1.0);',   // 0 底部 1 顶部
    '  vec3 col = mix(uAbyss, uDeep, smoothstep(0.1, 0.72, t));',
    '  col = mix(col, uTop, smoothstep(0.64, 0.98, t));',
    // 切面的赛璐珞分层（水平光带）
    '  float bandA = smoothstep(0.55, 0.98, sin(y*2.35 + 0.6)*0.5+0.5);',
    '  float bandB = smoothstep(0.72, 1.0, sin(y*5.1 - 1.2)*0.5+0.5);',
    '  col += uLight * (bandA*0.11 + bandB*0.06) * smoothstep(0.1, 0.8, t);',
    // 垂直光柱
    '  float ang = atan(vW.z, vW.x);',
    '  float ray = smoothstep(0.75, 1.0, sin(ang*9.0 + uTime*0.25)*0.5+0.5);',
    '  col += uLight * ray * 0.07 * smoothstep(0.25, 0.95, t);',
    // 深海颗粒
    '  vec2 g = floor(vW.xz*3.0 + vW.y*1.4);',
    '  float dust = hash(g);',
    '  col += uLight * step(0.985, dust) * 0.5 * smoothstep(0.1, 0.8, t);',
    // 底部岩层
    '  float rockLine = 0.16 + 0.05*sin(vW.x*1.7) + 0.04*sin(vW.z*2.3+1.1);',
    '  float rockM = 1.0 - smoothstep(rockLine-0.03, rockLine+0.02, t);',
    '  vec3 rockCol = mix(uRock, vec3(0.06,0.07,0.10), smoothstep(0.0, 0.12, t));',
    '  rockCol += uLight * step(0.93, hash(floor(vW.xz*6.0))) * 0.12;',
    '  col = mix(col, rockCol, rockM);',
    // 顶沿涌浪亮边
    '  float lip = smoothstep(0.965, 1.0, t);',
    '  col = mix(col, vec3(0.62,0.86,0.95), lip*0.85);',
    '  col += vec3(0.6,0.85,1.0)*uFlash*0.25;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n')
});

(function buildSlab() {
  const body = new T.Mesh(new T.BoxGeometry(BASE, SLAB_DEPTH, BASE), slabMat);
  body.position.y = -SLAB_DEPTH / 2 - 0.08;
  scene.add(body);

  // 底座底部收边（暗色基座，强化"可收藏模型"感）
  const plinth = new T.Mesh(
    new T.BoxGeometry(BASE + 1.1, 0.75, BASE + 1.1),
    toonMat(0x131a26, {})
  );
  plinth.position.y = -SLAB_DEPTH - 0.45;
  scene.add(plinth);

  const plinthEdge = new T.Mesh(
    new T.BoxGeometry(BASE + 1.35, 0.26, BASE + 1.35),
    toonMat(0x2b3a4d, { emissive: 0x1b6a86, ei: 0.5 })
  );
  plinthEdge.position.y = -SLAB_DEPTH - 0.85;
  scene.add(plinthEdge);

  // 四条竖向棱线，强调方形边界
  const edgeMat = new T.MeshBasicMaterial({ color: 0x77c6de, transparent: true, opacity: 0.5, fog: false });
  for (let i = 0; i < 4; i++) {
    const edge = new T.Mesh(new T.BoxGeometry(0.075, SLAB_DEPTH, 0.075), edgeMat);
    const sx = i < 2 ? 1 : -1;
    const sz = i % 2 === 0 ? 1 : -1;
    edge.position.set(sx * BASE_HALF, -SLAB_DEPTH / 2 - 0.1, sz * BASE_HALF);
    scene.add(edge);
  }
})();

/* ==========================================================================
   海面（三渲二波浪）
   ========================================================================== */
const waterUniforms = {
  uTime: { value: 0 },
  uFlash: { value: 0 },
  uBattle: { value: new T.Vector3(0, 0, 0) },
  uDeep: { value: new T.Color(0x061722) },
  uMid: { value: new T.Color(0x0e3348) },
  uLight: { value: new T.Color(0x2c7d97) },
  uFoam: { value: new T.Color(0xdff2fb) },
  uSky: { value: new T.Color(0x39607a) },
  uGlowA: { value: new T.Color(0xff7a2e) },
  uGlowB: { value: new T.Color(0x35d6ff) },
  uMecha: { value: new T.Vector3(-2.7, 0, 0.5) },
  uKaiju: { value: new T.Vector3(2.9, 0, -0.4) }
};

const WAVE_GLSL = [
  'float waveH(vec2 q, float t){',
  '  float h = 0.0;',
  '  h += sin(q.x*0.42 + t*0.85)*0.235;',
  '  h += sin(q.y*0.55 - t*1.05)*0.20;',
  '  h += sin((q.x+q.y)*0.78 + t*1.6)*0.115;',
  '  h += sin((q.x*0.62 - q.y*1.2)*1.42 - t*2.15)*0.075;',
  '  h += sin((q.x*1.5 + q.y*0.4)*2.6 + t*3.1)*0.030;',
  '  h += sin((q.x*3.1 - q.y*2.2)*1.9 + t*2.4)*0.016;',
  '  return h;',
  '}'
].join('\n');

const waterMat = new T.ShaderMaterial({
  uniforms: waterUniforms,
  vertexShader: [
    'uniform float uTime; uniform vec3 uBattle; uniform vec3 uMecha; uniform vec3 uKaiju;',
    'varying vec3 vW; varying vec3 vN; varying float vH; varying vec2 vQ;',
    WAVE_GLSL,
    'float turbulence(vec2 q, float t){',
    '  float h = 0.0;',
    '  float r1 = length(q - uBattle.xz);',
    '  h += sin(r1*2.05 - t*3.35)*0.175*exp(-r1*0.40);',
    '  h += sin(r1*4.4 - t*5.1)*0.055*exp(-r1*0.52);',
    '  float r2 = length(q - uMecha.xz);',
    '  h += sin(r2*3.4 - t*4.2)*0.075*exp(-r2*0.75);',
    '  float r3 = length(q - uKaiju.xz);',
    '  h += sin(r3*3.1 - t*3.8)*0.085*exp(-r3*0.70);',
    '  return h;',
    '}',
    'float totalH(vec2 q, float t){ return waveH(q,t) + turbulence(q,t); }',
    'void main(){',
    '  vec3 p = position;',
    '  vec2 q = p.xz;',
    '  float h = totalH(q, uTime);',
    '  p.y += h;',
    '  float e = 0.28;',
    '  float dx = totalH(q + vec2(e,0.0), uTime) - totalH(q - vec2(e,0.0), uTime);',
    '  float dz = totalH(q + vec2(0.0,e), uTime) - totalH(q - vec2(0.0,e), uTime);',
    '  vN = normalize(vec3(-dx/(2.0*e), 1.0, -dz/(2.0*e)));',
    '  vH = h;',
    '  vQ = q;',
    '  vec4 wp = modelMatrix * vec4(p, 1.0);',
    '  vW = wp.xyz;',
    '  gl_Position = projectionMatrix * viewMatrix * wp;',
    '}'
  ].join('\n'),
  fragmentShader: [
'uniform float uTime; uniform float uFlash;',
'uniform vec3 uDeep; uniform vec3 uMid; uniform vec3 uLight; uniform vec3 uFoam; uniform vec3 uSky;',
'uniform vec3 uGlowA; uniform vec3 uGlowB;',
'uniform vec3 uMecha; uniform vec3 uKaiju;',
'varying vec3 vW; varying vec3 vN; varying float vH; varying vec2 vQ;',
'float hash(vec2 p){ p = fract(p*vec2(127.1,311.7)); p += dot(p,p+34.7); return fract(p.x*p.y); }',
'void main(){',
'  vec3 N = normalize(vN);',
'  vec3 V = normalize(cameraPosition - vW);',
'  vec3 L = normalize(vec3(0.40, 0.88, 0.26));',
'  float d = dot(N, L);',
'  float ndv = clamp(dot(N, V), 0.0, 1.0);',
'  vec3 col = uDeep;',
'  col = mix(col, uMid, step(0.42, d));',
'  col = mix(col, uLight, step(0.84, d));',
'  col = mix(col, mix(uLight, uFoam, 0.55), step(0.965, d));',
'  float bw = step(0.42, d) * (1.0 - step(0.48, d)) + step(0.84, d) * (1.0 - step(0.90, d));',
'  col *= 1.0 - 0.16 * bw;',
'  float band = smoothstep(0.40, 0.45, vH) * (1.0 - smoothstep(0.50, 0.57, vH));',
'  float stripe = 0.45 + 0.55 * sin(vQ.x * 4.2 + vQ.y * 3.0 + uTime * 1.5);',
'  col = mix(col, uFoam, clamp(band * stripe, 0.0, 1.0) * 0.85);',
'  float dC = length(vQ);',
'  float churn = smoothstep(0.34, 0.52, vH) * exp(-dC * 0.30);',
'  col = mix(col, uFoam, churn * 0.55);',
'  float e = max(abs(vW.x), abs(vW.z));',
'  float pulse = 0.5 + 0.5 * sin(e * 2.0 - uTime * 1.9);',
'  float lip = smoothstep(BASE_HALF - 1.25, BASE_HALF - 0.05, e);',
'  col = mix(col, uFoam, clamp(lip * (0.38 + 0.40 * pulse), 0.0, 1.0));',
'  float lip2 = smoothstep(BASE_HALF - 2.1, BASE_HALF - 1.85, e) * (1.0 - smoothstep(BASE_HALF - 1.8, BASE_HALF - 1.55, e));',
'  col = mix(col, uLight, lip2 * 0.6);',
'  vec2 cell = floor(vQ * 1.1);',
'  vec2 f = fract(vQ * 1.1) - 0.5;',
'  float ph = fract(uTime * 0.7 + hash(cell));',
'  float rip = smoothstep(0.09, 0.0, abs(length(f) - ph * 0.44)) * (1.0 - ph);',
'  col = mix(col, uFoam * 0.85, rip * 0.20);',
'  vec3 H = normalize(L + V);',
'  float spec = pow(max(dot(N, H), 0.0), 34.0);',
'  col += vec3(1.0, 0.99, 0.95) * step(0.62, spec) * 0.40;',
'  col = mix(col, uSky, pow(1.0 - ndv, 4.0) * 0.30);',
'  float dM = length(vQ - uMecha.xz);',
'  float dK = length(vQ - uKaiju.xz);',
'  col += uGlowA * exp(-dM * 0.55) * 0.22 * (0.7 + 0.3 * sin(uTime * 5.0));',
'  col += uGlowB * exp(-dK * 0.52) * 0.24 * (0.7 + 0.3 * sin(uTime * 4.2 + 1.5));',
'  col += uFoam * smoothstep(0.90, 1.0, sin(dM * 3.4 - uTime * 3.4) * 0.5 + 0.5) * exp(-dM * 0.62) * 0.30;',
'  col += uFoam * smoothstep(0.90, 1.0, sin(dK * 3.1 - uTime * 3.0 + 2.0) * 0.5 + 0.5) * exp(-dK * 0.62) * 0.30;',
'  col += vec3(0.55, 0.76, 1.0) * uFlash * 0.45;',
'  gl_FragColor = vec4(col, 1.0);',
'}'
  ].join('\n')
});
waterMat.defines = { BASE_HALF: BASE_HALF.toFixed(2) };

const waterGeo = new T.PlaneGeometry(BASE, BASE, 128, 128);
waterGeo.rotateX(-Math.PI / 2);
const water = new T.Mesh(waterGeo, waterMat);
water.position.y = 0.02;
scene.add(water);

/* ---------- 动漫雨丝 ---------- */
(function buildRain() {
  const COUNT = 620;
  const pos = new Float32Array(COUNT * 2 * 3);
  const tail = new Float32Array(COUNT * 2);
  const seed = new Float32Array(COUNT * 2);
  const area = BASE * 0.95;

  for (let i = 0; i < COUNT; i++) {
    const x = rnd(-area / 2, area / 2);
    const z = rnd(-area / 2, area / 2);
    const y = rnd(0, 24);
    const s = Math.random();
    for (let k = 0; k < 2; k++) {
      const idx = (i * 2 + k) * 3;
      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
      tail[i * 2 + k] = k;
      seed[i * 2 + k] = s;
    }
  }

  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('aTail', new T.BufferAttribute(tail, 1));
  g.setAttribute('aSeed', new T.BufferAttribute(seed, 1));

  const m = new T.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFlash: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
    vertexShader: [
      'uniform float uTime;',
      'attribute float aTail; attribute float aSeed;',
      'varying float vA;',
      'void main(){',
      '  float speed = 15.0 + aSeed*13.0;',
      '  float y = mod(position.y - uTime*speed, 26.0);',
      '  vec3 p = vec3(position.x + (26.0-y)*0.10, y, position.z + (26.0-y)*0.035);',
      '  p.y += aTail*1.05;',
      '  p.x += aTail*0.16;',
      '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
      '  vA = (1.0 - aTail*0.75) * smoothstep(0.0, 5.0, y) * 0.42;',
      '  gl_Position = projectionMatrix * mv;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform float uFlash;',
      'varying float vA;',
      'void main(){',
      '  vec3 c = mix(vec3(0.70,0.86,1.0), vec3(1.0), uFlash);',
      '  gl_FragColor = vec4(c, vA * (0.85 + uFlash*1.4));',
      '}'
    ].join('\n')
  });

  const rain = new T.LineSegments(g, m);
  rain.frustumCulled = false;
  scene.add(rain);
  window.__rainMat = m;
})();
