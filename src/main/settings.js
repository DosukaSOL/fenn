'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { PROVIDERS, checkBase } = require('../core/ai');

const DEFAULTS = {
  show: 'always', // always | finds | off
  mode: 'auto', // auto | manual
  pickiness: 'normal', // relaxed | normal | strict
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
