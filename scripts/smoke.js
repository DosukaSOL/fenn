'use strict';

/* Opens the freshly built app and makes sure it really starts. Used by the build. */

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const dist = path.join(__dirname, '..', 'dist');
const files = fs.readdirSync(dist, { recursive: true }).map(String);
const wanted = {
  win32: (file) => file === path.join('win-unpacked', 'Fenn.exe'),
  darwin: (file) => file.startsWith(process.arch === 'arm64' ? 'mac-arm64' : `mac${path.sep}`) && file.endsWith(path.join('MacOS', 'Fenn')),
  linux: (file) => file.endsWith('.AppImage'),
}[process.platform];
const program = process.argv[2] || files.find(wanted);
if (!program) throw new Error(`Nothing to open in dist: ${files.slice(0, 20).join(', ')}`);

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'fenn-smoke-'));
const app = spawn(path.resolve(dist, program), [`--user-data-dir=${folder}`], { stdio: ['ignore', 'inherit', 'inherit'] });
let closed = null;
app.on('error', (error) => { closed = error.message; });
app.on('exit', (code, signal) => { closed = `it closed by itself (${code ?? signal})`; });

setTimeout(() => {
  const started = fs.existsSync(path.join(folder, 'settings.json'));
  const ok = started && closed === null;
  console.log(ok ? `${program} opens and stays open` : `${program} failed: ${closed || 'no settings were written'}`);
  app.kill();
  setTimeout(() => process.exit(ok ? 0 : 1), 1500);
}, 20000);
