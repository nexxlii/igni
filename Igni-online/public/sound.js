// The sound of the camp: a crackling fire and quiet lofi music, all made by the browser itself.
// makeCamp(audio, out) returns play(from, to), which schedules everything between two moments.
function makeCamp(ctx, out) {
  const fire = ctx.createGain(), music = ctx.createGain();
  fire.connect(out);
  music.connect(out);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), brown = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const n = noise.getChannelData(0), w = brown.getChannelData(0);
  for (let i = 0, last = 0; i < n.length; i++) { n[i] = Math.random() * 2 - 1; last = (last + .02 * n[i]) / 1.02; w[i] = last * 3.2; }
  for (let i = 0; i < 2000; i++) w[w.length - 1 - i] += (w[0] - w[w.length - 1 - i]) * (1 - i / 2000); // no click where it loops
  const filter = (type, f, q = .7) => { const x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  const loop = (buffer, gain, to, ...through) => {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buffer; s.loop = true; g.gain.value = gain;
    [s, ...through, g, to].reduce((a, b) => (a.connect(b), b));
    s.start();
  };
  loop(brown, .5, fire, filter('lowpass', 260)); // the soft roar
  loop(noise, .006, music, filter('bandpass', 2600, .5)); // a little record hiss

  const burst = (t, to, gain, long, f, q) => {
    const s = ctx.createBufferSource(), g = ctx.createGain(), b = filter('bandpass', f, q);
    s.buffer = noise;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + .002);
    g.gain.exponentialRampToValueAtTime(.0005, t + long);
    s.connect(b).connect(g).connect(to);
    s.start(t, Math.random() * 3, long + .02);
  };
  const warm = filter('lowpass', 1500);
  warm.connect(music);
  const wobble = ctx.createOscillator(), depth = ctx.createGain(); // like an old tape
  wobble.frequency.value = .55; depth.gain.value = 7;
  wobble.connect(depth);
  wobble.start();
  const tone = (t, midi, gain, long, type = 'sine', soft = .03) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = 440 * 2 ** ((midi - 69) / 12);
    depth.connect(o.detune);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + soft);
    g.gain.exponentialRampToValueAtTime(.0008, t + long);
    o.connect(g).connect(warm);
    o.start(t);
    o.stop(t + long + .05);
    o.onended = () => { depth.disconnect(o.detune); g.disconnect(); };
  };
  const kick = (t, gain) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(105, t);
    o.frequency.exponentialRampToValueAtTime(44, t + .13);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(.001, t + .26);
    o.connect(g).connect(music);
    o.start(t);
    o.stop(t + .3);
  };
  const CHORDS = [[41, 57, 60, 64, 67], [40, 55, 59, 62, 66], [38, 57, 60, 65, 64], [36, 55, 59, 64, 62], [45, 55, 60, 64, 71], [38, 57, 60, 65, 69], [43, 53, 59, 64, 69], [36, 55, 59, 64, 67]];
  const TUNE = [72, 74, 76, 79, 81, 84], half = 60 / 72 / 2; // 72 beats a minute, counted in half beats
  let step = 0, nextStep = null, nextPop = null, place = 2;
  return {
    fire, music,
    play(from, to) {
      if (nextStep === null || nextStep < from - 1) { nextStep = from + .1; nextPop = from + .2; }
      for (; nextPop < to; nextPop += .08 + Math.random() ** 2 * 1.1) {
        const pops = Math.random() < .2 ? 2 + Math.floor(Math.random() * 5) : 1;
        for (let i = 0; i < pops; i++) burst(nextPop + i * (.02 + Math.random() * .06), fire, .12 + Math.random() ** 3 * .6, .008 + Math.random() * .035, 500 + Math.random() * 2300, 1.4);
      }
      for (; nextStep < to; nextStep += half, step++) {
        const s = step % 8, t = nextStep + (s % 2 ? half * .18 : 0), bar = Math.floor(step / 8), chord = CHORDS[bar % 8];
        if (s === 0) {
          chord.slice(1).forEach((m, i) => { tone(t + i * .028, m, .085, 3.1); tone(t + i * .028, m + 12, .012, 1.3); });
          tone(t, chord[0], .2, 1.5, 'triangle');
        }
        if (s === 5) { chord.slice(2).forEach((m, i) => tone(t + i * .02, m, .04, 1.4)); tone(t, chord[0], .12, .9, 'triangle'); }
        if (bar % 16 > 1) { // the drums wait two bars
          if (s === 0 || s === 5) kick(t, s ? .2 : .3);
          if (s === 2 || s === 6) burst(t, music, .17, .13, 1500, .7);
          burst(t, music, s % 2 ? .018 : .032, .04, 6500, 1);
        }
        if (bar % 4 !== 3 && Math.random() < (s % 2 ? .16 : .34)) { // a small tune that never repeats exactly
          place = Math.max(0, Math.min(5, place + Math.floor(Math.random() * 3) - 1));
          tone(t, TUNE[place], .05, 1.5, 'sine', .015);
        }
      }
    },
  };
}
// Turns the camp on and off, with a fade
const camp = (() => {
  let ctx, out, sounds, timer, wanted = false, levels = { fire: 45, music: 40 }, quiet = 1;
  const loud = (v) => (v / 100) ** 2;
  const apply = () => { sounds.fire.gain.setTargetAtTime(loud(levels.fire) * 1.1 * quiet, ctx.currentTime, .1); sounds.music.gain.setTargetAtTime(loud(levels.music) * 1.5 * quiet, ctx.currentTime, .1); };
  const run = () => sounds.play(ctx.currentTime, ctx.currentTime + 2.5); // far ahead, so it keeps going in a background tab
  async function wake() {
    if (!wanted) return;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        out = ctx.createGain();
        out.gain.value = 0;
        out.connect(ctx.destination);
        sounds = makeCamp(ctx, out);
      }
      await ctx.resume();
      if (!wanted || ctx.state !== 'running') return;
      apply();
      out.gain.setTargetAtTime(1, ctx.currentTime, .7);
      clearInterval(timer);
      run();
      timer = setInterval(run, 400);
    } catch { /* no sound on this device */ }
  }
  // Browsers stay silent until the visitor clicks or presses something
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (wanted && ctx?.state !== 'running') wake(); });
  return {
    start() { wanted = true; wake(); },
    stop() {
      wanted = false;
      clearInterval(timer);
      if (!ctx) return;
      out.gain.setTargetAtTime(0, ctx.currentTime, .12);
      setTimeout(() => { if (!wanted) ctx.suspend(); }, 700);
    },
    hush(on) { quiet = on ? .25 : 1; if (sounds) apply(); },
    set(fire, music) { levels = { fire, music }; if (sounds) apply(); },
  };
})();
addEventListener('voice', (e) => camp.hush(e.detail)); // softer while something is being read
