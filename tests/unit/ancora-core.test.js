const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');

test('monthWeekPeriod segue a regra da quinta-feira', () => {
  assert.deepEqual(core.monthWeekPeriod('2026-11-30'), { week: 1, monthKey: '2026-12' });
  assert.deepEqual(core.monthWeekPeriod('2026-12-06'), { week: 1, monthKey: '2026-12' });
  assert.deepEqual(core.monthWeekPeriod('2026-10-26'), { week: 5, monthKey: '2026-10' });
  assert.deepEqual(core.monthWeekPeriod('2026-11-01'), { week: 5, monthKey: '2026-10' });
});

test('monthWeekRange devolve segunda a domingo', () => {
  const [start, end] = core.monthWeekRange('2026-12', 1);
  assert.equal(core.isoDateKey(start), '2026-11-30');
  assert.equal(core.isoDateKey(end), '2026-12-06');
});

test('monthWeekRange trata a última semana como os últimos sete dias', () => {
  const [start, end] = core.monthWeekRange('2026-12', 6);
  assert.equal(core.isoDateKey(start), '2026-12-25');
  assert.equal(core.isoDateKey(end), '2026-12-31');
});

test('weekDates começa na segunda-feira', () => {
  assert.deepEqual(core.weekDates('2026-12-02'), [
    '2026-11-30',
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
    '2026-12-06',
  ]);
});

test('monthWeekMatches aceita a última semana', () => {
  assert.equal(core.monthWeekMatches(6, '2026-12-31'), true);
  assert.equal(core.monthWeekMatches(6, '2026-12-24'), false);
});

test('monthlyWeeksFor inclui a última semana uma única vez', () => {
  const weeks = core.monthlyWeeksFor('2026-12');
  assert.equal(weeks.at(-1), 6);
  assert.equal(new Set(weeks).size, weeks.length);
});

test('dateKeyOffset atravessa mês e ano', () => {
  assert.equal(core.dateKeyOffset('2026-12-31', 1), '2027-01-01');
  assert.equal(core.dateKeyOffset('2026-03-01', -1), '2026-02-28');
});

test('escapeHTML escapa os cinco caracteres perigosos', () => {
  assert.equal(core.escapeHTML(`<a href="x">'&'</a>`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;');
});
