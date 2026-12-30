import { createServer } from 'node:http';
import { CONTROLLED_PATH, currentMode, delayMs, isMode, type Mode, usualMs } from './behaviour.ts';

const port = Number(process.env.DEMO_API_PORT ?? 3002);
const token = process.env.DEMO_API_TOKEN;
if (!token) throw new Error('Set DEMO_API_TOKEN');

let mode: Mode = 'ok';
let changedAt = Date.now();

// A tiny API that we can slow down and break on purpose.
createServer((request, response) => {
  const reply = (status: number, body: object) =>
    response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body));
  const path = request.url ?? '/';
  const seconds = (Date.now() - changedAt) / 1000;
  const modeNow = currentMode(mode, seconds);

  if (path === '/control' || path.startsWith('/control/')) {
    if (request.headers.authorization !== `Bearer ${token}`) return reply(401, { error: 'Wrong token' });
    if (path === '/control') return reply(200, { mode: modeNow });
    const wanted = path.slice('/control/'.length);
    if (request.method !== 'POST' || !isMode(wanted)) return reply(404, { error: 'Not found' });
    // Pressing the same button again must not restart the climb.
    if (wanted !== modeNow) changedAt = Date.now();
    mode = wanted;
    return reply(200, { mode });
  }

  const usual = usualMs[path];
  if (usual === undefined) return reply(404, { error: 'Not found' });

  const pathMode = path === CONTROLLED_PATH ? modeNow : 'ok';
  if (pathMode === 'down') return reply(500, { error: 'Broken on purpose' });
  setTimeout(() => reply(200, { ok: true }), delayMs(usual, pathMode, seconds, Math.random() * 2 - 1));
}).listen(port, () => console.log(`Demo API ready on port ${port}`));
