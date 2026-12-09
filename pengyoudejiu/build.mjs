import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const html = await readFile(resolve(root, 'index.html'), 'utf8');
const modulePattern = /<script type="module">([\s\S]*?)<\/script>/g;
const modules = [...html.matchAll(modulePattern)];
if (modules.length !== 1) throw new Error('index.html 必须包含一个场景模块。');

const result = await build({
  stdin: {
    contents: `(async () => {\n${modules[0][1]}\n})();`,
    resolveDir: root,
    sourcefile: 'scene.js'
  },
  bundle: true,
  write: false,
  format: 'iife',
  platform: 'browser',
  target: 'es2020',
  minify: true,
  legalComments: 'inline',
  loader: { '.glb': 'binary', '.m4a': 'binary' },
  plugins: [{
    name: 'standalone-runtime',
    setup(builder) {
      builder.onResolve({ filter: /^\.\/runtime\.js$/ }, () => ({
        path: resolve(root, 'standalone-runtime.js')
      }));
    }
  }]
});

const attribution = (await Promise.all([
  'vendor/THREE-LICENSE.txt',
  'assets/deepseek-fumo/README.md',
  'assets/audio/README.md'
].map(path => readFile(resolve(root, path), 'utf8')))).join('\n\n').replace(/--/g, '- -');
// Escape HTML raw-text closing tags while leaving the JavaScript value intact.
const script = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const output = html.replace(modulePattern, () => `<!--\n${attribution}\n-->\n  <script>\n${script}\n  </script>`);
const outputPath = resolve(root, 'dist/index.html');
await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, output);
console.log(`单文件发行版：${outputPath}`);
console.log(`大小：${(Buffer.byteLength(output) / 1024 / 1024).toFixed(2)} MiB；可离线直接打开。`);
