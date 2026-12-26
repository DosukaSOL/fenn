'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { PROVIDERS, checkBase } = require('../core/ai');

const DEFAULTS = {
  show: 'always', // always | finds | off
  mode: 'auto', // auto | manual
  pickiness: 'normal', // relaxed | normal | strict
  pace: '3', // live, or minutes between sweeps
  depth: 3, // coins checked closely per sweep
  minAge: 30, // minutes
  minCap: 0,
  maxCap: 100e6, // 0 means no limit
  hotOnly: false,
  alert: 'normal', // small | normal | full
  stay: 3, // minutes a message stays up, 0 means until closed
  sound: false,
  onTop: true,
  shortcut: false,
  size: 'medium', // small | medium | large
  startWithComputer: false,
  provider: 'none',
  aiBase: '',
  models: {},
  position: null,
  welcomed: false,
};

const RULES = {
  show: (v) => ['always', 'finds', 'off'].includes(v),
  mode: (v) => ['auto', 'manual'].includes(v),
  pickiness: (v) => ['relaxed', 'normal', 'strict'].includes(v),
  pace: (v) => ['live', '1', '3', '10', '30'].includes(v),
  depth: (v) => [1, 3, 5, 10].includes(v),
  minAge: (v) => [5, 30, 60, 360, 1440, 10080].includes(v),
  minCap: (v) => [0, 50e3, 250e3, 1e6, 10e6].includes(v),
  maxCap: (v) => [0, 250e3, 1e6, 10e6, 100e6].includes(v),
  hotOnly: (v) => typeof v === 'boolean',
  alert: (v) => ['small', 'normal', 'full'].includes(v),
  stay: (v) => [0, 1, 3, 10].includes(v),
  sound: (v) => typeof v === 'boolean',
  onTop: (v) => typeof v === 'boolean',
  shortcut: (v) => typeof v === 'boolean',
  size: (v) => ['small', 'medium', 'large'].includes(v),
  startWithComputer: (v) => typeof v === 'boolean',
  provider: (v) => Object.hasOwn(PROVIDERS, v),
  aiBase: (v) => v === '' || checkBase(v) !== null,
  models: (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
    && Object.entries(v).every(([id, model]) => Object.hasOwn(PROVIDERS, id) && typeof model === 'string' && model.length <= 160),
  position: (v) => v === null || (Number.isFinite(v?.x) && Number.isFinite(v?.y)),
  welcomed: (v) => typeof v === 'boolean',
};

/** Keeps only known settings with sensible values. Everything else is dropped. */
function sanitize(input) {
  const clean = {};
  for (const [key, allowed] of Object.entries(RULES)) {
    if (input && Object.hasOwn(input, key) && allowed(input[key])) clean[key] = input[key];
  }
  return clean;
}

/** A small JSON file in the app's own data folder, written so a crash can't corrupt it. */
class JsonFile {
  constructor(folder, name) {
    this.file = path.join(folder, name);
  }

  read(fallback) {
    try { return JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch { return fallback; }
  }

  write(value) {
    const temporary = `${this.file}.tmp`;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(temporary, JSON.stringify(value), { mode: 0o600 });
    fs.renameSync(temporary, this.file);
  }
}

module.exports = { DEFAULTS, sanitize, JsonFile };
