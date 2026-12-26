'use strict';

/**
 * Coin names are written by strangers, so they are treated as hostile text:
 * control and invisible characters go, length is capped, and nothing is ever
 * rendered as HTML.
 */
function cleanName(value, max = 32) {
  if (typeof value !== 'string') return '';
  const text = value
    .normalize('NFKC')
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}]/gu, ' ')
    .replace(/\p{M}{3,}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  const chars = Array.from(text);
  return chars.length > max ? `${chars.slice(0, max - 1).join('')}…` : text;
}

function num(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function money(value) {
  const n = num(value);
  if (n === null) return 'unknown';
  const abs = Math.abs(n);
  if (abs >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (abs >= 1e4) return `$${Math.round(n / 1e3)}K`;
  if (abs >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
}

function percent(value) {
  const n = num(value);
  if (n === null) return 'unknown';
  if (n > 0 && n < 1) return 'under 1%';
  return `${n >= 10 ? Math.round(n) : Number(n.toFixed(1))}%`;
}

function count(value) {
  const n = num(value);
  return n === null ? 'unknown' : Math.round(n).toLocaleString('en-US');
}

function age(ms) {
  if (!Number.isFinite(ms) || ms < 0) return 'unknown';
  const minutes = Math.floor(ms / 60000);
  const unit = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  if (minutes < 60) return unit(Math.max(minutes, 1), 'minute');
  if (minutes < 48 * 60) return unit(Math.floor(minutes / 60), 'hour');
  return unit(Math.floor(minutes / 1440), 'day');
}

module.exports = { cleanName, num, money, percent, count, age };
