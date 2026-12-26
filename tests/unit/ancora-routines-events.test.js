const test = require('node:test');
const assert = require('node:assert/strict');
const routinesEvents = require('../../js/ancora-routines-events.js');

function fakeElement(dataset = {}) {
  return {
    dataset,
    value: '',
    onclick: null,
    listeners: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    setAttribute() {},
  };
}

function setup(options = {}) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const calls = { opened: [], dialogs: [], removed: [] };
  routinesEvents.bindRoutinesEvents({
    getActiveRoutineId: () => options.activeRoutineId ?? null,
    setActiveRoutineId() {},
    getActiveRoutineDate: () => options.activeRoutineDate ?? null,
    setActiveRoutineDate() {},
    getSelectedDate: () => options.selectedDate || '2026-12-13',
    getCurrentSection: () => 'routines',
    openManageRoutines: new Set(),
    $,
    $$: () => [],
    removeRoutineFromDay: (id, date) => { calls.removed.push({ id, date }); },
    openFocusRoutine: id => { calls.opened.push(id); },
    mutateDay() {},
    stamp: () => '2026-12-13T12:00:00.000Z',
    openRoutineDialog(id) { calls.dialogs.push(id ?? null); },
    saveRoutine() {}, addItemEditor() {}, deleteRoutine() {}, updateItemOrderButtons() {},
    finishRoutineDay() {}, finishTaskDay() {}, exportCSV() {},
    setSelectedDate() {}, setSection() {}, setView() {}, renderRegistries() {},
  });
  return { calls, elements };
}

test('bindRoutinesEvents abre o diálogo de nova rotina', () => {
  const { calls, elements } = setup();
  elements.get('#add-routine').onclick();
  assert.deepEqual(calls.dialogs, [null]);
});

test('bindRoutinesEvents abre o foco de uma rotina da lista', () => {
  const { calls, elements } = setup();
  const target = { closest: selector => selector === '[data-open-routine]' ? { dataset: { openRoutine: 'routine-1' } } : null };
  elements.get('#routine-list').listeners.click({ target });
  assert.deepEqual(calls.opened, ['routine-1']);
});

test('bindRoutinesEvents remove a rotina do dia exibido no foco', () => {
  const { calls, elements } = setup({ activeRoutineId: 'routine-1', activeRoutineDate: '2026-12-14', selectedDate: '2026-12-13' });
  elements.get('#routine-focus-remove-day').onclick();
  assert.deepEqual(calls.removed, [{ id: 'routine-1', date: '2026-12-14' }]);
});
