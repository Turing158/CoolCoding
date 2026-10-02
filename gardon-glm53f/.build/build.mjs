/* 离线构建：把 Three.js r160 与场景源码内联为可直接打开的单文件 index.html */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

const shell = readFileSync(path.join(root, '.build/shell.html'), 'utf8');
const three = readFileSync(path.join(root, 'vendor/three-r160.global.min.js'), 'utf8');
const files = ['00-kit', '10-season', '20-world', '30-life', '40-air', '50-main'];
const src = files
  .map(n => readFileSync(path.join(root, `src/${n}.js`), 'utf8'))
  .join('\n\n');

/* 用函数形式替换，避免源码中的 $ 序列被当作替换模式。
   vendor 需包进 IIFE：ES module 顶层的压缩短名（如 const G）转为经典脚本后
   会泄漏成全局并与其他脚本冲突，函数作用域可以完全隔离。 */
const html = shell
  .replace('/*__THREE__*/', () => '(function(){\n' + three + '\n})();')
  .replace('/*__GARDEN__*/', () => src);

writeFileSync(path.join(root, 'index.html'), html);
console.log(`built index.html: ${(html.length / 1024).toFixed(0)} KB (three ${(three.length / 1024).toFixed(0)} KB + src ${(src.length / 1024).toFixed(0)} KB)`);
