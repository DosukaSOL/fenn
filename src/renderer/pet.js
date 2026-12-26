'use strict';

const $ = (id) => document.getElementById(id);
const fenn = Fenn.mount($('fenn'), 'idle');
let bubble = null;

app.onPet((state) => {
  $('fenn').style.width = `${state.size}px`;
  Fenn.setMood(fenn, state.mood);
  bubble = state.bubble;
  $('bubble').hidden = !bubble;
  if (!bubble) return;
  $('title').textContent = bubble.title;
  $('text').textContent = bubble.text;
  $('more').textContent = bubble.kind === 'hello' ? 'Got it' : 'See why';
});

$('close').addEventListener('click', () => app.dismiss());
$('more').addEventListener('click', () => {
  if (bubble?.kind === 'hello') app.dismiss();
  else app.openPanel('check', bubble?.mint);
});

// Only Fenn and his bubble catch the mouse. The rest of the window lets clicks through.
let over = false;
document.addEventListener('mousemove', (event) => {
  const now = Boolean(document.elementFromPoint(event.clientX, event.clientY)?.closest('.solid'));
  if (now !== over) { over = now; app.petHover(over); }
});
document.addEventListener('mouseleave', () => { if (over && !press) { over = false; app.petHover(false); } });

let press = null;
$('fenn').addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  press = { x: event.screenX, y: event.screenY, moved: false };
  $('fenn').setPointerCapture(event.pointerId);
});
$('fenn').addEventListener('pointermove', (event) => {
  if (!press) return;
  if (!press.moved && Math.hypot(event.screenX - press.x, event.screenY - press.y) > 4) {
    press.moved = true;
    $('fenn').classList.add('dragging');
    app.petDrag('start');
  }
  if (press.moved) app.petDrag('move');
});
const release = () => {
  if (!press) return;
  const { moved } = press;
  press = null;
  $('fenn').classList.remove('dragging');
  if (moved) app.petDrag('end');
  else app.openPanel('check', bubble?.mint);
};
$('fenn').addEventListener('pointerup', release);
$('fenn').addEventListener('pointercancel', () => { if (press?.moved) app.petDrag('end'); press = null; $('fenn').classList.remove('dragging'); });
document.addEventListener('contextmenu', (event) => { event.preventDefault(); app.petMenu(); });
