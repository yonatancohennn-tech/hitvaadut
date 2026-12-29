// Hebrew calendar, Chabad dates, sunset and Shabbat / Yom Tov times. No dependencies.
const DAY = 864e5;
const fmt = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric' });
const MONTHS = { Tishri: 'תשרי', Heshvan: 'חשוון', Kislev: 'כסלו', Tevet: 'טבת', Shevat: 'שבט', 'Adar I': "אדר א'", Adar: 'אדר', 'Adar II': "אדר ב'",
  Nisan: 'ניסן', Iyar: 'אייר', Sivan: 'סיוון', Tamuz: 'תמוז', Av: 'מנחם אב', Elul: 'אלול' };

const noon = (d) => { const x = new Date(d); x.setHours(12, 0, 0, 0); return x; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

export function gematria(n) {
  n %= 1000; let s = '';
  for (const [v, l] of [[400, 'ת'], [300, 'ש'], [200, 'ר'], [100, 'ק']]) while (n >= v) { s += l; n -= v; }
  if (n === 15) s += 'טו'; else if (n === 16) s += 'טז';
  else { s += ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'][Math.floor(n / 10)] + ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'][n % 10]; }
  return s.length > 1 ? s.slice(0, -1) + '"' + s.slice(-1) : s + "'";
}

/** Hebrew date of the daytime of a civil date. */
export function heb(d) {
  const p = Object.fromEntries(fmt.formatToParts(noon(d)).map((x) => [x.type, x.value]));
  return { day: +p.day, month: p.month, year: +p.year };
}
export const hebText = (d, year = false) => { const h = heb(d); return gematria(h.day) + ' ' + MONTHS[h.month] + (year ? ' ' + gematria(h.year) : ''); };

/** Sunset (NOAA approximation). Default place: Jerusalem. */
export function sunset(d, lat = 31.778, lon = 35.235) {
  const n = noon(d), rad = Math.PI / 180;
  const jd = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate(), 12) / DAY + 2440587.5;
  const t = (jd - 2451545) / 36525;
  const L = (280.46646 + t * 36000.76983) % 360, M = 357.52911 + 35999.05029 * t;
  const e = 0.016708634 - 0.000042037 * t;
  const C = Math.sin(M * rad) * (1.914602 - 0.004817 * t) + Math.sin(2 * M * rad) * 0.019993;
  const lam = L + C - 0.00569, eps = 23.4393 - 0.013 * t;
  const dec = Math.asin(Math.sin(eps * rad) * Math.sin(lam * rad));
  const y = Math.tan((eps / 2) * rad) ** 2;
  const eq = (4 / rad) * (y * Math.sin(2 * L * rad) - 2 * e * Math.sin(M * rad) + 4 * e * y * Math.sin(M * rad) * Math.cos(2 * L * rad)
    - 0.5 * y * y * Math.sin(4 * L * rad) - 1.25 * e * e * Math.sin(2 * M * rad));
  const ha = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(dec)) - Math.tan(lat * rad) * Math.tan(dec)) / rad;
  const min = 720 - 4 * (lon - ha) - eq; // minutes UTC
  return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) + min * 6e4);
}

/** Hebrew date of a moment: after sunset it is already the next day. */
export function hebMoment(ts, year = false) {
  const d = new Date(ts), night = d > sunset(d);
  return (night ? 'אור ל' : '') + hebText(night ? addDays(d, 1) : d, year);
}

const YOMTOV = { Tishri: [1, 2, 10, 15, 22], Nisan: [15, 21], Sivan: [6] }; // Israel
export const isRestDay = (d) => { const h = heb(d); return noon(d).getDay() === 6 || (YOMTOV[h.month] || []).includes(h.day); };

/** If the moment is Shabbat / Yom Tov (40 minutes before sunset until 40 after) returns when it ends, else null. */
export function restUntil(ts) {
  let d = new Date(ts);
  const M = 40 * 6e4, set = sunset(d).getTime(), t = d.getTime();
  if (!(isRestDay(d) && t < set + M) && !(isRestDay(addDays(d, 1)) && t >= set - M)) return null;
  if (!(isRestDay(d) && t < set + M) || (isRestDay(addDays(d, 1)))) d = addDays(d, 1);
  while (isRestDay(addDays(d, 1))) d = addDays(d, 1);
  return new Date(sunset(d).getTime() + M);
}

// Days on which Chabad communities hold a farbrengen. 'Adar' is Adar II in a leap year.
export const CHABAD_DAYS = [
  ['Tishri', 6, "ו' תשרי", 'הילולת הרבנית חנה'], ['Tishri', 13, 'י"ג תשרי', 'הילולת הרבי המהר"ש'],
  ['Heshvan', 20, 'כ\' מרחשוון', 'יום הולדת הרבי הרש"ב'], ['Kislev', 1, 'ראש חודש כסלו', 'חג ההודיה'],
  ['Kislev', 9, "ט' כסלו", 'יום ההולדת וההילולא של אדמו"ר האמצעי'], ['Kislev', 10, "י' כסלו", 'חג הגאולה של אדמו"ר האמצעי'],
  ['Kislev', 14, 'י"ד כסלו', 'יום נישואי הרבי והרבנית'], ['Kislev', 19, 'י"ט כסלו', 'ראש השנה לחסידות'],
  ['Tevet', 5, "ה' טבת", 'דידן נצח'], ['Tevet', 24, 'כ"ד טבת', 'הילולת אדמו"ר הזקן'],
  ['Shevat', 10, "י' שבט", 'הילולת הרבי הריי"ץ, קבלת הנשיאות'], ['Shevat', 22, 'כ"ב שבט', 'הילולת הרבנית חיה מושקא'],
  ['Adar', 25, 'כ"ה אדר', 'יום הולדת הרבנית חיה מושקא'], ['Nisan', 2, "ב' ניסן", 'הילולת הרבי הרש"ב'],
  ['Nisan', 11, 'י"א ניסן', 'יום הולדת הרבי'], ['Nisan', 13, 'י"ג ניסן', 'הילולת הצמח צדק'],
  ['Iyar', 2, "ב' אייר", 'יום הולדת הרבי המהר"ש'], ['Iyar', 14, 'פסח שני', 'אין דבר אבוד'], ['Iyar', 18, 'ל"ג בעומר', 'הילולת רבי שמעון בר יוחאי'],
  ['Sivan', 28, 'כ"ח סיוון', 'הצלת הרבי והרבנית ובואם לארצות הברית'], ['Tamuz', 3, "ג' תמוז", 'יום ההילולא של הרבי'],
  ['Tamuz', 12, 'י"ב תמוז', 'חג הגאולה של הרבי הריי"ץ'], ['Av', 20, 'כ\' מנחם אב', 'הילולת רבי לוי יצחק, אבי הרבי'],
  ['Elul', 18, 'ח"י אלול', 'יום הולדת הבעל שם טוב ואדמו"ר הזקן']];

export function nextChabadDays(from = Date.now(), count = 3) {
  const out = [], base = noon(from);
  for (let i = 0; i < 400 && out.length < count; i++) {
    const d = addDays(base, i), h = heb(d), m = h.month === 'Adar II' ? 'Adar' : h.month;
    for (const [mo, day, name, why] of CHABAD_DAYS) if (mo === m && day === h.day) out.push({ date: d, days: i, name, why });
  }
  return out.slice(0, count);
}

/** Start time of the next (or current) meeting of an event. */
export function occurrence(ev, now = Date.now()) {
  if (!ev.weekly || ev.end > now) return ev.start;
  let d = new Date(ev.start); const len = ev.end - ev.start;
  d = addDays(d, 7 * Math.max(0, Math.floor((now - ev.end) / (7 * DAY)) - 1));
  while (d.getTime() + len <= now) d = addDays(d, 7);
  return d.getTime();
}
