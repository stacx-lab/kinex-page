// Renders og-card.html to public/img/og-card.jpg (2400×1260, the 1200×630 card at 2×) with headless
// Chrome over the DevTools protocol. Needs Node 22 (global WebSocket) and Google Chrome; set CHROME to
// another Chromium binary if it is elsewhere.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const srcHtml = process.argv[2] ? join(here, process.argv[2]) : join(here, 'og-card.html');
const out = process.argv[3] ? join(here, '../..', process.argv[3]) : join(here, '../../public/img/og-card.jpg');
const chromePath = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const profile = mkdtempSync(join(tmpdir(), 'og-card-'));
const port = 9400 + Math.floor(Math.random() * 500);
const chrome = spawn(chromePath, ['--headless=new', `--remote-debugging-port=${port}`, '--allow-file-access-from-files',
  '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let socket;
  for (let i = 0; i < 50 && !socket; i++) {
    try {
      const page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
      if (page) socket = new WebSocket(page.webSocketDebuggerUrl);
    } catch {}
    if (!socket) await sleep(200);
  }
  if (!socket) throw new Error('Chrome did not start');
  await new Promise((r) => socket.addEventListener('open', r));
  let id = 0;
  const pending = new Map();
  socket.addEventListener('message', (e) => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); socket.send(JSON.stringify({ id: i, method, params })); });

  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 2, mobile: false });
  await send('Page.navigate', { url: pathToFileURL(srcHtml).href });
  await sleep(500);
  const ready = await send('Runtime.evaluate', {
    awaitPromise: true, returnByValue: true,
    expression: `(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => i.src)));
      return { broken: [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src), fonts: [...document.fonts].filter((f) => f.status === 'error').map((f) => f.family) }; })()`,
  });
  const { broken, fonts } = ready.result.result.value;
  if (broken.length || fonts.length) throw new Error(`Not loaded: ${[...broken, ...fonts].join(', ')}`);
  await sleep(300);
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 } });
  writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
  console.log(`Wrote ${out}`);
  socket.close();
} finally {
  const exited = new Promise((r) => chrome.once('exit', r));
  chrome.kill();
  await exited;
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
