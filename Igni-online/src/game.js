// Missions, achievements and the look of your camp. The server keeps count, so pages only report what happened.
import { ACHIEVEMENTS } from './achievements.js';
const EVENTS = [...new Set(ACHIEVEMENTS.map((a) => a.event))].filter((e) => !['owned', 'embers', 'got', 'streak', 'days', 'missions', 'three', 'weekly'].includes(e)); // the rest is counted below
const NOT_STUDY = ['wave', 'style', 'look', 'night', 'early', 'weekend', 'poke', 'theme', 'cover', 'minutes']; // these don't keep a streak going
const MISSIONS = [
  ['Write 50 words in a notebook', 'words', 50], ['Tick off 1 thing in your planner', 'tick', 1], ['Add 2 things to your planner', 'plan', 2],
  ['Finish an AI quiz', 'quiz', 1], ['Start a new notebook page', 'page', 1], ['Check your timetable', 'look', 1],
  ['Write 120 words in a notebook', 'words', 120], ['Tick off 3 things in your planner', 'tick', 3], ['Get 6 quiz questions right', 'right', 6],
  ['Ask the AI helper something', 'ask', 1], ['Listen to some of your notes', 'read', 1], ['Let the AI check your notes', 'check', 1], ['Make flashcards', 'cards', 1], ['Ask what you should study', 'study', 1],
  ['Get a summary of your notes', 'summary', 1], ['Get something explained simply', 'explain', 1], ['Ask what to add to your notes', 'addtip', 1], ['Flip 10 flashcards', 'flip', 10], ['Write 400 letters in a notebook', 'letters', 400],
  ['Finish something before it’s late', 'ontime', 1], ['Finish homework', 'homework', 1], ['Spend 15 minutes studying', 'minutes', 15], ['Fill in 2 quiz gaps correctly', 'gap', 2],
].map(([text, event, goal]) => ({ text, event, goal }));
// One of these lasts from Monday to Sunday, next to the daily ones
const WEEKLY = [['Write 500 words', 'words', 500], ['Finish 4 AI quizzes', 'quiz', 4], ['Tick off 10 things', 'tick', 10], ['Spend 2 hours studying', 'minutes', 120], ['Get 25 quiz questions right', 'right', 25], ['Start 5 new pages', 'page', 5], ['Ask the AI helper 10 times', 'ask', 10]]
  .map(([text, event, goal]) => ({ text, event, goal }));
const WEEKLY_EMBERS = 50;
const NEEDS_AI = ['quiz', 'right', 'gap', 'ask', 'check', 'cards', 'flip', 'study', 'summary', 'explain', 'addtip'];
const MISSION_EMBERS = 10;
// What you can wear, hold and put in your camp, and how many embers unlock it. You never spend embers.
const ITEMS = Object.fromEntries(Object.entries({
  hat: [['none', 'Nothing', 0], ['sprout', 'Sprout', 0], ['beanie', 'Beanie', 20], ['party', 'Party hat', 60], ['flowers', 'Flower crown', 100], ['headphones', 'Headphones', 150], ['cat', 'Cat ears', 200], ['wizard', 'Wizard hat', 280], ['cap', 'Cap', 340], ['crown', 'Crown', 400],
    ['bunny', 'Bunny ears', 480], ['halo', 'Halo', 600], ['mushroom', 'Mushroom', 750], ['cowboy', 'Cowboy hat', 950], ['chef', 'Chef hat', 1200], ['tophat', 'Top hat', 1600], ['pirate', 'Pirate hat', 2100], ['antlers', 'Antlers', 2800], ['grad', 'Graduation cap', 3800], ['astro', 'Space helmet', 6000]],
  face: [['none', 'Nothing', 0], ['freckles', 'Freckles', 10], ['glasses', 'Glasses', 50], ['mustache', 'Moustache', 90], ['shades', 'Sunglasses', 170], ['whiskers', 'Whiskers', 250], ['stars', 'Star eyes', 350], ['monocle', 'Monocle', 700], ['patch', 'Eye patch', 1100], ['hearts', 'Heart eyes', 1900], ['mask', 'Hero mask', 3200]],
  neck: [['none', 'Nothing', 0], ['bow', 'Bow tie', 40], ['scarf', 'Scarf', 80], ['medal', 'Medal', 240], ['cape', 'Cape', 450], ['bandana', 'Bandana', 650], ['tie', 'Tie', 1000], ['lei', 'Flower chain', 1500], ['pearls', 'Pearls', 2600]],
  hand: [['marshmallow', 'Marshmallow', 0], ['book', 'Book', 30], ['lantern', 'Lantern', 70], ['mug', 'Hot cocoa', 120], ['balloon', 'Balloon', 190], ['wand', 'Magic wand', 320], ['pencil', 'Giant pencil', 420], ['icecream', 'Ice cream', 620], ['flower', 'Flower', 850], ['umbrella', 'Umbrella', 1300], ['flag', 'Flag', 2000], ['guitar', 'Guitar', 3000], ['trophy', 'Trophy', 5000]],
  aura: [['none', 'Nothing', 0], ['fireflies', 'Fireflies', 130], ['hearts', 'Hearts', 220], ['sparkles', 'Sparkles', 380], ['rainbow', 'Rainbow', 800], ['bubbles', 'Bubbles', 1150], ['leaves', 'Leaves', 1700], ['notes', 'Music notes', 2400], ['bolts', 'Lightning', 4200]],
  pet: [['none', 'Nobody', 0], ['duck', 'Duck', 160], ['frog', 'Frog', 360], ['cat', 'Cat', 560], ['squid', 'Squid', 780], ['hedgehog', 'Hedgehog', 900], ['penguin', 'Penguin', 1150], ['bunny', 'Bunny', 1400], ['turtle', 'Turtle', 1800], ['owl', 'Owl', 2200], ['panda', 'Panda', 2800], ['fox', 'Fox', 3400], ['axolotl', 'Axolotl', 4600], ['dragon', 'Little dragon', 7000]],
  decor: [['none', 'Nothing', 0], ['flowers', 'Flowers', 110], ['mushrooms', 'Mushrooms', 300], ['lights', 'String lights', 520], ['pumpkins', 'Pumpkins', 1050], ['sign', 'Signpost', 1450], ['snowman', 'Snowman', 2300], ['tent', 'Tent', 3600]],
  sky: [['none', 'Clear', 0], ['clouds', 'Clouds', 140], ['birds', 'Birds', 460], ['snow', 'Snow', 880], ['rain', 'Rain', 1250], ['shooting', 'Shooting stars', 1800], ['lanterns', 'Sky lanterns', 2900], ['aurora', 'Northern lights', 5500]],
  flame: [['orange', 'Orange', 0], ['blue', 'Blue', 110], ['green', 'Green', 180], ['pink', 'Pink', 260], ['violet', 'Violet', 420], ['red', 'Red', 580], ['teal', 'Teal', 700], ['white', 'White', 1000], ['magenta', 'Magenta', 1250], ['lime', 'Lime', 1500], ['ice', 'Ice', 1800], ['gold', 'Gold', 2000], ['copper', 'Copper', 2600], ['shadow', 'Shadow', 3500], ['toxic', 'Toxic', 4200], ['ultraviolet', 'Ultraviolet', 6500], ['amber', 'Amber', 850], ['crimson', 'Crimson', 1650], ['aqua', 'Aqua', 2300], ['sunset', 'Sunset', 3000], ['plasma', 'Plasma', 3900], ['emerald', 'Emerald', 5200], ['rainbow', 'Rainbow', 8000]],
  theme: [['sunset', 'Sunset', 0], ['midnight', 'Midnight', 0], ['forest', 'Forest', 0], ['berry', 'Berry', 0], ['cocoa', 'Cocoa', 0], ['lagoon', 'Lagoon', 300], ['ocean', 'Ocean', 230], ['ember', 'Ember', 650], ['rose', 'Rose', 540], ['peach', 'Peach', 900], ['arctic', 'Arctic', 980], ['lavender', 'Lavender', 1100], ['autumn', 'Autumn', 1550], ['mint', 'Mint', 1700], ['candy', 'Candy', 2500], ['dusk', 'Dusk', 2800], ['storm', 'Storm', 3400], ['sakura', 'Sakura', 700], ['coral', 'Coral', 1300], ['slate', 'Slate', 1900], ['bubblegum', 'Bubblegum', 2600], ['harvest', 'Harvest', 3200], ['nebula', 'Nebula', 4100], ['galaxy', 'Galaxy', 4500], ['royal', 'Royal', 7000]],
}).map(([slot, list]) => [slot, list.map(([id, name, need]) => ({ id, name, need }))]));
const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

const newStyle = () => ({ theme: 'sunset', blob: '#ff9440', hat: 'none', face: 'none', neck: 'none', hand: 'marshmallow', aura: 'none', pet: 'none', decor: 'none', sky: 'none', flame: 'orange', fire: 45, music: 40, sound: true });
// Looks from before there were separate hats, faces and so on
const owned = (embers) => Object.values(ITEMS).flat().filter((i) => i.need > 0 && i.need <= embers).length;
const styleOf = (p) => {
  const { outfit, ...s } = p.style || {};
  const slot = outfit && Object.keys(ITEMS).find((k) => outfit !== 'none' && ITEMS[k].some((i) => i.id === outfit));
  return { ...newStyle(), ...(slot ? { [slot]: outfit } : {}), ...s };
};
const newProfile = (stats = {}) => award({ style: newStyle(), stats, got: {}, embers: 0, today: null, streak: 0, last: '' }, '').p;
const dayBefore = (day) => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
// The same 3 missions for everyone that day, each about something different
function missionsFor(day, ai) {
  let seed = 7;
  for (const c of day) seed = (seed * 31 + c.charCodeAt(0)) % 100003;
  const pool = MISSIONS.filter((m) => ai || !NEEDS_AI.includes(m.event)), out = [];
  while (out.length < 3) {
    seed = (seed * 137 + 59) % 100003;
    const m = pool[seed % pool.length];
    if (!out.some((o) => o.event === m.event)) out.push(m);
  }
  return out;
}
function award(p, day) {
  const news = [];
  for (let again = true; again;) { // an achievement gives embers, and those can earn the next one
    again = false;
    Object.assign(p.stats, { embers: p.embers, owned: owned(p.embers), got: Object.keys(p.got).length });
    for (const a of ACHIEVEMENTS) {
      if (p.got[a.id] || (p.stats[a.event] || 0) < a.goal) continue;
      p.got[a.id] = day || 'before';
      p.embers += a.embers;
      news.push({ type: 'Achievement', title: a.title, embers: a.embers });
      again = true;
    }
  }
  return { p, news };
}
const weekOf = (day) => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
function weeklyFor(week, ai) {
  const pool = WEEKLY.filter((m) => ai || !NEEDS_AI.includes(m.event));
  return pool[Math.round(Date.parse(week) / 6048e5) % pool.length];
}
// `counts` says what happened, like { words: 12, letters: 60 }
function track(p, counts, day, ai, quiz) {
  if (p.today?.day !== day) p.today = { day, counts: {}, done: [] };
  if (p.week?.week !== weekOf(day)) p.week = { week: weekOf(day), counts: {}, done: false };
  const t = p.today, news = [];
  if (p.stats.letters === undefined && p.stats.words) p.stats.letters = p.stats.words * 5; // notes from before letters were counted
  for (const [event, n] of Object.entries(counts || {})) {
    if (!EVENTS.includes(event) || !Number.isInteger(n) || Math.abs(n) > 50000) continue;
    for (const o of [p.stats, t.counts, p.week.counts]) o[event] = Math.max(0, (o[event] || 0) + n);
    if (!NOT_STUDY.includes(event) && n > 0 && p.last !== day) {
      p.streak = p.last === dayBefore(day) ? p.streak + 1 : 1;
      p.last = day;
      p.stats.days = (p.stats.days || 0) + 1;
      p.stats.streak = Math.max(p.stats.streak || 0, p.streak);
    }
  }
  if (counts?.quiz && typeof quiz?.name === 'string' && quiz.pct >= 0 && quiz.pct <= 100) p.quizzes = [...(p.quizzes || []), { day, name: quiz.name.slice(0, 40), pct: Math.round(quiz.pct) }].slice(-30);
  for (const m of missionsFor(day, ai)) {
    if (t.done.includes(m.text) || (t.counts[m.event] || 0) < m.goal) continue;
    t.done.push(m.text);
    p.embers += MISSION_EMBERS;
    p.stats.missions = (p.stats.missions || 0) + 1;
    if (t.done.length === 3) p.stats.three = (p.stats.three || 0) + 1;
    news.push({ type: 'Mission', title: m.text, embers: MISSION_EMBERS });
  }
  const w = weeklyFor(p.week.week, ai);
  if (!p.week.done && (p.week.counts[w.event] || 0) >= w.goal) {
    p.week.done = true;
    p.embers += WEEKLY_EMBERS;
    p.stats.weekly = (p.stats.weekly || 0) + 1;
    news.push({ type: 'Mission', title: w.text, embers: WEEKLY_EMBERS });
  }
  return [...news, ...award(p, day).news];
}
// Level 2 takes 25 embers, and every next level takes a bit more
const levelAt = (embers) => Math.floor((1 + Math.sqrt(1 + (4 * embers) / 12.5)) / 2);
// Give one account the lot: enough embers for every cosmetic, and every achievement marked earned. Used for the admin account.
const grantAll = (p) => {
  p.embers = Math.max(p.embers || 0, ACHIEVEMENTS.reduce((s, a) => s + (a.embers || 0), 0)); // every ember there is to earn → top level + every cosmetic
  p.got = p.got || {};
  for (const a of ACHIEVEMENTS) { p.got[a.id] = true; if (a.event) p.stats[a.event] = Math.max(p.stats[a.event] || 0, a.goal); }
  p.stats.embers = p.embers;
  p.stats.owned = Object.values(ITEMS).flat().filter((i) => i.need > 0 && i.need <= p.embers).length;
  p.stats.got = Object.keys(p.got).length;
  return p;
};
const embersFor = (level) => 12.5 * level * (level - 1);
const view = (p, day, ai) => {
  const t = p.today?.day === day ? p.today : { counts: {}, done: [] };
  const w = weeklyFor(weekOf(day), ai), week = p.week?.week === weekOf(day) ? p.week : { counts: {}, done: false }, level = levelAt(p.embers);
  return { style: styleOf(p), embers: p.embers, level, mins: p.stats.minutes || 0, avatar: p.avatar || 0, featured: p.featured || null, next: embersFor(level + 1) - p.embers, part: (p.embers - embersFor(level)) / (embersFor(level + 1) - embersFor(level)),
    weekly: { text: w.text, event: w.event, goal: w.goal, n: Math.min(w.goal, week.counts[w.event] || 0), done: week.done, embers: WEEKLY_EMBERS }, lit: p.last === day, streak: p.last === day || p.last === dayBefore(day) ? p.streak : 0,
    missions: missionsFor(day, ai).map((m) => ({ text: m.text, event: m.event, goal: m.goal, n: Math.min(m.goal, t.counts[m.event] || 0), done: t.done.includes(m.text), embers: MISSION_EMBERS })),
    achv: { earned: ACHIEVEMENTS.reduce((s, a) => s + (p.got[a.id] ? 1 : 0), 0), total: ACHIEVEMENTS.length },
    items: ITEMS };
};
// The full achievement list for this player — fetched only when they open the Achievements tab, so it isn't in every load.
const achievementsFor = (p) => ACHIEVEMENTS.map((a) => ({ id: a.id, group: a.group, title: a.title, text: a.text, goal: a.goal, embers: a.embers, done: !!p.got[a.id], n: Math.min(a.goal, p.stats[a.event] || 0) }));
function checkStyle(s, p) {
  const old = styleOf(p), volume = (v, o) => (Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v))) : o);
  const worn = Object.fromEntries(Object.entries(ITEMS).map(([slot, list]) => [slot, list.some((i) => i.id === s?.[slot] && i.need <= p.embers) ? s[slot] : old[slot]]));
  return { ...worn, blob: isHex(s?.blob) ? s.blob : old.blob,
    fire: volume(s?.fire, old.fire), music: volume(s?.music, old.music), sound: typeof s?.sound === 'boolean' ? s.sound : old.sound };
}
// Progress that someone brings along from another version: keep only what makes sense
function cleanProfile(p) {
  if (!p || typeof p !== 'object') return null;
  const n = (v, max) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0), isDay = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  const numbers = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => ACHIEVEMENTS.some((a) => a.event === k) && Number.isFinite(v)).map(([k, v]) => [k, n(v, 5e6)]));
  const out = { stats: numbers(p.stats), got: {}, embers: n(p.embers, 60000), today: null, streak: n(p.streak, 5000), last: isDay(p.last) ? p.last : '',
    quizzes: (Array.isArray(p.quizzes) ? p.quizzes : []).filter((x) => isDay(x?.day) && typeof x.name === 'string').slice(-30).map((x) => ({ day: x.day, name: x.name.slice(0, 40), pct: n(x.pct, 100) })) };
  for (const a of ACHIEVEMENTS) if (p.got?.[a.id]) out.got[a.id] = 'before';
  if (isDay(p.today?.day)) out.today = { day: p.today.day, counts: numbers(p.today.counts), done: (Array.isArray(p.today.done) ? p.today.done : []).filter((t) => MISSIONS.some((m) => m.text === t)) };
  if (isDay(p.week?.week)) out.week = { week: p.week.week, counts: numbers(p.week.counts), done: p.week.done === true };
  out.style = checkStyle(p.style, { embers: out.embers });
  return out;
}
// The visitor's own date, as long as it's a date that exists somewhere on Earth right now
const goodDay = (day) => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && Math.abs(Date.parse(`${day}T12:00:00Z`) - Date.now()) < 40 * 3600 * 1000;
export { ITEMS, newProfile, track, view, achievementsFor, checkStyle, cleanProfile, goodDay, isHex, grantAll };
