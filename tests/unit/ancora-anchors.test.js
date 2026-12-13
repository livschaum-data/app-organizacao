const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const anchorsModule = require('../../js/ancora-anchors.js');

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    dataset: {},
    classList: {
      toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    reset() {},
    close() {},
    showModal() {},
    setAttribute() {},
  };
}

function setup(state, options = {}) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const anchorTabs = [
    Object.assign(fakeElement(), { dataset: { anchorView: 'day' } }),
    Object.assign(fakeElement(), { dataset: { anchorView: 'list' } }),
  ];
  const anchorViews = [
    Object.assign(fakeElement(), { id: 'anchor-view-day' }),
    Object.assign(fakeElement(), { id: 'anchor-view-list' }),
  ];
  const $$ = selector => selector === '.anchor-tab' ? anchorTabs
    : selector === '.anchor-view' ? anchorViews
    : [];
  let anchorView = 'day';
  let area = '';
  let schedule = '';
  let day = '2026-12-13';
  let week = '2026-12-13';
  let month = '2026-12';
  let year = 2026;
  const calls = { save: 0, render: 0, section: null, planner: 0, weekly: 0, toast: [] };
  const api = anchorsModule.createAnchors({
    getState: () => state,
    setAnchorView: value => { anchorView = value; },
    getSelectedAnchorArea: () => area,
    setSelectedAnchorArea: value => { area = value; },
    getSelectedAnchorSchedule: () => schedule,
    setSelectedAnchorSchedule: value => { schedule = value; },
    getSelectedAnchorDate: () => day,
    getSelectedAnchorWeekDate: () => week,
    getSelectedAnchorMonth: () => month,
    getSelectedAnchorYear: () => year,
    $,
    $$,
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    weekDates: core.weekDates,
    monthlyWeeksFor: core.monthlyWeeksFor,
    monthWeekRange: core.monthWeekRange,
    monthWeekLabel: weekNumber => `Semana ${weekNumber}`,
    weeklyHeaders: () => '',
    setupTopScroll: () => {},
    dayIsScheduled: (anchor, date) => (anchor.weekdays || []).includes(core.safeDate(date).getDay()),
    orderedAreas: () => (state.areas || []).filter(item => !item.deleted).sort((a, b) => (a.order || 0) - (b.order || 0)),
    AREA_ICONS: { casa: '⌂' },
    WEEKDAYS: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    MONTH_WEEK_OPTIONS: [1, 2, 3, 4, 5, 6],
    buildWeekdayOptions: () => {},
    setSection: value => { calls.section = value; },
    renderAnchorTypeSettings: () => {},
    renderPlanner: () => { calls.planner++; },
    renderWeekly: () => { calls.weekly++; },
    toast: message => { calls.toast.push(message); },
    confirm: () => true,
    saveLocal: () => { calls.save++; },
    render: () => { calls.render++; },
  });
  return { api, $, anchorTabs, anchorViews, calls, getView: () => anchorView, getArea: () => area, getSchedule: () => schedule };
}

function baseState(extra = {}) {
  return { anchors: [], areas: [{ id: 'casa', name: 'Casa', color: '#dcebe7', order: 0, deleted: false }], ...extra };
}

test('anchorHasSchedule e anchorAppearsInMonth respeitam o tipo', () => {
  const { api } = setup(baseState());
  assert.equal(api.anchorHasSchedule({ scheduleType: 'day', weekdays: [1] }), true);
  assert.equal(api.anchorHasSchedule({ scheduleType: 'day', weekdays: [] }), false);
  assert.equal(api.anchorAppearsInMonth({ scheduleType: 'month', scheduledMonths: [12] }, '2026-12'), true);
  assert.equal(api.anchorAppearsInMonth({ scheduleType: 'month', scheduledMonths: [11] }, '2026-12'), false);
  assert.equal(api.anchorAppearsInMonth({ scheduleType: 'week', monthWeeks: [2] }, '2026-12'), true);
});

test('anchorDatesInMonth lista os dias agendados', () => {
  const { api } = setup(baseState());
  const dates = api.anchorDatesInMonth({ scheduleType: 'day', weekdays: [1] }, '2026-12');
  assert.ok(dates.length >= 4);
  assert.ok(dates.every(date => core.safeDate(date).getDay() === 1));
});

test('anchorPlanningCard, anchorAreaLink e anchorTypeLink expõem ids', () => {
  const { api } = setup(baseState());
  const card = api.anchorPlanningCard({ id: 'a1', title: 'Alongar', icon: '✦' });
  assert.match(card, /data-edit-anchor="a1"/);
  assert.match(card, /Alongar/);
  const areaLink = api.anchorAreaLink({ id: 'casa', name: 'Casa' });
  assert.match(areaLink, /data-anchor-area-link="casa"/);
  const typeLink = api.anchorTypeLink({ areaId: 'casa' }, new Map([['casa', { id: 'casa', name: 'Casa' }]]));
  assert.match(typeLink, /data-anchor-area-link="casa"/);
});

test('setAnchorTab troca a aba e esconde o botão na visão de tipos', () => {
  const { api, anchorTabs, anchorViews, getView, $ } = setup(baseState());
  api.setAnchorTab('list');
  assert.equal(getView(), 'list');
  assert.equal($('#add-anchor').classList.contains('hidden'), false);
  api.setAnchorTab('areas');
  assert.equal($('#add-anchor').classList.contains('hidden'), true);
});

test('renderAnchors monta a lista e os filtros', () => {
  const state = baseState({
    anchors: [{ id: 'a1', title: 'Alongar', areaId: 'casa', scheduleType: 'day', weekdays: [0, 1, 2, 3, 4, 5, 6], deleted: false }],
  });
  const { api, $ } = setup(state);
  api.renderAnchors();
  assert.match($('#anchor-list').innerHTML, /Alongar/);
  assert.match($('#anchor-area-filter').innerHTML, /Casa/);
  assert.equal($('#anchor-area-filter').value, '');
});

test('moveAnchorMonthWeek troca a semana da âncora', () => {
  const state = baseState({
    anchors: [{ id: 'a1', title: 'Alongar', scheduleType: 'week', monthWeeks: [1, 2], deleted: false }],
  });
  const { api, calls } = setup(state);
  api.moveAnchorMonthWeek('a1', 1, 3);
  assert.deepEqual(state.anchors[0].monthWeeks, [2, 3]);
  assert.equal(calls.save, 1);
  assert.match(calls.toast.at(-1), /semana 3/i);
});

test('updateAnchorScheduleFields alterna os campos', () => {
  const { api, $ } = setup(baseState());
  $('#anchor-schedule-type').value = 'week';
  api.updateAnchorScheduleFields();
  assert.equal($('#anchor-weekdays-field').classList.contains('hidden'), true);
  assert.equal($('#anchor-month-weeks-field').classList.contains('hidden'), false);
  assert.equal($('#anchor-months-field').classList.contains('hidden'), true);
});

test('saveAnchor cria uma âncora', () => {
  const state = baseState();
  const { api, $, calls } = setup(state);
  $('#anchor-id').value = '';
  $('#anchor-title').value = 'Alongar';
  $('#anchor-icon').value = '✦';
  $('#anchor-description').value = '';
  $('#anchor-time').value = '';
  $('#anchor-duration').value = '';
  $('#anchor-area').value = 'casa';
  $('#anchor-schedule-type').value = 'day';
  $('#anchor-start').value = '';
  $('#anchor-end').value = '';
  api.saveAnchor({ preventDefault() {} });
  assert.equal(state.anchors.length, 1);
  assert.equal(state.anchors[0].title, 'Alongar');
  assert.equal(state.anchors[0].areaId, 'casa');
  assert.equal(calls.save, 1);
  assert.match(calls.toast.at(-1), /Âncora salva/);
});

test('saveAnchor recusa título vazio', () => {
  const state = baseState();
  const { api, $, calls } = setup(state);
  $('#anchor-title').value = '';
  api.saveAnchor({ preventDefault() {} });
  assert.equal(state.anchors.length, 0);
  assert.match(calls.toast.at(-1), /Dê um nome/);
});

test('deleteAnchor marca como excluída', () => {
  const state = baseState({ anchors: [{ id: 'a1', title: 'Alongar', deleted: false }] });
  const { api, $, calls } = setup(state);
  $('#anchor-id').value = 'a1';
  api.deleteAnchor();
  assert.equal(state.anchors[0].deleted, true);
  assert.equal(calls.save, 1);
  assert.match(calls.toast.at(-1), /Âncora excluída/);
});
