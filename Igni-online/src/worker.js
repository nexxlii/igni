// Igni on Cloudflare: accounts and everything students save live in a D1 database, the AI is Workers AI.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import * as names from './names.js';
import * as checks from './checks.js';
import * as tasks from './ai-tasks.js';
import * as game from './game.js';
const { usernameProblem, nicknameProblem, cleanNickname, messageProblem } = names;
const { checkItem, checkTask, checkNotebook, checkPage, checkGrade, notesText, enoughNotes, quizPrompt, readQuiz, checkAnswer, gradePrompt, readGrade } = checks;
const { aiTask, gradesFor } = tasks;
const { newProfile, track, view, achievementsFor, checkStyle, cleanProfile, goodDay, grantAll } = game;
// The one account that can see every user and ban/remove people. Change this to make a different username the admin.
const ADMIN = 'test5';
const GRANT_VERSION = 4; // bump whenever cosmetics or achievements are added, so the admin re-grants
const isAdmin = (u) => !!u && (u.username.toLowerCase() === ADMIN || !!u.is_admin);
function deviceName(ua) { // a friendly "Chrome on Windows" from the sign-up user-agent
  if (!ua) return '';
  const os = /Windows/.test(ua) ? 'Windows' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Unknown OS';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'browser';
  return `${br} on ${os}`;
}
// Screen/timezone/language the browser reports at sign-up — extra signals to spot one person making many accounts
const fpOf = (f) => (f && typeof f === 'object') ? JSON.stringify({ screen: String(f.screen || '').slice(0, 20), tz: String(f.tz || '').slice(0, 60), lang: String(f.lang || '').slice(0, 25), platform: String(f.platform || '').slice(0, 40) }) : null;
const emailOk = (e) => typeof e === 'string' && e.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
// Plain text only: no tags, no control characters, no bidi-override tricks. For names, titles, chat and reviews.
const plainText = (s, max = 200) => String(s == null ? '' : s).replace(/<[^>]*>/g, '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/[\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
// ---- Server-side HTML sanitiser for note pages (authoritative — the browser's cleaner can be bypassed) ----
// Only these formatting tags survive. Everything else is parsed away by a real HTML parser, so no crafted
// markup, script, link or event handler can get through, however it's disguised.
const NOTE_TAGS = new Set(['b', 'i', 'u', 's', 'strong', 'em', 'span', 'font', 'br', 'div', 'p', 'ul', 'ol', 'li', 'blockquote', 'h1', 'h2', 'h3']);
const NOTE_DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'img', 'svg', 'math', 'form', 'input', 'button', 'textarea', 'select', 'option', 'video', 'audio', 'source', 'track', 'template', 'noscript', 'applet']);
const STYLE_OK = /^(color|background-color|font-family|font-size|font-weight|font-style|text-decoration|text-decoration-line|text-align)$/;
const safeStyle = (s) => (s || '').split(';').map((d) => d.trim()).filter(Boolean).filter((d) => {
  const i = d.indexOf(':'); if (i < 0) return false;
  const prop = d.slice(0, i).trim().toLowerCase(), val = d.slice(i + 1).trim().toLowerCase();
  return STYLE_OK.test(prop) && !/url\(|expression|javascript:|@import|[<>]/.test(val);
}).join('; ');
async function sanitizeNoteHtml(html) {
  if (typeof html !== 'string' || !html) return '';
  const rw = new HTMLRewriter().on('*', {
    element(el) {
      const t = el.tagName;
      if (NOTE_DROP.has(t)) { el.remove(); return; } // drop the element and everything inside it
      if (!NOTE_TAGS.has(t)) { el.removeAndKeepContent(); return; } // unknown tag (links included): keep the text, lose the tag
      for (const name of [...el.attributes].map((a) => a[0])) { // strip every attribute except a filtered style (and font's colour/face/size)
        if (t === 'font' && (name === 'color' || name === 'face' || name === 'size')) continue;
        if (name === 'style') { const s = safeStyle(el.getAttribute('style')); if (s) el.setAttribute('style', s); else el.removeAttribute('style'); continue; }
        el.removeAttribute(name);
      }
    },
    comments(c) { c.remove(); },
  });
  return (await rw.transform(new Response(html)).text()).slice(0, 60000);
}
// Send the 6-digit code. Uses Resend when RESEND_KEY is set; otherwise returns the code so the site still works before email is wired up.
async function sendCode(env, email, code) {
  if (!env.RESEND_KEY) return { delivered: false, code }; // bootstrap mode — no mail provider connected yet
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.MAIL_FROM || 'Igni <noreply@ignistudy.com>', to: [email], subject: `Your Igni code: ${code}`,
        text: `Your Igni verification code is ${code}. It expires in 15 minutes. If you didn't ask for this, you can ignore this email.` }),
    });
    return { delivered: r.ok };
  } catch { return { delivered: false }; }
}

const DAY = 24 * 60 * 60 * 1000, SESSION = 30 * DAY, MIN15 = 15 * 60 * 1000, MIN = 60 * 1000, ONLINE_MS = 90 * 1000;
// Values no honest client ever sends in one update — hitting one means the data was tampered with.
const CHEAT_CAP = { minutes: 60, focustime: 300, focus: 5, focuslong: 5 };
function cheatReason(raw) {
  for (const [k, val] of Object.entries(raw || {})) {
    const n = Number(val);
    if (Number.isFinite(n) && n > (CHEAT_CAP[k] ?? 20000)) return `${k} = ${Math.round(n)}`;
  }
  return null;
}
// Make two people friends both ways and clear any request between them.
async function befriend(v, a, b) {
  await v.db.batch([
    v.db.prepare('INSERT INTO friends (user_id, friend_id) VALUES (?, ?) ON CONFLICT DO NOTHING').bind(a, b),
    v.db.prepare('INSERT INTO friends (user_id, friend_id) VALUES (?, ?) ON CONFLICT DO NOTHING').bind(b, a),
    v.db.prepare('DELETE FROM friend_requests WHERE (from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)').bind(a, b),
  ]);
}
const LISTS = {
  timetable: { check: checkItem, max: 500, full: 'Your timetable is full. Delete something first.' },
  planner: { check: checkTask, max: 3000, full: 'Your planner is full. Delete something first.' },
  notebooks: { check: checkNotebook, max: 100, full: 'You have 100 notebooks. Delete one first.' },
  grades: { check: checkGrade, max: 1000, full: 'You have 1000 grades. Delete one first.' },
  pages: { check: checkPage, max: 1000, full: 'You have 1000 pages. Delete one first.' },
};

// ---------- Database: made the first time someone opens the site ----------
let ready;
const setUp = (db) => (ready ||= db.batch([
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, nickname TEXT, created_at INTEGER NOT NULL, banned INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS profiles (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, item TEXT NOT NULL, rev INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS hits (key TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS friends (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, friend_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, PRIMARY KEY (user_id, friend_id))`,
  `CREATE TABLE IF NOT EXISTS friend_requests (from_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at INTEGER NOT NULL, PRIMARY KEY (from_id, to_id))`,
  `CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, from_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, body TEXT NOT NULL, created_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS feedback (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, idx INTEGER NOT NULL, stars INTEGER, body TEXT, at INTEGER NOT NULL, PRIMARY KEY (user_id, kind, idx))`,
  `CREATE TABLE IF NOT EXISTS review_votes (review_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, voter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, vote INTEGER NOT NULL, PRIMARY KEY (review_user_id, voter_id))`,
  `CREATE TABLE IF NOT EXISTS banned_ips (ip TEXT PRIMARY KEY, at INTEGER NOT NULL, reason TEXT)`,
  ...Object.keys(LISTS).flatMap((name) => [
    `CREATE TABLE IF NOT EXISTS ${name} (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, item TEXT NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS ${name}_user ON ${name}(user_id)`]),
].map((s) => db.prepare(s)))
  .then(async (r) => { for (const c of ['banned INTEGER NOT NULL DEFAULT 0', 'last_seen INTEGER', 'activity TEXT', 'suspicious INTEGER NOT NULL DEFAULT 0', 'flag_reason TEXT', 'flag_at INTEGER', 'is_admin INTEGER NOT NULL DEFAULT 0', 'signup_ip TEXT', 'signup_ua TEXT', 'banned_at INTEGER', 'signup_fp TEXT', 'profile_backup TEXT', 'email TEXT', 'email_pending TEXT', 'email_code TEXT', 'email_code_at INTEGER', 'email_tries INTEGER NOT NULL DEFAULT 0', 'teams_seen INTEGER NOT NULL DEFAULT 0']) { try { await db.prepare(`ALTER TABLE users ADD COLUMN ${c}`).run(); } catch { /* already there */ } } try { await db.prepare('ALTER TABLE messages ADD COLUMN share TEXT').run(); } catch { /* already there */ } return r; })
  .catch((e) => { ready = undefined; throw e; }));

class Problem extends Error {
  constructor(status, message, field) { super(message); this.status = status; this.field = field; }
}
const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers } });
const ok = (body, headers) => json(200, body, headers);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const unpack = (r) => ({ ...JSON.parse(r.item), id: r.id });
const dayOf = (day) => (goodDay(day) ? day : new Date().toISOString().slice(0, 10));

async function readJson(req, max = 10_000) {
  if (!/^application\/json\b/.test(req.headers.get('content-type') || '')) throw new Problem(415, 'Send JSON.');
  if (Number(req.headers.get('content-length')) > max) throw new Problem(413, 'That is too much text.');
  const text = await req.text();
  if (text.length > max) throw new Problem(413, 'That is too much text.');
  let body;
  try { body = JSON.parse(text); } catch { /* handled below */ }
  if (!body || typeof body !== 'object') throw new Problem(400, 'Send JSON.');
  return body;
}

// ---------- Passwords ----------
// The browser stretches the password first (see cloud.js: 600,000 rounds), so the password itself never
// reaches this server. What arrives is salted and hashed once more before it's stored.
const isKey = (k) => typeof k === 'string' && /^[0-9a-f]{64}$/.test(k);
const seal = (key, salt = randomBytes(16).toString('hex')) => `${salt}:${sha(`${salt}:${key}`)}`;
const matches = (key, stored) => timingSafeEqual(Buffer.from(seal(key, stored.split(':')[0])), Buffer.from(stored));
const NOBODY = seal('nobody', '0'.repeat(32));
// Cloudflare Turnstile: a free bot check. Dormant until TURNSTILE_SECRET is set on the Worker, so signup
// keeps working before setup (rate limits still apply); once set, a signup without a valid token is refused.
async function verifyBot(v, token) {
  const secret = v.env.TURNSTILE_SECRET;
  if (!secret) return;
  if (typeof token !== 'string' || !token || token.length > 2048) throw new Problem(400, 'Please complete the “I’m not a robot” check and try again.', 'username');
  let out;
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({ secret, response: token, remoteip: v.ip }),
    });
    if (!r.ok) throw 0;
    out = await r.json();
  } catch { throw new Problem(503, 'Couldn’t run the robot check right now. Try again in a moment.', 'username'); }
  if (!out.success) throw new Problem(400, 'That check didn’t pass — please try again.', 'username');
}

// ---------- One request ----------
class Visit {
  constructor(req, env, url) { this.req = req; this.env = env; this.db = env.DB; this.url = url; this.ip = req.headers.get('cf-connecting-ip') || 'local'; }
  one(sql, ...args) { return this.db.prepare(sql).bind(...args).first(); }
  async all(sql, ...args) { return (await this.db.prepare(sql).bind(...args).all()).results; }
  run(sql, ...args) { return this.db.prepare(sql).bind(...args).run(); }

  token() { return /(?:^|;\s*)session=([a-f0-9]{64})(?:;|$)/.exec(this.req.headers.get('cookie') || '')?.[1]; }
  async who() {
    if (this._who !== undefined) return this._who; // memoised: the dispatcher's gate and the handler share one lookup
    const t = this.token();
    this._who = t ? await this.one('SELECT u.id, u.username, u.nickname, u.is_admin, u.email, u.teams_seen FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?', sha(t), Date.now()) : null;
    return this._who;
  }
  async mustBeIn() { const u = await this.who(); if (!u) throw new Problem(401, 'Log in first.'); return u; }
  async mustBeAdmin() { const u = await this.mustBeIn(); if (!isAdmin(u)) throw new Problem(403, 'Not allowed.'); return u; }
  async mustBeOwner() { const u = await this.mustBeIn(); if (u.username.toLowerCase() !== ADMIN) throw new Problem(403, 'Only the owner can do this.'); return u; } // granting/removing admin is owner-only, so a hijacked moderator account can't escalate
  async flagCheat(u, reason) { // mark the account suspicious for the admin, and sign them out everywhere
    await this.db.batch([
      this.db.prepare('UPDATE users SET suspicious = suspicious + 1, flag_reason = ?, flag_at = ? WHERE id = ?').bind(String(reason).slice(0, 120), Date.now(), u.id),
      this.db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
    ]);
  }
  cookie(value, age) { return { 'Set-Cookie': `session=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${this.url.protocol === 'https:' ? '; Secure' : ''}` }; }
  async startSession(id) {
    const t = randomBytes(32).toString('hex'), now = Date.now();
    await this.db.batch([this.db.prepare('INSERT INTO sessions VALUES (?, ?, ?)').bind(sha(t), id, now + SESSION), this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now), this.db.prepare('DELETE FROM hits WHERE until <= ?').bind(now)]);
    return this.cookie(t, SESSION / 1000);
  }
  async limit(key, max, time, message) {
    const now = Date.now();
    const r = await this.one(`INSERT INTO hits VALUES (?1, 1, ?2) ON CONFLICT(key) DO UPDATE SET n = CASE WHEN until <= ?3 THEN 1 ELSE n + 1 END, until = CASE WHEN until <= ?3 THEN ?2 ELSE until END RETURNING n`, key, now + time, now);
    if (r.n > max) throw new Problem(429, message);
  }
  async list(u, name) { return (await this.all(`SELECT id, item FROM ${name} WHERE user_id = ? ORDER BY id`, u.id)).map(unpack); }

  async profile(u) {
    const row = await this.one('SELECT item, rev FROM profiles WHERE user_id = ?', u.id);
    if (row) return { p: JSON.parse(row.item), rev: row.rev };
    const c = await this.one(`SELECT (SELECT count(*) FROM timetable WHERE user_id = ?1) AS class, (SELECT count(*) FROM notebooks WHERE user_id = ?1) AS book,
      (SELECT count(*) FROM planner WHERE user_id = ?1 AND json_extract(item, '$.done')) AS tick`, u.id);
    return { p: newProfile({ ...c }), rev: 0 };
  }
  // Several things can be counted at the same moment: if someone else was first, look again and redo it
  async changeProfile(u, change) {
    for (let i = 0; i < 6; i++) {
      const { p, rev } = await this.profile(u), result = change(p);
      const r = rev ? await this.run('UPDATE profiles SET item = ?, rev = rev + 1 WHERE user_id = ? AND rev = ?', JSON.stringify(p), u.id, rev)
        : await this.run('INSERT INTO profiles (user_id, item) VALUES (?, ?) ON CONFLICT DO NOTHING', u.id, JSON.stringify(p));
      if (r.meta.changes) return result;
    }
    throw new Problem(503, 'Igni is busy. Try again.');
  }

  // Everything the AI may need, read once, so it can be used like a normal function
  async lister(u) {
    const [timetable, planner, notebooks, grades, pages, { p }] = await Promise.all([...['timetable', 'planner', 'notebooks', 'grades', 'pages'].map((n) => this.list(u, n)), this.profile(u)]);
    const all = { timetable, planner, notebooks, grades, quizzes: p.quizzes || [] };
    return (name, id) => (name === 'pages' ? pages.filter((x) => x.notebook === id) : all[name]);
  }
  async ai(prompt, read, models) {
    let last;
    for (const model of models) {
      try {
        const r = await this.env.AI.run(model, { messages: [{ role: 'user', content: prompt }], max_tokens: 6000 });
        const text = replyOf(r), from = text.indexOf('{'), answer = from < 0 ? null : read(JSON.parse(text.slice(from, text.lastIndexOf('}') + 1)));
        if (answer) return answer;
        last = new Error('The answer had the wrong shape');
      } catch (e) {
        last = e;
        if (/neuron|daily free|4006|3036/i.test(e.message)) throw new Problem(429, 'The free AI is used up for today, for everyone on Igni. It’s back after midnight (UTC).');
      }
      console.error('AI:', model, last.message);
    }
    return null;
  }
}
const SMART = ['@cf/openai/gpt-oss-120b', '@cf/openai/gpt-oss-20b'], QUICK = ['@cf/openai/gpt-oss-20b', '@cf/openai/gpt-oss-120b'];
// Models wrap their answer in different ways
function replyOf(r) {
  if (typeof r === 'string') return r;
  const plain = r?.response ?? r?.output_text ?? r?.choices?.[0]?.message?.content;
  if (plain) return typeof plain === 'string' ? plain : JSON.stringify(plain);
  return (r?.output || []).filter((o) => o.type === 'message').flatMap((o) => o.content || []).map((c) => c.text || '').join('');
}

const api = {
  'GET /api/me': async (v) => { const u = await v.who(); return ok({ username: u?.username ?? null, nickname: u?.nickname ?? null, admin: isAdmin(u), email: u?.email ?? null }); },
  'GET /api/config': (v) => ok({ turnstile: v.env.TURNSTILE_SITEKEY || null }), // public: tells the sign-up page whether to show the bot check
  'GET /api/name': async (v) => {
    const name = v.url.searchParams.get('username'), problem = usernameProblem(name);
    return ok({ available: !problem && !await v.one('SELECT 1 AS x FROM users WHERE username = ?', name), problem });
  },
  'POST /api/signup': async (v) => {
    const body = await readJson(v.req), { username, key } = body;
    if (body.website) throw new Problem(400, 'Something went wrong. Refresh the page and try again.', 'username'); // honeypot: a real sign-up leaves this empty
    await v.limit(`signup-burst:${v.ip}`, 6, 2 * MIN, 'You’re signing up too fast. Wait a minute, then try again.'); // throttles rapid bot bursts (IP used only in-memory for rate limiting, never stored on the account)
    const dev = String(body.device || '').match(/^[a-f0-9]{32}$/) ? body.device : null;
    if (dev) await v.limit(`signup-dev:${dev}`, 1, DAY, 'You can make one account per day on this device. Try again tomorrow.'); // one new account per device per day
    await verifyBot(v, body.token); // Cloudflare Turnstile (only enforced once a secret is set)
    const problem = usernameProblem(username);
    if (problem) throw new Problem(400, problem, 'username');
    if (!isKey(key)) throw new Problem(400, 'Use at least 8 characters.', 'password');
    const taken = () => new Problem(409, 'That name is taken. Try another one.', 'username');
    if (await v.one('SELECT 1 AS x FROM users WHERE username = ?', username)) throw taken();
    await v.limit(`signup:${v.ip}`, 20, 4 * MIN15, 'Too many new accounts from here. Try again in an hour.');
    // Two people picking the same name at the same moment: the database lets only one in
    const ua = (v.req.headers.get('user-agent') || '').slice(0, 300), fp = fpOf(body.fp);
    const row = await v.one('INSERT INTO users (username, password_hash, created_at, signup_ip, signup_ua, signup_fp) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING RETURNING id', username, seal(key), Date.now(), '', ua, fp); // IP intentionally not stored
    if (!row) throw taken();
    return json(201, { username }, await v.startSession(row.id));
  },
  'POST /api/login': async (v) => {
    const { username, key, email } = await readJson(v.req), no = () => new Problem(401, 'That name and password don’t match.', 'password');
    if (typeof username !== 'string' || username.length > 20 || !isKey(key)) throw no();
    const wait = 'Too many tries. Wait 15 minutes, then try again.', mine = `login:${v.ip}:${username.toLowerCase()}`;
    await v.limit(`login:${v.ip}`, 200, MIN15, wait);
    await v.limit(mine, 10, MIN15, wait);
    const user = await v.one('SELECT id, username, password_hash, banned, email FROM users WHERE username = ?', username);
    if (!matches(key, user ? user.password_hash : NOBODY) || !user) throw no();
    if (user.email && String(email || '').trim().toLowerCase() !== user.email) throw new Problem(401, 'Enter the email linked to this account.', 'email'); // once an email is linked, it's part of the login
    if (user.banned) throw new Problem(403, 'This account has been banned.');
    await v.run('DELETE FROM hits WHERE key = ?', mine);
    return ok({ username: user.username }, await v.startSession(user.id));
  },
  'POST /api/logout': async (v) => {
    const t = v.token();
    if (t) await v.run('DELETE FROM sessions WHERE token_hash = ?', sha(t));
    return ok({}, v.cookie('', 0));
  },
  // Start linking an email: store a code and send it. The email isn't bound to the account until it's verified.
  'POST /api/email/start': async (v) => {
    const u = await v.mustBeIn();
    const email = String((await readJson(v.req)).email || '').trim().toLowerCase();
    if (!emailOk(email)) throw new Problem(400, 'Enter a valid email address.', 'email');
    await v.limit(`email-start:${u.id}`, 5, MIN15, 'Too many tries. Wait 15 minutes, then try again.');
    if (await v.one('SELECT 1 AS x FROM users WHERE email = ? AND id != ?', email, u.id)) throw new Problem(409, 'That email is already linked to another account.', 'email');
    const code = String(Math.floor(100000 + Math.random() * 900000)); // 6 digits
    await v.run('UPDATE users SET email_pending = ?, email_code = ?, email_code_at = ?, email_tries = 0 WHERE id = ?', email, sha(code), Date.now(), u.id);
    const sent = await sendCode(v.env, email, code);
    return ok({ email, delivered: sent.delivered, devCode: sent.delivered ? undefined : sent.code }); // devCode only while no mail provider is set up
  },
  // Finish linking: check the code, then the email becomes part of the account (and the login).
  'POST /api/email/verify': async (v) => {
    const u = await v.mustBeIn();
    const code = String((await readJson(v.req)).code || '').trim();
    const row = await v.one('SELECT email_pending, email_code, email_code_at, email_tries FROM users WHERE id = ?', u.id);
    if (!row || !row.email_pending) throw new Problem(400, 'Start by entering your email first.', 'code');
    if (Date.now() - (row.email_code_at || 0) > 15 * MIN) throw new Problem(400, 'That code has expired. Send a new one.', 'code');
    if ((row.email_tries || 0) >= 6) throw new Problem(429, 'Too many wrong codes. Send a new one.', 'code');
    if (sha(code) !== row.email_code) { await v.run('UPDATE users SET email_tries = email_tries + 1 WHERE id = ?', u.id); throw new Problem(400, 'That code isn’t right. Check your email and try again.', 'code'); }
    await v.run('UPDATE users SET email = ?, email_pending = NULL, email_code = NULL, email_code_at = NULL, email_tries = 0 WHERE id = ?', row.email_pending, u.id);
    return ok({ email: row.email_pending });
  },
  'POST /api/nickname': async (v) => {
    const u = await v.mustBeIn(), clean = cleanNickname((await readJson(v.req)).nickname), problem = clean === u.username ? null : nicknameProblem(clean);
    if (problem) throw new Problem(400, problem, 'nickname');
    await v.run('UPDATE users SET nickname = ? WHERE id = ?', clean, u.id);
    return ok({ nickname: clean });
  },
  // Deletes the account with everything in it
  'POST /api/account/delete': async (v) => {
    const u = await v.mustBeIn(), { key } = await readJson(v.req);
    await v.limit(`delete:${u.id}`, 10, MIN15, 'Too many tries. Wait 15 minutes, then try again.');
    const row = await v.one('SELECT password_hash FROM users WHERE id = ?', u.id);
    if (!isKey(key) || !matches(key, row.password_hash)) throw new Problem(401, 'That password isn’t right.', 'password');
    await v.db.batch([...Object.keys(LISTS), 'profiles', 'sessions'].map((t) => v.db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(u.id))
      .concat(v.db.prepare('DELETE FROM friends WHERE user_id = ? OR friend_id = ?').bind(u.id, u.id), v.db.prepare('DELETE FROM friend_requests WHERE from_id = ? OR to_id = ?').bind(u.id, u.id), v.db.prepare('DELETE FROM messages WHERE from_id = ? OR to_id = ?').bind(u.id, u.id), v.db.prepare('DELETE FROM users WHERE id = ?').bind(u.id)));
    return ok({}, v.cookie('', 0));
  },

  'GET /api/profile': async (v) => {
    const u = await v.mustBeIn();
    if (isAdmin(u)) { const { p } = await v.profile(u); if (p.maxed !== GRANT_VERSION) await v.changeProfile(u, (pp) => { grantAll(pp); pp.maxed = GRANT_VERSION; }); } // admin always has everything; bump GRANT_VERSION when the catalogue grows
    return ok(view((await v.profile(u)).p, dayOf(v.url.searchParams.get('day')), true));
  },
  'GET /api/achievements': async (v) => { const u = await v.mustBeIn(); return ok({ achievements: achievementsFor((await v.profile(u)).p) }); },
  'GET /api/leaderboard': async (v) => {
    const u = await v.who();
    const day = dayOf(null);
    const rows = await v.all('SELECT u.id, u.nickname, u.username, p.item FROM profiles p JOIN users u ON u.id = p.user_id LIMIT 500');
    const out = [];
    for (const r of rows) {
      let p; try { p = JSON.parse(r.item); } catch { continue; }
      let s; try { s = view(p, day, true); } catch { continue; }
      out.push({ name: r.nickname || r.username, embers: s.embers, mins: s.mins, level: s.level, avatar: s.avatar, username: r.username, you: !!u && u.id === r.id });
    }
    return ok({ rows: out });
  },
  'GET /api/friends': async (v) => {
    const u = await v.mustBeIn();
    const day = dayOf(null), now = Date.now();
    const rows = await v.all('SELECT u.id, u.nickname, u.username, u.last_seen, u.activity, p.item FROM friends f JOIN users u ON u.id = f.friend_id LEFT JOIN profiles p ON p.user_id = u.id WHERE f.user_id = ? ORDER BY u.username', u.id);
    const friends = rows.map((r) => {
      let s = { embers: 0, mins: 0, level: 1 };
      if (r.item) { try { s = view(JSON.parse(r.item), day, true); } catch { /* keep zeros */ } }
      const online = !!r.last_seen && now - r.last_seen < ONLINE_MS;
      return { name: r.nickname || r.username, username: r.username, embers: s.embers, mins: s.mins, level: s.level, avatar: s.avatar, online, activity: online ? (r.activity || 'Online') : null };
    });
    const pending = (await v.one('SELECT count(*) AS n FROM friend_requests WHERE to_id = ?', u.id)).n;
    return ok({ friends, pending });
  },
  'GET /api/friends/requests': async (v) => {
    const u = await v.mustBeIn();
    const incoming = (await v.all('SELECT u.username, u.nickname FROM friend_requests r JOIN users u ON u.id = r.from_id WHERE r.to_id = ? ORDER BY r.created_at DESC', u.id)).map((r) => ({ username: r.username, name: r.nickname || r.username }));
    const outgoing = (await v.all('SELECT u.username, u.nickname FROM friend_requests r JOIN users u ON u.id = r.to_id WHERE r.from_id = ? ORDER BY r.created_at DESC', u.id)).map((r) => ({ username: r.username, name: r.nickname || r.username }));
    return ok({ incoming, outgoing });
  },
  'POST /api/friends/add': async (v) => {
    const u = await v.mustBeIn(), { username } = await readJson(v.req);
    const name = (username || '').trim();
    const other = name && await v.one('SELECT id, username, nickname FROM users WHERE username = ?', name);
    if (!other) throw new Problem(404, 'No player with that name. Check the spelling.');
    if (other.id === u.id) throw new Problem(400, 'That’s you!');
    const label = other.nickname || other.username;
    if (await v.one('SELECT 1 AS x FROM friends WHERE user_id = ? AND friend_id = ?', u.id, other.id)) throw new Problem(409, `${label} is already your friend.`);
    if (await v.one('SELECT 1 AS x FROM friend_requests WHERE from_id = ? AND to_id = ?', other.id, u.id)) { await befriend(v, u.id, other.id); return ok({ name: label, accepted: true }); }
    if (await v.one('SELECT 1 AS x FROM friend_requests WHERE from_id = ? AND to_id = ?', u.id, other.id)) throw new Problem(409, `You already asked ${label}.`);
    await v.run('INSERT INTO friend_requests (from_id, to_id, created_at) VALUES (?, ?, ?)', u.id, other.id, Date.now());
    return ok({ name: label, requested: true });
  },
  'POST /api/friends/accept': async (v) => {
    const u = await v.mustBeIn(), { username } = await readJson(v.req);
    const other = await v.one('SELECT id, username, nickname FROM users WHERE username = ?', (username || '').trim());
    if (!other) throw new Problem(404, 'No such user.');
    if (!await v.one('SELECT 1 AS x FROM friend_requests WHERE from_id = ? AND to_id = ?', other.id, u.id)) throw new Problem(404, 'That request is gone.');
    await befriend(v, u.id, other.id);
    return ok({ name: other.nickname || other.username });
  },
  'POST /api/friends/decline': async (v) => { // decline an incoming one, or cancel one you sent
    const u = await v.mustBeIn(), { username } = await readJson(v.req);
    const other = await v.one('SELECT id FROM users WHERE username = ?', (username || '').trim());
    if (other) await v.run('DELETE FROM friend_requests WHERE (from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)', u.id, other.id);
    return ok({});
  },
  'POST /api/friends/remove': async (v) => {
    const u = await v.mustBeIn(), { username } = await readJson(v.req);
    const other = await v.one('SELECT id FROM users WHERE username = ?', (username || '').trim());
    if (other) await v.run('DELETE FROM friends WHERE (user_id = ?1 AND friend_id = ?2) OR (user_id = ?2 AND friend_id = ?1)', u.id, other.id);
    return ok({});
  },
  'POST /api/ping': async (v) => { // heartbeat: who's online and what they're doing
    const u = await v.mustBeIn(), { where } = await readJson(v.req, 2_000);
    await v.run('UPDATE users SET last_seen = ?, activity = ? WHERE id = ?', Date.now(), typeof where === 'string' ? where.slice(0, 40) : null, u.id);
    return ok({});
  },
  // ---- Admin (only the account named by ADMIN below) ----
  'GET /api/admin/users': async (v) => {
    await v.mustBeAdmin();
    const day = dayOf(null), now = Date.now();
    const rows = await v.all('SELECT u.username, u.nickname, u.banned, u.banned_at, u.created_at, u.last_seen, u.activity, u.suspicious, u.flag_reason, u.is_admin, u.signup_ip, u.signup_ua, u.signup_fp, u.email, p.item FROM users u LEFT JOIN profiles p ON p.user_id = u.id ORDER BY u.suspicious DESC, (u.last_seen IS NULL), u.last_seen DESC');
    const users = rows.map((r) => {
      let s = { embers: 0, mins: 0, level: 1 };
      if (r.item) { try { s = view(JSON.parse(r.item), day, true); } catch { /* keep zeros */ } }
      const online = !!r.last_seen && now - r.last_seen < ONLINE_MS;
      let fp = null; if (r.signup_fp) { try { fp = JSON.parse(r.signup_fp); } catch { /* ignore */ } }
      return { username: r.username, nickname: r.nickname || '', embers: s.embers, mins: s.mins, level: s.level, banned: !!r.banned, bannedAt: r.banned_at || null, admin: r.username.toLowerCase() === ADMIN || !!r.is_admin, owner: r.username.toLowerCase() === ADMIN, joined: r.created_at, online, activity: online ? (r.activity || 'Online') : null, lastSeen: r.last_seen || null, suspicious: r.suspicious || 0, flagReason: r.flag_reason || null, device: deviceName(r.signup_ua), ua: r.signup_ua || '', fp, email: r.email || null };
    });
    return ok({ users });
  },
  'POST /api/admin/grant': async (v) => {
    await v.mustBeOwner();
    const { username, admin } = await readJson(v.req), name = (username || '').trim();
    if (name.toLowerCase() === ADMIN) throw new Problem(400, 'That’s the owner account — it already has everything.');
    const other = await v.one('SELECT id, is_admin FROM users WHERE username = ?', name);
    if (!other) throw new Problem(404, 'No user with that name.');
    if (admin) {
      // promoting: snapshot their real progress first (so removing admin later puts it back), then they get everything to test with
      if (!other.is_admin) { const cur = await v.one('SELECT item FROM profiles WHERE user_id = ?', other.id); await v.run('UPDATE users SET is_admin = 1, profile_backup = ? WHERE id = ?', cur ? cur.item : '', other.id); }
    } else {
      // removing: restore the progress they had before they were made admin (empty backup / none → clean slate from their real content)
      await v.run('UPDATE users SET is_admin = 0 WHERE id = ?', other.id);
      const row = await v.one('SELECT profile_backup FROM users WHERE id = ?', other.id);
      if (row && row.profile_backup) await v.run('UPDATE profiles SET item = ?, rev = rev + 1 WHERE user_id = ?', row.profile_backup, other.id);
      else await v.run('DELETE FROM profiles WHERE user_id = ?', other.id); // no snapshot → regenerate a fresh profile from their timetable/notebooks
      await v.run('UPDATE users SET profile_backup = NULL WHERE id = ?', other.id);
    }
    return ok({ username: name, admin: !!admin });
  },
  'POST /api/admin/unflag': async (v) => {
    await v.mustBeAdmin();
    const { username } = await readJson(v.req);
    await v.run('UPDATE users SET suspicious = 0, flag_reason = NULL, flag_at = NULL WHERE username = ?', (username || '').trim());
    return ok({});
  },
  'POST /api/admin/flag': async (v) => {
    await v.mustBeAdmin();
    const { username, reason } = await readJson(v.req), name = (username || '').trim();
    if (name.toLowerCase() === ADMIN) throw new Problem(400, 'You can’t flag the owner account.');
    const r = await v.run('UPDATE users SET suspicious = suspicious + 1, flag_reason = ?, flag_at = ? WHERE username = ?', String(reason || 'Flagged by admin').slice(0, 120), Date.now(), name);
    if (!r.meta.changes) throw new Problem(404, 'No user with that name.');
    return ok({});
  },
  'POST /api/admin/ban': async (v) => {
    await v.mustBeAdmin();
    const { username, banned } = await readJson(v.req), name = (username || '').trim();
    if (name.toLowerCase() === ADMIN) throw new Problem(400, 'You can’t ban the admin account.');
    await v.run('UPDATE users SET banned = ?, banned_at = ? WHERE username = ?', banned ? 1 : 0, banned ? Date.now() : null, name);
    if (banned) await v.run('DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = ?)', name); // kick them out now
    return ok({});
  },
  'POST /api/admin/delete': async (v) => {
    await v.mustBeAdmin();
    const { username } = await readJson(v.req), name = (username || '').trim();
    if (name.toLowerCase() === ADMIN) throw new Problem(400, 'You can’t delete the admin account here.');
    const row = await v.one('SELECT id FROM users WHERE username = ?', name);
    if (!row) throw new Problem(404, 'No such user.');
    await v.db.batch([...Object.keys(LISTS), 'profiles', 'sessions'].map((t) => v.db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(row.id))
      .concat(v.db.prepare('DELETE FROM friends WHERE user_id = ? OR friend_id = ?').bind(row.id, row.id), v.db.prepare('DELETE FROM friend_requests WHERE from_id = ? OR to_id = ?').bind(row.id, row.id), v.db.prepare('DELETE FROM users WHERE id = ?').bind(row.id)));
    return ok({});
  },
  'GET /api/admin/feedback': async (v) => {
    await v.mustBeAdmin();
    const rows = await v.all("SELECT f.kind, f.idx, f.stars, f.body, f.at, u.username, u.nickname FROM feedback f JOIN users u ON u.id = f.user_id WHERE f.kind = 'review' OR (f.body IS NOT NULL AND f.body != '') ORDER BY f.at DESC LIMIT 500");
    return ok({ items: rows.map((r) => ({ kind: r.kind, idx: r.idx, stars: r.stars, body: r.body || '', at: r.at, name: r.nickname || r.username, username: r.username })) });
  },
  'POST /api/admin/feedback/delete': async (v) => {
    await v.mustBeAdmin();
    const { username, kind, idx } = await readJson(v.req);
    const other = await v.one('SELECT id FROM users WHERE username = ?', (username || '').trim());
    if (!other) throw new Problem(404, 'No such user.');
    await v.run('DELETE FROM feedback WHERE user_id = ? AND kind = ? AND idx = ?', other.id, kind === 'review' ? 'review' : 'suggestion', Math.max(0, Math.min(2, Math.round(Number(idx) || 0))));
    return ok({});
  },
  'POST /api/track': async (v) => {
    const u = await v.mustBeIn(), { counts, day, quiz } = await readJson(v.req, 20_000);
    const raw = counts && typeof counts === 'object' ? counts : {};
    const bad = cheatReason(raw); // obviously forged numbers → flag + sign out
    if (bad) { await v.flagCheat(u, bad); throw new Problem(401, 'Something looked off, so you’ve been signed out.'); }
    await v.limit(`track:${u.id}`, 1500, DAY, 'That’s a lot of updates for one day.'); // blocks mass grinding
    const now = Date.now();
    return ok({ news: await v.changeProfile(u, (p) => {
      const since = Math.ceil(p.clockAt ? (now - p.clockAt) / 60000 : 1); // real minutes since the last update
      p.clockAt = now;
      const safe = {};
      for (const [k, v0] of Object.entries(raw)) {
        let n = Number(v0);
        if (!Number.isFinite(n)) continue;
        if (k === 'minutes') n = Math.min(n, since + 2);     // study time can't outrun the clock
        else if (k === 'focustime') n = Math.min(n, 180);    // at most one long block per update
        else if (k === 'focus' || k === 'focuslong') n = Math.min(n, 2);
        else n = Math.min(n, 2000);                          // nothing else jumps by a crazy amount at once
        safe[k] = n;
      }
      return track(p, safe, dayOf(day), true, quiz);
    }) });
  },
  'POST /api/style': async (v) => {
    const u = await v.mustBeIn(), { style } = await readJson(v.req);
    return ok({ style: await v.changeProfile(u, (p) => (p.style = checkStyle(style, p))) });
  },
  'POST /api/avatar': async (v) => {
    const u = await v.mustBeIn(), { avatar } = await readJson(v.req);
    const n = Math.max(0, Math.min(24, Math.round(Number(avatar) || 0)));
    await v.changeProfile(u, (p) => { p.avatar = n; });
    return ok({ avatar: n });
  },
  'POST /api/featured': async (v) => { // show off one achievement you've earned, by your name
    const u = await v.mustBeIn(), { id, title } = await readJson(v.req);
    await v.changeProfile(u, (p) => { p.featured = id && p.got && p.got[id] ? { id: String(id).slice(0, 60), title: String(title || '').slice(0, 60) } : null; });
    return ok({});
  },
  'POST /api/player': async (v) => { // the public card shown when you tap someone on the leaderboard
    await v.mustBeIn();
    const { username } = await readJson(v.req), other = await v.one('SELECT id, username, nickname FROM users WHERE username = ?', (username || '').trim());
    if (!other) throw new Problem(404, 'No such player.');
    const row = await v.one('SELECT item FROM profiles WHERE user_id = ?', other.id);
    let s = { embers: 0, mins: 0, level: 1, avatar: 0, featured: null };
    if (row) { try { s = view(JSON.parse(row.item), dayOf(null), true); } catch { /* keep defaults */ } }
    const books = (await v.one('SELECT count(*) AS n FROM notebooks WHERE user_id = ?', other.id)).n;
    return ok({ name: other.nickname || other.username, username: other.username, embers: s.embers, mins: s.mins, level: s.level, avatar: s.avatar, featured: s.featured, notebooks: books, style: s.style });
  },

  // ---- Teams: chat with friends you've added (moderated) ----
  // Badge counts for the dock: pending friend requests, and messages that arrived since Teams was last opened.
  'GET /api/alerts': async (v) => {
    const u = await v.who(); if (!u) return ok({ requests: 0, unread: 0 });
    const requests = (await v.one('SELECT count(*) AS n FROM friend_requests WHERE to_id = ?', u.id)).n;
    const unread = (await v.one('SELECT count(*) AS n FROM messages WHERE to_id = ? AND created_at > ?', u.id, u.teams_seen || 0)).n;
    return ok({ requests, unread });
  },
  'GET /api/teams': async (v) => {
    const u = await v.mustBeIn();
    const other = await v.one('SELECT id, nickname, username FROM users WHERE username = ?', (v.url.searchParams.get('with') || '').trim());
    if (!other) throw new Problem(404, 'No such player.');
    if (!(await v.one('SELECT 1 AS x FROM friends WHERE user_id = ? AND friend_id = ?', u.id, other.id))) throw new Problem(403, 'You can only chat with friends.');
    await v.run('UPDATE users SET teams_seen = ? WHERE id = ?', Date.now(), u.id); // opening a chat clears the unread badge
    const rows = await v.all('SELECT from_id, body, share, created_at FROM messages WHERE (from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1) ORDER BY id DESC LIMIT 80', u.id, other.id);
    return ok({ name: other.nickname || other.username, username: other.username, messages: rows.reverse().map((r) => ({ mine: r.from_id === u.id, body: r.body, share: r.share ? JSON.parse(r.share) : null, at: r.created_at })) });
  },
  'POST /api/teams/send': async (v) => {
    const u = await v.mustBeIn(), { to, text } = await readJson(v.req);
    const problem = messageProblem(text);
    if (problem) throw new Problem(400, problem, 'message');
    const other = await v.one('SELECT id FROM users WHERE username = ?', (to || '').trim());
    if (!other) throw new Problem(404, 'No such player.');
    if (!(await v.one('SELECT 1 AS x FROM friends WHERE user_id = ? AND friend_id = ?', u.id, other.id))) throw new Problem(403, 'You can only chat with friends.');
    await v.limit(`chat:${v.ip}`, 150, MIN15, 'You’re sending messages too fast. Take a breather.');
    await v.run('INSERT INTO messages (from_id, to_id, body, created_at) VALUES (?, ?, ?, ?)', u.id, other.id, plainText(text, 2000), Date.now());
    return ok({ sent: true });
  },
  'POST /api/teams/share': async (v) => {
    const u = await v.mustBeIn(), { to, share } = await readJson(v.req, 220_000);
    const other = await v.one('SELECT id FROM users WHERE username = ?', (to || '').trim());
    if (!other) throw new Problem(404, 'No such player.');
    if (!(await v.one('SELECT 1 AS x FROM friends WHERE user_id = ? AND friend_id = ?', u.id, other.id))) throw new Problem(403, 'You can only chat with friends.');
    if (!share || typeof share !== 'object' || !Array.isArray(share.pages) || !share.pages.length) throw new Problem(400, 'Nothing to share.');
    const name = String(share.name || 'Shared notebook').slice(0, 60);
    const nameBad = messageProblem(name);
    if (nameBad && nameBad !== 'Write something first.') throw new Problem(400, nameBad, 'share');
    const pages = await Promise.all(share.pages.slice(0, 30).map(async (p) => ({ title: plainText(p.title, 120), body: await sanitizeNoteHtml(String(p.body || '').slice(0, 20000)) })));
    const payload = JSON.stringify({ name, sticker: String(share.sticker || '').slice(0, 20), pages });
    if (payload.length > 190_000) throw new Problem(400, 'That notebook is too big to send.');
    await v.limit(`chat:${v.ip}`, 150, MIN15, 'You’re sending things too fast. Take a breather.');
    await v.run('INSERT INTO messages (from_id, to_id, body, share, created_at) VALUES (?, ?, ?, ?, ?)', u.id, other.id, '', payload, Date.now());
    return ok({ sent: true });
  },

  // ---- Reviews & suggestions: one review (1–5 stars) and up to three suggestions per person, all editable ----
  'GET /api/feedback': async (v) => {
    const u = await v.mustBeIn();
    const rows = await v.all('SELECT kind, idx, stars, body FROM feedback WHERE user_id = ?', u.id);
    const review = rows.find((r) => r.kind === 'review');
    const suggestions = [0, 1, 2].map((i) => (rows.find((r) => r.kind === 'suggestion' && r.idx === i) || {}).body || '');
    return ok({ review: review ? { stars: review.stars, body: review.body || '' } : null, suggestions });
  },
  'GET /api/reviews': async (v) => {
    const u = await v.mustBeIn();
    const rows = await v.all(`SELECT f.user_id, us.username, us.nickname, f.stars, f.body, f.at,
      (SELECT COUNT(*) FROM review_votes rv WHERE rv.review_user_id = f.user_id AND rv.vote = 1) AS likes,
      (SELECT COUNT(*) FROM review_votes rv WHERE rv.review_user_id = f.user_id AND rv.vote = -1) AS dislikes,
      (SELECT vote FROM review_votes rv WHERE rv.review_user_id = f.user_id AND rv.voter_id = ?1) AS myvote
      FROM feedback f JOIN users us ON us.id = f.user_id
      WHERE f.kind = 'review' AND us.banned = 0 AND (f.body IS NOT NULL AND f.body != '')
      ORDER BY (likes - dislikes) DESC, f.at DESC LIMIT 100`, u.id);
    return ok({ reviews: rows.map((r) => ({ username: r.username, name: r.nickname || r.username, stars: r.stars, body: r.body || '', likes: r.likes, dislikes: r.dislikes, myVote: r.myvote || 0, mine: r.user_id === u.id })) });
  },
  'POST /api/review/vote': async (v) => {
    const u = await v.mustBeIn(), { username, vote } = await readJson(v.req);
    const author = await v.one('SELECT id FROM users WHERE username = ?', (username || '').trim());
    if (!author) throw new Problem(404, 'No such review.');
    if (author.id === u.id) throw new Problem(400, 'You can’t vote on your own review.');
    const vv = vote === 1 ? 1 : vote === -1 ? -1 : 0;
    await v.limit(`vote:${u.id}`, 200, MIN15, 'Slow down a little.');
    if (!vv) await v.run('DELETE FROM review_votes WHERE review_user_id = ? AND voter_id = ?', author.id, u.id);
    else await v.run('INSERT INTO review_votes (review_user_id, voter_id, vote) VALUES (?, ?, ?) ON CONFLICT(review_user_id, voter_id) DO UPDATE SET vote = excluded.vote', author.id, u.id, vv);
    const likes = (await v.one('SELECT COUNT(*) AS n FROM review_votes WHERE review_user_id = ? AND vote = 1', author.id)).n;
    const dislikes = (await v.one('SELECT COUNT(*) AS n FROM review_votes WHERE review_user_id = ? AND vote = -1', author.id)).n;
    return ok({ likes, dislikes, myVote: vv });
  },
  'POST /api/review': async (v) => {
    const u = await v.mustBeIn(), { stars, body } = await readJson(v.req);
    const s = Math.max(1, Math.min(5, Math.round(Number(stars) || 0)));
    const text = plainText(body, 500);
    if (text) { const problem = messageProblem(text); if (problem) throw new Problem(400, problem, 'review'); }
    await v.limit(`fb:${u.id}`, 60, DAY, 'That’s a lot of edits for one day. Come back tomorrow.');
    await v.run('INSERT INTO feedback (user_id, kind, idx, stars, body, at) VALUES (?, ?, 0, ?, ?, ?) ON CONFLICT(user_id, kind, idx) DO UPDATE SET stars = excluded.stars, body = excluded.body, at = excluded.at', u.id, 'review', s, text, Date.now());
    return ok({ stars: s, body: text });
  },
  'POST /api/suggestion': async (v) => {
    const u = await v.mustBeIn(), { idx, body } = await readJson(v.req);
    const i = Math.max(0, Math.min(2, Math.round(Number(idx) || 0)));
    const text = plainText(body, 300);
    await v.limit(`fb:${u.id}`, 60, DAY, 'That’s a lot of edits for one day. Come back tomorrow.');
    if (!text) { await v.run('DELETE FROM feedback WHERE user_id = ? AND kind = ? AND idx = ?', u.id, 'suggestion', i); return ok({ idx: i, body: '' }); }
    const problem = messageProblem(text);
    if (problem) throw new Problem(400, problem, 'suggestion');
    await v.run('INSERT INTO feedback (user_id, kind, idx, stars, body, at) VALUES (?, ?, ?, 0, ?, ?) ON CONFLICT(user_id, kind, idx) DO UPDATE SET body = excluded.body, at = excluded.at', u.id, 'suggestion', i, text, Date.now());
    return ok({ idx: i, body: text });
  },

  'POST /api/quiz': async (v) => {
    const u = await v.mustBeIn(), { notebook, level } = await readJson(v.req), get = await v.lister(u);
    const text = notesText(get('pages', notebook)).slice(0, 30000);
    if (!enoughNotes(text)) throw new Problem(400, 'There isn’t enough in this notebook yet. Write a few more sentences first.');
    await v.limit(`quiz:${u.id}`, 10, DAY, 'That was your 10th quiz today. Come back tomorrow.');
    const questions = await v.ai(quizPrompt(text, level, gradesFor(get('notebooks').find((b) => b.id === notebook)?.name || '', get('grades'))), readQuiz, SMART);
    if (!questions) throw new Problem(502, 'The quiz didn’t come through. Try again.');
    return ok({ questions });
  },
  'POST /api/grade': async (v) => {
    const u = await v.mustBeIn(), { item, error } = checkAnswer(await readJson(v.req, 30_000));
    if (error) throw new Problem(400, error);
    await v.limit(`grade:${u.id}`, 60, DAY, 'That’s a lot of answers for one day. Come back tomorrow.');
    const grade = await v.ai(gradePrompt(item), readGrade, SMART);
    if (!grade) throw new Problem(502, 'Your answer couldn’t be marked. Try again.');
    return ok(grade);
  },
  'POST /api/ai': async (v) => {
    const u = await v.mustBeIn(), body = await readJson(v.req, 60_000);
    const { prompt, read, error } = aiTask(body, await v.lister(u), dayOf(body.day), 16000);
    if (error) throw new Problem(400, error);
    await v.limit(`ai:${u.id}`, 50, DAY, 'You’ve asked me 50 things today. Come back tomorrow.');
    const answer = await v.ai(prompt, read, body.task === 'check' ? SMART : QUICK);
    if (!answer) throw new Problem(502, 'That didn’t come through. Try again.');
    return ok(answer);
  },

  // Brings in what someone copied from the try-out version
  'POST /api/import': async (v) => {
    const u = await v.mustBeIn(), d = await readJson(v.req, 4_000_000);
    if (d.drsn !== 1) throw new Problem(400, 'That isn’t an Igni copy. Copy it again from the try-out version.');
    await v.limit(`import:${u.id}`, 5, DAY, 'You already did this 5 times today.');
    const now = Object.fromEntries(await Promise.all(Object.keys(LISTS).map(async (n) => [n, (await v.one(`SELECT count(*) AS n FROM ${n} WHERE user_id = ?`, u.id)).n])));
    const tidy = (name, list) => (Array.isArray(list) ? list : []).map((x) => ({ old: x?.id, item: LISTS[name].check(x).item })).filter((x) => x.item).slice(0, LISTS[name].max - now[name]);
    const put = async (name, items) => { // in pieces, as the database takes at most 2 MB at once
      for (let i = 0; i < items.length;) {
        const part = [];
        for (let size = 0; i < items.length && (size < 500_000 || !part.length); i++) { size += JSON.stringify(items[i]).length; part.push(items[i]); }
        await v.run(`INSERT INTO ${name} (user_id, item) SELECT ?, value FROM json_each(?)`, u.id, JSON.stringify(part));
      }
    };
    for (const name of ['timetable', 'planner', 'grades']) await put(name, tidy(name, d[name]).map((x) => x.item));
    const books = tidy('notebooks', d.notebooks), mark = randomBytes(8).toString('hex');
    await put('notebooks', books.map((b, i) => ({ ...b.item, from: `${mark}:${i}` })));
    const ids = new Map((await v.all(`SELECT id, json_extract(item, '$.from') AS f FROM notebooks WHERE user_id = ? AND json_extract(item, '$.from') LIKE ?`, u.id, `${mark}:%`)).map((r) => [books[Number(r.f.split(':')[1])].old, r.id]));
    const pages = tidy('pages', d.pages).filter((x) => ids.has(x.item.notebook)).map((x) => ({ ...x.item, notebook: ids.get(x.item.notebook) }));
    await put('pages', pages);
    // Content only — never trust self-reported embers, level or stats from the copy, or anyone could paste themselves to the top.
    return ok({ notebooks: ids.size, pages: pages.length });
  },
};

// Read, save and delete. Every query also matches the owner, so nobody can see or change someone else's things.
for (const [name, { check, max, full }] of Object.entries(LISTS)) {
  api[`GET /api/${name}`] = async (v) => {
    const u = await v.mustBeIn();
    if (name === 'pages') return ok({ items: (await v.all(`SELECT id, item FROM pages WHERE user_id = ? AND json_extract(item, '$.notebook') = ? ORDER BY id`, u.id, Number(v.url.searchParams.get('notebook')) || 0)).map(unpack) });
    const items = await v.list(u, name);
    if (name === 'notebooks') {
      const n = new Map((await v.all(`SELECT json_extract(item, '$.notebook') AS b, count(*) AS n FROM pages WHERE user_id = ? GROUP BY 1`, u.id)).map((r) => [r.b, r.n]));
      for (const b of items) b.pages = n.get(b.id) || 0;
    }
    return ok({ items });
  };
  api[`POST /api/${name}`] = async (v) => {
    const u = await v.mustBeIn(), body = (await readJson(v.req, 300_000)).item, { item, error, field } = check(body);
    if (error) throw new Problem(400, error, field);
    if (name === 'pages') item.body = await sanitizeNoteHtml(item.body); // authoritative clean — direct API calls can't smuggle HTML/JS past this
    let { id } = body;
    if (id === undefined || id === null) {
      const row = await v.one(`INSERT INTO ${name} (user_id, item) SELECT ?1, ?2 WHERE (SELECT count(*) FROM ${name} WHERE user_id = ?1) < ?3 RETURNING id`, u.id, JSON.stringify(item), max);
      if (!row) throw new Problem(400, full);
      id = row.id;
    } else if (!Number.isInteger(id) || !(await v.run(`UPDATE ${name} SET item = ? WHERE id = ? AND user_id = ?`, JSON.stringify(item), id, u.id)).meta.changes) throw new Problem(404, 'This was already deleted.');
    return ok({ item: { ...item, id } });
  };
  api[`POST /api/${name}/delete`] = async (v) => {
    const u = await v.mustBeIn(), { id } = await readJson(v.req);
    if (Number.isInteger(id)) {
      await v.run(`DELETE FROM ${name} WHERE id = ? AND user_id = ?`, id, u.id);
      if (name === 'notebooks') await v.run(`DELETE FROM pages WHERE user_id = ? AND json_extract(item, '$.notebook') = ?`, u.id, id);
    }
    return ok({});
  };
}

// The only endpoints an unverified account may call: signing in, checking who they are, and verifying an email.
const EMAIL_OPTIONAL = new Set(['GET /api/config', 'GET /api/me', 'POST /api/login', 'POST /api/signup', 'POST /api/logout', 'POST /api/email/start', 'POST /api/email/verify']);
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    try {
      const route = api[`${req.method} ${url.pathname}`];
      if (!route) {
        if (url.pathname.startsWith('/api/')) throw new Problem(404, 'Not found.');
        if (url.pathname === '/') { // already logged in: straight to the campfire
          await setUp(env.DB);
          if (await new Visit(req, env, url).who()) return new Response(null, { status: 302, headers: { Location: '/home', 'Cache-Control': 'no-store' } });
        }
        return env.ASSETS.fetch(req);
      }
      if (req.method === 'POST' && req.headers.get('sec-fetch-site') === 'cross-site') throw new Problem(403, 'This request came from another site.');
      await setUp(env.DB);
      const v = new Visit(req, env, url);
      // Server-side email gate: a logged-in, non-admin account with no verified email can only reach the few
      // endpoints needed to sign in and verify. Everything else is refused here, so the gate can't be skipped
      // by calling the API directly.
      if (!EMAIL_OPTIONAL.has(`${req.method} ${url.pathname}`)) {
        const u = await v.who();
        if (u && !u.email && !isAdmin(u)) throw new Problem(403, 'Verify your email to use Igni.', 'email');
      }
      return await route(v);
    } catch (e) {
      if (e instanceof Problem) return json(e.status, { error: e.message, field: e.field });
      console.error(e);
      return json(500, { error: 'Something broke on our side. Try again.' });
    }
  },
};
