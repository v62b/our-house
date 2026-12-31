import * as db from './store.js';
import {day, iso, dt, pl, phase, stores, sname, usuals, toLines, fromLines, toShop, starterMeals} from './core.js';
import {art, plate, I, pn, scene, skyTop} from './art.js';

const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fmt = (d, o) => d.toLocaleDateString('en-US', o), today = () => iso(day()), scol = s => `var(${stores.find(x => x[0] === s)?.[2]})`;
const newId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 20);
const list = c => [...db.raw[c]].map(([id, d]) => ({id, ...d}));
const items = () => list('items').sort((a, b) => b.at - a.at), open = s => items().filter(i => i.s === s && !i.done);
const meals = () => list('meals').sort((a, b) => a.n.localeCompare(b.n)), meal = i => { const m = db.raw.meals.get(i); return m && {id: i, ...m}; };
const plan = d => db.raw.plan.get(d)?.m, dinner = v => v === 'out' ? 'Eating out' : meal(v)?.n;
const who = u => u && u !== db.uid() ? db.status.family?.names?.[u] : '';
let tag = 'All', query = '', skip = {}, undoOps = null, tt, last = '', gate = 'in', gateErr = '', busy = false, tidy = false;

/* ---------- home ---------- */
const clock = () => { const p = new Date().toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'}).split(/\s/); return `${p[0]}<small>${p[1] || ''}</small>`; };
function lights() {
  const t = plan(today()), m = plan(iso(day(1))), food = stores.filter(s => s[0] !== 'hd').reduce((n, s) => n + open(s[0]).length, 0), hd = open('hd').length;
  const d = (title, v) => ({t: title, s: dinner(v) || 'Nothing picked yet', on: !!dinner(v), go: meal(v) ? 'meal-' + v : 'meals'});
  return [d('Dinner tonight', t), {t: 'Groceries', s: food ? pl(food, 'thing') + ' to get' : 'All stocked up', on: !food, go: 'lists'},
    d('Dinner tomorrow', m), {t: 'Home Depot', s: hd ? pl(hd, 'thing') + ' to get' : 'Nothing needed', on: !hd, go: 'list-hd'}];
}
const V = {
  home() {
    const l = lights(), n = l.filter(x => x.on).length, ph = phase(new Date().getHours());
    return `<section class="scene ${ph}" style="background:${skyTop(ph)}">${scene(l, ph)}<div class="in"><h1 class="clock" id="clock">${clock()}</h1><p>${fmt(day(), {weekday: 'long', month: 'long', day: 'numeric'})}</p><button class="more" data-a="family" aria-label="Family and settings">${I.dots}</button></div></section>
    <div class="in"><ul style="margin-top:8px">${l.map(o => `<li><button class="row" data-go="${o.go}">${pn(o.on)}<span class="g"><b>${esc(o.t)}</b><span>${esc(o.s)}</span></span></button></li>`).join('')}</ul>
    <p class="mute sm" style="margin-top:14px">${n === l.length ? 'Every light is on. Nice work.' : `${n} of ${l.length} lights on`}</p>
    <section class="sec"><div class="sh"><h2>To buy</h2><button class="txt" data-go="lists">All lists</button></div><div class="strip">${stores.map(([s, nm]) => `<button data-go="list-${s}" style="background:${scol(s)}">${nm}${art(s)}<span class="num">${open(s).length}</span></button>`).join('')}</div></section></div>`;
  },
  lists() {
    return `<div class="in plain"><h1>Lists</h1></div><div class="stack">${stores.map(([s, n]) => { const o = open(s); return `<button class="st" data-go="list-${s}" style="background:${scol(s)}"><div class="in"><strong>${n}</strong><em>${o.length ? `${o.length} to get: ${esc(o.map(i => i.n).join(', '))}` : s === 'any' ? 'Shows on every grocery list' : 'All done here'}</em></div>${art(s)}</button>`; }).join('')}</div>`;
  },
  list(s) {
    if (!sname(s)) return V.lists();
    const all = items(), food = s !== 'hd' && s !== 'any', o = open(s), an = food ? open('any') : [], dn = inCart(s);
    const groups = s === 'hd' ? [...new Set(o.map(i => i.p || 'Everything else'))].sort() : [''];
    const us = usuals(s, db.raw.usuals.get(s)?.n, all.filter(i => !i.done && (i.s === s || (food && i.s === 'any'))).map(i => i.n));
    return head(scol(s), ['lists', 'Lists'], sname(s), s === 'any' ? 'These show on every grocery list until one of you buys them' : o.length || an.length ? `${o.length} to get${an.length ? `, plus ${an.length} from any store` : ''}` : 'All done here', art(s)) +
    `<div class="in"><form class="add" data-f="item" data-id="${s}"><input id="add" name="n" autocomplete="off" enterkeyhint="done" placeholder="${esc('Add to ' + sname(s))}" aria-label="${esc('Add to ' + sname(s))}"><button aria-label="Add">${I.plus}</button></form>
    ${groups.map(g => `${g ? `<h2 style="margin:26px 0 4px">${esc(g)}</h2>` : ''}<ul style="margin-top:8px">${o.filter(i => !g || (i.p || 'Everything else') === g).map(item).join('')}</ul>`).join('')}
    ${!o.length ? '<p class="empty">Nothing on this list. Add something above, or tap a suggestion.</p>' : ''}
    ${an.length ? `<section class="sec"><h2>Any store</h2><p class="mute sm">Grab these if you see them. They clear from every list.</p><ul>${an.map(item).join('')}</ul></section>` : ''}
    ${dn.length ? `<section class="sec"><div class="sh"><h2>In the cart</h2><button class="txt" data-a="clear" data-s="${s}">Clear ${dn.length}</button></div><ul>${dn.map(item).join('')}</ul></section>` : ''}
    ${us.length ? `<section class="sec"><div class="sh"><h2>${tidy ? 'Tap to stop suggesting' : 'Suggestions'}</h2><button class="txt" data-a="tidy">${tidy ? 'Done' : 'Edit'}</button></div><div class="chips">${us.map(u => `<button class="chip" data-a="${tidy ? 'hide' : 'usual'}" data-s="${s}" data-n="${esc(u)}">${esc(u)}${tidy ? ' ×' : ''}</button>`).join('')}</div></section>` : ''}</div>`;
  },
  meals() {
    const days = [...Array(7)].map((_, i) => iso(day(i))), any = db.raw.meals.size;
    return `<div class="in"><div class="plain"><h1>Meals</h1>${any ? '<button class="txt" data-a="surprise">Surprise me</button>' : ''}</div>
    <section class="sec" style="padding-top:20px"><h2>This week’s dinners</h2><ul class="wk">${days.map((d, i) => { const v = plan(d), m = meal(v); return `<li class="${i ? '' : 'now'}"><button class="row" data-a="pick" data-d="${d}"><span class="d">${i ? fmt(dt(d), {weekday: 'short'}) : 'Today'}<strong>${dt(d).getDate()}</strong></span><span class="g">${dinner(v) ? `<b>${esc(dinner(v))}</b>` : '<span>Pick a dinner</span>'}</span>${m ? plate(m.k) : ''}</button></li>`; }).join('')}</ul>
    <button class="btn" style="margin-top:14px" data-a="shopWeek">Shop for this week</button></section>
    <section class="sec"><div class="sh"><h2>What should we cook?</h2><button class="txt" data-a="newMeal">New meal</button></div>
    ${any ? `<input id="q" type="search" placeholder="Search a meal or ingredient" aria-label="Search a meal or ingredient"><div class="chips" style="margin:10px 0 6px">${['All', 'Quick', 'Kid favorite', 'Grill', 'Slow cooker'].map(t => `<button class="chip" data-a="tag" data-t="${t}" aria-pressed="${t === tag}">${t}</button>`).join('')}</div><ul>${mealRows()}</ul>` : `<p class="mute">Add the dinners you already make, or start with eight easy ones and change them to suit you.</p><button class="btn alt" style="margin-top:14px" data-a="starters">Add eight starter dinners</button>`}</section></div>`;
  },
  meal(i) {
    const m = meal(i); if (!m) return V.meals();
    const sk = skipOf(m), n = m.g.length - sk.length, d = [...Array(7)].map((_, j) => iso(day(j))).find(x => plan(x) === i);
    return head('var(--b2)', ['meals', 'Meals'], m.n, [m.t.split(',').filter(Boolean).join(', '), d && (d === today() ? 'On for tonight' : 'On for ' + fmt(dt(d), {weekday: 'long'}))].filter(Boolean).join('. '), plate(m.k).replace('class="plate"', 'class="art"')) +
    `<div class="in"><section class="sec" style="padding-top:24px"><div class="sh"><h2>Ingredients</h2><button class="txt" data-a="editMeal" data-id="${i}">Edit</button></div>${m.g.length ? '<p class="mute sm">Tap anything you already have at home.</p>' : '<p class="empty">No ingredients yet. Tap Edit to add them.</p>'}
    <ul>${m.g.map((g, j) => { const h = sk.includes(j); return `<li class="${h ? 'done' : ''}"><button class="row" data-a="have" data-id="${i}" data-j="${j}" role="checkbox" aria-checked="${h}" aria-label="Have ${esc(g.n)}"><span class="ck">${I.check}</span><span class="g"><b>${esc(g.n)}</b>${g.q ? `<span>${esc(g.q)}</span>` : ''}</span><span class="mute sm">${h ? 'Have it' : esc(sname(g.s) || 'Any store')}</span></button></li>`; }).join('')}</ul>
    ${m.note ? `<h2 style="margin-top:26px">Notes</h2><p style="white-space:pre-line;margin-top:8px">${esc(m.note)}</p>` : ''}
    <div style="display:grid;gap:10px;margin-top:16px">${m.g.length ? `<button class="btn" data-a="shopMeal" data-id="${i}" ${n ? '' : 'disabled'}>${n ? `Add ${pl(n, 'ingredient')} to our lists` : 'You have everything'}</button>` : ''}<button class="btn alt" data-a="planMeal" data-id="${i}">Put it on the week</button></div></section></div>`;
  }
};
const inCart = s => items().filter(i => i.done && (i.s === s || (i.s === 'any' && s !== 'hd')));
const skipOf = m => skip[m.id] ??= m.g.map((g, j) => g.s === 'pantry' ? j : -1).filter(j => j >= 0);
const head = (c, back, title, sub, a) => `<header class="top" style="--c:${c}"><div class="in"><button class="back" data-go="${back[0]}">${I.back}${back[1]}</button><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${a}</header>`;
const item = i => { const by = i.done && who(i.by), sub = [i.q, by && 'Got by ' + by].filter(Boolean).join('. '); return `<li data-k="${i.id}"><div class="row ${i.done ? 'done' : ''}"><button class="hit" data-a="tick" data-id="${i.id}" role="checkbox" aria-checked="${!!i.done}"><span class="ck">${I.check}</span><span class="g"><b>${esc(i.n)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</span></button><button class="more" data-a="editItem" data-id="${i.id}" aria-label="Edit ${esc(i.n)}">${I.dots}</button></div></li>`; };
function mealRows() { const q = query.trim().toLowerCase(); return meals().filter(m => (tag === 'All' || m.t.split(',').includes(tag)) && (!q || m.n.toLowerCase().includes(q) || m.g.some(g => g.n.toLowerCase().includes(q)))).map(m => `<li data-k="${m.id}"><button class="row" data-go="meal-${m.id}">${plate(m.k)}<span class="g"><b>${esc(m.n)}</b><span>${esc(m.g.filter(g => g.s !== 'pantry').slice(0, 4).map(g => g.n).join(', '))}</span></span></button></li>`).join('') || '<li class="empty">No meals match. Try another ingredient, or add a new meal.</li>'; }

/* ---------- before you are in ---------- */
const field = (n, l, o = '') => `<label>${l}<input id="g-${n}" name="${n}" required ${o}></label>`;
function gateView() {
  const ph = phase(new Date().getHours()), pic = `<section class="scene ${ph}" style="background:${skyTop(ph)}">${scene([{on: 1}, {on: 1}, {on: 1}, {on: 1}].map(x => ({...x, go: ''})), ph)}<div class="in"><h1>Our House</h1></div></section>`;
  const err = gateErr ? `<p class="err" role="alert">${esc(gateErr)}</p>` : '', b = t => `<button class="btn" ${busy ? 'disabled' : ''}>${busy ? 'One moment…' : t}</button>`;
  const wrap = x => `<div class="gate">${pic}<div class="in">${x}</div></div>`, S = db.status;
  if (!db.ready) return wrap('<div><h2>Almost there</h2><p class="mute">The app is built, but its private database isn’t connected yet.</p></div>');
  if (S.user === undefined || (S.user && S.family === undefined)) return wrap(`<div><p class="mute">${navigator.onLine ? 'Opening…' : 'You need a signal the first time you open this.'}</p></div>`);
  if (!S.user) {
    const mail = field('email', 'Email', 'type="email" autocomplete="username" inputmode="email"');
    if (gate === 'forgot') return wrap(`<form data-f="forgot"><h2>Reset your password</h2>${mail}${err}${b('Email me a link')}<button type="button" class="txt" data-a="gate" data-t="in">Back to sign in</button></form>`);
    const up = gate === 'up';
    return wrap(`<form data-f="${up ? 'signUp' : 'signIn'}"><h2>${up ? 'Create your account' : 'Sign in'}</h2>${mail}${field('pw', up ? 'Password, at least 10 characters' : 'Password', up ? 'type="password" autocomplete="new-password" minlength="10"' : 'type="password" autocomplete="current-password"')}${err}${b(up ? 'Create account' : 'Sign in')}<div class="two"><button type="button" class="txt" data-a="gate" data-t="${up ? 'in' : 'up'}">${up ? 'I have an account' : 'I’m new here'}</button>${up ? '' : '<button type="button" class="txt" style="justify-content:flex-end" data-a="gate" data-t="forgot">Forgot password</button>'}</div></form>`);
  }
  const name = field('my', 'Your first name', 'autocomplete="given-name" maxlength="30"');
  return wrap(gate === 'join'
    ? `<form data-f="join"><h2>Join your family</h2>${name}${field('code', 'Invite code', 'autocomplete="off" autocapitalize="characters" spellcheck="false"')}${err}${b('Join')}<button type="button" class="txt" data-a="gate" data-t="in">Go back</button></form>`
    : `<form data-f="startFamily"><h2>Set up your family</h2>${name}${field('fam', 'What should we call your family?', 'maxlength="40" autocomplete="off"')}${err}${b('Start our family')}<button type="button" class="txt" data-a="gate" data-t="join">I have an invite code</button><button type="button" class="txt" data-a="out">Sign out</button></form>`);
}
const ERR = {'auth/invalid-credential': 'That email and password don’t match. Check both and try again.', 'auth/email-already-in-use': 'There’s already an account with that email. Sign in instead.', 'auth/weak-password': 'Pick a longer password, at least 10 characters.', 'auth/password-does-not-meet-requirements': 'Pick a longer password, at least 10 characters.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes, or reset your password.', 'auth/network-request-failed': 'No connection. Try again when you have a signal.', 'auth/admin-restricted-operation': 'New accounts are turned off for this app.', 'bad-invite': 'That code didn’t work. Codes last one day and work once, so ask for a new one.', unavailable: 'No connection. Try again when you have a signal.'};
const GATE = {signIn: v => db.signIn(v.email, v.pw), signUp: v => db.signUp(v.email, v.pw), join: v => db.join(v.code, v.my), startFamily: v => db.startFamily(v.fam, v.my), async forgot(v) { await db.reset(v.email); gate = 'in'; toast('If that email has an account, a reset link is on its way.'); }};
async function submitGate(f, v) {
  if (busy) return; busy = true; gateErr = ''; render();
  try { await GATE[f](v); if (f !== 'forgot') gate = 'in'; } catch (e) { console.error(f, e.code || e); gateErr = ERR[e.code] || 'That didn’t work. Please try again.'; }
  busy = false; render();
}

/* ---------- drawing the page ---------- */
// Change only what differs, so an update from the other phone never
// closes the keyboard or wipes what you are typing.
function morph(a, b) {
  const kids = [...b.childNodes], keyed = new Map([...a.children].filter(x => x.dataset.k).map(x => [x.dataset.k, x]));
  kids.forEach((n, i) => {
    let o = a.childNodes[i]; const k = n.dataset?.k;
    if (k && keyed.has(k)) { const w = keyed.get(k); if (w !== o) a.insertBefore(w, o || null); o = w; } else if (o?.dataset?.k && o.dataset.k !== k) { a.insertBefore(n, o); return; }
    if (!o) a.appendChild(n);
    else if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) a.replaceChild(n, o);
    else if (n.nodeType === 1) {
      for (const {name} of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
      for (const {name, value} of n.attributes) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
      morph(o, n);
    } else if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
  });
  while (a.childNodes.length > kids.length) a.lastChild.remove();
}
const route = () => { const h = location.hash.slice(1) || 'home', j = h.indexOf('-'), v = j < 0 ? h : h.slice(0, j); return Object.hasOwn(V, v) ? [v, j < 0 ? '' : h.slice(j + 1)] : ['home', '']; };
const tabs = [['home', 'Home', '<path d="M3 12 13 3l10 9v11H3z"/><path d="M10 23v-7h6v7"/>'], ['lists', 'Lists', '<path d="M5 3h16v20H5z"/><path d="M9 9h8M9 14h8"/>'], ['meals', 'Meals', '<path d="M3 12h20c0 6-4 10-10 10S3 18 3 12z"/><path d="M9 7c0-2 2-2 2-4m4 4c0-2 2-2 2-4"/>']];
function render() {
  const inside = db.status.user && db.status.family, [v, a] = route(), key = inside ? v + a : 'gate' + gate + !!db.status.user, cur = {list: 'lists', meal: 'meals'}[v] || v;
  const ready = inside && ['items', 'meals', 'plan'].every(c => db.status.loaded.has(c));
  const t = document.createElement('template'); t.innerHTML = inside ? ready ? V[v](a) : '' : gateView();
  if (key !== last) $('app').replaceChildren(t.content); else morph($('app'), t.content);
  document.body.classList.toggle('nonav', !inside); $('off').hidden = navigator.onLine || !inside;
  if (inside) { t.innerHTML = tabs.map(([i, n, p]) => `<button data-go="${i}" ${i === cur ? 'aria-current="page"' : ''}><svg viewBox="0 0 26 26" aria-hidden="true">${p}</svg>${n}</button>`).join(''); morph($('nav'), t.content); }
  if (key !== last) { scrollTo(0, 0); tidy = false; if ($('q')) $('q').value = query; }
  last = key;
}
let queued; const soon = () => { queued ??= requestAnimationFrame(() => { queued = null; render(); }); };
const go = h => { if ('#' + h === location.hash) { render(); scrollTo(0, 0); } else location.hash = h; };
addEventListener('hashchange', () => { hush(); if ($('dlg').open) $('dlg').close(); render(); });
for (const e of ['online', 'offline']) addEventListener(e, soon);
let was = ''; const tick = () => { const c = $('clock'), n = today() + phase(new Date().getHours()); if (c && c.innerHTML !== clock()) c.innerHTML = clock(); if (n !== was) { was = n; soon(); } };
setInterval(tick, 1000); document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });

/* ---------- changes, each with Undo ---------- */
function hush() { clearTimeout(tt); $('toast').hidden = true; }
function toast(m, o = {}) { $('toast').innerHTML = `<span>${esc(m)}</span><span style="display:flex">${o.link ? `<button data-go="${o.link[0]}">${o.link[1]}</button>` : ''}${o.undo ? '<button data-a="undo">Undo</button>' : ''}${o.act ? `<button data-a="${o.act[0]}">${o.act[1]}</button>` : ''}</span>`; $('toast').hidden = false; clearTimeout(tt); if (!o.stay) tt = setTimeout(hush, 5000); }
const failed = () => toast('That change didn’t save. Close the app and open it again.', {stay: 1});
function act(ops, msg, link) { if (ops.length) undoOps = db.write(ops, failed); if (msg) toast(msg, {undo: ops.length, link}); else hush(); soon(); }
const addOps = l => l.map((x, i) => ({c: 'items', id: newId(), set: {...x, at: Date.now() - i, by: db.uid()}}));
const learn = l => { for (const s of new Set(l.map(x => x.s))) db.usual(s, l.filter(x => x.s === s).map(x => x.n), 1); };
function shop(g) { const {add, had} = toShop(items(), g); act(addOps(add), add.length ? `Added ${add.length}${had ? `, ${had} already listed` : ''}` : 'Already on your lists', ['lists', 'See lists']); }

const F = (k, l, o = {}) => ({k, l, ...o}); let onSave = null, onDel = null;
const top = t => `<div class="sh" style="margin:0"><h2 id="dt">${esc(t)}</h2><button type="button" class="txt" data-a="close">Close</button></div>`;
function sheet(title, fields, vals, ok, save, del) { onSave = save; onDel = del; $('dlg').innerHTML = `<form data-f="sheet">${top(title)}${fields.map(f => { const v = esc(vals[f.k] ?? ''), at = `id="f-${f.k}" name="${f.k}" ${f.r ? 'required' : ''} placeholder="${esc(f.ph || '')}"`; return `<label>${esc(f.l)}${f.o ? `<select ${at}>${f.o.map(([x, n]) => `<option value="${x}" ${x === vals[f.k] ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : f.area ? `<textarea ${at}>${v}</textarea>` : `<input ${at} value="${v}" autocomplete="off">`}</label>`; }).join('')}<button class="btn">${ok}</button>${del ? '<button type="button" class="btn alt" data-a="del">Delete</button>' : ''}</form>`; if (!$('dlg').open) $('dlg').showModal(); }
function panel(title, html) { $('dlg').innerHTML = `<form>${top(title)}${html}</form>`; if (!$('dlg').open) $('dlg').showModal(); }
function mealForm(m) {
  const kinds = [['', 'Just a dinner'], ...['Quick', 'Kid favorite', 'Grill', 'Slow cooker'].map(x => [x, x])]; if (m?.t.includes(',')) kinds.push([m.t, m.t.replaceAll(',', ', ')]);
  sheet(m ? 'Edit meal' : 'New meal', [F('n', 'Meal', {r: 1, ph: 'Chicken noodle soup'}), F('t', 'Kind', {o: kinds}), F('k', 'Picture', {o: [['bowl', 'Bowl'], ['pan', 'Pan'], ['pasta', 'Pasta'], ['taco', 'Taco'], ['pizza', 'Pizza'], ['burger', 'Burger'], ['fish', 'Fish'], ['cake', 'Pancakes']]}), F('g', 'Ingredients, one per line: name, amount, store', {area: 1, ph: 'Egg noodles, 1 bag, Vons\nCarrots, 4, Sprouts'}), F('note', 'Notes or recipe link', {area: 1})], m ? {...m, g: toLines(m.g)} : {}, 'Save meal',
    v => { const id = m?.id || newId(); delete skip[id]; act([{c: 'meals', id, set: {n: v.n, t: v.t, k: v.k, g: fromLines(v.g), note: v.note}}], 'Saved ' + v.n); if (!m) go('meal-' + id); },
    m && (() => { act([{c: 'meals', id: m.id, del: true}, ...list('plan').filter(p => p.m === m.id).map(p => ({c: 'plan', id: p.id, del: true}))], 'Deleted ' + m.n); go('meals'); }));
}
const X = {
  undo() { if (undoOps) { db.write(undoOps, failed); undoOps = null; } hush(); soon(); },
  close() { $('dlg').close(); }, del() { $('dlg').close(); onDel?.(); },
  gate(e) { gate = e.t; gateErr = ''; render(); }, out() { $('dlg').close(); gate = 'in'; db.signOut(); },
  tick(e) { const i = db.raw.items.get(e.id); if (i) act([{c: 'items', id: e.id, up: {done: !i.done, by: db.uid()}}], i.done ? '' : 'Got ' + i.n); },
  editItem(e) { const i = db.raw.items.get(e.id); if (i) sheet('Edit item', [F('n', 'Item', {r: 1}), F('q', 'Amount, size or note'), F('s', 'Store', {o: stores.map(s => [s[0], s[1]])}), ...(i.s === 'hd' ? [F('p', 'Project', {ph: 'Paint the bedroom'})] : [])], i, 'Save', v => act([{c: 'items', id: e.id, up: v}], 'Saved'), () => act([{c: 'items', id: e.id, del: true}], 'Deleted ' + i.n)); },
  usual(e) { const l = [{s: e.s, n: e.n, q: '', p: '', done: false}]; act(addOps(l), 'Added ' + e.n); learn(l); },
  tidy() { tidy = !tidy; render(); }, hide(e) { db.usual(e.s, [e.n], null); soon(); },
  clear(e) { const d = inCart(e.s); act(d.map(i => ({c: 'items', id: i.id, del: true})), 'Cleared the cart'); },
  tag(e) { tag = e.t; render(); },
  starters() { act(starterMeals.map(m => ({c: 'meals', id: newId(), set: {...m, note: ''}})), 'Added eight dinners'); },
  surprise() { const l = meals(), m = l[Math.floor(Math.random() * l.length)]; if (m) { go('meal-' + m.id); setTimeout(() => toast('How about this one?'), 80); } },
  have(e) { const s = skipOf(meal(e.id)), j = +e.j; s.includes(j) ? s.splice(s.indexOf(j), 1) : s.push(j); render(); },
  shopMeal(e) { const m = meal(e.id); shop(m.g.filter((_, j) => !skipOf(m).includes(j))); },
  shopWeek() { const g = []; for (let i = 0; i < 7; i++) { const m = meal(plan(iso(day(i)))); if (m) g.push(...m.g.filter((_, j) => !skipOf(m).includes(j))); } g.length ? shop(g) : toast('Pick a dinner first'); },
  pick(e) { const v = plan(e.d); panel(fmt(dt(e.d), {weekday: 'long', month: 'long', day: 'numeric'}), '<ul>' + (meal(v) ? `<li><button type="button" class="row" data-go="meal-${v}"><span class="g"><b style="color:var(--sky)">See what’s in ${esc(dinner(v))}</b></span></button></li>` : '') + meals().map(m => `<li><button type="button" class="row" data-a="setDay" data-d="${e.d}" data-m="${m.id}">${plate(m.k)}<span class="g"><b>${esc(m.n)}</b></span></button></li>`).join('') + `<li><button type="button" class="row" data-a="setDay" data-d="${e.d}" data-m="out"><span class="g"><b>Eating out</b></span></button></li>${v ? `<li><button type="button" class="row" data-a="setDay" data-d="${e.d}" data-m=""><span class="g"><b>Leave it open</b></span></button></li>` : ''}</ul>`); },
  setDay(e) { $('dlg').close(); act([e.m ? {c: 'plan', id: e.d, set: {m: e.m}} : {c: 'plan', id: e.d, del: true}], e.m ? `${dinner(e.m)} on ${fmt(dt(e.d), {weekday: 'long'})}` : 'Left open'); },
  planMeal(e) { panel('Which night?', '<ul>' + [...Array(7)].map((_, i) => { const d = iso(day(i)), v = dinner(plan(d)); return `<li><button type="button" class="row" data-a="setDay" data-d="${d}" data-m="${e.id}"><span class="g"><b>${i ? fmt(dt(d), {weekday: 'long'}) : 'Tonight'}</b><span>${esc(v ? 'Replaces ' + v : 'Open')}</span></span></button></li>`; }).join('') + '</ul>'); },
  newMeal() { mealForm(); }, editMeal(e) { mealForm(meal(e.id)); },
  family() { const f = db.status.family; panel(f.name, `<ul>${f.members.map(m => `<li><div class="row"><span class="g"><b>${esc(f.names[m] || 'Someone')}</b>${m === db.uid() ? `<span>You, signed in as ${esc(db.status.user.email)}</span>` : ''}</span></div></li>`).join('')}</ul><p class="mute sm">${db.status.pending ? 'Some changes are waiting to sync.' : 'Everything is synced.'}</p><button type="button" class="btn" data-a="invite">Invite someone</button><button type="button" class="btn alt" data-a="names">Change names</button><button type="button" class="txt" data-a="out">Sign out</button>`); },
  names() { const f = db.status.family; sheet('Change names', [F('name', 'Family', {r: 1}), F('my', 'Your first name', {r: 1})], {name: f.name, my: f.names[db.uid()]}, 'Save', v => { db.rename(v.name, v.my).catch(failed); }); },
  async invite() {
    try { const c = await Promise.race([db.invite(), new Promise((_, no) => setTimeout(no, 9000, {code: 'unavailable'}))]);
      panel('Invite someone', `<p>On their phone, have them open this app, create an account, and enter this code:</p><p class="code" id="code">${c.replace(/(.{4})(?=.)/g, '$1 ')}</p><p class="mute sm">It works once and lasts one day. Whoever uses it can see and change everything here, so only share it with family.</p><button type="button" class="btn" data-a="copy" data-c="${c}">Copy a message to send</button>`);
    } catch { toast('You need a signal to make an invite code.'); $('dlg').close(); }
  },
  copy(e) { navigator.clipboard.writeText(`Join our family app: open ${location.origin + location.pathname}, add it to your Home Screen, create an account, and enter this code: ${e.c}`).then(() => { $('dlg').close(); toast('Copied. Paste it into a text.'); }, () => {}); },
  update() { hush(); waiting?.postMessage('update'); }
};
document.addEventListener('click', ev => { const t = ev.target.closest('[data-a],[data-go]'); if (!t) { if (ev.target === $('dlg')) $('dlg').close(); return; }
  if (t.dataset.go !== undefined) { if (!t.dataset.go) return; if ($('dlg').open) $('dlg').close(); go(t.dataset.go); } else X[t.dataset.a]?.(t.dataset); });
document.addEventListener('submit', ev => { ev.preventDefault(); const f = ev.target, k = f.dataset.f, v = Object.fromEntries([...new FormData(f)].map(([n, x]) => [n, n === 'pw' ? x : x.trim()]));
  if (k === 'sheet') { for (const e of f.elements) if (e.required && !e.value.trim()) { e.value = ''; e.reportValidity(); return; } $('dlg').close(); onSave(v); return; }
  if (k === 'item') { if (!v.n) return; const l = [{s: f.dataset.id, n: v.n, q: '', p: '', done: false}]; f.elements.n.value = ''; act(addOps(l), ''); learn(l); return; }
  if (GATE[k]) submitGate(k, v); });
document.addEventListener('input', e => { if (e.target.id === 'q') { query = e.target.value; render(); } });

/* ---------- keep the app itself up to date ---------- */
let waiting; if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => {
    const offer = w => { waiting = w; if (had) toast('A new version is ready', {act: ['update', 'Update'], stay: 1}); };
    if (r.waiting) offer(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); });
}
if (db.ready) db.start(soon);
render();
