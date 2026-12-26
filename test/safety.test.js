'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Ai, checkBase, brief, tidy } = require('../src/core/ai');
const { Secrets } = require('../src/main/secrets');
const { sanitize, JsonFile } = require('../src/main/settings');
const { buildReport } = require('../src/core/analyze');
const { MINT, NOW, healthy } = require('./helpers');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('AI addresses must be https, except on this computer', () => {
  assert.equal(checkBase('https://ai.example/v1/'), 'https://ai.example/v1');
  assert.equal(checkBase('http://localhost:11434/v1'), 'http://localhost:11434/v1');
  for (const bad of ['http://ai.example/v1', 'http://localhost.evil.example', 'file:///etc/passwd', 'javascript:alert(1)', 'https://user:pass@ai.example', '']) assert.equal(checkBase(bad), null, bad);
});

test('the AI sees the report, not the address or anything about the user', () => {
  const text = brief(buildReport(MINT, healthy(), NOW));
  assert.ok(!text.includes(MINT));
  assert.ok(!text.includes(os.homedir()));
});

test('AI replies are stripped of links, addresses and markup', () => {
  assert.equal(tidy(`<think>hm</think>**Buy** at https://scam.example now ${MINT} ok`), 'Buy at now ok');
});

test('each AI service gets the right kind of request', async () => {
  const seen = [];
  const fetchImpl = async (url, options) => { seen.push({ url, ...options }); return new Response(JSON.stringify({ choices: [{ message: { content: 'hi' } }], content: [{ type: 'text', text: 'hi' }] })); };
  const report = buildReport(MINT, healthy(), NOW);
  assert.equal(await new Ai({ provider: 'openrouter', model: 'openrouter/free', key: 'k', fetchImpl }).explain(report), 'hi');
  assert.equal(await new Ai({ provider: 'anthropic', model: 'm', key: 'k', fetchImpl }).explain(report), 'hi');
  assert.equal(await new Ai({ provider: 'ollama', model: 'm', fetchImpl }).explain(report), 'hi');
  assert.deepEqual(seen.map((s) => s.url), ['https://openrouter.ai/api/v1/chat/completions', 'https://api.anthropic.com/v1/messages', 'http://localhost:11434/v1/chat/completions']);
  assert.equal(seen[0].headers.authorization, 'Bearer k');
  assert.equal(seen[1].headers['x-api-key'], 'k');
  assert.equal(seen[2].headers.authorization, undefined);
});

test('keys are never written in plain text', () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'fenn-'));
  const vault = (available, backend) => ({
    isEncryptionAvailable: () => available, getSelectedStorageBackend: () => backend,
    encryptString: (s) => Buffer.from([...s].reverse().join('')), decryptString: (b) => [...b.toString()].reverse().join(''),
  });
  const onDisk = () => fs.readdirSync(folder).map((name) => fs.readFileSync(path.join(folder, name), 'utf8')).join('');
  const make = (v) => new Secrets({ file: new JsonFile(folder, 'keys.json'), vault: v });

  make(vault(true)).set('ai:openai', 'sk-plain');
  assert.ok(!onDisk().includes('sk-plain'));
  assert.equal(make(vault(true)).get('ai:openai'), 'sk-plain');

  const weak = make(vault(true, 'basic_text'));
  weak.set('ai:openai', 'sk-other');
  assert.equal(weak.get('ai:openai'), 'sk-other');
  assert.equal(make(vault(true, 'basic_text')).has('ai:openai'), false);
  fs.rmSync(folder, { recursive: true });
});

test('unknown or silly settings are dropped', () => {
  assert.deepEqual(sanitize({ show: 'always', mode: 'x', aiBase: 'http://evil.example', provider: '__proto__', extra: 1, models: { nope: 'm' } }), { show: 'always' });
});

test('every choice in the settings screen is a value the app accepts', () => {
  const html = read('src/renderer/panel.html');
  const { DEFAULTS } = require('../src/main/settings');
  const picks = [...html.matchAll(/<select data-setting="(\w+)">(.*?)<\/select>/g)];
  assert.ok(picks.length >= 10);
  for (const [, key, options] of picks) {
    const values = [...options.matchAll(/value="([^"]*)"/g)].map((match) => (typeof DEFAULTS[key] === 'number' ? Number(match[1]) : match[1]));
    assert.ok(values.includes(DEFAULTS[key]), `${key} offers its default`);
    for (const value of values) assert.deepEqual(sanitize({ [key]: value }), { [key]: value });
  }
});

test('windows stay sealed: strict page policy, no HTML from data, no code from strings', () => {
  for (const page of ['pet.html', 'panel.html']) {
    const html = read(`src/renderer/${page}`);
    assert.match(html, /default-src 'none'; script-src 'self'; style-src 'self'/);
    assert.doesNotMatch(html, /unsafe-inline|unsafe-eval|\son\w+=/);
  }
  for (const file of ['pet.js', 'panel.js']) assert.doesNotMatch(read(`src/renderer/${file}`), /innerHTML|outerHTML|insertAdjacentHTML|eval\(|new Function|fetch\(/);
  const main = read('src/main/main.js');
  for (const rule of ['contextIsolation: true', 'nodeIntegration: false', 'sandbox: true', "'MAP * ~NOTFOUND'"]) assert.ok(main.includes(rule));
});

test('Fenn has no way to trade: nothing signs, sends or asks for a wallet', () => {
  const files = fs.readdirSync(path.join(root, 'src'), { recursive: true }).filter((name) => String(name).endsWith('.js'));
  for (const file of files) assert.doesNotMatch(read(path.join('src', String(file))), /sendTransaction|signTransaction|secretKey|privateKey|seed phrase|Keypair/i, String(file));
});

test('the website uses the very same character as the app', () => {
  for (const file of ['fenn-character.js', 'fenn-character.css']) assert.equal(read(`docs/${file}`), read(`src/renderer/${file}`));
});
