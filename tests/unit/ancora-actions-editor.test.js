const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const editorModule = require('../../js/ancora-actions-editor.js');

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    checked: false,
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
    insertAdjacentHTML() {},
    showModal() {},
    reset() {},
  };
}

test('updateActionSchedule alterna campos de mês e data', () => {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const editor = editorModule.createActionsEditor({
    getState: () => ({ actions: [] }),
    getSelectedDate: () => '2026-12-13',
    getSelectedActionMonth: () => '2026-12',
    setSelectedActionMonth: () => {},
    getSelectedLeisureMonth: () => '2026-12',
    setSelectedLeisureMonth: () => {},
    getLastLeisureAutoComplete: () => null,
    setLastLeisureAutoComplete: () => {},
    $,
    escapeHTML: value => String(value),
    fmtDate: value => String(value),
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    monthWeekNumber: core.monthWeekNumber,
    orderedActionAreas: () => [],
    actionChildren: () => [],
    actionScheduleDetail: () => '',
    pushActionHistory: () => {},
    saveLocal: () => {},
    renderActions: () => {},
    renderStudies: () => {},
    renderLeisure: () => {},
    renderPlanner: () => {},
    toast: () => {},
    refreshColorPalettes: () => {},
    orderedLeisureTypes: () => [],
    leisureTypeRecord: () => null,
    leisureTypeName: () => '',
    leisureSeriesOf: () => null,
    leisureSeasonsOf: () => [],
    leisureHasSeasons: () => false,
    leisureTypeUsesSeasons: () => false,
    leisureItemStatus: () => 'wishlist',
    leisureStartedDate: () => '',
    leisureFinishedDate: () => '',
    leisureStatusOptions: () => [],
    leisureTypeKind: () => 'other',
    leisureEpisodeProgress: () => ({ watched: 0, total: 0 }),
    leisureStatusLabel: () => '',
    leisureScheduleSummary: () => '',
    leisureIsContainer: () => false,
    leisureDateOnly: value => String(value || '').slice(0, 10),
    ensureLeisureSeasons: () => {},
    syncLeisureSeriesCompletion: () => {},
    syncLeisureSeasonFromEpisodes: () => {},
  });

  $('#action-study').value = 'false';
  $('#action-leisure').value = 'false';
  $('#action-regular-backlog').checked = false;
  $('#action-schedule').value = 'date';
  $('#action-scheduled-date').value = '2026-12-20';
  editor.updateActionSchedule();
  assert.equal(elements.get('#action-month-field').classList.contains('hidden'), true);
  assert.equal(elements.get('#action-date-field').classList.contains('hidden'), false);
});
