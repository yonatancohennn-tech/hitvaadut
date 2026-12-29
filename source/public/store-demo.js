// The same interface as store-firebase.js, kept in this browser only. For trying the app without a server.
import { addDays } from './calendar.js';
const KEY = 'hitvaadut-demo-2', err = (code) => Object.assign(new Error(code), { code });
const at = (days, h, m = 0) => { const d = addDays(new Date(), days); d.setHours(h, m, 0, 0); return d.getTime(); };
const nextDow = (dow) => { const n = (dow - new Date().getDay() + 7) % 7; return n || 7; };

function seed() {
  const users = {}, events = {}, rsvps = {}, comments = {}, places = {};
  const host = (id, name, title, org, city, bio, likes, verified) => (users[id] = { id, name, role: 'host', title, org, city, bio, photo: '', likes, verified, created: 0 });
  host('h1', 'מנחם אלון', 'הרב', 'בית חב"ד הדר', 'חיפה', 'מוסר שיעורי תניא והלכה לקהל הרחב. אפשר לשאול הכול, גם בלי רקע קודם.', 148, true);
  host('h2', 'שמואל ברק', 'המשפיע', 'בית הכנסת אוהל יעקב', 'ירושלים', 'התוועדויות וניגונים בכל יומא דפגרא. הדלת פתוחה לכולם.', 213, true);
  host('h3', 'חנה רגב', 'הרבנית', 'מרכז אור הבית', 'כפר חב"ד', 'ערבי נשים, חסידות וחינוך. לכל ערב מתלווה גם יצירה או ניגון.', 96, true);
  host('h4', 'יוסף נוי', '', '', 'תל אביב', 'פותח את הסלון לשיעור שבועי לצעירים.', 42, false);
  host('h5', 'לוי שדה', 'הרב', 'בית חב"ד הנגב', 'באר שבע', 'שיעורי הלכה מעשית והתוועדויות לסטודנטים.', 87, true);
  const ev = (id, hostId, o) => { const u = users[hostId], s = o.start, e = s + (o.hours || 1.5) * 36e5;
    events[id] = { id, hostId, hostName: u.name, hostTitle: u.title, about: '', topic: 'חסידות', audience: 'all', lang: 'he', address: '', hideAddress: true, online: false, weekly: false, capacity: 0, taken: 0, likes: 0, cover: '', photos: 0, kibud: '', bring: '', updates: [], status: 'open', hidden: false, created: 0, ...o, end: e, until: o.weekly ? s + 300 * 864e5 : e };
    delete events[id].hours; places[id] = { address: o.address || 'רחוב הדוגמה 7, קומה 2', link: o.online ? 'https://example.com/shiur' : '', phone: '050-555-0100' }; };
  ev('e1', 'h2', { kind: 'farb', title: 'התוועדות כ"ד טבת, הילולת אדמו"ר הזקן', start: at(nextDow(6), 20, 30), hours: 4, city: 'ירושלים', audience: 'men', capacity: 60, taken: 41, likes: 134, kibud: 'חלבי מהדרין, לחיים וקוגל', about: 'מתאספים סביב השולחן ללימוד, ניגונים וסיפורים על אדמו"ר הזקן.\n\nבתוכנית הערב: ניגון ד\' בבות, לימוד פרק מהתניא, סיפורים והחלטות טובות.\n\nמוזמנים גם מי שזו ההתוועדות הראשונה שלהם.', updates: [{ text: 'הוספנו עוד עשרה מקומות. מומלץ להגיע בזמן, מתחילים בניגון.', at: at(-1, 18, 20) }] });
  ev('e2', 'h1', { kind: 'shiur', title: 'תניא מההתחלה', start: at(nextDow(3), 20, 0), hours: 1, weekly: true, city: 'חיפה', topic: 'תניא', capacity: 20, taken: 18, likes: 87, about: 'קוראים בפנים, מילה במילה. אין צורך בידע קודם ויש ספרים במקום.' });
  ev('e3', 'h3', { kind: 'farb', title: 'ערב נשים: אור בתוך הבית', start: at(nextDow(1), 20, 15), hours: 2.5, city: 'כפר חב"ד', audience: 'women', capacity: 45, taken: 22, likes: 69, kibud: 'פרווה', bring: 'סיפור אישי קצר, למי שרוצה לשתף', about: 'ערב של שיחה, ניגון ומלאכת יד משותפת.' });
  ev('e4', 'h4', { kind: 'shiur', title: 'פרשת השבוע באור החסידות', start: at(nextDow(4), 21, 0), hours: 1, weekly: true, city: 'תל אביב', topic: 'פרשת שבוע', audience: 'youth', capacity: 12, taken: 12, likes: 39, about: 'שיעור קצר בסלון, עם זמן לשאלות.' });
  ev('e5', 'h1', { kind: 'shiur', title: 'רמב"ם יומי לפני העבודה', start: at(1, 7, 15), hours: 0.5, weekly: true, city: 'אונליין', online: true, topic: 'רמב"ם', taken: 31, likes: 52, about: 'חצי שעה של לימוד, ויוצאים ליום עם ראש פתוח.' });
  ev('e6', 'h5', { kind: 'farb', title: 'ניגונים ולחיים לסטודנטים', start: at(nextDow(4), 20, 45), hours: 3, city: 'באר שבע', topic: 'ניגונים', audience: 'youth', capacity: 50, taken: 47, likes: 118, kibud: 'בשרי מהדרין', about: 'ערב ניגונים עם כלי נגינה, סיפור קצר בין ניגון לניגון, ואוכל חם.' });
  ev('e7', 'h5', { kind: 'shiur', title: 'הלכה מעשית: מטבח כשר', start: at(nextDow(2), 19, 30), hours: 1, city: 'באר שבע', topic: 'הלכה', capacity: 30, taken: 9, likes: 24, about: 'שאלות שעולות במטבח של כל בית, עם דוגמאות ודף סיכום לכל משתתף.' });
  ev('e8', 'h3', { kind: 'farb', title: 'התוועדות משפחות לקראת ט"ו בשבט', start: at(nextDow(0) + 7, 17, 0), hours: 2, city: 'כפר חב"ד', topic: 'חינוך ובית', audience: 'family', capacity: 80, taken: 33, likes: 58, kibud: 'פירות שבעת המינים', about: 'סדר ט"ו בשבט, סיפורים ופינת יצירה לילדים.' });
  comments.e1 = [{ id: 'c1', uid: 'x', name: 'דוד מ.', text: 'יש חניה באזור?', at: at(-1, 12), answer: 'כן, חניה חינם ברחוב מהשעה 19:00.' }];
  rsvps.e2 = {}; return { users, events, rsvps, comments, places, photos: {}, reports: {}, priv: {}, me: null };
}

export function start() {
  let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch {} db ||= seed();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }, cp = (x) => (x == null ? null : structuredClone(x));
  const uid = () => db.me, id = () => 'd' + Math.random().toString(36).slice(2, 10); let listener = () => {};
  const priv = () => (db.priv[db.me] ||= { phone: '', going: [], liked: [], likedUsers: [], following: [], blocked: [] });
  const flip = (list, v, on) => { const p = priv(); p[list] = p[list].filter((x) => x !== v); if (on) p[list].push(v); };
  const login = () => { db.me = 'me'; save(); listener({ uid: 'me' }); };
  return { demo: true, uid, onUser: (cb) => { listener = cb; setTimeout(() => cb(db.me ? { uid: db.me } : null)); },
    google: async () => login(), signUp: async () => login(), signIn: async () => login(), reset: async () => {},
    signOut: async () => { db.me = null; save(); listener(null); }, deleteAccount: async () => { db = seed(); save(); listener(null); },
    resetDemo: () => { db = seed(); save(); listener(null); },
    getUser: async (i) => cp(db.users[i]), getPrivate: async () => cp(priv()), setPrivate: async (p) => { Object.assign(priv(), p); save(); },
    saveProfile: async (p) => { const o = db.users[db.me]; db.users[db.me] = { title: '', org: '', city: '', bio: '', photo: '', likes: 0, verified: false, ...o, ...p, id: db.me };
      for (const e of Object.values(db.events)) if (e.hostId === db.me) Object.assign(e, { hostName: p.name, hostTitle: p.title || '' }); save(); },
    listHosts: async () => cp(Object.values(db.users).filter((u) => u.role === 'host').sort((a, b) => b.likes - a.likes)), isAdmin: async () => false,
    listEvents: async () => cp(Object.values(db.events).filter((e) => !e.hidden && e.until > Date.now())), getEvent: async (i) => cp(db.events[i]),
    hosted: async (u) => cp(Object.values(db.events).filter((e) => e.hostId === u).sort((a, b) => b.start - a.start)),
    getPlace: async (i) => (db.me && (db.events[i]?.hostId === db.me || db.rsvps[i]?.[db.me]?.state === 'in') ? cp(db.places[i]) : null), getPhotos: async (i) => db.photos[i] || [],
    saveEvent: async (i, ev, place, photos) => { const isNew = !i; i ||= id(); db.events[i] = isNew ? { ...ev, id: i, hostId: db.me, taken: 0, likes: 0, hidden: false, status: 'open', updates: [], created: Date.now() } : { ...db.events[i], ...ev }; db.places[i] = place; if (photos) db.photos[i] = photos; save(); return i; },
    patchEvent: async (i, p) => { Object.assign(db.events[i], p); save(); }, addUpdate: async (i, text) => { db.events[i].updates.push({ text, at: Date.now() }); save(); },
    deleteEvent: async (i) => { for (const k of ['events', 'rsvps', 'comments', 'places', 'photos']) delete db[k][i]; save(); },
    myRsvp: async (i) => cp(db.rsvps[i]?.[db.me]), listRsvps: async (i) => cp(Object.entries(db.rsvps[i] || {}).map(([k, v]) => ({ id: k, ...v }))),
    rsvp: async (i, r) => { const e = db.events[i]; if (e.status !== 'open') throw err('closed'); const state = e.capacity && e.taken + r.seats > e.capacity ? 'wait' : 'in';
      (db.rsvps[i] ||= {})[db.me] = { ...r, state, came: false, at: Date.now() }; if (state === 'in') e.taken += r.seats; flip('going', i, true); save(); return state; },
    promote: async (i, w) => { const e = db.events[i], r = db.rsvps[i][w]; if (e.capacity && e.taken + r.seats > e.capacity) throw err('full'); r.state = 'in'; e.taken += r.seats; save(); },
    removeRsvp: async (i, w) => { const r = db.rsvps[i]?.[w]; if (r) { if (r.state === 'in') db.events[i].taken -= r.seats; delete db.rsvps[i][w]; } if (w === db.me) flip('going', i, false); save(); },
    setCame: async (i, w, v) => { db.rsvps[i][w].came = v; save(); },
    likeEvent: async (i, on) => { if (priv().liked.includes(i) !== on) db.events[i].likes += on ? 1 : -1; flip('liked', i, on); save(); },
    likeUser: async (i, on) => { if (priv().likedUsers.includes(i) !== on) db.users[i].likes += on ? 1 : -1; flip('likedUsers', i, on); save(); },
    listComments: async (i) => cp(db.comments[i] || []), addComment: async (i, name, text) => { (db.comments[i] ||= []).push({ id: id(), uid: db.me, name, text, at: Date.now(), answer: '' }); save(); },
    answerComment: async (i, c, answer) => { db.comments[i].find((x) => x.id === c).answer = answer; save(); }, deleteComment: async (i, c) => { db.comments[i] = db.comments[i].filter((x) => x.id !== c); save(); },
    report: async () => {}, listReports: async () => [], closeReport: async () => {}, hideEvent: async () => {}, verifyUser: async () => {} };
}
