const test = require('node:test');
const assert = require('node:assert/strict');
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
