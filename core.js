// Plain logic with no screen or network, so it can be tested on its own.
export const day = (n = 0, from = new Date()) => { const d = new Date(from); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dt = s => new Date(s + 'T12:00:00');
export const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
export const phase = h => h < 5 || h >= 20 ? 'night' : h < 7 ? 'dawn' : h < 17 ? 'day' : 'dusk';

export const stores = [['costco', 'Costco', '--b1'], ['tj', "Trader Joe's", '--b2'], ['sprouts', 'Sprouts', '--b3'], ['vons', 'Vons', '--b4'], ['hd', 'Home Depot', '--b5'], ['target', 'Target', '--b6']];
export const sname = s => stores.find(x => x[0] === s)?.[1] || '';
const squash = s => s.toLowerCase().replace(/[^a-z]/g, '');

export const starterUsuals = {costco: ['Paper towels', 'Eggs', 'Rotisserie chicken', 'Bananas', 'Coffee beans', 'String cheese', 'Dish pods', 'Laundry detergent'], tj: ['Mandarin orange chicken', 'Sourdough', 'Hummus', 'Frozen fried rice', 'Dark chocolate', 'Flowers'], sprouts: ['Apples', 'Avocados', 'Bulk almonds', 'Baby carrots', 'Berries', 'Sparkling water'], vons: ['Milk', 'Sandwich bread', 'Butter', 'Yogurt', 'Cereal', 'Ice cream'], hd: ['Trash bags', 'AA batteries', 'LED bulbs', 'Furnace filter', 'Wood screws'], target: ['Shampoo', 'Toothpaste', 'Kids’ socks', 'Birthday cards', 'Wrapping paper', 'Crayons', 'Sunscreen', 'Light bulbs']};
/* what you add most, then a few starters; null means "stop suggesting this" */
export function usuals(store, counts = {}, taken = []) {
  const no = new Set(taken.map(x => x.toLowerCase()));
  const mine = Object.entries(counts).filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(x => x[0]);
  const seen = new Set();
  return [...mine, ...starterUsuals[store].filter(n => counts[n] !== null)].filter(n => { const k = n.toLowerCase(); if (no.has(k) || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 12);
}

/* a family's own usuals for one store: one per line, in the order you walk the store */
export function orderFrom(text) {
  const seen = new Set();
  return text.split('\n').map(l => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(n => n && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase())).slice(0, 200);
}
export const inOrder = (items, order = []) => { const at = new Map(order.map((n, i) => [n.toLowerCase(), i])), r = i => at.get(i.n.toLowerCase()) ?? order.length; return [...items].sort((a, b) => r(a) - r(b)); };
/* how many to get. x is what the plus and minus buttons added, kept apart so two phones can both tap;
   an amount that is only a number ("3") is the count it starts from */
export const plain = q => /^\d{1,3}$/.test(q || '');
export const count = i => Math.max(1, (plain(i.q) ? +i.q : 1) + (i.x || 0));

/* put a remembered note on something being added, beside any amount it came with */
export function withNote(i, t) {
  if (!t) return i;
  if (!i.q) return {...i, q: t};
  return plain(i.q) ? {...i, q: t, x: i.q - 1} : i.q.includes(t) ? i : {...i, q: i.q + ', ' + t};
}

/* the store's order after a drag: what is on screen (seq) goes as shown, and names that
   are not on the list today stay next to the neighbor they had */
export function reorder(was, seq, moved) {
  const low = n => n.toLowerCase(), seen = new Set(), out = seq.filter(n => !seen.has(low(n)) && seen.add(low(n))), shown = new Set(seen);
  let after = -1;
  for (const n of was) {
    if (moved && low(n) === low(moved)) continue;
    if (shown.has(low(n))) after = out.findIndex(x => low(x) === low(n));
    else if (!seen.has(low(n))) { seen.add(low(n)); out.splice(++after, 0, n); }
  }
  return out.slice(0, 400);
}

/* one ingredient per line: name, amount, store */
export const toLines = g => g.map(x => [x.n, x.q, x.s === 'pantry' ? 'Pantry' : sname(x.s)].filter(Boolean).join(', ')).join('\n');
export const fromLines = t => t.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
  const p = l.split(',').map(x => x.trim()), z = p.length > 1 ? squash(p[p.length - 1]) : '';
  const s = z === 'pantry' ? 'pantry' : z && stores.find(x => squash(x[1]) === z || x[0] === z)?.[0];
  if (s) p.pop();
  return {n: p[0], q: p.slice(1).filter(Boolean).join(', '), s: s || 'any'};
}).filter(g => g.n);

/* which ingredients still need to go on a list, given what is already there */
// 'any' is an ingredient with no store named; where() picks its list
export function toShop(items, ingredients, where = () => 'vons') {
  const open = items.filter(i => !i.done), add = [];
  let had = 0;
  for (const g of ingredients) {
    const free = g.s === 'pantry' || g.s === 'any', s = free ? where(g.n) : g.s, k = g.n.toLowerCase();
    if ([...open, ...add].some(i => i.n.toLowerCase() === k && (free || i.s === s))) { had++; continue; }
    add.push({s, n: g.n, q: g.q || '', p: '', done: false});
  }
  return {add, had};
}

const g = a => fromLines(a.replaceAll(';', '\n'));
export const starterMeals = [
  ['Taco night', 'Quick,Kid favorite', 'taco', 'Ground beef,1.5 lb,costco;Corn tortillas,1 pack,tj;Shredded cheese,1 bag,costco;Avocados,3,sprouts;Limes,3,sprouts;Salsa,1 jar,tj;Cumin and chili powder,pantry'],
  ['Sheet pan chicken', 'Quick', 'pan', 'Chicken thighs,2 lb,costco;Broccoli,2 heads,sprouts;Baby potatoes,1.5 lb,tj;Lemon,1,sprouts;Olive oil,pantry;Garlic,pantry'],
  ['Spaghetti and meatballs', 'Kid favorite', 'pasta', 'Spaghetti,1 lb,tj;Frozen meatballs,1 bag,costco;Marinara,1 jar,tj;Parmesan,1 wedge,costco;Salad kit,1,vons'],
  ['Homemade pizza', 'Kid favorite', 'pizza', 'Pizza dough,2,tj;Mozzarella,1 lb,costco;Pizza sauce,1 jar,tj;Pepperoni,1 pack,vons;Basil,1 bunch,sprouts'],
  ['Backyard burgers', 'Grill,Kid favorite', 'burger', 'Burger patties,1 pack,costco;Brioche buns,8,tj;Cheddar slices,1 pack,vons;Tomatoes,2,sprouts;Lettuce,1 head,sprouts;Ketchup and mustard,pantry'],
  ['Slow cooker chili', 'Slow cooker', 'bowl', 'Ground turkey,2 lb,costco;Kidney beans,2 cans,vons;Diced tomatoes,2 cans,vons;Bell peppers,2,sprouts;Onion,1,sprouts;Cornbread mix,1 box,tj;Chili powder,pantry'],
  ['Grilled salmon and rice', 'Grill,Quick', 'fish', 'Salmon,1.5 lb,costco;Asparagus,1 bunch,sprouts;Jasmine rice,1 bag,tj;Lemon,1,sprouts;Soy sauce,pantry'],
  ['Breakfast for dinner', 'Quick,Kid favorite', 'cake', 'Pancake mix,1 box,tj;Eggs,1 dozen,costco;Bacon,1 pack,costco;Berries,1 box,sprouts;Maple syrup,pantry']
].map(([n, t, k, a]) => ({n, t, k, g: g(a)}));

export const diff = (s, from = new Date()) => Math.round((dt(s) - day(0, from)) / 864e5);
export const plus = (s, n) => iso(day(n, dt(s)));
export const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round((+n || 0) * 100) / 100).toFixed(2);
export function nextBirthday(bday, from = new Date()) {
  const b = dt(bday), t = day(0, from); let y = t.getFullYear();
  const on = y => new Date(y, b.getMonth(), b.getDate(), 12);
  if (iso(on(y)) < iso(t)) y++;
  return {n: diff(iso(on(y)), from), age: y - b.getFullYear(), d: iso(on(y))};
}
export const dueIn = (u, from) => diff(plus(u.last, u.e), from);
export const dueText = n => n < 0 ? pl(-n, 'day') + ' overdue' : n === 0 ? 'Due today' : n < 45 ? 'Due in ' + pl(n, 'day') : 'Due in about ' + pl(Math.round(n / 30), 'month');
/* a chore's days as digits, Sunday 0 to Saturday 6; nothing means every day */
export const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const onDay = (days, n) => !days || days.includes(n);
/* 'w' and 'm' are once a week or month, on any day. A tick lasts until the next Monday or the 1st. */
export const isLoose = days => days === 'w' || days === 'm';
export const weekStart = now => plus(now, -((dt(now).getDay() + 6) % 7));
export function isDone(c, now) {
  if (!c.on) return false;
  if (c.days === 'm') return c.on.slice(0, 7) === now.slice(0, 7);
  return c.days === 'w' ? c.on >= weekStart(now) && c.on < plus(weekStart(now), 7) : c.on === now;
}
/* a weekly chore nobody did last week. since: the day it became weekly */
export const isLate = (c, since, now) => c.days === 'w' && !isDone(c, now) && since < weekStart(now) && (c.on || '') < plus(weekStart(now), -7);
export const lastWeek = now => { const d = dt(now); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() < 7; };
/* one person's window: 0 dark, 1 a lamp (today is done, the week isn't), 2 fully lit. Monthly chores join in for the month's last seven days */
export function windowOf(todays, weekly, monthly, now) {
  if (!todays.length && !weekly.length && !monthly.length) return 0;
  if (!todays.every(c => isDone(c, now))) return 0;
  return [...weekly, ...(lastWeek(now) ? monthly : [])].every(c => isDone(c, now)) ? 2 : 1;
}
export const dayText = days => !days ? 'Every day' : days === 'w' ? 'Any day this week' : days === 'm' ? 'Any day this month' : days === '12345' ? 'Weekdays' : days === '06' ? 'Weekends' : days.length === 1 ? dayNames[days] + 's' : [...days].map(d => dayNames[d].slice(0, 3)).join(', ');
/* the web address in whatever was pasted; shopping apps often share a sentence with the link inside */
export function linkOf(t = '') {
  const m = /https?:\/\/[^\s<>"]+/i.exec(t) || /(?:^|\s)((?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"]*)?)(?=\s|$)/i.exec(t);
  return !m ? '' : (m[1] ? 'https://' + m[1] : m[0]).replace(/[.,!)]+$/, '');
}
export const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
export const parentSizes = ['Shirt', 'Pants', 'Shoes', 'Jacket', 'Socks', 'Ring'];
export const sizeNames = ['Shirt', 'Pants', 'Shoes', 'Jacket', 'Swimsuit', 'Socks'];
export const starterJobs = [['Change the furnace filter', 90], ['Test smoke detectors', 180], ['Oil change', 180], ['Clean the dryer vent', 365], ['Flush the water heater', 365]];
export const starterPacks = [
  ['Disneyland day', 'sparks', 'Park tickets on phones;Sunscreen;Hats;Refillable water bottles;Snacks;Portable charger;Stroller;Light jackets for the evening;Autograph book and pen;Bandages for blisters'],
  ['Baseball game', 'ball', 'Tickets;Gloves for foul balls;Caps;Sunscreen;Clear bag;Sealed water bottles;Peanuts;Blanket or seat pads'],
  ['Beach day', 'wave', 'Towels;Umbrella;Sunscreen;Sand toys;Cooler with lunch;Change of clothes;Bag for wet things;Baby powder for sandy feet'],
  ['Weekend away', 'bag', 'Pajamas;Toothbrushes;Phone chargers;Medicines;Favorite stuffed animals;Swimsuits;Car snacks']
].map(([n, k, i]) => ({n, k, items: i.split(';')}));
export const refSections = [
  ['e', 'Emergency', ['Our address', 'Neighbor to call']],
  ['d', 'Doctors and insurance', ['Pediatrician', 'Dentist', 'Insurance plan', 'Member number', 'Pharmacy', 'Vet']],
  ['b', 'Babysitter sheet', ['Allergies', 'Bedtime', 'Bedtime routine', 'Screen rules', 'Dog care', 'Where we’ll be']],
  ['h', 'Around the house', ['Wi-Fi name', 'Wi-Fi password', 'Water shutoff', 'Paint colors']]];
export const refId = (sec, label) => sec + '-' + label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
/* the usual blanks, then anything the family added */
export function refRows(sec, docs) {
  const base = refSections.find(r => r[0] === sec)[2].map(l => ({id: refId(sec, l), l, v: ''})), mine = docs.filter(d => d.sec === sec);
  return [...base.map(b => mine.find(d => d.id === b.id) || b), ...mine.filter(d => !base.some(b => b.id === d.id)).sort((a, b) => (a.at || 0) - (b.at || 0))].filter(r => !r.hide);
}
/* turn a backup file back into changes, ignoring anything unexpected */
export function fromBackup(text, cols) {
  const j = JSON.parse(text); if (j?.app !== 'our-house' || typeof j.data !== 'object') throw new Error('not a backup');
  return cols.flatMap(c => Object.entries(j.data[c] || {}).filter(([id, d]) => /^[\w-]{1,80}$/.test(id) && d && typeof d === 'object' && !Array.isArray(d)).map(([id, set]) => ({c, id, set})));
}
