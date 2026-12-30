// Runs every part of APIWatch in one container, for hosts where we get only one free service.
// If one part stops, everything stops, and the host starts the container again.
import { spawn, spawnSync } from 'node:child_process';
import process from 'node:process';
import { setTimeout } from 'node:timers';

const api = 'apps/api';
// Render tells us our public address, so nobody has to type it in.
process.env.WEB_ORIGIN ??= process.env.RENDER_EXTERNAL_URL;
const run = (args, cwd) => {
  const { status } = spawnSync('node', args, { cwd, stdio: 'inherit' });
  if (status !== 0) process.exit(1);
};

run(['../../node_modules/prisma/build/index.js', 'migrate', 'deploy'], api);

const parts = [
  spawn('node', ['src/main.ts'], { cwd: 'apps/demo-api', stdio: 'inherit' }),
  spawn('node', ['--max-old-space-size=128', 'dist/main.js'], { cwd: api, stdio: 'inherit' }),
];
// The website is already starting while this creates the demo account, the first time only.
const seed = spawn('node', ['dist/seed/main.js', '--if-missing'], { cwd: api, stdio: 'inherit' });
seed.on('exit', (code) => {
  if (code !== 0) return stop(1);
  watch(spawn('node', ['--max-old-space-size=128', 'dist/worker.js'], { cwd: api, stdio: 'inherit' }));
});

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const part of parts) part.kill('SIGTERM');
  setTimeout(() => process.exit(code), 8000).unref();
  Promise.all(parts.map((part) => part.exitCode ?? new Promise((done) => part.on('exit', done)))).then(() => process.exit(code));
}
function watch(part) {
  if (!parts.includes(part)) parts.push(part);
  part.on('exit', () => stop(1));
}

for (const part of [...parts]) watch(part);
process.on('SIGTERM', () => stop(0));
process.on('SIGINT', () => stop(0));
