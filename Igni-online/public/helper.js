// The AI helper: a panel that slides in from the side, on the homepage and inside notebooks
async function slideOpen(sheet) {
  // One page at a time: opening a tab closes the others. The profile view (#showcase) sits on top, so it keeps the page under it.
  if (sheet.id !== 'showcase') document.querySelectorAll('dialog.sheet[open]').forEach((d) => { if (d !== sheet) d.close(); });
  document.documentElement.classList.add('sheeting'); // closes the campfire scene + stops its animations while a page is open
  sheet.show(); // non-modal, so the sidebar stays usable — it reads as a page, not a popup
  sheet.scrollTop = 0;
  try { woosh(); } catch { /* no sound yet */ }
  await tween(sheet, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 220, 'cubic-bezier(.2, 1, .3, 1)');
}
async function shut(sheet) {
  await tween(sheet, [{ opacity: 1 }, { opacity: 0 }], 130, 'ease-in');
  sheet.close();
  if (!document.querySelector('dialog.sheet[open]')) document.documentElement.classList.remove('sheeting'); // back to the campfire
}
document.querySelectorAll('.sheet').forEach((s) => {
  s.addEventListener('cancel', (e) => { e.preventDefault(); shut(s); });
  s.addEventListener('click', (e) => { if (e.target === s || e.target.closest('[data-shut]')) shut(s); }); // beside it, or on the cross
});

const helper = (() => {
  const sheet = $('helper'), log = $('ai-log'), about = $('ai-about'), box = $('ai-box'), voices = $('ai-voice'), rate = $('ai-rate');
  const TASKS = { read: 'Read it to me', summary: 'Summarise', check: 'Check for mistakes', add: 'What should I add?', explain: 'Explain it simply', cards: 'Make flashcards' };
  let here = null, history = [], running = null, books = [];

  $('ai-tasks').append(...Object.entries(TASKS).map(([id, name]) => {
    const b = el('button', '', name);
    b.addEventListener('click', () => run(id));
    return b;
  }));
  // "page:12", "book:3" or "all"
  const target = () => { const [kind, id] = about.value.split(':'); return kind === 'page' ? { notebook: here.book.id, page: Number(id) } : kind === 'book' ? { notebook: Number(id) } : { notebook: 'all' }; };

  function bubble(className, ...parts) {
    const b = el('div', `bubble ${className}`);
    b.append(...parts);
    log.append(b);
    tween(b, [{ opacity: 0, transform: 'translateY(16px) scale(.97)' }, { opacity: 1, transform: 'none' }], 300);
    b.scrollIntoView({ block: 'nearest' });
    return b;
  }
  const plain = (parts) => parts.map((p) => [p.title, p.text, ...p.list.map((x) => `- ${x}`)].filter(Boolean).join('\n')).join('\n\n');
  function answer(parts) {
    const out = [];
    for (const p of parts) {
      if (p.title) out.push(el('h4', '', p.title));
      if (p.text) out.push(el('p', '', p.text));
      if (p.list.length) { const ul = el('ul'); ul.append(...p.list.map((x) => el('li', '', x))); out.push(ul); }
    }
    const tools = el('div', 'bubble-tools'), listen = el('button', '', 'Listen');
    listen.addEventListener('click', () => aloud(plain(parts)));
    tools.append(listen);
    if (here) {
      const keep = el('button', '', 'Add to this page');
      keep.addEventListener('click', () => { here.add(plain(parts)); keep.disabled = true; keep.textContent = 'Added'; });
      tools.append(keep);
    } else if (about.value.startsWith('book:')) {
      const id = target().notebook, keep = el('button', '', 'Save as a page');
      keep.addEventListener('click', async () => {
        keep.disabled = true;
        try { await ask('/api/pages', { item: { notebook: id, title: parts[0].title || 'From the AI helper', body: plain(parts) } }); track('page'); keep.textContent = 'Saved'; } catch (err) { keep.disabled = false; keep.textContent = 'Try again'; }
      });
      tools.append(keep);
    }
    bubble('ai', ...out, tools);
  }
  async function aloud(text) {
    track('read');
    const problem = await voice.read(text);
    if (problem) bubble('ai oops', el('p', '', problem));
  }
  function flashcards(cards) {
    let at = 0, back = false;
    const card = el('button', 'flashcard'), count = el('span'), next = el('button', '', 'Next card'), tools = el('div', 'bubble-tools');
    const paint = () => { card.replaceChildren(el('small', '', back ? 'Answer' : 'Click to see the answer'), el('b', '', back ? cards[at].a : cards[at].q)); card.classList.toggle('back', back); count.textContent = `${at + 1} of ${cards.length}`; };
    const turn = async (change) => { await tween(card, [{}, { transform: 'scaleX(0)' }], 110, 'ease-in'); change(); paint(); tween(card, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 200); };
    card.addEventListener('click', () => turn(() => { back = !back; if (back) flips++; }));
    next.addEventListener('click', () => turn(() => { at = (at + 1) % cards.length; back = false; }));
    tools.append(next, count);
    paint();
    bubble('ai', card, tools);
  }
  let flips = 0; // told in one go
  const tellFlips = () => { if (flips) track('flip', flips); flips = 0; };
  setInterval(tellFlips, 5000);
  async function send(body, done) {
    running?.abort();
    const mine = running = new AbortController();
    const dots = el('div', 'dots');
    dots.append(el('i'), el('i'), el('i'));
    const wait = bubble('ai wait', dots);
    try {
      const data = await ask('/api/ai', { ...body, day: iso(new Date()) }, mine.signal);
      wait.remove();
      if (running === mine) done(data);
    } catch (err) {
      wait.remove();
      if (running === mine && err.name !== 'AbortError') bubble('ai oops', el('p', '', errorText(err)));
    }
    if (running === mine) running = null;
  }
  async function run(task) {
    if (here && !await here.save()) return bubble('ai oops', el('p', '', 'Your notes couldn’t be saved, so I can’t read them yet.'));
    const t = target();
    bubble('me', el('p', '', TASKS[task]));
    if (task === 'read') {
      try {
        const ids = t.notebook === 'all' ? books.map((b) => b.id) : [t.notebook];
        const items = (await Promise.all(ids.map((id) => ask(`/api/pages?notebook=${id}`)))).flatMap((r) => r.items);
        return aloud(items.filter((p) => !t.page || p.id === t.page).map((p) => `${p.title}\n\n${p.body}`).join('\n\n'));
      } catch (err) { return bubble('ai oops', el('p', '', errorText(err))); }
    }
    send({ task, ...t }, (data) => {
      track({ ask: 1, [{ add: 'addtip' }[task] || task]: 1 });
      if (data.cards) return flashcards(data.cards);
      history.push({ who: 'me', text: TASKS[task] }, { who: 'ai', text: plain(data.parts) });
      answer(data.parts);
    });
  }
  $('ai-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const question = box.value.trim();
    if (!question || running) return box.focus();
    if (here) await here.save();
    box.value = '';
    bubble('me', el('p', '', question));
    send({ task: 'chat', question, history, ...target() }, (data) => {
      // typing "check my notes" counts just like pressing the button
      const means = { check: /check|mistake|correct|controleer|nakijk|fout/i, summary: /summar|samenvat/i, explain: /explain|leg .*uit|uitleg/i };
      track({ ask: 1, chat: 1, ...Object.fromEntries(Object.entries(means).map(([k, r]) => [k, r.test(question) ? 1 : 0])) });
      history.push({ who: 'me', text: question }, { who: 'ai', text: plain(data.parts) });
      answer(data.parts);
    });
  });
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('ai-form').requestSubmit(); } });

  // ---- Voice settings ----
  async function fillVoices() {
    const all = await voice.list();
    voices.replaceChildren(...all.map((v) => { const o = el('option', '', v.name); o.value = v.id; return o; }));
    voices.value = await voice.chosen();
    $('ai-voicebox').hidden = !all.length;
    rate.value = voice.rate;
  }
  async function sample() { const problem = await voice.read('Hi! This is how I sound when I read your notes to you.'); if (problem) $('ai-voicenote').textContent = problem; }
  voices.addEventListener('change', async () => { await voice.choose({ name: voices.value }); sample(); });
  rate.addEventListener('change', () => voice.choose({ rate: Number(rate.value) }));
  $('ai-try').addEventListener('click', sample);
  // Closing the panel doesn't stop an answer: it's there, and counted, when you come back

  return {
    run,
    // `place` comes from a notebook: { book, page, save(), add(text) }
    async open(place = null) {
      if (here?.book !== place?.book && !running) { log.replaceChildren(); history = []; }
      here = place;
      books = [];
      try { books = (await ask('/api/notebooks')).items; } catch { /* asking without notes still works */ }
      const option = (value, name) => { const o = el('option', '', name); o.value = value; return o; };
      about.replaceChildren(...(place ? [option(`page:${place.page.id}`, 'This page'), option(`book:${place.book.id}`, `All of ${place.book.name}`)] : [option('all', 'All my notebooks'), ...books.map((b) => option(`book:${b.id}`, b.name))]), ...(place ? [option('all', 'All my notebooks')] : []));
      if (!log.children.length) bubble('ai', el('p', '', place ? 'Pick something above, or ask me anything about your notes.' : 'Hi! I can read all your notebooks, your timetable, planner and grades. What do you want to know?'));
      fillVoices();
      if (!sheet.open) slideOpen(sheet);
    },
  };
})();
