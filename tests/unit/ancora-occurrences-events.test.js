const test = require('node:test');
const assert = require('node:assert/strict');
const occurrencesEvents = require('../../js/ancora-occurrences-events.js');

function fakeElement(dataset = {}) {
  return {
    value: '',
    dataset,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {},
    setAttribute() {},
  };
}

function setup() {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const tabs = [fakeElement({ occurrenceView: 'week' }), fakeElement({ occurrenceView: 'monthly' })];
  const $$ = selector => selector === '.occurrence-tab' ? tabs : [];
  const calls = { occurrenceView: null, renders: 0 };
  occurrencesEvents.bindOccurrencesEvents({
    getOccurrenceView: () => 'annual',
    setOccurrenceView: value => { calls.occurrenceView = value; },
    getSelectedOccurrenceWeekDate: () => '2026-12-13',
    setSelectedOccurrenceWeekDate() {},
    getSelectedOccurrenceMonth: () => '2026-12',
    setSelectedOccurrenceMonth() {},
    getOccurrenceListSort: () => ({ key: 'schedule', dir: 'asc' }),
    setOccurrenceListSort() {},
    getActiveOccurrenceId: () => null,
    setActiveOccurrenceId() {},
    getActiveOccurrenceDate: () => '',
    setActiveOccurrenceDate() {},
    getActiveOccurrenceKey: () => '',
    setActiveOccurrenceKey() {},
    getCurrentSection: () => 'occurrences',
    getState: () => ({ occurrences: [] }),
    $,
    $$,
    document: { addEventListener() {} },
    isoToday: () => '2026-12-13',
    safeDate: value => new Date(value),
    renderOccurrences: () => { calls.renders += 1; },
    clearMultiSelect() {},
    setMultiSelectValues() {},
    updateOccurrenceForm() {},
    openOccurrenceDialog() {},
    saveOccurrence() {},
    deleteOccurrence() {},
    moveOccurrenceToDate() {},
    openOccurrenceFocus() {},
    openOccurrenceFocusFromElement() {},
    occurrenceInstanceToggle() {},
    occurrenceFocusKey() { return ''; },
    renderOccurrenceFocus() {},
    renderMonthly() {},
    renderWeekly() {},
  });
  return { calls, tabs };
}

test('bindOccurrencesEvents troca a visão de acontecimentos ao clicar na aba', () => {
  const { calls, tabs } = setup();
  tabs[1].onclick();
  assert.equal(calls.occurrenceView, 'monthly');
  assert.ok(calls.renders > 0);
});
