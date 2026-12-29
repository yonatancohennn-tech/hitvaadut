import test, { before, after, beforeEach } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, getDoc, deleteDoc, writeBatch, collection, getDocs, setLogLevel } from 'firebase/firestore';
import { firestoreStore } from '../public/store-firebase.js';
setLogLevel('silent');
let env; const as = (u) => { const db = env.authenticatedContext(u).firestore(); return { db, s: firestoreStore(db, () => u) }; };
const H = 36e5, NOW = Date.now(), JPG = 'data:image/jpeg;base64,' + 'A'.repeat(60);
const ev = (o = {}) => ({ hostName: 'הרב לוי', hostTitle: 'הרב', kind: 'farb', title: 'התוועדות כ"ד טבת', about: '', topic: 'חסידות', audience: 'all', lang: 'he', city: 'חיפה', address: '', hideAddress: true, online: false,
  start: NOW + 5 * H, end: NOW + 8 * H, until: NOW + 8 * H, weekly: false, capacity: 3, cover: '', photos: 0, kibud: '', bring: '', ...o });
const place = { address: 'רחוב הדוגמה 1', link: '', phone: '' }, r = (seats = 1) => ({ name: 'אורח', phone: '050', seats, note: '' });
const prof = (name, role = 'guest', title = '') => ({ name, role, title });
before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-hitvaadut', firestore: { rules: fs.readFileSync('firestore.rules', 'utf8') } }); });
after(() => env.cleanup());
let host, a, b, c, anon, id;
beforeEach(async () => {
  await env.clearFirestore(); host = as('host'); a = as('a'); b = as('b'); c = as('c'); anon = env.unauthenticatedContext().firestore();
  await host.s.saveProfile(prof('הרב לוי', 'host', 'הרב')); await a.s.saveProfile(prof('אבי')); await b.s.saveProfile(prof('בני')); await c.s.saveProfile(prof('גדי'));
  id = await host.s.saveEvent(null, ev(), place, [JPG]);
});
const taken = async () => (await host.s.getEvent(id)).taken;

test('the full guest flow: register, wait, a place opens, cancel', async () => {
  assert.equal(await a.s.rsvp(id, r(2)), 'in'); assert.equal(await b.s.rsvp(id, r(2)), 'wait'); assert.equal(await taken(), 2);
  await assert.rejects(b.s.promote(id, 'b')); await a.s.removeRsvp(id, 'a'); assert.equal(await taken(), 0);
  await b.s.promote(id, 'b'); assert.equal(await taken(), 2); assert.deepEqual((await b.s.getPrivate()).going, [id]);
});
test('host promotes, marks arrival, removes', async () => {
  await a.s.rsvp(id, r(3)); await b.s.rsvp(id, r(1)); await assert.rejects(host.s.promote(id, 'b'));
  await host.s.removeRsvp(id, 'a'); await host.s.promote(id, 'b'); await host.s.setCame(id, 'b', true); assert.equal(await taken(), 1);
  assert.equal((await host.s.listRsvps(id)).length, 1);
});
test('names and phones stay private', async () => {
  await a.s.rsvp(id, r()); await assertFails(getDoc(doc(b.db, 'events', id, 'rsvps', 'a'))); await assertFails(getDocs(collection(b.db, 'events', id, 'rsvps')));
  await assertFails(getDoc(doc(anon, 'events', id, 'rsvps', 'a'))); await assertFails(getDoc(doc(b.db, 'private', 'a')));
});
test('exact address only for registered people', async () => {
  const p = (d) => getDoc(doc(d, 'events', id, 'private', 'place')); await assertFails(p(anon)); await assertFails(p(a.db));
  await a.s.rsvp(id, r(3)); await assertSucceeds(p(a.db)); await b.s.rsvp(id, r()); await assertFails(p(b.db)); await assertSucceeds(p(host.db));
});
test('counters cannot be forged', async () => {
  const e = (d) => doc(d, 'events', id);
  await assertFails(updateDoc(e(a.db), { taken: 1 })); await assertFails(updateDoc(e(a.db), { likes: 1 })); await assertFails(updateDoc(e(host.db), { likes: 50 }));
  await assertFails(updateDoc(doc(host.db, 'users', 'host'), { likes: 9 })); await assertFails(updateDoc(doc(host.db, 'users', 'host'), { verified: true }));
  await assertFails(setDoc(doc(a.db, 'events', id, 'rsvps', 'a'), { ...r(), state: 'in', came: false, at: 1 }));      // seat without counting it
  const over = writeBatch(a.db); over.set(doc(a.db, 'events', id, 'rsvps', 'a'), { ...r(9), state: 'in', came: false, at: 1 }); over.update(e(a.db), { taken: 9 }); await assertFails(over.commit());
  const two = writeBatch(a.db); two.set(doc(a.db, 'events', id, 'likes', 'a'), { at: 1 }); two.update(e(a.db), { likes: 2 }); await assertFails(two.commit());
});
test('likes count once and can be undone; nobody likes themself', async () => {
  await a.s.likeEvent(id, true); await a.s.likeEvent(id, true); await b.s.likeEvent(id, true); assert.equal((await a.s.getEvent(id)).likes, 2);
  await a.s.likeEvent(id, false); assert.equal((await a.s.getEvent(id)).likes, 1);
  await a.s.likeUser('host', true); assert.equal((await a.s.getUser('host')).likes, 1); await a.s.likeUser('host', false); assert.equal((await a.s.getUser('host')).likes, 0);
  await assert.rejects(host.s.likeUser('host', true));
});
test('only the host edits, and nobody poses as another', async () => {
  await assertFails(updateDoc(doc(a.db, 'events', id), { title: 'שונה בלי רשות' })); await assert.rejects(a.s.deleteEvent(id)); await assert.rejects(a.s.saveEvent(null, ev(), place, []));
  await assertFails(setDoc(doc(anon, 'events', 'x'), ev())); await assertFails(updateDoc(doc(a.db, 'users', 'host'), { name: 'אחר' }));
  await host.s.saveEvent(id, { title: 'כותרת חדשה', capacity: 10 }, place, [JPG, JPG]); assert.equal((await a.s.getPhotos(id)).length, 2);
  await assert.rejects(host.s.saveEvent(null, ev({ address: 'גלוי', hideAddress: true }), place, [])); await assert.rejects(host.s.saveEvent(null, ev(), place, ['data:text/html;base64,AAAA' + 'A'.repeat(40)]));
});
test('closed, cancelled and past events take no registration', async () => {
  await host.s.patchEvent(id, { status: 'cancelled' }); await assert.rejects(a.s.rsvp(id, r()));
  const x = writeBatch(a.db); x.set(doc(a.db, 'events', id, 'rsvps', 'a'), { ...r(), state: 'in', came: false, at: 1 }); x.update(doc(a.db, 'events', id), { taken: 1 }); await assertFails(x.commit());
});
test('questions: anyone signed in asks under their own name, host answers', async () => {
  await a.s.addComment(id, 'אבי', 'יש חניה?'); await assert.rejects(a.s.addComment(id, 'הרב לוי', 'x')); const [q] = await a.s.listComments(id);
  await assert.rejects(b.s.answerComment(id, q.id, 'כן')); await host.s.answerComment(id, q.id, 'כן, ברחוב'); await assert.rejects(b.s.deleteComment(id, q.id)); await a.s.deleteComment(id, q.id);
});
test('admin hides an event and verifies a rabbi; others cannot', async () => {
  await env.withSecurityRulesDisabled((x) => setDoc(doc(x.firestore(), 'admins', 'c'), { on: true }));
  assert.equal(await c.s.isAdmin(), true); assert.equal(await a.s.isAdmin(), false); await assertFails(setDoc(doc(a.db, 'admins', 'a'), { on: true }));
  await a.s.report('event:' + id, 'x', 'תוכן לא מתאים'); await assert.rejects(a.s.listReports()); assert.equal((await c.s.listReports()).length, 1);
  await assert.rejects(a.s.hideEvent(id, true)); await c.s.hideEvent(id, true); await c.s.verifyUser('host', true); assert.equal((await a.s.listEvents()).length, 0); assert.equal(await a.s.getEvent(id), null);
  assert.equal((await host.s.hosted('host')).length, 1); assert.equal((await a.s.hosted('host')).length, 0);
});
test('profile rename follows to future events', async () => {
  await host.s.saveProfile(prof('הרב לוי כהן', 'host', 'הרב')); assert.equal((await a.s.getEvent(id)).hostName, 'הרב לוי כהן'); assert.equal((await a.s.listHosts()).length, 1);
});
test('deleting an account removes everything it left', async () => {
  const mine = await a.s.saveEvent(null, ev({ hostName: 'אבי', hostTitle: '' }), place, [JPG]); await b.s.rsvp(mine, r()); await b.s.addComment(mine, 'בני', 'שאלה');
  await a.s.rsvp(id, r(2)); await a.s.likeEvent(id, true); await a.s.likeUser('host', true); await a.s.wipeMe();
  assert.equal(await taken(), 0); assert.equal((await b.s.getEvent(id)).likes, 0); assert.equal(await b.s.getUser('a'), null); assert.equal(await b.s.getEvent(mine), null);
  await b.s.removeRsvp(mine, 'b'); assert.deepEqual((await b.s.getPrivate()).going, []); // the guest's list still cleans up
});
