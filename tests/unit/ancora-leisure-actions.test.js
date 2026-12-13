const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const actionsModule = require('../../js/ancora-actions.js');
const leisureModule = require('../../js/ancora-leisure.js');
const leisureActionsModule = require('../../js/ancora-leisure-actions.js');

const LEISURE_KINDS = ['watch', 'read', 'play', 'listen', 'craft', 'experience', 'other'];
const LEISURE_KIND_BY_ID = { series: 'watch', book: 'read' };
const LEISURE_STATUSES = ['wishlist', 'in-progress', 'paused', 'done', 'dropped'];
const LEISURE_STATUS_LABELS = {
  watch: { wishlist: 'Quero assistir', 'in-progress': 'Assistindo', paused: 'Pausado', done: 'Assistido', dropped: 'Abandonado' },
  other: { wishlist: 'Quero fazer', 'in-progress': 'Em andamento', paused: 'Pausado', done: 'Concluído', dropped: 'Abandonado' },
};
const LEISURE_STATUS_FILTER_LABELS = { wishlist: 'Quero ver/ler/jogar', 'in-progress': 'Em andamento', paused: 'Pausado', done: 'Concluído', dropped: 'Abandonado' };

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    checked: false,
    open: false,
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
    setAttribute() {},
    focus() {},
    reset() {},
    close() { this.open = false; },
    showModal() { this.open = true; },
  };
}

function setup(state) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  let selectedMonth = '2026-12';
  let selectedWeek = '2026-12-13';
  let activeId = null;
  let lastAuto = null;
  const calls = { saves: 0, toast: [], renders: 0, planner: 0 };
  const actions = actionsModule.createActions({
    getState: () => state,
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    SEED_TIMESTAMP: '2025-01-01T00:00:00.000Z',
    fmtDate: value => String(value),
    monthWeekPeriod: core.monthWeekPeriod,
    monthWeekMatches: core.monthWeekMatches,
    monthWeekNumber: core.monthWeekNumber,
    monthWeekLabel: core.monthWeekLabel,
  });
  const leisure = leisureModule.createLeisure({
    getState: () => state,
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    fmtDate: value => String(value),
    actionIsScheduled: actions.actionIsScheduled,
    actionScheduleLabel: actions.actionScheduleLabel,
    monthWeekLabel: core.monthWeekLabel,
    LEISURE_KINDS,
    LEISURE_KIND_BY_ID,
    LEISURE_STATUSES,
    LEISURE_STATUS_LABELS,
    LEISURE_STATUS_FILTER_LABELS,
  });
  const api = leisureActionsModule.createLeisureActions({
    getState: () => state,
    getSelectedLeisureMonth: () => selectedMonth,
    setSelectedLeisureMonth: value => { selectedMonth = value; },
    getSelectedLeisureWeekDate: () => selectedWeek,
    setSelectedLeisureWeekDate: value => { selectedWeek = value; },
    setActiveLeisureId: value => { activeId = value; },
    getLastLeisureAutoComplete: () => lastAuto,
    setLastLeisureAutoComplete: value => { lastAuto = value; },
    $,
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    fmtDate: value => String(value),
    escapeHTML: value => String(value),
    monthWeekNumber: core.monthWeekNumber,
    monthWeekMatches: core.monthWeekMatches,
    monthWeekLabel: core.monthWeekLabel,
    actionMonth: actions.actionMonth,
    saveLocal: () => { calls.saves++; },
    renderPlanner: () => { calls.planner++; },
    renderSettings: () => { calls.renders++; },
    toast: message => { calls.toast.push(message); },
    confirm: () => true,
    refreshColorPalettes: () => {},
    openActionDialog: () => {},
    renderLeisure: () => { calls.renders++; },
    renderLeisureFocus: () => {},
    pushActionHistory: actions.pushActionHistory,
    LEISURE_KINDS,
    LEISURE_STATUSES,
    leisureIsContainer: leisure.leisureIsContainer,
    leisureItemStatus: leisure.leisureItemStatus,
    leisureDateOnly: leisure.leisureDateOnly,
    leisureFinishedDate: leisure.leisureFinishedDate,
    leisureStartedDate: leisure.leisureStartedDate,
    leisureEpisodeProgress: leisure.leisureEpisodeProgress,
    leisureNextEpisode: leisure.leisureNextEpisode,
    leisureEpisodeDateLabel: leisure.leisureEpisodeDateLabel,
    leisureEpisodesFor: leisure.leisureEpisodesFor,
    leisureDisplayTitle: leisure.leisureDisplayTitle,
    leisureReopenStatus: leisure.leisureReopenStatus,
    leisureSeriesOf: leisure.leisureSeriesOf,
    leisureStatusLabel: leisure.leisureStatusLabel,
    leisureInCalendar: leisure.leisureInCalendar,
    syncLeisureSeriesCompletion: leisure.syncLeisureSeriesCompletion,
    createLeisureSeason: leisure.createLeisureSeason,
    leisureSeasonsOf: leisure.leisureSeasonsOf,
    orderedLeisureTypes: leisure.orderedLeisureTypes,
    leisureKindFromName: leisure.leisureKindFromName,
    leisureTypeUsageCount: leisure.leisureTypeUsageCount,
  });
  return {
    api,
    $,
    elements,
    calls,
    getSelectedMonth: () => selectedMonth,
    getSelectedWeek: () => selectedWeek,
    getActiveId: () => activeId,
    setLastAuto: value => { lastAuto = value; },
    getLastAuto: () => lastAuto,
  };
}

function baseState(extra = {}) {
  return { actions: [], leisureTypes: [], leisureEpisodes: [], ...extra };
}

test('setLeisureStatus conclui com data e registra histórico', () => {
  const state = baseState({ actions: [{ id: 'a1', title: 'Filme', leisure: true, status: 'in-progress', deleted: false }] });
  const { api, calls } = setup(state);
  assert.equal(api.setLeisureStatus('a1', 'done', { date: '2026-12-10' }), true);
  const item = state.actions[0];
  assert.equal(item.status, 'done');
  assert.equal(item.completed, true);
  assert.equal(item.finishedAt, '2026-12-10');
  assert.equal(item.completedAt, '2026-12-10');
  assert.equal(item.history.length, 1);
  assert.match(item.history[0].label, /Status/);
  assert.equal(calls.saves, 0);
});

test('toggleLeisureDone alterna entre concluído e em andamento', () => {
  const state = baseState({ actions: [{ id: 'a1', title: 'Filme', leisure: true, status: 'in-progress', startedAt: '2026-12-01', deleted: false }] });
  const { api } = setup(state);
  api.toggleLeisureDone('a1');
  assert.equal(state.actions[0].status, 'done');
  api.toggleLeisureDone('a1');
  assert.equal(state.actions[0].status, 'in-progress');
});

test('scheduleLeisureItem tira o item do backlog', () => {
  const state = baseState({ actions: [{ id: 'a1', title: 'Filme', leisure: true, backlog: true, deleted: false }] });
  const { api, getSelectedMonth } = setup(state);
  api.scheduleLeisureItem('a1');
  assert.equal(state.actions[0].backlog, false);
  assert.equal(state.actions[0].schedule, 'month');
  assert.equal(state.actions[0].scheduledMonth, '2026-12');
  assert.equal(getSelectedMonth(), '2026-12');
});

test('moveLeisureToMonth preserva o dia do agendamento', () => {
  const state = baseState({ actions: [{ id: 'a1', title: 'Filme', leisure: true, schedule: 'date', scheduledDate: '2026-12-05', deleted: false }] });
  const { api, getSelectedMonth } = setup(state);
  api.moveLeisureToMonth('a1', '2027-01');
  assert.equal(state.actions[0].scheduledDate, '2027-01-05');
  assert.equal(getSelectedMonth(), '2027-01');
});

test('addNextLeisureSeason adiciona a próxima temporada ao backlog', () => {
  const state = baseState({
    actions: [
      { id: 'serie', title: 'Série', leisure: true, leisureType: 'series', deleted: false },
      { id: 't1', title: 'Série', leisure: true, seasonOf: 'serie', season: 1, episodeCount: 10, deleted: false },
    ],
  });
  const { api, calls } = setup(state);
  const season = api.addNextLeisureSeason('serie');
  assert.equal(season.season, 2);
  assert.equal(season.episodeCount, 10);
  assert.equal(season.backlog, true);
  assert.equal(state.actions.filter(item => item.seasonOf === 'serie').length, 2);
  assert.match(calls.toast.at(-1), /Temporada 2/);
});

test('saveLeisureEpisode registra episódio e conclui a temporada ao completar', () => {
  const state = baseState({
    actions: [
      { id: 'serie', title: 'Série', leisure: true, deleted: false },
      { id: 't1', title: 'Série', leisure: true, seasonOf: 'serie', season: 1, episodeCount: 2, status: 'in-progress', deleted: false },
    ],
  });
  const { api, $, getLastAuto } = setup(state);
  $('#leisure-episode-item').value = 't1';
  $('#leisure-episode-date').value = '2026-12-13';
  $('#leisure-episode-number').value = '1';
  $('#leisure-episode-note').value = 'Piloto';
  api.saveLeisureEpisode(null, true);
  assert.equal(state.leisureEpisodes.length, 1);
  assert.equal(state.leisureEpisodes[0].episode, 1);
  assert.equal(state.actions[1].status, 'in-progress');
  $('#leisure-episode-number').value = '2';
  api.saveLeisureEpisode(null, false);
  assert.equal(state.leisureEpisodes.length, 2);
  assert.equal(state.actions[1].status, 'done');
  assert.equal(state.actions[1].autoCompleted, true);
  assert.equal(getLastAuto()?.itemId, 't1');
});

test('undoLeisureAutoComplete restaura o status anterior', () => {
  const state = baseState({
    actions: [{ id: 't1', title: 'Série', leisure: true, seasonOf: 'serie', season: 1, status: 'done', autoCompleted: true, deleted: false }],
  });
  const { api, setLastAuto, getLastAuto } = setup(state);
  setLastAuto({ itemId: 't1', previous: { status: 'in-progress', completed: false, finishedAt: '', completedAt: '', startedAt: '2026-12-01' } });
  api.undoLeisureAutoComplete();
  assert.equal(state.actions[0].status, 'in-progress');
  assert.equal(state.actions[0].completed, false);
  assert.equal(state.actions[0].autoCompleted, false);
  assert.equal(getLastAuto(), null);
});

test('saveLeisureType cria e moveLeisureType reordena', () => {
  const state = baseState({
    actions: [],
    leisureTypes: [
      { id: 'a', name: 'A', kind: 'watch', order: 0, deleted: false },
      { id: 'b', name: 'B', kind: 'read', order: 1, deleted: false },
    ],
  });
  const { api, $ } = setup(state);
  $('#leisure-type-id').value = '';
  $('#leisure-type-name').value = 'Série';
  $('#leisure-type-icon').value = '📺';
  $('#leisure-type-color').value = '#e9e2f6';
  $('#leisure-type-seasons').checked = true;
  $('#leisure-type-kind').value = 'watch';
  api.saveLeisureType({ preventDefault() {} });
  assert.equal(state.leisureTypes.length, 3);
  assert.equal(state.leisureTypes[2].name, 'Série');
  api.moveLeisureType('b', 'up');
  assert.equal(state.leisureTypes.find(type => type.id === 'b').order, 0);
  assert.equal(state.leisureTypes.find(type => type.id === 'a').order, 1);
});

test('deleteLeisureType bloqueia tipos em uso e exclui tipos livres', () => {
  const state = baseState({
    actions: [{ id: 'a1', title: 'Filme', leisure: true, leisureType: 'series', deleted: false }],
    leisureTypes: [{ id: 'series', name: 'Série', kind: 'watch', deleted: false }],
  });
  const { api, $, calls } = setup(state);
  $('#leisure-type-id').value = 'series';
  api.deleteLeisureType();
  assert.equal(state.leisureTypes[0].deleted, false);
  assert.match(calls.toast.at(-1), /está em 1 item/);
  state.actions[0].deleted = true;
  api.deleteLeisureType();
  assert.equal(state.leisureTypes[0].deleted, true);
});
