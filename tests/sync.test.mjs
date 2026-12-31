// Two phones, one family, one stranger. Runs against local emulators only.
import {createServer} from 'node:http';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium} = createRequire('/opt/node22/lib/node_modules/')('playwright');
const T = {js:'text/javascript',html:'text/html',css:'text/css',png:'image/png',woff2:'font/woff2',webmanifest:'application/json'};
const srv = createServer((q, r) => { let f = q.url.split('?')[0].slice(1) || 'index.html'; try { let b = readFileSync(f); if (f === 'index.html') b = String(b).replace("connect-src 'self'", "connect-src 'self' http://127.0.0.1:*"); if (f === 'config.js') b = 'export default null;'; r.writeHead(200, {'content-type': T[f.split('.').pop()] || 'text/plain', 'cache-control': 'no-store'}); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(8124);
const U = 'http://localhost:8124/', out = process.env.SHOTS || '/tmp/t';
let bad = 0; const ok = (n, v) => { console.log(v ? 'ok  ' : 'FAIL', n); if (!v) bad++; };
const b = await chromium.launch(), errs = [];
const phone = async n => { const c = await b.newContext({viewport: {width: 390, height: 844}, hasTouch: true, permissions: ['clipboard-write']}), p = await c.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(n + ' ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET|update time that is in the future|bad-invite|Failed to load resource|WebChannel|Could not reach/.test(m.text())) errs.push(n + ' ' + m.text().slice(0, 200)); }); await p.goto(U); return p; };
const see = (p, t, ms = 8000) => p.waitForFunction(t => document.querySelector('#app').innerText.includes(t) || document.querySelector('#dlg').innerText.includes(t), t, {timeout: ms}).then(() => true, () => false);
const gone = (p, t) => p.waitForFunction(t => !document.querySelector('#app').innerText.includes(t), t, {timeout: 8000}).then(() => true, () => false);
const at = async (p, h) => { await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(150); };
const shot = (p, n) => p.screenshot({path: `${out}/r-${n}.png`});
const up = async (p, e) => { await p.click('text=I’m new here'); await p.fill('#g-email', e); await p.fill('#g-pw', 'correct horse 9'); await p.click('text=Create account'); return see(p, 'Set up your family'); };
const run = Date.now(); process.on('uncaughtException', async e => { console.log('STOPPED', e.message.split('\n')[0], errs, e.stack.match(/sync.test.mjs:(\d+)/)?.[1]); process.exit(1); });
const [A, B, C] = await Promise.all(['A', 'B', 'C'].map(phone));
await shot(A, 'signin');
ok('three accounts', (await Promise.all([up(A, `a${run}@x.test`), up(B, `b${run}@x.test`), up(C, `c${run}@x.test`)])).every(Boolean));
await A.fill('#g-my', 'Pat'); await A.fill('#g-fam', 'Test <i>family</i>'); await shot(A, 'setup'); await A.click('text=Start our family'); ok('family made', await see(A, 'Dinner tonight')); await A.waitForTimeout(400); await shot(A, 'home');
await A.click('[data-a=family]'); await A.click('text=Invite someone'); await A.waitForSelector('#code'); const code = (await A.innerText('#code')).replace(/\s/g, ''); await shot(A, 'invite'); await A.click('#dlg [data-a=close]');
await C.click('text=I have an invite code'); await C.fill('#g-my', 'Eve'); await C.fill('#g-code', 'AAAABBBBCCCC'); await C.click('text=Join >> nth=-1'); ok('wrong code refused', await see(C, 'That code didn’t work'));
await B.click('text=I have an invite code'); await B.fill('#g-my', 'Sam'); await B.fill('#g-code', code.toLowerCase()); await B.click('button.btn'); ok('joined', await see(B, 'Dinner tonight'));
await C.waitForTimeout(500); await C.fill('#g-code', code); await C.click('button.btn'); await C.waitForTimeout(1500); ok('used code refused', await see(C, 'That code didn’t work'));

await at(A, 'list-costco'); await at(B, 'list-costco');
let t0 = Date.now(); await A.fill('#add', 'Paper plates'); await A.press('#add', 'Enter'); ok('B sees it', await see(B, 'Paper plates')); console.log('     ms', Date.now() - t0);
await B.fill('#add', 'half typed'); await A.fill('#add', 'Eggs'); await A.press('#add', 'Enter'); await see(B, 'Eggs');
ok('typing survives an update', await B.evaluate(() => document.activeElement.id === 'add' && document.activeElement.value === 'half typed'));
await B.click('[aria-label="Edit Eggs"]'); await B.fill('#f-q', '2 dozen'); await B.click('dialog form>.btn'); ok('edit syncs', await see(A, '2 dozen'));
await B.click('[data-a=tick]:has-text("Paper plates")'); ok('check syncs with name', await see(A, 'Got by Sam')); await shot(A, 'costco');
await B.click('text=Undo'); ok('undo syncs', await gone(A, 'Got by Sam'));
// bad signal at the store
await B.context().setOffline(true); await B.click('[data-a=tick]:has-text("Paper plates")'); await B.fill('#add', 'Batteries'); await B.press('#add', 'Enter');
ok('works offline', await see(B, 'Batteries') && await B.isVisible('#off')); await shot(B, 'offline');
await A.fill('#add', 'Rice'); await A.press('#add', 'Enter');
await B.waitForTimeout(300); await B.reload(); ok('opens offline with its changes', await see(B, 'Batteries')); await B.context().setOffline(false);
ok('catches up both ways', await see(A, 'Batteries', 45000) && await see(A, 'Got by Sam') && await see(B, 'Rice', 45000));
// meals
await at(A, 'meals'); await A.click('text=Add eight starter dinners'); await at(B, 'meals'); ok('meals sync', await see(B, 'Taco night'));
await B.click('[data-a=pick] >> nth=0'); await B.click('dialog button:has-text("Taco night")'); await at(A, 'home'); ok('dinner tonight syncs', await see(A, 'Taco night'));
await at(A, 'meals'); await A.waitForTimeout(200); await shot(A, 'meals'); await A.click('[data-a=shopWeek]'); await at(B, 'list-tj'); ok('ingredients land on the right list', await see(B, 'Corn tortillas') && await see(B, 'Salsa'));
await A.fill('#q', 'salmon'); await A.waitForTimeout(100); ok('search', await A.locator('[data-go^=meal-]').count() === 1); await A.fill('#q', '');
await A.click('[data-a=newMeal]'); await A.fill('#f-n', 'Soup'); await A.fill('#f-g', 'Noodles, 1 bag, Vons\nSalt, pantry'); await A.click('dialog form>.btn'); ok('new meal opens', await see(A, 'Noodles')); await shot(A, 'meal');
await A.click('[data-a=editMeal]'); await A.click('dialog [data-a=del]'); await at(B, 'meals'); await B.waitForTimeout(500); ok('delete syncs', !(await B.innerText('#app')).includes('Soup'));
await at(A, 'list-costco'); await A.click('[data-a=clear]'); await A.waitForTimeout(200); ok('clear', !(await A.innerText('#app')).includes('In the cart')); await A.click('text=Undo'); ok('undo clear', await see(A, 'In the cart'));
await at(A, 'home'); await A.click('[data-a=family]'); ok('family name is text, not markup', await see(A, 'Test <i>family</i>')); await A.click('#dlg [data-a=close]');

// the stranger, going around the app and straight at the database
const P = 'projects/demo-house/databases/(default)/documents', base = 'http://127.0.0.1:8080/v1/' + P;
const tok = async e => (await (await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({email: e, password: 'correct horse 9', returnSecureToken: true})})).json());
const [ta, tc] = [await tok(`a${run}@x.test`), await tok(`c${run}@x.test`)];
const call = async (path, tk, method = 'GET', body) => (await fetch(base + path, {method, headers: {...(tk && {authorization: 'Bearer ' + tk}), 'content-type': 'application/json'}, body: body && JSON.stringify(body)})).status;
const fams = await (await fetch(base + '/families', {headers: {authorization: 'Bearer owner'}})).json(), fam = fams.documents.find(d => d.fields.members.arrayValue.values.some(v => v.stringValue === ta.localId)), fid = fam.name.split('/').pop();
const str = s => ({stringValue: s}), mem = fam.fields.members.arrayValue.values;
ok('member can read', await call(`/families/${fid}/items`, ta.idToken) === 200);
for (const [n, tk] of [['stranger', tc.idToken], ['signed out', null]]) {
  ok(n + ' cannot read lists', await call(`/families/${fid}/items`, tk) === 403);
  ok(n + ' cannot read the family', await call(`/families/${fid}`, tk) === 403 && await call('/families', tk) === 403);
  ok(n + ' cannot write', await call(`/families/${fid}/items?documentId=zz`, tk, 'POST', {fields: {n: str('x')}}) === 403);
  ok(n + ' cannot read kids or gifts', await call(`/families/${fid}/kids`, tk) === 403 && await call(`/families/${fid}/gifts`, tk) === 403 && await call(`/families/${fid}/ref`, tk) === 403);
  ok(n + ' cannot browse codes', await call('/invites', tk) === 403);
  ok(n + ' cannot make a code', await call('/invites?documentId=ZZZZZZZZZZZZ', tk, 'POST', {fields: {fid: str(fid), expires: {timestampValue: new Date(Date.now() + 36e5).toISOString()}}}) === 403);
}
const joinAs = (jw, members, uid = tc.localId) => call(`/families/${fid}?updateMask.fieldPaths=members&updateMask.fieldPaths=joinedWith&updateMask.fieldPaths=${encodeURIComponent('names.`' + uid + '`')}`, tc.idToken, 'PATCH', {fields: {members: {arrayValue: {values: members}}, joinedWith: str(jw), names: {mapValue: {fields: {[uid]: str('Eve')}}}}});
const mk = (c, ms) => fetch(base + '/invites?documentId=' + c, {method: 'POST', headers: {authorization: 'Bearer owner', 'content-type': 'application/json'}, body: JSON.stringify({fields: {fid: str(fid), expires: {timestampValue: new Date(Date.now() + ms).toISOString()}}})});
await mk('EXPIREDEXPIR', -1000); await mk('GOODGOODGOOD', 36e5);
ok('used code cannot join', await joinAs(code, [...mem, str(tc.localId)]) === 403);
ok('expired code cannot join', await joinAs('EXPIREDEXPIR', [...mem, str(tc.localId)]) === 403);
ok('good code cannot push others out', await joinAs('GOODGOODGOOD', [str(tc.localId)]) === 403);
ok('good code cannot add a third person', await joinAs('GOODGOODGOOD', [...mem, str(tc.localId), str('other')]) === 403);
ok('good code works, so the refusals above mean something', await joinAs('GOODGOODGOOD', [...mem, str(tc.localId)]) === 200);

// skies, at fixed hours, plus widths
for (const h of [6, 12, 18, 23]) { await A.clock.setFixedTime(new Date(2026, 11, 31, h, 5)); await A.waitForTimeout(50); await A.reload(); await see(A, 'Dinner tonight'); await A.waitForTimeout(600); await shot(A, 'sky' + h); }
for (const w of [340, 1280]) { await A.setViewportSize({width: w, height: 800}); for (const h of ['home', 'lists', 'list-costco', 'meals']) { await at(A, h); ok(`${h} fits ${w}`, await A.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (h === 'home') await shot(A, 'w' + w); } }
console.log('errors', errs); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
