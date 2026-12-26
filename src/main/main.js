'use strict';

const path = require('node:path');
const { pathToFileURL } = require('node:url');
const {
  app, BrowserWindow, Menu, Tray, clipboard, globalShortcut, ipcMain, nativeImage, safeStorage, screen, session, shell,
} = require('electron');

const { DataClient } = require('../core/http');
const { Chain, DEFAULT_RPC } = require('../core/sources/chain');
const { analyze, links } = require('../core/analyze');
const { Scanner } = require('../core/scanner');
const { Record } = require('../core/record');
const { Watchlist } = require('../core/watchlist');
const { Ai, PROVIDERS, checkBase } = require('../core/ai');
const { findAddress, isAddress } = require('../core/address');
const { DEFAULTS, sanitize, JsonFile } = require('./settings');
const { Secrets } = require('./secrets');

const RENDERER = path.join(__dirname, '..', 'renderer');
const RENDERER_URL = pathToFileURL(RENDERER + path.sep).href;
const PAGES = {
  repo: 'https://github.com/DosukaSOL/fenn',
  privacy: 'https://github.com/DosukaSOL/fenn/blob/main/PRIVACY.md',
  ollama: 'https://ollama.com/download',
  lmstudio: 'https://lmstudio.ai',
  openrouter: 'https://openrouter.ai/settings/keys',
  groq: 'https://console.groq.com/keys',
  gemini: 'https://aistudio.google.com/apikey',
  openai: 'https://platform.openai.com/api-keys',
  anthropic: 'https://console.anthropic.com/settings/keys',
  xai: 'https://console.x.ai',
  deepseek: 'https://platform.deepseek.com/api_keys',
  mistral: 'https://console.mistral.ai/api-keys',
  jupiter: 'https://portal.jup.ag',
};
const SIZES = { small: 120, medium: 160, large: 210 };
const MINUTE = 60 * 1000;
const SHORTCUT = 'CommandOrControl+Shift+F';
const SECRET_NAMES = [...Object.keys(PROVIDERS).map((id) => `ai:${id}`), 'jupiter', 'rpc'];

let settings;
let secrets;
let files;
let record;
let watchlist;
let scanner;
let watchTimer = null;
let shortcutWorks = false;
let finds = [];
let client;
let chain;
let pet;
let panel;
let tray;
let quitting = false;
let petState = { mood: 'idle', bubble: null };
let status = 'Settling in';
let loopId = 0;
let loopTimer = null;
let checking = 0;
let scanning = false;
let hideTimer = null;
let sleepTimer = null;
let drag = null;
const reports = new Map();

app.enableSandbox();
// Market data is fetched by Node (core/http.js), so the browser engine needs no
// network at all. This keeps it from quietly downloading things for itself.
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
app.commandLine.appendSwitch('no-proxy-server');
for (const flag of ['disable-background-networking', 'disable-component-update', 'disable-domain-reliability', 'no-pings']) app.commandLine.appendSwitch(flag);
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(start);

/* ---------- windows ---------- */

function lockDown(window) {
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.on('will-attach-webview', (event) => event.preventDefault());
}

const webPreferences = {
  preload: path.join(__dirname, '..', 'preload', 'preload.js'),
  contextIsolation: true,
  nodeIntegration: false,
  sandbox: true,
  webviewTag: false,
  spellcheck: false,
  devTools: !app.isPackaged,
  autoplayPolicy: 'no-user-gesture-required', // his chime
};

function petBounds() {
  const width = Math.max(300, SIZES[settings.size] + 60);
  const height = SIZES[settings.size] + 235;
  const wanted = settings.position;
  const visible = wanted && screen.getAllDisplays().some(({ workArea: a }) => (
    wanted.x + width > a.x + 60 && wanted.x < a.x + a.width - 60 && wanted.y + height > a.y + 60 && wanted.y < a.y + a.height - 60));
  if (visible) return { ...wanted, width, height };
  const { workArea } = screen.getPrimaryDisplay();
  return { x: workArea.x + workArea.width - width - 12, y: workArea.y + workArea.height - height, width, height };
}

function createPet() {
  pet = new BrowserWindow({
    ...petBounds(),
    title: 'Fenn',
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: settings.onTop,
    focusable: process.platform === 'linux',
    show: false,
    webPreferences,
  });
  lockDown(pet);
  pet.setAlwaysOnTop(settings.onTop, 'floating');
  if (process.platform === 'darwin') pet.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true, skipTransformProcessType: true });
  // Clicks on the empty space around Fenn go to whatever is behind him.
  if (process.platform !== 'linux') pet.setIgnoreMouseEvents(true, { forward: true });
  pet.loadFile(path.join(RENDERER, 'pet.html'));
  pet.webContents.on('did-finish-load', () => { sendPet(); applyVisibility(); });
  pet.on('close', (event) => { if (!quitting) event.preventDefault(); });
}

function openPanel(tab, mint, quiet = false) {
  if (!panel || panel.isDestroyed()) {
    panel = new BrowserWindow({
      width: 460, height: 740, minWidth: 380, minHeight: 520,
      title: 'Fenn', backgroundColor: '#14213a', autoHideMenuBar: true, show: false,
      icon: path.join(RENDERER, 'icons', 'icon.png'), webPreferences,
    });
    lockDown(panel);
    panel.removeMenu?.();
    panel.loadFile(path.join(RENDERER, 'panel.html'));
    panel.once('ready-to-show', () => (quiet ? panel.showInactive() : panel.show()));
    panel.webContents.once('did-finish-load', () => { if (tab) panel.webContents.send('panel:go', { tab, mint }); });
    return;
  }
  if (quiet) panel.showInactive();
  else {
    if (panel.isMinimized()) panel.restore();
    panel.show();
    panel.focus();
  }
  if (tab) panel.webContents.send('panel:go', { tab, mint });
}

const send = (window, channel, value) => { if (window && !window.isDestroyed()) window.webContents.send(channel, value); };
const sendPet = () => send(pet, 'pet:state', { ...petState, size: SIZES[settings.size], small: settings.alert === 'small' });
const sendState = () => send(panel, 'state', publicState());

/* ---------- how Fenn feels ---------- */

function restingMood() {
  return scanning || checking ? 'scan' : 'idle';
}

function setMood(mood, bubble = null) {
  petState = { mood, bubble };
  sendPet();
  clearTimeout(sleepTimer);
  if (mood === 'idle' && settings.mode === 'manual') sleepTimer = setTimeout(() => setMood('sleep'), 4 * 60 * 1000);
}

/** Puts Fenn back to normal, unless he is busy telling the user something. */
function relax() {
  if (!petState.bubble) setMood(restingMood());
}

function announce(mood, bubble) {
  setMood(mood, bubble);
  clearTimeout(hideTimer);
  if (settings.show === 'off') return;
  if (pet && !pet.isVisible()) pet.showInactive();
  if (settings.stay) hideTimer = setTimeout(dismiss, settings.stay * MINUTE);
}

/** News he brings by himself: this may chime, or open the full report. */
function interrupt(mood, bubble) {
  announce(mood, bubble);
  if (settings.show === 'off') return;
  if (settings.sound) send(pet, 'pet:chime', mood);
  // Never swap the report the user is reading right now.
  if (settings.alert === 'full' && !(panel && !panel.isDestroyed() && panel.isFocused())) openPanel('check', bubble.mint, true);
}

const reportBubble = (report, title) => ({
  kind: 'report', mint: report.mint, title, text: report.verdict.summary,
  short: `Safety ${report.verdict.score}/100${report.buzz ? ` · ${report.buzz.label}` : ''}`,
});

function dismiss() {
  clearTimeout(hideTimer);
  setMood(restingMood());
  applyVisibility();
}

function applyVisibility() {
  if (!pet || pet.isDestroyed()) return;
  const visible = settings.show === 'always' || (settings.show === 'finds' && petState.bubble);
  if (visible && !pet.isVisible()) pet.showInactive();
  if (!visible && pet.isVisible()) pet.hide();
}

/* ---------- checking and scanning ---------- */

function connect() {
  client = new DataClient({ jupiterKey: secrets.get('jupiter') });
  chain = new Chain({ url: secrets.get('rpc') || DEFAULT_RPC });
}

function remember(report) {
  reports.delete(report.mint);
  reports.set(report.mint, report);
  while (reports.size > 60) reports.delete(reports.keys().next().value);
}

const ai = () => new Ai({
  provider: settings.provider, base: settings.aiBase, model: settings.models[settings.provider] || '', key: secrets.get(`ai:${settings.provider}`),
});

async function checkCoin(input) {
  const mint = findAddress(input);
  if (!mint) return { error: "That doesn't look like a Solana address. It should be 32 to 44 letters and numbers." };
  checking += 1;
  if (!petState.bubble) setMood('scan');
  try {
    const report = await analyze(mint, { client, chain, onStep: (step) => send(panel, 'check:step', step) });
    remember(report);
    announce(report.verdict.mood, reportBubble(report, `${report.symbol}: ${report.verdict.label}`));
    return { report };
  } catch (error) {
    if (error.code === 'NOT_A_COIN') return { error: "That address exists, but it isn't a coin. You may have copied a wallet or a pool. Look for the coin's own address (CA)." };
    return { error: 'Something went wrong on my side. Check your internet and try again.' };
  } finally {
    checking -= 1;
    relax();
  }
}

function saveHistory() {
  files.finds.write(finds);
  files.record.write(record.entries);
  files.watch.write(watchlist.entries);
}

function restartLoop() {
  loopId += 1;
  clearTimeout(loopTimer);
  scanning = false;
  if (settings.mode !== 'auto' || settings.show === 'off') {
    status = settings.show === 'off' ? 'Switched off' : 'Waiting for an address';
    relax();
    sendState();
    return;
  }
  runRound(loopId);
}

/** Settings that change what he looks for need a fresh scanner. It still remembers today's finds. */
function newScanner() {
  const today = Date.now() - 24 * 60 * MINUTE;
  scanner = new Scanner({
    client, chain, pickiness: settings.pickiness, perRound: settings.depth, hotOnly: settings.hotOnly,
    filters: { minAge: settings.minAge * MINUTE, minMarketCap: settings.minCap, maxMarketCap: settings.maxCap || Infinity },
    skip: finds.filter((item) => item.at > today).map((item) => item.mint),
  });
}

/** How long to rest between sweeps. Non-stop still breathes when there was nothing new. */
function rest(checked) {
  if (settings.pace === 'live') return checked ? 3000 : 20000;
  return Number(settings.pace) * MINUTE;
}

/** The user's own list is checked every minute, also when he isn't scanning the market. */
async function watchRound() {
  clearTimeout(watchTimer);
  if (settings.show !== 'off' && watchlist.entries.length) {
    try {
      const news = await watchlist.update(client);
      for (const item of news) {
        interrupt(item.bad ? 'danger' : 'happy', { kind: 'alarm', mint: item.mint, title: `${item.symbol}, from your list`, text: item.text, short: item.text });
      }
      files.watch.write(watchlist.entries);
      sendState();
    } catch { /* tries again in a minute */ }
  }
  watchTimer = setTimeout(watchRound, MINUTE);
}

function applyShortcut() {
  globalShortcut.unregisterAll();
  shortcutWorks = settings.shortcut && globalShortcut.register(SHORTCUT, () => { openPanel('check'); runFromClipboard(); });
}

async function runRound(id) {
  const stale = () => id !== loopId;
  scanning = true;
  status = 'Listening to the market';
  relax();
  sendState();
  try {
    for (const alarm of await record.update(client)) {
      const what = alarm.drained ? 'the money in its pool is draining away' : `it fell ${Math.round(-alarm.change)}% since I picked it`;
      interrupt('danger', { kind: 'alarm', mint: alarm.mint, title: `${alarm.symbol} went bad`, text: `Careful: ${what}.`, short: `Careful: ${what}.` });
    }
  } catch { /* the scorecard catches up next round */ }
  if (stale()) return;
  let checked = 0;
  try {
    const result = await scanner.round({
      shouldStop: stale,
      onReport: (report) => { remember(report); record.add(report, false); },
      onFind: (report) => {
        // onReport ran first; turn that entry into a pick.
        const entry = record.entries.findLast((item) => item.mint === report.mint && item.at === report.checkedAt);
        if (entry) entry.picked = true;
        finds = [{ mint: report.mint, at: report.checkedAt, report }, ...finds.filter((item) => item.mint !== report.mint)].slice(0, 50);
        interrupt('found', reportBubble(report, `${report.symbol} looks clean`));
        sendState();
      },
    });
    if (stale()) return;
    checked = result.checked;
    status = result.sources
      ? `Heard ${result.looked} ${result.looked === 1 ? 'coin' : 'coins'}, checked ${result.checked} closely, ${result.finds ? `liked ${result.finds}` : 'liked none'}`
      : "I can't reach the market. Is the internet on?";
  } catch {
    if (stale()) return;
    status = "I can't reach the market right now. I'll try again.";
  }
  scanning = false;
  saveHistory();
  relax();
  sendState();
  loopTimer = setTimeout(() => runRound(id), rest(checked));
}

/* ---------- talking to the windows ---------- */

function publicState() {
  const { position, ...visible } = settings;
  return {
    settings: visible,
    status,
    finds: finds.map(({ mint, at, report }) => ({ mint, at, name: report.name, symbol: report.symbol, verdict: report.verdict })),
    record: record.summary(),
    watching: watchlist.entries.map(({ mint, name, symbol, at, start, price, misses }) => ({ mint, name, symbol, at, change: misses >= 3 ? null : (price / start - 1) * 100 })),
    scanning,
    shortcutWorks,
    providers: Object.entries(PROVIDERS).map(([id, item]) => ({ id, label: item.label, needsKey: item.key, suggested: item.suggested || '' })),
    saved: Object.fromEntries(SECRET_NAMES.map((name) => [name, secrets.has(name)])),
    keysPersist: secrets.persistent,
    aiReady: ai().ready,
    version: app.getVersion(),
  };
}

function updateSettings(patch) {
  const clean = sanitize(patch);
  // A key belongs to one address. Point "Something else" elsewhere and the key is forgotten.
  if ('aiBase' in clean && clean.aiBase !== settings.aiBase) secrets.set('ai:custom', '');
  const before = settings;
  settings = { ...settings, ...clean };
  files.settings.write(settings);
  if (before.size !== settings.size && pet) { settings.position = null; pet.setBounds(petBounds()); sendPet(); }
  if (before.startWithComputer !== settings.startWithComputer && app.isPackaged && process.platform !== 'linux') {
    app.setLoginItemSettings({ openAtLogin: settings.startWithComputer });
  }
  const changed = (...keys) => keys.some((key) => before[key] !== settings[key]);
  if (changed('onTop')) pet?.setAlwaysOnTop(settings.onTop, 'floating');
  if (changed('shortcut')) applyShortcut();
  if (changed('alert')) sendPet();
  if (changed('pickiness', 'depth', 'minAge', 'minCap', 'maxCap', 'hotOnly')) newScanner();
  if (changed('show', 'mode', 'pace', 'pickiness', 'depth', 'minAge', 'minCap', 'maxCap', 'hotOnly')) {
    if (settings.show === 'off') dismiss();
    applyVisibility();
    restartLoop();
  }
  buildTray();
  sendState();
}

function saveSecret(name, value) {
  if (!SECRET_NAMES.includes(name) || typeof value !== 'string' || value.length > 600) return { error: 'That key was not accepted.' };
  const text = value.trim();
  if (/[^\x21-\x7e]/.test(text)) return { error: 'That key has a space or an odd character in it. Copy it again.' };
  if (name === 'rpc' && text) {
    let ok = false;
    try { ok = new URL(text).protocol === 'https:'; } catch { /* not a URL */ }
    if (!ok) return { error: 'That should be a web address starting with https://' };
  }
  secrets.set(name, text);
  if (name === 'rpc' || name === 'jupiter') { connect(); newScanner(); restartLoop(); }
  sendState();
  return { ok: true };
}

/** Only our own two pages may call these, and only from their main frame. */
function handle(channel, handler) {
  ipcMain.handle(channel, (event, ...args) => {
    const frame = event.senderFrame;
    if (!frame || frame.parent || !frame.url.startsWith(RENDERER_URL)) throw new Error('blocked');
    return handler(...args);
  });
}

function registerHandlers() {
  handle('state', () => publicState());
  handle('settings', (patch) => updateSettings(patch));
  handle('secret', (name, value) => saveSecret(name, value));
  handle('check', (input) => checkCoin(typeof input === 'string' ? input : ''));
  handle('report', (mint) => reports.get(mint) || finds.find((item) => item.mint === mint)?.report || null);
  handle('explain', async (mint) => {
    const report = reports.get(mint) || finds.find((item) => item.mint === mint)?.report;
    if (!report || !ai().ready) return { text: '' };
    try { return { text: await ai().explain(report) }; } catch (error) { return { error: aiTrouble(error) }; }
  });
  handle('ask', async (mint, question) => {
    const report = reports.get(mint) || finds.find((item) => item.mint === mint)?.report;
    if (!report || typeof question !== 'string' || !question.trim()) return { text: '' };
    try { return { text: await ai().answer(report, question) }; } catch (error) { return { error: aiTrouble(error) }; }
  });
  handle('models', async () => {
    try { return { models: (await ai().models()).slice(0, 600) }; } catch (error) { return { error: aiTrouble(error) }; }
  });
  handle('open-link', (mint, id) => {
    // The page names a link; the address itself is always built here.
    const link = isAddress(mint) && links(mint).find((item) => item.id === id);
    if (link) shell.openExternal(link.url);
  });
  handle('open-page', (id) => { if (Object.hasOwn(PAGES, id)) shell.openExternal(PAGES[id]); });
  handle('open-panel', (tab, mint) => {
    openPanel(['check', 'finds', 'settings'].includes(tab) ? tab : 'check', isAddress(mint) ? mint : undefined);
    if (petState.bubble) dismiss();
  });
  handle('copy', (mint) => { if (isAddress(mint)) clipboard.writeText(mint); });
  handle('scan-now', () => { if (!scanning) restartLoop(); });
  handle('watch', (mint, on) => {
    if (!isAddress(mint)) return {};
    let error = null;
    if (on) {
      const report = reports.get(mint) || finds.find((item) => item.mint === mint)?.report;
      error = report ? watchlist.add(report) : 'Check the coin first.';
    } else watchlist.remove(mint);
    files.watch.write(watchlist.entries);
    sendState();
    return { error };
  });
  handle('dismiss', () => dismiss());
  handle('pet-menu', () => petMenu().popup({ window: pet }));
  handle('pet-hover', (over) => {
    if (process.platform !== 'linux' && !drag) pet.setIgnoreMouseEvents(!over, { forward: true });
  });
  handle('pet-drag', (phase) => {
    if (phase === 'start') {
      const cursor = screen.getCursorScreenPoint();
      const [x, y] = pet.getPosition();
      drag = { dx: cursor.x - x, dy: cursor.y - y, bounds: pet.getBounds() };
    } else if (phase === 'move' && drag) {
      const cursor = screen.getCursorScreenPoint();
      pet.setBounds({ ...drag.bounds, x: cursor.x - drag.dx, y: cursor.y - drag.dy });
    } else if (phase === 'end' && drag) {
      drag = null;
      const [x, y] = pet.getPosition();
      settings.position = { x, y };
      files.settings.write(settings);
    }
  });
}

function aiTrouble(error) {
  if (error.status === 401 || error.status === 403) return "The AI didn't accept your key. Check it in Settings.";
  if (error.status === 404) return "The AI doesn't know that model. Pick another one in Settings.";
  if (error.status === 402) return 'That AI account is out of credit.';
  if (error.status === 429) return 'The AI is busy or your free limit is used up. Try again later.';
  return "I couldn't reach the AI. If it runs on your own computer, make sure it's open.";
}

/* ---------- menus ---------- */

function choices(key, items) {
  return items.map(([value, label]) => ({ label, type: 'radio', checked: settings[key] === value, click: () => updateSettings({ [key]: value }) }));
}

function petMenu() {
  return Menu.buildFromTemplate([
    { label: 'Check the address I copied', click: () => { openPanel('check'); runFromClipboard(); } },
    { label: 'Open Fenn', click: () => openPanel('check') },
    { label: 'What he found', click: () => openPanel('finds') },
    { type: 'separator' },
    { label: 'Show him', submenu: choices('show', [['always', 'Always'], ['finds', 'Only when he finds something'], ['off', 'Off']]) },
    { label: 'What he checks', submenu: choices('mode', [['auto', 'The whole market'], ['manual', 'Only addresses I give him']]) },
    { label: 'How often', submenu: choices('pace', [['live', 'Non-stop'], ['1', 'Every minute'], ['3', 'Every 3 minutes'], ['10', 'Every 10 minutes'], ['30', 'Every half hour']]) },
    { label: 'When he finds one', submenu: choices('alert', [['small', 'Small note'], ['normal', 'Speech bubble'], ['full', 'Open the full report']]) },
    { type: 'separator' },
    { label: 'Settings', click: () => openPanel('settings') },
    { label: 'Quit', click: () => app.quit() },
  ]);
}

/** The clipboard is read only when this menu item is clicked. */
async function runFromClipboard() {
  const mint = findAddress(clipboard.readText().slice(0, 2000));
  const go = () => send(panel, 'panel:go', { tab: 'check', check: mint || '', missing: !mint });
  if (panel.webContents.isLoading()) panel.webContents.once('did-finish-load', go);
  else go();
}

function buildTray() {
  if (!tray) {
    const icon = nativeImage.createFromPath(path.join(RENDERER, 'icons', 'tray.png'));
    tray = new Tray(process.platform === 'darwin' ? icon.resize({ width: 18, height: 18 }) : icon);
    tray.setToolTip('Fenn');
    if (process.platform !== 'darwin') tray.on('click', () => openPanel('check'));
  }
  tray.setContextMenu(petMenu());
}

/* ---------- start ---------- */

function start() {
  if (process.platform === 'darwin') app.dock?.hide();
  Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null);

  // The windows themselves are offline: all network traffic goes through core/http.js.
  session.defaultSession.setSpellCheckerEnabled(false);
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.webRequest.onBeforeRequest((details, answer) => {
    answer({ cancel: !(details.url.startsWith(RENDERER_URL) || details.url.startsWith('devtools:') || details.url.startsWith('data:')) });
  });

  const folder = app.getPath('userData');
  files = {
    settings: new JsonFile(folder, 'settings.json'),
    secrets: new JsonFile(folder, 'keys.json'),
    finds: new JsonFile(folder, 'finds.json'),
    record: new JsonFile(folder, 'scorecard.json'),
    watch: new JsonFile(folder, 'watchlist.json'),
  };
  settings = { ...DEFAULTS, ...sanitize(files.settings.read({})) };
  if (settings.aiBase) settings.aiBase = checkBase(settings.aiBase) || '';
  secrets = new Secrets({ file: files.secrets, vault: safeStorage });
  const savedFinds = files.finds.read([]);
  finds = Array.isArray(savedFinds) ? savedFinds.filter((item) => isAddress(item?.mint) && item.report?.verdict).slice(0, 50) : [];
  record = new Record(files.record.read([]));

  watchlist = new Watchlist(files.watch.read([]));

  registerHandlers();
  connect();
  newScanner();
  createPet();
  buildTray();
  if (!settings.welcomed) {
    openPanel('check');
    settings.welcomed = true;
    files.settings.write(settings);
    setMood('happy', { kind: 'hello', title: "Hi, I'm Fenn", text: 'Click me to check a coin. Drag me anywhere. Right-click for more.' });
  }
  applyShortcut();
  restartLoop();
  watchRound();
  app.on('second-instance', () => openPanel('check'));
  app.on('activate', () => openPanel('check'));
  screen.on('display-removed', () => { settings.position = null; pet.setBounds(petBounds()); });
}

app.on('window-all-closed', () => { /* Fenn lives in the tray */ });
app.on('before-quit', () => {
  quitting = true;
  globalShortcut.unregisterAll();
  if (record && files) saveHistory();
});
