const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const recurrenceModule = require('../../js/ancora-recurrence.js');

const recurrence = recurrenceModule.createRecurrence({
  safeDate: core.safeDate,
  isoToday: () => '2026-12-11',
  monthWeekRange: core.monthWeekRange,
  TASK_FREQUENCY_MONTHS: { monthly: 1, bimonthly: 2, quarterly: 3, semiannual: 6, annual: 12 },
  MONTHLY_TASK_FREQUENCIES: ['monthly', 'bimonthly', 'quarterly', 'semiannual', 'annual'],
  taskIsHabit: task => /hábito/i.test(String(task?.type || '')),
});

test('recorrência diária gera uma data por dia', () => {
  const dates = recurrence.projectTaskScheduleDates(
    { frequency: 'daily', startDate: '2026-12-01' },
    '2026-12-01',
    '2026-12-05'
  );
  assert.deepEqual(dates, ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
});

test('recorrência semanal respeita os dias da semana', () => {
  const dates = recurrence.projectTaskScheduleDates(
    { frequency: 'weekly', startDate: '2026-12-01', weekdays: [2, 4] },
    '2026-12-01',
    '2026-12-10'
  );
  assert.deepEqual(dates, ['2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10']);
});

test('recorrência mensal usa o dia da âncora', () => {
  const dates = recurrence.projectTaskScheduleDates(
    { frequency: 'monthly', startDate: '2026-01-15' },
    '2026-01-01',
    '2026-03-31'
  );
  assert.deepEqual(dates, ['2026-01-15', '2026-02-15', '2026-03-15']);
});

test('próxima ocorrência mensal avança a partir da última', () => {
  const next = recurrence.projectTaskNextDate({
    frequency: 'monthly',
    endDate: '2027-12-31',
    occurrences: [{ date: '2026-11-05', expectedDate: '2026-11-05' }],
  }, '2026-11-20');
  assert.equal(next, '2026-12-05');
});
