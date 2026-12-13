const test = require('node:test');
const assert = require('node:assert/strict');
const renderModule = require('../../js/render/occurrences.js');

function fakeElement() {
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    classList: { toggle() {} },
    setAttribute() {},
  };
}

function createRender(state) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const render = renderModule.createOccurrencesRender({
    getState: () => state,
    getActiveOccurrenceId: () => 'o1',
    getActiveOccurrenceDate: () => '2026-12-11',
    getActiveOccurrenceKey: () => '2026-12-11',
    getOccurrenceListSort: () => ({ key: 'title', dir: 'asc' }),
    $,
    $$: () => [],
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    multiSelectValues: () => [],
    isoToday: () => '2026-12-11',
    dateKeyOffset: (date, days) => date,
    WEEKDAYS: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    OCCURRENCE_TYPES: { reminder: { label: 'Lembrete', icon: '!' } },
    monthWeekLabel: week => `Semana ${week}`,
    occurrenceLatestScheduledKey: () => '2026-12-11',
    occurrenceInstanceKey: item => item.scheduledDate || '',
    occurrenceInstanceCompleted: (item, key) => (item.completedDates || []).includes(key),
    occurrenceBirthdayForDate: () => '',
    occurrenceKeyIsFuture: () => false,
    occurrenceReviewInstances: () => [],
    occurrenceFrequencyKind: () => 'none',
    occurrenceFrequencyLabel: () => 'Única',
    occurrenceCardKey: item => item.scheduledDate || '',
    occurrenceScheduleLabel: () => '11 de dezembro',
    occurrenceMonth: item => (item.scheduledDate || '').slice(0, 7),
    occurrenceViewDatesInMonth: () => [],
    occurrenceVisibleOnDate: () => true,
    occurrenceAppearsOn: () => false,
    occurrenceAnnualDateAllowed: () => true,
    occurrenceLeadDays: () => 0,
    occurrenceStatusKind: () => 'pending',
    occurrenceListKey: item => item.scheduledDate || '',
    occurrenceNextDate: () => '2026-12-11',
    occurrenceOldestPendingDate: () => '',
  });
  return { render, elements };
}

test('occurrenceCard escapa o título e expõe a ocorrência', () => {
  const state = { occurrences: [] };
  const { render } = createRender(state);
  const html = render.occurrenceCard({ id: 'o1', title: '<Lembrete>', type: 'reminder' });
  assert.match(html, /&lt;Lembrete&gt;/);
  assert.match(html, /data-open-occurrence="o1"/);
});

test('renderOccurrenceList monta a tabela com a ocorrência', () => {
  const state = {
    occurrences: [{
      id: 'o1',
      title: 'Lembrete',
      type: 'reminder',
      schedule: 'date',
      scheduledDate: '2026-12-11',
      deleted: false,
      consultative: false,
    }],
  };
  const { render, elements } = createRender(state);
  render.renderOccurrenceList(state.occurrences);
  assert.match(elements.get('#occurrences-content').innerHTML, /Lembrete/);
  assert.match(elements.get('#occurrences-content').innerHTML, /data-sort-occurrence="title"/);
});
