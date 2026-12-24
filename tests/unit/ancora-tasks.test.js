const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const tasksModule = require('../../js/ancora-tasks.js');

function createTasks(state, selectedDate = '2026-12-11') {
  return tasksModule.createTasks({
    getState: () => state,
    getSelectedDate: () => selectedDate,
    getReviewPeriod: () => '90',
    isoToday: () => '2026-12-11',
    safeDate: core.safeDate,
    isoDateKey: core.isoDateKey,
    weekDates: core.weekDates,
    stamp: () => '2026-12-11T12:00:00.000Z',
    dayIsScheduled: (task, date) => (task.weekdays || []).includes(core.safeDate(date).getDay()),
    monthWeekMatches: core.monthWeekMatches,
    postponedDestinationInfo: () => null,
    TASK_FREQUENCY_LABELS: { weekly: 'Semanal', biweekly: 'Quinzenal', monthly: 'Mensal' },
    MONTHLY_TASK_FREQUENCIES: ['monthly', 'bimonthly', 'quarterly', 'semiannual', 'annual'],
    TASK_FREQUENCY_MONTHS: { monthly: 1, bimonthly: 2, quarterly: 3, semiannual: 6, annual: 12 },
  });
}

function baseState(extra = {}) {
  return {
    tasks: [],
    taskHistory: {},
    history: {},
    ...extra,
  };
}

test('taskIsScheduled respeita frequência semanal e mensal', () => {
  const state = baseState();
  const tasks = createTasks(state);
  const weekly = { id: 'w', frequency: 'weekly', weekdays: [5], startDate: '2026-01-01' };
  const monthly = { id: 'm', frequency: 'monthly', weekdays: [5], startDate: '2026-01-15', monthWeek: 2 };
  assert.equal(tasks.taskIsScheduled(weekly, '2026-12-11'), true);
  assert.equal(tasks.taskIsScheduled(monthly, '2026-12-11'), true);
  assert.equal(tasks.taskIsScheduled(monthly, '2026-12-12'), false);
});

test('consulta não aparece em dias passados', () => {
  const state = baseState({ tasks: [{ id: 'c', consultation: true }] });
  const tasks = createTasks(state);
  assert.equal(tasks.taskIsVisibleOnDay({ id: 'c', taskId: 'c' }, '2026-12-10'), false);
  assert.equal(tasks.taskIsVisibleOnDay({ id: 'c', taskId: 'c' }, '2026-12-11'), true);
});

test('ensureTaskDay cria snapshot e reconcilia tarefas do dia', () => {
  const state = baseState({ tasks: [{ id: 'w', name: 'Semanal', frequency: 'weekly', weekdays: [5], startDate: '2026-01-01', items: [{ id: 'i1', label: 'Passo' }] }] });
  const tasks = createTasks(state);
  const day = tasks.ensureTaskDay('2026-12-11');
  assert.equal(day.tasks.w.name, 'Semanal');
  assert.equal(day.tasks.w.items[0].label, 'Passo');
});

test('taskOccurrenceStatus distingue concluída, pendente e bloco', () => {
  const tasks = createTasks(baseState());
  assert.equal(tasks.taskOccurrenceStatus({ done: true }), 'completed');
  assert.equal(tasks.taskOccurrenceStatus({ done: false }), 'open');
  assert.equal(tasks.taskOccurrenceStatus({ done: false, kind: 'block', blockStatus: 'partial' }), 'completed');
  assert.equal(tasks.taskOccurrenceStatus({ done: false, kind: 'block', blockStatus: 'not-realized' }), 'not-realized');
});

test('taskPostponementHistory usa o histórico do dia de origem', () => {
  const state = baseState({
    taskHistory: {
      '2026-12-10': { tasks: { t1: { taskId: 't1', postponedTo: '2026-12-11' } } },
      '2026-12-11': { tasks: { t1: { taskId: 't1' } } },
    },
  });
  const tasks = createTasks(state);
  tasks.resetPostponedOriginsCache();
  const history = tasks.taskPostponementHistory({ taskId: 't1' }, '2026-12-11');
  assert.deepEqual(history, [{ from: '2026-12-10', to: '2026-12-11', at: '' }]);
});

test('overdueTaskOccurrences encontra ocorrências abertas de semanas anteriores', () => {
  const state = baseState({
    tasks: [{ id: 'w', name: 'Semanal', frequency: 'weekly', weekdays: [5], startDate: '2026-12-01' }],
    taskHistory: {
      '2026-12-04': { tasks: { w: { taskId: 'w', name: 'Semanal', frequency: 'weekly', weekdays: [5], done: false, doneTouched: false } } },
    },
  });
  const tasks = createTasks(state);
  const occurrences = tasks.overdueTaskOccurrences('2026-12-11');
  assert.equal(occurrences.length, 1);
  assert.equal(occurrences[0].date, '2026-12-04');
});

test('overdueTaskOccurrencesInMonth ignora tarefas com frequência semanal', () => {
  const weekly = { id: 'w', name: 'Semanal', frequency: 'weekly', weekdays: [5], startDate: '2026-12-01' };
  const monthly = { id: 'm', name: 'Mensal', frequency: 'monthly', weekdays: [5], monthWeek: 2, startDate: '2026-12-01' };
  const state = baseState({
    tasks: [weekly, monthly],
    taskHistory: {
      '2026-12-04': {
        tasks: {
          w: { taskId: 'w', name: 'Semanal', frequency: 'weekly', done: false, doneTouched: false },
          m: { taskId: 'm', name: 'Mensal', frequency: 'monthly', done: false, doneTouched: false },
        },
      },
    },
  });
  const tasks = createTasks(state);
  const occurrences = tasks.overdueTaskOccurrencesInMonth('2026-12-11');
  assert.deepEqual(occurrences.map(item => item.id), ['m']);
});
