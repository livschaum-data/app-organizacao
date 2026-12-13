const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const catalogModule = require('../../js/render/catalog.js');

function fakeElement() {
  return { innerHTML: '', scrollLeft: 0, querySelector: () => null };
}

test('renderCatalogSchedule monta a visão anual do lazer', () => {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const api = catalogModule.createCatalogRender({
    getStudyView: () => 'annual',
    getLeisureView: () => 'annual',
    getSelectedStudyMonth: () => '2026-12',
    getSelectedStudyWeekDate: () => '2026-12-13',
    getSelectedLeisureMonth: () => '2026-12',
    getSelectedLeisureWeekDate: () => '2026-12-13',
    studyCard: item => `<span>${item.title}</span>`,
    leisureCard: item => `<span>${item.title}</span>`,
    actionIsScheduled: () => false,
    actionMonth: item => item.schedule === 'date' ? (item.scheduledDate || '').slice(0, 7) : item.scheduledMonth || '',
    actionWeek: () => null,
    monthWeekMatches: core.monthWeekMatches,
    monthWeekLabel: week => `Semana ${week}`,
    monthlyWeeksFor: core.monthlyWeeksFor,
    monthlyWeekHeader: () => '',
    weeklyHeaders: () => '',
    releaseTopScrolls: () => {},
    setupTopScroll: () => {},
    $,
    escapeHTML: value => String(value),
    fmtDate: value => String(value),
    weekDates: core.weekDates,
  });
  api.renderCatalogSchedule([
    { id: 'l1', title: 'Filme', schedule: 'month', scheduledMonth: '2026-12' },
  ], '#content', 'Lazer', 'data-edit-leisure', { annualNavigation: true });
  assert.match($('#content').innerHTML, /Filme/);
  assert.match($('#content').innerHTML, /Lazer por mês/);
});
