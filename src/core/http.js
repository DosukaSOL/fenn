'use strict';

/**
 * The only way Fenn talks to the outside world.
 *
 * - Market data may only come from the hosts listed here.
 * - Every host has its own queue, so free rate limits are respected.
 * - Redirects are refused, replies are size-capped, and everything times out.
 * - Error messages never include headers, keys or full URLs.
 */
const DATA_HOSTS = {
  'api.dexscreener.com': 260,
  'api.geckoterminal.com': 2500,
  'api.jup.ag': 2100,
  'api.rugcheck.xyz': 1200,
  'api-v3.raydium.io': 600,
};

const MAX_BYTES = 12 * 1024 * 1024;

class HttpError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function readCapped(response, maxBytes) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new HttpError('The reply was too large');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** One JSON request with a timeout and a size cap. No allowlist: callers must have checked the URL. */
async function requestJson(url, { method = 'GET', headers = {}, body, timeout = 15000, fetchImpl = fetch } = {}) {
  const host = new URL(url).host;
  let response;
  try {
    response = await fetchImpl(url, {
      method,
      headers: { accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}), ...headers },
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(timeout),
    });
    const text = await readCapped(response, MAX_BYTES);
    if (!response.ok) throw new HttpError(`${host} answered ${response.status}`, response.status);
    return JSON.parse(text);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (error.name === 'TimeoutError' || error.name === 'AbortError') throw new HttpError(`${host} took too long`);
    if (error instanceof SyntaxError) throw new HttpError(`${host} sent something unreadable`);
    throw new HttpError(`Could not reach ${host}`);
  }
}

/** Runs jobs for one host in order, leaving a minimum gap between them. */
class Lane {
  constructor(gap) {
    this.gap = gap;
    this.tail = Promise.resolve();
    this.nextAt = 0;
  }

  run(job) {
    const result = this.tail.then(async () => {
      const wait = this.nextAt - Date.now();
      if (wait > 0) await sleep(wait);
      this.nextAt = Date.now() + this.gap;
      return job();
    });
    this.tail = result.catch(() => {});
    return result;
  }

  pause(ms) {
    this.nextAt = Math.max(this.nextAt, Date.now() + ms);
  }
}

class DataClient {
  constructor({ fetchImpl, jupiterKey, gaps = DATA_HOSTS } = {}) {
    this.fetchImpl = fetchImpl;
    this.jupiterKey = jupiterKey || '';
    this.lanes = new Map(Object.entries(gaps).map(([host, gap]) => [host, new Lane(gap)]));
  }

  async get(url) {
    const { host, protocol } = new URL(url);
    const lane = this.lanes.get(host);
    if (protocol !== 'https:' || !lane) throw new HttpError('That address is not on the allowed list');
    const headers = host === 'api.jup.ag' && this.jupiterKey ? { 'x-api-key': this.jupiterKey } : {};
    const attempt = () => lane.run(() => requestJson(url, { headers, fetchImpl: this.fetchImpl }));
    try {
      return await attempt();
    } catch (error) {
      if (error.status !== 429 && !(error.status >= 500)) throw error;
      lane.pause(lane.gap * 4);
      return attempt();
    }
  }
}

module.exports = { DataClient, HttpError, Lane, requestJson, DATA_HOSTS };
