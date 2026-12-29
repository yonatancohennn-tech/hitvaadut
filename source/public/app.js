import { firebaseConfig, CONTACT } from './config.js';
import { hebText, heb, gematria, hebMoment, nextChabadDays, occurrence, restUntil, addDays, sunset } from './calendar.js';
import { esc, pic, web, wa, icon, shrink } from './ui.js';
import { art, coverKey, COVERS, MARK } from './art.js';

const $ = (s, r = document) => r.querySelector(s), view = $('#view'), dlg = $('#dlg');
const KIND = { farb: 'התוועדות', shiur: 'שיעור תורה' }, AUD = { all: 'לכולם', men: 'גברים', women: 'נשים', youth: 'צעירים', family: 'משפחות' };
const TOPICS = ['חסידות', 'תניא', 'פרשת שבוע', 'גמרא', 'הלכה', 'רמב"ם', 'ליקוטי שיחות', 'גאולה ומשיח', 'ניגונים', 'חינוך ובית', 'אחר'];
const LANGS = { he: 'עברית', en: 'אנגלית', ru: 'רוסית', fr: 'צרפתית', es: 'ספרדית', yi: 'יידיש' };
const TITLES = ['', 'הרב', 'המשפיע', 'השליח', 'הרבנית', 'המשפיעה', 'השליחה', 'ר\''];
const local = { get(k, d) { try { return JSON.parse(localStorage.getItem('htv-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('htv-' + k, JSON.stringify(v)); } catch {} }, del(k) { try { localStorage.removeItem('htv-' + k); } catch {} } };
let S, me = null, prof = null, priv = null, admin = false, turn = 0, draftPhotos = null, after = null;
const flt = { q: '', city: '', when: 'all', aud: 'all', topic: '', sort: 'date', day: 0 }, CLEAR = { q: '', city: '', when: 'all', aud: 'all', topic: '', sort: 'date', day: 0 };
let step = 0, mtab = 'in', metab = 'going', moved = 0;

/* ---------- helpers ---------- */
const nf = (o) => new Intl.DateTimeFormat('he-IL', o);
const hour = nf({ hour: '2-digit', minute: '2-digit' }), wday = nf({ weekday: 'long' }), dm = nf({ day: 'numeric', month: 'long' }), full = nf({ day: 'numeric', month: 'long', year: 'numeric' }), mon = nf({ month: 'short' }), narrow = nf({ weekday: 'narrow' });
const when = (e) => occurrence(e), len = (e) => e.end - e.start, over = (e) => e.until <= Date.now();
const time = (e) => `${hour.format(when(e))} עד ${hour.format(when(e) + len(e))}`;
const fullName = (o) => [o.hostTitle ?? o.title, o.hostName ?? o.name].filter(Boolean).join(' ');
const left = (e) => (e.capacity ? Math.max(0, e.capacity - e.taken) : Infinity);
const seatsText = (e) => (over(e) ? 'הסתיים' : e.status === 'cancelled' ? 'בוטל' : e.status === 'closed' ? 'ההרשמה סגורה' : !e.capacity ? (e.taken ? `${e.taken} נרשמו` : 'ההרשמה פתוחה') : left(e) === 0 ? 'מלא, יש רשימת המתנה' : left(e) === 1 ? 'נשאר מקום אחד' : `נשארו ${left(e)} מקומות`);
const tint = (u) => [...String(u.hostId || u.id || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 6;
const ava = (u, c = '') => (pic(u.photo) ? `<img class="ava ${c}" src="${pic(u.photo)}" alt="">` : `<span class="ava t${tint(u)} ${c}" aria-hidden="true">${esc([...(u.name || u.hostName || '?')][0])}</span>`);
const zero = (t) => new Date(t).setHours(0, 0, 0, 0), rel = (t) => { const d = Math.round((zero(t) - zero(Date.now())) / 864e5); return d === 0 ? 'היום' : d === 1 ? 'מחר' : ''; };
const dayName = (t) => rel(t) || wday.format(t).replace('יום שבת', 'שבת'), dayFull = (t) => `${dayName(t)}, ${dm.format(t)}`;
/** Time of the event on a given day, or 0 */
const onDay = (e, day) => { const o = when(e); if (zero(o) === day) return o; if (!e.weekly || day < o) return 0; const x = new Date(day), s = new Date(e.start); x.setHours(s.getHours(), s.getMinutes(), 0, 0); return x.getDay() === s.getDay() && x.getTime() <= e.until ? x.getTime() : 0; };
const opts = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${esc(k)}"${k === String(v) ? ' selected' : ''}>${esc(t)}</option>`).join('');
const mine = (list, id) => !!priv?.[list]?.includes(id);
const link = (id) => (S.demo ? '' : `${location.origin}${location.pathname}#e-${id}`);
let tt; const toast = (t) => { const x = $('#toast'); x.textContent = t; x.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => x.classList.remove('show'), 3600); };
const go = (h) => { if (location.hash === '#' + h) route(); else location.hash = h; };
const MSG = { closed: 'ההרשמה לאירוע הזה נסגרה', full: 'אין מספיק מקומות פנויים', 'auth/invalid-credential': 'המייל או הסיסמה לא נכונים', 'auth/email-already-in-use': 'יש כבר חשבון עם המייל הזה. בחר "כניסה"', 'auth/weak-password': 'הסיסמה קצרה מדי, צריך לפחות 6 תווים', 'auth/invalid-email': 'כתובת המייל לא תקינה', 'auth/requires-recent-login': 'מטעמי אבטחה צריך לצאת, להיכנס שוב ומיד אחרי זה למחוק', 'auth/popup-closed-by-user': 'הכניסה בוטלה', 'auth/network-request-failed': 'אין חיבור לאינטרנט', 'auth/too-many-requests': 'יותר מדי ניסיונות. נסה שוב בעוד כמה דקות', unavailable: 'אין חיבור לשרת. נסה שוב בעוד רגע', 'resource-exhausted': 'השרת הגיע למכסה היומית. נסה שוב מחר', 'permission-denied': 'הפעולה לא אושרה. ייתכן שהאירוע השתנה, רענן ונסה שוב' };
const say = (e) => { console.error(e); return MSG[e?.code] || 'משהו השתבש. נסה שוב'; };
const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('הועתק'); } catch { ask('העתקה', `<textarea readonly id="cp">${esc(t)}</textarea>`); $('#cp').select(); } };

// Lists are kept for ten minutes so that moving between screens does not use up the free daily reads
const mem = {}; const cached = async (k, f) => { const c = mem[k]; if (c && Date.now() - c.at < 6e5) return c.v; const v = await f(); mem[k] = { at: Date.now(), v }; return v; };
const fresh = () => { delete mem.events; delete mem.hosts; };
const events = async () => (await cached('events', () => S.listEvents())).filter((e) => e.status !== 'cancelled' && !over(e) && !mine('blocked', e.hostId)).sort((a, b) => when(a) - when(b));

const sheet = (title, body) => { dlg.innerHTML = `<div class="grab"></div><header><h2>${esc(title)}</h2><button class="ib" data-act="close" aria-label="סגירה">${icon('x')}</button></header>${body}`; if (!dlg.open) dlg.showModal(); };
const ask = sheet;
const sure = (text, yes) => new Promise((ok) => { dlg.innerHTML = `<div class="grab"></div><h2 class="q">${esc(text)}</h2><div class="stack"><button class="danger wide" id="yes">${esc(yes)}</button><button class="wide" id="no">חזרה</button></div>`; if (!dlg.open) dlg.showModal(); let r = false; $('#yes').onclick = () => { r = true; dlg.close(); }; $('#no').onclick = () => dlg.close(); dlg.addEventListener('close', () => ok(r), { once: true }); });
dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

/* ---------- pieces ---------- */
const cover = (e) => (pic(e.cover) ? `<img src="${pic(e.cover)}" alt="">` : art(coverKey(e)));
const tile = (t) => `<span class="tile"><b>${new Date(t).getDate()}</b>${mon.format(t)}</span>`;
const seat = (e) => { if (priv?.going.includes(e.id) && e.status !== 'cancelled' && !over(e)) return '<span class="seat mine">ברשימה שלך</span>'; const l = left(e), c = over(e) || e.status !== 'open' ? 'mute' : l === 0 ? 'full' : l <= 5 ? 'few' : 'free'; return `<span class="seat ${c}">${seatsText(e)}</span>`; };
const place1 = (e) => `<span>${icon(e.online ? 'web' : 'pin')}${esc(e.online ? 'אונליין' : e.city)}</span>`;
const off = (e) => (over(e) || e.status === 'cancelled' ? ' off' : '');
const big = (e, t = when(e)) => `<a class="big${off(e)}" href="#e-${esc(e.id)}"><div class="cov">${cover(e)}${tile(t)}<span class="tag">${KIND[e.kind]}${e.weekly ? ' שבועי' : ''}</span></div>
<div class="txt"><h3>${esc(e.title)}</h3><p class="sub">${esc(fullName(e))}</p><p class="meta"><span>${icon('time')}${dayName(t)}, ${hour.format(t)}</span>${place1(e)}</p><p class="meta end">${seat(e)}<span class="hearts${mine('liked', e.id) ? ' on' : ''}">${icon('heart')}${e.likes}</span></p></div></a>`;
const row = (e, t = when(e)) => `<a class="ev-row${off(e)}" href="#e-${esc(e.id)}"><div class="cov">${cover(e)}</div><div class="txt"><p class="time">${hour.format(t)}${e.weekly ? `<span>${icon('repeat')}כל שבוע</span>` : ''}</p><h3>${esc(e.title)}</h3><p class="sub">${esc(fullName(e))}</p><p class="meta">${place1(e)}${seat(e)}</p></div></a>`;
/** Rows under a heading for each day. l: [[event, time]] */
const byDay = (l) => { let d = 0, h = ''; for (const [e, t] of l) { if (zero(t) !== d) { h += `${d ? '</div>' : ''}<h2 class="dayh"><span>${dayFull(t)}</span><small>${hebText(t)}</small></h2><div class="rows">`; d = zero(t); } h += row(e, t); } return h && h + '</div>'; };
const rows = (l) => `<div class="rows">${l.map((e) => row(e)).join('')}</div>`;
const nothing = (key, title, text, btn = '') => `<div class="none"><div class="cov">${art(key)}</div><h2>${title}</h2><p>${text}</p>${btn}</div>`;
const hostsRow = (l) => `<div class="rail hosts">${l.map((h) => `<a href="#u-${esc(h.id)}">${ava(h, 'l')}<b>${esc(fullName(h))}${h.verified ? `<i title="זהות אומתה">${icon('shield')}</i>` : ''}</b><span class="sub">${esc(h.city)}</span></a>`).join('')}</div>`;
const pills = (key, o, act = 'chip', cur = flt[key]) => `<div class="pills" role="group">${Object.entries(o).map(([k, t]) => `<button type="button" data-act="${act}" data-k="${key}" data-v="${esc(k)}" aria-pressed="${String(cur) === k}">${esc(t)}</button>`).join('')}</div>`;
const more = (h, t = 'הכול') => `<a class="more" href="#${h}">${t}${icon('next')}</a>`;
const item = (i, t, attr, small = '', cls = '') => `<${attr.startsWith('href') ? 'a' : 'button'} class="item ${cls}" ${attr}><span class="ic">${icon(i)}</span><span class="tx">${t}${small ? `<small>${small}</small>` : ''}</span>${cls === 'bad' ? '' : icon('next')}</${attr.startsWith('href') ? 'a' : 'button'}>`;
const sw = (id, on, t, small = '') => `<label class="switch"><span>${t}${small ? `<small>${small}</small>` : ''}</span><input type="checkbox" role="switch" id="${id}"${on ? ' checked' : ''}></label>`;
const gcalUrl = (e, addr) => { const t = when(e), z = (x) => new Date(x).toISOString().replace(/[-:]|\.\d{3}/g, ''), u = new URL('https://calendar.google.com/calendar/render');
  u.search = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${z(t)}/${z(t + len(e))}`, location: [addr, e.online ? '' : e.city].filter(Boolean).join(', '), ctz: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(e.weekly ? { recur: 'RRULE:FREQ=WEEKLY;UNTIL=' + z(e.until) } : {}) }); return esc(u.href); };
const pass = (e, seats, label, foot) => `<div class="pass"><p class="lab">${icon('check')}${label}</p><h3>${esc(e.title)}</h3><p class="by">${esc(fullName(e))}</p><dl><div><dt>מתי</dt><dd>${dayName(when(e))}</dd></div><div><dt>שעה</dt><dd>${hour.format(when(e))}</dd></div><div><dt>${seats ? 'מקומות' : 'איפה'}</dt><dd>${seats || esc(e.online ? 'אונליין' : e.city)}</dd></div></dl><div class="foot">${foot}</div></div>`;
const greet = () => { const d = new Date(), h = d.getHours(), w = d.getDay(); return w === 5 ? 'שבת שלום' : w === 0 || (w === 6 && h > 16) ? 'שבוע טוב' : h < 5 ? 'לילה טוב' : h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : 'ערב טוב'; };
const CATS = [['לחיים', 'lechaim', 'farb', {}], ['תניא', 'book', 'shiur', { topic: 'תניא' }], ['פרשת שבוע', 'scroll', 'shiur', { topic: 'פרשת שבוע' }], ['לנשים', 'candles', 'farb', { aud: 'women' }], ['ניגונים', 'niggun', 'farb', { topic: 'ניגונים' }], ['אונליין', 'screen', 'shiur', { when: 'online' }], ['הלכה', 'shelf', 'shiur', { topic: 'הלכה' }], ['משפחות', 'tree', 'farb', { aud: 'family' }]];

/* ---------- screens ---------- */
const V = {
  async home() {
    const [ev, hosts] = await Promise.all([events(), cached('hosts', () => S.listHosts())]), days = nextChabadDays(Date.now(), 3), fol = ev.filter((e) => mine('following', e.hostId)), top = [...ev].sort((a, b) => b.likes - a.likes).slice(0, 6);
    const going = priv?.going.length ? (await Promise.all(priv.going.map((x) => S.getEvent(x)))).filter((e) => e && !over(e) && e.status !== 'cancelled').sort((a, b) => when(a) - when(b)) : [];
    return `<section class="hello"><div><p class="sub">${greet()}${prof ? `, ${esc(prof.name.split(' ')[0])}` : ''}. ${hebMoment(Date.now())}</p><h1>איפה מתוועדים השבוע?</h1></div><button class="find" data-act="find">${icon('search')}<span>שיעור, רב, נושא או עיר</span></button></section>
<div class="rail cats">${CATS.map(([t, k], i) => `<button data-act="cat" data-v="${i}"><span class="cov">${art(k)}</span>${t}</button>`).join('')}</div>
${going.length ? `<section><a class="plain" href="#e-${esc(going[0].id)}">${pass(going[0], 0, 'האירוע הבא שלך', `<span>לפרטים ולניווט</span>${icon('next')}`)}</a></section>` : ''}
<section><div class="sh"><h2>אהובים השבוע</h2>${more('farb')}</div>${top.length ? `<div class="rail bigs">${top.map((e) => big(e)).join('')}</div>` : nothing('lechaim', 'עוד אין אירועים', 'אפשר לפתוח את הראשון, זה לוקח שתי דקות.', '<a class="btn main" href="#new">פתיחת אירוע</a>')}</section>
<div class="duo"><section><div class="sh"><h2>בקרוב</h2>${more('shiur', 'לשיעורים')}</div>${rows((fol.length ? [...new Set([...fol, ...ev])] : ev).slice(0, 4))}</section>
<section><div class="sh"><h2>לוח חב"ד</h2></div><div class="panel cal">${days.map((d) => `<div>${`<span class="tile"><b>${gematria(heb(d.date).day)}</b>${esc(hebText(d.date).split(' ').slice(1).join(' '))}</span>`}<p><b>${esc(d.why)}</b><span class="sub">${dayName(d.date)}, ${dm.format(d.date)}${d.days > 1 ? `. בעוד ${d.days} ימים` : ''}</span></p><button class="soft" data-act="openday" data-v="${d.date.getTime()}" data-n="${esc(d.name)}" aria-label="פתיחת התוועדות ל${esc(d.name)}">${icon('plus')}</button></div>`).join('')}</div></section></div>
${hosts.length ? `<section><div class="sh"><h2>רבנים ומארחים</h2></div>${hostsRow(hosts.filter((h) => !mine('blocked', h.id)).slice(0, 12))}</section>` : ''}
<section class="promo"><div><h2>מוסרים שיעור? פותחים את הבית?</h2><p>בוחרים שער, כותבים על מה מדברים, ומקבלים רשימת נרשמים מסודרת. בלי עלות.</p><a class="btn white" href="#new">פתיחת אירוע</a></div><div class="cov">${art('city')}</div></section>
<footer><a href="#rules">כללי הקהילה</a><a href="#privacy">פרטיות</a></footer>`;
  },
  async list(kind) {
    if (flt.kind && flt.kind !== kind) Object.assign(flt, CLEAR); flt.kind = kind; const all = (await events()).filter((e) => e.kind === kind), now = zero(Date.now()), days = [...Array(14)].map((_, i) => addDays(now, i).getTime());
    setTimeout(() => results(all));
    return `<section class="lhead"><div class="seg wide"><a href="#farb"${kind === 'farb' ? ' aria-current="page"' : ''}>התוועדויות</a><a href="#shiur"${kind === 'shiur' ? ' aria-current="page"' : ''}>שיעורי תורה</a></div>
<div class="bar"><label class="searchbox">${icon('search')}<input id="q" type="search" placeholder="שיעור, רב, נושא או עיר" aria-label="חיפוש" value="${esc(flt.q)}"></label><button class="ib line" data-act="filters" aria-label="סינון">${icon('filter')}<i id="fn"></i></button></div>
<div class="rail week">${days.map((d) => `<button data-act="day" data-v="${d}" aria-pressed="${flt.day === d}" aria-label="${dayFull(d)}"><span>${narrow.format(d)}</span><b>${new Date(d).getDate()}</b><small>${gematria(heb(d).day)}</small>${all.some((e) => onDay(e, d)) ? '<i></i>' : ''}</button>`).join('')}</div></section><section id="res" aria-live="polite"></section>`;
  },
  async event(id) {
    const e = await S.getEvent(id); if (!e) return gone('האירוע לא נמצא. ייתכן שהמארגן מחק אותו.');
    const host = me && e.hostId === S.uid(), [r, qs, photos] = await Promise.all([me && !host ? S.myRsvp(id) : null, S.listComments(id), e.photos ? S.getPhotos(id) : []]);
    const place = host || r?.state === 'in' ? await S.getPlace(id) : null, t = when(e), addr = place?.address || e.address, open = e.status === 'open' && !over(e), url = place && web(place.link), map = encodeURIComponent([addr, e.city].filter(Boolean).join(', ')), liked = mine('liked', id), l = left(e);
    const pct = e.capacity ? Math.min(100, (e.taken / e.capacity) * 100) : 0, meter = e.capacity ? `<div class="meter"><p><b>${e.taken}</b> מתוך ${e.capacity} נרשמו</p><div><i style="width:${pct}%"></i></div></div>` : '';
    const act = host ? `<a class="btn main" href="#manage-${esc(id)}">ניהול האירוע</a>` : r?.state === 'in' ? `<a class="btn main" href="${gcalUrl(e, addr)}" target="_blank" rel="noopener">${icon('cal')}הוספה ליומן</a>` : r ? (open && l >= r.seats ? '<button class="main" data-act="claim">לתפוס את המקום</button>' : '') : open ? `<button class="main" data-act="rsvp">${l ? 'הרשמה' : 'לרשימת ההמתנה'}</button>` : '';
    const box = host ? `<h2>האירוע שלך</h2>${meter || `<p><b>${e.taken}</b> נרשמו</p>`}<div class="wideonly">${act}</div>`
      : r?.state === 'in' ? pass(e, r.seats, 'המקום שלך שמור', `${place?.phone ? `<a href="tel:${esc(place.phone)}">${icon('phone')}למארגן</a>` : '<span></span>'}<button data-act="unrsvp">ביטול ההרשמה</button>`) + `<div class="wideonly">${act}</div>`
      : r ? `<h2>אתה ברשימת ההמתנה</h2><p class="sub">${l >= r.seats ? 'התפנה מקום. אפשר לתפוס אותו עכשיו.' : 'כשמתפנה מקום המארגן יכול לאשר אותך, או שתיכנס לכאן ותתפוס אותו.'}</p><div class="wideonly">${act}</div><button class="link bad" data-act="unrsvp">יציאה מרשימת ההמתנה</button>`
      : `<div class="sh"><h2>${open ? 'הרשמה' : seatsText(e)}</h2>${open ? seat(e) : ''}</div>${meter}<p class="sub">${e.weekly && open ? 'הרשמה אחת לכל המפגשים. ' : ''}${open ? 'ללא תשלום, ואפשר לבטל בכל רגע.' : 'אי אפשר להירשם לאירוע הזה.'}</p><div class="wideonly">${act}</div>`;
    const fact = (i, b, s, x = '') => `<div><span class="ic">${icon(i)}</span><p><b>${b}</b>${s ? `<span class="sub">${s}</span>` : ''}</p>${x}</div>`;
    return `<div class="ev" data-id="${esc(id)}"><div class="hero"><div class="cov">${cover(e)}</div><div class="fabs"><button class="ib" data-act="back" aria-label="חזרה">${icon('back')}</button><span></span><button class="ib" data-act="share" aria-label="שיתוף">${icon('share')}</button><button class="ib lk${liked ? ' on' : ''}" data-act="like" aria-pressed="${liked}" aria-label="אהבתי">${icon('heart')}<b>${e.likes}</b></button></div></div>
<div class="cols"><div class="c1"><p class="tags"><span>${KIND[e.kind]}</span><span>${esc(e.topic)}</span>${e.weekly ? '<span>כל שבוע</span>' : ''}</p><h1>${esc(e.title)}</h1>
<a class="who" href="#u-${esc(e.hostId)}">${ava(e)}<span><b>${esc(fullName(e))}</b><small>לעמוד המארח</small></span>${icon('next')}</a>
${e.status === 'cancelled' ? '<p class="alert">האירוע בוטל על ידי המארגן.</p>' : over(e) ? '<p class="alert mute">האירוע הסתיים.</p>' : ''}
<div class="facts">${fact('cal', dayFull(t), `${esc(hebMoment(t, true))}${e.weekly ? `, וכל שבוע עד ${full.format(e.until)}` : ''}`)}${fact('time', time(e), restUntil(t) ? 'בשבת או בחג, ההרשמה לפני כן' : '')}
${e.online ? fact('web', 'מפגש אונליין', url ? '' : 'הקישור נפתח כאן אחרי ההרשמה', url ? `<a class="btn soft" href="${esc(url)}" target="_blank" rel="noopener">כניסה</a>` : '') : fact('pin', esc([addr, e.city].filter(Boolean).join(', ')), addr ? '' : `${icon('lock')}הכתובת המדויקת נפתחת אחרי ההרשמה`, addr ? `<a class="btn soft" href="https://waze.com/ul?q=${map}&navigate=yes" target="_blank" rel="noopener">Waze</a><a class="btn soft" href="https://www.google.com/maps/search/?api=1&query=${map}" target="_blank" rel="noopener">מפה</a>` : '')}
${fact('people', AUD[e.audience] === 'לכולם' ? 'פתוח לכולם' : AUD[e.audience], LANGS[e.lang] || '')}${e.kibud ? fact('food', 'כיבוד', esc(e.kibud)) : ''}${e.bring ? fact('bag', 'מה להביא', esc(e.bring)) : ''}</div></div>
<aside class="join">${box}</aside><div class="c2">
${e.updates.length ? `<section><h2>עדכונים</h2>${[...e.updates].reverse().map((u) => `<div class="upd"><span class="ic">${icon('bell')}</span><p>${esc(u.text)}<small>${dayFull(u.at)}, ${hour.format(u.at)}</small></p></div>`).join('')}</section>` : ''}
${e.about ? `<section><h2>על ${e.kind === 'farb' ? 'ההתוועדות' : 'השיעור'}</h2><p class="about">${esc(e.about)}</p></section>` : ''}
${photos.length ? `<section><h2>תמונות</h2><div class="rail photos">${photos.map((p, i) => `<img src="${pic(p)}" alt="תמונה ${i + 1} מתוך ${photos.length}" loading="lazy">`).join('')}</div></section>` : ''}
<section><h2>שאלות ותשובות</h2>${qs.map((c) => `<div class="qa"><p><b>${esc(c.name)}</b>${esc(c.text)}</p>${c.answer ? `<p class="ans"><b>${esc(fullName(e))}</b>${esc(c.answer)}</p>` : ''}<div class="row">${host ? `<button class="link" data-act="answer" data-c="${esc(c.id)}">${c.answer ? 'עריכת התשובה' : 'מענה'}</button>` : ''}${host || admin || c.uid === S.uid() ? `<button class="link bad" data-act="delq" data-c="${esc(c.id)}">מחיקה</button>` : ''}</div></div>`).join('') || (host ? '<p class="sub">עוד לא נשאלו שאלות.</p>' : '')}
${host ? '' : '<form id="fq" class="ask"><input id="qtext" maxlength="600" required placeholder="שאלה למארגן, גלויה לכולם" aria-label="שאלה למארגן"><button class="ib main" aria-label="שליחת השאלה">' + icon('nav') + '</button></form>'}</section>
${host ? '' : `<section class="row"><button class="link sub" data-act="report" data-t="event:${esc(id)}" data-n="${esc(e.title)}">${icon('flag')}דיווח על תוכן לא מתאים</button>${admin ? `<button class="link bad" data-act="hide" data-v="${!e.hidden}">${e.hidden ? 'החזרת האירוע' : 'הסתרת האירוע (מנהל)'}</button>` : ''}</section>`}</div></div>
${act ? `<div class="cta"><p><b>${r?.state === 'in' ? 'נרשמת' : host ? `${e.taken} נרשמו` : `${dayName(t)}, ${hour.format(t)}`}</b><span>${r?.state === 'in' ? `${dayName(t)}, ${hour.format(t)}` : seatsText(e)}</span></p>${act}</div>` : ''}</div>`;
  },
  async host(id) {
    const [u, l] = await Promise.all([S.getUser(id), S.hosted(id)]); if (!u) return gone('העמוד לא נמצא.');
    const self = id === S.uid(), up = l.filter((e) => !over(e) && e.status !== 'cancelled' && (self || !e.hidden)).sort((a, b) => when(a) - when(b)), past = l.filter(over), liked = mine('likedUsers', id), fol = mine('following', id);
    return `<div data-uid="${esc(id)}"><div class="backbar"><button class="ib" data-act="back" aria-label="חזרה">${icon('back')}</button></div><section class="person">${ava(u, 'xl')}<h1>${esc(fullName(u))}</h1><p class="sub">${esc([u.org, u.city].filter(Boolean).join(', '))}</p>${u.verified ? `<p class="ver">${icon('shield')}זהות אומתה</p>` : ''}
<div class="nums"><div><b>${u.likes}</b>אהבו</div><div><b>${up.length}</b>אירועים קרובים</div></div>
<div class="row">${self ? '<a class="btn main" href="#profile">עריכת הפרופיל</a>' : `<button class="${fol ? '' : 'main'}" data-act="follow" aria-pressed="${fol}">${fol ? icon('check') + 'במעקב' : icon('plus') + 'מעקב'}</button><button data-act="likeu" class="${liked ? 'on' : ''}" aria-pressed="${liked}">${icon('heart')}${liked ? 'אהבתי' : 'לייק'}</button>`}</div></section>
${u.bio ? `<section class="narrow"><h2>היכרות</h2><p class="about">${esc(u.bio)}</p></section>` : ''}<section class="narrow"><h2>אירועים קרובים</h2>${up.length ? rows(up) : '<p class="sub">אין כרגע אירועים פתוחים.</p>'}</section>${past.length ? `<section class="narrow"><h2>אירועים שהיו</h2>${rows(past.slice(0, 6))}</section>` : ''}
${self ? '' : `<section class="narrow row"><button class="link sub" data-act="report" data-t="user:${esc(id)}" data-n="${esc(u.name)}">${icon('flag')}דיווח</button><button class="link sub" data-act="block">${icon('no')}${mine('blocked', id) ? 'ביטול החסימה' : 'חסימה'}</button>${admin ? `<button class="link" data-act="verify" data-v="${!u.verified}">${u.verified ? 'ביטול אימות' : 'אימות זהות (מנהל)'}</button>` : ''}</section>`}</div>`;
  },
  async edit(id) {
    if (!me) return needLogin('city', 'פותחים אירוע', 'כדי לפתוח התוועדות או שיעור צריך להיכנס. זה לוקח רגע.');
    let e = {}, place = {}; draftPhotos = []; step = 0;
    if (id) { e = await S.getEvent(id); if (!e || e.hostId !== S.uid()) return gone('אין לך הרשאה לערוך את האירוע.'); [place, draftPhotos] = await Promise.all([S.getPlace(id), S.getPhotos(id)]); place ||= {}; draftPhotos = [...draftPhotos]; }
    const d = id ? {} : local.get('draft', {}), p2 = (n) => String(n).padStart(2, '0'), day = (t) => { const x = new Date(t); return `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`; };
    const v = id ? { ...e, cover: pic(e.cover) ? 'photo' : e.cover, address: place.address, link: place.link, phone: place.phone, date: day(e.start), hm: `${p2(new Date(e.start).getHours())}:${p2(new Date(e.start).getMinutes())}`, mins: len(e) / 6e4, untild: day(e.until), capacity: e.capacity || '' } : { kind: 'farb', topic: 'חסידות', audience: 'all', lang: 'he', city: prof?.city, phone: priv?.phone, hideAddress: true, hm: '20:30', mins: 120, date: '', untild: day(addDays(new Date(), 90)), ...d };
    if (v.cover === 'photo' && !draftPhotos.length) v.cover = '';
    const inp = (k, l, a = '', h = '') => `<label>${l}<input id="f-${k}" value="${esc(v[k] ?? '')}" ${a}>${h ? `<small>${h}</small>` : ''}</label>`, pk = (k, l, o) => `<div class="fld"><span>${l}</span><input type="hidden" id="f-${k}" value="${esc(v[k])}">${pills(k, o, 'pill', v[k])}</div>`;
    setTimeout(() => { thumbs(); sync(); showStep(0); });
    return `<form id="fe" novalidate data-id="${esc(id || '')}" data-kind="${v.kind}"><header class="wiz"><button type="button" class="ib" data-act="prev" aria-label="חזרה">${icon('back')}</button><div><small id="stepn"></small><b id="stept"></b></div>${id ? '<button class="soft" value="save">שמירה</button>' : ''}<div class="prog"><i id="prog"></i></div></header>
<fieldset data-s="0"><div class="pick">${Object.entries(KIND).map(([k, t]) => `<button type="button" data-act="kind" data-v="${k}" aria-pressed="${v.kind === k}"><span class="cov">${art(k === 'farb' ? 'lechaim' : 'book')}</span>${t}</button>`).join('')}</div>
${inp('title', 'איך קוראים לאירוע?', 'maxlength="90" placeholder="למשל: התוועדות י&quot;ט כסלו"')}${pk('topic', 'נושא', Object.fromEntries(TOPICS.map((t) => [t, t])))}<label>על מה מדברים?<textarea id="f-about" maxlength="6000" placeholder="תוכנית הערב, מה לומדים, למי זה מתאים">${esc(v.about || '')}</textarea></label></fieldset>
<fieldset data-s="1" hidden><p class="sub">השער הוא הדבר הראשון שרואים ברשימה. אפשר לבחור ציור או להעלות תמונה.</p><input type="hidden" id="f-cover" value="${esc(v.cover || '')}"><div class="covers" id="covers"></div>
<label class="drop">${icon('camera')}<b>הוספת תמונות</b><small>עד 4. תמונות צנועות, ושל אנשים שהסכימו להופיע</small><input type="file" id="f-files" accept="image/*" multiple></label><div class="thumbs" id="thumbs"></div></fieldset>
<fieldset data-s="2" hidden><div class="two">${inp('date', 'תאריך', 'type="date"')}${inp('hm', 'שעת התחלה', 'type="time"')}</div><p class="hint" id="hebhint"></p><label>משך<select id="f-mins">${opts({ 30: 'חצי שעה', 45: '45 דקות', 60: 'שעה', 90: 'שעה וחצי', 120: 'שעתיים', 150: 'שעתיים וחצי', 180: '3 שעות', 240: '4 שעות', 360: '6 שעות' }, v.mins)}</select></label>
<div class="panel">${sw('f-weekly', v.weekly, 'חוזר כל שבוע', 'באותו יום ובאותה שעה')}<div id="w-until">${inp('untild', 'עד תאריך', 'type="date"')}</div>${sw('f-online', v.online, 'מפגש אונליין')}<div id="w-link">${inp('link', 'קישור למפגש', 'type="url" dir="ltr" placeholder="https://"', 'רק הנרשמים רואים אותו')}</div></div>
<div id="w-place" class="stack">${inp('city', 'עיר', 'maxlength="40" autocomplete="address-level2"')}${inp('address', 'כתובת', 'maxlength="160" placeholder="רחוב, מספר, קומה"')}<div class="panel">${sw('f-hideAddress', v.hideAddress, 'כתובת רק לנרשמים', 'כל השאר רואים רק את העיר')}</div></div></fieldset>
<fieldset data-s="3" hidden>${pk('audience', 'למי מיועד', AUD)}${pk('lang', 'שפה', LANGS)}<div class="two">${inp('capacity', 'מספר מקומות', 'type="number" min="0" max="5000" inputmode="numeric" placeholder="ללא הגבלה"', 'כשמתמלא נפתחת רשימת המתנה')}${inp('phone', 'טלפון לשאלות', 'type="tel" maxlength="20" dir="ltr"', 'רק הנרשמים רואים אותו')}</div>
<div class="two">${inp('kibud', 'כיבוד וכשרות', 'maxlength="200" placeholder="למשל: חלבי, מהדרין"')}${inp('bring', 'מה להביא', 'maxlength="200" placeholder="לא חובה"')}</div><div class="fld"><span>כך זה ייראה ברשימה</span><div id="preview"></div></div></fieldset>
<div class="wfoot"><p class="err" id="err" role="alert"></p><button class="main wide" value="next" id="nextb"></button></div></form>`;
  },
  async manage(id) {
    const e = await S.getEvent(id); if (!me || !e || e.hostId !== S.uid()) return gone('אין לך הרשאה לנהל את האירוע.');
    const l = await S.listRsvps(id), ins = l.filter((r) => r.state === 'in'), wait = l.filter((r) => r.state === 'wait'), num = ins.reduce((a, r) => a + r.seats, 0), came = ins.filter((r) => r.came).reduce((a, r) => a + r.seats, 0), pct = e.capacity ? Math.min(1, num / e.capacity) : 0, C = 2 * Math.PI * 34;
    const g = (r) => { const w = wa(r.phone); return `<div class="guest" data-u="${esc(r.id)}" data-n="${esc(r.name)}">${ava(r)}<p><b>${esc(r.name)}</b><span class="sub">${[r.seats > 1 ? `${r.seats} מקומות` : 'מקום אחד', esc(r.note)].filter(Boolean).join('. ')}</span></p>${r.state === 'in' ? `<label class="came"><input type="checkbox" data-act="came"${r.came ? ' checked' : ''}><span>${icon('check')}הגיע</span></label>` : `<button class="soft" data-act="promote"${left(e) < r.seats ? ' disabled' : ''}>אישור</button>`}<div class="row">${r.phone ? `<a href="tel:${esc(r.phone)}">${icon('phone')}${esc(r.phone)}</a>` : ''}${w ? `<a href="https://wa.me/${w}" target="_blank" rel="noopener">${icon('chat')}WhatsApp</a>` : ''}<button data-act="kick">${icon('x')}הסרה</button></div></div>`; };
    const tabs = { in: `נרשמו ${num}`, wait: `המתנה ${wait.length}`, upd: 'עדכונים', set: 'הגדרות' }; if (!tabs[mtab]) mtab = 'in';
    const body = mtab === 'in' ? (ins.length ? `${ins.length > 5 ? `<label class="searchbox">${icon('search')}<input id="gq" type="search" placeholder="חיפוש נרשם" aria-label="חיפוש נרשם"></label>` : ''}<div class="panel guests">${ins.map(g).join('')}</div>` : nothing('lechaim', 'עוד אין נרשמים', 'שליחת ההזמנה בקבוצות WhatsApp היא הדרך המהירה להתחיל.', `<button class="main" data-act="share">${icon('share')}שליחת הזמנה</button>`))
      : mtab === 'wait' ? (wait.length ? `<div class="panel guests">${wait.map(g).join('')}</div>` : '<p class="sub pad">רשימת ההמתנה ריקה. היא נפתחת לבד כשנגמרים המקומות.</p>')
      : mtab === 'upd' ? `<form id="fu"><label>מה חשוב שהנרשמים ידעו?<textarea id="utext" required maxlength="400" placeholder="למשל: עברנו לאולם הגדול"></textarea><small>מופיע בעמוד האירוע. אין התראה לטלפון, אז בשינוי דחוף כדאי לשלוח גם WhatsApp.</small></label><button class="main">פרסום העדכון</button></form>${[...e.updates].reverse().map((u) => `<div class="upd"><span class="ic">${icon('bell')}</span><p>${esc(u.text)}<small>${dayFull(u.at)}, ${hour.format(u.at)}</small></p></div>`).join('')}`
      : `<div class="menu">${item('edit', 'עריכת הפרטים', `href="#edit-${esc(id)}"`)}${item('copy', 'שכפול לאירוע חדש', 'data-act="dup"', 'כל הפרטים עוברים, נשאר לבחור תאריך')}${e.status !== 'cancelled' ? item('lock', e.status === 'open' ? 'סגירת ההרשמה' : 'פתיחת ההרשמה', `data-act="status" data-v="${e.status === 'open' ? 'closed' : 'open'}"`) + item('no', 'ביטול האירוע', 'data-act="status" data-v="cancelled"', 'הנרשמים יראו שהוא בוטל', 'bad') : item('check', 'החזרת האירוע', 'data-act="status" data-v="open"')}${item('trash', 'מחיקה לתמיד', 'data-act="delev"', '', 'bad')}</div>`;
    return `<div class="ev" data-id="${esc(id)}"><div class="backbar"><button class="ib" data-act="back" aria-label="חזרה">${icon('back')}</button><a class="btn soft" href="#e-${esc(id)}">צפייה בעמוד</a></div>
<section class="mhead"><div class="cov">${cover(e)}</div><div><h1>${esc(e.title)}</h1><p class="sub">${dayFull(when(e))}, ${time(e)}</p>${e.status === 'open' && !over(e) ? '<span class="seat free">ההרשמה פתוחה</span>' : seat(e)}</div></section>
<div class="dash"><div class="ringbox">${e.capacity ? `<svg viewBox="0 0 80 80" role="img" aria-label="תפוסה ${Math.round(pct * 100)}%"><circle cx="40" cy="40" r="34"/><circle class="v" cx="40" cy="40" r="34" stroke-dasharray="${pct * C} ${C}" transform="rotate(-90 40 40)"/></svg>` : ''}<p><b>${num}</b>${e.capacity ? `מתוך ${e.capacity}` : 'נרשמו'}</p></div><div><b>${came}</b>הגיעו</div><div><b>${wait.length}</b>בהמתנה</div><div><b>${e.likes}</b>אהבו</div></div>
<div class="row acts"><button class="main" data-act="share">${icon('share')}הזמנת אנשים</button><button data-act="copylist">${icon('copy')}העתקת רשימה</button></div>
<div class="seg scroll">${Object.entries(tabs).map(([k, t]) => `<button data-act="mtab" data-v="${k}" aria-pressed="${mtab === k}">${t}</button>`).join('')}</div><section class="tabbody">${body}</section></div>`;
  },
  async me() {
    const settings = `<section><h2>הגדרות</h2><div class="menu"><div class="item"><span class="ic">${icon('text')}</span><span class="tx">גודל הטקסט</span>${pills('zoom', { 1: 'רגיל', 1.15: 'גדול', 1.3: 'ענק' }, 'zoom', local.get('zoom', 1))}</div><div class="item"><span class="ic">${icon('moon')}</span>${sw('shab', local.get('shab', true), 'מנוחה בשבת ובחג', 'לפי שעון ירושלים')}</div>${item('doc', 'כללי הקהילה', 'href="#rules"')}${item('shield', 'פרטיות', 'href="#privacy"')}${admin ? item('flag', 'דיווחים', 'href="#admin"', 'למנהלים') : ''}${S.demo ? item('repeat', 'איפוס גרסת הניסיון', 'data-act="resetdemo"') : ''}${me ? item('out', 'יציאה מהחשבון', 'data-act="signout"') + item('trash', 'מחיקת החשבון וכל המידע', 'data-act="delme"', '', 'bad') : ''}</div></section>`;
    if (!me) return needLogin('lechaim', 'האזור האישי', 'כאן מחכים האירועים שנרשמת אליהם והאירועים שלך.') + settings;
    const [going, hosted, fol] = await Promise.all([Promise.all(priv.going.map(async (id) => (await S.getEvent(id)) || { id, missing: true })), S.hosted(S.uid()), Promise.all(priv.following.map((x) => S.getUser(x)))]);
    const live = going.filter((e) => !e.missing).sort((a, b) => over(a) - over(b) || when(a) - when(b)), lost = going.filter((e) => e.missing);
    return `<section class="mecard">${ava(prof, 'l')}<div><h1>${esc(fullName(prof))}</h1><p class="sub">${esc([prof.org, prof.city].filter(Boolean).join(', '))}</p></div><a class="ib line" href="#profile" aria-label="עריכת הפרופיל">${icon('edit')}</a></section>
<div class="seg wide">${[['going', `נרשמתי ${live.length}`], ['host', `אני מארגן ${hosted.length}`]].map(([k, t]) => `<button data-act="metab" data-v="${k}" aria-pressed="${metab === k}">${t}</button>`).join('')}</div>
<section>${metab === 'going' ? `${lost.length ? `<p class="alert">${lost.length === 1 ? 'אירוע אחד שנרשמת אליו נמחק' : `${lost.length} אירועים שנרשמת אליהם נמחקו`} על ידי המארגן. <button class="link" data-act="clean" data-v="${esc(lost.map((e) => e.id).join())}">הבנתי</button></p>` : ''}${live.length ? byDay(live.map((e) => [e, when(e)])) : nothing('candles', 'עוד לא נרשמת לאירוע', 'כשתירשם, הכתובת והשעה יחכו כאן.', '<a class="btn main" href="#farb">מציאת התוועדות</a>')}`
      : hosted.length ? `<div class="rows">${hosted.map((e) => `<a class="ev-row${off(e)}" href="#manage-${esc(e.id)}"><div class="cov">${cover(e)}</div><div class="txt"><p class="time">${dayFull(when(e))}</p><h3>${esc(e.title)}</h3><p class="meta">${seat(e)}${e.hidden ? '<span class="bad">הוסתר על ידי ההנהלה</span>' : ''}</p></div>${icon('next')}</a>`).join('')}</div><a class="btn soft wide" href="#new">${icon('plus')}אירוע חדש</a>` : nothing('book', 'השולחן שלך, השיעור שלך', 'כל אחד יכול לפתוח שיעור או התוועדות.', '<a class="btn main" href="#new">פתיחת אירוע</a>')}</section>
${fol.some(Boolean) ? `<section><h2>במעקב</h2>${hostsRow(fol.filter(Boolean))}</section>` : ''}${settings}`;
  },
  async profile() {
    if (!me) return needLogin('book', 'הפרופיל שלך', 'צריך להיכנס כדי לערוך פרופיל.'); const p = prof || { role: 'guest' }; V.photo = p.photo || '';
    return `${prof ? `<div class="backbar"><button class="ib" data-act="back" aria-label="חזרה">${icon('back')}</button></div>` : ''}<form id="fp"><div><h1>${prof ? 'הפרופיל שלי' : 'נעים להכיר'}</h1>${prof ? '' : '<p class="sub">כמה פרטים, ואפשר להתחיל.</p>'}</div><label>שם מלא<input id="p-name" required minlength="2" maxlength="60" autocomplete="name" value="${esc(p.name ?? me.displayName ?? '')}"></label><div class="two"><label>טלפון<input id="p-phone" type="tel" dir="ltr" maxlength="20" autocomplete="tel" value="${esc(priv?.phone || '')}"><small>לא מוצג בפרופיל</small></label><label>עיר<input id="p-city" maxlength="40" autocomplete="address-level2" value="${esc(p.city || '')}"></label></div>
<div class="panel">${sw('p-host', p.role === 'host', 'אני מוסר שיעורים או מארח', 'פותח עמוד מארח שאנשים יכולים לעקוב אחריו')}</div><fieldset id="hostf"${p.role === 'host' ? '' : ' hidden'}><label class="drop small" id="pdrop">${pic(p.photo) ? ava(p, 'l') : icon('camera')}<b>תמונת פרופיל</b><input type="file" id="p-photo" accept="image/*"></label><div class="two"><label>תואר<select id="p-title">${opts(Object.fromEntries(TITLES.map((t) => [t, t || 'ללא'])), p.title || '')}</select></label><label>מוסד או בית חב"ד<input id="p-org" maxlength="80" value="${esc(p.org || '')}"></label></div><label>כמה מילים עליי<textarea id="p-bio" maxlength="1500">${esc(p.bio || '')}</textarea></label></fieldset>
${prof ? '' : '<label class="check"><input type="checkbox" required id="p-ok"><span>אני בן 16 ומעלה ומסכים ל<a href="#rules">כללי הקהילה</a> ול<a href="#privacy">מדיניות הפרטיות</a></span></label>'}<p class="err" id="err" role="alert"></p><button class="main wide">${prof ? 'שמירה' : 'סיום'}</button></form>`;
  },
  async admin() {
    if (!admin) return gone('העמוד הזה למנהלים בלבד.'); const l = await S.listReports();
    return `<section class="narrow"><h1>דיווחים</h1>${l.map((r) => { const [k, id] = r.target.split(':'); return `<div class="qa"><p><b>${esc(r.title)}</b>${esc(r.reason)}</p><div class="row"><a class="btn" href="#${k === 'user' ? 'u' : 'e'}-${esc(id)}">צפייה</a><button data-act="closerep" data-v="${esc(r.id)}">טופל</button></div></div>`; }).join('') || '<p class="sub">אין דיווחים פתוחים.</p>'}</section>`;
  },
  rules: () => `<div class="backbar"><button class="ib" data-act="back" aria-label="חזרה">${icon('back')}</button></div><section class="narrow doc"><h1>כללי הקהילה</h1><p>האפליקציה נועדה ללימוד תורה ולהתוועדויות מתוך אהבת ישראל.</p><p>מפרסמים רק אירועים אמיתיים, בשם אמיתי ובתואר שאכן יש לך.</p><p>כותבים בכבוד, בלי לשון הרע, פוליטיקה או פרסום מסחרי. תמונות צנועות בלבד, ורק של אנשים שהסכימו.</p><p>בהתוועדות שמוגש בה אלכוהול: לא מגישים לקטינים, ומי ששתה לא נוהג.</p><p>בשבת ובחג אין צילום או שימוש במכשירים. ההרשמה נעשית לפני כן.</p><p>הנהלת האפליקציה לא מארגנת את האירועים ולא בודקת כשרות או זהות, אלא אם מופיע סימון "זהות אומתה". כדאי לברר מול המארגן.</p><p>תוכן פוגעני אפשר לדווח מתוך עמוד האירוע, והוא עשוי להיות מוסר.</p></section>`,
  privacy: () => `<div class="backbar"><button class="ib" data-act="back" aria-label="חזרה">${icon('back')}</button></div><section class="narrow doc"><h1>פרטיות</h1><p><b>גלוי לכולם:</b> שם, תואר, עיר, תמונה ותיאור בפרופיל, אירועים שפתחת ושאלות ששאלת.</p><p><b>רק המארגן רואה:</b> השם, הטלפון, מספר המקומות וההערה שמסרת בהרשמה לאירוע שלו.</p><p><b>רק אתה רואה:</b> הטלפון ששמרת בפרופיל, במי לייקת ואחרי מי אתה עוקב.</p><p>כתובת שהמארגן סימן כמוסתרת וקישור למפגש מוצגים רק לנרשמים.</p><p>המייל שאיתו נכנסים נשמר לצורך הכניסה בלבד ולא מוצג למשתמשים אחרים. דיווחים על תוכן נקראים רק בידי ההנהלה.</p><p>המידע נשמר ב-Firebase של Google. אין פרסומות ואין מכירת מידע.</p><p>אפשר למחוק את החשבון מהעמוד האישי. המחיקה מסירה את הפרופיל, ההרשמות, הלייקים והאירועים שלך. שאלות ששאלת באירועים של אחרים מוחקים בעמוד האירוע.</p><p>${CONTACT ? `פנייה בנושא פרטיות: ${esc(CONTACT)}` : 'כתובת לפניות תתווסף לפני ההשקה.'}</p></section>`,
};
const gone = (t) => nothing('city', 'לא כאן', t, '<a class="btn main" href="#home">לדף הבית</a>');
const needLogin = (k, h, t) => nothing(k, h, t, '<button class="main" data-act="login">כניסה או הרשמה</button>');

const active = () => (flt.city ? 1 : 0) + (flt.topic ? 1 : 0) + (flt.aud !== 'all') + (flt.when !== 'all') + (flt.sort !== 'date');
function matches(all) {
  const q = flt.q.trim(), now = Date.now();
  const l = all.map((e) => [e, flt.day ? onDay(e, flt.day) : when(e)]).filter(([e, t]) => { const d = new Date(t).getDay();
    return t && (!q || [e.title, e.about, e.topic, e.hostName, e.city].some((s) => s.includes(q))) && (!flt.city || e.city === flt.city) && (!flt.topic || e.topic === flt.topic) && (flt.aud === 'all' || e.audience === flt.aud || e.audience === 'all')
      && (flt.when === 'all' || (flt.when === 'week' && t < now + 7 * 864e5) || (flt.when === 'online' && e.online) || (flt.when === 'shabbat' && d >= 5)); });
  return l.sort((a, b) => (flt.sort === 'likes' ? b[0].likes - a[0].likes : a[1] - b[1]));
}
function results(all) {
  const box = $('#res'); if (!box) return; const l = matches(all), n = active(); $('#fn').textContent = n || '';
  box.innerHTML = l.length ? (flt.sort === 'likes' ? rows(l.map((x) => x[0])) : byDay(l)) : all.length ? nothing('shelf', flt.day ? `אין אירועים ${rel(flt.day) || 'ב' + wday.format(flt.day)}` : 'לא מצאנו אירוע מתאים', 'אפשר להרחיב את החיפוש או לבחור יום אחר.', '<button data-act="clearf">ניקוי הסינון</button>') : nothing('lechaim', 'עוד אין כאן אירועים', 'אפשר לפתוח את הראשון.', '<a class="btn main" href="#new">פתיחת אירוע</a>');
  const s = $('#fshow'); if (s) s.textContent = l.length === 1 ? 'הצגת אירוע אחד' : l.length ? `הצגת ${l.length} אירועים` : 'אין אירועים מתאימים';
}
const thumbs = () => { const b = $('#thumbs'); if (b) { b.innerHTML = draftPhotos.map((p, i) => `<button type="button" data-act="rmphoto" data-v="${i}" aria-label="הסרת תמונה ${i + 1}"><img src="${pic(p)}" alt=""><span>${icon('x')}</span></button>`).join(''); covers(); } };
const draftEv = () => { const f = form(), k = $('#fe').dataset.kind, t = new Date(`${f.date}T${f.hm}`).getTime() || Date.now(); return { ...f, id: '', kind: k, title: f.title || 'שם האירוע', hostId: S.uid(), hostName: prof.name, hostTitle: prof.title, city: f.city || 'עיר', capacity: +f.capacity || 0, taken: 0, likes: 0, status: 'open', start: t, end: t + f.mins * 6e4, until: f.weekly ? t + 9e9 : t + f.mins * 6e4, cover: f.cover === 'photo' ? draftPhotos[0] : f.cover }; };
const covers = () => { const b = $('#covers'); if (!b) return; const f = form(), ph = f.cover === 'photo' && draftPhotos.length, cur = ph ? 'photo' : coverKey({ ...f, kind: $('#fe').dataset.kind }); b.innerHTML = (draftPhotos.length ? `<button type="button" data-act="cover" data-v="photo" aria-pressed="${cur === 'photo'}" aria-label="התמונה הראשונה שלך"><img src="${pic(draftPhotos[0])}" alt=""></button>` : '') + Object.entries(COVERS).map(([k, t]) => `<button type="button" data-act="cover" data-v="${k}" aria-pressed="${cur === k}" aria-label="${t}">${art(k)}</button>`).join(''); };
const form = () => Object.fromEntries([...document.querySelectorAll('[id^="f-"]:not([type=file])')].map((x) => [x.id.slice(2), x.type === 'checkbox' ? x.checked : x.value]));
function sync() {
  const f = form(); if (!('date' in f)) return; $('#w-until').hidden = !f.weekly; $('#w-link').hidden = !f.online; $('#w-place').hidden = f.online;
  const t = new Date(`${f.date}T${f.hm}`); $('#hebhint').textContent = isNaN(t) ? 'התאריך העברי יופיע כאן' : `${wday.format(t)}, ${hebMoment(t, true)}. שקיעה בירושלים: ${hour.format(sunset(t))}${restUntil(t) ? '. האירוע בשבת או בחג, אז ההרשמה תיעשה לפני כן.' : ''}`;
  if (step === 3) $('#preview').innerHTML = big(draftEv()).replace(/^<a [^>]*>/, '<div class="big">').replace(/<\/a>$/, '</div>');
  if (!$('#fe').dataset.id) local.set('draft', { ...f, kind: $('#fe').dataset.kind });
}
const STEPS = ['על האירוע', 'שער ותמונות', 'מתי ואיפה', 'פרטים אחרונים'];
/** What is missing in a step of the form, or '' */
function missing(n, v, old) {
  const start = new Date(`${v.date}T${v.hm}`).getTime(), end = start + v.mins * 6e4, until = v.weekly ? new Date(`${v.untild}T23:59`).getTime() : end, cap = Math.max(0, Math.floor(+v.capacity || 0));
  if (n === 0) return v.title.trim().length < 3 ? 'חסר שם לאירוע' : '';
  if (n === 2) return !start ? 'חסר תאריך או שעה' : !old && end < Date.now() ? 'התאריך כבר עבר' : v.weekly && !(until >= end && until <= start + 390 * 864e5) ? 'תאריך הסיום צריך להיות אחרי המפגש הראשון, ועד שנה ממנו' : v.online && !web(v.link.trim()) ? 'צריך קישור למפגש שמתחיל ב-https' : v.online && restUntil(start) ? 'אי אפשר לקיים מפגש אונליין בשבת או בחג' : !v.online && v.city.trim().length < 2 ? 'חסרה עיר' : !v.online && !v.address.trim() ? 'חסרה כתובת' : '';
  if (n === 3) return old && cap && cap < old.taken ? `כבר נרשמו ${old.taken}, אי אפשר לרדת מתחת לזה` : cap > 5000 ? 'אפשר עד 5,000 מקומות' : '';
  return '';
}
function showStep(n) {
  if (!$('#fe')) return; step = n; for (const f of document.querySelectorAll('#fe>[data-s]')) f.hidden = +f.dataset.s !== n;
  $('#stepn').textContent = `שלב ${n + 1} מתוך 4`; $('#stept').textContent = STEPS[n]; $('#prog').style.width = `${(n + 1) * 25}%`; $('#err').textContent = '';
  $('#nextb').textContent = n < 3 ? 'המשך' : $('#fe').dataset.id ? 'שמירת השינויים' : 'פרסום האירוע'; if (n === 1) covers(); sync(); scrollTo(0, 0);
}

/* ---------- router ---------- */
const SK = { row: '<div class="sk r"></div>', page: '<div class="sk h"></div><div class="sk t"></div><div class="sk t s"></div><div class="sk b"></div>' };
function chrome(tab) {
  const L = [['home', 'home', 'בית'], ['farb', 'cup', 'התוועדויות'], ['new', 'plus', 'פתיחת אירוע'], ['shiur', 'book', 'שיעורים'], ['me', 'user', 'אישי']], cur = (r) => (tab === r ? ' aria-current="page"' : '');
  $('#nav').innerHTML = L.map(([r, i, t]) => `<a href="#${r}" class="${r}"${cur(r)}${r === 'new' ? ` aria-label="${t}"` : ''}>${icon(i)}${r === 'new' ? '' : `<span>${t}</span>`}</a>`).join('');
  $('#top').innerHTML = `<div><a class="logo" href="#home">${MARK}<b>התוועדות</b></a><nav aria-label="ניווט">${L.filter(([r]) => ['home', 'farb', 'shiur'].includes(r)).map(([r, , t]) => `<a href="#${r}"${cur(r)}>${t}</a>`).join('')}</nav><span></span><a class="btn main newb" href="#new">${icon('plus')}פתיחת אירוע</a>${me && prof ? `<a class="meb" href="#me" aria-label="האזור האישי">${ava(prof, 's')}</a>` : '<button class="soft" data-act="login">כניסה</button>'}</div>`;
}
async function route() {
  const n = ++turn, h = location.hash.slice(1) || 'home', [, k, id] = h.match(/^(e|u|edit|manage)-(.+)$/) || [];
  if (me && !prof && !['rules', 'privacy', 'profile'].includes(h)) return go('profile');
  const tab = ['farb', 'shiur', 'new', 'home'].includes(h) ? h : ['me', 'profile'].includes(h) || k === 'manage' ? 'me' : '', same = view.dataset.h === h;
  chrome(tab); document.body.dataset.p = k || h;
  const wait = same ? 0 : setTimeout(() => { if (n === turn) view.innerHTML = k ? SK.page : SK.row.repeat(5); }, 140);
  let html; try { html = await (k === 'e' ? V.event(id) : k === 'u' ? V.host(id) : k === 'edit' ? V.edit(id) : k === 'manage' ? V.manage(id) : h === 'new' ? V.edit() : h === 'farb' || h === 'shiur' ? V.list(h) : ['me', 'profile', 'admin', 'rules', 'privacy'].includes(h) ? V[h]() : V.home()); }
  catch (e) { html = nothing('city', 'משהו נתקע', say(e), '<button class="main" data-act="reload">ניסיון נוסף</button>'); }
  clearTimeout(wait); if (n !== turn) return; view.dataset.h = h;
  view.innerHTML = html; if (!same) { view.classList.remove('in'); void view.offsetWidth; view.classList.add('in'); scrollTo(0, 0); view.focus({ preventScroll: true }); }
}

/* ---------- actions ---------- */
const GOOGLE = '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 31.900 47 24.600z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>';
function login(next) {
  after = next || null; if (me) return true;
  ask('כניסה להתוועדות', S.demo ? '<p class="sub">בגרסת הניסיון נכנסים בלי מייל ובלי סיסמה, רק ממלאים שם.</p><button class="main wide" data-act="google">כניסה לניסיון</button>'
    : `<button class="wide line" data-act="google">${GOOGLE}המשך עם Google</button><p class="or"><span>או עם מייל</span></p><div class="seg wide"><button data-act="lmode" data-v="in" aria-pressed="true">כניסה</button><button data-act="lmode" data-v="up" aria-pressed="false">הרשמה</button></div><form id="fl" data-m="in"><label>מייל<input id="l-mail" type="email" dir="ltr" required autocomplete="email"></label><label>סיסמה<input id="l-pass" type="password" dir="ltr" required minlength="6" autocomplete="current-password"></label><p class="err" id="lerr" role="alert"></p><button class="main wide" id="lgo">כניסה</button><button type="button" class="link sub" data-act="reset">שכחתי סיסמה</button></form><p class="or"><span>רק מסתכלים?</span></p><a class="btn soft wide" href="?demo">ניסיון בלי הרשמה, עם נתונים לדוגמה</a>`);
  return false;
}
function rsvpDialog() {
  ask('הרשמה לאירוע', `<form id="fr"><div class="stepper"><span>כמה מגיעים?</span><button type="button" class="ib line" data-act="seat" data-v="-1" aria-label="פחות">${icon('minus')}</button><output id="seatn">1</output><button type="button" class="ib line" data-act="seat" data-v="1" aria-label="יותר">${icon('plus')}</button><input type="hidden" id="r-seats" value="1"></div><label>שם<input id="r-name" required minlength="2" maxlength="60" value="${esc(prof.name)}"></label><label>טלפון<input id="r-phone" type="tel" dir="ltr" maxlength="20" value="${esc(priv.phone)}"><small>לא חובה. רק המארגן רואה.</small></label><label>הערה למארגן<input id="r-note" maxlength="300" placeholder="אלרגיה, נגישות, הסעה"></label><p class="err" id="rerr" role="alert"></p><button class="main wide">שמירת מקום</button></form>`);
}
async function filterSheet() {
  const all = (await events()).filter((e) => e.kind === location.hash.slice(1)), ct = [...new Set(all.map((e) => e.city))].sort();
  ask('סינון', `<div class="stack"><div class="fld"><span>למי</span>${pills('aud', { all: 'כולם', men: 'גברים', women: 'נשים', youth: 'צעירים', family: 'משפחות' })}</div><div class="fld"><span>מתי ואיך</span>${pills('when', { all: 'הכול', week: 'השבוע הקרוב', shabbat: 'שישי ושבת', online: 'אונליין' })}</div><div class="fld"><span>עיר</span>${pills('city', Object.fromEntries([['', 'כל הערים'], ...ct.map((c) => [c, c])]))}</div><div class="fld"><span>נושא</span>${pills('topic', Object.fromEntries([['', 'כל הנושאים'], ...TOPICS.map((t) => [t, t])]))}</div><div class="fld"><span>סדר</span>${pills('sort', { date: 'הקרובים קודם', likes: 'האהובים קודם' })}</div></div><div class="sfoot"><button class="link" data-act="clearf">ניקוי</button><button class="main" id="fshow" data-act="close"></button></div>`); results(all);
}
const press = (b) => { for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b); };
const A = {
  back: () => (moved > 0 ? history.back() : go('home')), prev: () => (step ? showStep(step - 1) : A.back()),
  find: () => { Object.assign(flt, CLEAR); go('farb'); setTimeout(() => $('#q')?.focus(), 350); }, cat: (b) => { const [, , k, f] = CATS[+b.dataset.v]; Object.assign(flt, CLEAR, f, { kind: k }); go(k); },
  day: (b) => { const v = +b.dataset.v; flt.day = flt.day === v ? 0 : v; for (const x of b.parentNode.children) x.setAttribute('aria-pressed', +x.dataset.v === flt.day); refilter(); }, filters: () => filterSheet(),
  mtab: (b) => { mtab = b.dataset.v; route(); }, metab: (b) => { metab = b.dataset.v; route(); }, zoom: (b) => { local.set('zoom', +b.dataset.v); press(b); zoom(); },
  pill: (b) => { $('#f-' + b.dataset.k).value = b.dataset.v; press(b); sync(); }, cover: (b) => { $('#f-cover').value = b.dataset.v; press(b); sync(); },
  seat: (b) => { const i = $('#r-seats'); i.value = Math.min(10, Math.max(1, +i.value + +b.dataset.v)); $('#seatn').textContent = i.value; },
  lmode: (b) => { press(b); const up = b.dataset.v === 'up'; $('#fl').dataset.m = b.dataset.v; $('#lgo').textContent = up ? 'פתיחת חשבון' : 'כניסה'; $('#l-pass').autocomplete = up ? 'new-password' : 'current-password'; },
  close: () => dlg.close(), reload: () => { fresh(); route(); }, nav: (b) => go(b.dataset.v), login: () => login(),
  google: async () => { await S.google(); dlg.close(); }, signout: async () => { await S.signOut(); go('home'); }, resetdemo: () => { S.resetDemo(); fresh(); local.del('draft'); go('home'); },
  reset: async () => { const m = $('#l-mail'); if (!m.reportValidity()) return; await S.reset(m.value); $('#lerr').textContent = 'אם יש חשבון עם המייל הזה, נשלח אליו קישור לאיפוס.'; },
  chip: (b) => { flt[b.dataset.k] = b.dataset.v; press(b); refilter(); },
  clearf: () => { Object.assign(flt, CLEAR); if (dlg.open) dlg.close(); route(); },
  openday: (b) => { const t = new Date(+b.dataset.v), eve = addDays(t, -1), d = restUntil(eve.setHours(20, 30)) ? t : eve, p = (n) => String(n).padStart(2, '0'); local.set('draft', { ...local.get('draft', {}), kind: 'farb', title: `התוועדות ${b.dataset.n}`, date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, hm: '20:30' }); go('new'); },
  kind: (b) => { $('#fe').dataset.kind = b.dataset.v; press(b); sync(); },
  rmphoto: (b) => { draftPhotos.splice(+b.dataset.v, 1); if (!draftPhotos.length && $('#f-cover').value === 'photo') $('#f-cover').value = ''; thumbs(); sync(); },
  like: async (b, id) => { if (!login()) return; const on = !mine('liked', id); await S.likeEvent(id, on); await refreshMe(); fresh(); route(); },
  likeu: async (b, _, u) => { if (!login()) return; await S.likeUser(u, !mine('likedUsers', u)); await refreshMe(); fresh(); route(); },
  follow: async (b, _, u) => { if (!login()) return; const on = !mine('following', u); await S.setPrivate({ following: on ? [...priv.following, u] : priv.following.filter((x) => x !== u) }); await refreshMe(); toast(on ? 'אירועים חדשים שלו יופיעו בדף הבית' : 'המעקב הוסר'); route(); },
  block: async (b, _, u) => { if (!login()) return; const on = !mine('blocked', u); await S.setPrivate({ blocked: on ? [...priv.blocked, u] : priv.blocked.filter((x) => x !== u) }); await refreshMe(); toast(on ? 'האירועים שלו לא יוצגו לך' : 'החסימה הוסרה'); route(); },
  rsvp: () => { if (login('rsvp')) rsvpDialog(); },
  unrsvp: async (b, id) => { if (!await sure('לבטל את ההרשמה?', 'ביטול ההרשמה')) return; await S.removeRsvp(id, S.uid()); await refreshMe(); fresh(); toast('ההרשמה בוטלה, המקום התפנה'); route(); },
  claim: async (b, id) => { await S.promote(id, S.uid()); fresh(); toast('המקום שלך'); route(); },
  share: async (b, id) => { const e = await S.getEvent(id), t = when(e), text = `*${e.title}*\n${fullName(e)}\n${wday.format(t)}, ${dm.format(t)} (${hebMoment(t)}), בשעה ${hour.format(t)}\n${e.online ? 'אונליין' : e.city}, ${AUD[e.audience]}\n${link(id) ? 'הרשמה: ' + link(id) : ''}`.trim();
    ask('שיתוף האירוע', `<p class="msg">${esc(text).replace(/^\*(.+)\*$/m, '<b>$1</b>')}</p><div class="stack"><a class="btn main wide" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">${icon('chat')}שליחה ב-WhatsApp</a><button class="wide" id="cpt">${icon('copy')}העתקת ההודעה</button></div>${S.demo ? '<p class="hint">בגרסה האמיתית נוסף כאן קישור ישיר להרשמה.</p>' : ''}`); $('#cpt').onclick = () => copy(text); },
  report: (b) => { if (!login()) return; ask('דיווח להנהלה', `<form id="frep" data-t="${esc(b.dataset.t)}" data-n="${esc(b.dataset.n)}"><label>מה לא בסדר?<textarea id="rep" required minlength="2" maxlength="500"></textarea></label><button class="main wide">שליחת הדיווח</button></form>`); },
  answer: (b, id) => ask('תשובה', `<form id="fa" data-id="${esc(id)}" data-c="${esc(b.dataset.c)}"><label>התשובה גלויה לכולם<textarea id="ans" required maxlength="1500"></textarea></label><button class="main wide">פרסום</button></form>`),
  delq: async (b, id) => { await S.deleteComment(id, b.dataset.c); route(); }, hide: async (b, id) => { await S.hideEvent(id, b.dataset.v === 'true'); fresh(); route(); },
  verify: async (b, _, u) => { await S.verifyUser(u, b.dataset.v === 'true'); route(); }, closerep: async (b) => { await S.closeReport(b.dataset.v); route(); },
  came: async (b, id) => { await S.setCame(id, b.closest('.guest').dataset.u, b.checked); route(); }, promote: async (b, id) => { await S.promote(id, b.closest('.guest').dataset.u); fresh(); route(); },
  kick: async (b, id) => { const u = b.closest('.guest').dataset.u; if (await sure('להסיר את הנרשם מהרשימה?', 'הסרה')) { await S.removeRsvp(id, u); fresh(); route(); } },
  copylist: async (b, id) => copy((await S.listRsvps(id)).map((r) => [r.name, r.phone, r.seats, r.state === 'in' ? 'רשום' : 'המתנה', r.note].join('\t')).join('\n') || 'אין נרשמים'),
  status: async (b, id) => { const s = b.dataset.v; if (s === 'cancelled' && !await sure('לבטל את האירוע? הנרשמים יראו שהוא בוטל.', 'ביטול האירוע')) return; await S.patchEvent(id, { status: s }); fresh(); toast(s === 'cancelled' ? 'האירוע בוטל. כדאי להודיע לנרשמים גם בטלפון' : 'נשמר'); route(); },
  dup: async (b, id) => { const [e, p] = await Promise.all([S.getEvent(id), S.getPlace(id)]), o = {}; for (const k of ['kind', 'title', 'about', 'topic', 'audience', 'lang', 'city', 'hideAddress', 'online', 'capacity', 'kibud', 'bring']) o[k] = e[k]; const d = new Date(e.start), z = (n) => String(n).padStart(2, '0'); local.set('draft', { ...o, capacity: e.capacity || '', ...{ address: p?.address, link: p?.link, phone: p?.phone }, mins: len(e) / 6e4, hm: `${z(d.getHours())}:${z(d.getMinutes())}` }); toast('הפרטים הועתקו, נשאר לבחור תאריך'); go('new'); },
  delev: async (b, id) => { if (!await sure('למחוק לתמיד את האירוע ואת רשימת הנרשמים?', 'מחיקה לתמיד')) return; await S.deleteEvent(id); fresh(); toast('האירוע נמחק'); go('me'); },
  clean: async (b) => { for (const id of b.dataset.v.split(',')) await S.removeRsvp(id, S.uid()); await refreshMe(); route(); },
  delme: async () => { if (!await sure('למחוק את החשבון, את ההרשמות ואת האירועים שפתחת? אי אפשר לשחזר.', 'מחיקת החשבון')) return; await S.deleteAccount(); fresh(); toast('החשבון נמחק'); go('home'); },
};
async function refilter() { const k = location.hash.slice(1); results((await events()).filter((e) => e.kind === k)); }
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-act]'); if (!b || b.disabled) return; const box = b.type === 'checkbox'; if (!box) b.disabled = true;
  try { await A[b.dataset.act](b, b.closest('[data-id]')?.dataset.id, b.closest('[data-uid]')?.dataset.uid); } catch (e) { const l = $('#lerr'); if (l && dlg.open) l.textContent = say(e); else toast(say(e)); } finally { if (!box) b.disabled = false; }
});
document.addEventListener('input', (e) => { if (e.target.id === 'q') { flt.q = e.target.value; refilter(); } if (e.target.id.startsWith('f-') && e.target.type !== 'file') sync(); if (e.target.id === 'gq') for (const g of document.querySelectorAll('.guest')) g.hidden = !g.dataset.n.includes(e.target.value.trim()); });
document.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.id === 'p-host') $('#hostf').hidden = !t.checked;
  if (t.id === 'shab') { local.set('shab', t.checked); shabbat(); }
  if (t.id === 'p-photo' && t.files[0]) try { V.photo = await shrink(t.files[0], 240, 28000); $('#pdrop').firstElementChild.outerHTML = ava({ photo: V.photo }, 'l'); toast('התמונה מוכנה, נשאר לשמור'); } catch { toast('אי אפשר לקרוא את התמונה הזו'); }
  if (t.id === 'f-files') { const had = draftPhotos.length; for (const x of [...t.files].slice(0, 4 - draftPhotos.length)) try { draftPhotos.push(await shrink(x, 1280, 250000)); } catch { toast('אי אפשר לקרוא אחת מהתמונות'); } t.value = ''; if (!had && draftPhotos.length) $('#f-cover').value = 'photo'; thumbs(); sync(); }
});
const F = {
  async fl(f) { await (f.dataset.m === 'up' ? S.signUp : S.signIn)($('#l-mail').value, $('#l-pass').value); dlg.close(); },
  async fp() { const host = $('#p-host').checked; await S.saveProfile({ name: $('#p-name').value.trim(), role: host ? 'host' : 'guest', city: $('#p-city').value.trim(), title: host ? $('#p-title').value : '', org: host ? $('#p-org').value.trim() : '', bio: host ? $('#p-bio').value.trim() : '', photo: host ? V.photo : '' }); await S.setPrivate({ phone: $('#p-phone').value.trim() });
    const first = !prof; await refreshMe(); fresh(); toast('נשמר'); const back = local.get('back', ''); local.del('back'); go(first && back ? back : 'me'); },
  async fr() { const id = view.querySelector('[data-id]').dataset.id, s = await S.rsvp(id, { name: $('#r-name').value.trim(), phone: $('#r-phone').value.trim(), seats: +$('#r-seats').value, note: $('#r-note').value.trim() }); dlg.close(); await refreshMe(); fresh(); toast(s === 'in' ? 'נרשמת. נתראה!' : 'אין מספיק מקומות, נכנסת לרשימת ההמתנה'); route(); },
  async fq() { if (!login()) return; const id = view.querySelector('[data-id]').dataset.id; await S.addComment(id, prof.name, $('#qtext').value.trim()); route(); },
  async fa(f) { await S.answerComment(f.dataset.id, f.dataset.c, $('#ans').value.trim()); dlg.close(); route(); },
  async fu() { const id = view.querySelector('[data-id]').dataset.id, e = await S.getEvent(id); if (e.updates.length >= 20) return toast('אפשר לפרסם עד 20 עדכונים לאירוע'); await S.addUpdate(id, $('#utext').value.trim()); toast('העדכון פורסם'); route(); },
  async frep(f) { await S.report(f.dataset.t, f.dataset.n.slice(0, 100), $('#rep').value.trim()); dlg.close(); toast('תודה, הדיווח נשלח להנהלה'); },
  async fe(f, how) {
    const v = form(), id = f.dataset.id || null, last = how === 'save' || step === 3, old = id && last ? await S.getEvent(id) : id ? { taken: 0 } : null;
    for (let i = last ? 0 : step; i <= (last ? 3 : step); i++) { const m = missing(i, v, old); if (m) { if (i !== step) showStep(i); $('#err').textContent = m; return; } }
    if (!last) return showStep(step + 1);
    const start = new Date(`${v.date}T${v.hm}`).getTime(), end = start + v.mins * 6e4, city = v.online ? 'אונליין' : v.city.trim(), cap = Math.max(0, Math.floor(+v.capacity || 0)), until = v.weekly ? new Date(`${v.untild}T23:59`).getTime() : end, link = v.online ? web(v.link.trim()) : '';
    const cov = v.cover === 'photo' ? (draftPhotos[0] ? await shrink(draftPhotos[0], 720, 45000) : '') : COVERS[v.cover] ? v.cover : '';
    const hide = !v.online && v.hideAddress, ev = { hostName: prof.name, hostTitle: prof.title, kind: f.dataset.kind, title: v.title.trim(), about: v.about.trim(), topic: v.topic, audience: v.audience, lang: v.lang, city, address: v.online || hide ? '' : v.address.trim(), hideAddress: hide, online: v.online, start, end, until, weekly: v.weekly, capacity: cap, cover: cov, photos: draftPhotos.length, kibud: v.kibud.trim(), bring: v.bring.trim() };
    const nid = await S.saveEvent(id, ev, { address: v.online ? '' : v.address.trim(), link, phone: v.phone.trim() }, draftPhotos); if (!id) { local.del('draft'); if (prof.role !== 'host') { await S.saveProfile({ ...prof, role: 'host' }); await refreshMe(); } }
    fresh(); mtab = 'in'; toast(id ? 'השינויים נשמרו' : 'האירוע פורסם. עכשיו כדאי לשתף אותו'); go('manage-' + nid);
  },
};
document.addEventListener('submit', async (e) => { e.preventDefault(); const f = e.target, bs = [...f.querySelectorAll('button')]; bs.forEach((b) => (b.disabled = true)); try { await F[f.id](f, e.submitter?.value); } catch (x) { const el = f.querySelector('[role=alert]'); if (el) el.textContent = say(x); else toast(say(x)); } finally { bs.forEach((b) => (b.disabled = false)); } });

/* ---------- start ---------- */
const zoom = () => document.documentElement.style.setProperty('--z', local.get('zoom', 1));
function shabbat() { const end = local.get('shab', true) && restUntil(Date.now()), b = $('#shabbat'); b.hidden = !end; if (end) b.innerHTML = `<div class="cov">${art('candles')}</div><h1>${new Date().getDay() >= 5 ? 'שבת שלום' : 'חג שמח'}</h1><p>האפליקציה נחה. חוזרים ב${wday.format(end)} בשעה ${hour.format(end)}.</p><button id="abroad">כאן עכשיו חול</button>`; const a = $('#abroad'); if (a) a.onclick = () => { local.set('shab', false); shabbat(); }; }
async function refreshMe() { if (!me) { prof = priv = null; admin = false; return; } [prof, priv, admin] = await Promise.all([S.getUser(S.uid()), S.getPrivate(), S.isAdmin()]); }
(async () => {
  zoom(); shabbat(); chrome('home'); view.innerHTML = SK.row.repeat(5); setInterval(shabbat, 6e4);
  const live = !!firebaseConfig.apiKey, trial = new URLSearchParams(location.search).has('demo');
  S = live && !trial ? (await import('./boot-firebase.js')).start(firebaseConfig) : (await import('./store-demo.js')).start();
  $('#demo').hidden = !S.demo; if (live && trial) $('#demo').insertAdjacentHTML('beforeend', ' <a href="./">לאפליקציה האמיתית</a>'); let depth = history.state?.d ?? 0; history.replaceState({ d: depth }, ''); moved = depth;
  addEventListener('hashchange', () => { const d = history.state?.d; if (d == null) history.replaceState({ d: ++depth }, ''); else depth = d; moved = depth; if (dlg.open) dlg.close(); route(); });
  S.onUser(async (u) => { me = u; try { await refreshMe(); } catch (e) { toast(say(e)); } if (u && !prof) { const h = location.hash.slice(1); if (h && h !== 'profile') local.set('back', h); } const next = after; after = null; await route(); if (u && prof && next === 'rsvp' && $('.ev')) rsvpDialog(); });
  if (!S.demo && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
