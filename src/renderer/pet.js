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
  const note = state.small && Boolean(bubble.mint);
  $('bubble').classList.toggle('note', note);
  if (note) $('text').textContent = bubble.short;
  $('address').hidden = !bubble.mint;
  if (bubble.mint) $('ca').textContent = `${bubble.mint.slice(0, 6)}…${bubble.mint.slice(-6)}`;
  $('copy').textContent = 'Copy';
  $('address').setAttribute('aria-label', 'Copy the coin address');
  $('more').textContent = bubble.kind === 'hello' ? 'Got it' : 'See why';
});

$('title').addEventListener('click', () => { if (bubble?.mint) app.openPanel('check', bubble.mint); });
$('close').addEventListener('click', () => app.dismiss());
$('more').addEventListener('click', () => {
  if (bubble?.kind === 'hello') app.dismiss();
  else app.openPanel('check', bubble?.mint);
});

$('address').addEventListener('click', async () => {
  await app.copy(bubble.mint);
  $('copy').textContent = 'Copied';
  setTimeout(() => { $('copy').textContent = 'Copy'; }, 1600);
});

/* Two soft notes, rising for good news and falling for bad. */
app.onChime((mood) => {
  const sound = new AudioContext();
  const notes = mood === 'danger' ? [440, 330] : [523, 784];
  notes.forEach((pitch, i) => {
    const at = sound.currentTime + i * 0.16;
    const tone = sound.createOscillator();
    const volume = sound.createGain();
    tone.type = 'triangle';
    tone.frequency.value = pitch;
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(0.14, at + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
    tone.connect(volume).connect(sound.destination);
    tone.start(at);
    tone.stop(at + 0.55);
  });
  setTimeout(() => sound.close(), 1200);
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
