const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const actionsModule = require('../../js/ancora-actions.js');
const leisureModule = require('../../js/ancora-leisure.js');
const renderModule = require('../../js/render/leisure.js');
const screenModule = require('../../js/render/leisure-screen.js');

const LEISURE_KINDS = ['watch', 'read', 'play', 'listen', 'craft', 'experience', 'other'];
const LEISURE_KIND_BY_ID = { series: 'watch', book: 'read' };
const LEISURE_KIND_LABELS = { watch: 'Assistir', read: 'Ler', play: 'Jogar', listen: 'Ouvir', craft: 'Criar', experience: 'Viver', other: 'Fazer' };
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
    textContent: '',
    innerHTML: '',
    open: false,
    dataset: {},
    style: { setProperty() {} },
    classList: {
      toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    setAttribute() {},
    close() { this.open = false; },
    showModal() { this.open = true; },
  };
}

function createLeisure(state) {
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
  return leisureModule.createLeisure({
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
}

function setup(state, view) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const leisure = createLeisure(state);
  const render = renderModule.createLeisureRender({
    getState: () => state,
    getSelectedLeisureMonth: () => '2026-12',
    getHideCompletedLeisure: () => false,
    getLeisureListFilter: () => ({ search: '', status: '', type: '' }),
    getLeisureListSort: () => ({ key: 'title', dir: 'asc' }),
    getLastLeisureAutoComplete: () => null,
    $,
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    fmtDate: value => String(value),
    isoToday: () => '2026-12-13',
    monthWeekLabel: week => `Semana ${week}`,
    plannerHeadingInk: () => '#25474c',
    LEISURE_KIND_LABELS,
    LEISURE_STATUSES,
    leisureActions: leisure.leisureActions,
    orderedLeisureTypes: leisure.orderedLeisureTypes,
    leisureTypeRecord: leisure.leisureTypeRecord,
    leisureStatusLabel: leisure.leisureStatusLabel,
    leisureStatusClass: leisure.leisureStatusClass,
    leisureItemStatus: leisure.leisureItemStatus,
    leisureSeasonsOf: leisure.leisureSeasonsOf,
    leisureSeriesOf: leisure.leisureSeriesOf,
    leisureIsContainer: leisure.leisureIsContainer,
    leisureHasSeasons: leisure.leisureHasSeasons,
    leisureFinishedDate: leisure.leisureFinishedDate,
    leisureStartedDate: leisure.leisureStartedDate,
    leisureEpisodeProgress: leisure.leisureEpisodeProgress,
    leisureEpisodeLabel: leisure.leisureEpisodeLabel,
    leisureScheduleSummary: leisure.leisureScheduleSummary,
    leisureDisplayTitle: leisure.leisureDisplayTitle,
    leisureSeasonLabel: leisure.leisureSeasonLabel,
    leisureDateLabel: leisure.leisureDateLabel,
    leisureEpisodesFor: leisure.leisureEpisodesFor,
    leisureTypeUsageCount: leisure.leisureTypeUsageCount,
    leisureTypeGroups: leisure.leisureTypeGroups,
    leisureBacklogItems: leisure.leisureBacklogItems,
    leisureListMatches: leisure.leisureListMatches,
    leisureListSortValue: leisure.leisureListSortValue,
  });
  const screen = screenModule.createLeisureScreen({
    getState: () => state,
    getSelectedLeisureMonth: () => '2026-12',
    getSelectedLeisureWeekDate: () => '2026-12-13',
    getLeisureView: () => view,
    getHideCompletedLeisure: () => false,
    getActiveLeisureId: () => 'item',
    getLastLeisureAutoComplete: () => null,
    $,
    $$: () => [],
    isoToday: () => '2026-12-13',
    weekDates: core.weekDates,
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    actionFocusStamp: value => String(value),
    actionHistoryEntries: () => [],
    renderCatalogSchedule: () => {},
    LEISURE_STATUSES,
    leisureActions: leisure.leisureActions,
    leisureTypeRecord: leisure.leisureTypeRecord,
    leisureStatusLabel: leisure.leisureStatusLabel,
    leisureStatusClass: leisure.leisureStatusClass,
    leisureItemStatus: leisure.leisureItemStatus,
    leisureSeasonsOf: leisure.leisureSeasonsOf,
    leisureSeriesOf: leisure.leisureSeriesOf,
    leisureIsContainer: leisure.leisureIsContainer,
    leisureFinishedDate: leisure.leisureFinishedDate,
    leisureStartedDate: leisure.leisureStartedDate,
    leisureEpisodeProgress: leisure.leisureEpisodeProgress,
    leisureScheduleSummary: leisure.leisureScheduleSummary,
    leisureDisplayTitle: leisure.leisureDisplayTitle,
    leisureInCalendar: leisure.leisureInCalendar,
    leisureFocusDateInput: render.leisureFocusDateInput,
    leisureEpisodeHistory: render.leisureEpisodeHistory,
    leisureStatusChip: render.leisureStatusChip,
    renderLeisureFilters: render.renderLeisureFilters,
    renderLeisureUndo: render.renderLeisureUndo,
    renderLeisureList: render.renderLeisureList,
    renderLeisureCalendar: render.renderLeisureCalendar,
    renderLeisureBacklog: render.renderLeisureBacklog,
  });
  return { screen, elements };
}

test('renderLeisure delega a visão de lista', () => {
  const state = {
    actions: [{ id: 'item', title: 'Filme', leisure: true, leisureType: 'series', status: 'wishlist', deleted: false }],
    leisureTypes: [{ id: 'series', name: 'Série', icon: '📺', kind: 'watch', deleted: false }],
    leisureEpisodes: [],
  };
  const { screen, elements } = setup(state, 'list');
  screen.renderLeisure();
  assert.match(elements.get('#leisure-content').innerHTML, /Filme/);
  assert.equal(elements.get('#add-leisure-item').textContent, '＋ Novo item');
});

test('renderLeisure mostra o backlog quando a visão é backlog', () => {
  const state = {
    actions: [{ id: 'item', title: 'Filme', leisure: true, leisureType: 'series', backlog: true, deleted: false }],
    leisureTypes: [{ id: 'series', name: 'Série', icon: '📺', kind: 'watch', deleted: false }],
    leisureEpisodes: [],
  };
  const { screen, elements } = setup(state, 'backlog');
  screen.renderLeisure();
  assert.match(elements.get('#leisure-content').innerHTML, /Seu backlog/);
  assert.equal(elements.get('#add-leisure-item').textContent, '＋ Item no backlog');
});

test('renderLeisureFocus preenche nome, status e detalhes', () => {
  const state = {
    actions: [{ id: 'item', title: 'Filme', leisure: true, leisureType: 'series', status: 'in-progress', description: 'Sinopse', deleted: false }],
    leisureTypes: [{ id: 'series', name: 'Série', icon: '📺', kind: 'watch', deleted: false }],
    leisureEpisodes: [],
  };
  const { screen, elements } = setup(state, 'annual');
  screen.renderLeisureFocus();
  assert.equal(elements.get('#leisure-focus-name').textContent, 'Filme');
  assert.match(elements.get('#leisure-focus-eyebrow').textContent, /ASSISTINDO/);
  assert.equal(elements.get('#leisure-focus-description').textContent, 'Sinopse');
  assert.match(elements.get('#leisure-focus-details').innerHTML, /Agendamento/);
});
