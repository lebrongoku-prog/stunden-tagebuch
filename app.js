'use strict';
/* Stunden-Tagebuch: Arbeitsstunden bei mehreren Arbeitgebern erfassen.
   Alles bleibt auf dem iPhone (localStorage), es gibt keinen Server und kein Konto. */

/* ---------- Grundlagen ---------- */
const STORE_KEY = 'stunden.v1';
const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const DAY2 = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const COLORS = 8;
// Frühere Einträge ohne Uhrzeit (part): Statt der Startzeit wird die Tageszeit gezeigt, bis eine Startzeit gewählt ist.
const PARTS = { am: 'Vormittag', pm: 'Nachmittag', ev: 'Abend', day: 'Ganzer Tag' };
const LOOKBACK = 120; // so viele Tage zurück werden unbestätigte Einsätze gezeigt
const ICON = {
  back: '<path d="m15 18-6-6 6-6"/>', next: '<path d="m9 18 6-6-6-6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  home: '<path d="M3 10.500 12 3l9 7.500V21H3z"/><path d="M9 21v-6h6v6"/>',
  cal: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 9h18M8 2v4M16 2v4"/>',
  chart: '<path d="M5 21V11M12 21V4M19 21v-7"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4.500a4 4 0 0 1 0 7M18.500 15.500A7 7 0 0 1 22 21"/>',
  route: '<path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4M12 2v13"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.640-6.360L21 8"/><path d="M21 3v5h-5"/>'
};
const svg = (n, s = 24, w = 2.2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none">${ICON[n]}</svg>`;
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const round2 = (x) => Math.round((x + 1e-9) * 100) / 100;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Tage sind immer Text «JJJJ-MM-TT», Uhrzeiten immer Minuten seit Mitternacht.
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
const weekday = (s) => (parseDay(s).getDay() + 6) % 7; // 0 = Montag
const monday = (s) => addDays(s, -weekday(s));
const monthStart = (s) => s.slice(0, 8) + '01';
const monthEnd = (s) => { const d = parseDay(s); return ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12)); };
const addMonths = (s, n) => { const d = parseDay(s); return ymd(new Date(d.getFullYear(), d.getMonth() + n, 1, 12)); };
const nextOn = (wd, from) => addDays(from, (wd - weekday(from) + 7) % 7);
const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && ymd(parseDay(s)) === s;
const hm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const toMin = (s) => { const m = /^(\d{1,2}):(\d{2})/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : null; };
const span = (s) => (s.part ? PARTS[s.part] : `ab ${hm(s.from)}`);
const partOf = (p) => (typeof p === 'string' && Object.hasOwn(PARTS, p) ? p : null);
const dayMonth = (s) => { const d = parseDay(s); return `${d.getDate()}. ${MONTHS[d.getMonth()]}`; };
const longDay = (s) => `${DAYS[weekday(s)]}, ${dayMonth(s)}`;
const dmy = (s) => { const d = parseDay(s); return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`; };
const dauer = (min) => { const m = Math.round(min), h = Math.floor(m / 60), r = m % 60; return [h || !r ? `${h} Std.` : '', r ? `${r} Min.` : ''].filter(Boolean).join(' '); };
const std = (h) => dauer(h * 60);
const chf = (x) => { const [a, b] = Math.abs(round2(x)).toFixed(2).split('.'); return `${a.replace(/\B(?=(\d{3})+$)/g, '’')}.${b}`; };

/* ---------- Daten ----------
   employers: { id, name, address, rate, color, archived, rules }
   rules:     feste Einsätze { id, wd, from, part, every (1|2 Wochen, 0 = individuell geplant), start, end, anchor }
   shifts:    bestätigte, geänderte, ausgefallene und einmalige Einsätze
              { id, emp, day, from, to, part, pause, note, status: plan|done|out, rate, rule }
              Geplant ist nur die Startzeit (from). to steht erst fest, wenn der Einsatz erledigt ist,
              und darf über Mitternacht hinausgehen (mehr als 1439).
   Aus den Regeln berechnete Einsätze werden erst gespeichert, wenn etwas damit geschieht. */
const emptyDb = () => ({ v: 1, employers: [], shifts: {}, settings: { money: true, by: 'hours' } });
let db = load();
let byDay = null;

function cleanDb(raw) {
  const o = emptyDb();
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.employers) || !raw.shifts || typeof raw.shifts !== 'object') return null;
  const okFrom = (a) => Number.isInteger(a) && a >= 0 && a <= 1439;
  raw.employers.forEach((e) => {
    if (!e || !e.id || !e.name) return;
    o.employers.push({
      id: String(e.id), name: String(e.name), address: String(e.address || ''),
      rate: Math.max(0, +e.rate || 0), color: (Math.abs(parseInt(e.color, 10)) || 0) % COLORS, archived: !!e.archived,
      rules: (Array.isArray(e.rules) ? e.rules : []).filter((r) => r && r.id && r.wd >= 0 && r.wd <= 6 && okFrom(r.from) && isDay(r.start) && isDay(r.anchor))
        .map((r) => ({ id: String(r.id), wd: +r.wd, from: r.from, part: partOf(r.part), every: [0, 2].includes(r.every) ? r.every : 1, start: r.start, end: isDay(r.end) ? r.end : null, anchor: r.anchor }))
    });
  });
  const ids = new Set(o.employers.map((e) => e.id));
  Object.values(raw.shifts).forEach((s) => {
    if (!s || !s.id || !ids.has(String(s.emp)) || !isDay(s.day) || !okFrom(s.from)) return;
    const pause = Math.max(0, +s.pause || 0), done = s.status === 'done' && Number.isInteger(s.to) && s.to - s.from - pause > 0 && s.to - s.from < 1440;
    o.shifts[s.id] = {
      id: String(s.id), emp: String(s.emp), day: s.day, from: s.from, to: done ? s.to : null, part: partOf(s.part), pause: done ? pause : 0,
      note: String(s.note || ''), status: done ? 'done' : s.status === 'out' ? 'out' : 'plan',
      rate: s.rate == null ? null : Math.max(0, +s.rate || 0), rule: s.rule ? String(s.rule) : null
    };
  });
  o.settings.by = raw.settings && raw.settings.by === 'end' ? 'end' : 'hours';
  o.settings.money = !(raw.settings && raw.settings.money === false);
  return o;
}
function load() {
  const text = localStorage.getItem(STORE_KEY);
  if (!text) return emptyDb();
  try { const o = cleanDb(JSON.parse(text)); if (o) return o; } catch (e) { /* unten */ }
  localStorage.setItem(STORE_KEY + '.defekt', text); // nie stillschweigend verlieren
  return emptyDb();
}
function save() {
  byDay = null;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); }
  catch (e) { toast('Speichern hat nicht geklappt. Bitte eine Sicherung erstellen.'); }
}
const emp = (id) => db.employers.find((e) => e.id === id);
const activeEmps = () => db.employers.filter((e) => !e.archived);

function occurs(r, day) {
  return r.wd === weekday(day) && day >= r.start && (!r.end || day <= r.end) && r.every !== 0
    && (r.every === 1 || (diffDays(r.anchor, day) / 7) % 2 === 0);
}
function shiftsOn(day) {
  if (!byDay) { byDay = {}; Object.values(db.shifts).forEach((s) => (byDay[s.day] ??= []).push(s)); }
  const list = [...(byDay[day] || [])];
  db.employers.forEach((e) => e.rules.forEach((r) => {
    const id = `${r.id}@${day}`;
    if (occurs(r, day) && !db.shifts[id]) list.push({ id, emp: e.id, day, from: r.from, to: null, part: r.part || null, pause: 0, note: '', status: 'plan', rate: null, rule: r.id });
  }));
  return list.sort((a, b) => a.from - b.from || a.id.localeCompare(b.id));
}
function shiftsIn(from, to) { const l = []; for (let d = from; d <= to; d = addDays(d, 1)) l.push(...shiftsOn(d)); return l; }
const findShift = (id, day) => shiftsOn(day).find((s) => s.id === id);
const mins = (s) => (s.to == null ? 0 : s.to - s.from - (s.pause || 0));
const hours = (s) => round2(mins(s) / 60);
const sumHours = (list) => round2(list.reduce((n, s) => n + mins(s), 0) / 60);
// Betrag: Stunden je Stundensatz zusammenzählen, dann multiplizieren (so rechnet auch der Bericht)
function moneyOf(list) {
  const g = new Map();
  list.forEach((s) => { const r = s.rate ?? emp(s.emp).rate; g.set(r, (g.get(r) || 0) + mins(s)); });
  const parts = [...g].map(([rate, m]) => ({ rate, h: round2(m / 60), sum: round2(rate * round2(m / 60)) }));
  return { parts, sum: round2(parts.reduce((n, p) => n + p.sum, 0)) };
}
const doneIn = (from, to, e) => shiftsIn(from, to).filter((s) => s.status === 'done' && (!e || s.emp === e));
function openBefore(day) {
  const first = [...Object.values(db.shifts).filter((s) => s.status === 'plan').map((s) => s.day), addDays(day, -LOOKBACK)].sort()[0];
  const from = db.employers.flatMap((e) => e.rules.map((r) => r.start)).concat(Object.values(db.shifts).map((s) => s.day)).sort()[0];
  if (!from) return [];
  return shiftsIn(from > first ? from : first, addDays(day, -1)).filter((s) => s.status === 'plan');
}
function putShift(s, patch) { const o = { ...s, ...patch }; db.shifts[o.id] = o; save(); return o; }
// Zurück auf geplant oder ausgefallen; die geleistete Zeit fällt dabei weg
function setStatus(s, status) {
  const r = s.rule && emp(s.emp).rules.find((x) => x.id === s.rule);
  if (status === 'plan' && r && occurs(r, s.day) && s.from === r.from && (s.part || null) === (r.part || null) && !s.note) { delete db.shifts[s.id]; save(); return; }
  putShift(s, { status, to: null, pause: 0, rate: null });
}
const finish = (s, min, patch = {}) => { const from = patch.from ?? s.from; return putShift(s, { ...patch, status: 'done', to: from + min, pause: 0, rate: s.rate ?? emp(s.emp).rate }); };
// Letzte erledigte Dauer beim selben Arbeitgeber, als Vorschlag
function lastMins(e, day, skip) {
  const l = Object.values(db.shifts).filter((x) => x.emp === e && x.status === 'done' && x.id !== skip && x.day <= day).sort((a, b) => a.day.localeCompare(b.day) || a.from - b.from);
  return l.length ? mins(l[l.length - 1]) : 0;
}
// Dieselbe Startzeit beim selben Arbeitgeber gilt als doppelt.
const overlap = (a, b) => (a.part || b.part ? a.part === b.part : a.from === b.from);
const clash = (e, day, t, skip) => shiftsOn(day).some((s) => s.emp === e && s.id !== skip && s.status !== 'out' && overlap(s, t));

/* Feste Einsätze ändern: Vergangenes bleibt, wie es war. Die alte Regel endet, die neue gilt ab heute
   (oder ab morgen, wenn der heutige Einsatz schon bestätigt ist). */
function replaceRule(e, old, next) {
  const now = today();
  const kept = db.shifts[`${old.id}@${now}`];
  const cut = kept && kept.status === 'done' ? addDays(now, 1) : now;
  const from = old.start > cut ? old.start : cut;
  const neu = next && { id: uid(), wd: next.wd, from: next.from, part: next.part || null, every: next.every, start: from, end: null, anchor: next.anchor };
  // Künftige Ausnahmen (ausgefallen, andere Zeit) auf die neue Regel übertragen
  Object.values(db.shifts).filter((s) => s.rule === old.id && s.day >= from && s.status !== 'done').forEach((s) => {
    delete db.shifts[s.id];
    if (neu && (occurs(neu, s.day) || (s.status === 'plan' && !(neu.every && old.every)))) { // selbst Geplantes bleibt
      const id = `${neu.id}@${s.day}`;
      const timesChanged = s.from !== old.from || (s.part || null) !== (old.part || null);
      db.shifts[id] = { ...s, id, rule: neu.id, ...(timesChanged ? {} : { from: neu.from, part: neu.part }) };
    }
  });
  if (old.start >= from && !Object.values(db.shifts).some((s) => s.rule === old.id)) e.rules = e.rules.filter((r) => r !== old);
  else old.end = addDays(from, -1);
  if (neu) e.rules.push(neu);
}
const activeRules = (e) => e.rules.filter((r) => !r.end).sort((a, b) => a.wd - b.wd || a.from - b.from);
// Kommt der Einsatz aus einer Wiederholung (und nicht aus eigener Planung)?
const isAuto = (s) => { const r = s.rule && emp(s.emp).rules.find((x) => x.id === s.rule); return !!r && occurs(r, s.day); };
// Individuelle Tage, die für diesen Tag noch nicht geplant sind
const ideasOn = (day) => day < today() ? [] : activeEmps().flatMap((e) => activeRules(e)
  .filter((r) => r.every === 0 && r.wd === weekday(day) && day >= r.start && !db.shifts[`${r.id}@${day}`] && !clash(e.id, day, r)).map((r) => ({ e, r })));
const nextOf = (r) => { let d = nextOn(r.wd, r.start > today() ? r.start : today()); while (r.every && !occurs(r, d)) d = addDays(d, 7); return d; };

/* ---------- Kleine Bausteine ---------- */
function letter(name) {
  const w = name.trim().split(/\s+/);
  const skip = /^(familie|fam\.?|frau|herr|dr\.?|prof\.?|praxis|firma|büro|restaurant|hotel|die|der|das|bei)$/i;
  return ((w.find((x) => !skip.test(x)) || w[0] || '?')[0] || '?').toUpperCase();
}
const av = (e, c = '') => `<span class="av c${e.color} ${c}" aria-hidden="true">${esc(letter(e.name))}</span>`;
const mapsUrl = (e) => `https://maps.apple.com/?daddr=${encodeURIComponent(e.address.replace(/\s+/g, ' ').trim())}`;
const routeBtn = (e) => e.address.trim() ? `<a class="round route" href="${esc(mapsUrl(e))}" target="_blank" rel="noopener" aria-label="Route zu ${esc(e.name)}">${svg('route', 26)}</a>` : '';
const fold = (on, inner, key = '') => `<div class="fold ${on ? 'on' : ''}" ${key ? `data-key="${esc(key)}"` : ''}><div>${inner}</div></div>`;
const backBtn = () => `<button type="button" class="back" data-act="back">${svg('back', 22, 2.5)}Zurück</button>`;
function seg(act, opts, cur, cls = '') {
  const i = Math.max(0, opts.findIndex(([v]) => v === cur));
  return `<div class="seg ${cls} ${opts.length === 3 ? 'three' : ''}" role="group" style="--n:${opts.length};--i:${i}"><i aria-hidden="true"></i>${opts.map(([v, l]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
}
const stepper = (label, k, v) => `<div class="card stepper"><b>${label}</b><div class="row g8">
  <button type="button" class="round" data-act="step" data-k="${k}" data-v="-15" aria-label="${label}: 15 Minuten früher">${svg('minus', 24, 2.6)}</button>
  <label class="time"><span data-an="tick" data-now="${v ?? -1}">${v == null ? '–:–' : hm(v)}</span><input class="over" type="time" value="${v == null ? '' : hm(v)}" data-chg="time" data-k="${k}" aria-label="${label}"></label>
  <button type="button" class="round" data-act="step" data-k="${k}" data-v="15" aria-label="${label}: 15 Minuten später">${svg('plus', 24, 2.6)}</button></div></div>`;
const startField = (d) => stepper('Startzeit', 'from', d.part ? null : d.from);

/* Geleistete Zeit: entweder Stunden und Minuten (by: hours) oder die Endzeit (by: end).
   o ist ui.ask (Karte unter «Heute») oder draft (Unterseite) und enthält from, part, by, h, m, end. */
function durOf(t) {
  const h = t.h.trim().replace(',', '.'), m = t.m.trim();
  if (!/^\d*(\.\d+)?$/.test(h) || !/^\d*$/.test(m)) return null;
  const v = Math.round((+h || 0) * 60) + (+m || 0);
  return v > 0 && v <= 1439 ? v : null;
}
function worked(o) {
  if (o.by !== 'end' || o.part) return durOf(o);
  if (o.end == null) return null;
  const v = (o.end - o.from + 1440) % 1440;
  return v > 0 && (o.end > o.from || v <= 720) ? v : null; // nach Mitternacht höchstens 12 Stunden, sonst ist es ein Versehen
}
const workFor = (min, from) => ({ h: String(Math.floor(min / 60) || ''), m: String(min % 60 || ''), end: min ? (from + min) % 1440 : null });
const newWork = (s) => ({ by: db.settings.by, ...workFor(mins(s), s.from) });
const workError = (o) => (o.by !== 'end' || o.part ? 'Bitte die Stunden oder Minuten eintragen.' : o.end == null ? 'Bitte die Endzeit wählen.' : `Die Endzeit passt nicht zur Startzeit ${hm(o.from)}.`);
function workBlock(o, own, last) {
  const byEnd = o.by === 'end' && !o.part, v = worked(o), d = `data-own="${own}"`;
  const box = (k, l, mode) => `<label class="stack g4"><span class="small">${l}</span><input class="input dur" type="text" inputmode="${mode}" value="${esc(o[k])}" data-dur="${k}" data-chg="dur" ${d} placeholder="0" maxlength="5" autocomplete="off" aria-label="Dauer: ${l}"></label>`;
  return `<div class="stack"><h2>Wie lange hast du gearbeitet?</h2>
    ${o.part ? '' : seg(`by:${own}`, [['hours', 'Stunden'], ['end', 'Endzeit']], byEnd ? 'end' : 'hours')}
    <div>${fold(!byEnd, `<div class="cols2">${box('h', 'Stunden', 'decimal')}${box('m', 'Minuten', 'numeric')}</div>`)}
    ${fold(byEnd, `<label class="stack g4"><span class="small">Gearbeitet bis</span><input class="input dur" type="time" value="${o.end == null ? '' : hm(o.end)}" data-chg="endAt" ${d} aria-label="Endzeit"></label><div class="small" style="padding-top:6px;min-height:28px">${v ? `Das sind <b style="color:var(--text)">${dauer(v)}</b>` : ''}</div>`)}</div>
    ${last ? `<button type="button" class="btn secondary last" data-act="last" data-v="${last}" ${d}>Wie letztes Mal: ${dauer(last)}</button>` : ''}</div>`;
}

function periodBar(act, title, info, day, canNext, unit, dir) {
  return `<div class="row between g8">
  <button type="button" class="round" data-act="${act}" data-v="-1" aria-label="${unit} zurück">${svg('back', 22, 2.5)}</button>
  <label class="period"><b data-an="slide" data-dir="${dir}" data-now="${esc(title)}">${title}${svg('down', 18, 2.6)}</b><span class="small">${info}</span>
    <input class="over" type="date" value="${day}" data-chg="${act}Pick" aria-label="${unit} im Kalender wählen"></label>
  <button type="button" class="round" data-act="${act}" data-v="1" aria-label="${unit} vor" ${canNext ? '' : 'disabled'}>${svg('next', 22, 2.5)}</button></div>`;
}
const jump = (on, act, text) => fold(on, `<div class="row" style="justify-content:center;padding:4px"><button type="button" class="jump" data-act="${act}">${svg('undo', 18, 2.4)}${text}</button></div>`);
const noEmployer = (text) => `<div class="card stack"><h2>Noch kein Arbeitgeber</h2><div class="sub">${text}</div>
  <button type="button" class="btn" data-act="newEmp">${svg('plus', 26, 2.5)}Arbeitgeber erfassen</button></div>`;

/* ---------- Zustand ---------- */
const TABS = [['home', 'Heute', 'home'], ['plan', 'Plan', 'cal'], ['hours', 'Stunden', 'chart'], ['emps', 'Arbeitgeber', 'users']];
let tab = 'home';
let view = null;   // Unterseite { name, ... } oder null
let draft = null;  // Eingaben der offenen Unterseite
const ui = { plan: { at: today(), dir: 1 }, hours: { mode: 'month', at: today(), dir: 1 }, open: null, ask: null, touched: new Set(), chip: {}, day: today() };

/* ---------- Heute ---------- */
function shiftCard(s, { current, old }) {
  const e = emp(s.emp);
  const isOpen = s.status === 'plan';
  if (!isOpen) ui.chip[s.id] = s.status === 'done'
    ? `<span class="chip good">${svg('check', 18, 3)}${dauer(mins(s))}</span>` : '<span class="chip">Ausgefallen</span>';
  const who = `${av(e)}<span class="stack g2"><span class="name wrap">${esc(e.name)}</span>${old ? `<span class="sub">${longDay(s.day)}</span>` : ''}<span class="sub">${span(s)}</span></span>`;
  const asking = isOpen && !!ui.ask && ui.ask.id === s.id;
  const o = asking ? ui.ask : { ...newWork(s), from: s.from, part: s.part, error: '' };
  const d = `data-id="${esc(s.id)}" data-day="${s.day}"`;
  return `<div class="card shift ${isOpen && current ? 'current' : ''}" data-key="s-${esc(s.id)}">
    <div class="row between"><button type="button" class="plainbtn row grow" data-act="toggle" ${d} ${isOpen ? `aria-expanded="${!!current}"` : 'disabled'}>${who}</button>${old ? (isOpen ? `<span class="turn ${current ? 'on' : ''}">${svg('down', 24, 2.6)}</span>` : '') : routeBtn(e)}</div>
    ${fold(isOpen && current && !asking, `<div class="pad stack" style="gap:12px">
      <button type="button" class="btn" data-act="done" ${d}>${svg('check', 26, 2.5)}Einsatz erledigt</button>
      <div class="row g8"><button type="button" class="btn secondary duo" data-act="shift" ${d}>Startzeit ändern</button><button type="button" class="btn secondary duo" data-act="out" ${d}>Einsatz ausgefallen</button></div></div>`)}
    ${fold(asking, `<div class="pad stack" style="gap:12px">${workBlock(o, 'ask', lastMins(s.emp, s.day, s.id))}
      <div>${fold(!!o.error, `<div class="error" role="alert" style="margin-bottom:12px">${esc(o.error)}</div>`)}<button type="button" class="btn" data-act="saveAsk" ${d}>${svg('check', 26, 2.5)}Speichern</button></div>
      <button type="button" class="link" style="margin:0 auto" data-act="stopAsk">Abbrechen</button></div>`)}
    ${fold(!isOpen, `<div class="pad row g8"><span data-an="pop" data-now="${s.status}">${ui.chip[s.id] || ''}</span><button type="button" class="link" data-act="undo" ${d}>${svg('undo', 20)}Rückgängig</button></div>`)}
  </div>`;
}
function viewHome() {
  const day = today();
  const list = shiftsOn(day);
  const open = list.filter((s) => s.status === 'plan');
  const backlog = db.employers.length ? shiftsIn(addDays(day, -LOOKBACK), addDays(day, -1)).filter((s) => ui.touched.has(s.id) && s.status !== 'plan').concat(openBefore(day))
    .sort((a, b) => a.day.localeCompare(b.day) || a.from - b.from) : [];
  const first = open[0] && open[0].id;
  const sub = !list.length ? 'Kein Einsatz geplant' : !open.length ? 'Alles erledigt'
    : open.length < list.length ? `Noch ${open.length} ${open.length === 1 ? 'Einsatz' : 'Einsätze'} geplant` : `${list.length} ${list.length === 1 ? 'Einsatz' : 'Einsätze'} geplant`;
  let next = '';
  if (!list.length && activeEmps().length) {
    const n = shiftsIn(addDays(day, 1), addDays(day, 28)).find((s) => s.status === 'plan');
    next = `<div class="card stack"><h2>Heute frei</h2><div class="sub">${n ? `Nächster Einsatz: ${longDay(n.day)}, ${span(n)}, ${esc(emp(n.emp).name)}` : 'Im Tab «Plan» lassen sich Einsätze eintragen.'}</div></div>`;
  }
  return `<div class="row between" style="align-items:flex-start"><div class="stack g4"><div class="sub">${longDay(day)}</div><h1>Heute</h1><div class="sub">${activeEmps().length ? sub : ''}</div></div>
    <button type="button" class="round" data-act="settings" aria-label="Einstellungen">${svg('gear', 26)}</button></div>
  ${activeEmps().length || list.length ? '' : noEmployer('Zuerst einen Arbeitgeber mit Tagen und Stundensatz erfassen. Danach erscheinen die Einsätze hier von selbst.')}
  ${list.map((s) => shiftCard(s, { current: s.id === first || ui.open === s.id || (!!ui.ask && ui.ask.id === s.id) })).join('')}${next}
  ${backlog.length ? `<h2 data-key="bl" style="margin-top:8px">Noch nicht bestätigt</h2>${backlog.map((s) => shiftCard(s, { current: ui.open === s.id || (!!ui.ask && ui.ask.id === s.id), old: true })).join('')}` : ''}`;
}

/* ---------- Plan ---------- */
function viewPlan() {
  const from = monday(ui.plan.at), to = addDays(from, 6), now = today();
  const all = shiftsIn(from, to);
  const past = to < now;
  const count = all.filter((s) => s.status !== 'out').length;
  const rows = DAYS.map((_, i) => {
    const day = addDays(from, i);
    const es = all.filter((s) => s.day === day).map((s) => {
      const e = emp(s.emp), r = s.rule && e.rules.find((x) => x.id === s.rule);
      const info = s.status === 'out' ? 'ausgefallen' : `${span(s)}${s.status === 'done' ? ` · ${dauer(mins(s))}` : r && r.every === 2 ? ' · alle 2 Wochen' : ''}`;
      return `<button type="button" class="ent c${e.color} ${s.status === 'out' ? 'out' : ''}" data-act="shift" data-id="${esc(s.id)}" data-day="${day}"><span class="grow"><b class="wrap">${esc(e.name)}</b><span>${info}</span></span>${s.status === 'done' ? svg('check', 20, 3) : ''}</button>`;
    }).join('') + ideasOn(day).map(({ e, r }) => `<button type="button" class="ent idea" data-act="planIdea" data-id="${esc(r.id)}" data-day="${day}" aria-label="${esc(e.name)} am ${longDay(day)} einplanen"><span class="grow"><b class="wrap">${esc(e.name)} einplanen?</b><span>${span(r)}</span></span>${svg('plus', 20, 3)}</button>`).join('');
    return `<div class="day ${day === now ? 'today' : ''}"><div class="dl"><span class="wd" style="color:${day === now ? 'var(--accent)' : 'var(--text)'}">${DAY2[i]}</span><span>${parseDay(day).getDate()}.</span></div>
      <div class="es">${es || `<button type="button" class="free" data-act="newShift" data-day="${day}" aria-label="${longDay(day)}: frei, Einsatz planen">frei</button>`}</div></div>`;
  }).join('');
  const a = parseDay(from), b = parseDay(to);
  const title = a.getMonth() === b.getMonth() ? `${a.getDate()}. – ${dayMonth(to)}` : `${a.getDate()}. ${MONTHS[a.getMonth()].slice(0, 3)} – ${b.getDate()}. ${MONTHS[b.getMonth()].slice(0, 3)}`;
  return `<h1>Plan</h1>${periodBar('plan', title, past ? `${std(sumHours(all.filter((s) => s.status === 'done')))} gearbeitet` : `${count} ${count === 1 ? 'Einsatz' : 'Einsätze'}`, ui.plan.at, true, 'Woche', ui.plan.dir)}
  ${jump(from !== monday(now), 'planNow', 'Zur aktuellen Woche')}
  <div class="week"><div data-an="slide" data-dir="${ui.plan.dir}" data-now="${from}">${rows}</div></div>
  <button type="button" class="btn" data-act="newShift">${svg('plus', 26, 2.5)}Einsatz planen</button>`;
}

/* ---------- Stunden ---------- */
function hoursPeriod() {
  const { mode, at } = ui.hours, now = today();
  const from = mode === 'week' ? monday(at) : monthStart(at), to = mode === 'week' ? addDays(from, 6) : monthEnd(at);
  const a = parseDay(from);
  const title = mode === 'month' ? `${MONTHS[a.getMonth()]} ${a.getFullYear()}`
    : a.getMonth() === parseDay(to).getMonth() ? `${a.getDate()}. – ${dayMonth(to)}` : `${a.getDate()}. ${MONTHS[a.getMonth()].slice(0, 3)} – ${parseDay(to).getDate()}. ${MONTHS[parseDay(to).getMonth()].slice(0, 3)}`;
  return { from, to, title, current: from <= now && now <= to };
}
function viewHours() {
  const p = hoursPeriod(), { mode, dir } = ui.hours;
  const list = doneIn(p.from, p.to);
  const open = shiftsIn(p.from, p.to < today() ? p.to : addDays(today(), -1)).filter((s) => s.status === 'plan').length;
  const rows = db.employers.filter((e) => !e.archived || list.some((s) => s.emp === e.id)).map((e) => {
    const l = list.filter((s) => s.emp === e.id);
    return `<button type="button" class="card row" data-key="h-${e.id}" data-act="emp" data-id="${e.id}" style="padding:14px;text-align:left">${av(e, 's44')}<b class="grow wrap" style="font-size:19px;line-height:1.2">${esc(e.name)}</b>
      <span class="right nowrap" style="line-height:1.25" data-an="${dir ? 'slide' : 'up'}" data-dir="${dir}" data-now="${p.from}${mode}"><b style="font-size:19px;display:block">${std(sumHours(l))}</b><span class="small">CHF ${chf(moneyOf(l).sum)}</span></span></button>`;
  }).join('');
  const an = `data-an="${dir ? 'slide' : 'up'}" data-dir="${dir}" data-now="${p.from}${mode}"`;
  return `<div class="row between"><h1>Stunden</h1>${seg('hmode', [['week', 'Woche'], ['month', 'Monat']], mode, 'sm')}</div>
  ${periodBar('hours', p.title, p.current ? 'bis heute' : mode === 'week' ? 'ganze Woche' : 'ganzer Monat', ui.hours.at, !p.current, mode === 'week' ? 'Woche' : 'Monat', dir)}
  ${jump(!p.current, 'hoursNow', mode === 'week' ? 'Zur aktuellen Woche' : 'Zum aktuellen Monat')}
  <div class="card stack" style="gap:0;align-items:center;text-align:center"><span class="small">Alle Arbeitgeber zusammen</span><b style="font-size:34px;line-height:1.25" ${an}>${std(sumHours(list))}</b><span style="font-size:20px" ${an}>CHF ${chf(moneyOf(list).sum)}</span></div>
  ${open ? `<button type="button" class="hint plainbtn" style="padding:12px 16px" data-act="tab" data-v="home">${open} ${open === 1 ? 'Einsatz ist' : 'Einsätze sind'} noch nicht bestätigt und ${open === 1 ? 'zählt' : 'zählen'} hier nicht mit. <b style="color:var(--accent)">Ansehen</b></button>` : ''}
  ${rows || noEmployer('Sobald Einsätze erledigt sind, stehen die Stunden hier.')}
  ${db.employers.length ? `<button type="button" class="btn" data-act="report">${svg('share', 24)}<span>Bericht erstellen und<br>per Mail senden</span></button>` : ''}`;
}

/* ---------- Arbeitgeber ---------- */
function ruleDays(e) { return [...new Set(activeRules(e).map((r) => DAY2[r.wd]))].join(', ') || 'keine festen Tage'; }
function viewEmps() {
  return `<h1>Arbeitgeber</h1>${activeEmps().map((e) => `<div class="card row" data-key="e-${e.id}" style="padding:14px;gap:10px">
    <button type="button" class="plainbtn row grow" data-act="emp" data-id="${e.id}">${av(e)}<span class="stack g2" style="line-height:1.25"><b class="wrap" style="font-size:20px">${esc(e.name)}</b><span class="small">${ruleDays(e)}</span><span class="small">CHF ${chf(e.rate)} pro Std.</span></span></button>${routeBtn(e)}</div>`).join('')
    || '<div class="sub">Hier stehen alle Arbeitgeber mit Tagen, Stundensatz und Adresse.</div>'}
  <button type="button" class="btn secondary" data-act="newEmp">${svg('plus', 22, 2.5)}Arbeitgeber hinzufügen</button>`;
}
function viewEmp() {
  const e = emp(view.id);
  if (!e) return null;
  const now = today(), rules = activeRules(e);
  const line = (l, r) => `<div class="row between"><span>${l}</span><b class="nowrap">${r}</b></div>`;
  return `${backBtn()}<div class="row" style="gap:14px">${av(e, 's60')}<h1 class="wrap" style="font-size:30px">${esc(e.name)}</h1></div>
  ${e.address.trim() ? `<a class="card row between" href="${esc(mapsUrl(e))}" target="_blank" rel="noopener" style="text-decoration:none;color:var(--text);border:3px solid var(--accent)">
    <span class="stack g2"><span class="small">Adresse</span><b class="wrap" style="font-size:20px;line-height:1.3">${esc(e.address).replace(/,\s*/g, '<br>')}</b><b style="color:var(--accent)">Route in Karten öffnen</b></span><span style="color:var(--accent);display:flex">${svg('route', 40)}</span></a>` : ''}
  <div class="card stack" style="gap:12px"><h2>Feste Einsätze</h2>${rules.map((r) => `<div class="row between"><span style="line-height:1.3"><b style="font-size:19px;display:block">${DAYS[r.wd]}</b><span class="small">${r.every === 0 ? 'individuell' : r.every === 2 ? `alle 2 Wochen, ab ${dmy(nextOf(r)).replace(/\d{4}$/, '')}` : r.start > now ? `jede Woche, ab ${dmy(nextOf(r)).replace(/\d{4}$/, '')}` : 'jede Woche'}</span></span><b class="nowrap right">${span(r)}</b></div>`).join('') || '<span class="sub">Keine festen Tage erfasst.</span>'}</div>
  <div class="card stack">${line('Stundensatz', `CHF ${chf(e.rate)}`)}${line('Diese Woche', std(sumHours(doneIn(monday(now), addDays(monday(now), 6), e.id))))}${line(MONTHS[parseDay(now).getMonth()], std(sumHours(doneIn(monthStart(now), monthEnd(now), e.id))))}</div>
  <button type="button" class="btn secondary" data-act="editEmp" data-id="${e.id}">${svg('pen', 22)}Bearbeiten</button>`;
}

/* ---------- Arbeitgeber erfassen und bearbeiten ---------- */
function empDraft() {
  const e = view.id && emp(view.id);
  const rows = e ? activeRules(e).map((r) => ({ id: r.id, wd: r.wd, on: true, from: r.from, part: r.part || null, every: r.every, next: nextOf(r) })) : [];
  DAYS.forEach((_, wd) => { if (!rows.some((r) => r.wd === wd)) rows.push({ id: 'neu' + wd, wd, on: false, neu: true, from: 480, part: null, every: 1, next: nextOn(wd, today()) }); });
  rows.sort((a, b) => a.wd - b.wd || a.from - b.from);
  return { name: e ? e.name : '', address: e ? e.address : '', rate: e ? chf(e.rate).replace('’', '') : '', rows, retro: 'now', error: '' };
}
// Einzelne Felder zum Auswählen der Wiederholung
const choices = (act, opts, cur) => opts.map(([v, l]) => `<button type="button" class="pick opt" data-act="${act}" data-v="${v}" aria-pressed="${v === cur}"><span>${l}</span>${svg('check', 24, 3)}</button>`).join('');
const IDEA_HINT = '<div class="small" style="padding-top:8px">Du planst Woche für Woche: Im «Plan» steht der Tag als Vorschlag. Antippen, wenn du arbeitest.</div>';
const EVERY = { 1: 'Jede Woche', 2: 'Alle 2 Wochen', 0: 'Individuell' };
const parseRate = (t) => { const s = String(t).replace(/[’'\s]|chf/gi, '').replace(',', '.'); return s === '' ? 0 : /^\d+(\.\d{1,2})?$/.test(s) ? +s : NaN; };
function viewEditEmp() {
  draft ??= empDraft();
  const e = view.id && emp(view.id), d = draft;
  if (view.id && !e) return null;
  const field = (id, l, type, ph, extra = '') => `<label class="stack" style="gap:6px"><span class="lab">${l}</span><input class="input" id="f-${id}" type="${type}" value="${esc(d[id])}" data-inp="${id}" placeholder="${ph}" autocomplete="off" ${extra}></label>`;
  const rateChanged = !!e && parseRate(d.rate) >= 0 && parseRate(d.rate) !== e.rate && Object.values(db.shifts).some((s) => s.emp === e.id && s.status === 'done');
  const row = (r) => {
    const old = !r.neu && e && e.rules.find((x) => x.id === r.id);
    const base = nextOn(r.wd, old && old.start > today() ? old.start : today()), alt = addDays(base, 7);
    const lab = (s) => `${DAY2[r.wd]} ${dayMonth(s)}`;
    return fold(r.on, `<div style="padding-top:10px"><div class="rule stack">
      <div style="line-height:1.3"><b style="font-size:19px;display:block">${DAYS[r.wd]}</b><span class="small">${span(r)} · ${EVERY[r.every].replace(/^./, (c) => c.toLowerCase())}</span></div>
      <label class="stack g4"><b>Startzeit</b><input class="input dur" type="time" value="${r.part ? '' : hm(r.from)}" data-chg="ruleTime" data-id="${r.id}" aria-label="${DAYS[r.wd]}: Startzeit"></label>
      ${r.part ? `<div class="small">Bisher «${PARTS[r.part]}». Bitte einmal eine Startzeit wählen.</div>` : ''}
      <div><div class="stack g8"><b>Wie oft?</b>${choices(`every:${r.id}`, [1, 2, 0].map((v) => [v, EVERY[v]]), r.every)}</div>
        ${fold(r.every === 0, IDEA_HINT)}
        ${fold(r.every === 2, `<div class="stack g4" style="padding-top:10px"><span class="small">Nächstes Mal am</span>${seg(`next:${r.id}`, [[base, lab(base)], [alt, lab(alt)]], r.next)}</div>`)}</div>
    </div></div>`, 'r-' + r.id);
  };
  return `${backBtn()}<h1 style="font-size:32px">${e ? 'Bearbeiten' : 'Arbeitgeber erfassen'}</h1>
  ${field('name', 'Name', 'text', 'z. B. Familie Keller', 'autocapitalize="words"')}
  ${field('address', 'Adresse', 'text', 'Strasse Nr., PLZ Ort', 'autocapitalize="words"')}
  <div><label class="row between"><span class="lab">Stundensatz in CHF</span><input class="input rate" id="f-rate" type="text" inputmode="decimal" value="${esc(d.rate)}" data-inp="rate" placeholder="0.00" autocomplete="off"></label>
  ${fold(rateChanged, `<div class="stack g8" style="padding-top:12px"><span class="small">Der neue Stundensatz gilt</span>${seg('retro', [['now', 'Ab jetzt'], ['all', 'Auch für bisherige']], d.retro)}</div>`)}</div>
  <div><div class="stack"><div class="stack g2"><span class="lab">Wann arbeitest du hier?</span><span class="small">Tage antippen</span></div>
    <div class="wds">${DAYS.map((n, wd) => `<button type="button" data-act="wd" data-v="${wd}" aria-label="${n}" aria-pressed="${d.rows.some((r) => r.wd === wd && r.on)}">${DAY2[wd]}</button>`).join('')}</div></div>
    ${d.rows.map(row).join('')}</div>
  ${fold(!!d.error, `<div class="error" role="alert">${esc(d.error)}</div>`)}
  <button type="button" class="btn" data-act="saveEmp">${svg('check', 26, 2.5)}Speichern</button>
  ${e ? '<button type="button" class="btn danger" data-act="delEmp">Arbeitgeber entfernen</button>' : ''}`;
}
function saveEmp() {
  const d = draft, rate = parseRate(d.rate), name = d.name.trim();
  const on = d.rows.filter((r) => r.on);
  const twice = on.find((a) => on.some((b) => a !== b && a.wd === b.wd && overlap(a, b)));
  d.error = !name ? 'Bitte einen Namen eingeben.' : Number.isNaN(rate) ? 'Der Stundensatz ist keine gültige Zahl, zum Beispiel 32.50.'
    : twice ? `${DAYS[twice.wd]}: Zwei Einsätze haben dieselbe Startzeit.` : '';
  if (d.error) { render(); return; }
  let e = view.id && emp(view.id);
  if (!e) {
    const used = activeEmps().map((x) => x.color);
    const color = [...Array(COLORS).keys()].find((c) => !used.includes(c)) ?? db.employers.length % COLORS;
    e = { id: uid(), name, address: '', rate, color, archived: false, rules: [] };
    db.employers.push(e);
  }
  if (rate !== e.rate && d.retro === 'all') Object.values(db.shifts).forEach((s) => { if (s.emp === e.id && s.status === 'done') s.rate = rate; });
  Object.assign(e, { name, address: d.address.trim(), rate });
  d.rows.forEach((r) => {
    const old = e.rules.find((x) => x.id === r.id);
    const next = { wd: r.wd, from: r.from, part: r.part, every: r.every, anchor: r.next };
    if (!old) { if (r.on) e.rules.push({ id: uid(), ...next, start: today(), end: null }); return; }
    if (!r.on) replaceRule(e, old, null);
    else if (old.from !== r.from || (old.part || null) !== r.part || old.every !== r.every || (r.every === 2 && !occurs({ ...old, start: '0000-01-01' }, r.next))) replaceRule(e, old, next);
  });
  save(); toast('Gespeichert'); back();
}
async function deleteEmp() {
  const e = emp(view.id);
  const has = Object.values(db.shifts).some((s) => s.emp === e.id && s.status === 'done');
  if (!await ask(`${e.name} entfernen?`, has ? 'Künftige Einsätze verschwinden aus dem Plan. Die bisherigen Stunden bleiben in «Stunden» und in den Berichten.' : 'Der Arbeitgeber und alle geplanten Einsätze werden gelöscht.', 'Entfernen')) return;
  if (has) {
    [...e.rules].forEach((r) => { if (!r.end) replaceRule(e, r, null); });
    Object.values(db.shifts).forEach((s) => { if (s.emp === e.id && s.status === 'plan' && s.day >= today()) delete db.shifts[s.id]; });
    e.archived = true;
  } else {
    Object.values(db.shifts).forEach((s) => { if (s.emp === e.id) delete db.shifts[s.id]; });
    db.employers = db.employers.filter((x) => x !== e);
  }
  save(); toast('Entfernt'); back(2);
}

/* ---------- Einsatz ändern ---------- */
const TAKEN = 'Zu dieser Startzeit ist bei diesem Arbeitgeber schon ein Einsatz eingetragen.';
function viewShift() {
  const s = findShift(view.id, view.day);
  if (!s) return null;
  draft ??= { from: s.from, part: s.part || null, done: s.status === 'done', ...newWork(s), note: s.note, error: '' };
  const d = draft, e = emp(s.emp), v = worked(d);
  return `${backBtn()}<div class="stack g2"><h1 style="font-size:32px">${s.status === 'done' ? 'Einsatz anpassen' : 'Startzeit ändern'}</h1><span class="sub wrap">${esc(e.name)} · ${longDay(s.day)}${s.status === 'out' ? ' · ausgefallen' : d.part ? ` · ${PARTS[d.part]}` : ''}</span></div>
  ${startField(d)}
  ${fold(d.done, `<div class="stack">${workBlock(d, 'draft', lastMins(s.emp, s.day, s.id))}<div class="hint row between"><b style="font-size:22px">${v ? dauer(v) : '–'}</b><span>${v ? `CHF ${chf(round2(v / 60) * (s.rate ?? e.rate))}` : ''}</span></div></div>`)}
  <label class="stack" style="gap:6px"><span class="row between"><b>Notiz</b><span class="small">freiwillig</span></span><input class="input" id="f-note" type="text" value="${esc(d.note)}" data-inp="note" maxlength="200" placeholder="z. B. Fenster geputzt"></label>
  ${fold(!!d.error, `<div class="error" role="alert">${esc(d.error)}</div>`)}
  <button type="button" class="btn" data-act="saveShift">${svg('check', 26, 2.5)}Speichern</button>
  ${!d.done && s.day <= today() ? '<button type="button" class="btn secondary" data-key="dn" data-act="markDone">Einsatz erledigt</button>' : ''}
  ${s.status !== 'out' ? '<button type="button" class="btn secondary" data-key="ou" data-act="outShift">Einsatz ausgefallen</button>' : ''}
  ${isAuto(s) ? '' : '<button type="button" class="btn danger" data-key="de" data-act="delShift">Einsatz löschen</button>'}`;
}
function saveShift() {
  const s = findShift(view.id, view.day), d = draft, v = worked(d);
  d.error = d.done && !v ? workError(d) : clash(s.emp, s.day, d, s.id) ? TAKEN : '';
  if (d.error) { render(); return; }
  const patch = { from: d.from, part: d.part, note: d.note.trim() };
  if (d.done) { finish(s, v, patch); ui.touched.add(s.id); toast(`${dauer(v)} notiert`); }
  else { putShift(s, { ...patch, status: 'plan', to: null, pause: 0, rate: null }); toast('Gespeichert'); }
  back();
}

/* ---------- Einsatz planen ---------- */
// Ein einzelner Einsatz an einem vergangenen Tag wird gleich mit den Stunden eingetragen
const isPast = (d) => d.rep === 'once' && d.day < today();
function viewNewShift() {
  const list = activeEmps();
  if (!list.length) return `${backBtn()}<h1 style="font-size:32px">Einsatz planen</h1>${noEmployer('Für einen Einsatz braucht es zuerst einen Arbeitgeber.')}`;
  draft ??= { emp: list.length === 1 ? list[0].id : null, day: view.day || today(), from: 540, part: null, rep: 'once', by: db.settings.by, ...workFor(0, 540), error: '' };
  const d = draft, past = isPast(d);
  return `${backBtn()}<h1 style="font-size:32px">Einsatz planen</h1>
  <div class="stack g8"><b>Bei wem?</b>${list.map((e) => `<button type="button" class="pick" data-act="pick" data-id="${e.id}" aria-pressed="${d.emp === e.id}">${av(e, 's36')}<span class="wrap">${esc(e.name)}</span>${d.emp === e.id ? svg('check', 24, 3) : ''}</button>`).join('')}</div>
  <div class="stack g8"><b>Wann?</b><label class="field"><span>${longDay(d.day)}</span>${svg('cal')}<input class="over" type="date" value="${d.day}" data-chg="newDay" aria-label="Tag wählen"></label></div>
  ${startField(d)}
  <div><div class="stack g8"><b>Wie oft?</b>${choices('rep', [['once', 'Nur einmal'], [1, EVERY[1]], [2, EVERY[2]], [0, EVERY[0]]], d.rep)}</div>
    ${fold(d.rep === 0, IDEA_HINT.replace('Du planst', 'Dieser Einsatz wird eingetragen. Danach planst du'))}</div>
  ${fold(past, workBlock(d, 'draft', d.emp ? lastMins(d.emp, d.day) : 0))}
  ${fold(!!d.error, `<div class="error" role="alert">${esc(d.error)}</div>`)}
  <button type="button" class="btn" data-act="saveNew">${svg('check', 26, 2.5)}Einsatz ${past ? 'eintragen' : 'planen'}</button>`;
}
// Trifft ein neuer fester Einsatz irgendwann auf einen bestehenden festen Einsatz?
const ruleClash = (e, d) => activeRules(e).some((r) => r.wd === weekday(d.day) && overlap(r, d)
  && (d.rep === 0 || r.every === 0 ? d.rep === r.every : r.every === 1 || d.rep === 1 || (diffDays(r.anchor, d.day) / 7) % 2 === 0));
function saveNew() {
  const d = draft, e = emp(d.emp);
  d.error = !e ? 'Bitte einen Arbeitgeber antippen.' : isPast(d) && !worked(d) ? workError(d) : clash(e.id, d.day, d) || (d.rep !== 'once' && ruleClash(e, d)) ? TAKEN : '';
  if (d.error) { render(); return; }
  if (d.rep !== 'once') {
    const id = uid();
    e.rules.push({ id, wd: weekday(d.day), from: d.from, part: d.part, every: d.rep, start: d.day, end: null, anchor: d.day });
    // Individuell: Der gewählte Tag ist geplant, alle weiteren sind nur Vorschläge
    if (d.rep === 0) putShift({ id: `${id}@${d.day}`, emp: e.id, day: d.day, from: d.from, to: null, part: d.part, pause: 0, note: '', rule: id }, { status: 'plan', rate: null });
    save(); toast(d.rep === 0 ? 'Einsatz geplant' : 'Einsätze geplant');
  } else {
    const s = { id: uid(), emp: e.id, day: d.day, from: d.from, to: null, part: d.part, pause: 0, note: '', rate: null, rule: null };
    if (isPast(d)) { finish(s, worked(d)); toast(`${dauer(worked(d))} notiert`); }
    else { putShift(s, { status: 'plan' }); toast('Einsatz geplant'); }
  }
  ui.plan = { at: d.day, dir: d.day >= ui.plan.at ? 1 : -1 };
  back();
}

/* ---------- Bericht ---------- */
function reportDraft() {
  const p = view.from ? view : { from: monthStart(today()), to: monthEnd(today()) };
  const with_ = (id) => doneIn(p.from, p.to, id).length;
  const list = db.employers.filter((e) => !e.archived || with_(e.id));
  const e = list.find((x) => with_(x.id)) || list[0] || db.employers[0];
  const d = { emp: e.id, range: '', from: p.from, to: p.to };
  const hit = ranges().find((r) => r.from === p.from && r.to === p.to);
  d.range = hit ? hit.id : 'x';
  return d;
}
function ranges() {
  const w = monday(today()), l = [{ id: 'w0', t: 'Diese Woche', from: w, to: addDays(w, 6) }, { id: 'w1', t: 'Letzte Woche', from: addDays(w, -7), to: addDays(w, -1) }];
  for (let i = 0; i < 13; i++) { const m = addMonths(today(), -i), a = parseDay(m); l.push({ id: 'm' + m, t: `${MONTHS[a.getMonth()]} ${a.getFullYear()}`, s: `${a.getMonth() === 4 || MONTHS[a.getMonth()].length < 5 ? MONTHS[a.getMonth()] : MONTHS[a.getMonth()].slice(0, 3) + '.'} ${a.getFullYear()}`, from: m, to: monthEnd(m) }); }
  return l;
}
function reportData(d) {
  const list = doneIn(d.from, d.to, d.emp), e = emp(d.emp);
  const hit = ranges().find((r) => r.id === d.range);
  const title = hit && d.range[0] === 'm' ? hit.t : `${dmy(d.from)} – ${dmy(d.to)}`;
  return { e, list, title, total: sumHours(list), money: moneyOf(list), notes: list.filter((s) => s.note) };
}
function viewReport() {
  if (!db.employers.length) return null;
  draft ??= reportDraft();
  const d = draft, r = reportData(d), m = db.settings.money;
  const short = (s) => { const x = parseDay(s); return `${DAY2[weekday(s)]} ${x.getDate()}.${x.getMonth() + 1}.`; };
  const sel = (chg, opts, cur, label) => `<label class="stack g4"><span class="small">${label}</span><span class="selbox"><select class="input" data-chg="${chg}">${opts.map(([v, t]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>${svg('down', 18, 2.6)}</span></label>`;
  return `${backBtn()}<h1 style="font-size:32px">Bericht</h1>
  <div><div class="cols2">${sel('repEmp', db.employers.map((e) => [e.id, e.name]), d.emp, 'Für wen?')}${sel('repRange', [...ranges().map((x) => [x.id, x.s || x.t]), ['x', 'Von – Bis']], d.range, 'Zeitraum')}</div>
  ${fold(d.range === 'x', `<div class="cols2" style="padding-top:10px">${[['from', 'Von'], ['to', 'Bis']].map(([k, l]) => `<label class="stack g4"><span class="small">${l}</span><input class="input" type="date" value="${d[k]}" data-chg="repDate" data-k="${k}"></label>`).join('')}</div>`)}</div>
  <div class="card stack"><div class="stack g2"><h2>Stunden ${r.title}</h2><span class="small wrap">${esc(r.e.name)}</span></div>
  ${r.list.length ? `<div><table class="t"><thead><tr><th scope="col">Tag</th><th scope="col">Beginn</th><th scope="col" class="right">Stunden</th></tr></thead>
    <tbody>${r.list.map((s) => `<tr><th scope="row" class="nowrap">${short(s.day)}</th><td>${s.part ? PARTS[s.part] : hm(s.from)}</td><td class="right">${hours(s)}</td></tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">Total</th><td></td><td class="right">${r.total}</td></tr></tfoot></table>
    ${fold(m, `<div class="hint" style="padding:10px 12px;font-size:17px">${r.money.parts.map((p) => `<div class="row between"><span>${p.h} × CHF ${chf(p.rate)}</span><b class="nowrap">CHF ${chf(p.sum)}</b></div>`).join('')}${r.money.parts.length > 1 ? `<div class="row between"><b>Total</b><b>CHF ${chf(r.money.sum)}</b></div>` : ''}</div>`)}</div>
    ${r.notes.map((s) => `<span class="small wrap" style="color:var(--text)"><b>${short(s.day)}</b> ${esc(s.note)}</span>`).join('')}` : '<span class="sub">Keine erledigten Einsätze in diesem Zeitraum.</span>'}</div>
  <label class="check"><input type="checkbox" data-chg="money" ${m ? 'checked' : ''}>Betrag in CHF anzeigen</label>
  <button type="button" class="btn" data-act="pdf" ${r.list.length ? '' : 'disabled'}>${svg('share', 24)}Als PDF senden</button>
  <span class="small" style="text-align:center">Per Mail, WhatsApp oder zum Drucken</span>`;
}

/* ---------- Bericht als PDF (direkt auf dem iPhone erzeugt, wie im Blutdruck-Tagebuch) ---------- */
const HELV_W = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const WIN_ANSI = { '€': 0x80, '…': 0x85, 'Š': 0x8A, 'Ž': 0x8E, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '„': 0x84, '•': 0x95, '–': 0x96, '—': 0x97, 'š': 0x9A, 'ž': 0x9E, 'đ': 100, 'Đ': 68, 'ł': 108, 'Ł': 76, 'ı': 105 };
function pdfChars(t) {
  let out = '';
  for (const ch of String(t).normalize('NFC')) {
    const code = (c) => WIN_ANSI[c] ?? (c.charCodeAt(0) < 256 && c.length === 1 ? c.charCodeAt(0) : null);
    const x = String.fromCharCode(code(ch) ?? code(ch.normalize('NFD')[0]) ?? 63); // ć → c, ğ → g
    out += x === '\\' || x === '(' || x === ')' ? '\\' + x : x;
  }
  return out;
}
function pdfWidth(t, size, bold) {
  let w = 0;
  for (const ch of String(t)) { const c = ch.charCodeAt(0); w += c >= 32 && c <= 126 ? HELV_W[c - 32] : ch === '’' ? 222 : 556; }
  return w * size / 1000 * (bold ? 1.06 : 1);
}
function pdfWrap(t, size, max, bold) {
  const lines = []; let cur = '';
  String(t || '').split(/\s+/).filter(Boolean).forEach((w) => {
    while (pdfWidth(w, size, bold) > max) { // sehr lange Wörter trennen
      if (cur) { lines.push(cur); cur = ''; }
      let n = w.length; while (n > 1 && pdfWidth(w.slice(0, n), size, bold) > max) n--;
      lines.push(w.slice(0, n)); w = w.slice(n);
    }
    const next = cur ? cur + ' ' + w : w;
    if (pdfWidth(next, size, bold) <= max) cur = next; else { lines.push(cur); cur = w; }
  });
  if (cur) lines.push(cur);
  return lines;
}
function buildReportPdf(d) {
  const r = reportData(d), W = 595, H = 842, L = 50, R = 545;
  const grey = '0.29 0.31 0.35', X = { day: L + 6, time: L + 110, hours: L + 250, note: L + 280 };
  const pages = []; let ops = []; let y = 0;
  const text = (x, yy, t, size = 10, bold = false, rgb = '0.11 0.12 0.14') => ops.push(`BT ${rgb} rg /${bold ? 'F2' : 'F1'} ${size} Tf ${x.toFixed(1)} ${yy.toFixed(1)} Td (${pdfChars(t)}) Tj ET`);
  const rtext = (x, yy, t, size, bold, rgb) => text(x - pdfWidth(t, size, bold && /[a-z]/.test(t)), yy, t, size, bold, rgb);
  const line = (yy, g = 0.82, w = 0.6) => ops.push(`${g} G ${w} w ${L} ${yy.toFixed(1)} m ${R} ${yy.toFixed(1)} l S`);
  const newPage = () => { if (ops.length) pages.push(ops); ops = []; y = H - 64; };
  const head = () => {
    ops.push(`0.92 0.96 0.93 rg ${L} ${(y - 6).toFixed(1)} ${R - L} 20 re f`);
    text(X.day, y, 'Tag', 9.5, true, grey); text(X.time, y, 'Beginn', 9.5, true, grey); rtext(X.hours, y, 'Stunden', 9.5, true, grey); text(X.note, y, 'Notiz', 9.5, true, grey);
    y -= 24;
  };
  const need = (h, again) => { if (y - h < 60) { newPage(); if (again) head(); } };
  newPage();
  text(L, y, 'Stundenbericht', 22, true); y -= 26;
  pdfWrap(r.e.name, 13, R - L, true).forEach((l) => { text(L, y, l, 13, true); y -= 17; });
  if (r.e.address) pdfWrap(r.e.address, 11, R - L).forEach((l) => { text(L, y, l, 11, false, grey); y -= 15; });
  y -= 4;
  text(L, y, `Zeitraum ${dmy(d.from)} – ${dmy(d.to)}  ·  erstellt am ${dmy(today())}`, 11, false, grey); y -= 30;
  head();
  r.list.forEach((s, i) => {
    const note = pdfWrap(s.note, 9.5, R - X.note);
    const h = Math.max(1, note.length) * 12 + 8;
    need(h, true);
    text(X.day, y, `${DAY2[weekday(s.day)]} ${dmy(s.day)}`, 10, true); text(X.time, y, s.part ? PARTS[s.part] : hm(s.from), 10);
    rtext(X.hours, y, hours(s).toFixed(2), 10); note.forEach((l, k) => text(X.note, y - k * 12, l, 9.5));
    y -= h;
    const next = r.list[i + 1], week = next && monday(next.day) !== monday(s.day);
    line(y + 9, week || !next ? 0.55 : 0.86, week || !next ? 1 : 0.4); y -= 4;
  });
  need(30 + (db.settings.money ? 20 * r.money.parts.length + 24 : 0)); y -= 6;
  text(X.day, y, 'Total Stunden', 12, true); rtext(X.hours, y, r.total.toFixed(2), 12, true); y -= 24;
  if (db.settings.money) {
    r.money.parts.forEach((p) => { text(X.day, y, `${p.h.toFixed(2)} Std. × CHF ${chf(p.rate)}`, 11); rtext(X.hours, y, `CHF ${chf(p.sum)}`, 11, r.money.parts.length === 1); y -= 18; });
    if (r.money.parts.length > 1) { text(X.day, y, 'Total', 12, true); rtext(X.hours, y, `CHF ${chf(r.money.sum)}`, 12, true); }
  }
  pages.push(ops);
  const objs = [], add = (b) => objs.push(b);
  add('<< /Type /Catalog /Pages 2 0 R >>'); add('');
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = pages.map((po, i) => {
    const stream = [...po, `BT 0.45 0.47 0.5 rg /F1 9 Tf ${L} 32 Td (${pdfChars(`Stunden-Tagebuch  ·  Seite ${i + 1} von ${pages.length}`)}) Tj ET`].join('\n');
    const c = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    return add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${c} 0 R >>`);
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offs = objs.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([Uint8Array.from(out, (c) => c.charCodeAt(0) & 0xFF)], { type: 'application/pdf' });
}
// Teilen-Menü öffnen (Mail, WhatsApp, Drucken, Dateien); ohne Teilen-Menü Datei herunterladen
async function shareFile(file) {
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e && e.name !== 'AbortError') toast('Teilen hat nicht geklappt. Bitte nochmals versuchen.'); return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return true;
}
const safeName = (t) => t.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();

/* ---------- Einstellungen ---------- */
function viewSettings() {
  return `${backBtn()}<h1 style="font-size:32px">Einstellungen</h1>
  <div class="card stack"><h2>Daten sichern</h2><span class="small">Alle Einsätze und Arbeitgeber in eine Datei speichern, zum Beispiel vor einem neuen iPhone.</span>
    <button type="button" class="btn secondary" data-act="backup">${svg('share', 22)}Sicherung erstellen</button>
    <label class="btn secondary" style="position:relative;cursor:pointer">Sicherung einlesen<input class="over" type="file" accept=".json,application/json" data-chg="restore" aria-label="Sicherung einlesen"></label></div>
  <div class="card stack"><h2>App-Version</h2><div class="row between"><span>Auf diesem iPhone</span><b id="verInst" data-keep>…</b></div><div class="row between"><span>Neueste</span><b id="verNew" data-keep>…</b></div>
    <span class="small">Die Einträge bleiben beim Aktualisieren erhalten.</span>
    <button type="button" class="btn secondary" data-act="update">${svg('refresh', 22)}Neueste Version laden</button></div>
  <span class="small" style="text-align:center">Alle Daten sind nur auf diesem iPhone gespeichert.</span>`;
}
const verNum = (t) => { const m = /stunden-v(\d+)/.exec(t || ''); return m ? +m[1] : 0; };
async function fillVersion() {
  const put = (id, n, none) => { const el = document.getElementById(id); if (el) el.textContent = n ? `v${n}` : none; };
  try { put('verInst', Math.max(0, ...(await caches.keys()).map(verNum)), 'unbekannt'); } catch (e) { put('verInst', 0, 'unbekannt'); }
  try { put('verNew', verNum(await (await fetch(`sw.js?versionscheck=${Date.now()}`, { cache: 'no-store' })).text()), 'unbekannt'); } catch (e) { put('verNew', 0, 'kein Internet'); }
}
async function updateNow() {
  if (!navigator.onLine) { toast('Dafür braucht es Internet.'); return; }
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg) await Promise.race([reg.update(), new Promise((r) => setTimeout(r, 4000))]);
    await Promise.all((await caches.keys()).filter((k) => k.startsWith('stunden-')).map((k) => caches.delete(k)));
  } catch (e) { /* trotzdem neu laden */ }
  location.replace(location.pathname + '?neu=' + Date.now());
}
async function restore(input) {
  const file = input.files[0];
  input.value = '';
  if (!file) return;
  let o = null;
  try { const raw = JSON.parse(await file.text()); o = raw.app === 'stunden-tagebuch' ? cleanDb(raw.data) : null; } catch (e) { /* unten */ }
  if (!o) { toast('Das ist keine Sicherung aus dieser App.'); return; }
  const n = Object.values(o.shifts).filter((s) => s.status === 'done').length;
  if (!await ask('Sicherung einlesen?', `Die Datei enthält ${o.employers.length} Arbeitgeber und ${n} erledigte Einsätze. Sie ersetzt alles, was jetzt in der App ist.`, 'Ersetzen')) return;
  db = o; save(); ui.touched.clear(); toast('Sicherung eingelesen'); render();
}

/* ---------- Anzeige aktualisieren ----------
   Die Ansichten sind Text. Beim Neuzeichnen wird nur angepasst, was sich geändert hat. So laufen
   Auf- und Zuklappen und die gleitenden Umschalter weich, und Eingabefelder behalten den Cursor. */
const $tabs = document.getElementById('tabs'), $sub = document.getElementById('sub'), $nav = document.getElementById('nav');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const anims = [];
function morph(o, n) {
  if (o.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return; }
  if (o.dataset.now !== undefined && n.dataset.now !== undefined && o.dataset.now !== n.dataset.now) anims.push([o, n.dataset.an, +n.dataset.dir || Math.sign(parseFloat(n.dataset.now) - parseFloat(o.dataset.now)) || 1]);
  for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
  for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
  if (o.dataset.keep !== undefined) return;
  morphKids(o, n);
  if (o.tagName === 'INPUT') { if (o.type === 'checkbox') o.checked = n.checked; else if (o.type !== 'file' && o.value !== n.value) o.value = n.value; }
  if (o.tagName === 'SELECT') o.value = n.value;
}
function morphKids(o, n) {
  const keyed = new Map([...o.children].filter((c) => c.dataset.key).map((c) => [c.dataset.key, c]));
  let at = o.firstChild;
  for (const c of [...n.childNodes]) {
    const key = c.nodeType === 1 && c.dataset.key;
    if (key && keyed.has(key)) { const k = keyed.get(key); if (k === at) at = at.nextSibling; else o.insertBefore(k, at); morph(k, c); continue; }
    while (at && at.nodeType === 1 && at.dataset.key && at.dataset.key !== key && ![...n.children].some((x) => x.dataset.key === at.dataset.key)) { const x = at; at = at.nextSibling; x.remove(); }
    if (at && !key && at.nodeType === c.nodeType && at.nodeName === c.nodeName && !(at.dataset && at.dataset.key)) { const x = at; at = at.nextSibling; morph(x, c); } else o.insertBefore(c, at);
  }
  while (at) { const x = at; at = at.nextSibling; x.remove(); }
}
function playAnims() {
  for (const [el, kind, dir] of anims.splice(0)) {
    if (calm.matches || !el.animate) continue;
    const from = { slide: `translateX(${40 * dir}px)`, tick: `translateY(${12 * dir}px)`, up: 'translateY(12px)', pop: 'scale(.6)' }[kind];
    el.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], { duration: kind === 'tick' || kind === 'up' ? 220 : 320, easing: kind === 'pop' ? 'cubic-bezier(.3,1.5,.5,1)' : 'cubic-bezier(.3,.7,.3,1)' });
  }
}
function paint(el, html) { const t = document.createElement(el.tagName); t.innerHTML = html; morphKids(el, t); }
const TAB_VIEW = { home: viewHome, plan: viewPlan, hours: viewHours, emps: viewEmps };
const SUB_VIEW = { emp: viewEmp, editEmp: viewEditEmp, shift: viewShift, newShift: viewNewShift, report: viewReport, settings: viewSettings };
function renderNav() {
  paint($nav, TABS.map(([id, l, i]) => `<button type="button" data-act="tab" data-v="${id}" ${tab === id ? 'aria-current="page"' : ''}>${svg(i, 28, tab === id ? 2.4 : 2)}${l}</button>`).join(''));
}
function render(fresh) {
  paint($tabs, TABS.map(([id, l]) => `<section class="tabpage" id="t-${id}" aria-label="${l}" ${id === tab ? '' : 'inert'}><div class="page">${TAB_VIEW[id]()}</div></section>`).join(''));
  renderNav();
  let html = view && SUB_VIEW[view.name]();
  if (view && !html) { view = null; html = null; }
  $tabs.inert = $nav.inert = !!view;
  if (!html) { $sub.hidden = true; $sub.innerHTML = ''; } else {
    if (fresh) { $sub.innerHTML = ''; $sub.hidden = false; $sub.classList.remove('enter'); void $sub.offsetWidth; if (fresh === 'enter') $sub.classList.add('enter'); }
    paint($sub, `<div class="page">${html}</div>`);
    if (fresh) $sub.scrollTop = 0;
  }
  playAnims();
  if (fresh && view && view.name === 'settings') fillVersion();
}

/* ---------- Navigation ---------- */
function go(v) { view = v; draft = null; history.pushState({ view: v }, ''); render('enter'); }
let leaving = false; // verhindert doppeltes Speichern bei schnellem Doppeltipp
function back(n = 1) { leaving = true; setTimeout(() => { leaving = false; }, 600); history.go(-n); }
window.addEventListener('popstate', (e) => { leaving = false; closeSheet(false); view = (e.state && e.state.view) || null; draft = null; render('plain'); });

let gliding = false;
function showTab(name, smooth = true) {
  const i = TABS.findIndex(([id]) => id === name), to = i * $tabs.clientWidth, from = $tabs.scrollLeft;
  if (tab !== name) { ui.open = null; ui.ask = null; tab = name; render(); }
  if (!smooth || calm.matches || Math.abs(to - from) < 2) { $tabs.scrollLeft = to; return; }
  // Selbst gleiten: iOS bremst «smooth» zusammen mit Einrasten unzuverlässig
  gliding = true; $tabs.style.scrollSnapType = 'none';
  const t0 = performance.now();
  const step = (t) => {
    const p = Math.min(1, Math.max(0, (t - t0) / 320));
    $tabs.scrollLeft = from + (to - from) * (1 - (1 - p) ** 3);
    if (p < 1) requestAnimationFrame(step); else { $tabs.style.scrollSnapType = ''; $tabs.scrollLeft = to; gliding = false; }
  };
  requestAnimationFrame(step);
}
$tabs.addEventListener('scroll', () => {
  if (gliding || !$tabs.clientWidth) return;
  const id = TABS[Math.max(0, Math.min(3, Math.round($tabs.scrollLeft / $tabs.clientWidth)))][0];
  if (id !== tab) { tab = id; ui.open = null; ui.ask = null; render(); }
}, { passive: true });
window.addEventListener('resize', () => showTab(tab, false));

/* ---------- Meldungen ---------- */
let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
let sheetDone = null;
function ask(title, text, yes) {
  const box = document.getElementById('sheet');
  box.innerHTML = `<div class="sheet-bg"><div class="sheet" role="alertdialog" aria-modal="true" aria-label="${esc(title)}"><h2 class="wrap" style="font-size:24px">${esc(title)}</h2><div>${esc(text)}</div>
    <button type="button" class="btn danger" data-act="sheetYes">${esc(yes)}</button><button type="button" class="btn secondary" data-act="sheetNo">Abbrechen</button></div></div>`;
  box.querySelector('[data-act="sheetNo"]').focus({ preventScroll: true });
  return new Promise((r) => { sheetDone = r; });
}
function closeSheet(v) {
  if (!sheetDone) return;
  const r = sheetDone, bg = document.querySelector('.sheet-bg'); sheetDone = null;
  bg.classList.add('closing'); setTimeout(() => bg.remove(), calm.matches ? 0 : 220);
  r(v);
}

/* ---------- Eingaben ---------- */
function setTime(k, v) {
  if (v < 0 || v > 1439) return;
  Object.assign(draft, { [k]: v, part: null, error: '' }); render();
}
const rowOf = (id) => draft.rows.find((r) => r.id === id);
const shiftOf = (b) => findShift(b.dataset.id, b.dataset.day);
const ACT = {
  back: () => back(), tab: (b) => showTab(b.dataset.v), settings: () => go({ name: 'settings' }),
  toggle: (b) => { const s = shiftOf(b); if (!s) return; ui.ask = null; ui.open = b.getAttribute('aria-expanded') === 'true' ? '-' : s.id; render(); },
  done: (b) => { const s = shiftOf(b); if (!s) return; ui.ask = { id: s.id, day: s.day, from: s.from, part: s.part || null, ...newWork(s), error: '' }; render(); },
  stopAsk: () => { ui.open = ui.ask && ui.ask.id; ui.ask = null; render(); },
  saveAsk: (b) => {
    const s = shiftOf(b), o = ui.ask;
    if (!s || !o || s.status !== 'plan') return;
    const v = worked(o);
    if (!v) { o.error = workError(o); render(); return; }
    finish(s, v); ui.touched.add(s.id); ui.open = null; ui.ask = null; toast(`${dauer(v)} notiert`); render();
  },
  by: (b, own) => {
    const o = workOwner(own), v = worked(o);
    Object.assign(o, { by: b.dataset.v, error: '' }, v ? workFor(v, o.from) : {});
    db.settings.by = o.by; save(); render(); // beim nächsten Mal gleich so anzeigen
  },
  last: (b) => { const o = workOwner(b.dataset.own); Object.assign(o, workFor(+b.dataset.v, o.from), { error: '' }); render(); },
  markDone: () => { draft.done = true; draft.error = ''; render(); },
  out: (b) => { const s = shiftOf(b); if (!s) return; setStatus(s, 'out'); ui.touched.add(s.id); ui.open = null; render(); },
  undo: (b) => { const s = shiftOf(b); if (!s) return; setStatus(s, 'plan'); ui.open = s.id; render(); },
  shift: (b) => go({ name: 'shift', id: b.dataset.id, day: b.dataset.day }),
  newShift: (b) => go({ name: 'newShift', day: b.dataset.day || (ui.plan.at > today() ? ui.plan.at : today()) }),
  newEmp: () => go({ name: 'editEmp' }), emp: (b) => go({ name: 'emp', id: b.dataset.id }), editEmp: (b) => go({ name: 'editEmp', id: b.dataset.id }),
  report: () => { const p = hoursPeriod(); go({ name: 'report', from: p.from, to: p.to }); },
  plan: (b) => { ui.plan = { at: addDays(ui.plan.at, 7 * b.dataset.v), dir: +b.dataset.v }; render(); },
  planNow: () => { ui.plan = { at: today(), dir: ui.plan.at < today() ? 1 : -1 }; render(); },
  hours: (b) => { const h = ui.hours, n = +b.dataset.v; ui.hours = { ...h, at: h.mode === 'week' ? addDays(h.at, 7 * n) : addMonths(h.at, n), dir: n }; render(); },
  hoursNow: () => { ui.hours = { ...ui.hours, at: today(), dir: 1 }; render(); },
  hmode: (b) => { const h = ui.hours, p = hoursPeriod(); if (h.mode === b.dataset.v) return; ui.hours = { mode: b.dataset.v, at: p.current ? today() : p.to, dir: 0 }; if (ui.hours.at > today()) ui.hours.at = today(); render(); },
  step: (b) => setTime(b.dataset.k, draft[b.dataset.k] + +b.dataset.v),
  saveShift, saveEmp, saveNew, delEmp: deleteEmp,
  outShift: () => { const s = findShift(view.id, view.day); setStatus(s, 'out'); ui.touched.add(s.id); toast('Einsatz ausgefallen'); back(); },
  delShift: async () => { const id = view.id; if (await ask('Einsatz löschen?', 'Der Einsatz verschwindet aus dem Plan und aus den Stunden.', 'Löschen')) { delete db.shifts[id]; save(); toast('Gelöscht'); back(); } },
  pick: (b) => { draft.emp = b.dataset.id; draft.error = ''; render(); }, rep: (b) => { draft.rep = b.dataset.v === 'once' ? 'once' : +b.dataset.v; draft.error = ''; render(); },
  wd: (b) => {
    const wd = +b.dataset.v, rows = draft.rows.filter((r) => r.wd === wd), on = !rows.some((r) => r.on);
    rows.forEach((r) => { r.on = on; });
    const like = draft.rows.find((r) => r.on && r.wd !== wd); // Zeiten vom ersten Tag vorschlagen
    if (on && like && rows[0].neu && !rows[0].seen) Object.assign(rows[0], { from: like.from, part: like.part });
    rows[0].seen = true; draft.error = ''; render();
  },
  planIdea: (b) => {
    const hit = ideasOn(b.dataset.day).find((x) => x.r.id === b.dataset.id);
    if (!hit) return;
    const { e, r } = hit;
    putShift({ id: `${r.id}@${b.dataset.day}`, emp: e.id, day: b.dataset.day, from: r.from, to: null, part: r.part || null, pause: 0, note: '', rule: r.id }, { status: 'plan', rate: null });
    toast('Einsatz geplant'); render();
  },
  every: (b, id) => { rowOf(id).every = +b.dataset.v; render(); }, next: (b, id) => { rowOf(id).next = b.dataset.v; render(); },
  retro: (b) => { draft.retro = b.dataset.v; render(); },
  pdf: () => { const r = reportData(draft); shareFile(new File([buildReportPdf(draft)], safeName(`Stunden ${r.e.name} ${r.title}`) + '.pdf', { type: 'application/pdf' })); },
  backup: () => shareFile(new File([JSON.stringify({ app: 'stunden-tagebuch', created: new Date().toISOString(), data: db })], `Stunden-Sicherung ${today()}.json`, { type: 'application/json' })),
  update: updateNow, sheetYes: () => closeSheet(true), sheetNo: () => closeSheet(false)
};
let held = false;
document.addEventListener('click', (e) => {
  if (e.target.classList.contains('sheet-bg')) { closeSheet(false); return; }
  if (e.target.matches('input.over:not([type="file"])') && e.target.showPicker) { try { e.target.showPicker(); } catch (err) { /* öffnet sich von selbst */ } }
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled || leaving) return;
  const [name, arg] = b.dataset.act.split(':');
  if (name === 'step' && held) { held = false; return; }
  ACT[name](b, arg);
});
// Plus und Minus gedrückt halten: läuft weiter
let holdTimer = null;
const holdEnd = () => { clearTimeout(holdTimer); holdTimer = null; };
document.addEventListener('pointerdown', (e) => {
  held = false; holdEnd();
  const b = e.target.closest('[data-act="step"]');
  if (!b) return;
  const run = () => { held = true; if (!draft) return holdEnd(); ACT.step(b); holdTimer = setTimeout(run, 130); };
  holdTimer = setTimeout(run, 450);
});
['pointerup', 'pointercancel', 'blur'].forEach((t) => window.addEventListener(t, holdEnd));
document.addEventListener('contextmenu', (e) => { if (e.target.closest('[data-act="step"]')) e.preventDefault(); });

const workOwner = (own) => (own === 'ask' ? ui.ask : draft);
document.addEventListener('input', (e) => {
  const t = e.target, f = t.dataset.dur;
  const o = f && workOwner(t.dataset.own);
  if (!o) return;
  o[f] = t.value; o.error = ''; render();
});
document.addEventListener('input', (e) => { const k = e.target.dataset.inp; if (k && draft) { draft[k] = e.target.value; if (k === 'rate' || draft.error) { if (k !== 'rate') draft.error = ''; render(); } } });
const CHG = {
  dur: (t) => { const o = workOwner(t.dataset.own), v = o && durOf(o); if (v) { Object.assign(o, workFor(v, o.from)); render(); } }, // «2,5» wird zu 2 Stunden 30 Minuten
  endAt: (t) => { const o = workOwner(t.dataset.own); if (!o) return; o.end = toMin(t.value); o.error = ''; render(); },
  time: (t) => { const v = toMin(t.value); if (v != null) setTime(t.dataset.k, v); render(); },
  ruleTime: (t) => { const v = toMin(t.value); if (v != null) Object.assign(rowOf(t.dataset.id), { from: v, part: null }); draft.error = ''; render(); },
  newDay: (t) => { if (isDay(t.value)) draft.day = t.value; draft.error = ''; render(); },
  planPick: (t) => { if (isDay(t.value)) ui.plan = { at: t.value, dir: t.value < ui.plan.at ? -1 : 1 }; render(); },
  hoursPick: (t) => { if (isDay(t.value)) { const v = t.value > today() ? today() : t.value; ui.hours = { ...ui.hours, at: v, dir: v < ui.hours.at ? -1 : 1 }; } render(); },
  repEmp: (t) => { draft.emp = t.value; render(); },
  repRange: (t) => { const r = ranges().find((x) => x.id === t.value); draft.range = t.value; if (r) Object.assign(draft, { from: r.from, to: r.to }); render(); },
  repDate: (t) => { if (isDay(t.value)) { draft[t.dataset.k] = t.value; if (draft.from > draft.to) draft[t.dataset.k === 'from' ? 'to' : 'from'] = t.value; } render(); },
  money: (t) => { db.settings.money = t.checked; save(); render(); }, restore
};
document.addEventListener('change', (e) => { const f = CHG[e.target.dataset.chg]; if (f) f(e.target); });

// Neuer Tag oder App wieder im Vordergrund: Anzeige auffrischen
function wake() {
  if (document.hidden) return;
  const now = today();
  if (now !== ui.day) { if (ui.plan.at === ui.day) ui.plan.at = now; if (ui.hours.at === ui.day) ui.hours.at = now; ui.day = now; ui.open = null; ui.ask = null; ui.touched.clear(); }
  if (!view) render();
}
document.addEventListener('visibilitychange', wake);
setInterval(wake, 60000);

history.replaceState(null, '');
$tabs.classList.add('enter');
render();
setTimeout(() => $tabs.classList.remove('enter'), 900);
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
