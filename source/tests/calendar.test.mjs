process.env.TZ = 'Asia/Jerusalem';
import test from 'node:test'; import assert from 'node:assert/strict';
const c = await import('../public/calendar.js');
const at = (s) => new Date(s).getTime(), hm = (d) => d.getHours() * 60 + d.getMinutes();
test('gematria', () => { for (const [n, s] of [[1, "א'"], [15, 'ט"ו'], [16, 'ט"ז'], [24, 'כ"ד'], [30, "ל'"], [5787, 'תשפ"ז'], [5784, 'תשפ"ד']]) assert.equal(c.gematria(n), s); });
test('known Hebrew dates', () => {
  assert.equal(c.hebText(new Date(2023, 9, 7)), 'כ"ב תשרי'); assert.equal(c.hebText(new Date(2024, 3, 23)), 'ט"ו ניסן');
  assert.equal(c.hebText(new Date(2024, 1, 20)), "י\"א אדר א'"); assert.equal(c.hebText(new Date(2025, 2, 14), true), 'י"ד אדר תשפ"ה');
});
test('sunset in Jerusalem within 5 minutes of published times', () => {
  for (const [d, m] of [[new Date(2024, 5, 21), 19 * 60 + 48], [new Date(2024, 11, 21), 16 * 60 + 39], [new Date(2024, 2, 20), 17 * 60 + 51]]) assert.ok(Math.abs(hm(c.sunset(d)) - m) <= 5, `${d} ${c.sunset(d)}`);
});
test('after sunset it is the next Hebrew day', () => { assert.equal(c.hebMoment(at('2024-04-22T21:00')), 'אור לט"ו ניסן'); assert.equal(c.hebMoment(at('2024-04-22T10:00')), 'י"ד ניסן'); });
test('Shabbat and Yom Tov', () => {
  assert.equal(c.restUntil(at('2027-01-01T12:00')), null); assert.ok(c.restUntil(at('2027-01-01T17:30')));
  const end = c.restUntil(at('2027-01-02T10:00')); assert.equal(end.getDay(), 6); assert.equal(c.restUntil(end.getTime() + 1000), null);
  // Rosh Hashana 5785: Thursday, Friday and then Shabbat; all one stretch
  const rh = c.restUntil(at('2024-10-02T20:00')); assert.equal(rh.getDate(), 5); assert.equal(c.restUntil(at('2024-10-03T18:20')).getDate(), 5);
  assert.equal(c.restUntil(at('2024-10-05T12:00')).getDate(), 5); assert.ok(c.restUntil(at('2024-10-12T12:00')));
});
test('Chabad days', () => {
  const [a] = c.nextChabadDays(at('2026-12-29T11:00')); assert.equal(a.name, 'כ"ד טבת'); assert.equal(c.hebText(a.date), 'כ"ד טבת');
  assert.equal(c.nextChabadDays(at('2024-01-20T11:00'))[0].name, "י' שבט");
  assert.equal(c.hebText(c.nextChabadDays(at('2024-02-10T11:00'), 1)[0].date).slice(-2), "ב'");
  const y = c.nextChabadDays(at('2026-12-29T11:00'), 24); assert.equal(new Set(y.map((x) => x.name)).size, 24);
});
test('weekly events roll forward and keep their hour across the clock change', () => {
  const e = { weekly: true, start: at('2026-03-19T20:00'), end: at('2026-03-19T21:00') };
  const n = new Date(c.occurrence(e, at('2026-06-01T10:00'))); assert.equal(n.getDay(), 4); assert.equal(n.getHours(), 20); assert.ok(n > at('2026-06-01T10:00') && n < at('2026-06-08T10:00'));
  assert.equal(c.occurrence(e, at('2026-03-19T20:30')), e.start);
});
