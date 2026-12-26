const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const routinesModule = require('../../js/ancora-routines-ui.js');

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    dataset: {},
    style: { setProperty() {} },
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
    insertBefore() {},
  };
}

function setup(state, options = {}) {
  const elements = new Map();
  const $ = (selector, root) => {
    if (root) return root.querySelector(selector);
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const $$ = (selector) => options.$$ ? options.$$(selector) : [];
  let activeRoutineId = null;
  let activeRoutineDate = null;
  const calls = { save: 0, render: 0, planner: 0, weekly: 0, summary: 0, toast: [] };
  const api = routinesModule.createRoutinesUI({
    getState: () => state,
    getSelectedDate: () => '2026-12-13',
    getActiveRoutineId: () => activeRoutineId,
    setActiveRoutineId: value => { activeRoutineId = value; },
    getActiveRoutineDate: () => activeRoutineDate,
    setActiveRoutineDate: value => { activeRoutineDate = value; },
    openManageRoutines: options.openManageRoutines || new Set(),
    $,
    $$,
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    safeDate: core.safeDate,
    WEEKDAYS: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    ensureDay: date => state.days?.[date] || { routines: {}, finalized: false },
    reconcileDay: () => {},
    dayStatus: () => ({ past: false, routinePending: false, taskPending: false }),
    renderDayStatus: () => {},
    render: () => { calls.render++; },
    renderPlanner: () => { calls.planner++; },
    renderWeekly: () => { calls.weekly++; },
    renderSummary: () => { calls.summary++; },
    saveLocal: () => { calls.save++; },
    toast: message => { calls.toast.push(message); },
    confirm: () => true,
    refreshColorPalettes: () => {},
  });
  return { api, $, calls, getActive: () => activeRoutineId };
}

function baseState(extra = {}) {
  return { routines: [], history: {}, days: {}, ...extra };
}

test('buildWeekdayOptions monta os dias da semana', () => {
  const { api, $ } = setup(baseState());
  api.buildWeekdayOptions([1, 3], '#weekday-options');
  assert.match($('#weekday-options').innerHTML, /value="1"/);
  assert.match($('#weekday-options').innerHTML, /value="3"/);
  assert.match($('#weekday-options').innerHTML, /Seg/);
});

test('renderDay monta os cartões do dia', () => {
  const state = baseState({
    days: {
      '2026-12-13': {
        routines: {
          r1: { routineId: 'r1', name: 'Rotina', icon: '☀', color: '#d98ba8', scheduledTime: '07:00', items: [{ done: true }, { done: false }] },
        },
        finalized: false,
      },
    },
  });
  const { api, $ } = setup(state);
  api.renderDay();
  assert.match($('#routine-list').innerHTML, /Rotina/);
  assert.match($('#routine-list').innerHTML, /1 de 2 passos/);
});

test('renderManage lista as rotinas cadastradas', () => {
  const state = baseState({
    routines: [{ id: 'r1', name: 'Rotina', icon: '☀', color: '#d98ba8', deleted: false, weekdays: [0, 1, 2, 3, 4, 5, 6], items: [{ label: 'Passo' }] }],
  });
  const { api, $ } = setup(state);
  api.renderManage();
  assert.match($('#manage-list').innerHTML, /Rotina/);
  assert.match($('#manage-list').innerHTML, /Passo/);
});

test('renderHistory lista os dias registrados', () => {
  const state = baseState({
    history: { '2026-12-12': { routines: { r1: { items: [{ done: true }] } }, finalized: true } },
  });
  const { api, $ } = setup(state);
  api.renderHistory();
  assert.match($('#history-list').innerHTML, /2026-12-12/);
});

test('renderFocusRoutine preenche o diálogo', () => {
  const state = baseState({
    days: {
      '2026-12-13': {
        routines: { r1: { routineId: 'r1', name: 'Rotina', icon: '☀', color: '#d98ba8', description: 'Descrição', items: [{ id: 's1', label: 'Passo', done: false }] } },
        finalized: false,
      },
    },
  });
  const { api, $, getActive } = setup(state);
  api.openFocusRoutine('r1');
  assert.equal(getActive(), 'r1');
  assert.match($('#focus-routine-name').textContent, /Rotina/);
  assert.match($('#focus-steps').innerHTML, /Passo/);
});

test('saveRoutine cria uma rotina', () => {
  const state = baseState();
  const rows = [{ dataset: { itemId: 's1' }, querySelector: selector => selector === '.item-name-input' ? { value: 'Passo' } : { value: '' } }];
  const checked = [{ value: '1' }, { value: '2' }];
  const { api, $, calls } = setup(state, { $$: selector => selector.includes('item-editor-row') ? rows : selector.includes('input:checked') ? checked : [] });
  $('#routine-id').value = '';
  $('#routine-name').value = 'Rotina nova';
  $('#routine-description').value = '';
  $('#routine-icon').value = '☀';
  $('#routine-color').value = '#d98ba8';
  $('#routine-time').value = '07:00';
  $('#routine-duration').value = '30';
  $('#routine-start').value = '';
  $('#routine-end').value = '';
  api.saveRoutine({ preventDefault() {} });
  assert.equal(state.routines.length, 1);
  assert.equal(state.routines[0].name, 'Rotina nova');
  assert.equal(calls.save, 1);
});

test('deleteRoutine marca como excluída', () => {
  const state = baseState({ routines: [{ id: 'r1', name: 'Rotina', deleted: false }] });
  const { api, $, calls } = setup(state);
  $('#routine-id').value = 'r1';
  api.deleteRoutine();
  assert.equal(state.routines[0].deleted, true);
  assert.equal(calls.save, 1);
});

test('removeRoutineFromDay remove a rotina somente da data informada', () => {
  const day = { routines: { r1: { routineId: 'r1', name: 'Rotina', items: [] } }, excludedRoutines: {}, finalized: false };
  const state = baseState({ days: { '2026-12-14': day } });
  const { api, calls } = setup(state);
  api.removeRoutineFromDay('r1', '2026-12-14');
  assert.equal(day.routines.r1, undefined);
  assert.equal(typeof day.excludedRoutines.r1, 'string');
  assert.equal(calls.save, 1);
  assert.equal(calls.toast.at(-1), 'Rotina removida apenas deste dia.');
});

test('removeRoutineFromDay bloqueia dia concluído', () => {
  const day = { routines: { r1: { routineId: 'r1', name: 'Rotina', items: [] } }, excludedRoutines: {}, finalized: true };
  const state = baseState({ days: { '2026-12-13': day } });
  const { api, calls } = setup(state);
  api.removeRoutineFromDay('r1');
  assert.ok(day.routines.r1);
  assert.deepEqual(day.excludedRoutines, {});
  assert.equal(calls.save, 0);
  assert.equal(calls.toast.at(-1), 'Este dia já foi concluído e não pode mais ser alterado.');
});

test('renderFocusRoutine oculta remoção em dia concluído', () => {
  const state = baseState({
    days: {
      '2026-12-13': {
        routines: { r1: { routineId: 'r1', name: 'Rotina', icon: '↻', color: '#d98ba8', items: [] } },
        excludedRoutines: {},
        finalized: true,
      },
    },
  });
  const { api, $ } = setup(state);
  api.openFocusRoutine('r1');
  assert.equal($('#routine-focus-remove-day').classList.contains('hidden'), true);
});
