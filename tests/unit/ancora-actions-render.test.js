const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const renderModule = require('../../js/render/actions.js');

function fakeElement() {
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    checked: false,
    dataset: {},
    style: { setProperty() {} },
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute() {},
    closest() { return fakeElement(); },
  };
}

function createRender(state) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const render = renderModule.createActionsRender({
    getState: () => state,
    getSelectedActionWeekDate: () => '2026-12-11',
    getSelectedActionMonth: () => '2026-12',
    getActionListSort: () => ({ key: 'title', dir: 'asc' }),
    getActiveActionId: () => 'a1',
    $,
    $$: () => [],
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    safeDate: core.safeDate,
    isoToday: () => '2026-12-11',
    multiSelectValues: () => [],
    setMultiSelectValues: () => {},
    weekDates: core.weekDates,
    monthlyWeeksFor: core.monthlyWeeksFor,
    monthlyWeekHeader: () => '<th></th>',
    weeklyHeaders: () => '<th></th>',
    monthWeekLabel: week => `Semana ${week}`,
    monthWeekMatches: core.monthWeekMatches,
    plannerHeadingInk: () => '#25474c',
    actionParent: action => state.actions.find(item => item.id === action.parentId) || null,
    actionChildren: action => state.actions.filter(item => item.parentId === action.id && !item.deleted),
    actionDueDate: () => '2026-12-20',
    actionWeek: () => null,
    actionMonth: () => '2026-12',
    actionStatus: () => 'Em aberto',
    actionAreaName: () => 'Casa',
    actionIsBacklog: action => action.backlog === true,
    actionDisplayTitle: action => action.title,
    actionScheduleDetail: () => '20 de dezembro',
    actionScheduleLabel: () => '20 de dezembro',
    actionIsScheduled: () => false,
    orderedActionAreas: () => state.actionAreas,
    actionHistoryEntries: () => [],
  });
  return { render, elements };
}

test('actionCard escapa o título e expõe a ação', () => {
  const state = { actions: [], actionAreas: [] };
  const { render } = createRender(state);
  const html = render.actionCard({ id: 'a1', title: '<Ação>', completed: false });
  assert.match(html, /&lt;Ação&gt;/);
  assert.match(html, /data-open-action="a1"/);
});

test('renderActionBacklog agrupa ações por área', () => {
  const state = {
    actionAreas: [{ id: 'area1', name: 'Casa', color: '#fff', deleted: false }],
    actions: [{ id: 'a1', title: 'Plano', areaId: 'area1', backlog: true, deleted: false }],
  };
  const { render } = createRender(state);
  const html = render.renderActionBacklog(state.actions);
  assert.match(html, /Casa/);
  assert.match(html, /Plano/);
  assert.match(html, /data-schedule-action="a1"/);
});

test('renderActionFocus preenche o diálogo da ação', () => {
  const state = {
    actions: [{ id: 'a1', title: 'Ação em foco', areaId: 'area1', completed: false, deleted: false }],
    actionAreas: [{ id: 'area1', name: 'Casa', color: '#fff', deleted: false }],
  };
  const { render, elements } = createRender(state);
  render.renderActionFocus();
  assert.equal(elements.get('#action-focus-name').textContent, 'Ação em foco');
  assert.match(elements.get('#action-focus-details').innerHTML, /Casa/);
});
