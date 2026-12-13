const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const eventsModule = require('../../js/ancora-config-events.js');

function fakeElement() {
  return {
    value: '',
    dataset: {},
    onclick: null,
    onchange: null,
    listeners: {},
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener(type, handler) { this.listeners[type] = handler; },
  };
}

function setup() {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const settingsTabs = [
    Object.assign(fakeElement(), { dataset: { settingsView: 'menu' } }),
  ];
  const anchorTabs = [
    Object.assign(fakeElement(), { dataset: { anchorView: 'month' } }),
  ];
  const $$ = selector => selector === '.settings-tab' ? settingsTabs
    : selector === '.anchor-tab' ? anchorTabs
    : [];
  const state = {
    settingsView: 'views', area: '', schedule: '', date: '2026-12-13',
    week: '2026-12-13', month: '2026-12', year: 2026,
  };
  const calls = { settings: 0, anchors: 0, tab: null, listArea: null, moved: null, editArea: null };
  eventsModule.bindConfigEvents({
    setSelectedSettingsView: value => { state.settingsView = value; },
    getSelectedAnchorArea: () => state.area,
    setSelectedAnchorArea: value => { state.area = value; },
    getSelectedAnchorSchedule: () => state.schedule,
    setSelectedAnchorSchedule: value => { state.schedule = value; },
    getSelectedAnchorDate: () => state.date,
    setSelectedAnchorDate: value => { state.date = value; },
    getSelectedAnchorWeekDate: () => state.week,
    setSelectedAnchorWeekDate: value => { state.week = value; },
    getSelectedAnchorMonth: () => state.month,
    setSelectedAnchorMonth: value => { state.month = value; },
    getSelectedAnchorYear: () => state.year,
    setSelectedAnchorYear: value => { state.year = value; },
    $,
    $$,
    isoToday: () => '2026-12-13',
    safeDate: core.safeDate,
    openAnchorDialog: () => {},
    saveAnchor: () => {},
    deleteAnchor: () => {},
    saveDailyViewGroups: () => {},
    renderSettings: () => { calls.settings++; },
    updateMenuIconPreview: () => {},
    sidebarLinkFor: () => null,
    sidebarDefaultIcon: () => '',
    moveMenuRow: () => {},
    resetMenuIcon: () => {},
    resetMenuIcons: () => {},
    saveMenuSettings: () => {},
    setAnchorTab: value => { calls.tab = value; },
    renderAnchors: () => { calls.anchors++; },
    openAnchorListForArea: value => { calls.listArea = value; },
    updateAnchorScheduleFields: () => {},
    moveAnchorMonthWeek: (id, from, to) => { calls.moved = { id, from, to }; },
    openAreaDialog: value => { calls.editArea = value; },
    saveArea: () => {},
    deleteArea: () => {},
    moveArea: (id, direction) => { calls.movedArea = { id, direction }; },
  });
  return { elements, settingsTabs, anchorTabs, state, calls };
}

function eventWith(map) {
  return { target: { closest: selector => map[selector] || null } };
}

test('bindConfigEvents troca a aba de configuração', () => {
  const originalDocument = global.document;
  global.document = { addEventListener() {}, querySelector: () => null };
  try {
    const { settingsTabs, state, calls } = setup();
    settingsTabs[0].onclick();
    assert.equal(state.settingsView, 'menu');
    assert.equal(calls.settings, 1);
  } finally {
    global.document = originalDocument;
  }
});

test('bindConfigEvents troca a aba de âncoras', () => {
  const originalDocument = global.document;
  global.document = { addEventListener() {}, querySelector: () => null };
  try {
    const { anchorTabs, calls } = setup();
    anchorTabs[0].onclick();
    assert.equal(calls.tab, 'month');
    assert.equal(calls.anchors, 1);
  } finally {
    global.document = originalDocument;
  }
});

test('bindConfigEvents navega pelos dias, semanas, meses e anos', () => {
  const originalDocument = global.document;
  global.document = { addEventListener() {}, querySelector: () => null };
  try {
    const { elements, state } = setup();
    elements.get('#anchor-day-next').onclick();
    assert.equal(state.date, '2026-12-14');
    elements.get('#anchor-day-today').onclick();
    assert.equal(state.date, '2026-12-13');
    elements.get('#anchor-week-next').onclick();
    assert.equal(state.week, '2026-12-20');
    elements.get('#anchor-month-next').onclick();
    assert.equal(state.month, '2027-01');
    elements.get('#anchor-annual-next').onclick();
    assert.equal(state.year, 2027);
    elements.get('#anchor-annual-prev').onclick();
    assert.equal(state.year, 2026);
  } finally {
    global.document = originalDocument;
  }
});

test('bindConfigEvents filtra âncoras por tipo e agendamento', () => {
  const originalDocument = global.document;
  global.document = { addEventListener() {}, querySelector: () => null };
  try {
    const { elements, state, calls } = setup();
    elements.get('#anchor-area-filter').onchange({ target: { value: 'casa' } });
    assert.equal(state.area, 'casa');
    elements.get('#anchor-schedule-filter').onchange({ target: { value: 'week' } });
    assert.equal(state.schedule, 'week');
    assert.equal(calls.anchors, 2);
  } finally {
    global.document = originalDocument;
  }
});

test('bindConfigEvents abre a lista por tipo de âncora', () => {
  const originalDocument = global.document;
  global.document = { handler: null, addEventListener(type, handler) { if (type === 'click') this.handler = handler; }, querySelector: () => null };
  try {
    const { calls } = setup();
    global.document.handler(eventWith({ '[data-anchor-area-link]': { dataset: { anchorAreaLink: 'casa' } } }));
    assert.equal(calls.listArea, 'casa');
  } finally {
    global.document = originalDocument;
  }
});

test('bindConfigEvents move e edita tipos de âncora', () => {
  const originalDocument = global.document;
  global.document = { addEventListener() {}, querySelector: () => null };
  try {
    const { elements, calls } = setup();
    elements.get('#area-list').listeners.click(eventWith({
      '[data-move-area]': { dataset: { areaId: 'casa', moveArea: 'up' } },
    }));
    assert.deepEqual(calls.movedArea, { id: 'casa', direction: 'up' });
    elements.get('#area-list').listeners.click(eventWith({
      '[data-edit-area]': { dataset: { editArea: 'casa' } },
    }));
    assert.equal(calls.editArea, 'casa');
  } finally {
    global.document = originalDocument;
  }
});
