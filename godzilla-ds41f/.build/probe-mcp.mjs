import { spawn } from 'node:child_process';
import fs from 'node:fs';

const NODE = 'D:\\program\\nodejs\\node.exe';
const SRV = 'C:\\Users\\Turing_ICE\\.codex\\mcp-tools\\chrome-mcp\\node_modules\\chrome-devtools-mcp\\build\\src\\bin\\chrome-devtools-mcp.js';
const LOG = 'D:\\EducationalData\\project-show\\cool-coding\\godzilla-ds41f\\.build\\mcp-log.txt';

const child = spawn(NODE, [
  SRV,
  '--executablePath=C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '--headless',
  '--isolated',
  '--no-usage-statistics',
  '--no-performance-crux',
  '--logFile=' + LOG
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
    try { msg = JSON.parse(line); } catch { console.log('[raw]', line.slice(0, 400)); continue; }
    if (msg.id && waiters.has(msg.id)) {
      waiters.get(msg.id)(msg);
      waiters.delete(msg.id);
    }
  }
});
child.stderr.on('data', (d) => console.log('[stderr]', d.toString().slice(0, 800)));
child.on('exit', (c) => console.log('[exit]', c));

let id = 0;
function send(method, params) {
  const mid = ++id;
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: mid, method, params }) + '\n');
  return new Promise((res, rej) => {
    waiters.set(mid, res);
    setTimeout(() => rej(new Error('timeout ' + method)), 45000);
  });
}

try {
  const init = await send('initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'probe', version: '1.0.0' }
  });
  console.log('[init]', JSON.stringify(init).slice(0, 300));
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

  const r = await send('tools/call', {
    name: 'new_page',
    arguments: { url: 'about:blank' }
  });
  console.log('[new_page]', JSON.stringify(r).slice(0, 1500));
} catch (e) {
  console.log('[error]', e.message);
}

try {
  console.log('--- logfile ---');
  console.log(fs.readFileSync(LOG, 'utf8').slice(-3000));
} catch (e) {
  console.log('no log file', e.message);
}

child.kill();
process.exit(0);
