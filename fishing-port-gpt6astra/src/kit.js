import * as THREE from 'three';
import { mergeGeometries } from '../libs/BufferGeometryUtils.js';

export { THREE };
export const TAU = Math.PI * 2;
let seed = 73091;
export function rand(a = 0, b = 1) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return a + (b - a) * seed / 4294967296;
}
export const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const ramp = new THREE.DataTexture(new Uint8Array([124, 185, 227, 255]), 4, 1, THREE.RedFormat);
ramp.needsUpdate = true;
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
export const toon = (color, extra = {}) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra });
export const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
export const mats = {
  chalk: toon('#eeeee1'), white: toon('#fff9e6'), concrete: toon('#bac8c2'), edge: toon('#d8ddcc'),
  wall: toon('#e4dfc7'), stone: toon('#839f99'), dark: toon('#28575c'), ink: toon('#25464c'),
  teal: toon('#579a96'), blue: toon('#377f97'), rust: toon('#b5774e'), red: toon('#d3634a'),
  yellow: toon('#edbf55'), brass: toon('#bc9d58'), rope: toon('#b4a078'), wood: toon('#a98d61'),
  roof: toon('#4d7779'), leaf: toon('#74a67d'), leafLight: toon('#99bd84'), leafDark: toon('#487f70'),
  sand: toon('#a7c3b1'), tire: toon('#34494a'), metal: toon('#9caead'), silver: toon('#d5dfd7'),
  glass: basic('#c5ede1', { transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }),
  wet: new THREE.MeshStandardMaterial({ color: '#a2c7bb', roughness: 0.17, metalness: 0.22, transparent: true, opacity: 0.48 }),
  glow: basic('#f3dda1'), foam: basic('#e8f7df', { transparent: true, opacity: 0.7, depthWrite: false }),
};
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const sphereGeo = new THREE.IcosahedronGeometry(1, 1);
export function mesh(parent, geo, mat, x = 0, y = 0, z = 0, outline = false) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = !mat.transparent;
  m.receiveShadow = true;
  parent.add(m);
  if (outline) {
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 28), lineMaterial);
    m.add(edges);
  }
  return m;
}
const lineMaterial = new THREE.LineBasicMaterial({ color: '#375c5b', transparent: true, opacity: 0.24 });
export function box(p, w, h, d, x, y, z, mat = mats.chalk, outline = false) {
  const m = mesh(p, boxGeo, mat, x, y, z);
  m.scale.set(w, h, d);
  if (outline) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), lineMaterial));
  return m;
}
export function ball(p, r, x, y, z, mat = mats.chalk, scale = [1, 1, 1]) {
  const m = mesh(p, sphereGeo, mat, x, y, z);
  m.scale.set(r * scale[0], r * scale[1], r * scale[2]);
  return m;
}
export function cyl(p, r1, r2, h, x, y, z, mat = mats.chalk, sides = 12) {
  return mesh(p, new THREE.CylinderGeometry(r1, r2, h, sides), mat, x, y, z);
}
export function rod(p, a, b, radius = 0.03, mat = mats.ink, sides = 6) {
  const va = vec(...a), vb = vec(...b), delta = vb.clone().sub(va);
  const m = cyl(p, radius, radius, delta.length(), ...va.add(vb).multiplyScalar(0.5).toArray(), mat, sides);
  m.quaternion.setFromUnitVectors(vec(0, 1, 0), delta.normalize());
  return m;
}
export function ring(p, radius, tube, x, y, z, mat = mats.tire, rotation = [0, 0, 0]) {
  const m = mesh(p, new THREE.TorusGeometry(radius, tube, 6, 20), mat, x, y, z);
  m.rotation.set(...rotation);
  return m;
}
export function curve(p, points, radius, mat, segments = 32) {
  return mesh(p, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(v => vec(...v))), segments, radius, 5, false), mat);
}
export function group(parent, x = 0, y = 0, z = 0, angle = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = angle; parent.add(g); return g;
}
export function label(p, text, w, h, x, y, z, options = {}) {
  const c = document.createElement('canvas'); c.width = options.width || 512; c.height = Math.round(c.width * h / w);
  const ctx = c.getContext('2d');
  ctx.fillStyle = options.bg || '#e5e4cc'; ctx.fillRect(0, 0, c.width, c.height);
  if (options.draw) options.draw(ctx, c.width, c.height);
  else {
    ctx.fillStyle = options.fg || '#386167'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const lines = text.split('\n');
    ctx.font = `${options.bold === false ? '' : '600'} ${Math.round(c.height / (lines.length * 1.8))}px "Yu Gothic", "Microsoft YaHei", sans-serif`;
    lines.forEach((s, i) => ctx.fillText(s, c.width / 2, c.height * (i + 0.5) / lines.length, c.width * 0.93));
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 2;
  return mesh(p, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), x, y, z);
}
export function crate(p, x, y, z, blue = false, scale = 1) {
  const g = group(p, x, y, z); g.scale.setScalar(scale); const m = blue ? mats.blue : mats.chalk;
  box(g, 0.7, 0.06, 0.48, 0, 0.03, 0, m);
  for (const side of [-1, 1]) {
    box(g, 0.7, 0.27, 0.045, 0, 0.18, side * 0.23, m);
    box(g, 0.045, 0.27, 0.48, side * 0.33, 0.18, 0, m);
    box(g, 0.18, 0.045, 0.012, side * 0.18, 0.2, 0.259, mats.dark);
    for (let j = 0; j < 6; j++) box(g, 0.025, 0.21, 0.015, -0.27 + j * 0.108, 0.15, side * 0.26, m);
  }
  return g;
}
export function lifeRing(p, x, y, z, r = 0.24) {
  ring(p, r, r * 0.24, x, y, z, mats.red);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const b = box(p, r * 0.42, r * 0.57, r * 0.43, x + Math.sin(a) * r, y + Math.cos(a) * r, z, mats.white); b.rotation.z = -a;
  }
}
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const batches = new Map(), lines = [];
  const rootInverse = root.matrixWorld.clone().invert();
  root.traverse(o => {
    let ancestor = o;
    while (ancestor && ancestor !== root) {
      if (ancestor.userData.dynamic) return;
      ancestor = ancestor.parent;
    }
    if (o.isMesh && !Array.isArray(o.material) && !o.userData.keep && !o.material.transparent) {
      const key = o.material.uuid;
      const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(rootInverse, o.matrixWorld));
      const geo = g.index ? g.toNonIndexed() : g;
      if (g !== geo) g.dispose();
      if (!o.material.map) geo.deleteAttribute('uv');
      for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
      if (!batches.has(key)) batches.set(key, { mat: o.material, geometries: [], objects: [] });
      batches.get(key).geometries.push(geo); batches.get(key).objects.push(o);
    }
    if (o.isLineSegments) lines.push(o);
  });
  if (lines.length) {
    const gs = lines.map(o => o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(rootInverse, o.matrixWorld)));
    const merged = mergeGeometries(gs); gs.forEach(g => g.dispose());
    root.add(new THREE.LineSegments(merged, lineMaterial));
    lines.forEach(o => o.removeFromParent());
  }
  for (const { mat, geometries, objects } of batches.values()) {
    const merged = mergeGeometries(geometries); geometries.forEach(g => g.dispose());
    if (!merged) continue;
    objects.forEach(o => { for (const c of [...o.children]) root.attach(c); o.removeFromParent(); });
    mesh(root, merged, mat);
  }
}
export function roof(p, w, d, y, mat = mats.roof, rise = 0.9) {
  for (const side of [-1, 1]) {
    const r = box(p, w + 0.35, 0.13, Math.hypot(d / 2 + 0.2, rise), 0, y + rise / 2, side * (d / 4 + 0.05), mat);
    r.rotation.x = side * Math.atan2(rise, d / 2 + 0.2);
    for (let x = -w / 2 - 0.1; x <= w / 2 + 0.1; x += 0.19) {
      rod(p, [x, y + rise + 0.06, 0], [x, y + 0.03, side * (d / 2 + 0.2)], 0.032, mat);
    }
    for (let f = 0.22; f < 1; f += 0.22) rod(p, [-w / 2 - 0.15, y + rise * (1 - f) + 0.08, side * (d / 2 + 0.2) * f], [w / 2 + 0.15, y + rise * (1 - f) + 0.08, side * (d / 2 + 0.2) * f], 0.022, mats.dark);
  }
  rod(p, [-w / 2 - 0.2, y + rise + 0.1, 0], [w / 2 + 0.2, y + rise + 0.1, 0], 0.1, mat);
}
