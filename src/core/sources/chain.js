'use strict';

const { Lane, requestJson, HttpError } = require('../http');
const { num } = require('../text');

const DEFAULT_RPC = 'https://api.mainnet-beta.solana.com';
const TOKEN_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'];

/** Reads straight from Solana. Uses the free public endpoint unless the user adds their own. */
class Chain {
  constructor({ url = DEFAULT_RPC, fetchImpl, gap } = {}) {
    this.url = url;
    this.fetchImpl = fetchImpl;
    this.lane = new Lane(gap ?? (url === DEFAULT_RPC ? 450 : 60));
  }

  async call(method, params) {
    const attempt = () => this.lane.run(() => requestJson(this.url, {
      method: 'POST', body: { jsonrpc: '2.0', id: 1, method, params }, fetchImpl: this.fetchImpl, timeout: 20000,
    }));
    let reply;
    try {
      reply = await attempt();
    } catch (error) {
      if (error.status !== 429) throw error;
      this.lane.pause(4000);
      reply = await attempt();
    }
    if (reply?.error) throw new HttpError('The Solana node refused the request');
    return reply?.result;
  }

  /** The coin's own rules, as stored on Solana. Throws when the address is not a coin. */
  async mint(address) {
    const account = (await this.call('getAccountInfo', [address, { encoding: 'jsonParsed' }]))?.value;
    if (!account || !TOKEN_PROGRAMS.includes(account.owner) || account.data?.parsed?.type !== 'mint') {
      const error = new Error('not-a-coin');
      error.code = 'NOT_A_COIN';
      throw error;
    }
    const info = account.data.parsed.info;
    const extensions = info.extensions || [];
    const state = (name) => extensions.find((item) => item.extension === name)?.state;
    const fee = state('transferFeeConfig');
    const traps = [];
    if (state('permanentDelegate')?.delegate) traps.push('someone can take coins out of your wallet');
    if (extensions.some((item) => item.extension === 'nonTransferable')) traps.push('the coin cannot be moved or sold');
    if (state('defaultAccountState')?.accountState === 'frozen') traps.push('new wallets start out frozen');
    if (state('transferHook')?.programId) traps.push('extra code runs on every transfer and could block selling');
    return {
      canMint: Boolean(info.mintAuthority),
      canFreeze: Boolean(info.freezeAuthority),
      supply: num(info.supply),
      decimals: num(info.decimals),
      transferFee: (num(fee?.newerTransferFee?.transferFeeBasisPoints) || 0) / 100,
      transferFeeCanChange: Boolean(fee?.transferFeeConfigAuthority),
      traps,
    };
  }

  /** Walks a wallet or coin back to its first transaction. Null when the history is too long. */
  async beginning(address, maxPages) {
    let before;
    let tail = [];
    for (let page = 0; page < maxPages; page += 1) {
      const batch = await this.call('getSignaturesForAddress', [address, { limit: 1000, ...(before ? { before } : {}) }]);
      if (!Array.isArray(batch)) return null;
      if (batch.length) {
        tail = tail.concat(batch).slice(-1000);
        before = batch[batch.length - 1].signature;
      }
      if (batch.length < 1000) return tail.length ? tail : null;
    }
    return null;
  }

  /** One transaction, or null when the node can't serve it. */
  transaction(signature) {
    return this.call('getTransaction', [signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 1 }]).catch(() => null);
  }

  /**
   * Looks at the coin's very first moments: how much was bought the instant it
   * was created, by how many wallets, who paid for those wallets, and what they
   * still hold. That is what traders call "bundling". Returns null when the coin
   * has too much history to walk back.
   */
  async launch(address, { maxPages = this.url === DEFAULT_RPC ? 8 : 60, maxTransactions = 14, maxTrace = 6 } = {}) {
    const history = await this.beginning(address, maxPages);
    if (!history) return null;

    const birth = history[history.length - 1].slot;
    const early = history.filter((item) => !item.err && item.slot <= birth + 1).reverse();
    const sampled = early.slice(0, maxTransactions);
    const gained = new Map();
    let supply = null;
    let vault = null;
    let unread = 0;
    for (const item of sampled) {
      const tx = await this.transaction(item.signature);
      if (!tx) { unread += 1; continue; }
      const post = (tx.meta?.postTokenBalances || []).filter((b) => b.mint === address);
      const pre = (tx.meta?.preTokenBalances || []).filter((b) => b.mint === address);
      const amount = (b) => num(b?.uiTokenAmount?.amount) || 0;
      if (vault === null && post.length) {
        const biggest = post.reduce((a, b) => (amount(b) > amount(a) ? b : a));
        vault = biggest.owner;
        supply = post.reduce((total, b) => total + amount(b), 0);
      }
      for (const balance of post) {
        if (balance.owner === vault) continue;
        const was = amount(pre.find((b) => b.accountIndex === balance.accountIndex));
        gained.set(balance.owner, (gained.get(balance.owner) || 0) + amount(balance) - was);
      }
    }
    if (!supply) return null;

    const buyers = [...gained].filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
    const pct = Math.min(100, (buyers.reduce((total, [, value]) => total + value, 0) / supply) * 100);
    const result = { pct, wallets: buyers.length, partial: early.length > sampled.length || unread > 0, stillHeld: null, sameFunder: null };
    if (pct < 5) return result;

    const traced = buyers.slice(0, maxTrace).map(([owner]) => owner);
    result.stillHeld = await this.heldBy(traced, address, supply).catch(() => null);
    if (traced.length > 1) result.sameFunder = await this.sharedFunder(traced).catch(() => null);
    return result;
  }

  /** Share of the supply (in %) these wallets hold right now. */
  async heldBy(owners, mint, supply) {
    let held = 0;
    for (const owner of owners) {
      const reply = await this.call('getTokenAccountsByOwner', [owner, { mint }, { encoding: 'jsonParsed' }]);
      for (const item of reply?.value || []) held += num(item.account?.data?.parsed?.info?.tokenAmount?.amount) || 0;
    }
    return Math.min(100, (held / supply) * 100);
  }

  /** The most wallets that got their very first money from one and the same source. */
  async sharedFunder(owners) {
    const funders = new Map();
    let known = 0;
    for (const owner of owners) {
      const history = await this.beginning(owner, 1);
      if (!history) continue; // an old, busy wallet: unknown, not innocent
      const tx = await this.transaction(history[history.length - 1].signature);
      const steps = [
        ...(tx?.transaction?.message?.instructions || []),
        ...(tx?.meta?.innerInstructions || []).flatMap((group) => group.instructions || []),
      ];
      const gift = steps.map((step) => step.parsed?.info).find((info) => info?.destination === owner && info.source && info.source !== owner && info.lamports);
      if (!gift) continue;
      known += 1;
      funders.set(gift.source, (funders.get(gift.source) || 0) + 1);
    }
    return known ? Math.max(...funders.values()) : null;
  }
}

module.exports = { Chain, DEFAULT_RPC };
