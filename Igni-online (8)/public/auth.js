const faces = { login: document.getElementById('login'), signup: document.getElementById('signup') };

const panel = document.querySelector('.auth .panel');
let moving = false;
async function show(face, focus = true) {
  const next = faces[face], last = Object.values(faces).find((el) => !el.hidden);
  if (moving || next === last) return;
  moving = true;
  const way = face === 'signup' ? 1 : -1;
  const before = panel.offsetHeight;
  panel.style.overflow = 'hidden';
  await tween(last, [{}, { opacity: 0, transform: `translateX(${-50 * way}px)` }], 130, 'ease-in');
  last.hidden = true;
  next.hidden = false;
  history.replaceState(null, '', face === 'signup' ? '#signup' : '/');
  if (focus) next.querySelector('input').focus({ preventScroll: true });
  tween(panel, [{ height: `${before}px` }, { height: `${panel.offsetHeight}px` }], 350);
  await tween(next, [{ opacity: 0, transform: `translateX(${70 * way}px)` }, { opacity: 1, transform: 'none' }], 420);
  panel.style.overflow = '';
  moving = false;
}
document.querySelectorAll('[data-to]').forEach((b) => b.addEventListener('click', () => show(b.dataset.to)));
if (location.hash === '#signup') { faces.login.hidden = true; faces.signup.hidden = false; }

document.querySelectorAll('.show').forEach((b) => b.addEventListener('click', () => {
  const input = b.previousElementSibling;
  const hidden = input.type === 'password';
  input.type = hidden ? 'text' : 'password';
  b.textContent = hidden ? 'Hide' : 'Show';
  b.setAttribute('aria-label', hidden ? 'Hide password' : 'Show password');
}));

function note(form, field, text = '', bad = false) {
  const p = form.querySelector(`[data-for="${field}"]`);
  p.textContent = text;
  p.classList.toggle('bad', bad);
  form.elements[field].setAttribute('aria-invalid', String(bad));
}

// ---- Live name check while creating an account ----
const signup = faces.signup.querySelector('form');
const nameInput = signup.elements.username;
const box = nameInput.parentElement;
const PASS_HINT = '8+ characters. Write it down, it can’t be reset.';
note(signup, 'password', PASS_HINT);
let timer, checkId = 0;

const mark = (state) => { box.className = `field ${state}`; };
nameInput.addEventListener('input', () => {
  clearTimeout(timer);
  const id = ++checkId;
  mark('');
  note(signup, 'username');
  const name = nameInput.value;
  if (!name) return;
  timer = setTimeout(async () => {
    try {
      const r = await fetch(`/api/name?username=${encodeURIComponent(name)}`);
      const data = await r.json();
      if (id !== checkId || !r.ok) return;
      if (data.problem) return note(signup, 'username', data.problem, true);
      mark(data.available ? 'free' : 'taken');
      note(signup, 'username', data.available ? 'This name is free.' : 'That name is taken. Try another one.', !data.available);
    } catch { /* the server checks again when the form is sent */ }
  }, 300);
});

// ---- Sending either form ----
for (const form of document.querySelectorAll('.auth form')) {
  form.elements.password.addEventListener('input', () => note(form, 'password', form === signup ? PASS_HINT : ''));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { username, password } = form.elements;
    if (!username.value) { note(form, 'username', 'Enter your username.', true); return username.focus(); }
    if (!password.value) { note(form, 'password', 'Enter your password.', true); return password.focus(); }
    const button = form.querySelector('.go');
    button.disabled = true;
    readySound();
    try {
      const r = await fetch(`/api/${form.dataset.action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.value, password: password.value }),
      });
      const data = await r.json();
      if (r.ok) {
        await tween(panel, [{}, { opacity: 0, transform: 'translateY(-40px) scale(.94)' }], 220, 'ease-in');
        return go('/home');
      }
      const field = data.field || 'password';
      clearTimeout(timer); checkId++;
      if (r.status === 409) mark('taken');
      note(form, field, data.error, true);
      if (form === signup) tenTun();
      shake(panel);
      form.elements[field].focus();
    } catch {
      note(form, 'password', 'Can’t reach the site. Check your connection and try again.', true);
    }
    button.disabled = false;
  });
}
