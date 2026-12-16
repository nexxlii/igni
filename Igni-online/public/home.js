const nick = $('nick'), nickForm = nick.querySelector('form'), nickInput = nickForm.elements.nickname, nameSpot = $('name'), buddy = $('buddy');
let username = '', profile = null, style = null, achvData = null;
// The full achievement list is fetched only when needed (tab, account, earned pop-up), not on every load — keeps loading fast.
async function ensureAchv() { if (!achvData) { try { achvData = (await ask('/api/achievements')).achievements || []; } catch { achvData = []; } } return achvData; }

async function openHome() {
  const me = await (await fetch('/api/me')).json();
  if (!me.username) return go('/', true);
  username = me.username;
  nameSpot.textContent = me.nickname || username;
  if (me.admin) $('admin-btn').hidden = false; // only the admin account sees this
  if (!me.nickname) openNick(''); // just signed up, or never picked one
  else if (!tour.done()) setTimeout(() => tour.start(), 500); // returning player who hasn't seen the tour
  await loadProfile();
}

// ---- Nickname popup ----
function openNick(name) {
  nickNote('');
  nickInput.value = name;
  nick.showModal();
  tween(nick, [{ opacity: 0, transform: 'translateY(60px) scale(.85)' }, { opacity: 1, transform: 'none' }], 480);
}
function nickNote(text) {
  const p = nick.querySelector('.note');
  p.textContent = text;
  p.classList.toggle('bad', !!text);
  nickInput.setAttribute('aria-invalid', String(!!text));
}
async function saveNickname(nickname) {
  readySound();
  try {
    const r = await fetch('/api/nickname', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nickname }) });
    const data = await r.json();
    if (!r.ok) { nickNote(data.error); tenTun(); shake(nick); return nickInput.focus(); }
    await tween(nick, [{}, { opacity: 0, transform: 'translateY(-40px) scale(.9)' }], 180, 'ease-in');
    nick.close();
    nameSpot.textContent = data.nickname;
    $('acct-name').textContent = data.nickname;
    if ($('account').open) loadAccount();
    tween(nameSpot.parentElement, [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], 450, 'ease-out');
    wave();
    if (!tour.done()) setTimeout(() => tour.start(), 650); // first time here — show the tour

  } catch { nickNote('Can’t reach the site. Check your connection and try again.'); }
}
nickInput.addEventListener('input', () => nickNote(''));
nickForm.addEventListener('submit', (e) => { e.preventDefault(); saveNickname(nickInput.value); });
$('skip').addEventListener('click', () => saveNickname(username));
nick.addEventListener('cancel', (e) => { e.preventDefault(); if (nameSpot.textContent === username) saveNickname(username); else nick.close(); }); // Esc

// ---- Camp buddy ----
let waving, waved = false;
function wave() {
  clearTimeout(waving);
  buddy.classList.add('waving');
  waving = setTimeout(() => buddy.classList.remove('waving'), 1900);
  if (!waved) { waved = true; track('wave'); }
}
buddy.addEventListener('pointerenter', wave);
const WORDS = ['Boo!', 'Yay!', 'Hehe', 'Whee!', 'Hop!', 'Hi!'];
let hops = 0;
setInterval(() => { if (hops) track('poke', hops); hops = 0; }, 4000);
buddy.addEventListener('pointerenter', () => { $('hi').textContent = 'Hi!'; });
const hop = () => { $('hi').textContent = WORDS[hops++ % WORDS.length]; wave(); tween(buddy, [{ transform: 'none' }, { transform: 'translateY(-26px)' }, { transform: 'none' }], 420, 'ease-in-out'); };
buddy.addEventListener('click', hop); // clicking the ghost makes it hop + say hi
buddy.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hop(); } });

// ---- Looks and sound ----
const ON_GHOST = ['hat', 'face', 'neck', 'hand', 'aura'], IN_CAMP = ['pet', 'decor', 'sky', 'flame'], SLOTS = [...ON_GHOST, ...IN_CAMP, 'theme'];
const scene = document.querySelector('.camp');
const dress = (e, s) => { for (const k of ON_GHOST) e.dataset[k] = s[k]; };
const setUp = (s) => { for (const k of IN_CAMP) scene.dataset[k] = s[k]; document.documentElement.dataset.theme = s.theme; };
function wear() {
  setUp(style);
  try { localStorage.setItem('drsn-theme', style.theme); } catch { /* storage is off */ }
  document.documentElement.style.setProperty('--blob', style.blob);
  dress(buddy, style);
  $('sound').setAttribute('aria-pressed', style.sound);
  camp.set(style.fire, style.music);
}
let styleTimer;
function change(part) {
  Object.assign(style, part);
  wear();
  clearTimeout(styleTimer);
  styleTimer = setTimeout(keepStyle, 500);
}
async function keepStyle() {
  clearTimeout(styleTimer);
  styleTimer = null;
  await fetch('/api/style', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ style }) }).catch(() => {});
}
addEventListener('pagehide', () => { if (styleTimer) keepStyle(); });
$('sound').addEventListener('click', () => {
  change({ sound: !style.sound });
  style.sound ? camp.start() : camp.stop();
});

// ---- The menu slides in and out ----
const dock = $('dock');
function slideDock(open) {
  dock.classList.toggle('shut', !open);
  $('dock-list').inert = !open && !matchMedia('(max-width: 760px)').matches;
  $('dock-handle').setAttribute('aria-expanded', open);
  try { localStorage.setItem('drsn-dock', open ? 'open' : 'shut'); } catch { /* storage is off */ }
}
$('dock-handle').addEventListener('click', () => slideDock(dock.classList.contains('shut')));
try { if (localStorage.getItem('drsn-dock') === 'shut') slideDock(false); } catch { /* storage is off */ }
async function leaveHome(b, path) {
  camp.stop();
  try { clickTick(); } catch { /* no sound yet */ } // soft click as the page changes
  if (styleTimer) await keepStyle();
  await tween(b, [{}, { opacity: 0, transform: 'translateY(24px) scale(1.15)' }], 200, 'ease-in');
  go(path);
}
dock.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => leaveHome(b, b.dataset.open)));
$('logout').addEventListener('click', async () => {
  camp.stop();
  if (styleTimer) await keepStyle();
  await fetch('/api/logout', { method: 'POST' });
  go('/', true);
});

// ---- Missions, achievements and customizing slide in from the side ----
async function loadProfile() {
  profile = await ask(`/api/profile?day=${iso(new Date())}`); achvData = null;
  if (!styleTimer) style = profile.style;
  wear();
  if (style.sound) camp.start();
  fill();
}
function goal(g, stamp) {
  const li = el('li', g.done ? 'got' : ''), text = el('div'), bar = el('div', 'bar'), part = el('i');
  text.append(el('b', '', g.title || g.text));
  if (g.title) text.append(el('span', '', g.text));
  if (!g.done && g.goal > 1) { part.style.width = `${(g.n / g.goal) * 100}%`; bar.append(part); text.append(bar, el('small', '', `${g.n.toLocaleString('en-GB')} of ${g.goal.toLocaleString('en-GB')}`)); }
  li.append(el('i', 'seal', g.done ? '✓' : ''), text, el('em', '', `+${g.embers}`));
  li.setAttribute('aria-label', `${g.title || g.text}, ${g.done ? stamp : `${g.n} of ${g.goal}`}`);
  li.dataset.title = g.title || g.text;
  return li;
}
function fill() {
  const done = profile.missions.filter((m) => m.done).length, got = profile.achv.earned;
  $('mission-count').hidden = false;
  $('mission-count').textContent = `${done}/3`;
  $('m-embers').textContent = $('a-embers').textContent = profile.embers;
  const days = `${profile.streak} ${profile.streak === 1 ? 'day' : 'days'} in a row`;
  $('streak').textContent = profile.streak ? days : 'Study today to start a streak';
  $('streak-n').textContent = profile.streak;
  $('streak-btn').classList.toggle('lit', profile.lit);
  $('streak-btn').setAttribute('aria-label', `Streak: ${days}${profile.lit ? '' : '. Study today to keep it going'}`);
  $('streak-btn').title = profile.lit ? `${days}. Done for today!` : profile.streak ? 'Study today to keep your streak' : 'Study today to start a streak';
  $('a-count').textContent = `${got} of ${profile.achv.total} earned`;
  const withGo = (m) => {
    const li = goal(m, 'done');
    if (!m.done) { const b = el('button', 'go-there', 'Go'); b.setAttribute('aria-label', `Go: ${m.text}`); b.addEventListener('click', () => goFor(m.event, b)); li.append(b); }
    return li;
  };
  $('m-list').replaceChildren(...profile.missions.map(withGo));
  $('w-list').replaceChildren(withGo(profile.weekly));
  $('level-n').textContent = profile.level;
  $('level-bar').style.width = `${profile.part * 100}%`;
  $('level-btn').title = `${profile.next} more embers to level ${profile.level + 1}`;
  setAvatar($('acct-av'), profile.avatar || 0);
  $('acct-name').textContent = nameSpot.textContent || username;
  $('a-next').textContent = `Level ${profile.level}. ${profile.next} more embers to level ${profile.level + 1}.`;
  if (achvData) drawAchievements(); // only redraw if the list is already loaded; the tab loads it on open
}
// A mission's "Go" button brings you to the right place
async function goFor(event, b) {
  await shut($('missions'));
  if (['ask', 'check', 'cards', 'flip', 'read', 'summary', 'explain', 'addtip'].includes(event)) return helper.open();
  if (event === 'study') return study();
  if (event === 'minutes') return wave();
  leaveHome(dock, event === 'look' ? '/timetable' : ['tick', 'plan', 'ontime', 'homework'].includes(event) ? '/planner' : '/notebooks');
}
let group = 'Almost there';
let stars = null;
const loadStars = () => { if (!stars) { try { stars = new Set(JSON.parse(localStorage.getItem('igni-stars') || '[]')); } catch { stars = new Set(); } } return stars; };
const saveStars = () => { try { localStorage.setItem('igni-stars', JSON.stringify([...stars])); } catch { /* ignore */ } };
function achRow(a, st) {
  const li = goal(a, 'earned');
  const star = el('button', `star${st.has(a.id) ? ' on' : ''}`); star.textContent = st.has(a.id) ? '★' : '☆';
  star.setAttribute('aria-label', st.has(a.id) ? `Remove ${a.title} from targets` : `Star ${a.title} as a target`);
  star.addEventListener('click', (e) => { e.stopPropagation(); if (st.has(a.id)) st.delete(a.id); else st.add(a.id); saveStars(); drawAchievements(); });
  li.append(star);
  return li;
}
function drawAchievements() {
  const all = achvData || [], near = (a) => a.n / a.goal, st = loadStars();
  const q = ($('a-search').value || '').trim().toLowerCase();
  const alpha = (a, b) => (a.title || '').localeCompare(b.title || '');
  const names = ['★ Targets', 'Almost there', 'Earned', ...[...new Set(all.map((a) => a.group))].sort((a, b) => a.localeCompare(b))];
  $('a-tabs').replaceChildren(...names.map((name) => {
    const b = el('button', '', name);
    b.setAttribute('aria-pressed', name === group);
    b.addEventListener('click', () => { group = name; $('a-search').value = ''; drawAchievements(); $('a-tabs').querySelector('[aria-pressed="true"]').scrollIntoView({ block: 'nearest', inline: 'center' }); });
    return b;
  }));
  let list, label = group;
  if (q) { list = all.filter((a) => (a.title || '').toLowerCase().includes(q) || (a.text || '').toLowerCase().includes(q)).sort(alpha); label = 'Search'; }
  else if (group === '★ Targets') list = all.filter((a) => st.has(a.id)).sort(alpha);
  else if (group === 'Almost there') list = all.filter((a) => !a.done).sort((a, b) => near(b) - near(a) || a.goal - b.goal).slice(0, 20);
  else if (group === 'Earned') list = all.filter((a) => a.done).sort(alpha);
  else list = all.filter((a) => a.group === group).sort(alpha);
  const head = el('li', 'goal-head');
  head.append(el('b', '', label), el('span', '', group === 'Almost there' && !q ? 'Your next 20' : `${list.filter((a) => a.done).length} of ${list.length}`));
  const empty = group === '★ Targets' && !q ? 'Star an achievement (☆) to add it here as a target.' : q ? 'No matches.' : 'Nothing yet. Your first one is close!';
  $('a-list').replaceChildren(head, ...(list.length ? list.map((a) => achRow(a, st)) : [el('li', '', empty)]));
}
$('a-search').addEventListener('input', () => { if (achvData) drawAchievements(); });
let styled = false, tab = 'blob', trial = null; // trial: something locked you're only trying on
const firstStyle = () => { if (!styled) { styled = true; track('style'); } };
function mirror() {
  const copy = buddy.cloneNode(true);
  for (const a of ['id', 'tabindex', 'role']) copy.removeAttribute(a);
  copy.classList.remove('waving');
  $('mirror').innerHTML = '<svg viewBox="70 14 290 284"></svg>';
  $('mirror').firstElementChild.append(copy);
}
function customize() {
  mirror();
  const pick = (box, test) => box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', test(b)));
  pick($('c-tabs'), (b) => b.value === tab);
  for (const k of ['blob', 'sound']) $(`c-${k}`).hidden = tab !== k;
  $('c-items').hidden = !SLOTS.includes(tab);
  const next = Object.values(profile.items).flat().filter((i) => i.need > profile.embers).sort((a, b) => a.need - b.need)[0];
  const tell = (text) => { $('c-note').textContent = text; };
  tell(next ? `You have ${profile.embers} embers. ${next.name} unlocks at ${next.need}.` : `You have ${profile.embers} embers and unlocked everything!`);
  if (tab === 'blob') colorRow($('c-blob'), 'c-blob', 'Ghost colour', () => style.blob, (c) => { change({ blob: c }); firstStyle(); }, ['#ff9440', '#ffc14d', '#ff7a6b', '#f08cb4', '#b394e8', '#7fb2ee', '#6cc9b4', '#a4cc6a', '#f4f1ff', '#8d8a9c']);
  if (SLOTS.includes(tab)) $('c-items').replaceChildren(...profile.items[tab].map((o) => {
    const b = el('button', o.need > profile.embers ? 'locked' : '', o.name), locked = o.need > profile.embers;
    if (tab === 'theme') { b.dataset.theme = o.id; b.prepend(el('i')); }
    b.setAttribute('aria-pressed', style[tab] === o.id);
    b.append(el('span', '', locked ? `${o.need} embers` : 'Unlocked'));
    b.addEventListener('click', () => {
      const copy = $('mirror').querySelector('.buddy');
      trial = locked ? { ...style, [tab]: o.id } : null; // you can always try things on
      dress(copy, { ...style, [tab]: o.id });
      setUp({ ...style, [tab]: o.id });
      tween($('mirror').firstElementChild, [{ transform: 'scale(1)' }, { transform: 'scale(1.08) rotate(-3deg)' }, { transform: 'scale(1)' }], 350, 'ease-out');
      if (locked) return tell(`${o.name}: ${o.need - profile.embers} more embers to go. Missions and achievements get you there.`);
      change({ [tab]: o.id });
      firstStyle();
      if (tab === 'theme') track('theme');
      pick($('c-items'), (x) => x === b);
    });
    return b;
  }));
  $('c-fire').value = style.fire;
  $('c-music').value = style.music;
  wear();
  if (trial) { dress($('mirror').querySelector('.buddy'), trial); setUp(trial); }
}
$('c-tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { tab = b.value; trial = null; customize(); b.scrollIntoView({ block: 'nearest', inline: 'center' }); } });
$('customize').addEventListener('close', () => { trial = null; wear(); }); // take off what you only tried on
for (const k of ['fire', 'music']) $(`c-${k}`).addEventListener('input', (e) => {
  change({ [k]: Number(e.target.value), sound: true });
  camp.start();
});
$('c-nick').addEventListener('click', async () => { await shut($('customize')); openNick(nameSpot.textContent); });

async function openSheet(id) {
  if (id === 'focus') { setupFocus(); slideOpen($('focus')); loadFocusSubs().then(() => { if ($('focus').open && !focus.running()) setupFocus(); }); return; }
  if (id === 'board') { boardRows = null; $('board-note').textContent = ''; loadBoard(); return slideOpen($('board')); }
  if (id === 'friends') { openFriends(); return slideOpen($('friends')); }
  if (id === 'teams') { openTeams(); return slideOpen($('teams')); }
  if (id === 'achievements') { await ensureAchv(); $('a-search').value = ''; drawAchievements(); return slideOpen($('achievements')); }
  if (id === 'qna') return slideOpen($('qna'));
  if (id === 'account') { loadAccount(); return slideOpen($('account')); }
  if (id === 'admin') { adminUsers = null; $('admin-search').value = ''; loadAdmin(); return slideOpen($('admin')); }
  try { await loadProfile(); if (id === 'grades') await loadGrades(); } catch (err) { return toast(errorText(err), () => openSheet(id)); }
  if (id === 'customize') customize();
  slideOpen($(id));
}
// ---- Sidebar tabs: one is active at a time; the ghost (home) is active whenever no panel is open ----
const ghostTab = document.querySelector('[data-home]');
const setActive = (btn) => document.querySelectorAll('.dock-list .side-item, .dock-list .camp-btn').forEach((b) => b.classList.toggle('active', b === btn));
document.querySelectorAll('[data-sheet]').forEach((b) => b.addEventListener('click', () => { setActive(b); openSheet(b.dataset.sheet); }));
document.querySelectorAll('[data-open], [data-study]').forEach((b) => b.addEventListener('click', () => setActive(b)));
$('helper-btn').addEventListener('click', () => { setActive($('helper-btn')); helper.open(); });
// Ghost tab = the main view: close any open panel and return to the campfire
ghostTab.addEventListener('click', () => { document.querySelectorAll('dialog.sheet[open]').forEach(shut); setActive(ghostTab); });
// Back to the ghost tab whenever the last panel closes (cross, Esc or tapping outside)
document.querySelectorAll('dialog.sheet').forEach((s) => s.addEventListener('close', () => { if (!document.querySelector('dialog[open]')) setActive(ghostTab); }));
// Rest the scene's animations while the window/tab is in the background
document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('scene-rest', document.hidden));
$('camp-customize').addEventListener('click', () => openSheet('customize')); // top-right button to customize the camp

// Tapping a "you earned this!" pop-up opens the right sheet and points out the one you got.
async function openEarned(kind, title) {
  await openSheet(kind === 'missions' ? 'missions' : 'achievements');
  if (kind !== 'missions' && title) { // jump to the group it's in, then flash the row
    await ensureAchv();
    const got = achvData.find((a) => (a.title || a.text) === title);
    if (got) { group = achvData.some((a) => a.group === got.group && a.done) ? got.group : 'Earned'; drawAchievements(); }
    requestAnimationFrame(() => {
      const row = [...$('a-list').children].find((li) => li.dataset && li.dataset.title === title);
      if (row) { row.scrollIntoView({ block: 'center', behavior: 'smooth' }); row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 1600); }
    });
  }
}
window.openEarnedSheet = openEarned;
// Came from a pop-up tapped on another page? app.js parked what to show.
try {
  const saved = JSON.parse(sessionStorage.getItem('igni-earned') || 'null');
  if (saved) { sessionStorage.removeItem('igni-earned'); addEventListener('load', () => setTimeout(() => openEarned(saved.kind, saved.title), 300)); }
} catch { /* storage off */ }

// ---- Focus timer sheet: line up blocks (subject + minutes) that play one after another ----
const FOCUS_PRESETS = [5, 15, 25, 45];
let focusPick = 25, focusSub = null, focusPlan = [], focusSubs = null;
async function loadFocusSubs() {
  if (focusSubs) return;
  try { const { items } = await ask('/api/timetable'); focusSubs = [...new Set(items.filter((i) => i.type === 'class').map((i) => i.subject).filter(Boolean))].sort((a, b) => a.localeCompare(b)); }
  catch { focusSubs = []; }
}
function setupFocus() {
  const running = focus.running();
  $('focus-body').classList.toggle('busy', !!running);
  $('focus-add').hidden = !!running;
  if (running) { // already focusing — show that instead of building a new plan
    const plan = focus.plan() || [], at = focus.at();
    $('focus-plan').replaceChildren(el('p', 'focus-now', `You're focusing. ${focus.clock(focus.left())} left.`), ...plan.map((b, i) => {
      const li = el('li', i < at ? 'did' : i === at ? 'now' : '');
      li.append(el('span', 'focus-sub', b.subject || 'Focus'), el('span', 'focus-min', `${b.minutes} min`));
      return li;
    }));
    $('focus-start').textContent = 'Keep focusing';
    return;
  }
  $('focus-start').textContent = 'Start focusing';
  drawPlan();
  $('focus-subs').replaceChildren(
    ...(focusSubs || []).map((s) => { const b = el('button', focusSub && same(s, focusSub) ? 'on' : '', s); b.addEventListener('click', () => { focusSub = focusSub && same(s, focusSub) ? null : s; setupFocus(); }); return b; }),
  );
  if (!focusSubs || !focusSubs.length) $('focus-subs').append(el('p', 'hint', 'Pick a class from your timetable, or just type a subject below.'));
  if (document.activeElement !== $('focus-sub-text')) $('focus-sub-text').value = focusSub || '';
  $('focus-times').replaceChildren(...FOCUS_PRESETS.map((m) => {
    const b = el('button', m === focusPick ? 'on' : '', `${m} min`);
    b.addEventListener('click', () => { focusPick = m; $('focus-custom').value = Math.min(m, 120); label(); setupFocus(); });
    return b;
  }));
  label();
}
function drawPlan() {
  const total = focusPlan.reduce((t, b) => t + b.minutes, 0);
  $('focus-plan').replaceChildren(...focusPlan.map((b, i) => {
    const li = el('li', ''), x = el('button', 'x', '×');
    x.setAttribute('aria-label', `Remove ${b.subject || 'block'}`);
    x.addEventListener('click', () => { focusPlan.splice(i, 1); setupFocus(); });
    li.append(el('span', 'focus-sub', b.subject || 'Focus'), el('span', 'focus-min', `${b.minutes} min`), x);
    return li;
  }));
  if (focusPlan.length) $('focus-plan').append(el('p', 'focus-total', `${focusPlan.length} ${focusPlan.length === 1 ? 'block' : 'blocks'} · ${total} min total`));
}
const label = () => { $('focus-custom-label').textContent = `${$('focus-custom').value} min`; };
$('focus-custom').addEventListener('input', () => { focusPick = Number($('focus-custom').value); label(); $('focus-times').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.textContent === `${focusPick} min`)); });
$('focus-sub-text').addEventListener('input', (e) => { focusSub = e.target.value.trim() || null; $('focus-subs').querySelectorAll('button').forEach((b) => b.classList.toggle('on', focusSub && same(b.textContent, focusSub))); });
$('focus-plus').addEventListener('click', () => { focusPlan.push({ subject: focusSub, minutes: focusPick }); setupFocus(); });
$('focus-start').addEventListener('click', async () => {
  if (!focus.running()) {
    const plan = focusPlan.length ? focusPlan.slice() : [{ subject: focusSub, minutes: focusPick }];
    focus.start(plan);
    focusPlan = [];
  }
  await shut($('focus'));
});

// ---- Leaderboard ----
const BOARD_TABS = [
  { key: 'embers', label: 'Most embers', show: (r) => `${r.embers.toLocaleString('en-GB')} embers` },
  { key: 'mins', label: 'Time studied', show: (r) => studied(r.mins) },
  { key: 'level', label: 'Level', show: (r) => `Level ${r.level}` },
];
let boardTab = 'embers', boardRows = null, boardDemo = false;
const studied = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? `${m % 60}m` : ''}`.trim() : `${m || 0}m`);
async function loadBoard() {
  $('board-tabs').replaceChildren(...BOARD_TABS.map((t) => {
    const b = el('button', '', t.label);
    b.setAttribute('aria-pressed', t.key === boardTab);
    b.addEventListener('click', () => { boardTab = t.key; loadBoard(); });
    return b;
  }));
  if (!boardRows) {
    $('board-list').replaceChildren(el('li', 'board-load', 'Loading…'));
    try { const res = await ask('/api/leaderboard'); boardRows = res.rows || []; boardDemo = res.demo; }
    catch { boardRows = null; $('board-list').replaceChildren(); $('board-note').textContent = 'Leaderboards show once this is online. In the try-out version it’s just you.'; return; }
  }
  drawBoard();
}
function drawBoard() {
  const tab = BOARD_TABS.find((t) => t.key === boardTab);
  const rows = [...boardRows].sort((a, b) => (b[boardTab] || 0) - (a[boardTab] || 0)).slice(0, 50);
  $('board-list').replaceChildren(...rows.map((r, i) => {
    const li = el('li', `board-row${r.you ? ' you' : ''}${r.username ? ' tappable' : ''}`);
    const rank = el('span', 'board-rank', i < 3 ? ['🥇', '🥈', '🥉'][i] : `${i + 1}`);
    const av = el('span', 'board-av'); setAvatar(av, r.avatar || 0);
    li.append(rank, av, el('span', 'board-name', r.name + (r.you ? ' (you)' : '')), el('span', 'board-val', tab.show(r)));
    if (r.username) { li.tabIndex = 0; li.setAttribute('role', 'button'); li.addEventListener('click', () => openShowcase(r.username)); li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openShowcase(r.username); } }); }
    return li;
  }));
  if (!rows.length) $('board-list').replaceChildren(el('li', 'board-load', 'No one on the board yet.'));
  $('board-note').textContent = boardDemo
    ? 'This is the try-out version, so you only see accounts made in this browser. Once Igni is online, everyone shows up here.'
    : (rows.length ? 'Everyone who studies here, ranked. Earn embers and study time to climb.' : '');
}

// ---- Your profile: stats, picture, a shown-off achievement ----
async function loadAccount() {
  if (!profile) return;
  setAvatar($('prof-av'), profile.avatar || 0);
  $('prof-name').textContent = nameSpot.textContent || username;
  $('prof-sub').textContent = `@${username}`;
  const feat = profile.featured;
  $('prof-feat').hidden = !feat;
  if (feat) $('prof-feat').textContent = `🏆 ${feat.title}`;
  await ensureAchv();
  const got = profile.achv.earned;
  let nb = '—';
  try { nb = (await ask('/api/notebooks')).items.length; } catch { /* leave as — */ }
  const tiles = [['Embers', profile.embers.toLocaleString('en-GB')], ['Time studied', studied(profile.mins)], ['Level', profile.level], ['Streak', `${profile.streak}d`], ['Notebooks', nb], ['Achievements', `${got}/${profile.achv.total}`]];
  $('stat-grid').replaceChildren(...tiles.map(([k, val]) => { const t = el('div', 'stat'); t.append(el('b', '', String(val)), el('span', '', k)); return t; }));
  // avatar picker
  $('avatar-pick').replaceChildren(...Array.from({ length: 25 }, (_, i) => {
    const b = el('button', `av-opt${i === (profile.avatar || 0) ? ' on' : ''}`); b.innerHTML = avatarSVG(i); b.setAttribute('aria-label', `Picture ${i + 1}`);
    b.addEventListener('click', async () => {
      try { await ask('/api/avatar', { avatar: i }); } catch (err) { return toast(errorText(err), async () => {}); }
      profile.avatar = i; setAvatar($('prof-av'), i); setAvatar($('acct-av'), i);
      $('avatar-pick').querySelectorAll('.av-opt').forEach((x, j) => x.classList.toggle('on', j === i)); readySound(); diDing();
    });
    return b;
  }));
  // featured achievement picker
  const earned = (achvData || []).filter((a) => a.done);
  $('feat-note').textContent = earned.length ? 'Pick one to show next to your name.' : 'Earn an achievement first, then you can show it off here.';
  const pickFeat = async (a) => {
    try { await ask('/api/featured', a ? { id: a.id, title: a.title } : {}); } catch (err) { return toast(errorText(err), async () => {}); }
    profile.featured = a ? { id: a.id, title: a.title } : null; loadAccount();
  };
  const none = el('button', `feat-chip${profile.featured ? '' : ' on'}`, 'None'); none.addEventListener('click', () => pickFeat(null));
  $('feat-pick').replaceChildren(none, ...earned.map((a) => {
    const c = el('button', `feat-chip${profile.featured && profile.featured.id === a.id ? ' on' : ''}`, a.title);
    c.addEventListener('click', () => pickFeat(a));
    return c;
  }));
}
$('prof-rename').addEventListener('click', () => openNick(nameSpot.textContent));

// ---- Leaderboard showcase: tap a player to show off their stats ----
async function openShowcase(username2) {
  slideOpen($('showcase'));
  $('show-stage').replaceChildren(el('p', 'board-load', 'Loading…'));
  $('show-stats').replaceChildren();
  let d;
  try { d = await ask('/api/player', { username: username2 }); } catch (err) { $('show-stage').replaceChildren(el('p', 'board-load', errorText(err))); return; }
  $('show-t').textContent = d.name;
  const stage = el('div', 'show-inner');
  const ghost = el('div', 'show-ghost'); ghost.append(wispScene(d.style));
  const av = el('span', 'show-av'); setAvatar(av, d.avatar);
  const name = el('b', 'show-name', d.name);
  stage.append(ghost, av, name);
  if (d.featured) stage.append(el('span', 'prof-feat', `🏆 ${d.featured.title}`));
  $('show-stage').replaceChildren(stage);
  const tiles = [['Embers', (d.embers || 0).toLocaleString('en-GB')], ['Time studied', studied(d.mins || 0)], ['Level', d.level || 1], ['Notebooks', d.notebooks || 0]];
  $('show-stats').replaceChildren(...tiles.map(([k, val]) => { const t = el('div', 'stat'); t.append(el('b', '', String(val)), el('span', '', k)); return t; }));
}
// Flame colours, matching the camp's data-flame CSS, so a showcase fire looks like the real one.
const FLAMES = {
  orange: ['#ff7f2e', '#ffb545', '#fff0b4', '#ffa04a'], blue: ['#3f86f0', '#7cc4ff', '#e9f8ff', '#6db2ff'],
  green: ['#35a866', '#86dc84', '#f0ffd9', '#7be08a'], pink: ['#ec4f93', '#ff96bd', '#fff0f6', '#ff8abb'],
  violet: ['#8350dc', '#bb92ff', '#f5ecff', '#b088ff'], red: ['#d42f2f', '#ff7a5c', '#ffe0cf', '#ff6a4a'],
  white: ['#cfd8ea', '#f0f4ff', '#ffffff', '#e6eeff'], gold: ['#e0a010', '#ffdc4d', '#fffbd9', '#ffd24d'],
  shadow: ['#1d1630', '#4b3685', '#b59cff', '#7a5ad0'], rainbow: ['#ff7f2e', '#ffb545', '#fff0b4', '#ffa04a'],
  teal: ['#0fae9e', '#5fe6d4', '#dffff9', '#49e0cf'], magenta: ['#d4299a', '#ff78c8', '#ffe4f6', '#ff6fc0'],
  lime: ['#7ab800', '#c2f04a', '#f4ffd6', '#b6ef3f'], ice: ['#3aa6d8', '#8fe0ff', '#eafbff', '#7fd8ff'],
  copper: ['#b5502a', '#e8954f', '#ffe6c4', '#e68a44'], toxic: ['#5fae16', '#aef23a', '#eaffc4', '#9ae63f'],
  ultraviolet: ['#7a1fd4', '#b86cff', '#efe0ff', '#a85aff'],
};
// Just this player's ghost, wearing their cosmetics (hat, face, neck, hand, aura). No scene, no fire.
function wispScene(style) {
  const s = style || {};
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '116 54 168 212');
  svg.setAttribute('class', 'wisp-svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = `--blob:${s.blob || '#ff9440'}`;
  const wisp = $('buddy').cloneNode(true);
  ['id', 'tabindex', 'role', 'aria-label'].forEach((a) => wisp.removeAttribute(a));
  wisp.querySelectorAll('.hi, #hi').forEach((e) => e.remove()); // drop the "Hi!" speech bubble
  dress(wisp, { hat: s.hat || 'none', face: s.face || 'none', neck: s.neck || 'none', hand: s.hand || 'none', aura: s.aura || 'none' });
  svg.append(wisp);
  return svg;
}
// a simple ghost silhouette tinted to match their picture (kept as a fallback)
function ghostSVG(avatar) {
  const col = (AVATARS[((avatar | 0) % 25 + 25) % 25] || AVATARS[0]).bg;
  return `<svg viewBox="0 0 120 150" aria-hidden="true"><defs><radialGradient id="gh${avatar}" cx=".4" cy=".35"><stop offset="0" stop-color="${col[1]}"/><stop offset="1" stop-color="${col[0]}"/></radialGradient></defs><path d="M20 140V62a40 40 0 0 1 80 0v78l-13-10-13 10-14-10-13 10-14-10z" fill="url(#gh${avatar})" opacity=".92"/><circle cx="46" cy="60" r="6" fill="#2b1811"/><circle cx="74" cy="60" r="6" fill="#2b1811"/></svg>`;
}

// ---- Teams: moderated chat with friends you've added ----
let teamsWith = null, teamsPoll = null;
const teamsNote = (text, bad = false) => { const n = $('teams').querySelector('[data-for="message"]'); n.textContent = text || ''; n.classList.toggle('bad', !!bad); };
async function openTeams() {
  teamsWith = null; clearInterval(teamsPoll); teamsPoll = null;
  $('teams-head').textContent = 'Pick a friend to start chatting.';
  $('teams-log').replaceChildren(); $('teams-compose').hidden = true; teamsNote('');
  $('teams-friends').replaceChildren(el('li', 'board-load', 'Loading…'));
  let friends;
  try { friends = (await ask('/api/friends')).friends || []; }
  catch { return $('teams-friends').replaceChildren(el('li', 'board-load', 'Chat shows once this is online.')); }
  if (!friends.length) return $('teams-friends').replaceChildren(el('li', 'board-load', 'Add a friend first, then you can chat here.'));
  $('teams-friends').replaceChildren(...friends.map((fr) => {
    const li = el('li', 'teams-friend'); li.tabIndex = 0; li.setAttribute('role', 'button');
    const b = el('b', ''); b.append(dot(fr.online), document.createTextNode(fr.name)); li.append(b);
    const go = () => { $('teams-friends').querySelectorAll('li').forEach((x) => x.classList.remove('on')); li.classList.add('on'); openChat(fr.username, fr.name); };
    li.addEventListener('click', go);
    li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    return li;
  }));
}
async function openChat(username2, name) {
  teamsWith = username2;
  $('teams-head').textContent = name; $('teams-compose').hidden = false; teamsNote('');
  await loadChat();
  clearInterval(teamsPoll);
  teamsPoll = setInterval(() => { if ($('teams').open && teamsWith) loadChat(true); else { clearInterval(teamsPoll); teamsPoll = null; } }, 4000);
  $('teams-input').focus();
}
async function loadChat(quiet) {
  if (!teamsWith) return;
  let data;
  try { data = await ask(`/api/teams?with=${encodeURIComponent(teamsWith)}`); }
  catch (err) { if (!quiet) $('teams-log').replaceChildren(el('p', 'board-load', errorText(err))); return; }
  const log = $('teams-log'), atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 70;
  log.replaceChildren(...(data.messages.length
    ? data.messages.map((m) => { const row = el('div', `chat-msg${m.mine ? ' mine' : ''}`); row.append(el('span', 'chat-bubble', m.body)); return row; })
    : [el('p', 'board-load', 'No messages yet. Say hi!')]));
  if (atBottom || !quiet) log.scrollTop = log.scrollHeight;
}
$('teams-compose').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $('teams-input'), text = input.value.trim();
  if (!text || !teamsWith) return;
  teamsNote(''); const btn = $('teams-compose').querySelector('.go'); btn.disabled = true;
  try { await ask('/api/teams/send', { to: teamsWith, text }); input.value = ''; await loadChat(); }
  catch (err) { teamsNote(errorText(err), true); }
  btn.disabled = false;
});
$('teams').addEventListener('close', () => { clearInterval(teamsPoll); teamsPoll = null; teamsWith = null; });

// ---- Friends + requests + who's online ----
let friendTab = 'friends';
function badge(id, n) { const b = $(id); if (!b) return; b.textContent = n; b.hidden = !n; }
const dot = (online) => { const d = el('i', `pres${online ? ' on' : ''}`); d.title = online ? 'Online' : 'Offline'; return d; };
function openFriends() {
  friendTab = 'friends'; $('friend-note').textContent = '';
  setFriendTab('friends'); loadFriends(); loadRequests();
}
function setFriendTab(tab) {
  friendTab = tab;
  $('friend-tabs').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ftab === tab));
  $('friends-list').hidden = tab !== 'friends';
  $('requests-pane').hidden = tab !== 'requests';
}
async function loadFriends() {
  $('friends-list').replaceChildren(el('li', 'board-load', 'Loading…'));
  let friends, demo, pending = 0;
  try { const res = await ask('/api/friends'); friends = res.friends || []; demo = res.demo; pending = res.pending || 0; }
  catch { $('friends-list').replaceChildren(el('li', 'board-load', 'Friends show once this is online.')); return; }
  badge('req-badge', pending);
  if (demo && !$('friend-note').textContent) $('friend-note').textContent = 'Try-out version: you can only add accounts made in this browser. Online, you can add anyone.';
  if (!friends.length) return $('friends-list').replaceChildren(el('li', 'board-load', 'No friends yet. Send someone a request above.'));
  $('friends-list').replaceChildren(...friends.map((fr) => {
    const li = el('li', 'friend-row'), main = el('div', 'friend-main');
    const top = el('b', ''); top.append(dot(fr.online), document.createTextNode(fr.name));
    main.append(top, el('span', 'friend-stats', `${fr.online ? fr.activity + ' · ' : ''}${fr.embers.toLocaleString('en-GB')} embers · ${studied(fr.mins)} · Level ${fr.level}`));
    const x = el('button', 'mini'); x.textContent = '✕'; x.title = `Remove ${fr.name}`; x.setAttribute('aria-label', `Remove ${fr.name}`);
    x.addEventListener('click', async () => { try { await ask('/api/friends/remove', { username: fr.username }); } catch (err) { return toast(errorText(err), async () => {}); } loadFriends(); });
    li.append(main, x);
    return li;
  }));
}
async function loadRequests() {
  let incoming = [], outgoing = [];
  try { const res = await ask('/api/friends/requests'); incoming = res.incoming || []; outgoing = res.outgoing || []; } catch { /* online only */ }
  badge('req-badge', incoming.length);
  $('req-in').replaceChildren(...(incoming.length ? incoming.map((r) => {
    const li = el('li', 'friend-row'), main = el('div', 'friend-main'); main.append(el('b', '', r.name));
    const yes = el('button', 'mini wide', 'Accept'), no = el('button', 'mini wide', 'Decline');
    yes.addEventListener('click', async () => { try { await ask('/api/friends/accept', { username: r.username }); readySound(); diDing(); } catch (err) { return toast(errorText(err), async () => {}); } openFriends(); });
    no.addEventListener('click', async () => { try { await ask('/api/friends/decline', { username: r.username }); } catch (err) { return toast(errorText(err), async () => {}); } loadRequests(); });
    const acts = el('div', 'admin-acts'); acts.append(yes, no); li.append(main, acts);
    return li;
  }) : [el('li', 'board-load', 'No incoming requests.')]));
  $('req-out').replaceChildren(...(outgoing.length ? outgoing.map((r) => {
    const li = el('li', 'friend-row'), main = el('div', 'friend-main'); main.append(el('b', '', r.name), el('span', 'friend-stats', 'Waiting for them to accept'));
    const cancel = el('button', 'mini wide', 'Cancel');
    cancel.addEventListener('click', async () => { try { await ask('/api/friends/decline', { username: r.username }); } catch (err) { return toast(errorText(err), async () => {}); } loadRequests(); });
    li.append(main, cancel);
    return li;
  }) : [el('li', 'board-load', 'Nothing sent.')]));
}
$('friend-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-ftab]'); if (b) setFriendTab(b.dataset.ftab); });
$('friend-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('friend-name').value.trim();
  if (!name) return;
  $('friend-note').textContent = '';
  try {
    const r = await ask('/api/friends/add', { username: name });
    $('friend-name').value = ''; readySound(); diDing();
    $('friend-note').textContent = r.accepted ? `You're now friends with ${r.name}.` : `Request sent to ${r.name}.`;
    loadFriends(); loadRequests();
  } catch (err) { $('friend-note').textContent = errorText(err); }
});

// ---- Admin ----
let adminUsers = null;
async function loadAdmin() {
  $('admin-list').replaceChildren(el('li', 'board-load', 'Loading…'));
  try { adminUsers = (await ask('/api/admin/users')).users || []; }
  catch { $('admin-list').replaceChildren(el('li', 'board-load', 'Couldn’t load the user list.')); return; }
  drawAdmin();
}
function drawAdmin() {
  const q = $('admin-search').value.trim().toLowerCase();
  const list = adminUsers.filter((u) => !q || u.username.toLowerCase().includes(q) || (u.nickname || '').toLowerCase().includes(q));
  if (!list.length) return $('admin-list').replaceChildren(el('li', 'board-load', adminUsers.length ? 'No one matches that.' : 'No users yet.'));
  $('admin-list').replaceChildren(...list.map((u) => {
    const tag = u.admin ? ' · admin' : u.banned ? ' · banned' : u.suspicious ? ' · suspicious' : '';
    const li = el('li', `admin-row${u.banned ? ' banned' : ''}${u.suspicious ? ' flagged' : ''}`), main = el('div', 'friend-main');
    const name = el('b', ''); name.append(dot(u.online), document.createTextNode((u.nickname || u.username) + tag));
    const info = `@${u.username} · ${u.online ? u.activity + ' · ' : ''}${u.embers.toLocaleString('en-GB')} embers · ${studied(u.mins)} · Level ${u.level}`;
    main.append(name, el('span', 'friend-stats', info));
    if (u.suspicious) main.append(el('span', 'flag-why', `⚠ Flagged${u.flagReason ? `: ${u.flagReason}` : ''}${u.suspicious > 1 ? ` (×${u.suspicious})` : ''}`));
    li.append(main);
    if (!u.admin) {
      const acts = el('div', 'admin-acts');
      if (u.suspicious) {
        const clr = el('button', 'mini wide', 'Clear flag');
        clr.addEventListener('click', async () => { try { await ask('/api/admin/unflag', { username: u.username }); u.suspicious = 0; u.flagReason = null; drawAdmin(); } catch (err) { toast(errorText(err), async () => {}); } });
        acts.append(clr);
      }
      const ban = el('button', 'mini wide', u.banned ? 'Unban' : 'Ban');
      ban.addEventListener('click', async () => { try { await ask('/api/admin/ban', { username: u.username, banned: !u.banned }); u.banned = !u.banned; drawAdmin(); } catch (err) { toast(errorText(err), async () => {}); } });
      const del = el('button', 'mini wide danger', 'Remove');
      let armed = null;
      del.addEventListener('click', async () => {
        if (!armed) { del.textContent = 'Tap again'; del.classList.add('armed'); armed = setTimeout(() => { armed = null; del.textContent = 'Remove'; del.classList.remove('armed'); }, 3000); return; }
        clearTimeout(armed); armed = null;
        try { await ask('/api/admin/delete', { username: u.username }); adminUsers = adminUsers.filter((x) => x !== u); drawAdmin(); } catch (err) { toast(errorText(err), async () => {}); }
      });
      acts.append(ban, del); li.append(acts);
    }
    return li;
  }));
}
$('admin-search').addEventListener('input', () => { if (adminUsers) drawAdmin(); });

// ---- "What should I study?" ----
let advice = null;
async function study() {
  const body = $('study-body'), dots = el('div', 'dots');
  advice?.abort();
  const mine = advice = new AbortController();
  dots.append(el('i'), el('i'), el('i'));
  body.replaceChildren(dots, el('p', 'hint', 'An AI from Cloudflare looks at your timetable, planner, grades and quizzes.'));
  if (!$('study').open) slideOpen($('study'));
  try {
    const [{ subjects }, { items: books }] = await Promise.all([ask('/api/ai', { task: 'study', day: iso(new Date()) }, mine.signal), ask('/api/notebooks')]);
    if (advice !== mine) return;
    track('study');
    const again = el('button', 'more', 'Suggest again');
    again.addEventListener('click', study);
    body.replaceChildren(...subjects.map((s) => {
      const card = el('section', 'advice'), b = books.find((x) => same(x.name, s.subject)) || books.find((x) => s.subject.length > 3 && (x.name.toLowerCase().includes(s.subject.toLowerCase()) || s.subject.toLowerCase().includes(x.name.toLowerCase())));
      card.append(el('h3', '', s.subject), el('p', '', s.why));
      if (s.todo) card.append(el('p', 'todo', s.todo));
      const row = el('div', 'bubble-tools');
      const to = (name, quiz) => { const x = el('button', '', name); x.addEventListener('click', async () => { if (b) try { sessionStorage.setItem('drsn-open', JSON.stringify({ id: b.id, quiz })); } catch { /* storage is off */ } await shut($('study')); leaveHome(card, '/notebooks'); }); row.append(x); };
      if (b) { to('Open my notes', false); to('Quiz me', true); } else to('Make a notebook for it', false);
      card.append(row);
      return card;
    }), again);
    body.querySelectorAll('.advice').forEach((c, i) => tween(c, [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], 380 + i * 160));
  } catch (err) {
    if (advice === mine && err.name !== 'AbortError') body.replaceChildren(el('p', '', errorText(err)));
  }
}
document.querySelectorAll('[data-study]').forEach((b) => b.addEventListener('click', study));
$('study').addEventListener('close', () => advice?.abort());

// ---- Grades ----
const gradeForm = $('gr-form'), gf = gradeForm.elements;
let grades = [], subjects = [];
async function loadGrades() {
  const [a, b] = await Promise.all([ask('/api/grades'), ask('/api/timetable')]);
  grades = a.items;
  subjects = [...new Set([...b.items.filter((i) => i.type === 'class').map((i) => i.subject), ...grades.map((g) => g.subject)])].sort((x, y) => x.localeCompare(y));
  gf.date.value ||= iso(new Date());
  if (grades.length) gf.max.value = grades.at(-1).max; // the same kind of grade as last time
  say(gradeForm.parentElement);
  drawGrades();
}
function gradeChips() {
  $('gr-chips').replaceChildren(...subjects.map((s) => { const b = el('button', '', s); b.setAttribute('aria-pressed', same(s, gf.subject.value.trim())); b.addEventListener('click', () => { gf.subject.value = s; gradeChips(); }); return b; }));
}
gf.subject.addEventListener('input', gradeChips);
function drawGrades() {
  gradeChips();
  const by = new Map();
  for (const g of [...grades].sort((a, b) => b.date.localeCompare(a.date))) { const key = [...by.keys()].find((k) => same(k, g.subject)) || g.subject; by.set(key, [...(by.get(key) || []), g]); }
  $('gr-list').replaceChildren(...[...by].map(([subject, list]) => {
    const box = el('section', 'subject'), head = el('div', 'subject-head'), bar = el('div', 'bar'), part = el('i'), mean = Math.round(list.reduce((s, g) => s + g.pct, 0) / list.length), ul = el('ul');
    head.append(el('b', '', subject), el('span', '', `${mean}% on average`));
    part.style.width = `${mean}%`;
    bar.append(part);
    ul.append(...list.map((g) => {
      const li = el('li'), x = el('button', '', '✕');
      x.setAttribute('aria-label', `Delete ${g.test}`);
      x.addEventListener('click', async () => {
        try { await ask('/api/grades/delete', { id: g.id }); } catch (err) { return say(gradeForm.parentElement, errorText(err), true); }
        grades = grades.filter((y) => y !== g);
        drawGrades();
        say(gradeForm.parentElement, `${g.test} is deleted.`);
      });
      li.append(el('b', '', g.max === 'letter' ? g.grade : `${g.grade}/${g.max}`), el('span', '', g.test), el('small', '', dayText(fromIso(g.date), { day: 'numeric', month: 'short' })), x);
      return li;
    }));
    box.append(head, bar, ul);
    return box;
  }));
}
gradeForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  readySound();
  const typed = gf.subject.value.trim();
  try {
    const { item } = await ask('/api/grades', { item: { subject: subjects.find((s) => same(s, typed)) || typed, test: gf.test.value, grade: gf.grade.value.trim(), max: gf.max.value, date: gf.date.value } });
    grades.push(item);
    if (!subjects.some((s) => same(s, item.subject))) subjects.push(item.subject);
    gf.subject.value = gf.test.value = gf.grade.value = '';
    say(gradeForm.parentElement, `${item.subject} is added.`);
    diDing();
    drawGrades();
    track({ grade: 1, topgrade: item.pct >= 80 ? 1 : 0, fullgrade: item.pct >= 100 ? 1 : 0 });
    
  } catch (err) { sayError(gradeForm.parentElement, err); }
});
addEventListener('earned', async () => { // count new embers right away
  if (!profile || !nameSpot.offsetParent) return;
  profile = await ask(`/api/profile?day=${iso(new Date())}`).catch(() => profile);
  fill();
  if ($('customize').open) customize();
});

// ---- Clock ----
function tick() {
  const d = new Date(), h = d.getHours();
  $('hello').textContent = h < 5 ? 'Up late,' : h < 12 ? 'Good morning,' : h < 18 ? 'Good afternoon,' : 'Good evening,';
  $('clock').textContent = `${h}:${String(d.getMinutes()).padStart(2, '0')}`;
}
tick();
setInterval(tick, 1000);

openHome();
