const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const occurrencesModule = require('../../js/ancora-occurrences.js');
const actionsModule = require('../../js/ancora-occurrences-actions.js');

function fakeElement() {
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    checked: false,
    classList: { toggle() {} },
    reset() {},
    showModal() {},
  };
}

function createActions(state) {
  const elements = new Map();
  let selectedMonth = '2026-12';
  const calls = { save: 0, occurrences: 0, planner: 0, weekly: 0, toast: [] };
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const domain = occurrencesModule.createOccurrences({
    getState: () => state,
    getSelectedDate: () => '2026-12-11',
    getSelectedOccurrenceMonth: () => selectedMonth,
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
  const actions = actionsModule.createOccurrencesActions({
    getState: () => state,
    getSelectedDate: () => '2026-12-11',
    getSelectedOccurrenceMonth: () => selectedMonth,
    setSelectedOccurrenceMonth: value => { selectedMonth = value; },
    getOccurrenceDragDate: () => '',
    $,
    $$: () => [],
    isoToday: () => '2026-12-11',
    stamp: () => '2026-12-11T12:00:00.000Z',
    uid: () => 'new-id',
    WEEKDAYS: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    MONTH_WEEK_OPTIONS: [1, 2, 3, 4, 5, 6],
    monthWeekLabel: week => `Semana ${week}`,
    occurrenceAfterCompletionDue: () => '',
    occurrenceCompletedKeys: item => item.completedDates || [],
    occurrenceCycleStart: domain.occurrenceCycleStart,
    occurrenceCycleInstance: domain.occurrenceCycleInstance,
    occurrenceCycleDefaultRange: domain.occurrenceCycleDefaultRange,
    saveLocal: () => { calls.save++; },
    renderOccurrences: () => { calls.occurrences++; },
    renderPlanner: () => { calls.planner++; },
    renderWeekly: () => { calls.weekly++; },
    toast: message => { calls.toast.push(message); },
    refreshColorPalettes: () => {},
  });
  return { actions, elements, calls, getSelectedMonth: () => selectedMonth };
}

test('moveOccurrenceToDate move um agendamento único e atualiza o mês', () => {
  const state = { occurrences: [{ id: 'o1', title: 'Lembrete', schedule: 'date', scheduledDate: '2026-12-01', deleted: false }] };
  const { actions, calls, getSelectedMonth } = createActions(state);
  actions.moveOccurrenceToDate('o1', '2026-12-10');
  assert.equal(state.occurrences[0].scheduledDate, '2026-12-10');
  assert.equal(getSelectedMonth(), '2026-12');
  assert.equal(calls.save, 1);
  assert.equal(calls.occurrences, 1);
});

test('buildOccurrenceOptions marca dias e semanas selecionados', () => {
  const state = { occurrences: [] };
  const { actions, elements } = createActions(state);
  actions.buildOccurrenceOptions({ weekdays: [1], monthWeeks: [2] });
  assert.match(elements.get('#occurrence-weekday-options').innerHTML, /value="1" checked/);
  assert.match(elements.get('#occurrence-month-week-options').innerHTML, /value="2" checked/);
});

test('occurrenceInstanceToggle conclui e reabre uma ocorrência', () => {
  const state = { occurrences: [{ id: 'o1', type: 'reminder', schedule: 'date', scheduledDate: '2026-12-11', deleted: false }] };
  const { actions, calls } = createActions(state);
  actions.occurrenceInstanceToggle('o1', '2026-12-11');
  assert.deepEqual(state.occurrences[0].completedDates, ['2026-12-11']);
  assert.equal(calls.toast.at(-1), 'Acontecimento concluído.');
  actions.occurrenceInstanceToggle('o1', '2026-12-11');
  assert.deepEqual(state.occurrences[0].completedDates, []);
  assert.equal(calls.toast.at(-1), 'Acontecimento reaberto.');
});

function cycleState(extra = {}) {
  return {
    occurrences: [{
      id: 'c1', title: 'Ciclo', type: 'cycle', schedule: 'recurrence', recurrenceMode: 'every-week',
      scheduledDate: '2026-12-07', scheduledEndDate: '2026-12-09', weekdays: [1],
      startDate: '2026-12-07', endDate: '2026-12-31', dateExceptions: [], completedDates: [], deleted: false,
      ...extra,
    }],
  };
}

test('setOccurrenceCycleDates salva e restaura as datas de uma ocorrência do ciclo', () => {
  const state = cycleState();
  const { actions, calls } = createActions(state);
  assert.equal(actions.setOccurrenceCycleDates('c1', '2026-12-07', '2026-12-08', '2026-12-12'), true);
  assert.deepEqual(state.occurrences[0].dateExceptions, [{ from: '2026-12-07', to: '2026-12-08', end: '2026-12-12' }]);
  assert.equal(calls.toast.at(-1), 'Datas desta ocorrência ajustadas.');
  assert.equal(actions.setOccurrenceCycleDates('c1', '2026-12-07', '2026-12-12', '2026-12-08'), false);
  assert.equal(actions.setOccurrenceCycleDates('c1', '2026-12-07', '2026-12-07', '2026-12-09'), true);
  assert.deepEqual(state.occurrences[0].dateExceptions, []);
  assert.equal(calls.toast.at(-1), 'Datas padrão desta ocorrência restauradas.');
});

test('resetOccurrenceCycleDates remove a exceção da ocorrência', () => {
  const state = cycleState({ dateExceptions: [{ from: '2026-12-07', to: '2026-12-08', end: '2026-12-12' }] });
  const { actions } = createActions(state);
  assert.equal(actions.resetOccurrenceCycleDates('c1', '2026-12-07'), true);
  assert.deepEqual(state.occurrences[0].dateExceptions, []);
});

test('moveOccurrenceToDate movimenta apenas a ocorrência do ciclo e preserva a duração', () => {
  const state = cycleState();
  const { actions, calls, getSelectedMonth } = createActions(state);
  actions.moveOccurrenceToDate('c1', '2026-12-09', '2026-12-07');
  assert.deepEqual(state.occurrences[0].dateExceptions, [{ from: '2026-12-07', to: '2026-12-09', end: '2026-12-11' }]);
  assert.equal(getSelectedMonth(), '2026-12');
  assert.equal(calls.toast.at(-1), 'Datas desta ocorrência ajustadas.');
  assert.equal(calls.occurrences, 1);
});
