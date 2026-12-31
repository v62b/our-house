import * as db from './store.js';
import {day, iso, dt, pl, phase, stores, sname, usuals, plain, count, withNote, orderFrom, inOrder, reorder, toLines, fromLines, toShop, starterMeals, plus, money, nextBirthday, dueIn, dueText, onDay, isLoose, isDone, isLate, lastWeek, windowOf, dayText, dayNames, linkOf, sizeNames, parentSizes, nth, starterJobs, starterPacks, refSections, refId, refRows, fromBackup} from './core.js';
import {art, cake, plate, I, pn, scene, skyTop} from './art.js';

const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fmt = (d, o) => d.toLocaleDateString('en-US', o), today = () => iso(day()), scol = s => `var(${stores.find(x => x[0] === s)?.[2]})`;
const newId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 20);
const list = c => [...db.raw[c]].map(([id, d]) => ({id, ...d}));
const items = () => list('items').sort((a, b) => b.at - a.at), mine = s => db.raw.usuals.get(s)?.o || [], some = s => db.raw.usuals.get(s)?.oc || [], walk = s => db.raw.usuals.get(s)?.w || mine(s), open = s => inOrder(items().filter(i => i.s === s && !i.done), walk(s));
const meals = () => list('meals').sort((a, b) => a.n.localeCompare(b.n)), meal = i => { const m = db.raw.meals.get(i); return m && {id: i, ...m}; };
const plan = d => db.raw.plan.get(d)?.m, dinner = v => v === 'out' ? 'Eating out' : meal(v)?.n;
const who = u => u && u !== db.uid() ? db.status.family?.names?.[u] : '';
let tag = 'All', query = '', skip = {}, undoOps = null, tt, last = '', gate = 'in', gateErr = '', busy = false, tidy = false, seg = 'Chores';
const kids = () => list('kids').filter(k => !k.r).sort((a, b) => a.bday.localeCompare(b.bday)), parents = () => list('kids').filter(k => k.r === 'p').sort((a, b) => a.at - b.at), wed = () => { const d = get('kids', 'us')?.d; return d && {date: d, ...nextBirthday(d)}; }, of = (c, k) => list(c).filter(x => x.kid === k), get = (c, id) => db.raw[c].get(id);
/* A parent's gift ideas stay out of that parent's sight. Whose page it is goes by first name; if that
   is unclear, you see only ideas you added yourself, so a surprise is never shown by mistake. */
const first = n => (n || '').trim().toLowerCase().split(/\s+/)[0], account = p => { const l = Object.entries(db.status.family?.names || {}).filter(([, n]) => first(n) === first(p.n)); return l.length === 1 ? l[0][0] : null; };
const isMe = p => !!p.r && account(p) === db.uid(), gifts = k => of('gifts', k.id).filter(g => !k.r || g.by === db.uid() || (account(k) && !isMe(k)));
const allChores = k => of('chores', k).sort((a, b) => a.at - b.at), chores = k => allChores(k).filter(c => onDay(c.days, day().getDay())), loose = (k, d) => allChores(k).filter(c => c.days === d), did = c => isDone(c, today()), late = c => isLate(c, c.wk || iso(new Date(c.at)), today()), short = s => fmt(dt(s), {month: 'short', day: 'numeric'}).replace(' ', '\u00a0');
const jobs = () => list('upkeep').sort((a, b) => dueIn(a) - dueIn(b)), packItems = p => list('packing').filter(i => i.pack === p).sort((a, b) => a.done - b.done || a.at - b.at);

/* ---------- home ---------- */
const clock = () => { const p = new Date().toLocaleTimeString('en-US', {hour: 'numeric', minute: '2-digit'}).split(/\s/); return `${p[0]}<small>${p[1] || ''}</small>`; };
function person(k) {
  const c = chores(k.id), w = loose(k.id, 'w'), m = loose(k.id, 'm'), n = c.filter(did).length, old = w.filter(late).length, wk = w.filter(x => !did(x)).length - old, mo = lastWeek(today()) ? m.filter(x => !did(x)).length : 0;
  const s = [c.length ? n === c.length ? 'All done today' : `${n} of ${c.length} done today` : '', old ? `${old} left from last week` : '', wk ? `${wk} left this week` : '', mo ? `${mo} left this month` : ''].filter(Boolean).join(', ');
  return {t: k.n + '’s chores', s: s || (allChores(k.id).length ? 'All done' : 'No chores yet'), on: allChores(k.id).length ? windowOf(c, w, m, today()) : 0, go: 'kid-' + k.id, seg: 'Chores'};
}
/* Four windows: parents have the two on the left, kids the two on the right, oldest first.
   A window nobody has yet shows dinner, groceries or upkeep. The rest is listed under the house. */
function lights() {
  const d = (title, v) => ({t: title, s: dinner(v) || 'Nothing picked yet', on: dinner(v) ? 2 : 0, go: meal(v) ? 'meal-' + v : 'meals'}), u = jobs()[0];
  const food = stores.filter(s => s[0] !== 'hd').reduce((n, s) => n + open(s[0]).length, 0), tonight = d('Dinner tonight', plan(today()));
  const upkeep = u && {t: 'House upkeep', s: u.n + '. ' + dueText(dueIn(u)), on: dueIn(u) >= 0 ? 2 : 0, go: 'upkeep'}, ps = parents().map(person), ks = kids().map(person);
  const spare = [tonight, {t: 'Groceries', s: food ? pl(food, 'thing') + ' to get' : 'All stocked up', on: food ? 0 : 2, go: 'lists'}, ...(upkeep ? [upkeep] : []), d('Dinner tomorrow', plan(iso(day(1)))), {t: 'Home Depot', s: open('hd').length ? pl(open('hd').length, 'thing') + ' to get' : 'Nothing needed', on: open('hd').length ? 0 : 2, go: 'list-hd'}];
  const win = [ps[0], ps[1], ks[0], ks[1]].map(x => x || spare.shift());
  return {win, more: [...ps.slice(2), ...ks.slice(2)], rest: [tonight, upkeep].filter(x => x && !win.includes(x))};
}
const V = {
  home() {
    const {win: l, more, rest} = lights(), n = l.filter(x => x.on === 2).length, lamps = l.filter(x => x.on === 1).length, row = (o, icon) => `<li><button class="row" data-go="${o.go}"${o.seg ? ` data-seg="${o.seg}"` : ''}>${icon ? pn(o.on) : ''}<span class="g"><b>${esc(o.t)}</b><span>${esc(o.s)}</span></span></button></li>`, ph = phase(new Date().getHours());
    return `<section class="scene ${ph}" style="background:${skyTop(ph)}">${scene(l, ph)}<div class="in"><h1 class="clock" id="clock">${clock()}</h1><p>${fmt(day(), {weekday: 'long', month: 'long', day: 'numeric'})}</p><button class="more" data-a="family" aria-label="Family and settings">${I.dots}</button></div></section>
    <div class="in"><ul style="margin-top:8px">${[...l, ...more].map(o => row(o, 1)).join('')}</ul>
    <p class="mute sm" style="margin-top:14px">${n === l.length ? 'Every window is bright. Nice work.' : `${n} of ${l.length} windows bright${lamps ? `, ${pl(lamps, 'lamp')} on` : ''}`}</p>${rest.length ? `<section class="sec"><h2>Around the house</h2><ul>${rest.map(o => row(o)).join('')}</ul></section>` : ''}
    <section class="sec"><div class="sh"><h2>To buy</h2><button class="txt" data-go="lists">All lists</button></div><div class="strip">${stores.map(([s, nm]) => `<button data-go="list-${s}" style="background:${scol(s)}">${nm}${art(s)}<span class="num">${open(s).length}</span></button>`).join('')}</div></section>${coming()}</div>`;
  },
  lists() {
    return `<div class="in plain"><h1>Lists</h1></div><div class="stack">${stores.map(([s, n]) => { const o = open(s); return `<button class="st" data-go="list-${s}" style="background:${scol(s)}"><div class="in"><strong>${n}</strong><em>${o.length ? `${o.length} to get: ${esc(o.map(i => i.n).join(', '))}` : 'All done here'}</em></div>${art(s)}</button>`; }).join('')}</div>`;
  },
  list(s) {
    if (!sname(s)) return V.lists();
    const all = items(), o = open(s), dn = inCart(s);
    const groups = s === 'hd' ? [...new Set(o.map(i => i.p || 'Everything else'))].sort() : [''];
    const listed = all.filter(i => !i.done && i.s === s).map(i => i.n), own = mine(s), has = new Set(listed.map(n => n.toLowerCase()));
    const us = own.length ? own.filter(n => !has.has(n.toLowerCase())) : usuals(s, db.raw.usuals.get(s)?.n, listed);
    const occasional = () => { const all = some(s), left = all.filter(n => !has.has(n.toLowerCase()) && !own.some(u => u.toLowerCase() === n.toLowerCase())); return `<section class="sec" id="occasional"><div class="sh"><h2>Occasional</h2><button class="txt" data-a="setSome" data-s="${s}">${all.length ? 'Edit' : 'Add items'}</button></div>${left.length ? `<div class="chips">${left.map(u => chip(u, 'usual')).join('')}</div>` : `<p class="mute">${all.length ? 'They’re all on the list.' : 'Things you only buy once in a while.'}</p>`}</section>`; };
    const chip = (u, a) => `<button class="chip" data-a="${a}" data-s="${s}" data-n="${esc(u)}">${esc(u)}${a === 'hide' ? ' ×' : ''}</button>`;
    return head(scol(s), ['lists', 'Lists'], sname(s), o.length ? `${o.length} to get` : 'All done here', art(s)) +
    `<div class="in"><form class="add" data-f="item" data-id="${s}"><input id="add" name="n" autocomplete="off" enterkeyhint="done" placeholder="${esc('Add to ' + sname(s))}" aria-label="${esc('Add to ' + sname(s))}"><button aria-label="Add">${I.plus}</button></form>
    ${o.length ? `<button class="btn" style="margin-top:14px" data-go="shop-${s}">Start shopping</button>` : ''}
    ${groups.map(g => `${g ? `<h2 style="margin:26px 0 4px">${esc(g)}</h2>` : ''}<ul data-list="${s}" style="margin-top:8px">${o.filter(i => !g || (i.p || 'Everything else') === g).map(item).join('')}</ul>`).join('')}
    ${!o.length ? '<p class="empty">Nothing on this list. Add something above, or tap one below.</p>' : ''}
    ${dn.length ? `<section class="sec"><div class="sh"><h2>In the cart</h2><button class="txt" data-a="clear" data-s="${s}">Clear ${dn.length}</button></div><ul>${dn.map(item).join('')}</ul></section>` : ''}
    ${own.length ? `<section class="sec"><div class="sh"><h2>Our usuals</h2><button class="txt" data-a="setUsuals" data-s="${s}">Edit</button></div>${us.length ? `${us.length > 1 ? `<button class="btn alt" style="margin:4px 0 14px" data-a="allUsuals" data-s="${s}">Add all ${us.length}</button>` : ''}<div class="chips">${us.map(u => chip(u, 'usual')).join('')}</div>` : '<p class="mute">They’re all on the list.</p>'}</section>${occasional()}`
    : `<section class="sec">${us.length ? `<div class="sh"><h2>${tidy ? 'Tap to stop suggesting' : 'Suggestions'}</h2><button class="txt" data-a="tidy">${tidy ? 'Done' : 'Edit'}</button></div><div class="chips">${us.map(u => chip(u, tidy ? 'hide' : 'usual')).join('')}</div>` : ''}<button class="btn alt" style="margin-top:16px" data-a="setUsuals" data-s="${s}">Use our own list</button></section>${some(s).length ? occasional() : ''}`}</div>`;
  },
  /* in the store: big rows, a tap checks one off, nothing else */
  shop(s) {
    if (!sname(s)) return V.lists();
    const o = open(s), dn = inCart(s), groups = s === 'hd' ? [...new Set(o.map(i => i.p || 'Everything else'))].sort() : [''];
    const big = i => { const n = count(i), p = picOf(i); return `<li data-key="${i.id}" class="${i.done ? 'done' : ''}"><button class="buy" data-a="tick" data-id="${i.id}" role="checkbox" aria-checked="${!!i.done}"><span class="ck">${I.check}</span><span class="g"><b>${esc(i.n)}</b>${i.q && !plain(i.q) ? `<span>${esc(i.q)}</span>` : ''}</span>${n > 1 ? `<span class="many" aria-label="Get ${n}">${n}</span>` : ''}${p ? `<span class="pic" data-a="pic" data-id="${i.id}"><img src="${picUrl(p)}" alt="Photo of ${esc(i.n)}"></span>` : ''}</button></li>`; };
    return `<div class="shop"><div class="bar"><strong>${esc(sname(s))}</strong><span role="status">${o.length ? `${o.length} left` : 'All done'}</span><button class="chip" data-go="list-${s}">Exit</button></div><div class="in">
    ${groups.map(g => `${g ? `<h2>${esc(g)}</h2>` : ''}<ul>${o.filter(i => !g || (i.p || 'Everything else') === g).map(big).join('')}</ul>`).join('')}
    ${o.length ? '' : `<p class="fin">${dn.length ? 'That’s everything!' : 'Nothing on this list yet.'}</p>`}
    ${dn.length ? `${o.length ? '' : `<button class="btn" data-a="finish" data-s="${s}">Clear the cart and finish</button>`}<h2 class="mute">In the cart</h2><ul>${dn.map(big).join('')}</ul>` : ''}</div></div>`;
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
    <ul>${m.g.map((g, j) => { const h = sk.includes(j); const at = sname(g.s) || sname(usualStore(g.n)); return `<li class="${h ? 'done' : ''}"><div class="row"><button class="hit" data-a="have" data-id="${i}" data-j="${j}" role="checkbox" aria-checked="${h}" aria-label="Have ${esc(g.n)}"><span class="ck">${I.check}</span><span class="g"><b>${esc(g.n)}</b>${g.q ? `<span>${esc(g.q)}</span>` : ''}</span></button>${h ? '<span class="mute sm">Have it</span>' : `<button class="chip at" data-a="where" data-id="${i}" data-j="${j}" aria-label="Buy ${esc(g.n)} at ${esc(at)}. Change store">${esc(at)}</button>`}</div></li>`; }).join('')}</ul>
    ${m.note ? `<h2 style="margin-top:26px">Notes</h2><p style="white-space:pre-line;margin-top:8px">${esc(m.note)}</p>` : ''}
    <div style="display:grid;gap:10px;margin-top:16px">${m.g.length ? `<button class="btn" data-a="shopMeal" data-id="${i}" ${n ? '' : 'disabled'}>${n ? `Add ${pl(n, 'ingredient')} to our lists` : 'You have everything'}</button>` : ''}<button class="btn alt" data-a="planMeal" data-id="${i}">Put it on the week</button></div></section></div>`;
  },
  parents() { const p = parents()[0]; return p ? V.kid(p.id) : `<header class="top"><div class="in"><h1>Parents</h1><p>Chores, sizes and gift ideas for the two of you</p></div>${cake(3)}</header><div class="in" style="padding-top:22px">${blocked('kids') || '<p class="mute" style="margin-bottom:18px">Gift ideas stay hidden from the person they’re for.</p><button class="btn" data-a="bothParents">Add parents</button>'}</div>`; },
  kids() { const k = kids()[0]; return k ? V.kid(k.id) : `<div class="in"><div class="plain"><h1>Kids</h1></div>${blocked('kids') || `<p class="mute" style="margin:18px 0">Birthdays, gift ideas, sizes, funny quotes, chores and allowance, for each kid.</p><button class="btn" data-a="kid">Add a kid</button>`}</div>`; },
  kid(i) {
    const p = parents().find(x => x.id === i), all = p ? parents() : kids(), k = p || all.find(x => x.id === i) || all[0]; if (!k) return V.kids();
    const me = isMe(k), b = k.bday && nextBirthday(k.bday), shown = p ? ['Chores', 'Sizes', 'Gifts'] : ['Chores', 'Sizes', 'Gifts', 'Moments'], tab = shown.includes(seg) ? seg : shown[0], more = (a, x, n) => `<button class="more" data-a="${a}" data-k="${k.id}" data-id="${x}" aria-label="Edit ${esc(n)}">${I.dots}</button>`, title = (t, a, l) => `<div class="sh" style="margin-top:22px"><h2>${t}</h2><button class="txt" data-a="${a}" data-k="${k.id}">${l}</button></div>`;
    const T = {
      Gifts: () => title(me ? 'Your wish list' : 'Gift ideas', 'gift', 'Add an idea') + (p ? `<p class="mute sm">${me ? 'Your family can see this. Anything they add for you stays hidden from you.' : `${esc(k.n)} won’t see what you add here.${account(k) || db.status.family.members.length < 2 ? '' : ` Give this page the same first name ${esc(k.n)} signs in with to see their wish list.`}`}</p>` : '') + `<ul>${gifts(k).sort((x, y) => (me ? 0 : x.b - y.b) || y.at - x.at).map(g => me ? `<li data-key="${g.id}"><div class="row"><span class="g"><b>${esc(g.n)}</b></span>${linkOf(g.u) ? `<a class="txt" href="${esc(linkOf(g.u))}" target="_blank" rel="noopener">Link</a>` : ''}${g.c ? `<span class="num">$${esc(g.c)}</span>` : ''}${more('gift', g.id, g.n)}</div></li>` : `<li data-key="${g.id}"><div class="row ${g.b ? 'done' : ''}"><button class="hit" data-a="bought" data-id="${g.id}" role="checkbox" aria-checked="${!!g.b}"><span class="ck">${I.check}</span><span class="g"><b>${esc(g.n)}</b><span>${[g.b ? 'Bought' : '', g.w ? 'From ' + esc(g.w.replace(/^Us$/, 'us')) : g.b ? '' : 'No one has it yet'].filter(Boolean).join('. ')}</span></span></button>${linkOf(g.u) ? `<a class="txt" href="${esc(linkOf(g.u))}" target="_blank" rel="noopener">Link</a>` : ''}${g.c ? `<span class="num">$${esc(g.c)}</span>` : ''}${more('gift', g.id, g.n)}</div></li>`).join('') || `<li class="empty">${me ? 'Nothing yet. Add something you’d love.' : 'No ideas yet. Add one when they point at something in a store.'}</li>`}</ul><section class="sec"><h2>Last year ${me ? 'you' : 'they'} got</h2>${[['lastC', 'Christmas'], ['lastB', 'Birthday'], ...(k.last ? [['last', 'Not sorted yet']] : [])].map(([f, l]) => `<button class="row" data-a="lastYear" data-k="${k.id}" data-l="${f}"><span class="g"><b>${l}</b><span style="white-space:pre-line">${esc(k[f]) || 'Tap to add'}</span></span></button>`).join('')}</section>`,
      Sizes: () => `<div class="sz">${(p ? parentSizes : sizeNames).map(z => `<button data-a="size" data-k="${k.id}" data-z="${z}">${z}<strong>${esc(k.sizes?.[z]) || 'Add'}</strong></button>`).join('')}</div><p class="mute sm" style="margin-top:12px">${p ? 'Tap a size to change it.' : 'Tap a size to change it when they grow.'}</p>`,
      Moments: () => title('Quotes and milestones', 'say', 'Add one') + (of('says', k.id).sort((x, y) => y.d.localeCompare(x.d)).map(s => `<button class="say" data-key="${s.id}" data-a="say" data-id="${s.id}">${s.k === 'q' ? `<q>${esc(s.t)}</q>` : `<h2>${esc(s.t)}</h2>`}<span>${s.k === 'q' ? 'Said' : 'Milestone,'} ${fmt(dt(s.d), {month: 'long', day: 'numeric', year: 'numeric'})}</span></button>`).join('') || '<p class="empty">Nothing saved yet. Write down the next funny thing they say.</p>'),
      Chores: () => {
        const row = c => `<li data-key="${c.id}"><div class="row"><button class="hit" data-a="did" data-id="${c.id}" role="checkbox" aria-checked="${did(c)}">${pn(did(c))}<span class="g"><b>${esc(c.n)}</b><span>${[did(c) && (isLoose(c.days) && c.on !== today() ? `Done ${fmt(dt(c.on), {weekday: 'long'})}${c.days === 'm' ? ', ' + short(c.on) : ''}` : 'Done'), !p && (c.p ? `${did(c) ? 'Earned' : 'Earns'} ${money(c.p)}` : !did(c) && 'Just helping out'), !(isLoose(c.days) && did(c)) && (p || c.days) && (late(c) ? '' : dayText(c.days))].filter(Boolean).join('. ')}</span></span></button>${more('chore', c.id, c.n)}</div></li>`;
        const off = allChores(k.id).filter(c => !isLoose(c.days) && !onDay(c.days, day().getDay())), any = ['w', 'm'].map(d => loose(k.id, d).filter(c => !late(c))), old = loose(k.id, 'w').filter(late);
        return (old.length ? `<section class="late"><h2>Left from last week</h2><p>Do ${old.length === 1 ? 'this' : 'these'} first.</p><ul>${old.map(row).join('')}</ul></section>` : '') + (p ? '' : `<div class="bank"><div><strong>${money(k.bal)}</strong><span class="sm" style="color:var(--lit)">Allowance earned</span></div><button class="btn wht" data-a="pay" data-k="${k.id}" ${k.bal > 0 ? '' : 'disabled'}>Pay out</button></div>`) + title('Today’s chores', 'chore', 'Add a chore') + `<ul>${chores(k.id).map(row).join('') || `<li class="empty">${off.length || any.flat().length ? 'Nothing today.' : 'No chores yet. They can be for certain days, or once a week or month.'}</li>`}</ul>` +
          any.map((l, j) => l.length ? `<section class="sec"><h2>${['This week', 'This month'][j]}</h2><ul>${l.map(row).join('')}</ul></section>` : '').join('') +
          (off.length ? `<section class="sec"><h2>Other days</h2><ul>${off.map(c => `<li data-key="${c.id}"><div class="row"><span class="g"><b>${esc(c.n)}</b><span>${dayText(c.days)}${c.p && !p ? `. Earns ${money(c.p)}` : ''}</span></span>${more('chore', c.id, c.n)}</div></li>`).join('')}</ul></section>` : ''); }};
    return `<header class="top"><div class="in"><div class="kidbar"><div class="who" role="group" aria-label="${p ? 'Which parent' : 'Which kid'}">${all.map(x => `<button data-go="kid-${x.id}" aria-pressed="${x.id === k.id}">${esc(x.n)}</button>`).join('')}</div><button class="tiny" data-a="${p ? 'parent' : 'kid'}" aria-label="${p ? 'Add a parent' : 'Add a kid'}">${I.plus}</button></div><h1>${!b ? esc(k.n) : b.n ? pl(b.n, 'day') : 'Today!'}</h1><p>${!b ? 'Chores, sizes and gift ideas' : p ? `${b.n ? `until ${esc(k.n)}’s birthday, on ${short(b.d)}` : `Happy birthday, ${esc(k.n)}`}` : b.n ? `until ${esc(k.n)} turns ${b.age}, on ${short(b.d)}` : `${esc(k.n)} turns ${b.age}`}</p><button class="back" data-a="${p ? 'parent' : 'kid'}" data-k="${k.id}">${b ? 'Change name or birthday' : 'Add a birthday'}</button></div>${cake(p ? 3 : Math.max(1, b.age))}</header>
    <div class="in"><div class="seg">${shown.map(t => `<button data-a="seg" data-t="${t}" aria-pressed="${t === tab}">${t}</button>`).join('')}</div><div id="seg-${tab}">${blocked('kids', 'gifts', 'says', 'chores') || T[tab]()}</div>${p ? (w => `<section class="sec"><h2>Anniversary</h2><button class="row" data-a="wed"><span class="g"><b>${w ? `${nth(w.age)} anniversary` : 'Tap to add the date'}</b>${w ? `<span>${short(w.d)}. Married ${fmt(dt(w.date), {month: 'long', day: 'numeric', year: 'numeric'})}</span>` : ''}</span>${w ? `<span class="num">${w.n ? pl(w.n, 'day') : 'Today'}</span>` : ''}</button></section>`)(wed()) : ''}</div>`;
  },
  house() {
    const n = jobs().filter(u => dueIn(u) < 0).length, ps = list('packs').sort((a, b) => a.at - b.at);
    return `<div class="in"><div class="plain"><h1>House</h1></div><div class="door" style="margin-top:22px"><button data-go="upkeep" style="background:var(--b1)"><b>Upkeep</b><span>${n ? n + ' overdue' : jobs().length ? 'All caught up' : 'Filters, oil, detectors'}</span>${art('tool')}</button><button data-go="reference" style="background:var(--b3)"><b>Reference</b><span>Doctors, sitter, Wi-Fi</span>${art('book')}</button></div>
    <section class="sec"><div class="sh"><h2>Packing lists</h2><button class="txt" data-a="newPack">New list</button></div>${blocked('packs', 'packing') || (ps.length ? `<div class="door">${ps.map((p, i) => { const it = packItems(p.id); return `<button data-key="${p.id}" data-go="pack-${p.id}" style="background:var(--b${[4, 2, 3, 5][i % 4]})"><b>${esc(p.n)}</b><span>${it.filter(x => x.done).length} of ${it.length}</span>${art(p.k)}</button>`; }).join('')}</div>` : '<p class="mute">Lists you can reuse, for Disneyland, a baseball game, or anything else.</p><button class="btn alt" style="margin-top:14px" data-a="packStarters">Add four starter lists</button>')}</section></div>`;
  },
  upkeep() {
    const l = jobs();
    return head('var(--b1)', ['house', 'House'], 'Upkeep', 'Tap a job when it’s done and the next one is set for you', art('tool')) + `<div class="in"><div class="sh" style="margin-top:20px"><h2>What’s next</h2><button class="txt" data-a="job">Add a job</button></div>${blocked('upkeep') || (l.length ? `<ul>${l.map(u => { const n = dueIn(u); return `<li data-key="${u.id}"><div class="row"><button class="hit" data-a="jobDone" data-id="${u.id}" aria-label="Mark done: ${esc(u.n)}">${pn(n >= 0)}<span class="g"><b>${esc(u.n)}</b><span${n < 0 ? ' style="color:var(--sky)"' : ''}>${dueText(n)}${u.note ? '. ' + esc(u.note) : ''}</span></span></button><button class="more" data-a="job" data-id="${u.id}" aria-label="Edit ${esc(u.n)}">${I.dots}</button></div></li>`; }).join('')}</ul>` : '<p class="mute">Start with five jobs most houses need. Then open each one and set when it was last done.</p><button class="btn alt" style="margin-top:14px" data-a="jobStarters">Add five common jobs</button>')}</div>`;
  },
  reference() {
    const docs = list('ref'), row = (l, v, a) => `<li><${a ? 'button' : 'div'} class="row" ${a}><span class="g"><span>${esc(l)}</span>${v ? `<b style="white-space:pre-line">${esc(v)}</b>` : '<b style="color:var(--sky)">Fill in</b>'}</span></${a ? 'button' : 'div'}></li>`;
    return head('var(--b3)', ['house', 'House'], 'Reference', 'Everything you’d otherwise text each other about', art('book')) + `<div class="in">${blocked('ref') || refSections.map(([s, n]) => `<section class="sec"><div class="sh"><h2>${n}</h2><button class="txt" data-a="ref" data-s="${s}">Add</button></div><ul>${s === 'e' ? row('Emergency', '911', '') + row('Poison Control, 24 hours', '1-800-222-1222', '') : ''}${refRows(s, docs).map(f => row(f.l, f.v, `data-a="ref" data-s="${s}" data-id="${esc(f.id)}"`)).join('')}</ul>${s === 'b' ? '<button class="btn alt" data-a="sitter">Copy the sheet for a sitter</button>' : ''}</section>`).join('') + '<p class="mute sm" style="margin-top:26px">Keep Social Security numbers and bank passwords in a password manager, not here.</p>'}</div>`;
  },
  pack(i) {
    const p = get('packs', i); if (!p) return V.house();
    const it = packItems(i), n = it.filter(x => x.done).length, N = it.length;
    return head('var(--b2)', ['house', 'House'], p.n, N && n === N ? 'All packed. Have fun!' : `${n} of ${N} packed`, art(p.k)).replace('</p></div>', `</p><div class="meter"><i style="width:${N ? n / N * 100 : 0}%"></i></div></div>`) + `<div class="in"><form class="add" data-f="packItem" data-id="${i}"><input id="add" name="n" autocomplete="off" enterkeyhint="done" placeholder="Add something to bring" aria-label="Add something to bring"><button aria-label="Add">${I.plus}</button></form><ul style="margin-top:8px">${it.map(x => `<li data-key="${x.id}"><div class="row ${x.done ? 'done' : ''}"><button class="hit" data-a="packed" data-id="${x.id}" role="checkbox" aria-checked="${!!x.done}"><span class="ck">${I.check}</span><span class="g"><b>${esc(x.n)}</b></span></button><button class="more" data-a="packEdit" data-id="${x.id}" aria-label="Edit ${esc(x.n)}">${I.dots}</button></div></li>`).join('')}</ul><div class="two" style="margin-top:18px"><button class="btn alt" data-a="unpack" data-p="${i}" ${n ? '' : 'disabled'}>Reset for next time</button><button class="btn alt" data-a="editPack" data-p="${i}">Rename or delete</button></div></div>`;
  }
};
const blocked = (...c) => c.some(x => db.status.blocked.has(x)) ? '<p class="err" style="margin-top:18px">This part needs the newest database rules. It will open by itself once they’re published in Firebase.</p>' : '';
function coming() {
  const l = [...kids(), ...parents().filter(p => p.bday)].map(k => ({k, b: nextBirthday(k.bday)})).concat(wed() ? {b: wed()} : []).sort((x, y) => x.b.n - y.b.n);
  return l.length ? `<section class="sec"><h2>Coming up</h2><ul>${l.map(({k, b}) => { if (!k) return `<li><button class="row" data-go="parents"><span class="g"><b>${nth(b.age)} anniversary</b><span>${short(b.d)}</span></span><span class="num">${b.n ? pl(b.n, 'day') : 'Today'}</span></button></li>`; const g = gifts(k); return `<li><button class="row" data-go="kid-${k.id}" data-seg="Gifts"><span class="g"><b>${k.r ? esc(k.n) + '’s birthday' : `${esc(k.n)} turns ${b.age}`}</b><span>${short(b.d)}${isMe(k) ? '' : `. ${g.length ? `${pl(g.length, 'gift idea')}, ${g.filter(x => x.b).length} bought` : 'No gift ideas yet'}`}</span></span><span class="num">${b.n ? pl(b.n, 'day') : 'Today'}</span></button></li>`; }).join('')}</ul></section>` : '';
}
// An ingredient with no store goes where you already buy it, or to Vons.
const usualStore = n => { const k = n.toLowerCase(), has = f => stores.find(([s]) => f(db.raw.usuals.get(s) || {}).some(x => x.toLowerCase() === k))?.[0]; return has(u => u.o || []) || has(u => u.oc || []) || has(u => Object.keys(u.n || {}).filter(x => u.n[x] > 0)) || 'vons'; };
// The old "Any store" list became Target. This moves what was on it, once.
function moveAny() {
  if (!['items', 'usuals'].every(c => db.status.loaded.has(c))) return;
  const old = db.raw.usuals.get('any'), ops = list('items').filter(i => i.s === 'any').map(i => ({c: 'items', id: i.id, up: {s: 'target'}}));
  if (old) ops.push(...(db.raw.usuals.has('target') ? [] : [{c: 'usuals', id: 'target', set: {...old}}]), {c: 'usuals', id: 'any', del: true});
  if (ops.length) db.write(ops, failed);
}
const inCart = s => items().filter(i => i.done && i.s === s);
const skipOf = m => skip[m.id] ??= m.g.map((g, j) => g.s === 'pantry' ? j : -1).filter(j => j >= 0);
const head = (c, back, title, sub, a) => `<header class="top" style="--c:${c}"><div class="in"><button class="back" data-go="${back[0]}">${I.back}${back[1]}</button><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div>${a}</header>`;
/* A photo belongs to an item at a store, like its note, so it comes back with the item. Each is a small
   JPEG in its own document beside the usuals, which keeps it on every phone even with no signal. */
const picId = (s, n) => { let h = 5381n; for (const c of nkey(n)) h = (h * 33n ^ BigInt(c.codePointAt(0))) & 0xffffffffffffn; return `pic-${s}-${h.toString(36)}`; };
const picOf = i => { const id = picId(i.s, i.n), d = db.raw.usuals.get(id); return d?.img && {id, ...d}; };
const picUrls = new Map(), picUrl = p => { // one short address per photo, so redrawing the page stays quick
  const had = picUrls.get(p.id); if (had?.img === p.img) return had.url; if (had) URL.revokeObjectURL(had.url);
  const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(p.img), c => c.charCodeAt(0))], {type: 'image/jpeg'})); picUrls.set(p.id, {img: p.img, url}); return url; };
async function shrink(file) { // drawing it again also drops where and when it was taken
  const src = URL.createObjectURL(file), im = new Image(); im.src = src; try { await im.decode(); } finally { URL.revokeObjectURL(src); }
  for (let side = 1100, q = .72; side > 300; side *= .8, q -= .06) { const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); const b = c.toDataURL('image/jpeg', q).split(',')[1]; if (b && b.length < 280000) return b; }
  throw new Error('too big');
}
const picField = i => { const p = picOf(i); return `<div class="picbox" id="picbox">${p ? `<button type="button" data-a="pic" data-id="${i.id}" aria-label="See the photo"><img src="${picUrl(p)}" alt=""></button>` : ''}<button type="button" class="btn alt" data-a="addPic" data-id="${i.id}">${I.camera}${p ? 'Change photo' : 'Add a photo'}</button>${p ? `<button type="button" class="txt" data-a="cutPic" data-id="${i.id}">Remove</button>` : ''}</div>`; };
const item = i => { const by = i.done && who(i.by), n = count(i), sub = [i.done && n > 1 && 'Quantity ' + n, !plain(i.q) && i.q, by && 'Got by ' + by].filter(Boolean).join('. '); return `<li data-key="${i.id}"><div class="row ${i.done ? 'done' : ''}"><button class="hit" data-a="tick" data-id="${i.id}" role="checkbox" aria-checked="${!!i.done}"><span class="ck">${I.check}</span>${(p => p ? `<span class="pic" data-a="pic" data-id="${i.id}"><img src="${picUrl(p)}" alt="Photo of ${esc(i.n)}"></span>` : '')(picOf(i))}<span class="g"><b>${esc(i.n)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</span></button>${i.done ? '' : `<span class="step" role="group" aria-label="How many: ${esc(i.n)}">${n > 1 ? `<button data-key="less" data-a="less" data-id="${i.id}" aria-label="One less">${I.minus}</button><b data-key="n" aria-live="polite">${n}</b>` : ''}<button data-key="more" data-a="more1" data-id="${i.id}" aria-label="One more">${I.plus}</button></span>`}<button class="more" data-a="editItem" data-id="${i.id}" aria-label="Edit ${esc(i.n)}">${I.dots}</button>${i.done ? '' : `<button class="grip" data-grip aria-label="Move ${esc(i.n)}. Drag, or use the up and down arrow keys">${I.grip}</button>`}</div></li>`; };
function mealRows() { const q = query.trim().toLowerCase(); return meals().filter(m => (tag === 'All' || m.t.split(',').includes(tag)) && (!q || m.n.toLowerCase().includes(q) || m.g.some(g => g.n.toLowerCase().includes(q)))).map(m => `<li data-key="${m.id}"><button class="row" data-go="meal-${m.id}">${plate(m.k)}<span class="g"><b>${esc(m.n)}</b><span>${esc(m.g.filter(g => g.s !== 'pantry').slice(0, 4).map(g => g.n).join(', '))}</span></span></button></li>`).join('') || '<li class="empty">No meals match. Try another ingredient, or add a new meal.</li>'; }

/* ---------- before you are in ---------- */
const field = (n, l, o = '') => `<label>${l}<input id="g-${n}" name="${n}" required ${o}></label>`;
function gateView() {
  const ph = phase(new Date().getHours()), pic = `<section class="scene ${ph}" style="background:${skyTop(ph)}">${scene([{on: 2}, {on: 2}, {on: 2}, {on: 2}].map(x => ({...x, go: ''})), ph)}<div class="in"><h1>Our House</h1></div></section>`;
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
  const kids = [...b.childNodes], keyed = new Map([...a.children].filter(x => x.dataset.key).map(x => [x.dataset.key, x]));
  kids.forEach((n, i) => {
    let o = a.childNodes[i]; const k = n.dataset?.key;
    if (k && keyed.has(k)) { const w = keyed.get(k); if (w !== o) a.insertBefore(w, o || null); o = w; } else if (o?.dataset?.key && o.dataset.key !== k) { a.insertBefore(n, o); return; }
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
const tabs = [['home', 'Home', '<path d="M3 12 13 3l10 9v11H3z"/><path d="M10 23v-7h6v7"/>'], ['lists', 'Lists', '<path d="M5 3h16v20H5z"/><path d="M9 9h8M9 14h8"/>'], ['meals', 'Meals', '<path d="M3 12h20c0 6-4 10-10 10S3 18 3 12z"/><path d="M9 7c0-2 2-2 2-4m4 4c0-2 2-2 2-4"/>'], ['kids','Kids','<ellipse cx="13" cy="10" rx="7" ry="8"/><path d="M13 18c-3 3 3 3 0 6"/>'], ['parents','Parents','<circle cx="9" cy="14" r="6.5"/><circle cx="17" cy="14" r="6.5"/>'], ['house','House','<circle cx="8" cy="8" r="5"/><path d="m12 12 10 10m-4-4 3-3"/>']];
function render() {
  if (drag) return; // it is drawn when you let go
  const inside = db.status.user && db.status.family, [v, a] = route(), key = inside ? v + a : 'gate' + gate + !!db.status.user, cur = {list: 'lists', meal: 'meals', kid: db.raw.kids.get(a)?.r ? 'parents' : 'kids', upkeep: 'house', reference: 'house', pack: 'house'}[v] || v;
  const ready = inside && db.COLS.every(c => db.status.loaded.has(c) || db.status.blocked.has(c));
  if (ready) moveAny();
  const t = document.createElement('template'); t.innerHTML = inside ? ready ? V[v](a) : '' : gateView();
  if (key !== last) $('app').replaceChildren(t.content); else morph($('app'), t.content);
  document.body.classList.toggle('nonav', !inside || v === 'shop'); awake(inside && v === 'shop'); $('off').hidden = navigator.onLine || !inside;
  if (inside) { t.innerHTML = tabs.map(([i, n, p]) => `<button data-go="${i}" ${i === cur ? 'aria-current="page"' : ''}><svg viewBox="0 0 26 26" aria-hidden="true">${p}</svg>${n}</button>`).join(''); morph($('nav'), t.content); }
  if (key !== last) { scrollTo(0, 0); tidy = false; if ($('q')) $('q').value = query; }
  last = key;
}
// Keeps the screen on while shopping, on phones that allow it.
let lock = null, wantLock = false, asking = false;
async function awake(on) {
  wantLock = on; if (!on) { lock?.release().catch(() => {}); lock = null; return; }
  if (lock || asking || document.hidden || !navigator.wakeLock) return;
  asking = true; try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch { lock = null; }
  asking = false; if (!wantLock) awake(false);
}
let queued, drag = null; const soon = () => { queued ??= requestAnimationFrame(() => { queued = null; render(); }); };
const go = h => { if ('#' + h === location.hash) { render(); scrollTo(0, 0); } else location.hash = h; };
addEventListener('hashchange', () => { drop(false); hush(); if ($('dlg').open) $('dlg').close(); render(); });
for (const e of ['online', 'offline']) addEventListener(e, soon);
let was = ''; const tick = () => { const c = $('clock'), n = today() + phase(new Date().getHours()); if (c && c.innerHTML !== clock()) c.innerHTML = clock(); if (n !== was) { was = n; soon(); } };
setInterval(tick, 1000); document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); if (wantLock) awake(true); } });

/* ---------- changes, each with Undo ---------- */
function hush() { clearTimeout(tt); $('toast').hidden = true; }
function toast(m, o = {}) { $('toast').innerHTML = `<span>${esc(m)}</span><span style="display:flex">${o.link ? `<button data-go="${o.link[0]}">${o.link[1]}</button>` : ''}${o.undo ? '<button data-a="undo">Undo</button>' : ''}${o.act ? `<button data-a="${o.act[0]}">${o.act[1]}</button>` : ''}</span>`; $('toast').hidden = false; clearTimeout(tt); if (!o.stay) tt = setTimeout(hush, 5000); }
const failed = () => toast('That change didn’t save. Close the app and open it again.', {stay: 1});
function act(ops, msg, link) { if (ops.length) undoOps = db.write(ops, failed); if (msg) toast(msg, {undo: ops.length, link}); else hush(); soon(); }
const nkey = n => n.toLowerCase(), noted = (s, n) => db.raw.usuals.get(s)?.t?.[nkey(n)];
const noteOp = (s, n, q) => ({c: 'usuals', id: s, note: [nkey(n), plain(q) ? '' : q]});
// A note typed before notes were remembered is kept when its item leaves the list. Meal amounts (m) are not notes.
const keepNote = i => i.q && !i.m && !plain(i.q) && !noted(i.s, i.n) ? [noteOp(i.s, i.n, i.q)] : [];
// A renamed or moved item takes its photo along.
const movePic = (i, v) => { const p = picOf(i), to = picId(v.s, v.n); return p && to !== p.id && !db.raw.usuals.has(to) ? [{c: 'usuals', id: to, set: {s: v.s, n: nkey(v.n), img: p.img, at: p.at, by: p.by}}] : []; };
let picker; // held so the phone doesn't drop it while the camera is open
const addOps = l => l.map((x, i) => ({c: 'items', id: newId(), set: {...withNote(x, noted(x.s, x.n)), at: Date.now() - i, by: db.uid()}}));
const learn = l => { for (const s of new Set(l.map(x => x.s))) db.usual(s, l.filter(x => x.s === s).map(x => x.n), 1); };
function shop(g) { const {add, had} = toShop(items(), g, usualStore); act(addOps(add.map(x => ({...x, m: true}))), add.length ? `Added ${add.length}${had ? `, ${had} already listed` : ''}` : 'Already on your lists', ['lists', 'See lists']); }

// All turns into None once every day is lit; a chore needs at least one day before it can be saved.
const dayBoxes = () => [...$('dlg').querySelectorAll('.days input')];
function daysNow() {
  const l = dayBoxes(), n = l.filter(x => x.checked).length; if (!l.length) return;
  const often = $('dlg').querySelector('[name=often]:checked').value, b = $('dlg').querySelector('form>.btn');
  $('dayPick').hidden = often !== 'd'; $('oftenHint').hidden = often === 'd'; $('oftenHint').textContent = often === 'w' ? 'Any day works. It stays until it’s checked off, then comes back on Monday. A missed one jumps to the top.' : 'Any day works. It stays until it’s checked off, then comes back on the 1st.';
  $('dlg').querySelector('[data-a=allDays]').textContent = n === 7 ? 'None' : 'All'; b.disabled = often === 'd' && !n; b.textContent = b.disabled ? 'Pick at least one day' : 'Save';
}
const F = (k, l, o = {}) => ({k, l, ...o}); let onSave = null, onDel = null;
const top = t => `<div class="sh" style="margin:0"><h2 id="dt">${esc(t)}</h2><button type="button" class="txt" data-a="close">Close</button></div>`;
function sheet(title, fields, vals, ok, save, del) { onSave = save; onDel = del; $('dlg').innerHTML = `<form data-f="sheet">${top(title)}${fields.map(f => { const v = esc(vals[f.k] ?? ''), at = `id="f-${f.k}" name="${f.k}" ${f.r ? 'required' : ''} placeholder="${esc(f.ph || '')}"`; if (f.days) return `<div role="radiogroup" aria-label="How often?"><div class="dayq" style="margin-bottom:8px">How often?</div><div class="often">${[['d', 'Certain days'], ['w', 'Weekly'], ['m', 'Monthly']].map(([x, n]) => `<label><input type="radio" name="often" value="${x}" ${x === (isLoose(vals[f.k]) ? vals[f.k] : 'd') ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div><p class="mute sm" id="oftenHint"></p></div><div role="group" id="dayPick" aria-labelledby="dayq"><div class="dayq"><span id="dayq">${esc(f.l)}</span><button type="button" class="txt" data-a="allDays"></button></div><div class="days">${[...'SMTWTFS'].map((c, i) => `<label><input type="checkbox" name="day${i}" ${onDay(vals[f.k], i) ? 'checked' : ''} aria-label="${dayNames[i]}"><span aria-hidden="true">${c}</span></label>`).join('')}</div></div>`; return `<label>${esc(f.l)}${f.o ? `<select ${at}>${f.o.map(([x, n]) => `<option value="${x}" ${x === vals[f.k] ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` : f.area ? `<textarea ${at}>${v}</textarea>` : `<input ${at} value="${v}" type="${f.t || 'text'}" ${f.t === 'number' ? 'min="0" step="any" inputmode="decimal"' : ''} ${f.max ? `max="${f.max}"` : ''} autocomplete="off">`}</label>`; }).join('')}<button class="btn">${ok}</button>${del ? '<button type="button" class="btn alt" data-a="del">Delete</button>' : ''}</form>`; daysNow(); if (!$('dlg').open) $('dlg').showModal(); }
const put = (c, e, v, extra) => act([e.id ? {c, id: e.id, up: v} : {c, id: newId(), set: {at: Date.now(), ...extra, ...v}}], 'Saved'), cut = (c, id, n) => act([{c, id, del: true}], ('Deleted ' + n).trim());
const PICS = [['bag', 'Suitcase'], ['sparks', 'Fireworks'], ['ball', 'Baseball'], ['wave', 'Beach']];
const packOps = (n, k, l, j = 0) => { const id = newId(); return [id, [{c: 'packs', id, set: {n, k, at: Date.now() + j}}, ...l.map(x => x.trim()).filter(Boolean).map((x, i) => ({c: 'packing', id: newId(), set: {pack: id, n: x, done: false, at: Date.now() + i}}))]]; };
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
  tick(e) { const i = db.raw.items.get(e.id); if (i) act([{c: 'items', id: e.id, up: {done: !i.done, by: db.uid()}}, ...keepNote(i)], i.done || route()[0] === 'shop' ? '' : 'Got ' + i.n); },
  step(id, by) { const i = db.raw.items.get(id); if (!i || count({...i, x: (i.x || 0) + by}) === count(i)) return; act([{c: 'items', id, inc: {x: by}}]); db.raw.items.set(id, {...i, x: (i.x || 0) + by}); }, // shown at once
  more1(e) { X.step(e.id, 1); }, less(e) { X.step(e.id, -1); },
  editItem(e) { const i = db.raw.items.get(e.id), q = i && (plain(i.q) ? String(count(i)) : i.q); if (i) sheet('Edit item', [F('n', 'Item', {r: 1}), F('q', 'Amount, size or note (we’ll remember it)'), F('s', 'Store', {o: stores.map(s => [s[0], s[1]])}), ...(i.s === 'hd' ? [F('p', 'Project', {ph: 'Paint the bedroom'})] : [])], {...i, q}, 'Save', v => act([...movePic(i, v), {c: 'items', id: e.id, up: {...v, ...(plain(i.q) || plain(v.q) ? {x: 0} : {})}}, ...(v.q !== q || !i.m ? [noteOp(v.s, v.n, v.q)] : [])], 'Saved'), () => act([{c: 'items', id: e.id, del: true}, ...keepNote(i)], 'Deleted ' + i.n)); if (i) $('dlg').querySelector('form>.btn').insertAdjacentHTML('beforebegin', picField({id: e.id, ...i})); },
  pic(e) { const i = db.raw.items.get(e.id), p = i && picOf(i); if (p) panel(i.n, `<img class="big" src="${picUrl(p)}" alt="Photo of ${esc(i.n)}">${i.q && !plain(i.q) ? `<p>${esc(i.q)}</p>` : ''}`); },
  addPic(e) {
    const f = picker = document.createElement('input'); f.type = 'file'; f.accept = 'image/*';
    f.onchange = async () => {
      const i = db.raw.items.get(e.id), box = $('picbox'); if (!f.files[0] || !i) return; if (box) box.querySelector('.btn').textContent = 'Adding…';
      try { const img = await shrink(f.files[0]); act([{c: 'usuals', id: picId(i.s, i.n), set: {s: i.s, n: nkey(i.n), img, at: Date.now(), by: db.uid()}}], 'Photo added'); await new Promise(ok => setTimeout(ok, 120)); } catch (x) { console.warn('photo', x); toast('That photo didn’t work. Try another one.'); }
      if ($('picbox') === box && box) box.outerHTML = picField({id: e.id, ...i});
    }; f.click();
  },
  cutPic(e) { const i = db.raw.items.get(e.id); if (!i) return; act([{c: 'usuals', id: picId(i.s, i.n), del: true}], 'Photo removed'); db.raw.usuals.delete(picId(i.s, i.n)); $('picbox').outerHTML = picField({id: e.id, ...i}); },
  usual(e) { const l = [{s: e.s, n: e.n, q: '', p: '', done: false}]; act(addOps(l), 'Added ' + e.n); learn(l); },
  tidy() { tidy = !tidy; render(); }, hide(e) { db.usual(e.s, [e.n], null); soon(); },
  allUsuals(e) { const has = new Set(items().filter(i => !i.done && i.s === e.s).map(i => i.n.toLowerCase())), l = mine(e.s).filter(n => !has.has(n.toLowerCase())).map(n => ({s: e.s, n, q: '', p: '', done: false})); act(addOps(l), 'Added ' + pl(l.length, 'item')); },
  setSome(e) {
    sheet('Occasional at ' + sname(e.s), [F('oc', 'One per line', {area: 1, ph: 'Olive oil\nBatteries\nBirthday cake'})], {oc: some(e.s).join('\n')}, 'Save', v => {
      const oc = orderFrom(v.oc), has = db.raw.usuals.has(e.s);
      if (oc.length || has) act([{c: 'usuals', id: e.s, ...(has ? {up: {oc: oc.length ? oc : undefined}} : {set: {oc}})}], 'Saved');
    });
    $('f-oc').style.minHeight = '38vh';
  },
  setUsuals(e) {
    sheet('Our usuals at ' + sname(e.s), [F('o', 'One per line, in the order you walk the store', {area: 1, ph: 'Eggs\nButter\nPaper towels'})], {o: mine(e.s).join('\n')}, 'Save', v => {
      const o = orderFrom(v.o), has = db.raw.usuals.has(e.s);
      if (o.length || has) act([{c: 'usuals', id: e.s, ...(has ? {up: {o: o.length ? o : undefined, w: o.length ? reorder(walk(e.s), o) : undefined}} : {set: {o, w: o}})}], o.length ? `Saved ${pl(o.length, 'usual')}` : 'Back to suggestions');
    });
    $('f-o').style.minHeight = '38vh';
  },
  finish(e) { X.clear(e); go('lists'); setTimeout(() => toast('Cleared the cart', {undo: 1}), 80); },
  clear(e) { const d = inCart(e.s); act([...d.map(i => ({c: 'items', id: i.id, del: true})), ...d.flatMap(keepNote)], 'Cleared the cart'); },
  tag(e) { tag = e.t; render(); },
  starters() { act(starterMeals.map(m => ({c: 'meals', id: newId(), set: {...m, note: ''}})), 'Added eight dinners'); },
  surprise() { const l = meals(), m = l[Math.floor(Math.random() * l.length)]; if (m) { go('meal-' + m.id); setTimeout(() => toast('How about this one?'), 80); } },
  have(e) { const s = skipOf(meal(e.id)), j = +e.j; s.includes(j) ? s.splice(s.indexOf(j), 1) : s.push(j); render(); },
  where(e) { const g = meal(e.id).g[e.j], now = g.s === 'pantry' ? '' : g.s === 'any' ? usualStore(g.n) : g.s;
    panel('Where do you get ' + g.n + '?', `<ul>${stores.map(([s, n]) => `<li><button type="button" class="row" data-a="setWhere" data-id="${e.id}" data-j="${e.j}" data-s="${s}"><span class="g"><b>${esc(n)}</b></span>${s === now ? `<span style="color:var(--sky)">${I.check}</span>` : ''}</button></li>`).join('')}<li><button type="button" class="row" data-a="setWhere" data-id="${e.id}" data-j="${e.j}" data-s="pantry"><span class="g"><b>Pantry</b><span>We usually have it, so start it checked off</span></span></button></li></ul>`); },
  setWhere(e) { $('dlg').close(); const m = meal(e.id), j = +e.j, g = m.g[j]; if (!g) return; const k = skipOf(m); if (e.s === 'pantry' && !k.includes(j)) k.push(j);
    act([{c: 'meals', id: e.id, up: {g: m.g.map((x, i) => i === j ? {...x, s: e.s} : x)}}], e.s === 'pantry' ? `${g.n} is a pantry item` : `${g.n} goes on the ${sname(e.s)} list`); },
  shopMeal(e) { const m = meal(e.id); shop(m.g.filter((_, j) => !skipOf(m).includes(j))); },
  shopWeek() { const g = []; for (let i = 0; i < 7; i++) { const m = meal(plan(iso(day(i)))); if (m) g.push(...m.g.filter((_, j) => !skipOf(m).includes(j))); } g.length ? shop(g) : toast('Pick a dinner first'); },
  pick(e) { const v = plan(e.d); panel(fmt(dt(e.d), {weekday: 'long', month: 'long', day: 'numeric'}), '<ul>' + (meal(v) ? `<li><button type="button" class="row" data-go="meal-${v}"><span class="g"><b style="color:var(--sky)">See what’s in ${esc(dinner(v))}</b></span></button></li>` : '') + meals().map(m => `<li><button type="button" class="row" data-a="setDay" data-d="${e.d}" data-m="${m.id}">${plate(m.k)}<span class="g"><b>${esc(m.n)}</b></span></button></li>`).join('') + `<li><button type="button" class="row" data-a="setDay" data-d="${e.d}" data-m="out"><span class="g"><b>Eating out</b></span></button></li>${v ? `<li><button type="button" class="row" data-a="setDay" data-d="${e.d}" data-m=""><span class="g"><b>Leave it open</b></span></button></li>` : ''}</ul>`); },
  setDay(e) { $('dlg').close(); act([e.m ? {c: 'plan', id: e.d, set: {m: e.m}} : {c: 'plan', id: e.d, del: true}], e.m ? `${dinner(e.m)} on ${fmt(dt(e.d), {weekday: 'long'})}` : 'Left open'); },
  planMeal(e) { panel('Which night?', '<ul>' + [...Array(7)].map((_, i) => { const d = iso(day(i)), v = dinner(plan(d)); return `<li><button type="button" class="row" data-a="setDay" data-d="${d}" data-m="${e.id}"><span class="g"><b>${i ? fmt(dt(d), {weekday: 'long'}) : 'Tonight'}</b><span>${esc(v ? 'Replaces ' + v : 'Open')}</span></span></button></li>`; }).join('') + '</ul>'); },
  newMeal() { mealForm(); }, editMeal(e) { mealForm(meal(e.id)); },
  seg(e) { seg = e.t; render(); },
  kid(e) { const k = get('kids', e.k); sheet(k ? 'Edit kid' : 'Add a kid', [F('n', 'Name', {r: 1}), F('bday', 'Date of birth', {r: 1, t: 'date', max: today()})], k || {}, 'Save', v => { const id = e.k || newId(); act([k ? {c: 'kids', id, up: v} : {c: 'kids', id, set: {...v, bal: 0, sizes: {}, last: ''}}], 'Saved ' + v.n); go('kid-' + id); },
    k && (() => { act([{c: 'kids', id: e.k, del: true}, ...['gifts', 'says', 'chores'].flatMap(c => of(c, e.k).map(x => ({c, id: x.id, del: true})))], 'Deleted ' + k.n); go('kids'); })); },
  bothParents() {
    sheet('Add parents', [F('a', 'Your first name', {r: 1}), F('ab', 'Your birthday', {t: 'date', max: today()}), F('b', 'The other parent’s first name'), F('bb', 'Their birthday', {t: 'date', max: today()}), F('d', 'Your anniversary', {t: 'date', max: today()})], {a: db.status.family.names[db.uid()]}, 'Save', v => {
      act([...[[v.a, v.ab], [v.b, v.bb]].filter(x => x[0]).map(([n, bday], i) => ({c: 'kids', id: newId(), set: {n, bday, r: 'p', sizes: {}, at: Date.now() + i}})), ...(v.d ? [{c: 'kids', id: 'us', set: {r: 'us', d: v.d}}] : [])], 'Saved'); go('parents'); });
  },
  wed() { sheet('Anniversary', [F('d', 'The day you got married', {t: 'date', max: today()})], get('kids', 'us') || {}, 'Save', v => act([v.d ? {c: 'kids', id: 'us', set: {r: 'us', d: v.d}} : {c: 'kids', id: 'us', del: true}], 'Saved')); },
  parent(e) { const k = get('kids', e.k); sheet(k ? 'Edit parent' : 'Add a parent', [F('n', 'First name', {r: 1}), F('bday', 'Birthday, if you like', {t: 'date', max: today()})], k || {}, 'Save', v => { const id = e.k || newId(); act([{c: 'kids', id, ...(k ? {up: v} : {set: {...v, r: 'p', sizes: {}, at: Date.now()}})}], 'Saved ' + v.n); go('kid-' + id); },
    k && (() => { act([{c: 'kids', id: e.k, del: true}, ...['gifts', 'chores'].flatMap(c => of(c, e.k).map(x => ({c, id: x.id, del: true})))], 'Deleted ' + k.n); go('parents'); })); },
  gift(e) { const g = get('gifts', e.id), p = get('kids', e.k), me = isMe(p); sheet(g ? 'Edit gift idea' : me ? 'Add to your wish list' : 'Gift idea for ' + p.n, [F('n', 'What is it?', {r: 1}), F('c', 'About how much, in dollars', {t: 'number'}), ...(me ? [] : [F('w', 'Who’s giving it', {ph: 'Us, grandparents'})]), F('u', 'Link, from Amazon or anywhere', {ph: 'Paste a link'})], g || {}, 'Save', v => put('gifts', e, v, {kid: e.k, b: false, by: db.uid()}), g && (() => cut('gifts', e.id, g.n))); },
  bought(e) { act([{c: 'gifts', id: e.id, up: {b: !get('gifts', e.id).b}}]); },
  lastYear(e) { // "last" is from before Christmas and birthday were apart; it goes away once it is emptied
    const k = get('kids', e.k), all = [F('lastC', 'Christmas', {area: 1}), F('lastB', 'Birthday', {area: 1})], one = all.find(f => f.k === e.l);
    sheet('Last year they got', one ? [one] : [F('last', 'Not sorted yet. Move these to the right box.', {area: 1}), ...all], k, 'Save', v => act([{c: 'kids', id: e.k, up: v}], 'Saved'));
  },
  size(e) { const z = get('kids', e.k).sizes || {}; sheet(e.z + ' size', [F('v', 'Size')], {v: z[e.z]}, 'Save', v => act([{c: 'kids', id: e.k, up: {['sizes.' + e.z]: v.v}}], 'Saved')); },
  say(e) { const s = get('says', e.id), k = e.k; sheet(s ? 'Edit moment' : 'Save a moment', [F('k', 'Kind', {o: [['q', 'Something they said'], ['m', 'A milestone']]}), F('t', 'What happened?', {r: 1, area: 1}), F('d', 'When', {t: 'date', r: 1, max: today()})], s || {k: 'q', d: today()}, 'Save', v => put('says', e, v, {kid: k}), s && (() => cut('says', e.id, ''))); },
  did(e) { const c = get('chores', e.id), on = did(c); act([{c: 'chores', id: e.id, up: {on: on ? '' : today()}}, ...(c.p && get('kids', c.kid) ? [{c: 'kids', id: c.kid, inc: {bal: on ? -c.p : c.p}}] : [])]); },
  allDays() { const l = dayBoxes(), on = !l.every(x => x.checked); l.forEach(x => { x.checked = on; }); daysNow(); },
  chore(e) {
    const c = get('chores', e.id), k = get('kids', c ? c.kid : e.k), paid = !k?.r;
    sheet(c ? 'Edit chore' : 'New chore for ' + k.n, [F('n', 'Chore', {r: 1}), F('days', 'Which days?', {days: 1}), ...(paid ? [F('p', 'Earns, in dollars', {t: 'number'})] : [])], c || {p: .5, days: '-'}, 'Save', // a new chore starts with no day lit, so All is one tap
      v => put('chores', e, {n: v.n, days: v.often !== 'd' ? v.often : [0, 1, 2, 3, 4, 5, 6].filter(i => v['day' + i]).join('').replace('0123456', ''), ...(v.often === 'w' && c?.days !== 'w' ? {wk: today()} : {}), ...(paid ? {p: Math.round((+v.p || 0) * 100) / 100} : {})}, {kid: e.k, on: ''}), c && (() => cut('chores', e.id, c.n)));
  },
  pay(e) { const k = get('kids', e.k); act([{c: 'kids', id: e.k, inc: {bal: -k.bal}}], `Paid ${k.n} ${money(k.bal)}`); },
  jobDone(e) { const u = get('upkeep', e.id); act([{c: 'upkeep', id: e.id, up: {last: today()}}], 'Done. Next one ' + short(plus(today(), u.e))); },
  job(e) { const u = get('upkeep', e.id); sheet(u ? 'Edit job' : 'New job', [F('n', 'Job', {r: 1, ph: 'Clean the gutters'}), F('e', 'How often', {o: [['30', 'Every month'], ['90', 'Every 3 months'], ['180', 'Every 6 months'], ['365', 'Every year']]}), F('last', 'Last done', {t: 'date', r: 1, max: today()}), F('note', 'Size, part or note')], u ? {...u, e: String(u.e)} : {e: '180', last: today()}, 'Save', v => put('upkeep', e, {...v, e: +v.e}, {}), u && (() => cut('upkeep', e.id, u.n))); },
  jobStarters() { act(starterJobs.map(([n, e]) => ({c: 'upkeep', id: newId(), set: {n, e, last: today(), note: ''}})), 'Added five jobs'); },
  ref(e) { const [, name] = refSections.find(r => r[0] === e.s), f = e.id && refRows(e.s, list('ref')).find(x => x.id === e.id), base = f && refSections.some(r => r[2].some(l => refId(r[0], l) === f.id));
    sheet(f ? f.l : 'Add to ' + name, [F('l', 'Label', {r: 1}), F('v', 'Details', {area: 1})], f || {}, 'Save', v => act([{c: 'ref', id: f ? f.id : newId(), set: {...v, sec: e.s, at: f?.at || Date.now()}}], 'Saved'), f && (() => act([base ? {c: 'ref', id: f.id, set: {l: f.l, v: '', sec: e.s, hide: true}} : {c: 'ref', id: f.id, del: true}], 'Deleted ' + f.l))); },
  sitter() { const docs = list('ref'), t = ['e', 'b'].map(s => refSections.find(r => r[0] === s)[1] + '\n' + [...(s === 'e' ? ['Emergency: 911', 'Poison Control: 1-800-222-1222'] : []), ...refRows(s, docs).map(f => f.l + ': ' + (f.v || '______'))].join('\n')).join('\n\n'); navigator.clipboard.writeText(t).then(() => toast('Copied. Paste it into a text.'), () => toast('Your phone blocked copying')); },
  packed(e) { act([{c: 'packing', id: e.id, up: {done: !get('packing', e.id).done}}]); },
  packEdit(e) { const i = get('packing', e.id); sheet('Edit item', [F('n', 'Item', {r: 1})], i, 'Save', v => act([{c: 'packing', id: e.id, up: v}], 'Saved'), () => cut('packing', e.id, i.n)); },
  unpack(e) { act(packItems(e.p).filter(i => i.done).map(i => ({c: 'packing', id: i.id, up: {done: false}})), 'Ready for next time'); },
  newPack() { sheet('New packing list', [F('n', 'What’s it for?', {r: 1, ph: 'Swim lessons'}), F('k', 'Picture', {o: PICS}), F('i', 'What to bring, one per line', {area: 1})], {k: 'bag'}, 'Make the list', v => { const [id, ops] = packOps(v.n, v.k, v.i.split('\n')); act(ops, 'Made ' + v.n); go('pack-' + id); }); },
  packStarters() { act(starterPacks.flatMap((p, j) => packOps(p.n, p.k, p.items, j)[1]), 'Added four lists'); },
  editPack(e) { const p = get('packs', e.p); sheet('Edit list', [F('n', 'Name', {r: 1}), F('k', 'Picture', {o: PICS})], p, 'Save', v => act([{c: 'packs', id: e.p, up: v}], 'Saved'), () => { act([{c: 'packs', id: e.p, del: true}, ...packItems(e.p).map(i => ({c: 'packing', id: i.id, del: true}))], 'Deleted ' + p.n); go('house'); }); },
  async backup() {
    const name = `our-house-${today()}.json`, f = new File([JSON.stringify({app: 'our-house', saved: new Date().toISOString(), family: db.status.family.name, data: Object.fromEntries(db.COLS.map(c => [c, Object.fromEntries(db.raw[c])]))}, null, 1)], name, {type: 'application/json'});
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({files: [f]})) { try { await navigator.share({files: [f]}); } catch {} return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); $('dlg').close(); toast('Backup saved to your downloads');
  },
  restore() { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => { $('dlg').close(); try { const ops = fromBackup(await i.files[0].text(), db.COLS); act(ops, `Restored ${pl(ops.length, 'thing')}`); } catch { toast('That file isn’t one of our backups'); } }; i.click(); },
  family() { const f = db.status.family; panel(f.name, `<ul>${f.members.map(m => `<li><div class="row"><span class="g"><b>${esc(f.names[m] || 'Someone')}</b>${m === db.uid() ? `<span>You, signed in as ${esc(db.status.user.email)}</span>` : ''}</span></div></li>`).join('')}</ul><p class="mute sm">${db.status.pending ? 'Some changes are waiting to sync.' : 'Everything is synced.'}</p><button type="button" class="btn" data-a="invite">Invite someone</button><button type="button" class="btn alt" data-a="names">Change names</button><div class="two"><button type="button" class="btn alt" data-a="backup">Save a backup</button><button type="button" class="btn alt" data-a="restore">Restore</button></div><button type="button" class="txt" data-a="out">Sign out</button>`); },
  names() { const f = db.status.family; sheet('Change names', [F('name', 'Family', {r: 1}), F('my', 'Your first name', {r: 1})], {name: f.name, my: f.names[db.uid()]}, 'Save', v => { db.rename(v.name, v.my).catch(failed); }); },
  async invite() {
    try { const c = await Promise.race([db.invite(), new Promise((_, no) => setTimeout(no, 9000, {code: 'unavailable'}))]);
      panel('Invite someone', `<p>On their phone, have them open this app, create an account, and enter this code:</p><p class="code" id="code">${c.replace(/(.{4})(?=.)/g, '$1 ')}</p><p class="mute sm">It works once and lasts one day. Whoever uses it can see and change everything here, so only share it with family.</p><button type="button" class="btn" data-a="copy" data-c="${c}">Copy a message to send</button>`);
    } catch { toast('You need a signal to make an invite code.'); $('dlg').close(); }
  },
  copy(e) { navigator.clipboard.writeText(`Join our family app: open ${location.origin + location.pathname}, add it to your Home Screen, create an account, and enter this code: ${e.c}`).then(() => { $('dlg').close(); toast('Copied. Paste it into a text.'); }, () => {}); },
  update() { hush(); if (stale) location.reload(); else waiting?.postMessage('update'); }
};
/* ---------- drag to put a shopping list in order ---------- */
const spot = d => { // where the row would land, moving the others out of its way
  const y = d.y - d.y0 + scrollY - d.top0; d.li.style.transform = `translateY(${y}px)`;
  const mid = d.boxes[d.from].mid + y; d.to = d.boxes.filter((b, i) => i !== d.from && b.mid < mid + (i < d.from ? -d.h : d.h) / 2).length;
  d.rows.forEach((r, i) => { if (r !== d.li) r.style.transform = i > d.from && i <= d.to ? `translateY(${-d.h}px)` : i < d.from && i >= d.to ? `translateY(${d.h}px)` : ''; });
};
const roll = () => { if (!drag) return; const top = 70 - drag.y, low = drag.y - (innerHeight - 150), by = top > 0 ? -top : low > 0 ? low : 0; if (by) { scrollBy(0, Math.max(-14, Math.min(14, by / 5))); spot(drag); } requestAnimationFrame(roll); };
function saveOrder(s, moved) {
  const name = li => db.raw.items.get(li.dataset.key)?.n, seq = [...document.querySelectorAll(`[data-list="${s}"] > li`)].map(name).filter(Boolean);
  const was = db.raw.usuals.get(s), w = reorder(walk(s), seq, moved), up = {w, ...(mine(s).length ? {o: inOrder(mine(s).map(n => ({n})), w).map(x => x.n)} : {})};
  act([{c: 'usuals', id: s, ...(was ? {up} : {set: up})}]); db.raw.usuals.set(s, {...was, ...up}); // shown at once
}
function drop(keep) {
  const d = drag; if (!d) return; drag = null;
  d.rows.forEach(r => { r.style.transform = ''; r.classList.remove('lift'); }); d.li.parentNode?.classList.remove('sorting');
  if (keep && d.to !== d.from && d.li.isConnected) { d.li.parentNode.insertBefore(d.li, d.to > d.from ? d.rows[d.to].nextSibling : d.rows[d.to]); const n = db.raw.items.get(d.li.dataset.key)?.n; if (n) saveOrder(d.li.parentNode.dataset.list, n); }
  render();
}
document.addEventListener('pointerdown', ev => {
  const g = ev.target.closest('[data-grip]'); if (!g || drag || ev.button) return; ev.preventDefault(); g.setPointerCapture(ev.pointerId);
  const li = g.closest('li'), rows = [...li.parentNode.children], boxes = rows.map(r => { const b = r.getBoundingClientRect(); return {mid: b.top + b.height / 2, h: b.height}; }), from = rows.indexOf(li);
  drag = {li, rows, boxes, from, to: from, h: boxes[from].h, y: ev.clientY, y0: ev.clientY, top0: scrollY, id: ev.pointerId}; li.classList.add('lift'); li.parentNode.classList.add('sorting'); hush(); roll();
});
document.addEventListener('pointermove', ev => { if (drag?.id === ev.pointerId) { drag.y = ev.clientY; spot(drag); } });
document.addEventListener('pointerup', ev => { if (drag?.id === ev.pointerId) drop(true); });
document.addEventListener('pointercancel', ev => { if (drag?.id === ev.pointerId) drop(false); });
document.addEventListener('keydown', ev => {
  const g = ev.target.closest?.('[data-grip]'), by = {ArrowUp: -1, ArrowDown: 1}[ev.key]; if (!g || !by) return; ev.preventDefault();
  const li = g.closest('li'), to = by < 0 ? li.previousElementSibling : li.nextElementSibling; if (!to) return;
  by < 0 ? to.before(li) : to.after(li); const n = db.raw.items.get(li.dataset.key)?.n; if (n) saveOrder(li.parentNode.dataset.list, n); render(); g.focus();
});
document.addEventListener('click', ev => { const t = ev.target.closest('[data-a],[data-go]'); if (!t) { if (ev.target === $('dlg')) $('dlg').close(); return; }
  if (t.dataset.go !== undefined) { if (!t.dataset.go) return; if (t.dataset.seg) seg = t.dataset.seg; if ($('dlg').open) $('dlg').close(); go(t.dataset.go); } else X[t.dataset.a]?.(t.dataset); });
document.addEventListener('submit', ev => { ev.preventDefault(); const f = ev.target, k = f.dataset.f, v = Object.fromEntries([...new FormData(f)].map(([n, x]) => [n, n === 'pw' ? x : x.trim()]));
  if (k === 'sheet') { for (const e of f.elements) if (e.required && !e.value.trim()) { e.value = ''; e.reportValidity(); return; } $('dlg').close(); onSave(v); return; }
  if (k === 'item') { if (!v.n) return; const l = [{s: f.dataset.id, n: v.n, q: '', p: '', done: false}]; f.elements.n.value = ''; act(addOps(l), ''); learn(l); return; }
  if (k === 'packItem') { if (!v.n) return; f.elements.n.value = ''; act([{c: 'packing', id: newId(), set: {pack: f.dataset.id, n: v.n, done: false, at: Date.now()}}]); return; }
  if (GATE[k]) submitGate(k, v); });
document.addEventListener('input', e => { if (e.target.closest('.days,.often')) daysNow(); if (e.target.id === 'q') { query = e.target.value; render(); } });

/* ---------- keep the app itself up to date ---------- */
// A new version goes in by itself when the app opens or is put away, but never while you are typing.
let waiting, stale = false; if ('serviceWorker' in navigator) {
  const typing = () => drag || $('dlg').open || [...$('app').querySelectorAll('input,textarea')].some(x => x.id !== 'q' && x.value);
  const fresh = () => { if (typing()) return; if (stale) location.reload(); else waiting?.postMessage('update'); };
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => {
    const offer = w => { waiting = w; if (had && performance.now() < 8000 && !typing()) fresh(); else if (had) toast('A new version is ready', {act: ['update', 'Update'], stay: 1}); };
    if (r.waiting) offer(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); }); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) fresh(); else r.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { stale = true; fresh(); } });
}
if (db.ready) db.start(soon);
render();
