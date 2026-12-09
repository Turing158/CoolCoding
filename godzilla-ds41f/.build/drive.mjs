/* 鏈湴娴嬭瘯椹卞姩锛氬鐢?dsh 鐨?chrome-devtools-mcp锛坔eadless Edge锛夋墽琛岄〉闈㈤獙璇?*/
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const NODE = 'D:\\program\\nodejs\\node.exe';
const SRV = 'C:\\Users\\Turing_ICE\\.codex\\mcp-tools\\chrome-mcp\\node_modules\\chrome-devtools-mcp\\build\\src\\bin\\chrome-devtools-mcp.js';
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const OUT = 'D:\\EducationalData\\project-show\\cool-coding\\godzilla-ds41f\\.build';

const url = process.argv[2] || 'file:///D:/EducationalData/project-show/cool-coding/godzilla-ds41f/index.html';
const tag = process.argv[3] || 'a';
const viewport = process.argv[4] || '1280x800';
const steps = (process.argv[5] || 'settle,shot,eval').split('|');

const child = spawn(NODE, [
  SRV,
  '--executablePath=' + EDGE,
  '--headless',
  '--isolated',
  '--no-usage-statistics',
  '--no-performance-crux',
  '--viewport=' + viewport,
  '--allow-unrestricted-paths'
], { stdio: ['pipe', 'pipe', 'pipe'] });

let buf = '';
const waiters = new Map();
child.stdout.on('data', (d) => {
  buf += d.toString();
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    if (!line) continue;
    let msg;
    try { msg = JSON.parse(line); } catch { continue; }
    if (msg.id && waiters.has(msg.id)) { waiters.get(msg.id)(msg); waiters.delete(msg.id); }
  }
});
child.stderr.on('data', (d) => {
  const s = d.toString();
  if (!/Update available|npm install|restricted to the OS temp/.test(s)) process.stdout.write('[err] ' + s.slice(0, 500));
});

let id = 0;
function rpc(method, params, timeout) {
  const mid = ++id;
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: mid, method, params }) + '\n');
  return new Promise((res, rej) => {
    waiters.set(mid, res);
    setTimeout(() => rej(new Error('timeout ' + method)), timeout || 60000);
  });
}
const call = (name, args, t) => rpc('tools/call', { name, arguments: args || {} }, t);

function textOf(r) {
  return (r.result && r.result.content || []).map((c) => c.text || ('<' + c.type + '>')).join('\n');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  try {
    await rpc('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'verifier', version: '1.0.0' }
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

    const np = await call('new_page', { url });
    const npText = textOf(np);
    console.log('[new_page]', npText.slice(0, 200));
    const m = npText.match(/(\d+):[^\n]*\[selected\]/);
    const pageId = m ? Number(m[1]) : 1;
    console.log('[pageId]', pageId);

    for (const step of steps) {
      if (step.startsWith('wait:')) {
        await sleep(parseInt(step.slice(5), 10));
      } else if (step === 'settle') {
        await sleep(3000);
      } else if (step === 'console') {
        const c = await call('list_console_messages', { types: ['error','warn','issue'], pageId });
        console.log('[console]\n' + textOf(c).slice(0, 4000));
      } else if (step.startsWith('eval:')) {
        const r = await call('evaluate_script', { function: step.slice(5), pageId });
        console.log('[eval]', textOf(r).slice(0, 3000));
      } else if (step.startsWith('shot')) {
        const r = await call('take_screenshot', { fullPage: false, pageId });
        const img = (r.result.content || []).find((c) => c.type === 'image');
        if (img) {
          const p = path.join(OUT, 'shot-' + tag + '-' + step.replace(/[^a-z0-9]/gi, '') + '.png');
          fs.writeFileSync(p, Buffer.from(img.data, 'base64'));
          console.log('[shot] ' + p);
        } else {
          console.log('[shot] no image', JSON.stringify(r).slice(0, 300));
        }
      } else if (step.startsWith('drag')) {
        // 通过页面内指针事件模拟拖拽旋转
        await call('evaluate_script', { pageId, function: `() => {
            const c = document.querySelector('canvas');
            const down = new PointerEvent('pointerdown', {clientX: 640, clientY: 400, pointerId: 1, bubbles: true, button: 0});
            c.dispatchEvent(down);
            for (let i = 1; i <= 20; i++) {
              c.dispatchEvent(new PointerEvent('pointermove', {clientX: 640 - i * 12, clientY: 400 - i * 2, pointerId: 1, bubbles: true}));
            }
            c.dispatchEvent(new PointerEvent('pointerup', {pointerId: 1, bubbles: true}));
            return 'dragged';
          }`
        });
        await sleep(1200);
      }
    }
  } catch (e) {
    console.log('[error]', e.message);
  }
  child.kill();
  setTimeout(() => process.exit(0), 300);
})();
