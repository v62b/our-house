// Everything that talks to Firebase. The app keeps working offline: writes land
// in the phone's own copy at once and are sent when there is signal again.
import * as F from './vendor/firebase.js';
import config from './config.js';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
export const ready = !!config || local;
let auth, db, fid = null, stops = [], creating = false, latest;
export const COLS = ['items', 'meals', 'plan', 'usuals', 'kids', 'gifts', 'says', 'chores', 'upkeep', 'packs', 'packing', 'ref'];
export const raw = Object.fromEntries(COLS.map(c => [c, new Map()]));
export const status = {user: undefined, family: undefined, loaded: new Set(), blocked: new Set(), pending: false};

export function start(onChange) {
  const app = F.initializeApp(config || {apiKey: 'demo', projectId: 'demo-house'});
  auth = F.initializeAuth(app, {persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence]});
  db = F.initializeFirestore(app, {localCache: F.persistentLocalCache({tabManager: F.persistentMultipleTabManager()})});
  if (!config) { F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true}); F.connectFirestoreEmulator(db, '127.0.0.1', 8080); }
  let stopFamily;
  F.onAuthStateChanged(auth, user => {
    stopFamily?.(); drop(); status.user = user; status.family = undefined; onChange();
    if (!user) return;
    stopFamily = F.onSnapshot(F.query(F.collection(db, 'families'), F.where('members', 'array-contains', user.uid)), latest = snap => {
      if (creating) { creating = snap; return; } // the server must have the family before its lists can open
      const d = snap.docs[0];
      // An empty answer from the phone's own copy proves nothing, so wait for the server.
      if (!d) { if (!snap.metadata.fromCache) { drop(); status.family = null; onChange(); } return; }
      status.family = {id: d.id, ...d.data()};
      if (fid !== d.id) { drop(); fid = d.id; listen(onChange); }
      onChange();
    }, e => { console.error('family', e.code); setTimeout(onChange, 0); });
  });
}
function drop() { stops.forEach(f => f()); stops = []; fid = null; status.loaded.clear(); status.blocked.clear(); for (const m of Object.values(raw)) m.clear(); }
function listen(onChange) {
  const wait = {};
  const mine = fid, sub = c => stops.push(F.onSnapshot(F.collection(db, 'families', fid, c), {includeMetadataChanges: true}, snap => {
    for (const ch of snap.docChanges()) ch.type === 'removed' ? raw[c].delete(ch.doc.id) : raw[c].set(ch.doc.id, ch.doc.data());
    wait[c] = snap.metadata.hasPendingWrites; status.pending = Object.values(wait).some(Boolean);
    status.loaded.add(c); status.blocked.delete(c); onChange();
  }, e => { console.error(c, e.code); status.blocked.add(c); onChange(); setTimeout(() => { if (fid === mine) sub(c); }, 20000); }));
  COLS.forEach(sub);
}

/* ops: {c, id, set} makes or replaces, {c, id, up} changes fields, {c, id, inc} adds to
   numbers so two phones never overwrite each other, {c, id, note: [name, text]} keeps a
   remembered note (no text forgets it), {c, id, del: true} removes */
export function write(ops, onError) {
  const back = ops.map(({c, id, set, up, inc, note}) => {
    const was = raw[c].get(id);
    if (note) return {c, id, note: [note[0], was?.t?.[note[0]]]};
    if (inc) return {c, id, inc: Object.fromEntries(Object.entries(inc).map(([k, v]) => [k, -v]))};
    if (!was) return {c, id, del: true};
    if (up && !set) return {c, id, up: Object.fromEntries(Object.keys(up).map(k => [k, k.split('.').reduce((o, x) => o?.[x], was)]))};
    return {c, id, set: {...was}};
  });
  for (let i = 0; i < ops.length; i += 400) {
    const b = F.writeBatch(db);
    for (const {c, id, set, up, inc, note} of ops.slice(i, i + 400)) {
      const ref = F.doc(db, 'families', fid, c, id);
      if (note) b.set(ref, {t: {[note[0]]: note[1] || F.deleteField()}}, {merge: true});
      else if (set) b.set(ref, set);
      else if (inc) b.update(ref, Object.fromEntries(Object.entries(inc).map(([k, v]) => [k, F.increment(v)])));
      else if (up) b.update(ref, Object.fromEntries(Object.entries(up).map(([k, v]) => [k, v === undefined ? F.deleteField() : v])));
      else b.delete(ref);
    }
    b.commit().catch(e => { console.error('write', e.code); if (e.code !== 'not-found') onError?.(e); });
  }
  return back.reverse();
}
// value: a number to count up by, or null to hide the suggestion
export const usual = (s, names, value) => F.setDoc(F.doc(db, 'families', fid, 'usuals', s),
  {n: Object.fromEntries(names.filter(n => !/^__.*__$/.test(n)).map(n => [n, value === null ? null : F.increment(value)]))}, {merge: true}).catch(() => {});

export const signIn = (email, pw) => F.signInWithEmailAndPassword(auth, email, pw);
export const signUp = (email, pw) => F.createUserWithEmailAndPassword(auth, email, pw);
export const reset = email => F.sendPasswordResetEmail(auth, email);
export const signOut = () => F.signOut(auth);
export const uid = () => auth.currentUser?.uid;

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const rand = n => { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 248 && s.length < n) s += LETTERS[b % 31]; return s; };
export async function startFamily(name, my) {
  creating = true;
  let held;
  try { await F.setDoc(F.doc(db, 'families', rand(20)), {name, members: [uid()], names: {[uid()]: my}}); } finally { held = creating; creating = false; }
  if (held !== true) latest(held);
}
export const rename = (name, my) => F.updateDoc(F.doc(db, 'families', fid), {name, ['names.' + uid()]: my});
export async function invite() {
  const code = rand(12);
  await F.setDoc(F.doc(db, 'invites', code), {fid, expires: F.Timestamp.fromMillis(Date.now() + 864e5)});
  return code;
}
export async function join(code, my) {
  code = code.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const i = code.length === 12 && await F.getDocFromServer(F.doc(db, 'invites', code));
  if (!i || !i.exists() || i.data().expires.toMillis() < Date.now()) throw {code: 'bad-invite'};
  await F.updateDoc(F.doc(db, 'families', i.data().fid), {members: F.arrayUnion(uid()), ['names.' + uid()]: my, joinedWith: code});
  F.deleteDoc(F.doc(db, 'invites', code)).catch(() => {}); // one use only
}
