/* 场景校验：
   1) Three.js vendor 完整且为 r160；
   2) 源码可编译；
   3) index.html 无任何外部网络请求（真正离线单文件）；
   4) 季节函数在 t=0/1 循环边界处状态与变化速度连续。 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const report = { checks: [], pass: true };
const check = (name, ok, detail) => {
  report.checks.push({ name, ok, detail });
  if (!ok) report.pass = false;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

/* 1) vendor 加载，且与场景代码同上下文共存（顶层名不得冲突，构建时 vendor 会包进 IIFE） */
{
  const code = readFileSync(path.join(root, 'vendor/three-r160.global.min.js'), 'utf8');
  const ctx = { console, setTimeout, clearTimeout };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext('(function(){\n' + code + '\n})();', ctx);
  const rev = ctx.THREE && ctx.THREE.REVISION;
  check('vendor three.js', !!ctx.THREE && rev === '160', `REVISION=${rev}`);
  let coexist = true, coexistErr = '';
  try {
    vm.runInContext(readFileSync(path.join(root, 'src/00-kit.js'), 'utf8'), ctx);
    coexist = typeof ctx.GARDEN === 'object' && !!ctx.GARDEN.kit;
  } catch (e) { coexist = false; coexistErr = e.message; }
  check('vendor 与场景顶层无冲突', coexist, coexistErr);
}

/* 2) 源码可编译 + season 可独立运行 */
const srcFiles = ['00-kit', '10-season', '20-world', '30-life', '40-air', '50-main'];
for (const n of srcFiles) {
  try {
    new vm.Script(readFileSync(path.join(root, `src/${n}.js`), 'utf8'), { filename: `${n}.js` });
    check(`compile ${n}.js`, true);
  } catch (e) {
    check(`compile ${n}.js`, false, e.message);
  }
}

/* 3) 单文件无外部请求（请求类调用只允许出现在 three 官方构建内部且从未被调用，
      因此对 shell + 场景源码段做严格扫描，对 vendor 段仅查外链标签） */
{
  const html = readFileSync(path.join(root, 'index.html'), 'utf8');
  const vEnd = html.indexOf('<script>') + 8;
  const gStart = html.lastIndexOf('<script>');
  const ours = html.slice(0, vEnd) + html.slice(gStart); /* shell + 场景代码段，不含 vendor */
  const vendor = html.slice(vEnd, gStart);
  const patterns = [
    ['fetch( 调用', /\bfetch\s*\(/],
    ['XMLHttpRequest', /XMLHttpRequest/],
    ['动态 import(', /\bimport\s*\(/],
    ['外链 src', /src\s*=\s*["']https?:/i],
    ['外链 href', /href\s*=\s*["']https?:/i],
    ['CSS @import', /@import\b/]
  ];
  for (const [name, re] of patterns) check(`离线：场景代码无${name}`, !re.test(ours));
  check('离线：vendor 无外链标签', !/<script[^>]+src=|href\s*=\s*["']https?:/i.test(vendor));
  check('离线：整页无 script src 引用', !/<script[^>]+src=/.test(html));
}

/* 4) 季节连续性（首尾相接，状态与速率皆连续） */
{
  const ctx = { console, setTimeout, clearTimeout };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext('var G = globalThis.GARDEN = globalThis.GARDEN || {};', ctx);
  vm.runInContext(readFileSync(path.join(root, 'src/10-season.js'), 'utf8'), ctx);
  const S = ctx.GARDEN.season;
  const flat = (obj, prefix, out) => {
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'number' && Number.isFinite(v)) out[prefix + k] = v;
      else if (v && typeof v === 'object') flat(v, prefix + k + '.', out);
    }
    return out;
  };
  const dt = 0.0004;
  const a = flat(S.state(S.wrap01(1 - dt)), '', {});
  const b = flat(S.state(S.wrap01(dt)), '', {});
  let worst = { k: '', d: 0 };
  for (const k of Object.keys(a)) {
    if (k === 't') continue; /* 输入相位本身，不参与比较 */
    const d = Math.abs(a[k] - b[k]);
    if (d > worst.d) worst = { k, d };
  }
  check('季节状态跨界连续 (Δt=0.0004)', worst.d < 0.05, `最大跳变 ${worst.k}=${worst.d.toFixed(5)}`);
  /* 速率连续：边界两侧的差分应接近 */
  const a2 = flat(S.state(S.wrap01(1 - dt * 3)), '', {});
  const b2 = flat(S.state(S.wrap01(dt * 3)), '', {});
  let worstRate = { k: '', d: 0 };
  for (const k of Object.keys(a)) {
    if (k === 't') continue;
    const d = Math.abs((a[k] - a2[k]) - (b2[k] - b[k]));
    if (d > worstRate.d) worstRate = { k, d };
  }
  check('季节变化速率跨界连续', worstRate.d < 0.06, `最大速率差 ${worstRate.k}=${worstRate.d.toFixed(5)}`);
  /* 覆盖窗口函数本身 */
  let wWorst = 0;
  for (const f of [
    t => S.cellSnow(t, 0.2, 0.5), t => S.cellSnow(t, 0.9, 0.1),
    t => S.leafWin(t, 0.3), t => S.leafDrop(t, 0.6),
    t => S.blossom(t, 0.2), t => S.petalRate(t)
  ]) {
    wWorst = Math.max(wWorst, Math.abs(f(S.wrap01(1 - dt)) - f(S.wrap01(dt))));
  }
  check('积雪/落叶/花期窗口跨界连续', wWorst < 0.05, `最大跳变 ${wWorst.toFixed(5)}`);
  /* 状态抽样合法性 */
  const s = S.state(0.31);
  const sane = s.ice >= 0 && s.ice <= 1 && s.dayLen > 0.2 && s.dayLen < 0.8 && s.snowGround >= 0 && s.snowGround <= 1;
  check('状态值域抽样合理', sane, `dayLen=${s.dayLen.toFixed(3)} ice=${s.ice.toFixed(3)}`);
}

writeFileSync(path.join(here, 'verification.json'), JSON.stringify(report, null, 2));
console.log(report.pass ? '\n全部校验通过 ✅' : '\n存在未通过项 ❌');
process.exit(report.pass ? 0 : 1);
