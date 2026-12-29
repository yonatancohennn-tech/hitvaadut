// Data layer on Firestore. Every counter moves in the same transaction as the document that justifies it (see firestore.rules).
import { doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc, query, where, orderBy, limit, runTransaction, writeBatch, increment, arrayUnion, arrayRemove } from 'firebase/firestore';

export const EMPTY_PRIVATE = { phone: '', going: [], liked: [], likedUsers: [], following: [], blocked: [] };
const err = (code) => Object.assign(new Error(code), { code });

export function firestoreStore(db, uid) {
  const E = (id, ...p) => doc(db, 'events', id, ...p), U = (id, ...p) => doc(db, 'users', id, ...p), P = () => doc(db, 'private', uid());
  const row = (s) => ({ id: s.id, ...s.data() });
  const one = async (r) => { const s = await getDoc(r); return s.exists() ? row(s) : null; };
  const many = async (q) => (await getDocs(q)).docs.map(row);

  const api = {
    // people
    getUser: (id) => one(U(id)),
    getPrivate: async () => ({ ...EMPTY_PRIVATE, ...((await one(P())) || {}) }),
    setPrivate: (patch) => setDoc(P(), patch, { merge: true }),
    async saveProfile(p) {
      const old = await one(U(uid())), data = { name: p.name, role: p.role, title: p.title || '', org: p.org || '', city: p.city || '', bio: p.bio || '', photo: p.photo || '' };
      if (old) await updateDoc(U(uid()), data); else await setDoc(U(uid()), { ...data, likes: 0, verified: false, created: Date.now() });
      if (old && (old.name !== data.name || old.title !== data.title))
        for (const e of await api.hosted(uid())) if (e.until > Date.now()) await updateDoc(E(e.id), { hostName: data.name, hostTitle: data.title });
    },
    listHosts: () => many(query(collection(db, 'users'), where('role', '==', 'host'), orderBy('likes', 'desc'), limit(12))),
    isAdmin: async () => !!(await one(doc(db, 'admins', uid())).catch(() => null)),

    // events
    listEvents: () => many(query(collection(db, 'events'), where('hidden', '==', false), where('until', '>=', Date.now()), orderBy('until'), limit(80))),
    getEvent: (id) => one(E(id)).catch(() => null),
    hosted: async (id) => (id === (uid() || '')
      ? many(query(collection(db, 'events'), where('hostId', '==', id), orderBy('start', 'desc'), limit(100)))
      : many(query(collection(db, 'events'), where('hostId', '==', id), where('hidden', '==', false), limit(100)))),
    getPlace: (id) => one(E(id, 'private', 'place')).catch(() => null),
    getPhotos: async (id) => (await many(collection(db, 'events', id, 'photos'))).sort((a, b) => a.id - b.id).map((x) => x.data),
    async saveEvent(id, ev, place, photos) {
      const isNew = !id, ref = isNew ? doc(collection(db, 'events')) : E(id), b = writeBatch(db);
      if (isNew) b.set(ref, { ...ev, hostId: uid(), taken: 0, likes: 0, hidden: false, status: 'open', updates: [], created: Date.now() });
      else b.update(ref, ev);
      b.set(E(ref.id, 'private', 'place'), place);
      if (photos) for (let i = 0; i < 4; i++) { if (photos[i]) b.set(E(ref.id, 'photos', String(i)), { data: photos[i] }); else if (!isNew) b.delete(E(ref.id, 'photos', String(i))); }
      await b.commit(); return ref.id;
    },
    patchEvent: (id, patch) => updateDoc(E(id), patch),
    addUpdate: (id, text) => updateDoc(E(id), { updates: arrayUnion({ text, at: Date.now() }) }),
    async deleteEvent(id) {
      for (const sub of ['rsvps', 'photos', 'comments']) for (const d of (await getDocs(collection(db, 'events', id, sub))).docs) {
        if (sub !== 'rsvps') await deleteDoc(d.ref); else await api.removeRsvp(id, d.id);
      }
      await deleteDoc(E(id, 'private', 'place')); await deleteDoc(E(id));
    },

    // registration
    myRsvp: (id) => one(E(id, 'rsvps', uid())),
    listRsvps: async (id) => (await many(collection(db, 'events', id, 'rsvps'))).sort((a, b) => a.at - b.at),
    rsvp: (id, r) => runTransaction(db, async (t) => {
      const e = (await t.get(E(id))).data();
      if (!e || e.status !== 'open' || e.until <= Date.now()) throw err('closed');
      const state = e.capacity && e.taken + r.seats > e.capacity ? 'wait' : 'in';
      t.set(E(id, 'rsvps', uid()), { ...r, state, came: false, at: Date.now() });
      if (state === 'in') t.update(E(id), { taken: e.taken + r.seats });
      t.set(P(), { going: arrayUnion(id) }, { merge: true });
      return state;
    }),
    /** Waiting list to registered: by the person when a place opened, or by the host. */
    promote: (id, who) => runTransaction(db, async (t) => {
      const e = (await t.get(E(id))).data(), r = (await t.get(E(id, 'rsvps', who))).data();
      if (!r || r.state === 'in') return; if (e.capacity && e.taken + r.seats > e.capacity) throw err('full');
      t.update(E(id, 'rsvps', who), { state: 'in' }); t.update(E(id), { taken: e.taken + r.seats });
    }),
    removeRsvp: (id, who) => runTransaction(db, async (t) => {
      const ev = await t.get(E(id)), s = await t.get(E(id, 'rsvps', who));
      if (s.exists()) { t.delete(s.ref); if (ev.exists() && s.data().state === 'in') t.update(E(id), { taken: ev.data().taken - s.data().seats }); }
      if (who === uid()) t.set(P(), { going: arrayRemove(id) }, { merge: true });
    }),
    setCame: (id, who, came) => updateDoc(E(id, 'rsvps', who), { came }),

    // likes
    likeEvent: (id, on) => like(E(id), id, 'liked', on),
    likeUser: (id, on) => like(U(id), id, 'likedUsers', on),

    // questions
    listComments: async (id) => (await many(collection(db, 'events', id, 'comments'))).sort((a, b) => a.at - b.at),
    addComment: (id, name, text) => addDoc(collection(db, 'events', id, 'comments'), { uid: uid(), name, text, at: Date.now(), answer: '' }),
    answerComment: (id, c, answer) => updateDoc(E(id, 'comments', c), { answer }),
    deleteComment: (id, c) => deleteDoc(E(id, 'comments', c)),

    // moderation
    report: (target, title, reason) => addDoc(collection(db, 'reports'), { uid: uid(), target, title, reason, at: Date.now() }),
    listReports: () => many(query(collection(db, 'reports'), orderBy('at', 'desc'), limit(100))),
    closeReport: (id) => deleteDoc(doc(db, 'reports', id)),
    hideEvent: (id, hidden) => updateDoc(E(id), { hidden }),
    verifyUser: (id, verified) => updateDoc(U(id), { verified }),

    async wipeMe() {
      const p = await api.getPrivate();
      for (const id of p.going) await api.removeRsvp(id, uid());
      for (const id of p.liked) await api.likeEvent(id, false).catch(() => {});
      for (const id of p.likedUsers) await api.likeUser(id, false).catch(() => {});
      for (const e of await api.hosted(uid())) await api.deleteEvent(e.id);
      await deleteDoc(P()); await deleteDoc(U(uid()));
    },
  };
  function like(ref, id, list, on) {
    const l = doc(ref, 'likes', uid());
    return runTransaction(db, async (t) => {
      const had = (await t.get(l)).exists();
      if (had !== on) { if (on) t.set(l, { at: Date.now() }); else t.delete(l); t.update(ref, { likes: increment(on ? 1 : -1) }); }
      t.set(P(), { [list]: on ? arrayUnion(id) : arrayRemove(id) }, { merge: true });
    });
  }
  return api;
}
