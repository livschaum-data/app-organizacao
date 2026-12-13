const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const screenModule = require('../../js/render/occurrences-screen.js');

function fakeElement() {
  return { value: '', textContent: '', innerHTML: '', classList: { toggle() {} }, setAttribute() {} };
}

test('renderOccurrences delega a visão de lista', () => {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const state = { occurrences: [{ id: 'o1', title: 'Lembrete', deleted: false }] };
  const screen = screenModule.createOccurrencesScreen({
    getState: () => state,
    getSelectedOccurrenceMonth: () => '2026-12',
    getSelectedOccurrenceWeekDate: () => '2026-12-11',
    getOccurrenceView: () => 'list',
    $,
    $$: () => [],
    fmtDate: value => String(value),
    escapeHTML: value => String(value),
    isoToday: () => '2026-12-11',
    multiSelectValues: () => [],
    releaseTopScrolls: () => {},
    setupTopScroll: () => {},
    weeklyHeaders: () => '',
    monthlyWeeksFor: core.monthlyWeeksFor,
    monthWeekRange: core.monthWeekRange,
    monthWeekLabel: core.monthWeekLabel,
    monthWeekNumber: core.monthWeekNumber,
    weekDates: core.weekDates,
    OCCURRENCE_TYPES: { reminder: { label: 'Lembrete', icon: '!' } },
    occurrenceFrequencyKind: () => 'none',
    occurrenceStatusKind: () => 'pending',
    occurrenceMonth: () => '',
    occurrenceVisibleInMonth: () => true,
    occurrenceViewDatesInMonth: () => [],
    occurrenceVisibleOnDate: () => true,
    occurrenceAppearsOn: () => false,
    occurrenceInstanceKey: () => '',
    occurrenceInstanceCompleted: () => false,
    occurrenceCard: () => '',
    renderOccurrenceCalendarCells: () => '',
    renderOccurrenceReview: () => { elements.get('#occurrences-content').innerHTML = 'review'; },
    renderOccurrenceList: () => { elements.get('#occurrences-content').innerHTML = 'list'; },
  });
  screen.renderOccurrences();
  assert.equal(elements.get('#occurrences-content').innerHTML, 'list');
});
