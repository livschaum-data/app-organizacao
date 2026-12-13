const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const eventsModule = require('../../js/ancora-leisure-events.js');

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    dataset: {},
    onclick: null,
    listeners: {},
    style: { setProperty() {} },
    classList: {
      toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    setAttribute() {},
    closest() { return null; },
  };
}

function setup() {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const tabs = [
    Object.assign(fakeElement(), { dataset: { leisureView: 'monthly' } }),
    Object.assign(fakeElement(), { dataset: { leisureView: 'list' } }),
  ];
  const $$ = (selector) => selector === '.leisure-tab' ? tabs : [];
  let view = 'annual';
  let hideCompleted = false;
  let month = '2026-12';
  let week = '2026-12-13';
  let filter = { search: '', status: '', type: '' };
  let sort = { key: 'title', dir: 'asc' };
  let ignoreUntil = 0;
  const calls = { render: 0, setView: [], setMonth: [] };
  eventsModule.bindLeisureEvents({
    getState: () => ({ actions: [] }),
    getLeisureView: () => view,
    setLeisureView: value => { view = value; calls.setView.push(value); },
    getHideCompletedLeisure: () => hideCompleted,
    setHideCompletedLeisure: value => { hideCompleted = value; },
    getSelectedLeisureMonth: () => month,
    setSelectedLeisureMonth: value => { month = value; calls.setMonth.push(value); },
    getSelectedLeisureWeekDate: () => week,
    setSelectedLeisureWeekDate: value => { week = value; },
    getActiveLeisureId: () => null,
    setActiveLeisureId: () => {},
    getLeisureListFilter: () => filter,
    setLeisureListFilter: value => { filter = value; },
    getLeisureListSort: () => sort,
    setLeisureListSort: value => { sort = value; },
    getIgnoreLeisureClickUntil: () => ignoreUntil,
    setIgnoreLeisureClickUntil: value => { ignoreUntil = value; },
    $,
    $$,
    safeDate: core.safeDate,
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    openNewLeisureItem: () => {},
    openActionDialog: () => {},
    renderLeisure: () => { calls.render++; },
    renderLeisureFocus: () => {},
    changeLeisureStatus: () => {},
    openLeisureFocus: () => {},
    openLeisureEpisodeDialog: () => {},
    addNextLeisureSeason: () => {},
    scheduleLeisureItem: () => {},
    undoLeisureAutoComplete: () => {},
    saveLeisureEpisode: () => {},
    deleteLeisureEpisode: () => {},
    setLeisureStatus: () => {},
    leisureReopenStatus: () => 'wishlist',
    leisureDateOnly: value => String(value || '').slice(0, 10),
    leisureStartedDate: () => '',
    leisureFinishedDate: () => '',
    syncLeisureSeriesCompletion: () => {},
    pushActionHistory: () => {},
    saveLocal: () => {},
    renderPlanner: () => {},
    toast: () => {},
    updateActionSchedule: () => {},
    updateLeisureFields: () => {},
    moveLeisureToMonth: () => {},
    moveLeisureToWeekDate: () => {},
    moveLeisureToMonthlyWeek: () => {},
    saveLeisureType: () => {},
    deleteLeisureType: () => {},
    openLeisureTypeDialog: () => {},
    moveLeisureType: () => {},
    toggleAction: () => {},
  });
  return { elements, tabs, calls, getView: () => view, getHide: () => hideCompleted, getMonth: () => month, getFilter: () => filter };
}

test('bindLeisureEvents troca a aba e re-renderiza', () => {
  const originalDocument = global.document;
  global.document = { addEventListener() {} };
  try {
    const { tabs, calls, getView } = setup();
    tabs[0].onclick();
    assert.equal(getView(), 'monthly');
    assert.deepEqual(calls.setView, ['monthly']);
    assert.equal(calls.render, 1);
  } finally {
    global.document = originalDocument;
  }
});

test('bindLeisureEvents alterna concluídas e limpa filtros', () => {
  const originalDocument = global.document;
  global.document = { addEventListener() {} };
  try {
    const { elements, calls, getHide, getFilter } = setup();
    elements.get('#leisure-toggle-completed').onclick();
    assert.equal(getHide(), true);
    elements.get('#leisure-clear-filters').onclick();
    assert.deepEqual(getFilter(), { search: '', status: '', type: '' });
    assert.equal(calls.render, 2);
  } finally {
    global.document = originalDocument;
  }
});

test('bindLeisureEvents navega pelos meses do lazer', () => {
  const originalDocument = global.document;
  global.document = { addEventListener() {} };
  try {
    const { elements, getMonth } = setup();
    elements.get('#leisure-next-month').onclick();
    assert.equal(getMonth(), '2027-01');
    elements.get('#leisure-prev-month').onclick();
    assert.equal(getMonth(), '2026-12');
  } finally {
    global.document = originalDocument;
  }
});
