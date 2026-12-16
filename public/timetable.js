const dialog = $('tt-dialog'), form = dialog.querySelector('form'), f = form.elements;
const phone = matchMedia('(max-width: 760px)');
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
let items = [], monday, dayShown = 1, editing = null, at = null, picking = false, timesTouched = false, repeatTouched = false, opener = null, chosenColor = 0;
const COLOR_NAMES = ['Amber', 'Coral', 'Sand', 'Mint', 'Rose', 'Lime', 'Lilac', 'Sky'];
function drawColors() {
  $('tt-colors').replaceChildren(...COLOR_NAMES.map((name, i) => {
    const b = el('button', `tt-swatch c${i}${i === chosenColor ? ' on' : ''}`);
    b.type = 'button';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', i === chosenColor);
    b.setAttribute('aria-label', name);
    b.title = name;
    b.addEventListener('click', () => { chosenColor = i; drawColors(); });
    return b;
  }));
}
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const kindOf = (i) => i.kind || 'Class';
const special = (i) => i.type === 'once' && kindOf(i) !== 'Class'; // tests and so on stand out

function thisWeek() {
  const now = new Date(), d = weekday(now);
  const busyWeekend = items.some((i) => (i.type === 'class' ? i.day > 5 : i.date >= iso(now) && i.date <= iso(plus(now, 7 - d))));
  // On a free weekend, next week is the useful one
  return d > 5 && !busyWeekend ? plus(now, 8 - d) : plus(now, 1 - d);
}
function goToday() {
  monday = thisWeek();
  const now = new Date();
  dayShown = iso(plus(monday, weekday(now) - 1)) === iso(now) ? weekday(now) : 1;
}

// ---- Drawing the table ----
function itemsOn(n) {
  const date = iso(plus(monday, n - 1));
  const once = items.filter((i) => i.type === 'once' && i.date === date);
  // A test that takes up a whole class of the same subject is shown in its place that week
  const classes = items.filter((i) => i.type === 'class' && i.day === n
    && !once.some((o) => same(o.subject, i.subject) && o.start <= i.start && o.end >= i.end));
  return [...classes, ...once].sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end));
}
// Things at the same time sit side by side
function lanes(list) {
  const out = [];
  let group = [], until = '';
  const finish = () => { const of = Math.max(0, ...group.map((g) => g.lane)) + 1; group.forEach((g) => out.push({ ...g, of })); group = []; };
  for (const item of list) {
    if (item.start >= until) { finish(); until = ''; }
    let lane = 0;
    while (group.some((g) => g.lane === lane && g.item.end > item.start)) lane++;
    group.push({ item, lane });
    if (item.end > until) until = item.end;
  }
  finish();
  return out;
}
function draw(popId) {
  const todayIso = iso(new Date());
  const last = [7, 6].find((n) => itemsOn(n).length) || 5;
  if (dayShown > last) dayShown = 1;
  const days = Array.from({ length: last }, (_, i) => i + 1);
  const shown = phone.matches ? [dayShown] : days;
  const all = days.flatMap(itemsOn);
  const from = Math.min(8, ...all.map((i) => Math.floor(mins(i.start) / 60)));
  const to = Math.max(19, ...all.map((i) => Math.ceil(mins(i.end) / 60)));
  const pos = (m) => `${((m - from * 60) / ((to - from) * 60)) * 100}%`;

  const a = monday, b = plus(monday, last - 1);
  $('tt-label').textContent = `${a.getMonth() === b.getMonth() ? a.getDate() : dayText(a, { day: 'numeric', month: 'short' })} – ${dayText(b, { day: 'numeric', month: 'short' })}`;
  $('tt-label').title = 'Go to this week';

  const scroll = $('tt-scroll');
  scroll.style.setProperty('--days', shown.length);
  scroll.style.setProperty('--hours', to - from);

  $('tt-heads').replaceChildren(el('i'), ...shown.map((n) => {
    const d = plus(monday, n - 1), head = el('button', iso(d) === todayIso ? 'today' : '', DAYS[n - 1]);
    head.setAttribute('aria-label', `Add to ${DAYS[n - 1]}`);
    head.title = `Add to ${DAYS[n - 1]}`;
    head.addEventListener('click', () => addTo(n));
    head.append(el('span', '', dayText(d, { day: 'numeric', month: 'short' })));
    return head;
  }));
  $('tt-tabs').replaceChildren(...days.map((n) => {
    const tab = el('button', itemsOn(n).some(special) ? 'has' : '', DAYS[n - 1].slice(0, 3));
    tab.setAttribute('aria-pressed', n === dayShown);
    tab.append(el('span', '', plus(monday, n - 1).getDate()));
    tab.addEventListener('click', () => { const way = Math.sign(n - dayShown); dayShown = n; draw(); slide(way); });
    return tab;
  }));

  const body = $('tt-body'), parts = [el('i')];
  for (let h = from; h <= to; h++) {
    const line = el('div', 'tt-line'), label = el('div', 'tt-hour', `${h}:00`);
    line.style.top = label.style.top = pos(h * 60);
    parts.push(line, label);
  }
  for (const n of shown) {
    const date = iso(plus(monday, n - 1));
    const col = el('div', `tt-col${date === todayIso ? ' today' : ''}`);
    col.addEventListener('click', (e) => { // an empty spot: add something there
      if (e.target !== col) return;
      const r = col.getBoundingClientRect();
      const m = from * 60 + Math.floor(((e.clientY - r.top) / r.height) * (to - from) * 2) * 30;
      addTo(n, clock(Math.min(m, 23 * 60)), clock(Math.min(m + 60, 23 * 60 + 59)));
    });
    for (const { item, lane, of } of lanes(itemsOn(n))) {
      const long = mins(item.end) - mins(item.start);
      const b = el('button', `tt-item ${special(item) ? 'once' : `c${item.color}`}${long < 45 ? ' small' : ''}`);
      const when = `${pretty(item.start)} – ${pretty(item.end)}`;
      const title = el('div', 'tt-title');
      if (kindOf(item) !== 'Class') title.append(el('em', '', item.kind));
      title.append(el('b', '', item.subject));
      b.append(title, el('span', '', item.detail && long >= 45 && long < 60 ? `${when}, ${item.detail}` : when));
      if (item.detail && long >= 60) b.append(el('span', '', item.detail));
      b.title = [kindOf(item), item.subject, when, item.detail].filter(Boolean).join(', ');
      b.setAttribute('aria-label', `${b.title}. Change`);
      b.style.top = `calc(${pos(mins(item.start))} + 1px)`;
      b.style.height = `calc(${((long) / ((to - from) * 60)) * 100}% - 2px)`;
      b.style.left = `calc(${(lane / of) * 100}% + ${lane ? 2 : 0}px)`;
      b.style.width = `calc(${100 / of}% - ${of > 1 ? 2 : 0}px)`;
      b.addEventListener('click', () => openForm(item, b));
      if (item.id === popId) requestAnimationFrame(() => {
        b.scrollIntoView({ block: 'nearest' });
        tween(b, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'none' }], 450, 'cubic-bezier(.3, 1.6, .5, 1)');
      });
      col.append(b);
    }
    if (date === todayIso) {
      const now = new Date(), m = now.getHours() * 60 + now.getMinutes();
      if (m >= from * 60 && m <= to * 60) { const line = el('div', 'tt-now'); line.style.top = pos(m); col.append(line); }
    }
    parts.push(col);
  }
  body.replaceChildren(...parts);

  const time = clock(new Date().getHours() * 60 + new Date().getMinutes());
  const soon = items.filter((i) => special(i) && (i.date > todayIso || (i.date === todayIso && i.end > time)))
    .sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start)).slice(0, 4);
  $('tt-soon').hidden = !soon.length;
  $('tt-soon').querySelector('ul').replaceChildren(...soon.map((i) => {
    const li = el('li'), b = el('button');
    const d = i.date === todayIso ? 'today' : i.date === iso(plus(new Date(), 1)) ? 'tomorrow' : dayText(fromIso(i.date), { weekday: 'short', day: 'numeric', month: 'short' });
    b.append(el('b', '', i.kind), ` ${i.subject}, ${d} at ${pretty(i.start)}`);
    b.addEventListener('click', () => show(i));
    li.append(b);
    return li;
  }));
  $('tt-empty').hidden = items.length > 0;
  $('tt-subjects').replaceChildren(...[...new Set(items.map((i) => i.subject))].map((s) => { const o = el('option'); o.value = s; return o; }));
}
const slide = (way) => way && tween($('tt-body'), [{ opacity: 0, transform: `translateX(${50 * way}px)` }, { opacity: 1, transform: 'none' }], 320);
// Jump to the week an item is in and let it pop
function show(item) {
  if (item.type === 'once') {
    const d = fromIso(item.date);
    monday = plus(d, 1 - weekday(d));
    dayShown = weekday(d);
  } else dayShown = item.day;
  draw(item.id);
}
function move(weeks) { monday = plus(monday, 7 * weeks); draw(); slide(weeks); }
$('tt-prev').addEventListener('click', () => move(-1));
$('tt-next').addEventListener('click', () => move(1));
$('tt-label').addEventListener('click', () => { const old = iso(monday); goToday(); draw(); slide(Math.sign(iso(monday).localeCompare(old))); });
phone.addEventListener('change', () => monday && draw());
setInterval(() => { if (monday && !dialog.open && document.activeElement?.closest?.('.tt-item') === null) draw(); }, 60_000);

// ---- Pick a day, then fill in the popup ----
function pick(on) {
  picking = on;
  $('tt-pick').hidden = !on;
  $('tt-scroll').classList.toggle('picking', on);
  if (on) document.querySelectorAll('#tt-heads button').forEach((b, i) => setTimeout(() => tween(b, [{ transform: 'none' }, { transform: 'translateY(-7px)' }, { transform: 'none' }], 380, 'ease-out'), i * 60));
}
$('tt-add').addEventListener('click', () => (phone.matches ? addTo(dayShown) : pick(!picking)));
function addTo(n, start, end) {
  pick(false);
  openForm({ day: n, date: iso(plus(monday, n - 1)), start, end }, null);
}
function setRepeat(on) { f.repeat.checked = on; dialog.dataset.type = on ? 'class' : 'once'; }
function openForm(values, button) {
  editing = values.id ? values : null;
  opener = button;
  at = { day: values.day || weekday(fromIso(values.date)), date: values.date || iso(plus(monday, values.day - 1)) };
  dialog.classList.toggle('editing', !!editing);
  $('tt-title').textContent = editing ? `Change ${values.subject}` : `Add to ${dayText(fromIso(at.date), { weekday: 'long', day: 'numeric', month: 'short' })}`;
  f.kind.value = kindOf(values);
  f.subject.value = values.subject || '';
  f.day.value = at.day;
  f.date.value = at.date;
  f.start.value = values.start || '09:00';
  f.end.value = values.end || '10:00';
  f.detail.value = values.detail || '';
  chosenColor = editing ? (editing.color ?? 0) : pickColor(values.subject || '');
  drawColors();
  setRepeat(values.type !== 'once');
  timesTouched = repeatTouched = !!editing;
  say(dialog, editing && values.type === 'class' ? 'This changes it in every week.' : '');
  openPop(dialog, editing ? null : f.subject);
}
f.kind.addEventListener('change', () => { if (!repeatTouched) setRepeat(f.kind.value === 'Class'); say(dialog); fillTimes(); });
f.repeat.addEventListener('change', () => {
  repeatTouched = true;
  if (f.repeat.checked) f.day.value = weekday(fromIso(f.date.value || at.date));
  else f.date.value = iso(plus(monday, Number(f.day.value) - 1));
  setRepeat(f.repeat.checked);
  say(dialog);
});
// A test for a class you already have: take over that class's times
function fillTimes() {
  if (timesTouched || f.kind.value === 'Class') return;
  const c = items.find((i) => i.type === 'class' && same(i.subject, f.subject.value.trim()) && i.day === at.day);
  if (!c) return;
  f.start.value = c.start;
  f.end.value = c.end;
  say(dialog, `Times filled in from your ${c.subject} class.`);
}
f.subject.addEventListener('change', () => { say(dialog); fillTimes(); const k = items.find((i) => i.id !== editing?.id && same(i.subject, f.subject.value.trim())); if (k) { chosenColor = k.color; drawColors(); } });
for (const n of ['start', 'end']) f[n].addEventListener('input', () => { timesTouched = true; say(dialog); });

function pickColor(subject) {
  const known = items.find((i) => same(i.subject, subject));
  if (known) return known.color;
  const used = Array(8).fill(0);
  new Map(items.map((i) => [i.subject.toLowerCase(), i.color])).forEach((c) => used[c]++);
  return used.indexOf(Math.min(...used));
}
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const again = e.submitter?.value === 'more';
  readySound();
  const typed = f.subject.value.trim();
  // "maths" becomes "Maths" if you already have it written that way
  const subject = items.find((i) => i.id !== editing?.id && same(i.subject, typed))?.subject || typed;
  const item = { id: editing?.id, type: f.repeat.checked ? 'class' : 'once', kind: f.kind.value, subject,
    day: Number(f.day.value), date: f.date.value, start: f.start.value.slice(0, 5), end: f.end.value.slice(0, 5), detail: f.detail.value,
    color: chosenColor };
  const buttons = form.querySelectorAll('.go, .more');
  buttons.forEach((b) => { b.disabled = true; });
  try {
    const { item: saved } = await ask('/api/timetable', { item });
    items = [...items.filter((i) => i.id !== saved.id), saved];
    // Keep a subject one colour: recolour its other entries to match.
    const siblings = items.filter((i) => i.id !== saved.id && same(i.subject, subject) && i.color !== chosenColor);
    for (const sib of siblings) {
      try { const { item: up } = await ask('/api/timetable', { item: { ...sib, color: chosenColor } }); items = [...items.filter((i) => i.id !== up.id), up]; } catch { /* leave it as it was */ }
    }
    if (!editing) track({ class: 1, testplan: ['Test', 'Quiz'].includes(saved.kind) ? 1 : 0 });
    if (again) {
      show(saved);
      const long = mins(saved.end) - mins(saved.start), start = mins(saved.end);
      if (start + long < 24 * 60) { f.start.value = clock(start); f.end.value = clock(start + long); }
      f.subject.value = f.detail.value = '';
      timesTouched = false;
      say(dialog, `${saved.subject} is added. What’s next?`);
      f.subject.focus();
    } else {
      await closePop(dialog);
      show(saved);
    }
  } catch (err) { sayError(dialog, err); }
  buttons.forEach((b) => { b.disabled = false; });
});
$('tt-delete').addEventListener('click', async () => {
  const item = editing, block = opener;
  try { await ask('/api/timetable/delete', { id: item.id }); } catch (err) { return sayError(dialog, err); }
  await closePop(dialog);
  if (block) await tween(block, [{}, { opacity: 0, transform: 'scale(.6)' }], 160, 'ease-in');
  items = items.filter((i) => i.id !== item.id);
  draw();
  toast(`${item.subject} is deleted`, async () => {
    const { item: back } = await ask('/api/timetable', { item: { ...item, id: undefined } });
    items.push(back);
    show(back);
  });
});

async function openTimetable() {
  items = (await ask('/api/timetable')).items;
  pick(false);
  goToday();
  draw();
  track('look');
}
openTimetable();
