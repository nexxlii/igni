const dialog = $('nb-dialog'), form = dialog.querySelector('form'), f = form.elements;
const shelf = $('nb-shelf'), inside = $('nb-inside'), title = $('nb-title'), text = $('nb-body'), state = $('nb-state');
const SHAPES = {
  star: 'M12 2.500l2.900 6.200 6.600.8-4.900 4.600 1.300 6.700L12 17.500l-5.900 3.300 1.300-6.700L2.500 9.500l6.600-.8z', heart: 'M12 21C4 15 2 11 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 3-2 7-10 13z',
  leaf: 'M4 20C3 9 9 3 21 3c0 12-6 18-14 15z', flame: 'M12 2c1 5 7 7 7 13a7 7 0 0 1-14 0c0-4 3-5 3-8 2 1 3.500-1 4-5z', moon: 'M15 2.500A9.800 9.800 0 1 0 21.500 15 8.500 8.500 0 0 1 15 2.500z', bolt: 'M13.500 2L4 13.500h6.500L9.500 22 20 9.500h-7z',
  sun: 'M12 1.5l2.2 3.6 4-1-1 4 4 2.2-4 2.2 1 4-4-1L12 22.5l-2.2-3.6-4 1 1-4-4-2.2 4-2.2-1-4 4 1zM12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z',
  cloud: 'M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z',
  music: 'M5 17.5a2.8 2.8 0 1 0 5.6 0 2.8 2.8 0 0 0-5.6 0zM10.6 17.5V4l3-.7V14zM13.6 3.3c3.2 1 3.4 3.8 2.2 6 .4-2.7-1-3.9-2.2-4.2z',
  cat: 'M12 7a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM4.5 9.5L3.5 3l5.5 3.3zM19.5 9.5L20.5 3 15 6.3z',
  book: 'M5 4h12a2 2 0 0 1 2 2v13.5a1 1 0 0 1-1.4.9A5 5 0 0 0 7 20.2V4z',
  apple: 'M12 8c-2.5-2.5-7.5-1-7.5 4.2C4.5 17 8 21.5 12 21.5s7.5-4.5 7.5-9.3C19.5 7 14.5 5.5 12 8zM12.5 7.2c0-2.2 1.6-3.7 3.8-3.7-.2 2.1-1.6 3.5-3.8 3.7z',
  crown: 'M4 18h16l-1.5-9L14 13l-2-7-2 7-4.5-4z',
  diamond: 'M5 3h14l3 5-10 13L2 8z',
  paw: 'M6 13a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 13a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM15 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM12 12c-3 0-5 2.5-5 5a3 3 0 0 0 3 3q2-1 4 0a3 3 0 0 0 3-3c0-2.5-2-5-5-5z',
  drop: 'M12 3c4 5 7 8 7 12a7 7 0 0 1-14 0c0-4 3-7 7-12z',
  clover: 'M12 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM6 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM18 10a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM11 13h2v8h-2z',
  flower: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 16a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM2 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0zM16 12a3 3 0 1 0 6 0 3 3 0 0 0-6 0z',
  sparkle: 'M12 2l2 8 8 2-8 2-2 8-2-8-8-2 8-2z',
  rocket: 'M12 2c3.5 2.5 5 6.5 5 11l-1.5 4h-7L6 13c0-4.5 1.5-8.5 6-11zM7 15l-3 4.5 3.5-1zM17 15l3 4.5-3.5-1z',
  ghost: 'M5 21V11a7 7 0 0 1 14 0v10l-2.5-2-2.5 2-2.5-2L9 21z',
  gem: 'M7 3h10l4 6-9 12L3 9z' };
const PATTERNS = { plain: 'Plain', stripes: 'Stripes', dots: 'Dots', grid: 'Grid', waves: 'Waves', split: 'Split' };
const PAPERS = { warm: 'Warm', night: 'Night', forest: 'Forest', plum: 'Plum', slate: 'Slate', black: 'Black' };
const OLD = ['#ffbe6f', '#f58f7c', '#e9d3a6', '#8fc9b5', '#e79ab8', '#c3cf7c', '#b9a5dc', '#8dbbdc'];
const SPINES = ['#6b4a3c', '#2f2a33', '#d9534a', '#ff9440', '#ffbe6f', '#3f8f78', '#3f78a8', '#7a6bc4', '#c45a86', '#fff4ec'];
const PENS = ['#fff4ec', '#ffd08a', '#ffb3a3', '#a9e0cc', '#a9d2f0', '#d3c4f2', '#f5b8d2', '#dbe59a'];
// Notebooks from before you could colour everything get matching looks
const looks = (b) => ({ cover: b.cover || OLD[b.color || 0], spine: b.spine || '#6b4a3c', pattern: b.pattern || 'plain', ink: b.ink || '#fff4ec', sticker: b.sticker || 'none', paper: b.paper || 'warm', pen: b.pen || '#fff4ec' });
function sticker(name) {
  const box = el('i', 'sticker');
  if (SHAPES[name]) box.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SHAPES[name]}"/></svg>`;
  return box;
}
function dress(e, l) {
  for (const k of ['cover', 'spine', 'ink']) e.style.setProperty(`--${k}`, l[k]);
  e.style.setProperty('--on', textOn(l.cover));
  e.dataset.pattern = l.pattern;
}
let books = [], book = null, pages = [], page = null, editing = null, sure = false;

// ---- The shelf ----
function drawShelf() {
  $('nb-books').replaceChildren(...books.map((b) => {
    const cover = el('button', 'book');
    dress(cover, looks(b));
    cover.append(el('b', '', b.name), sticker(b.sticker), el('span', '', b.pages === 1 ? '1 page' : `${b.pages} pages`));
    cover.addEventListener('click', async () => {
      await tween(cover, [{}, { opacity: 0, transform: 'scale(1.35) rotate(-3deg)' }], 220, 'ease-in');
      openBook(b);
    });
    return cover;
  }), (() => {
    const b = el('button', 'book new');
    b.append(el('b', '', books.length ? 'New notebook' : 'Make your first notebook'));
    b.addEventListener('click', () => openForm(null));
    return b;
  })());
}

// ---- Make or change a notebook ----
let look = looks({});
function preview() {
  const box = $('nb-preview');
  dress(box, look);
  box.replaceChildren(el('b', '', f.name.value.trim() || 'Name'), sticker(look.sticker));
  $('nb-inkbox').hidden = look.pattern === 'plain' && look.sticker === 'none';
}
function set(key, value) {
  look[key] = value;
  preview();
  tween($('nb-preview'), [{ transform: 'scale(.95)' }, { transform: 'none' }], 260);
}
function choices(box, key, names, draw) {
  box.replaceChildren(...Object.entries(names).map(([id, name]) => {
    const b = el('button');
    draw(b, id);
    b.title = name;
    b.setAttribute('aria-label', name);
    b.setAttribute('aria-pressed', look[key] === id);
    b.addEventListener('click', () => { set(key, id); box.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); });
    return b;
  }));
}
function pickers() {
  colorRow($('nb-cover'), 'nb-cover', 'Cover', () => look.cover, (c) => set('cover', c));
  colorRow($('nb-spine'), 'nb-spine', 'Spine', () => look.spine, (c) => set('spine', c), SPINES);
  colorRow($('nb-ink'), 'nb-ink', 'Pattern colour', () => look.ink, (c) => set('ink', c));
  colorRow($('nb-pen'), 'nb-pen', 'Pen', () => look.pen, (c) => set('pen', c), PENS);
  choices($('nb-pattern'), 'pattern', PATTERNS, (b, id) => { b.className = 'pattern'; b.dataset.pattern = id; });
  const stickerNames = { none: 'None', star: 'Star', heart: 'Heart', leaf: 'Leaf', flame: 'Flame', moon: 'Moon', bolt: 'Bolt', sun: 'Sun', cloud: 'Cloud', music: 'Music', cat: 'Cat', book: 'Book', apple: 'Apple', crown: 'Crown', diamond: 'Diamond', gem: 'Gem', paw: 'Paw', drop: 'Drop', clover: 'Clover', flower: 'Flower', sparkle: 'Sparkle', rocket: 'Rocket', ghost: 'Ghost' };
  choices($('nb-sticker'), 'sticker', stickerNames, (b, id) => { if (id === 'none') b.textContent = 'None'; else b.append(...sticker(id).childNodes); });
  choices($('nb-paperpick'), 'paper', PAPERS, (b, id) => { b.className = 'paper'; b.dataset.paper = id; b.textContent = 'Aa'; });
}
function openForm(b) {
  editing = b;
  sure = false;
  dialog.classList.toggle('editing', !!b);
  $('nb-dtitle').textContent = b ? 'Change notebook' : 'New notebook';
  form.querySelector('.go').textContent = b ? 'Save' : 'Make notebook';
  $('nb-delete').textContent = 'Delete notebook';
  f.name.value = b ? b.name : '';
  look = looks(b || { color: books.length % 8 });
  say(dialog);
  pickers();
  preview();
  openPop(dialog, f.name);
}
f.name.addEventListener('input', () => { say(dialog); preview(); });
$('nb-add').addEventListener('click', () => openForm(null));
$('nb-edit').addEventListener('click', () => openForm(book));
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  readySound();
  const button = form.querySelector('.go');
  button.disabled = true;
  try {
    const { item } = await ask('/api/notebooks', { item: { id: editing?.id, name: f.name.value, ...look } });
    if (editing) {
      track('cover');
      Object.assign(editing, item);
      await closePop(dialog);
      paintBook();
    } else {
      await ask('/api/pages', { item: { notebook: item.id, title: '', body: '' } });
      track('book');
      books.push({ ...item, pages: 1 });
      await closePop(dialog);
      openBook(books.at(-1));
    }
  } catch (err) { sayError(dialog, err); }
  button.disabled = false;
});
$('nb-delete').addEventListener('click', async () => {
  if (!sure) { // the pages go too, so ask once more
    sure = true;
    $('nb-delete').textContent = 'Yes, delete it';
    return say(dialog, `This also deletes ${pages.length === 1 ? 'the page' : `the ${pages.length} pages`} inside. You can’t undo it.`, true);
  }
  try {
    clearTimeout(timer);
    dirty = false;
    await ask('/api/notebooks/delete', { id: editing.id });
    books = books.filter((b) => b !== editing);
    await closePop(dialog);
    closeBook();
  } catch (err) { sayError(dialog, err); }
});

// ---- Inside a notebook ----
function paintBook() {
  $('nb-name').textContent = book.name;
  const l = looks(book);
  dress(inside, l);
  $('nb-paper').dataset.paper = l.paper;
  $('nb-paper').style.setProperty('--pen', l.pen);
}
async function openBook(b) {
  try { pages = (await ask(`/api/pages?notebook=${b.id}`)).items; } catch (err) { drawShelf(); return toast(errorText(err), () => openBook(b)); }
  book = b;
  pages.forEach((p) => { p.words = count(p.body); p.letters = letters(p.body); });
  shelf.hidden = true;
  inside.hidden = false;
  paintBook();
  if (!pages.length) return newPage();
  openPage([...pages].sort((x, y) => y.updated - x.updated)[0]);
}
async function closeBook() {
  if (!await save()) return;
  if (book) book.pages = pages.length;
  book = page = null;
  inside.hidden = true;
  shelf.hidden = false;
  drawShelf();
}
$('nb-back').addEventListener('click', closeBook);

const nameOf = (p) => p.title.trim() || p.body.trim().split('\n')[0].slice(0, 60) || 'Empty page';
function drawPages() {
  $('nb-list').replaceChildren(...pages.map((p) => {
    const li = el('li'), b = el('button', '', nameOf(p));
    if (p === page) b.setAttribute('aria-current', 'page');
    b.addEventListener('click', async () => { if (p !== page && await save()) { openPage(p); slideIn(); } });
    li.append(b);
    return li;
  }));
  $('nb-list').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
// ---- Rich text editor: fonts, sizes, colours, highlight ----
const FONTS = [['Font', ''], ['Serif', 'Georgia, "Times New Roman", serif'], ['Mono', 'ui-monospace, "Courier New", monospace'], ['Rounded', '"Trebuchet MS", "Segoe UI", sans-serif'], ['Handwritten', '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive']];
const SIZES = [['Small', '2'], ['Normal', '3'], ['Big', '5'], ['Huge', '7']];
const FORE = ['#2f2a33', '#d9534a', '#ff9440', '#e0a500', '#3f8f78', '#3f78a8', '#7a6bc4', '#e79ab8', '#ffffff'];
const MARK = ['none', '#ffe36b', '#ffb3b3', '#b4ecc0', '#a9d6ff', '#dcc4ff', '#ffcf9e'];
const KEEP_TAG = /^(B|I|U|S|SPAN|FONT|BR|DIV|P|UL|OL|LI|STRONG|EM)$/;
const KEEP_STYLE = ['color', 'background-color', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-decoration', 'text-decoration-line'];
function clean(html) {
  const box = document.createElement('div');
  box.innerHTML = html || '';
  box.querySelectorAll('*').forEach((n) => {
    if (!KEEP_TAG.test(n.tagName)) { n.replaceWith(...n.childNodes); return; } // drop scripts etc., keep their text
    [...n.attributes].forEach((a) => { if (a.name !== 'style' && !(n.tagName === 'FONT' && ['color', 'face', 'size'].includes(a.name))) n.removeAttribute(a.name); });
    if (n.style) [...n.style].forEach((p) => { if (!KEEP_STYLE.includes(p)) n.style.removeProperty(p); });
  });
  return box.innerHTML;
}
const bodyText = (s) => { const d = document.createElement('div'); d.innerHTML = s || ''; return d.textContent || ''; };
const getBody = () => clean(text.innerHTML);
function setBody(body) {
  if (/<[a-z][\s\S]*>/i.test(body || '')) text.innerHTML = clean(body);
  else { text.replaceChildren(); (body || '').split('\n').forEach((line, i) => { if (i) text.append(document.createElement('br')); if (line) text.append(document.createTextNode(line)); }); }
}
// Wrap the current selection in a styled <span>. Works in every browser, unlike execCommand,
// which some (notably Safari) ignore for highlight/colour — this is the fallback that makes it reliable.
function styleSelection(prop, value) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return false;
  const range = sel.getRangeAt(0);
  if (range.collapsed || !text.contains(range.commonAncestorContainer)) return false;
  const span = document.createElement('span');
  span.style[prop] = value;
  try { range.surroundContents(span); }
  catch { span.appendChild(range.extractContents()); range.insertNode(span); } // selection crossed element boundaries
  sel.removeAllRanges();
  const r = document.createRange(); r.selectNodeContents(span); sel.addRange(r);
  return true;
}
(function setupEditor() {
  const css = () => { try { document.execCommand('styleWithCSS', false, true); } catch { /* old browser */ } };
  css();
  // Remember the last selection *inside* the editor, so a toolbar action still targets it after focus
  // moves to a font/size dropdown. This is what makes bold/font/size/colour/highlight reliable.
  let lastRange = null;
  const saveNow = () => { const s = window.getSelection(); if (s && s.rangeCount && text.contains(s.getRangeAt(0).commonAncestorContainer)) lastRange = s.getRangeAt(0).cloneRange(); return lastRange; };
  document.addEventListener('selectionchange', saveNow);
  const restore = () => { if (!lastRange) return; const s = window.getSelection(); s.removeAllRanges(); s.addRange(lastRange); };
  const run = (cmd, val) => { text.focus(); restore(); css(); try { document.execCommand(cmd, false, val); } catch { /* unsupported */ } saveNow(); typed(); };
  // Colour + highlight: try execCommand, and if the browser leaves the content untouched, wrap the selection ourselves.
  const paint = (prop, col, ...cmds) => {
    text.focus(); restore(); css();
    const before = text.innerHTML;
    for (const c of cmds) { try { if (document.execCommand(c, false, col)) break; } catch { /* try next */ } }
    if (text.innerHTML === before) styleSelection(prop, col);
    saveNow(); typed();
  };
  const mark = (col) => paint('background-color', col, 'hiliteColor', 'backColor');
  // Buttons/swatches keep the selection on mousedown; selects must open their dropdown, so we don't block them.
  $('nb-tools').addEventListener('mousedown', (e) => { if (e.target.closest('button, .nb-sw')) e.preventDefault(); });
  $('nb-tools').querySelectorAll('[data-cmd]').forEach((b) => b.addEventListener('click', () => run(b.dataset.cmd)));
  const font = $('nb-font'); FONTS.forEach(([n, v]) => font.append(new Option(n, v)));
  font.addEventListener('change', () => { if (font.value) run('fontName', font.value); font.selectedIndex = 0; });
  const size = $('nb-size'); SIZES.forEach(([n, v]) => size.append(new Option(n, v))); size.selectedIndex = 1;
  size.addEventListener('change', () => run('fontSize', size.value));
  const swatch = (host, col, apply) => {
    const b = el('button', 'nb-sw'); b.type = 'button';
    if (col === 'none') { b.classList.add('none'); b.textContent = '⦸'; b.setAttribute('aria-label', 'No highlight'); }
    else { b.style.background = col; b.setAttribute('aria-label', col); }
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', () => apply(col === 'none' ? 'transparent' : col));
    host.append(b);
  };
  FORE.forEach((c) => swatch($('nb-fore'), c, (col) => paint('color', col, 'foreColor')));
  MARK.forEach((c) => swatch($('nb-mark'), c, mark));
  text.addEventListener('paste', (e) => { e.preventDefault(); const t = (e.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t); }); // plain text only
})();
const slideIn = () => tween($('nb-paper'), [{ opacity: 0, transform: 'translateX(30px)' }, { opacity: 1, transform: 'none' }], 300);
function openPage(p) {
  page = p;
  title.value = p.title;
  setBody(p.body);
  text.scrollTop = 0;
  state.textContent = '';
  drawPages();
}
async function newPage() {
  if (!await save()) return;
  try {
    const { item } = await ask('/api/pages', { item: { notebook: book.id, title: '', body: '' } });
    track('page');
    item.words = 0;
    pages.push(item);
    openPage(item);
    slideIn();
    title.focus();
  } catch (err) { state.textContent = errorText(err); }
}
$('nb-new').addEventListener('click', newPage);
$('nb-drop').addEventListener('click', async () => {
  if (!await save()) return;
  const gone = page;
  try { await ask('/api/pages/delete', { id: gone.id }); } catch (err) { state.textContent = errorText(err); return; }
  const at = pages.indexOf(gone);
  pages = pages.filter((p) => p !== gone);
  if (pages.length) openPage(pages[Math.max(0, at - 1)]); else await newPage();
  if (gone.title || gone.body) {
    const home = book;
    toast('Page is deleted', async () => {
      const { item } = await ask('/api/pages', { item: { ...gone, id: undefined } });
      if (book === home && await save()) { item.words = count(item.body); item.letters = letters(item.body); pages.push(item); openPage(item); }
    });
  }
});

// ---- Counting words for missions, a few seconds at a time ----
const count = (s) => (bodyText(s).match(/[\p{L}\p{N}]+/gu) || []).length;
const letters = (s) => (bodyText(s).match(/\p{L}/gu) || []).length;
let newWords = 0, newLetters = 0, longPages = 0, wordTimer;
function tellWords() {
  clearTimeout(wordTimer);
  const fit = (n) => Math.max(-50000, Math.min(50000, n));
  if (newWords || newLetters || longPages) track({ words: fit(newWords), letters: fit(newLetters), longpage: longPages });
  newWords = newLetters = longPages = 0;
}

// ---- Saving while you type ----
let timer, dirty = false, saving = null;
function typed() {
  page.title = title.value;
  page.body = getBody();
  dirty = true;
  state.textContent = 'Saving…';
  const current = $('nb-list').querySelector('[aria-current]');
  if (current) current.textContent = nameOf(page);
  clearTimeout(timer);
  timer = setTimeout(save, 700);
}
title.addEventListener('input', typed);
text.addEventListener('input', typed);
title.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); text.focus(); } });
// Resolves true when everything is safely saved
async function save() {
  clearTimeout(timer);
  await saving;
  if (!dirty || !page) return true;
  dirty = false;
  const p = page;
  saving = ask('/api/pages', { item: { id: p.id, notebook: p.notebook, title: p.title, body: p.body } })
    .then(({ item }) => { p.updated = item.updated; const w = count(p.body); const l = letters(p.body); newWords += w - (p.words || 0); newLetters += l - (p.letters || 0); longPages += (w >= 300) - ((p.words || 0) >= 300); p.words = w; p.letters = l; clearTimeout(wordTimer); wordTimer = setTimeout(tellWords, 4000); if (!dirty) state.textContent = 'Saved'; return true; })
    .catch((err) => { dirty = true; state.textContent = `Not saved. ${errorText(err)}`; timer = setTimeout(save, 5000); return false; });
  const ok = await saving;
  saving = null;
  return ok;
}
beforeLeave = async () => { const ok = await save(); tellWords(); return ok; };
addEventListener('pagehide', () => {
  tellWords();
  if (dirty && page) fetch('/api/pages', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ item: page }) });
});
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

// ---- AI quiz ----
const quiz = $('qz'), stage = $('qz-body');
let questions = [], asked = 0, results = [], stop = null;
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const button = (text, className, act) => { const b = el('button', className, text); b.addEventListener('click', act); return b; };
function put(...parts) {
  stage.replaceChildren(...parts);
  quiz.scrollTop = 0;
  tween(stage, [{ opacity: 0, transform: 'translateX(40px)' }, { opacity: 1, transform: 'none' }], 320);
}
// First pick how hard it should be. Your grades decide where it starts.
const LEVELS = { normal: ['Normal', 'Like a regular school test'], hard: ['Harder', 'Why and how questions, and new situations'], expert: ['Very hard', 'For when you think you know it all'] };
let level = 'normal';
async function pickLevel() {
  let grades = [];
  try {
    const name = book.name.toLowerCase();
    grades = (await ask('/api/grades')).items.filter((g) => { const s = g.subject.toLowerCase(); return s === name || (s.length > 3 && name.includes(s)) || (name.length > 3 && s.includes(name)); }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  } catch { /* it works without grades too */ }
  const mean = grades.reduce((s, g) => s + g.pct, 0) / (grades.length || 1);
  level = !grades.length ? level : mean >= 88 ? 'expert' : mean >= 70 ? 'hard' : 'normal';
  const list = el('div', 'qz-options levels');
  const buttons = Object.entries(LEVELS).map(([id, [name, about]]) => {
    const b = button('', '', () => { level = id; buttons.forEach((x) => x.setAttribute('aria-pressed', x === b)); });
    b.append(el('b', '', name), el('span', '', about));
    b.setAttribute('aria-pressed', id === level);
    return b;
  });
  list.append(...buttons);
  put(el('p', 'qz-big', 'How hard should it be?'),
    el('p', 'qz-soft', grades.length ? `Your last ${grades.length === 1 ? 'grade' : `${grades.length} grades`} for ${grades[0].subject}: ${grades.map((g) => (g.max === 'letter' ? g.grade : `${g.grade}/${g.max}`)).join(', ')}. So I picked ${LEVELS[level][0].toLowerCase()} for you.` : 'Add your grades on the homepage and I’ll pick the level for you.'),
    list, button('Make my quiz', 'go', makeQuiz));
  if (!quiz.open) openPop(quiz);
}
async function makeQuiz() {
  if (!await save()) return;
  stop?.abort();
  const mine = stop = new AbortController();
  const dots = el('div', 'dots');
  dots.append(el('i'), el('i'), el('i'));
  put(dots, el('p', 'qz-big', 'Reading your notes'), el('p', 'qz-soft', 'An AI from Cloudflare reads every page in this notebook and writes 10 questions. This can take a minute.'));
  if (!quiz.open) openPop(quiz);
  try {
    const data = await ask('/api/quiz', { notebook: book.id, level }, mine.signal);
    if (stop !== mine) return;
    questions = data.questions;
    startQuiz();
  } catch (err) {
    if (stop !== mine || err.name === 'AbortError') return;
    put(el('p', 'qz-big', err.fromSite ? err.message : errorText(err)), button('Back to my notes', 'go', closeQuiz));
  }
}
// Every question ends in settle(): points you got, out of how many
function startQuiz() { asked = 0; results = []; questions = shuffle(questions); question(); }
const num = (x) => String(x).replace('.5', '½').replace(/^0½/, '½');
function question() {
  const x = questions[asked];
  const bar = el('div', 'bar'), fill = el('i'), box = el('div', 'qz-answer'), after = el('div', 'qz-after');
  fill.style.width = `${(asked / questions.length) * 100}%`;
  bar.append(fill);
  const what = { choice: 'Pick the right answer', gap: 'Fill in the gap', write: 'Write your answer, for 5 points' }[x.type];
  const top = el('p', 'qz-soft', `Question ${asked + 1} of ${questions.length}`);
  top.append(el('b', '', what));
  const settle = (got, of, ...parts) => {
    results.push({ x, got, of });
    readySound();
    if (got === of) diDing(); else if (got > 0) softDing(); else { tenTun(); shake(box); }
    fill.style.width = `${((asked + 1) / questions.length) * 100}%`;
    follow(...parts);
  };
  const follow = (...parts) => {
    const next = button(asked + 1 < questions.length ? 'Next question' : 'See my score', 'go', () => { asked++; asked < questions.length ? question() : score(); });
    after.replaceChildren(...parts, next);
    tween(after, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 280);
    next.focus({ preventScroll: true });
    after.scrollIntoView({ block: 'nearest' });
  };
  ({ choice: askChoice, gap: askGap, write: askWrite })[x.type](x, box, settle, follow, after);
  put(top, bar, ...(x.type === 'gap' ? [] : [el('h3', '', x.q)]), box, after);
  if (x.type !== 'choice' && matchMedia('(min-width: 761px)').matches) box.querySelector('input, textarea').focus({ preventScroll: true });
}
const line = (bold, rest, className) => { const p = el('p', className); p.append(el('b', '', bold), rest || ''); return p; };

function askChoice(x, box, settle) {
  const buttons = shuffle(x.options.map((o, i) => ({ o, i }))).map(({ o, i }) => {
    const b = button(o, '', () => {
      const right = i === x.answer;
      buttons.forEach((c) => { c.b.disabled = true; if (c.i === x.answer) c.b.className = 'right'; });
      if (right) tween(b, [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], 320, 'ease-out'); else b.className = 'wrong';
      settle(right ? 1 : 0, 1, line(right ? 'Right! ' : 'Not quite. ', x.why));
    });
    return { b, i };
  });
  const list = el('div', 'qz-options');
  list.append(...buttons.map((c) => c.b));
  box.append(list);
}

// Capitals, extra spaces and full stops don't matter. Spelling does: one small slip is worth half a point.
const plain = (s) => s.normalize('NFC').toLowerCase().replace(/[’‘`]/g, "'").replace(/[.,!?;:"]+(?=\s|$)/g, '').replace(/\s+/g, ' ').trim().replace(/^(the|a|an|de|het|een) (?=.)/, '');
function slips(a, b) { // how many letters are different
  let older, row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (older && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], older[j - 2] + 1); // two letters swapped
    }
    older = row;
    row = next;
  }
  return row[b.length];
}
function gapScore(typed, answers) {
  const mine = plain(typed), all = answers.map(plain);
  if (all.includes(mine)) return 1;
  // Numbers have to be exactly right, and so do very short words
  return all.some((a) => a.length > 3 && !/\d/.test(a) && slips(mine, a) <= (a.length > 7 ? 2 : 1)) ? .5 : 0;
}
function askGap(x, box, settle) {
  const form = el('form', 'qz-gap'), [start, ...rest] = x.q.split(/_{2,}/), h = el('h3'), input = el('input');
  input.autocomplete = 'off';
  input.autocapitalize = 'none';
  input.spellcheck = false; // the browser shouldn't give spelling away
  input.maxLength = 80;
  input.setAttribute('aria-label', 'The missing word');
  input.style.width = `${Math.max(7, Math.min(18, x.answers[0].length + 5))}ch`;
  h.append(start, input, rest.join('…'));
  const check = el('button', 'go', 'Check');
  check.type = 'submit';
  form.append(h, check);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!input.value.trim()) return input.focus();
    const got = gapScore(input.value, x.answers);
    input.disabled = true;
    input.className = got === 1 ? 'right' : got ? 'partly' : 'wrong';
    check.remove();
    const parts = [line(got === 1 ? 'Right! ' : got ? 'Almost: half a point. ' : 'Not quite. ', x.why)];
    if (got < 1) parts.unshift(line(got ? 'Watch the spelling: ' : 'It’s: ', x.answers[0], 'qz-fix'));
    settle(got, 1, ...parts);
  });
  box.append(form);
}

function askWrite(x, box, settle, follow, after) {
  const form = el('form', 'qz-write'), area = el('textarea'), check = el('button', 'go', 'Check my answer');
  area.maxLength = 1500;
  area.rows = 4;
  area.spellcheck = false;
  area.placeholder = 'One to three sentences is enough.';
  area.setAttribute('aria-label', 'Your answer');
  check.type = 'submit';
  form.append(area, check);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!area.value.trim()) return area.focus();
    area.readOnly = true;
    check.disabled = true;
    check.textContent = 'Reading your answer…';
    stop = new AbortController();
    const mine = stop;
    try {
      const g = await ask('/api/grade', { q: x.q, model: x.model, points: x.points, answer: area.value }, mine.signal);
      if (stop !== mine) return;
      check.remove();
      const marks = el('div', 'marks');
      marks.setAttribute('aria-label', `${g.score} out of 5`);
      marks.append(...Array.from({ length: 5 }, (_, i) => el('i', i < g.score ? 'on' : '')), el('b', '', `${g.score} out of 5`));
      const parts = [marks];
      if (g.good) parts.push(line('Good: ', g.good));
      if (g.wrong.length) { const ul = el('ul'); ul.append(...g.wrong.map((w) => el('li', '', w))); parts.push(line('What to fix:', ''), ul); }
      if (g.spelling.length) {
        const ul = el('ul', 'spelling');
        ul.append(...g.spelling.map((s) => { const li = el('li'); li.append(el('s', '', s.was), ' ', el('b', '', s.is)); return li; }));
        parts.push(line('Spelling:', ''), ul);
      }
      parts.push(line('A full answer: ', x.model, 'qz-model'));
      settle(g.score, 5, ...parts);
    } catch (err) {
      if (stop !== mine || err.name === 'AbortError') return;
      area.readOnly = false;
      check.disabled = false;
      check.textContent = 'Try again';
      follow(line('', err.fromSite ? err.message : errorText(err)));
      after.lastChild.textContent = 'Skip this question';
    }
  });
  box.append(form);
}

function score() {
  const of = results.reduce((s, r) => s + r.of, 0), got = results.reduce((s, r) => s + r.got, 0), part = of ? got / of : 0;
  const missed = results.filter((r) => r.got < r.of);
  if (results.length) {
    const full = (type) => results.filter((r) => r.x.type === type && r.got === r.of).length;
    track({ quiz: 1, points: Math.round(got), right: results.filter((r) => r.got >= r.of * .8).length, gap: full('gap'), write5: full('write'), hardquiz: level === 'normal' ? 0 : 1, expert: level === 'expert' ? 1 : 0,
      perfect: !missed.length && results.length === questions.length ? 1 : 0 }, 1, { quiz: { name: book.name, pct: part * 100 } });
  }
  const parts = [el('p', 'qz-score', `${num(got)} out of ${of}`),
    el('p', 'qz-big', !missed.length ? 'Perfect. You know this.' : part >= .7 ? 'Good going. Look at these once more:' : 'Read these again, then have another go:')];
  if (missed.length) {
    const ul = el('ul', 'qz-missed');
    for (const { x, got: g, of: o } of missed) {
      const li = el('li');
      li.append(el('b', '', x.q.replace(/_{2,}/g, '…')), el('span', '', x.type === 'choice' ? x.options[x.answer] : x.type === 'gap' ? x.answers[0] : x.model), el('em', '', `${num(g)}/${o}`));
      ul.append(li);
    }
    parts.push(ul);
  }
  parts.push(button('Same questions again', 'go', startQuiz), button('Make 10 new questions', 'more', pickLevel), el('p', 'qz-soft qz-ai', 'AI can make mistakes. Check your book if something looks wrong.'));
  put(...parts);
}
async function closeQuiz() { stop?.abort(); stop = null; await closePop(quiz); }
$('nb-quiz').addEventListener('click', pickLevel);

// ---- AI helper ----
$('nb-helper').addEventListener('click', async () => {
  await save();
  helper.open({ book, page, save, add(words) {
    if (text.textContent.trim()) { text.append(document.createElement('br')); text.append(document.createElement('br')); }
    words.split('\n').forEach((line, i) => { if (i) text.append(document.createElement('br')); text.append(document.createTextNode(line)); });
    typed();
    text.scrollTop = text.scrollHeight;
  } });
});
$('nb-read').addEventListener('click', async () => {
  track('read');
  const problem = await voice.read(`${title.value}\n\n${text.innerText}`);
  if (problem) state.textContent = problem;
});
$('qz-close').addEventListener('click', closeQuiz);
quiz.addEventListener('close', () => stop?.abort());

async function openNotebooks() {
  books = (await ask('/api/notebooks')).items;
  let want = null; // a notebook the study advice sent you to
  try { want = JSON.parse(sessionStorage.getItem('drsn-open')); sessionStorage.removeItem('drsn-open'); } catch { /* storage is off */ }
  book = page = null;
  inside.hidden = true;
  shelf.hidden = false;
  drawShelf();
  const target = want && books.find((b) => b.id === want.id);
  if (target) { await openBook(target); if (want.quiz) pickLevel(); }
}
openNotebooks();
