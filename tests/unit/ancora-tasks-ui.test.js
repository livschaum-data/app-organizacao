const test = require('node:test');
const assert = require('node:assert/strict');
const tasksUIModule = require('../../js/ancora-tasks-ui.js');

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    checked: false,
    dataset: {},
    classList: {
      toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    reset() {},
    close() {},
    showModal() { this.open = true; },
    focus() {},
    append() {},
  };
}

function setup(state, options = {}) {
  const elements = new Map();
  const $ = (selector, root) => {
    if (root) return root.querySelector(selector);
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const $$ = selector => options.$$ ? options.$$(selector) : [];
  let activeTaskId = null;
  let activeTaskDate = null;
  let originSection = 'planner';
  const calls = { save: 0, render: 0, planner: 0, weekly: 0, monthly: 0, taskWeekly: 0, calendar: 0, summary: 0, focus: 0, toast: [] };
  const api = tasksUIModule.createTasksUI({
    getState: () => state,
    getSelectedDate: () => '2026-12-13',
    getActiveTaskId: () => activeTaskId,
    setActiveTaskId: value => { activeTaskId = value; },
    getActiveTaskDate: () => activeTaskDate,
    setActiveTaskDate: value => { activeTaskDate = value; },
    getTaskFocusOriginSection: () => originSection,
    setTaskFocusOriginSection: value => { originSection = value; },
    getCurrentSection: () => 'tasks',
    $,
    $$,
    isoToday: () => '2026-12-13',
    safeDate: value => new Date(value),
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    WEEKDAYS: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    MONTHLY_TASK_FREQUENCIES: ['monthly', 'bimonthly', 'quarterly', 'semiannual', 'annual'],
    ensureTaskDay: date => state.taskHistory?.[date] || { tasks: {}, excludedTasks: {}, finalized: false },
    reconcileTaskDay: () => {},
    taskIsConsultation: task => task?.consultation === true,
    taskIsVisibleOnDay: () => true,
    taskIsRegistered: task => Boolean(task?.done),
    taskAreaOptions: () => '<option value="casa">Casa</option>',
    buildWeekdayOptions: () => {},
    taskPostponementHistory: () => [],
    renderTaskFocus: () => { calls.focus++; },
    renderTasks: () => { calls.render++; },
    renderTaskReview: () => {},
    renderPlanner: () => { calls.planner++; },
    renderWeekly: () => { calls.weekly++; },
    renderMonthly: () => { calls.monthly++; },
    renderTaskWeekly: () => { calls.taskWeekly++; },
    renderTaskCalendar: () => { calls.calendar++; },
    renderSummary: () => { calls.summary++; },
    saveLocal: () => { calls.save++; },
    toast: message => { calls.toast.push(message); },
    confirm: () => true,
    refreshColorPalettes: () => {},
    csvCell: value => `"${value}"`,
    render: () => { calls.render++; },
  });
  return { api, $, calls, getActive: () => activeTaskId, getOrigin: () => originSection };
}

function baseState(extra = {}) {
  return { tasks: [], taskHistory: {}, areas: [], ...extra };
}

test('updateTaskKind mostra a dica do tipo', () => {
  const { api, $ } = setup(baseState());
  $('#task-kind').value = 'block';
  api.updateTaskKind();
  assert.match($('#task-kind-hint').textContent, /cartão separado/);
});

test('updateTaskFrequency alterna os campos mensais', () => {
  const { api, $ } = setup(baseState());
  $('#task-frequency').value = 'monthly';
  api.updateTaskFrequency();
  assert.equal($('#task-month-week-field').classList.contains('hidden'), false);
  $('#task-frequency').value = 'weekly';
  api.updateTaskFrequency();
  assert.equal($('#task-month-week-field').classList.contains('hidden'), true);
});

test('saveTask cria uma tarefa', () => {
  const state = baseState();
  const rows = [{ dataset: { itemId: 's1' }, querySelector: selector => selector === '.item-name-input' ? { value: 'Passo' } : { value: '' } }];
  const weekdays = [{ value: '1' }, { value: '2' }];
  const { api, $, calls } = setup(state, { $$: selector => selector.includes('item-editor-row') ? rows : selector.includes('input:checked') ? weekdays : [] });
  $('#task-id').value = '';
  $('#task-name').value = 'Tarefa nova';
  $('#task-description').value = '';
  $('#task-icon').value = '✓';
  $('#task-color').value = '#87aaa2';
  $('#task-time').value = '08:00';
  $('#task-duration').value = '30';
  $('#task-frequency').value = 'weekly';
  $('#task-kind').value = 'regular';
  $('#task-area').value = 'casa';
  $('#task-start').value = '';
  $('#task-end').value = '';
  api.saveTask({ preventDefault() {} });
  assert.equal(state.tasks.length, 1);
  assert.equal(state.tasks[0].name, 'Tarefa nova');
  assert.equal(calls.save, 1);
});

test('deleteTask marca como excluída', () => {
  const state = baseState({ tasks: [{ id: 't1', name: 'Tarefa', deleted: false }] });
  const { api, $, calls } = setup(state);
  $('#task-id').value = 't1';
  api.deleteTask();
  assert.equal(state.tasks[0].deleted, true);
  assert.equal(calls.save, 1);
});

test('openTaskFocus ativa a tarefa e a data', () => {
  const state = baseState({
    taskHistory: { '2026-12-13': { tasks: { t1: { id: 't1', name: 'Tarefa', done: false } }, excludedTasks: {}, finalized: false } },
  });
  const { api, $, getActive, getOrigin, calls } = setup(state);
  api.openTaskFocus('t1', '2026-12-13');
  assert.equal(getActive(), 't1');
  assert.equal(getOrigin(), 'tasks');
  assert.equal(calls.focus, 1);
  assert.equal($('#task-focus-dialog').open, true);
});

test('mutateTaskDay atualiza o dia e re-renderiza', () => {
  const state = baseState({
    taskHistory: { '2026-12-13': { tasks: { t1: { id: 't1', done: false } }, excludedTasks: {}, finalized: false } },
  });
  const { api, calls } = setup(state);
  api.mutateTaskDay(day => { day.tasks.t1.done = true; });
  assert.equal(state.taskHistory['2026-12-13'].tasks.t1.done, true);
  assert.equal(calls.save, 1);
  assert.equal(calls.render, 1);
});
