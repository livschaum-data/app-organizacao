const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const occurrencesModule = require('../../js/ancora-occurrences.js');
const renderModule = require('../../js/render/occurrences.js');

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    classList: {
      toggle(name, force) {
        if (force === undefined ? !classes.has(name) : force) classes.add(name);
        else classes.delete(name);
      },
      contains(name) { return classes.has(name); },
    },
    style: { setProperty() {} },
    setAttribute() {},
  };
}

function createRender(state, options = {}) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const domain = occurrencesModule.createOccurrences({
    getState: () => state,
    getSelectedDate: () => '2026-12-11',
    getSelectedOccurrenceMonth: () => '2026-12',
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
  const render = renderModule.createOccurrencesRender({
    getState: () => state,
    getActiveOccurrenceId: options.getActiveOccurrenceId || (() => 'o1'),
    getActiveOccurrenceDate: options.getActiveOccurrenceDate || (() => '2026-12-11'),
    getActiveOccurrenceKey: options.getActiveOccurrenceKey || (() => '2026-12-11'),
    getOccurrenceListSort: () => ({ key: 'title', dir: 'asc' }),
    $,
    $$: () => [],
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    multiSelectValues: () => [],
    isoToday: () => '2026-12-11',
    dateKeyOffset: core.dateKeyOffset,
    WEEKDAYS: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    OCCURRENCE_TYPES: { reminder: { label: 'Lembrete', icon: '!' }, cycle: { label: 'Ciclo', icon: '↻' } },
    monthWeekLabel: week => `Semana ${week}`,
    occurrenceLatestScheduledKey: domain.occurrenceLatestScheduledKey,
    occurrenceInstanceKey: domain.occurrenceInstanceKey,
    occurrenceInstanceCompleted: (item, key) => (item.completedDates || []).includes(key),
    occurrenceBirthdayForDate: () => '',
    occurrenceKeyIsFuture: domain.occurrenceKeyIsFuture,
    occurrenceReviewInstances: () => [],
    occurrenceFrequencyKind: () => 'none',
    occurrenceFrequencyLabel: () => 'Única',
    occurrenceCardKey: item => item.scheduledDate || '',
    occurrenceScheduleLabel: () => '11 de dezembro',
    occurrenceMonth: item => (item.scheduledDate || '').slice(0, 7),
    occurrenceViewDatesInMonth: () => [],
    occurrenceVisibleOnDate: () => true,
    occurrenceAppearsOn: domain.occurrenceAppearsOn,
    occurrenceAnnualDateAllowed: () => true,
    occurrenceLeadDays: () => 0,
    occurrenceStatusKind: () => 'pending',
    occurrenceListKey: item => item.scheduledDate || '',
    occurrenceNextDate: () => '2026-12-11',
    occurrenceOldestPendingDate: () => '',
    occurrenceCycleInstance: domain.occurrenceCycleInstance,
    occurrenceCycleInstancesInRange: domain.occurrenceCycleInstancesInRange,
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

test('renderOccurrenceFocus exibe e preenche as datas próprias da ocorrência do ciclo', () => {
  const state = {
    occurrences: [{
      id: 'c1', title: 'Ciclo', type: 'cycle', schedule: 'recurrence', recurrenceMode: 'every-week',
      scheduledDate: '2026-12-07', scheduledEndDate: '2026-12-09', weekdays: [1],
      startDate: '2026-12-07', endDate: '2026-12-31', completedDates: [], deleted: false, consultative: false,
      dateExceptions: [{ from: '2026-12-07', to: '2026-12-08', end: '2026-12-12' }],
    }],
  };
  const { render, elements } = createRender(state, {
    getActiveOccurrenceId: () => 'c1',
    getActiveOccurrenceDate: () => '2026-12-08',
    getActiveOccurrenceKey: () => '2026-12-07',
  });
  render.renderOccurrenceFocus();
  assert.equal(elements.get('#occurrence-focus-cycle-dates').classList.contains('hidden'), false);
  assert.equal(elements.get('#occurrence-focus-cycle-start').value, '2026-12-08');
  assert.equal(elements.get('#occurrence-focus-cycle-end').value, '2026-12-12');
  assert.equal(elements.get('#occurrence-focus-cycle-reset').classList.contains('hidden'), false);
  assert.match(elements.get('#occurrence-focus-details').innerHTML, /08/);
});

test('renderOccurrenceCalendarCells desenha a ocorrência do ciclo como intervalo ajustado', () => {
  const cycle = {
    id: 'c1', title: 'Ciclo', type: 'cycle', schedule: 'recurrence', recurrenceMode: 'every-week',
    scheduledDate: '2026-12-07', scheduledEndDate: '2026-12-09', weekdays: [1],
    startDate: '2026-12-07', endDate: '2026-12-31', completedDates: [], deleted: false, consultative: false,
    dateExceptions: [{ from: '2026-12-07', to: '2026-12-08', end: '2026-12-12' }],
  };
  const state = { occurrences: [cycle] };
  const { render } = createRender(state);
  const html = render.renderOccurrenceCalendarCells([cycle], new Date(2026, 11, 7), 1, 12);
  assert.equal((html.match(/Ciclo/g) || []).length, 1);
  assert.match(html, /data-occurrence-start="2026-12-08"/);
  assert.match(html, /data-occurrence-key="2026-12-07"/);
  assert.match(html, /data-occurrence-date="2026-12-08"/);
});
