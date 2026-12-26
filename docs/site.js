'use strict';

const $ = (selector) => document.querySelector(selector);
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
document.documentElement.classList.add('js');

/* ---------- Fenn, all over the page ---------- */

const hero = Fenn.mount($('#hero-fenn'), 'scan');
Fenn.mount($('#sleeper'), 'sleep');
for (const spot of document.querySelectorAll('.modes [data-mood]')) Fenn.mount(spot, spot.dataset.mood);

const LINES = [
  ['scan', 'Shh. Listening.'],
  ['danger', 'That one? Five wallets trading with themselves.'],
  ['scan', 'Hm. Next.'],
  ['idle', 'Can\'t tell. So I won\'t guess.'],
  ['found', 'This one checks out!'],
  ['idle', 'Doesn\'t mean it goes up, though.'],
];
const POKES = [['happy', 'Hey. That tickles.'], ['idle', 'I\'m working.'], ['danger', 'Careful with the ears!'], ['happy', 'Fine. You can stay.']];
let line = 0;
let poke = 0;
let talk;

function speak([mood, text], wait) {
  clearTimeout(talk);
  const bubble = $('#say');
  bubble.classList.add('off');
  talk = setTimeout(() => {
    bubble.textContent = text;
    bubble.classList.remove('off');
    Fenn.setMood(hero, mood);
    talk = setTimeout(() => { line = (line + 1) % LINES.length; speak(LINES[line], 4600); }, wait);
  }, 260);
}
$('#say').textContent = LINES[0][1];
talk = setTimeout(() => { line = 1; speak(LINES[1], 4600); }, 3600);
$('#hero-fenn').addEventListener('click', () => { speak(POKES[poke], 2600); poke = (poke + 1) % POKES.length; });

/* His eyes follow the pointer. */
const pupils = hero.querySelector('.fenn-face');
if (!calm.matches && window.matchMedia('(pointer: fine)').matches) {
  window.addEventListener('pointermove', (event) => {
    const box = hero.getBoundingClientRect();
    if (box.bottom < 0) return;
    const x = Math.max(-1, Math.min(1, (event.clientX - box.left - box.width * 0.42) / 600));
    const y = Math.max(-1, Math.min(1, (event.clientY - box.top - box.height * 0.55) / 500));
    pupils.setAttribute('transform', `translate(${(x * 7).toFixed(1)} ${(y * 5).toFixed(1)})`);
  }, { passive: true });
}

/* ---------- the example reports ---------- */

const EXAMPLES = {
  bad: {
    mood: 'danger', name: 'Moon Bucket', verdict: 'Stay away',
    sum: "The creator can freeze your coins and much of the trading looks fake. I'd leave this one alone.",
    rows: [
      ['Can they freeze your coins?', 'Yes. The creator can lock your wallet so you can never sell.', false],
      ['Is the trading real?', 'Probably not: just five wallets make up 83% of recent trading.', false],
      ['Can they pull the money out?', 'Yes. None of the pool is locked, so all of it could vanish at any moment.', false],
      ['Can they print more coins?', 'No. The supply is fixed for good.', true],
    ],
  },
  good: {
    mood: 'found', name: 'Good Dog', verdict: 'Looks clean',
    sum: 'I found no serious problems. That makes it less likely to be a scam, not more likely to go up.',
    rows: [
      ['Can you actually sell it?', 'Yes. I asked for a price on a $500 sale and it would lose about 1.4%.', true],
      ['Is the trading real?', 'It looks real. The last 300 trades came from 190 different wallets.', true],
      ['Do a few wallets own too much?', 'No. The 10 biggest wallets own 15% together.', true],
      ['Can they pull the money out?', 'No. 100% of the pool is locked or gone for good.', true],
    ],
  },
};

function node(tag, className, ...children) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  item.append(...children);
  return item;
}

function example(id) {
  const { mood, name, verdict, sum, rows } = EXAMPLES[id];
  const face = node('div');
  Fenn.mount(face, mood);
  $('#card').className = `card ${id}`;
  $('#card').replaceChildren(
    node('div', 'coin', name, face), node('p', 'verdict', verdict), node('p', 'sum', sum),
    node('ul', '', ...rows.map(([question, answer, ok]) => node('li', '', node('i', `tag ${ok ? 'ok' : 'no'}`, ok ? 'Good' : 'Bad'), node('b', '', question), node('span', '', answer)))),
    node('small', '', 'Example with made-up coins.'),
  );
  for (const button of document.querySelectorAll('[data-example]')) button.setAttribute('aria-pressed', String(button.dataset.example === id));
}
for (const button of document.querySelectorAll('[data-example]')) button.addEventListener('click', () => example(button.dataset.example));
example('bad');

/* ---------- stars and wind ---------- */

let seed = 7;
const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
for (const sky of document.querySelectorAll('.stars')) {
  for (let i = 0; i < 46; i += 1) {
    const star = node('i');
    star.style.left = `${random() * 100}%`;
    star.style.top = `${random() ** 1.5 * 100}%`;
    star.style.animationDelay = `${-random() * 6}s`;
    star.style.animationDuration = `${4 + random() * 5}s`;
    sky.append(star);
  }
}

const canvas = $('#wind');
const pen = canvas.getContext('2d');
let grains = [];
let frame = 0;
let last = 0;

function resize() {
  const scale = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = window.innerWidth * scale;
  canvas.height = window.innerHeight * scale;
  pen.setTransform(scale, 0, 0, scale, 0, 0);
  const amount = Math.round(Math.min(46, window.innerWidth / 26));
  grains = Array.from({ length: amount }, () => ({ x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight, depth: 0.35 + Math.random() * 0.65, phase: Math.random() * 6.3 }));
}

/* A light breeze: a few dozen grains of sand drifting across, with an occasional gust. */
function blow(now) {
  const step = Math.min(50, now - last) / 16.7;
  last = now;
  pen.clearRect(0, 0, window.innerWidth, window.innerHeight);
  const gust = 0.55 + 0.45 * Math.sin(now / 5200);
  for (const grain of grains) {
    grain.x += grain.depth * (0.35 + gust * 0.75) * step;
    grain.y += Math.sin(now / 1900 + grain.phase) * 0.16 * step;
    if (grain.x > window.innerWidth + 8) { grain.x = -8; grain.y = Math.random() * window.innerHeight; }
    pen.fillStyle = `rgba(196, 134, 84, ${0.16 + grain.depth * 0.26})`;
    pen.beginPath();
    pen.ellipse(grain.x, grain.y, 1 + grain.depth * 2.1, 0.7 + grain.depth * 0.9, 0, 0, 6.3);
    pen.fill();
  }
  frame = requestAnimationFrame(blow);
}
function weather() {
  cancelAnimationFrame(frame);
  if (!calm.matches && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(blow); }
}
window.addEventListener('resize', resize);
document.addEventListener('visibilitychange', weather);
calm.addEventListener('change', weather);
resize();
weather();

/* ---------- small things ---------- */

const system = /Windows/.test(navigator.userAgent) ? 'Windows' : /Macintosh/.test(navigator.userAgent) ? 'Mac' : /Linux/.test(navigator.userAgent) && !/Android/.test(navigator.userAgent) ? 'Linux' : '';
if (system) $('#download').textContent = `Download for ${system}`;

const watcher = new IntersectionObserver((entries) => {
  for (const entry of entries) if (entry.isIntersecting) { entry.target.classList.add('in'); watcher.unobserve(entry.target); }
}, { rootMargin: '0px 0px -8% 0px' });
for (const item of document.querySelectorAll('main h2, .card, .checks dl div, .modes li, .safe li, .brands')) { item.classList.add('rise'); watcher.observe(item); }

/* Looping animations rest while they are off screen. */
const rest = new IntersectionObserver((entries) => {
  for (const entry of entries) entry.target.classList.toggle('paused', !entry.isIntersecting);
});
for (const item of document.querySelectorAll('.hero, .modes, .report, footer')) rest.observe(item);
