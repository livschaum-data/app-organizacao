const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const actionsModule = require('../../js/ancora-actions-actions.js');

function createActions(state) {
  let selectedMonth = '2026-12';
  let selectedWeek = '2026-12-11';
  let activeId = '';
  let focusRendered = 0;
  const calls = { saves: 0, toast: [] };
  const $ = () => ({
    open: false,
    value: '',
    style: {},
    classList: { toggle() {} },
    showModal() {},
    scrollLeft: 0,
  });
  const actions = actionsModule.createActionsActions({
    getState: () => state,
    getSelectedActionMonth: () => selectedMonth,
    setSelectedActionMonth: value => { selectedMonth = value; },
    getSelectedActionWeekDate: () => selectedWeek,
    setSelectedActionWeekDate: value => { selectedWeek = value; },
    setActiveActionId: value => { activeId = value; },
    $,
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    fmtDate: value => String(value),
    monthWeekNumber: core.monthWeekNumber,
    monthWeekMatches: core.monthWeekMatches,
    monthWeekLabel: core.monthWeekLabel,
    actionMonth: action => action.schedule === 'date' ? (action.scheduledDate || '').slice(0, 7) : action.scheduledMonth || '',
    openLeisureFocus: () => {},
    openActionDialog: () => {},
    renderActionFocus: () => { focusRendered++; },
    toggleLeisureDone: () => {},
    syncLeisureSeriesCompletion: () => {},
    pushActionHistory: (action, label) => {
      if (!Array.isArray(action.history)) action.history = [];
      action.history.push({ label });
    },
    saveLocal: () => { calls.saves++; },
    renderActions: () => {},
    renderStudies: () => {},
    renderLeisure: () => {},
    renderPlanner: () => {},
    toast: message => { calls.toast.push(message); },
  });
  return { actions, calls, getActiveId: () => activeId, getFocusRendered: () => focusRendered, getSelectedMonth: () => selectedMonth };
}

function baseState(extra = {}) {
  return { actions: [], ...extra };
}

test('toggleAction conclui e reabre uma ação', () => {
  const state = baseState({ actions: [{ id: 'a1', title: 'Ação', completed: false, deleted: false }] });
  const { actions, calls } = createActions(state);
  actions.toggleAction('a1');
  assert.equal(state.actions[0].completed, true);
  assert.equal(state.actions[0].completedAt, '2026-12-13');
  assert.equal(calls.saves, 1);
  actions.toggleAction('a1');
  assert.equal(state.actions[0].completed, false);
  assert.equal(state.actions[0].completedAt, '');
});

test('moveActionToMonth preserva o dia do agendamento', () => {
  const state = baseState({ actions: [{ id: 'a1', title: 'Ação', schedule: 'date', scheduledDate: '2026-12-05', deleted: false }] });
  const { actions, getSelectedMonth } = createActions(state);
  actions.moveActionToMonth('a1', '2027-01');
  assert.equal(state.actions[0].scheduledDate, '2027-01-05');
  assert.equal(getSelectedMonth(), '2027-01');
});

test('moveActionToWeekDate atualiza data e mês selecionado', () => {
  const state = baseState({ actions: [{ id: 'a1', title: 'Ação', schedule: 'month', scheduledMonth: '2026-12', deleted: false }] });
  const { actions, getSelectedMonth } = createActions(state);
  actions.moveActionToWeekDate('a1', '2027-02-10');
  assert.equal(state.actions[0].schedule, 'date');
  assert.equal(state.actions[0].scheduledDate, '2027-02-10');
  assert.equal(getSelectedMonth(), '2027-02');
});

test('scheduleActionItem tira a ação do backlog', () => {
  const state = baseState({ actions: [{ id: 'a1', title: 'Ação', backlog: true, deleted: false }] });
  const { actions, getSelectedMonth } = createActions(state);
  actions.scheduleActionItem('a1');
  assert.equal(state.actions[0].backlog, false);
  assert.equal(state.actions[0].schedule, 'month');
  assert.equal(state.actions[0].scheduledMonth, '2026-12');
  assert.equal(getSelectedMonth(), '2026-12');
});

test('openActionFocus ativa a ação e renderiza o foco', () => {
  const state = baseState({ actions: [{ id: 'a1', title: 'Ação', deleted: false }] });
  const { actions, getActiveId, getFocusRendered } = createActions(state);
  actions.openActionFocus('a1');
  assert.equal(getActiveId(), 'a1');
  assert.equal(getFocusRendered(), 1);
});
