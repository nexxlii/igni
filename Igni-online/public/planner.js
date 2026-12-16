const dialog = $('pl-dialog'), form = dialog.querySelector('form'), f = form.elements;
let tasks = [], lessons = [], month, picked, editing = null;
const CALENDAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg>';
const TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13M10 11v5M14 11v5"/></svg>';
const COLORS = { Homework: 'c0', Test: 'test', Event: 'c7', Reminder: 'c3' };
const FROM_TIMETABLE = { 'Homework due': 'Homework', Test: 'Test', Quiz: 'Test', Presentation: 'Test' };
const KIND_ICON = { Homework: '📒', Test: '📝', Event: '📅', Reminder: '🔔' };
// A subject keeps one colour: its timetable colour if it's a class, otherwise a steady colour from its name.
function subjColor(s) {
  const k = lessons.find((i) => i.type === 'class' && same(i.subject, s));
  if (k) return `c${k.color}`;
  let h = 0; for (const ch of s.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) % 8;
  return `c${h}`;
}

// Your own things, plus tests and trips from the timetable
function everything() {
  const other = lessons.filter((i) => i.type === 'once' && i.kind && i.kind !== 'Class')
    .map((i) => ({ title: `${i.subject} ${i.kind === 'Other' ? '' : i.kind.toLowerCase()}`.trim(), kind: FROM_TIMETABLE[i.kind] || 'Event', date: i.date, time: i.start, note: i.detail, timetable: true }));
  return [...tasks, ...other].sort((a, b) => a.date.localeCompare(b.date) || a.done - b.done || (a.time || '99').localeCompare(b.time || '99'));
}
function nice(date) {
  const now = new Date();
  if (date === iso(now)) return 'Today';
  if (date === iso(plus(now, 1))) return 'Tomorrow';
  return dayText(fromIso(date), { weekday: 'short', day: 'numeric', month: 'short' });
}

function row(t, withDate) {
  const li = el('li', `pl-row${t.done ? ' done' : ''}`);
  if (t.timetable) li.append(el('i', `dot ${COLORS[t.kind]}`));
  else {
    const label = el('label', 'tick-box'), box = el('input');
    box.type = 'checkbox';
    box.checked = t.done;
    box.setAttribute('aria-label', `${t.title}, done`);
    box.addEventListener('change', async () => {
      const old = t.done;
      t.done = box.checked;
      if (t.done) tween(label, [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], 300, 'ease-out');
      try { await ask('/api/planner', { item: t }); const by = t.done ? 1 : -1; track({ tick: by, homework: t.kind === 'Homework' ? by : 0, important: t.important ? by : 0, ontime: t.date >= iso(new Date()) ? by : 0 }); } catch (err) { t.done = old; toast(errorText(err), async () => {}); }
      setTimeout(draw, calm.matches ? 0 : 320);
    });
    label.append(box, el('i'));
    li.append(label);
  }
  const b = el('button');
  const top = el('div', 'pl-item-top');
  if (t.subject) top.append(el('span', `pl-tag ${subjColor(t.subject)}`, t.subject));
  top.append(el('b', '', t.title));
  b.append(top);
  const kind = t.timetable ? 'from your timetable' : `${KIND_ICON[t.kind] || ''} ${t.kind}`.trim();
  const info = [withDate && nice(t.date), t.time && pretty(t.time), kind].filter(Boolean).join(' · ');
  b.append(el('span', 'pl-meta', info));
  if (t.note && !withDate) b.append(el('span', 'pl-note', t.note));
  b.addEventListener('click', () => (t.timetable ? go('/timetable') : openForm(t)));
  li.append(b);
  if (t.important && !t.done) li.append(el('em', '', 'Important'));
  if (!t.timetable) {
    const tools = el('div', 'row-tools');
    const tool = (svg, label, act) => { const b = el('button', 'mini'); b.innerHTML = svg; b.title = label; b.setAttribute('aria-label', `${label}: ${t.title}`); b.addEventListener('click', act); tools.append(b); };
    if (!t.done) tool(CALENDAR, 'Change due date', () => openMove(t));
    tool(TRASH, 'Delete', async () => {
      try { await ask('/api/planner/delete', { id: t.id }); } catch (err) { return toast(errorText(err), async () => {}); }
      await tween(li, [{}, { opacity: 0, transform: 'translateX(40px)' }], 180, 'ease-in');
      removed([t]);
    });
    li.append(tools);
  }
  return li;
}

function draw() {
  const now = iso(new Date()), all = everything();
  $('pl-label').textContent = dayText(month, { month: 'long', year: 'numeric' });
  $('pl-label').title = 'Go to this month';
  const first = plus(month, 1 - weekday(month));
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
  const cells = Math.ceil((weekday(month) - 1 + last.getDate()) / 7) * 7;
  $('pl-grid').style.setProperty('--rows', cells / 7);
  $('pl-grid').replaceChildren(...Array.from({ length: cells }, (_, n) => {
    const d = plus(first, n), date = iso(d), list = all.filter((t) => t.date === date);
    const b = el('button', ['pl-cell', d.getMonth() !== month.getMonth() && 'out', date === now && 'now'].filter(Boolean).join(' '));
    b.setAttribute('aria-pressed', date === picked);
    b.setAttribute('aria-label', `${dayText(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${list.length} planned`);
    b.append(el('strong', '', d.getDate()));
    const chips = el('div', 'chips');
    const room = list.length > 3 ? 2 : 3;
    for (const t of list.slice(0, room)) chips.append(el('span', `${COLORS[t.kind]}${t.done ? ' done' : ''}`, t.title));
    if (list.length > room) chips.append(el('small', '', `${list.length - room} more`));
    b.append(chips);
    b.addEventListener('click', () => {
      picked = date;
      if (d.getMonth() !== month.getMonth()) month = new Date(d.getFullYear(), d.getMonth(), 1);
      draw();
      tween($('pl-today'), [{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], 280);
    });
    return b;
  }));

  $('pl-day').textContent = dayText(fromIso(picked), { weekday: 'long', day: 'numeric', month: 'long' });
  const onDay = all.filter((t) => t.date === picked);
  $('pl-today').replaceChildren(...(onDay.length ? onDay.map((t) => row(t)) : [el('li', 'pl-none', 'Nothing planned.')]));

  const open = tasks.filter((t) => !t.done).sort((a, b) => a.date.localeCompare(b.date) || b.important - a.important || (a.time || '99').localeCompare(b.time || '99'));
  const weekEnd = iso(plus(new Date(), 7 - weekday(new Date()))), weekStart = iso(plus(new Date(), 1 - weekday(new Date())));
  const week = tasks.filter((t) => t.date >= weekStart && t.date <= weekEnd), done = week.filter((t) => t.done).length;
  $('pl-count').textContent = week.length ? `${done} of ${week.length} done this week` : '';
  $('pl-bar').style.width = `${week.length ? (done / week.length) * 100 : 0}%`;
  $('pl-clear').hidden = !tasks.some((t) => t.done);
  const groups = [['Late', open.filter((t) => t.date < now)], ['This week', open.filter((t) => t.date >= now && t.date <= weekEnd)], ['Later', open.filter((t) => t.date > weekEnd)]].filter(([, l]) => l.length);
  $('pl-todo').replaceChildren(...(groups.length ? groups.flatMap(([name, list]) => {
    const ul = el('ul', 'pl-list');
    ul.append(...list.slice(0, 30).map((t) => row(t, true)));
    return [el('h3', name === 'Late' ? 'late' : '', name), ul];
  }) : [el('p', 'pl-none', tasks.length ? 'All done. Nice work.' : 'Add homework, tests and events, then tick them off here.')]));
  $('pl-subjects').replaceChildren(...[...new Set([...lessons, ...tasks].map((i) => i.subject).filter(Boolean))].map((s) => { const o = el('option'); o.value = s; return o; }));
}
function move(n) {
  month = new Date(month.getFullYear(), month.getMonth() + n, 1);
  draw();
  tween($('pl-grid'), [{ opacity: 0, transform: `translateX(${50 * n}px)` }, { opacity: 1, transform: 'none' }], 320);
}
$('pl-prev').addEventListener('click', () => move(-1));
$('pl-next').addEventListener('click', () => move(1));
$('pl-label').addEventListener('click', () => { goToday(); draw(); });
function goToday() { const now = new Date(); month = new Date(now.getFullYear(), now.getMonth(), 1); picked = iso(now); }

// ---- Deleting, with undo ----
function removed(list) {
  tasks = tasks.filter((t) => !list.includes(t));
  draw();
  toast(list.length === 1 ? `“${list[0].title}” is deleted` : `${list.length} things are deleted`, async () => {
    for (const t of list) tasks.push((await ask('/api/planner', { item: { ...t, id: undefined } })).item);
    draw();
  });
}
$('pl-clear').addEventListener('click', async () => {
  const done = tasks.filter((t) => t.done), gone = [];
  try { for (const t of done) { await ask('/api/planner/delete', { id: t.id }); gone.push(t); } } catch { /* keep what couldn't be deleted */ }
  if (gone.length) removed(gone);
});

// ---- Due dates ----
const nextClass = (subject) => {
  if (!subject) return null;
  for (let n = 1; n < 8; n++) {
    const d = plus(new Date(), n);
    if (lessons.some((i) => i.type === 'class' && same(i.subject, subject) && i.day === weekday(d))) return iso(d);
  }
  return null;
};
function quickDates(box, subject, set) {
  const now = new Date(), next = nextClass(subject);
  const list = [next && [`Next ${subject} class`, next], ['Today', iso(now)], ['Tomorrow', iso(plus(now, 1))], ['Next Monday', iso(plus(now, 8 - weekday(now)))], ['In a week', iso(plus(now, 7))]].filter(Boolean);
  box.replaceChildren(...list.map(([name, date]) => { const b = el('button', name.startsWith('Next ') && date === next ? 'best' : '', name); b.addEventListener('click', () => set(date)); return b; }));
}
const mover = $('pl-move'), moveForm = mover.querySelector('form');
let moving = null;
function openMove(t) {
  moving = t;
  $('pl-movet').textContent = `When is “${t.title}” due?`;
  $('pl-movedate').value = t.date;
  say(mover);
  quickDates($('pl-moveto'), t.subject, moveTo);
  openPop(mover);
}
async function moveTo(date) {
  try {
    const { item } = await ask('/api/planner', { item: { ...moving, date } });
    tasks = tasks.map((t) => (t.id === item.id ? item : t));
    await closePop(mover);
    draw();
  } catch (err) { readySound(); sayError(mover, err); }
}
moveForm.addEventListener('submit', (e) => { e.preventDefault(); moveTo($('pl-movedate').value); });

// ---- Subjects you have in your timetable, to pick with one click ----
function subjectChips() {
  const now = f.subject.value.trim();
  const all = [...new Set(lessons.filter((i) => i.type === 'class').sort((a, b) => a.subject.localeCompare(b.subject)).map((i) => i.subject))];
  const color = new Map(lessons.map((i) => [i.subject, i.color]));
  $('pl-chips').replaceChildren(...all.map((s) => {
    const b = el('button', `c${color.get(s)}`, s);
    b.setAttribute('aria-pressed', same(s, now));
    b.addEventListener('click', () => { f.subject.value = same(s, f.subject.value.trim()) ? '' : s; subjectChips(); });
    return b;
  }));
  quickDates($('pl-quick'), all.find((s) => same(s, now)) || '', (date) => { f.date.value = date; say(dialog); });
}
f.subject.addEventListener('input', subjectChips);

function openForm(t) {
  editing = t.id ? t : null;
  dialog.classList.toggle('editing', !!editing);
  $('pl-title').textContent = editing ? 'Change this' : 'Add to your planner';
  for (const n of ['title', 'subject', 'time', 'note']) f[n].value = t[n] || '';
  f.kind.value = t.kind || 'Homework';
  f.date.value = t.date || picked;
  f.important.checked = !!t.important;
  subjectChips();
  say(dialog);
  openPop(dialog, editing ? null : f.title);
}
$('pl-add').addEventListener('click', () => openForm({}));
$('pl-dayadd').addEventListener('click', () => openForm({}));
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  readySound();
  const button = form.querySelector('.go');
  button.disabled = true;
  try {
    const { item } = await ask('/api/planner', { item: { id: editing?.id, title: f.title.value, kind: f.kind.value, subject: f.subject.value, date: f.date.value,
      time: f.time.value.slice(0, 5), note: f.note.value, important: f.important.checked, done: editing?.done || false } });
    tasks = [...tasks.filter((t) => t.id !== item.id), item];
    if (!editing) track({ plan: 1, testplan: item.kind === 'Test' ? 1 : 0 });
    await closePop(dialog);
    picked = item.date;
    month = new Date(fromIso(item.date).getFullYear(), fromIso(item.date).getMonth(), 1);
    draw();
    tween(document.querySelector('.pl-cell[aria-pressed="true"]'), [{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], 380, 'ease-out');
  } catch (err) { sayError(dialog, err); }
  button.disabled = false;
});
$('pl-delete').addEventListener('click', async () => {
  const t = editing;
  try { await ask('/api/planner/delete', { id: t.id }); } catch (err) { return sayError(dialog, err); }
  await closePop(dialog);
  removed([t]);
});

async function openPlanner() {
  const [a, b] = await Promise.all([ask('/api/planner'), ask('/api/timetable')]);
  tasks = a.items;
  lessons = b.items;
  goToday();
  draw();
}
openPlanner();
