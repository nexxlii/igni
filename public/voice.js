// Reading aloud. Uses Claude's voices where Igni runs inside Claude, and the device's own voices anywhere else.
const voice = (() => {
  const CLAUDE = { buttery: 'Buttery', airy: 'Airy', glassy: 'Glassy', rounded: 'Rounded' };
  const WHY = { rate_limited: 'The voice needs a little break. Try again later.', no_gesture: 'Click once more to start reading.', busy: 'Something else is using the sound right now.',
    not_granted: 'Reading aloud is turned off for this page. You can turn it on in its Permissions menu.', unavailable: 'Reading aloud isn’t available right now.' };
  const speech = window.speechSynthesis;
  let want = { name: '', rate: 1 }, state = 'idle', turn = 0;
  try { want = { ...want, ...JSON.parse(localStorage.getItem('drsn-voice')) }; } catch { /* storage is off */ }
  const claudeVoice = window.claude?.use ? window.claude.use('tts').catch(() => null) : Promise.resolve(null);

  // ---- A small player that stays in view while something is being read ----
  const player = el('div', 'player'), label = el('span'), hold = el('button', '', 'Pause'), end = el('button', '', 'Stop');
  player.popover = 'manual';
  player.setAttribute('role', 'status');
  player.append(label, hold, end);
  document.body.append(player);
  function set(now) {
    state = now;
    label.textContent = { starting: 'Getting ready…', speaking: 'Reading to you', paused: 'Paused' }[now] || '';
    hold.textContent = now === 'paused' ? 'Go on' : 'Pause';
    if (now !== 'idle') { try { player.hidePopover(); } catch { /* wasn't open */ } player.showPopover(); } else if (player.matches(':popover-open')) player.hidePopover();
    dispatchEvent(new CustomEvent('voice', { detail: now !== 'idle' }));
  }
  claudeVoice.then((t) => t?.onState((e) => set(e.state)));
  hold.addEventListener('click', async () => {
    const t = await claudeVoice, go = state === 'paused';
    if (t) return (go ? t.resume() : t.pause()).catch(() => {});
    go ? speech.resume() : speech.pause();
    set(go ? 'speaking' : 'paused');
  });
  end.addEventListener('click', stop);
  async function stop() {
    turn++;
    const t = await claudeVoice;
    if (t) return t.stop().catch(() => {});
    speech?.cancel();
    set('idle');
  }

  // Pieces of at most `max` letters, cut at paragraphs, then sentences, then words
  function pieces(text, max) {
    const out = [];
    for (const part of text.split(/\n\s*\n|\n(?=[-*•]|\d+\.)/).map((p) => p.replace(/^[-*•]\s+/, '').replace(/([\p{L}\p{N})])[ \t]*\n/gu, '$1.\n').replace(/\s+/g, ' ').trim()).filter((p) => /[\p{L}\p{N}]/u.test(p))) {
      let now = '';
      for (const s of part.match(/[^.!?]+[.!?]*\s*/g) || [part]) {
        if ((now + s).length > max && now) { out.push(now.trim()); now = ''; }
        now += s;
        while (now.length > max) { const at = now.lastIndexOf(' ', max); const cut = at > max / 2 ? at : max; out.push(now.slice(0, cut).trim()); now = now.slice(cut); }
      }
      if (now.trim()) out.push(now.trim());
    }
    return out;
  }
  const deviceVoices = () => {
    const mine = navigator.languages.map((l) => l.slice(0, 2)), good = (v) => (/natural|premium|enhanced|neural/i.test(v.name) ? 0 : /google|siri/i.test(v.name) ? 1 : 2);
    return (speech?.getVoices() || []).slice().sort((a, b) => good(a) - good(b) || mine.includes(b.lang.slice(0, 2)) - mine.includes(a.lang.slice(0, 2)) || a.name.localeCompare(b.name));
  };
  return {
    stop,
    get rate() { return want.rate; },
    // [{ id, name }], best first; empty when nothing here can speak
    async list() {
      if (await claudeVoice) return Object.entries(CLAUDE).map(([id, name]) => ({ id, name }));
      if (!speech) return [];
      if (!speech.getVoices().length) await new Promise((r) => { speech.addEventListener('voiceschanged', r, { once: true }); setTimeout(r, 1500); });
      return deviceVoices().slice(0, 40).map((v) => ({ id: v.voiceURI, name: `${v.name.replace(/^(Microsoft|Google) /, '')}${v.name.includes(v.lang) ? '' : ` (${v.lang})`}` }));
    },
    async chosen() { const all = await this.list(); return (all.find((v) => v.id === want.name) || all[0])?.id || ''; },
    async choose(change) {
      Object.assign(want, change);
      try { localStorage.setItem('drsn-voice', JSON.stringify(want)); } catch { /* storage is off */ }
      if (change.rate) (await claudeVoice)?.setRate?.(want.rate);
    },
    // Gives back a message for the student when it can't read, or nothing when all is well
    async read(text) {
      const mine = ++turn, t = await claudeVoice, name = await this.chosen();
      if (t) {
        const lines = pieces(text, 1800).slice(0, 100).map((x) => ({ text: x, voice: CLAUDE[name] ? name : 'buttery' }));
        if (!lines.length) return 'There’s nothing to read yet.';
        try { await t.speak(lines, { rate: want.rate }); return ''; } catch (e) { return e?.code === 'stopped' ? '' : WHY[e?.code] || 'The voice stopped working. Try again.'; }
      }
      if (!speech) return 'This device can’t read aloud.';
      const lines = pieces(text, 220), v = speech.getVoices().find((x) => x.voiceURI === name);
      if (!lines.length) return 'There’s nothing to read yet.';
      speech.cancel();
      set('speaking');
      for (const x of lines) {
        const problem = await new Promise((done) => {
          const u = new SpeechSynthesisUtterance(x);
          if (v) { u.voice = v; u.lang = v.lang; }
          u.rate = want.rate;
          u.onend = () => done('');
          u.onerror = (e) => done(e.error);
          speech.speak(u);
        });
        if (mine !== turn) return '';
        if (problem) { set('idle'); return 'This device can’t read that aloud.'; }
      }
      set('idle');
      return '';
    },
  };
})();
addEventListener('pagehide', () => window.speechSynthesis?.cancel());
