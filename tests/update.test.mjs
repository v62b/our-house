// A phone with an old copy gets the new one by itself, but not while someone is typing. Needs no emulator.
import {createServer} from 'node:http';import {readFileSync} from 'node:fs';import {createRequire} from 'node:module';
const {chromium} = createRequire('/opt/node22/lib/node_modules/')('playwright');
const T = {js:'text/javascript',html:'text/html',css:'text/css',png:'image/png',woff2:'font/woff2',webmanifest:'application/json'};
let v = 1; const srv = createServer((q, r) => { const f = q.url.split('?')[0].slice(1) || 'index.html'; try { let b = readFileSync(f); if (f === 'sw.js') b = String(b).replace(/house-\w+/, 'house-test' + v); if (f === 'config.js') b = 'export default null;'; if (f === 'app.js') b = `window.V=${v};` + b; r.writeHead(200, {'content-type': T[f.split('.').pop()] || 'text/plain', 'cache-control': 'no-store'}); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(8127);
let bad = 0; const ok = (n, x) => { console.log(x ? 'ok  ' : 'FAIL', n); if (!x) bad++; };
const b = await chromium.launch(), p = await b.newPage(); p.setDefaultTimeout(8000);
const is = n => p.waitForFunction(n => window.V === n, n).then(() => true, () => false);
const hide = h => p.evaluate(h => { Object.defineProperty(document, 'hidden', {value: h, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); }, h);
await p.goto('http://localhost:8127/'); await p.waitForFunction(() => navigator.serviceWorker.controller);
await p.reload(); await p.waitForSelector('#g-email'); v = 2; await p.reload(); ok('opening the app brings the new version', await is(2));
await p.waitForSelector('#g-email'); await p.waitForTimeout(8200); await p.fill('#g-email', 'half@typed'); v = 3; await hide(true); await hide(false); await p.waitForSelector('#toast [data-a=update]'); await hide(true); await p.waitForTimeout(700);
ok('typing is never interrupted', await p.evaluate(() => window.V) === 2 && await p.inputValue('#g-email') === 'half@typed');
await p.fill('#g-email', ''); await hide(true); ok('putting the app away brings the new version', await is(3));
await b.close(); srv.close(); process.exit(bad ? 1 : 0);
