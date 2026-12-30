/* 執行：node --test */
const test = require('node:test'), assert = require('node:assert'), R = require('../remind.js');
const at = s => Date.parse(s + '+08:00'), un = s => s.replace(/\r\n /g, '');
test('時間還沒到：從今天開始，每天重複，準時響', () => {
  const s = un(R.ics('kid', '19:00', at('2026-12-30T15:00:00')));
  for (const l of ['DTSTART;TZID=Asia/Taipei:20261230T190000', 'DTEND;TZID=Asia/Taipei:20261230T191500', 'RRULE:FREQ=DAILY', 'TRIGGER:PT0M']) assert.ok(s.includes(l + '\r\n'), l);
});
test('時間已過：從明天開始，跨年正確', () => assert.match(R.ics('parent', '20:30', at('2026-12-31T20:30:00')), /DTSTART;TZID=Asia\/Taipei:20270101T203000/));
test('台北凌晨（UTC 還在前一天）日期正確', () => assert.match(R.ics('kid', '19:00', at('2026-12-31T00:30:00')), /:20261231T190000/));
test('接近午夜的行程會跨到隔天', () => assert.match(R.ics('kid', '23:50', at('2026-12-30T12:00:00')), /DTEND;TZID=Asia\/Taipei:20261231T000500/));
test('每行最多 75 位元組，中文沒有被切壞', () => {
  for (const w of ['kid', 'parent']) { const s = R.ics(w, '19:00'); s.split('\r\n').forEach(l => assert.ok(Buffer.byteLength(l) <= 75, l)); assert.ok(!s.includes('\ufffd')); assert.ok(un(s).includes(R.CFG[w].title)) }
});
test('Google 日曆連結帶對時間、時區、每天重複', () => {
  const q = new URL(R.gcal('parent', '20:30', at('2026-12-30T15:00:00'))).searchParams;
  assert.equal(q.get('dates'), '20261230T203000/20261230T204500'); assert.equal(q.get('ctz'), 'Asia/Taipei'); assert.equal(q.get('recur'), 'RRULE:FREQ=DAILY');
});
test('不合法的時間會被擋下', () => { for (const t of ['', '24:00', '9:00', '12:60']) assert.throws(() => R.ics('kid', t)) });
