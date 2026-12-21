const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const occurrencesModule = require('../../js/ancora-occurrences.js');

function createOccurrences(state) {
  return occurrencesModule.createOccurrences({
    getState: () => state,
    getSelectedDate: () => '2026-12-11',
    getSelectedOccurrenceMonth: () => '2026-12',
    getReviewPeriod: () => '90',
    safeDate: core.safeDate,
    isoDateKey: core.isoDateKey,
    isoToday: () => '2026-12-11',
    dateKeyOffset: core.dateKeyOffset,
    monthWeekRange: core.monthWeekRange,
    monthWeekMatches: core.monthWeekMatches,
    monthWeekPeriod: core.monthWeekPeriod,
    monthWeekLabel: core.monthWeekLabel,
    fmtDate: value => String(value),
    WEEKDAYS: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  });
}

function baseState(extra = {}) {
  return { occurrences: [], ...extra };
}

test('occurrenceIsScheduled respeita dias da semana', () => {
  const occurrences = createOccurrences(baseState());
  const item = { id: 'o1', type: 'reminder', schedule: 'recurrence', recurrenceMode: 'every-week', startDate: '2026-01-01', weekdays: [5] };
  assert.equal(occurrences.occurrenceIsScheduled(item, '2026-12-11'), true);
  assert.equal(occurrences.occurrenceIsScheduled(item, '2026-12-12'), false);
});

test('occurrenceInstanceKey usa a data para agendamento único', () => {
  const occurrences = createOccurrences(baseState());
  assert.equal(occurrences.occurrenceInstanceKey({ schedule: 'date', scheduledDate: '2026-12-20' }), '2026-12-20');
});

test('occurrenceBirthdayForDate considera os dias de antecedência', () => {
  const occurrences = createOccurrences(baseState());
  const item = { type: 'birthday', scheduledDate: '2026-12-20', leadDays: 3 };
  assert.equal(occurrences.occurrenceBirthdayForDate(item, '2026-12-18'), '2026-12-20');
  assert.equal(occurrences.occurrenceBirthdayForDate(item, '2026-12-16'), '');
});

test('occurrenceStatusKind distingue pendente, concluído e consultivo', () => {
  const occurrences = createOccurrences(baseState());
  assert.equal(occurrences.occurrenceStatusKind({ schedule: 'date', scheduledDate: '2026-12-10' }), 'pending');
  assert.equal(occurrences.occurrenceStatusKind({ schedule: 'date', scheduledDate: '2026-12-10', completedDates: ['2026-12-10'] }), 'completed');
  assert.equal(occurrences.occurrenceStatusKind({ consultative: true }), 'consultative');
});

test('occurrenceOverdueInstances encontra agendamento único vencido', () => {
  const item = { id: 'o1', type: 'reminder', title: 'Lembrete', schedule: 'date', scheduledDate: '2026-12-01' };
  const occurrences = createOccurrences(baseState({ occurrences: [item] }));
  const overdue = occurrences.occurrenceOverdueInstances('2026-12-11');
  assert.equal(overdue.length, 1);
  assert.equal(overdue[0].key, '2026-12-01');
});

test('occurrenceNextDate encontra a próxima recorrência semanal', () => {
  const occurrences = createOccurrences(baseState());
  const item = { type: 'reminder', schedule: 'recurrence', recurrenceMode: 'every-week', startDate: '2026-01-01', weekdays: [5] };
  assert.equal(occurrences.occurrenceNextDate(item), '2026-12-11');
});

test('ciclo aceita datas próprias por ocorrência sem alterar as demais', () => {
  const item = {
    id: 'c1', type: 'cycle', title: 'Ciclo', schedule: 'recurrence', recurrenceMode: 'every-week',
    scheduledDate: '2026-12-07', scheduledEndDate: '2026-12-09', weekdays: [1],
    startDate: '2026-12-07', endDate: '2026-12-31',
    dateExceptions: [{ from: '2026-12-07', to: '2026-12-08', end: '2026-12-12' }],
  };
  const occurrences = createOccurrences(baseState({ occurrences: [item] }));
  assert.equal(occurrences.occurrenceIsScheduled(item, '2026-12-07'), false);
  assert.equal(occurrences.occurrenceIsScheduled(item, '2026-12-08'), true);
  assert.equal(occurrences.occurrenceIsScheduled(item, '2026-12-12'), true);
  assert.equal(occurrences.occurrenceIsScheduled(item, '2026-12-13'), false);
  assert.equal(occurrences.occurrenceIsScheduled(item, '2026-12-14'), true);
  assert.equal(occurrences.occurrenceCycleStart(item, '2026-12-10'), '2026-12-07');
  assert.equal(occurrences.occurrenceInstanceKey(item, '2026-12-10'), '2026-12-07');
  assert.deepEqual(occurrences.occurrenceCycleInstancesInRange(item, '2026-12-07', '2026-12-13'), [
    { key: '2026-12-07', start: '2026-12-08', end: '2026-12-12', overridden: true },
  ]);
  assert.equal(occurrences.occurrenceNextDate(item), '2026-12-14');
  assert.equal(occurrences.occurrenceOldestPendingDate(item), '2026-12-08');
});

test('ciclo usa as datas ajustadas em vencidos e revisão', () => {
  const item = {
    id: 'c1', type: 'cycle', title: 'Ciclo', schedule: 'recurrence', recurrenceMode: 'every-week',
    scheduledDate: '2026-12-07', scheduledEndDate: '2026-12-09', weekdays: [1],
    startDate: '2026-12-07', endDate: '2026-12-31',
    dateExceptions: [{ from: '2026-12-07', to: '2026-12-08', end: '2026-12-12' }],
  };
  const occurrences = createOccurrences(baseState({ occurrences: [item] }));
  const overdue = occurrences.occurrenceOverdueInstances('2026-12-11');
  assert.equal(overdue.length, 1);
  assert.equal(overdue[0].key, '2026-12-07');
  assert.equal(overdue[0].date, '2026-12-08');
  const review = occurrences.occurrenceReviewInstances();
  const entry = review.find(instance => instance.key === '2026-12-07');
  assert.equal(entry.date, '2026-12-08');
  assert.equal(entry.endDate, '2026-12-12');
});

test('ciclo mantém a duração em exceção antiga com apenas data de destino', () => {
  const item = {
    id: 'c1', type: 'cycle', title: 'Ciclo', schedule: 'recurrence', recurrenceMode: 'every-week',
    scheduledDate: '2026-12-07', scheduledEndDate: '2026-12-09', weekdays: [1],
    dateExceptions: [{ from: '2026-12-07', to: '2026-12-09' }],
  };
  const occurrences = createOccurrences(baseState({ occurrences: [item] }));
  assert.deepEqual(occurrences.occurrenceCycleInstance(item, '2026-12-07'), {
    key: '2026-12-07', start: '2026-12-09', end: '2026-12-11', overridden: true,
  });
  assert.equal(occurrences.occurrenceIsScheduled(item, '2026-12-07'), false);
  assert.equal(occurrences.occurrenceIsScheduled(item, '2026-12-11'), true);
});
