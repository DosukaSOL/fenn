'use strict';

/* Every piece of outside text is placed with textContent. Nothing here builds HTML from data. */

const $ = (id) => document.getElementById(id);
const mascot = Fenn.mount($('mascot'), 'idle');
Fenn.mount($('big-fenn'), 'idle');
let state = null;
let current = null;
let busy = false;

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node) node[key] = value;
    else node.setAttribute(key, value);
  }
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

const SHAPES = {
  good: 'M5 12.5L10 17.5L19.5 7',
  warn: 'M12 5V13.5M12 18.4V18.5',
  bad: 'M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5',
  unknown: 'M8.5 9C8.5 4.5 15.8 4.8 15.5 9C15.3 11.5 12 11.8 12 14.3M12 18.4V18.5',
};
const WORDS = { good: 'Good', warn: 'Careful', bad: 'Bad', unknown: 'Unknown' };

function mark(status) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', WORDS[status]);
  for (const [key, value] of Object.entries({ d: SHAPES[status], fill: 'none', stroke: 'currentColor', 'stroke-width': 3.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) path.setAttribute(key, value);
  svg.append(path);
  return svg;
}

const money = (n) => {
  if (n === null) return '–';
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K`;
  return `$${Math.round(n)}`;
};
const change = (n) => (n === null ? '–' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(Math.abs(n) < 10 ? 1 : 0)}%`);
const since = (at) => {
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;
  return `${Math.floor(minutes / 1440)} d ago`;
};

/* ---------- tabs ---------- */

function go(tab) {
  for (const button of document.querySelectorAll('nav button')) button.setAttribute('aria-selected', String(button.dataset.tab === tab));
  for (const name of ['check', 'finds', 'settings']) $(`tab-${name}`).hidden = name !== tab;
  window.scrollTo(0, 0);
}
for (const button of document.querySelectorAll('nav button')) button.addEventListener('click', () => go(button.dataset.tab));
for (const button of document.querySelectorAll('[data-page]')) button.addEventListener('click', () => app.openPage(button.dataset.page));

/* ---------- checking ---------- */

function notice(text) {
  $('notice').textContent = text || '';
  $('notice').hidden = !text;
  if (text) $('empty').hidden = true;
}

async function check(input) {
  if (busy) return;
  busy = true;
  $('report').hidden = true;
  $('check-form').querySelector('button').disabled = true;
  Fenn.setMood(mascot, 'scan');
  notice('Pricking up my ears…');
  const result = await app.check(input);
  busy = false;
  $('check-form').querySelector('button').disabled = false;
  if (result.error) {
    Fenn.setMood(mascot, 'idle');
    notice(result.error);
    return;
  }
  show(result.report);
}

app.onStep((step) => { if (busy) notice(`${step}…`); });
$('check-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const value = $('address').value.trim();
  if (value) check(value);
  else notice('Paste an address first. You can copy it from any trading site.');
});

function show(report) {
  current = report;
  notice('');
  $('empty').hidden = true;
  const { verdict, numbers } = report;
  Fenn.setMood(mascot, verdict.mood);
  const box = $('report');
  const facts = [
    ['Total value', money(numbers.marketCap)], ['Money in pool', money(numbers.liquidity)], ['Traded today', money(numbers.volume24h)],
    ['Holders', numbers.holders === null ? '–' : numbers.holders.toLocaleString('en-US')], ['Price today', change(numbers.change24h)],
  ];
  const order = { bad: 0, warn: 1, unknown: 2, good: 3 };
  box.replaceChildren(...[
    el('div', { class: 'coin' }, el('b', {}, report.name), el('span', {}, `${report.symbol}${report.venues.length ? ` · on ${report.venues.join(', ')}` : ''}`)),
    el('p', { class: `verdict ${verdict.id}` }, verdict.label),
    el('p', { class: 'summary' }, verdict.summary),
    el('div', { class: `meter ${verdict.id}`, role: 'img', 'aria-label': `Safety score ${verdict.score} out of 100` }, el('i')),
    el('p', { class: 'quiet' }, `Safety score: ${verdict.score} out of 100. Checked ${since(report.checkedAt)}.`),
    tools(report),
    report.buzz ? el('p', { class: `buzz ${report.buzz.id}` }, el('b', {}, report.buzz.label), el('span', {}, report.buzz.text)) : null,
    aiBox(report),
    el('dl', { class: 'numbers' }, ...facts.map(([label, value]) => el('div', {}, el('dt', {}, label), el('dd', {}, value)))),
    el('ul', { class: 'checks' }, ...[...report.checks].sort((a, b) => order[a.status] - order[b.status])
      .map((item) => el('li', { class: item.status }, mark(item.status), el('strong', {}, item.question), el('span', {}, item.answer)))),
    el('h2', {}, 'Look for yourself'),
    el('div', { class: 'open' }, ...report.links.map((link) => el('button', { type: 'button', onclick: () => app.openLink(report.mint, link.id) }, link.label))),
    el('p', { class: 'quiet' }, 'A clean report means I found no trap. It does not mean the price will go up. Most memecoins lose nearly everything, so never put in money you need.'),
  ].filter(Boolean));
  box.querySelector('.meter i').style.width = `${Math.max(3, verdict.score)}%`;
  box.hidden = false;
}

function tools(report) {
  const copy = el('button', { type: 'button', onclick: async () => {
    await app.copy(report.mint);
    copy.textContent = 'Copied';
    setTimeout(() => { copy.textContent = 'Copy address'; }, 1600);
  } }, 'Copy address');
  const watched = () => state?.watching.some((item) => item.mint === report.mint);
  const label = () => (watched() ? 'Stop watching' : 'Keep an eye on it');
  const problem = el('span', { class: 'quiet', role: 'status' });
  const watch = el('button', { type: 'button', onclick: async () => {
    const result = await app.watch(report.mint, !watched());
    problem.textContent = result.error || '';
    draw(await app.state());
    watch.textContent = label();
  } }, label());
  const again = el('button', { type: 'button', onclick: () => check(report.mint) }, 'Check again');
  return el('div', { class: 'tools' }, copy, watch, again, problem);
}

function aiBox(report) {
  if (!state?.aiReady) return null;
  const text = el('div', {}, 'Thinking…');
  const input = el('input', { placeholder: 'Ask me about this coin', maxLength: 400, 'aria-label': 'Ask about this coin' });
  const form = el('form', { onsubmit: async (event) => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question) return;
    input.value = '';
    text.textContent = 'Thinking…';
    const reply = await app.ask(report.mint, question);
    text.textContent = reply.error || reply.text || "I don't have an answer to that.";
  } }, input, el('button', { type: 'submit' }, 'Ask'));
  app.explain(report.mint).then((reply) => { if (current === report) text.textContent = reply.error || reply.text || 'The AI had nothing to add.'; });
  return el('div', { class: 'ai' }, text, form);
}

/* ---------- finds ---------- */

function drawFinds() {
  $('status').textContent = `${state.status}.`;
  $('finds').replaceChildren(...(state.finds.length
    ? state.finds.map((item) => el('li', {}, el('button', { type: 'button', class: 'plain', onclick: async () => {
      const report = await app.report(item.mint);
      if (report) { go('check'); show(report); }
    } }, el('b', {}, `${item.name} (${item.symbol})`), el('small', {}, since(item.at)))))
    : [el('li', { class: 'empty' }, state.settings.mode === 'auto' && state.settings.show !== 'off'
      ? "Nothing yet. He's picky, so this can take hours. That's the point."
      : 'He only sweeps the market when "The whole market" is chosen in Settings.')]));

  $('scan-now').hidden = state.settings.mode !== 'auto' || state.settings.show === 'off';
  $('scan-now').disabled = state.scanning;
  $('scan-now').textContent = state.scanning ? 'Scanning…' : 'Scan now';
  $('watching').replaceChildren(...(state.watching.length
    ? state.watching.map((item) => el('li', {}, el('button', { type: 'button', class: 'plain', onclick: async () => {
      const report = await app.report(item.mint);
      go('check');
      if (report) show(report);
      else { $('address').value = item.mint; check(item.mint); }
    } }, el('b', {}, `${item.name} (${item.symbol})`),
    el('small', { class: item.change === null || item.change < 0 ? 'down' : 'up' }, item.change === null ? 'no market' : `${change(item.change)} since you added it`))))
    : [el('li', { class: 'empty' }, 'Nothing yet. Open a report and press "Keep an eye on it".')]));

  const cell = ({ n, median, up }) => (n ? `${change(median)} (${up}% rose)` : '–');
  const { picks, passed } = state.record;
  $('score').replaceChildren(
    el('thead', {}, el('tr', {}, ...['', `Liked (${picks.total})`, `Turned down (${passed.total})`].map((text) => el('th', { scope: 'col' }, text)))),
    el('tbody', {}, ...[[1, 'After 1 hour'], [6, 'After 6 hours'], [24, 'After a day']].map(([hours, label]) => el('tr', {},
      el('th', { scope: 'row' }, label), el('td', {}, cell(picks.at[hours])), el('td', {}, cell(passed.at[hours]))))),
  );
}

/* ---------- settings ---------- */

/* Each control names the setting it changes. Values keep the type the setting has. */
for (const input of document.querySelectorAll('[data-setting]')) {
  input.addEventListener('change', () => {
    const key = input.dataset.setting;
    const value = input.type === 'checkbox' ? input.checked : typeof state.settings[key] === 'number' ? Number(input.value) : input.value;
    app.settings({ [key]: value });
  });
}
$('scan-now').addEventListener('click', () => app.scanNow());

/** A box for a secret. It can be saved or removed, but a saved one is never shown again. */
function secretField(box, name, label, page, hint) {
  const saved = state.saved[name];
  if (box.dataset.shown === `${name}:${saved}`) return;
  box.dataset.shown = `${name}:${saved}`;
  const problem = el('p', { class: 'quiet', role: 'status' });
  const input = el('input', { type: 'password', autocomplete: 'off', spellcheck: false, placeholder: saved ? 'Saved' : 'Paste it here', 'aria-label': label });
  const store = async (value) => {
    const result = await app.secret(name, value);
    input.value = '';
    problem.textContent = result.error || '';
  };
  const hintLine = el('p', { class: 'quiet' }, hint ? `${hint} ` : '');
  if (page) hintLine.append(el('button', { type: 'button', class: 'link', onclick: () => app.openPage(page) }, 'Get one here'));
  box.replaceChildren(el('div', {}, label),
    el('div', { class: 'row' }, input, el('button', { type: 'button', onclick: () => { if (input.value.trim()) store(input.value); } }, 'Save'),
      saved ? el('button', { type: 'button', onclick: () => store('') }, 'Remove') : null), hintLine, problem);
}

$('provider').addEventListener('change', async () => {
  const provider = $('provider').value;
  const preset = state.providers.find((item) => item.id === provider);
  const patch = { provider };
  if (preset.suggested && !state.settings.models[provider]) patch.models = { ...state.settings.models, [provider]: preset.suggested };
  $('models').replaceChildren();
  await app.settings(patch);
});
$('save-base').addEventListener('click', async () => {
  const value = $('base').value.trim();
  await app.settings({ aiBase: value });
  if (state.settings.aiBase !== value) $('ai-note').textContent = 'That address must start with https://, unless it is on this computer (http://localhost).';
});
$('model').addEventListener('change', () => app.settings({ models: { ...state.settings.models, [state.settings.provider]: $('model').value.trim() } }));
$('load-models').addEventListener('click', async () => {
  $('ai-note').textContent = 'Asking for the list…';
  const reply = await app.models();
  if (reply.error || !reply.models.length) { $('ai-note').textContent = reply.error || 'It sent an empty list. Type the model name yourself.'; return; }
  $('models').replaceChildren(...reply.models.map((id) => el('option', { value: id })));
  $('ai-note').textContent = `Found ${reply.models.length} models. Clear the box and click it to choose.`;
  $('model').value = '';
  $('model').focus();
});

function drawSettings() {
  const { settings } = state;
  for (const input of document.querySelectorAll('[data-setting]')) {
    const value = settings[input.dataset.setting];
    if (input.type === 'checkbox') input.checked = value;
    else if (document.activeElement !== input || input.value !== String(value)) input.value = String(value);
  }
  $('pace-note').textContent = settings.mode === 'manual' ? 'He is not sweeping the market now.'
    : settings.pace === 'live' ? 'He starts the next sweep right after the last. The free data services set the speed: a close check takes 15 to 30 seconds.'
      : 'A sweep hears a few hundred coins. The most promising ones get the close check.';
  $('filter-note').textContent = settings.maxCap && settings.minCap >= settings.maxCap ? 'Nothing can match: the smallest value is not below the biggest.'
    : settings.minAge < 30 ? 'Very young coins are the riskiest. There is little to judge them by.' : '';
  $('keys').textContent = /Mac/.test(navigator.userAgent) ? 'Cmd+Shift+F' : 'Ctrl+Shift+F';
  $('shortcut-note').textContent = settings.shortcut && !state.shortcutWorks ? 'Another program already uses that shortcut, so it won\'t work here.' : '';
  if (!$('provider').options.length) $('provider').append(...state.providers.map((item) => el('option', { value: item.id }, item.label)));
  $('provider').value = settings.provider;

  const provider = state.providers.find((item) => item.id === settings.provider);
  const on = settings.provider !== 'none';
  const local = ['ollama', 'lmstudio'].includes(settings.provider);
  $('custom').hidden = settings.provider !== 'custom';
  if (document.activeElement !== $('base')) $('base').value = settings.aiBase;
  $('ai-key').hidden = !provider.needsKey;
  if (provider.needsKey) secretField($('ai-key'), `ai:${settings.provider}`, 'Your key', settings.provider === 'custom' ? null : settings.provider, settings.provider === 'custom' ? 'Leave this empty if it needs no key.' : '');
  $('ai-model').hidden = !on;
  if (document.activeElement !== $('model')) $('model').value = settings.models[settings.provider] || '';
  if (!on) $('ai-note').textContent = '';
  else if (state.aiReady) $('ai-note').textContent = 'Ready. He will use it on your next check.';
  else if (local) $('ai-note').textContent = 'Start the app on your computer, then press "Show list" and pick a model.';
  else $('ai-note').textContent = provider.needsKey && !state.saved[`ai:${settings.provider}`] ? 'Add your key, then pick a model.' : 'Now pick a model.';

  secretField($('rpc'), 'rpc', 'Solana connection (RPC address)', null, 'Free ones from Helius or QuickNode work well.');
  secretField($('jupiter'), 'jupiter', 'Jupiter key', 'jupiter', '');
  $('keys-note').textContent = state.keysPersist
    ? "Your keys are locked with this computer's own key store and never leave it, except to the service they belong to."
    : 'This computer has no safe place to store keys, so Fenn forgets them when he closes.';
  $('version').textContent = `Version ${state.version}`;
}

/* ---------- start ---------- */

function draw(next) {
  state = next;
  drawFinds();
  drawSettings();
}
app.onState(draw);
app.onGo(async ({ tab, mint, check: address, missing }) => {
  go(tab);
  if (missing) { notice("There's no coin address on your clipboard."); return; }
  if (address) { $('address').value = address; check(address); return; }
  const report = mint && await app.report(mint);
  if (report) show(report);
  else if (mint) { $('address').value = mint; check(mint); }
});
go('check');
app.state().then(draw);
