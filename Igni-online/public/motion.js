// Tweens and the error sound, shared by every page
const calm = matchMedia('(prefers-reduced-motion: reduce)');
async function tween(el, frames, ms, easing = 'cubic-bezier(.2, 1.25, .4, 1)') {
  if (calm.matches) return;
  try { await el.animate(frames, { duration: ms, easing }).finished; } catch { /* interrupted */ }
}
const shake = (el) => tween(el, [0, -10, 9, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 360, 'ease-out');

// Browsers only allow sound that starts from a click or key press, so this runs when a form is sent.
let audio;
function readySound() {
  try {
    audio ||= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
  } catch { /* no sound on this device */ }
}
function notes(list, type, loud) {
  if (!audio) return;
  for (const [pitch, wait, long] of list) {
    const start = audio.currentTime + .02 + wait;
    const note = audio.createOscillator(), volume = audio.createGain();
    note.type = type;
    note.frequency.value = pitch;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(loud, start + .012);
    volume.gain.exponentialRampToValueAtTime(.001, start + long);
    note.connect(volume).connect(audio.destination);
    note.start(start);
    note.stop(start + long + .02);
  }
}
const tenTun = () => notes([[587, 0, .24], [392, .15, .24]], 'triangle', .28); // wrong: two notes down
const diDing = () => { notes([[988, 0, .16], [1319, .11, .75]], 'sine', .22); notes([[2637, .11, .5]], 'sine', .05); }; // right: "di-DING!"
const softDing = () => notes([[784, 0, .4]], 'sine', .18); // partly right
// Interface sounds, all made on the fly
const hoverTick = () => notes([[2300, 0, .02]], 'square', .01); // a tiny click when the pointer lands on something
const clickTick = () => notes([[1500, 0, .035], [1950, .018, .05]], 'square', .03); // a soft click when you open a page
function woosh() { // a short airy sweep when a panel slides in
  if (!audio) return;
  const t = audio.currentTime + .01, src = audio.createBufferSource(), g = audio.createGain(), bp = audio.createBiquadFilter();
  const buf = audio.createBuffer(1, Math.floor(audio.sampleRate * .35), audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  src.buffer = buf;
  bp.type = 'bandpass'; bp.Q.value = .8;
  bp.frequency.setValueAtTime(450, t); bp.frequency.exponentialRampToValueAtTime(2800, t + .2);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .04); g.gain.exponentialRampToValueAtTime(.001, t + .26);
  src.connect(bp).connect(g).connect(audio.destination);
  src.start(t); src.stop(t + .3);
}
