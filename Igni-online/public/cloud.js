// Only in the online version: passwords are turned into a key here, so they never leave this device
async function keyFor(username, password) {
  const enc = new TextEncoder(), hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const base = await crypto.subtle.importKey('raw', enc.encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(`drsn:${username.toLowerCase()}`), iterations: 600000 }, base, 256));
}
const plainFetch = window.fetch.bind(window);
window.fetch = async (path, options) => {
  if (path !== '/api/login' && path !== '/api/signup') return plainFetch(path, options);
  const { username, password } = JSON.parse(options.body);
  if (path === '/api/signup' && password.length < 8) return new Response(JSON.stringify({ error: 'Use at least 8 characters.', field: 'password' }), { status: 400 });
  return plainFetch(path, { ...options, body: JSON.stringify({ username, key: await keyFor(username, password) }) });
};

// ---- Extra buttons in Customize: bring in progress, delete the account ----
if ($('c-nick')) {
  const box = (title, about, fieldHtml, action, act) => {
    const pop = el('dialog', 'panel form-pop'), form = el('form'), note = el('p', 'note'), save = el('button', 'go', action), foot = el('div', 'form-foot'), cancel = el('button', '', 'Cancel'), field = el('div');
    form.noValidate = true;
    save.type = 'submit';
    field.innerHTML = fieldHtml;
    foot.append(cancel);
    form.append(el('h2', '', title), el('p', 'about', about), field, note, save, foot);
    pop.append(form);
    document.body.append(pop);
    cancel.addEventListener('click', () => closePop(pop));
    pop.addEventListener('cancel', (e) => { e.preventDefault(); closePop(pop); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      readySound();
      save.disabled = true;
      try { await act(field.firstElementChild.value, pop); } catch (err) { sayError(pop, err); }
      save.disabled = false;
    });
    return async () => { await shut($('customize')); field.firstElementChild.value = ''; say(pop); openPop(pop, field.firstElementChild); };
  };
  const bring = el('button', 'more', 'Bring in my progress'), gone = el('button', 'more danger', 'Delete my account');
  bring.addEventListener('click', box('Bring in your progress', 'In the try-out version, open Customize and click “Copy my progress”. Then paste it here.', '<textarea name="copy" rows="4" aria-label="Your copied progress"></textarea>', 'Bring it in', async (text) => {
    let data;
    try { data = JSON.parse(text.trim()); } catch { throw Object.assign(new Error('That isn’t a whole Igni copy. Copy it again and paste all of it.'), { fromSite: true }); }
    await ask('/api/import', data);
    location.reload();
  }));
  gone.addEventListener('click', box('Delete your account?', 'This deletes your notes, planner, grades and achievements for good. Nobody can bring them back. Enter your password to go on.', '<input name="password" type="password" autocomplete="current-password" aria-label="Password">', 'Delete everything', async (password) => {
    const me = await ask('/api/me');
    await ask('/api/account/delete', { key: await keyFor(me.username, password) });
    go('/', true);
  }));
  $('c-nick').after(bring, gone);
}
