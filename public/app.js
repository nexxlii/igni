// Small helpers every page uses
const $ = (id) => document.getElementById(id);
function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  if (tag === 'button') e.type = 'button';
  return e;
}

// ---- Going to another page ----
function go(path, replace) { replace ? location.replace(path) : location.assign(path); }
let beforeLeave = null; // a page can finish saving first
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-go]');
  if (!b) return;
  try { clickTick(); } catch { /* no sound yet */ } // soft click as the page changes
  await beforeLeave?.();
  const page = b.closest('.app');
  if (page) await tween(page, [{}, { opacity: 0, transform: 'translateY(40px) scale(.95)' }], 180, 'ease-in');
  go(b.dataset.go);
});

// ---- Dates and times ----
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromIso = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const plus = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const weekday = (d) => d.getDay() || 7;
const pretty = (t) => t.replace(/^0/, '');
const dayText = (d, options) => d.toLocaleDateString('en-GB', options);
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

// ---- Talking to the server ----
async function ask(path, body, signal) {
  const r = await fetch(path, body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  const data = await r.json();
  if (r.status === 401) go('/', true);
  if (!r.ok) throw Object.assign(new Error(data.error), { field: data.field, fromSite: true });
  return data;
}
const errorText = (err) => (err.fromSite ? err.message : 'Can’t reach the site. Check your connection and try again.');

// ---- Popups with a form ----
async function openPop(pop, first) {
  pop.showModal();
  pop.scrollTop = 0;
  if (first && matchMedia('(min-width: 761px)').matches) first.focus();
  await tween(pop, [{ opacity: 0, transform: 'translateY(50px) scale(.88)' }, { opacity: 1, transform: 'none' }], 420);
}
async function closePop(pop) {
  await tween(pop, [{}, { opacity: 0, transform: 'translateY(30px) scale(.92)' }], 150, 'ease-in');
  pop.close();
}
document.querySelectorAll('.form-pop').forEach((pop) => {
  pop.addEventListener('cancel', (e) => { e.preventDefault(); closePop(pop); });
  pop.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closePop(pop)));
});
function say(pop, text = '', bad = false, field) {
  const p = pop.querySelector('.note');
  p.textContent = text;
  p.classList.toggle('bad', bad);
  for (const f of pop.querySelector('form').elements) if (f.name && f.type !== 'radio' && f.type !== 'checkbox') f.setAttribute('aria-invalid', String(bad && f.name === field));
}
function sayError(pop, err) {
  say(pop, errorText(err), true, err.field);
  tenTun();
  shake(pop);
  if (err.field) pop.querySelector('form').elements[err.field]?.focus?.();
}

// ---- "Deleted. Undo" ----
const toastBox = el('div', 'toast');
toastBox.hidden = true;
toastBox.setAttribute('role', 'status');
toastBox.append(el('span'), el('button', '', 'Undo'));
document.body.append(toastBox);
let toastTimer;
function toast(text, undo) {
  toastBox.firstChild.textContent = text;
  toastBox.lastChild.onclick = async () => {
    try { await undo(); toastBox.hidden = true; } catch (err) { toastBox.firstChild.textContent = errorText(err); }
  };
  toastBox.hidden = false;
  tween(toastBox, [{ opacity: 0, transform: 'translate(-50%, 40px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], 350);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastBox.hidden = true; }, 8000);
}

// ---- Missions and achievements: report what happened, cheer when something is earned ----
const cheers = el('div', 'cheers');
cheers.setAttribute('role', 'status');
cheers.popover = 'manual'; // so it also shows above an open popup
document.body.append(cheers);
const toldToday = new Set();
const QUIET = ['wave', 'style', 'look', 'night', 'early', 'weekend', 'poke', 'theme', 'cover', 'minutes'];
// track('quiz') or track({ words: 12, letters: 60 })
async function track(what, n = 1, more = {}) {
  const counts = typeof what === 'string' ? { [what]: n } : { ...what };
  for (const k of Object.keys(counts)) if (!counts[k]) delete counts[k];
  if (Object.keys(counts).some((k) => counts[k] > 0 && !QUIET.includes(k))) {
    const d = new Date(), h = d.getHours();
    for (const [name, now] of [['night', h >= 21 || h < 4], ['early', h >= 4 && h < 8], ['weekend', weekday(d) > 5]]) if (now && !toldToday.has(name + iso(d))) { toldToday.add(name + iso(d)); counts[name] = 1; }
  }
  if (!Object.keys(counts).length) return;
  try {
    const r = await fetch('/api/track', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ counts, ...more, day: iso(new Date()) }) });
    if (!r.ok) return;
    let { news } = await r.json();
    const won = news.filter((x) => x.type === 'Achievement');
    if (news.length > 3 && won.length > 1) news = [...news.filter((x) => x.type !== 'Achievement'), { type: `${won.length} achievements`, title: `${won.slice(0, 2).map((x) => x.title).join(', ')}${won.length > 2 ? ' and more' : ''}`, embers: won.reduce((s, x) => s + x.embers, 0) }];
    news.forEach((x, i) => setTimeout(() => {
      const box = el('button', 'cheer'), text = el('div'), mission = x.type === 'Mission';
      text.append(el('span', '', mission ? 'Mission done' : x.type), el('b', '', x.title));
      box.append(text, el('em', '', `+${x.embers}`));
      box.lastChild.title = 'embers';
      box.setAttribute('aria-label', `${mission ? 'Mission done' : 'Achievement'}: ${x.title}. Tap to see it.`);
      const toTitle = x.type === 'Achievement' ? x.title : null; // the consolidated "N achievements" box just opens the list
      box.addEventListener('click', () => showEarned(mission ? 'missions' : 'achievements', toTitle));
      cheers.append(box);
      if (cheers.children.length > 3) cheers.firstChild.remove();
      try { cheers.hidePopover(); } catch { /* wasn't open */ }
      cheers.showPopover();
      readySound();
      diDing();
      tween(box, [{ opacity: 0, transform: 'translateX(-120%)' }, { opacity: 1, transform: 'none' }], 480);
      setTimeout(async () => { await tween(box, [{}, { opacity: 0, transform: 'translateX(-120%)' }], 260, 'ease-in'); box.remove(); if (!cheers.children.length) cheers.hidePopover(); }, 4200);
    }, 250 + i * 700));
    if (news.length) dispatchEvent(new Event('earned'));
  } catch { /* counting must never get in the way */ }
}
// Tapping a pop-up opens where you can see it. On the home page that's a sheet; elsewhere, go home and open it there.
function showEarned(kind, title) {
  if (window.openEarnedSheet) return window.openEarnedSheet(kind, title);
  try { sessionStorage.setItem('igni-earned', JSON.stringify({ kind, title })); } catch { /* storage off */ }
  go('/home');
}

// ---- Picking colours: ready-made ones plus any colour you like ----
const PALETTE = ['#ffbe6f', '#ff9440', '#f58f7c', '#d9534a', '#e79ab8', '#b9a5dc', '#7a6bc4', '#8dbbdc', '#3f78a8', '#8fc9b5', '#3f8f78', '#c3cf7c', '#e9d3a6', '#8a5a44', '#fff4ec', '#2f2a33'];

// ---- Profile pictures: 25 made-up avatars, a coloured disc with a white emblem ----
const AV_BG = [['#ff9440', '#ffcf9a'], ['#f58f7c', '#ffc7bb'], ['#e0544a', '#ff9d94'], ['#e79ab8', '#ffd0e2'], ['#b9a5dc', '#e2d6ff'], ['#7a6bc4', '#b7acf0'], ['#5c8fd6', '#a8c9f2'], ['#3f8f78', '#86cdb6'], ['#c3cf7c', '#e6edb3'], ['#e0a500', '#ffd864']];
const AV_ICON = [
  'M12 3c1.2 4.2 5 5.4 5 9.3A5 5 0 0 1 7 12.3c0-2 1-3 2.3-5 .9 1 2 .2 2.7-4.3z', // flame
  'M12 3l2.4 5.8 6.3.5-4.8 4.1 1.5 6.1L12 16.6l-5.4 2.9 1.5-6.1-4.8-4.1 6.3-.5z', // star
  'M15.5 3a9 9 0 1 0 5.5 15A7.2 7.2 0 0 1 15.5 3z', // moon
  'M13 2L4 14h6l-1 8 9-12h-6z', // bolt
  'M12 20s-7-4.4-7-9.6A3.6 3.6 0 0 1 12 7a3.6 3.6 0 0 1 7 3.4C19 15.6 12 20 12 20z', // heart
  'M5 19c0-8 6-14 14.5-14C19.5 13 13 19 5 19zM8.5 15.5c3-3.2 6-5.5 8.5-6.8', // leaf
  'M12 2.5l1.6 6 6 1.6-6 1.6L12 17.7l-1.6-6-6-1.6 6-1.6z', // sparkle
  'M4 8.5l4 3.5 4-6.5 4 6.5 4-3.5V17H4z', // crown
  'M12 4c3 0 5.5 2.4 5.5 5.4 0 2-1 3-2.4 4.6-1 1.1-1.2 1.8-1.2 3H10c0-1.2-.3-1.9-1.2-3C7.4 12.4 6.5 11.4 6.5 9.4 6.5 6.4 9 4 12 4zM10 19h4', // bulb
  'M7 10a5 5 0 0 1 10 0c0 3-2.2 4.4-2.2 7H9.2C9.2 14.4 7 13 7 10zM10 20h4', // droplet-ish
];
const AVATARS = Array.from({ length: 25 }, (_, i) => ({ bg: AV_BG[(i * 3) % AV_BG.length], icon: AV_ICON[i % AV_ICON.length] }));
function avatarSVG(i) {
  const a = AVATARS[((i | 0) % 25 + 25) % 25];
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><defs><radialGradient id="avg${i}" cx=".35" cy=".3"><stop offset="0" stop-color="${a.bg[1]}"/><stop offset="1" stop-color="${a.bg[0]}"/></radialGradient></defs><rect width="48" height="48" rx="14" fill="url(#avg${i})"/><g transform="translate(12 12) scale(1)" fill="#fff" fill-opacity=".95"><path d="${a.icon}"/></g></svg>`;
}
function setAvatar(node, i) { if (node) node.innerHTML = avatarSVG(i); }
function colorRow(box, name, label, get, set, colors = PALETTE) {
  box.className = 'swatches';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', label);
  const own = el('label', 'own'), input = el('input');
  input.type = 'color';
  input.id = `${name}-own`;
  input.setAttribute('aria-label', `${label}: any colour`);
  own.append(input);
  const paint = () => {
    const now = get();
    buttons.forEach((b) => b.setAttribute('aria-pressed', b.value === now));
    own.classList.toggle('on', !colors.includes(now));
    input.value = now;
  };
  const buttons = colors.map((c) => {
    const b = el('button');
    b.value = c;
    b.style.background = c;
    b.setAttribute('aria-label', `${label} ${c}`);
    b.addEventListener('click', () => { set(c); paint(); });
    return b;
  });
  input.addEventListener('input', () => { set(input.value); paint(); });
  box.replaceChildren(...buttons, own);
  paint();
}
// Dark or light text, whichever is easier to read on a colour
function textOn(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b > .2 ? '#2b1811' : '#fff4ec';
}

// ---- Time spent in Igni, counted only while someone is really there ----
let lastSeen = Date.now();
for (const e of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(e, () => { lastSeen = Date.now(); }, { passive: true });
setInterval(() => { if (!document.hidden && Date.now() - lastSeen < 120_000 && !document.querySelector('.auth')?.checkVisibility()) track('minutes'); }, 60_000);

// ---- Focus timer: study for a set time; the site warns if you try to leave mid-session ----
// The session lives in localStorage so it survives moving between pages, and a pill shows on every page.
const focus = (() => {
  const KEY = 'drsn-focus';
  // A focus run is a PLAN: a list of blocks [{ subject, minutes }] that play one after another.
  // State in storage: { plan, i, end, doneMin }. i is the block running now; end is when it finishes.
  let pill, tick, ending = false;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  const active = () => { const s = read(); return s && s.end > Date.now() ? s : null; };
  const stored = () => { const s = read(); return s && Array.isArray(s.plan) ? s : null; };
  const block = (s) => s && s.plan[s.i];
  const left = (s) => Math.max(0, Math.round((s.end - Date.now()) / 1000));
  const clock = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  function build() {
    if (pill) return;
    pill = el('div', 'focus-pill');
    pill.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg><div class="focus-mid"><b></b><i class="focus-bar"><i></i></i></div><button type="button" aria-label="Stop the focus timer">Stop</button>';
    pill.querySelector('svg').style.cssText = 'width:1.5rem;flex:none;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round';
    pill.lastElementChild.addEventListener('click', giveUp);
    document.body.append(pill);
  }
  const label = (s, sec) => { const b = block(s); return (b && b.subject ? `${b.subject} · ` : '') + clock(sec); };
  const paintPill = (s) => { pill.querySelector('b').textContent = label(s, left(s)); const b = block(s), total = (b?.minutes || 1) * 60, done = Math.max(0, Math.min(100, (1 - left(s) / total) * 100)); pill.querySelector('.focus-bar > i').style.width = `${done}%`; };
  function paint(dim) { // the pill fades when you leave the home page, so it's a quiet reminder, not a nag
    if (pill) pill.classList.toggle('faded', !!dim);
  }
  function show() {
    const s = active();
    if (!s) { stop(); return; }
    build();
    pill.hidden = false;
    paint(!document.body.classList.contains('home')); // quiet on other pages, full on home
    paintPill(s);
    clearInterval(tick);
    tick = setInterval(() => {
      const now = active();
      if (!now) return done();
      paintPill(now);
    }, 1000);
  }
  function startBlock(s) {
    s.end = Date.now() + Math.max(1, Math.round(block(s).minutes)) * 60000;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage off */ }
    show();
  }
  async function done() { // the current block ran out
    clearInterval(tick);
    const s = stored();
    if (!s || ending) { localStorage.removeItem(KEY); if (pill) pill.hidden = true; return; }
    const just = block(s);
    s.doneMin = (s.doneMin || 0) + (just.minutes || 0);
    readySound(); diDing();
    const next = s.plan[s.i + 1];
    if (next) {
      s.i += 1;
      try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage off */ }
      // "Focus done!" for the block that finished; when it fades, the next subject starts on its own
      cheer('Focus done!', just.subject ? `${just.subject} done — up next: ${next.subject || 'next block'}` : `Up next: ${next.subject || 'next block'}`, () => startBlock(s));
    } else { // whole plan finished
      localStorage.removeItem(KEY);
      if (pill) pill.hidden = true;
      track({ focus: 1, focustime: s.doneMin, focuslong: s.doneMin >= 45 ? 1 : 0 });
      cheer('Focus done!', `Nice! You focused for ${s.doneMin} ${s.doneMin === 1 ? 'minute' : 'minutes'}.`);
    }
  }
  let armed; // two taps to give up, so a stray click doesn't end a run
  function giveUp() {
    const s = active();
    if (!s) return;
    const btn = pill.lastElementChild;
    if (!armed) {
      btn.textContent = `${clock(left(s))} left — tap to give up`;
      pill.classList.add('arming');
      armed = setTimeout(() => { armed = null; btn.textContent = 'Stop'; pill.classList.remove('arming'); }, 3500);
      return;
    }
    clearTimeout(armed); armed = null;
    ending = true;
    clearInterval(tick);
    const s2 = stored();
    const got = (s2 && s2.doneMin) || 0;
    if (got > 0) track({ focustime: got }); // keep the minutes you did put in
    localStorage.removeItem(KEY);
    pill.hidden = true;
    pill.classList.remove('arming');
    btn.textContent = 'Stop';
    ending = false;
  }
  function stop() { clearInterval(tick); if (pill) pill.hidden = true; }
  function cheer(title, text, then) { // a small banner on whatever page you're on; `then` runs once it fades
    const b = el('div', 'focus-done');
    b.append(el('b', '', title), el('span', '', text));
    document.body.append(b);
    tween(b, [{ opacity: 0, transform: 'translate(-50%, 20px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], 400);
    setTimeout(async () => { await tween(b, [{}, { opacity: 0 }], 300); b.remove(); then?.(); }, then ? 2600 : 5000);
  }
  // The browser only allows a generic "leave site?" warning, so we also show the time in the pill
  addEventListener('beforeunload', (e) => { if (active()) { e.preventDefault(); e.returnValue = ''; } });
  addEventListener('storage', (e) => { if (e.key === KEY) show(); }); // another tab started/stopped one
  show();
  return {
    running: active,
    // plan is a list of { subject, minutes }; a bare number still works as one block
    start(plan) {
      const list = (Array.isArray(plan) ? plan : [{ subject: null, minutes: plan }])
        .map((b) => ({ subject: b.subject || null, minutes: Math.max(1, Math.min(180, Math.round(b.minutes))) }))
        .filter((b) => b.minutes);
      if (!list.length) return 0;
      const s = { plan: list, i: 0, doneMin: 0, end: 0 };
      startBlock(s);
      return list.reduce((t, b) => t + b.minutes, 0);
    },
    left() { const s = active(); return s ? left(s) : 0; },
    plan() { const s = stored(); return s ? s.plan : null; },
    at() { const s = stored(); return s ? s.i : 0; },
    fade: paint,
    clock,
  };
})();

// ---- First-run guided tour: spotlight each part of the home menu, with a skip ----
const TOUR_KEY = 'igni-tour-done';
const TOUR = [
  { title: 'Welcome to Igni 🔥', text: "Give me 30 seconds and I'll show you around. You can skip any time." },
  { sel: '.dock-list [data-open="/timetable"]', title: 'Your timetable', text: 'Tap here to add your classes and tests, so your whole week lives in one place.' },
  { sel: '.dock-list [data-open="/notebooks"]', title: 'Notebooks', text: 'Write your notes here, then hit the AI button and it turns them into practice quizzes.' },
  { sel: '.dock-list [data-open="/planner"]', title: 'Planner', text: 'Keep homework and tests with their due dates, so nothing sneaks up on you.' },
  { sel: '.dock-list [data-sheet="focus"]', title: 'Focus timer', text: 'Line up study blocks — like 5 min biology, then 5 min physics. Finish them to earn achievements.' },
  { sel: '#streak-btn', title: 'Streak & embers', text: 'Studying, passing quizzes and keeping your daily streak earn you embers — and embers raise your level.' },
  { sel: '.dock-list [data-sheet="missions"]', title: 'Missions', text: 'Small daily goals. Tick them off for bonus embers.' },
  { sel: '.dock-list [data-sheet="customize"]', title: 'Customize', text: 'Spend your embers here to unlock cosmetics for your campfire camp.' },
  { sel: '.dock-list [data-sheet="board"]', title: 'Leaderboard', text: 'See who has the most embers and the most study time.' },
  { sel: '.dock-list [data-sheet="friends"]', title: 'Friends', text: 'Add classmates by username and compare your progress.' },
  { title: "You're all set! 🔥", text: 'Open this menu any time from the campfire. Now go earn your first embers.' },
];
const tour = (() => {
  let i = 0, els = null;
  function build() {
    if (els) return els;
    const back = el('div', 'coach-back'), hole = el('div', 'coach-hole'), bubble = el('div', 'coach-bubble');
    bubble.innerHTML = '<p class="coach-step"></p><h3></h3><p class="coach-text"></p><div class="coach-row"><button type="button" class="coach-skip">Skip tour</button><span class="coach-sp"></span><button type="button" class="coach-prev">Back</button><button type="button" class="coach-next go"></button></div>';
    document.body.append(back, hole, bubble);
    back.addEventListener('click', (e) => e.stopPropagation());
    bubble.querySelector('.coach-skip').addEventListener('click', finish);
    bubble.querySelector(".coach-prev").addEventListener('click', () => show(i - 1));
    bubble.querySelector('.coach-next').addEventListener('click', () => (i >= TOUR.length - 1 ? finish() : show(i + 1)));
    addEventListener('resize', () => { if (els && els.back.style.display !== 'none') place(); });
    els = { back, hole, bubble };
    return els;
  }
  function place() {
    const { back, hole, bubble } = els, step = TOUR[i];
    const t = step.sel && document.querySelector(step.sel);
    if (t && t.offsetParent !== null) {
      t.scrollIntoView({ block: 'nearest', inline: 'center' });
      const r = t.getBoundingClientRect(), pad = 8;
      back.classList.remove('dim');
      hole.style.cssText = `display:block;top:${r.top - pad}px;left:${r.left - pad}px;width:${r.width + pad * 2}px;height:${r.height + pad * 2}px`;
      const bw = Math.min(330, innerWidth - 24);
      bubble.style.maxWidth = bw + 'px';
      const bh = bubble.offsetHeight;
      let top = r.bottom + 14; if (top + bh > innerHeight - 12) top = Math.max(12, r.top - bh - 14);
      let left = r.left + r.width / 2 - bw / 2; left = Math.max(12, Math.min(left, innerWidth - bw - 12));
      bubble.style.top = `${top}px`; bubble.style.left = `${left}px`; bubble.style.transform = 'none';
      bubble.classList.remove('centered');
    } else { // welcome / finish, or a hidden target: center it
      hole.style.display = 'none';
      back.classList.add('dim');
      bubble.classList.add('centered');
      bubble.style.top = ''; bubble.style.left = ''; bubble.style.maxWidth = ''; bubble.style.transform = '';
    }
  }
  function show(n) {
    i = Math.max(0, Math.min(n, TOUR.length - 1));
    const { back, bubble } = build(), step = TOUR[i];
    back.style.display = 'block';
    bubble.style.display = 'block';
    bubble.querySelector('.coach-step').textContent = `${i + 1} / ${TOUR.length}`;
    bubble.querySelector('h3').textContent = step.title;
    bubble.querySelector('.coach-text').textContent = step.text;
    bubble.querySelector(".coach-prev").style.visibility = i === 0 ? 'hidden' : 'visible';
    bubble.querySelector('.coach-next').textContent = i === 0 ? "Show me" : i === TOUR.length - 1 ? 'Finish' : 'Next';
    requestAnimationFrame(place);
  }
  function finish() { if (!els) return; els.back.style.display = 'none'; els.hole.style.display = 'none'; els.bubble.style.display = 'none'; try { localStorage.setItem(TOUR_KEY, '1'); } catch { /* storage off */ } }
  return {
    done() { try { return !!localStorage.getItem(TOUR_KEY); } catch { return true; } },
    start() {
      const onHome = document.body.classList.contains('home') || !!document.querySelector('.home[data-view="/home"]:not([hidden])');
      if (!onHome) return;
      const d = document.getElementById('dock'); if (d) d.classList.remove('shut'); // make sure the menu is open
      const dl = document.getElementById('dock-list'); if (dl) dl.inert = false;
      show(0);
    },
    replay() { try { localStorage.removeItem(TOUR_KEY); } catch { /* storage off */ } this.start(); },
  };
})();

// ---- Presence heartbeat: tell the server who's online and what they're doing ----
function myWhere() {
  try { if (focus.running()) return 'Focusing'; } catch { /* focus not ready */ }
  const p = location.pathname.replace(/\/+$/, '');
  if (p.endsWith('/timetable')) return 'Timetable';
  if (p.endsWith('/planner')) return 'Planner';
  if (p.endsWith('/notebooks')) return 'Notebooks';
  return 'On home';
}
function ping() { if (!document.hidden && !document.querySelector('.auth')?.checkVisibility()) ask('/api/ping', { where: myWhere() }).catch(() => { /* heartbeat is best-effort */ }); }
ping();
setInterval(ping, 45000);

// ---- Interface sounds: a tick on hover, a click on page change, a woosh when a panel opens ----
addEventListener('pointerdown', () => readySound(), true); // unlock audio on the first tap so later hovers can tick
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  let lastTick = 0;
  addEventListener('pointerover', (e) => {
    if (!e.target.closest?.('button, a[href], summary, [data-sheet], [data-open], .tt-item, .goals li, .friend-row, .admin-row')) return;
    const now = performance.now(); if (now - lastTick < 70) return; lastTick = now; // don't machine-gun on nested bits
    hoverTick();
  });
}
