const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const actionsModule = require('../../js/ancora-actions.js');
const leisureModule = require('../../js/ancora-leisure.js');
const renderModule = require('../../js/render/leisure.js');

const LEISURE_KINDS = ['watch', 'read', 'play', 'listen', 'craft', 'experience', 'other'];
const LEISURE_KIND_BY_ID = { series: 'watch', book: 'read' };
const LEISURE_KIND_LABELS = { watch: 'Assistir', read: 'Ler', play: 'Jogar', listen: 'Ouvir', craft: 'Criar', experience: 'Viver', other: 'Fazer' };
const LEISURE_STATUSES = ['wishlist', 'in-progress', 'paused', 'done', 'dropped'];
const LEISURE_STATUS_LABELS = {
  watch: { wishlist: 'Quero assistir', 'in-progress': 'Assistindo', paused: 'Pausado', done: 'Assistido', dropped: 'Abandonado' },
  read: { wishlist: 'Quero ler', 'in-progress': 'Lendo', paused: 'Pausado', done: 'Lido', dropped: 'Abandonado' },
  other: { wishlist: 'Quero fazer', 'in-progress': 'Em andamento', paused: 'Pausado', done: 'Concluído', dropped: 'Abandonado' },
};
const LEISURE_STATUS_FILTER_LABELS = { wishlist: 'Quero ver/ler/jogar', 'in-progress': 'Em andamento', paused: 'Pausado', done: 'Concluído', dropped: 'Abandonado' };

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

function createRender(state) {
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
  return { render, elements };
}

function baseState(extra = {}) {
  return {
    actions: [],
    leisureTypes: [{ id: 'series', name: 'Série', icon: '📺', kind: 'watch', color: '#e9e2f6', deleted: false }],
    leisureEpisodes: [],
    ...extra,
  };
}

test('leisureStatusChip expõe o menu para itens e vira texto em séries', () => {
  const state = baseState({
    actions: [
      { id: 'item', title: 'Filme', leisure: true, leisureType: 'series', status: 'in-progress', deleted: false },
      { id: 'serie', title: 'Série', leisure: true, leisureType: 'series', deleted: false },
      { id: 't1', title: 'Série', leisure: true, leisureType: 'series', seasonOf: 'serie', season: 1, status: 'done', deleted: false },
    ],
  });
  const { render } = createRender(state);
  const chip = render.leisureStatusChip(state.actions[0]);
  assert.match(chip, /data-leisure-status-toggle="item"/);
  assert.match(chip, /Assistindo/);
  const seriesChip = render.leisureStatusChip(state.actions[1]);
  assert.match(seriesChip, /<span/);
  assert.match(seriesChip, /Status calculado pelas temporadas/);
});

test('leisureItemCard escapa o título e expõe o item', () => {
  const state = baseState({ actions: [{ id: 'item', title: '<Filme>', leisure: true, leisureType: 'series', deleted: false }] });
  const { render } = createRender(state);
  const html = render.leisureItemCard(state.actions[0]);
  assert.match(html, /&lt;Filme&gt;/);
  assert.match(html, /data-open-leisure="item"/);
  assert.match(html, /leisure-status-chip/);
});

test('renderLeisureList monta a tabela com item e temporada', () => {
  const state = baseState({
    actions: [
      { id: 'serie', title: 'Minha Série', leisure: true, leisureType: 'series', deleted: false },
      { id: 't1', title: 'Minha Série', leisure: true, leisureType: 'series', seasonOf: 'serie', season: 1, status: 'done', deleted: false },
    ],
  });
  const { render } = createRender(state);
  const html = render.renderLeisureList(state.actions);
  assert.match(html, /Minha Série/);
  assert.match(html, /data-open-leisure="serie"/);
  assert.match(html, /data-open-leisure="t1"/);
  assert.match(html, /1\/1 temporadas/);
});

test('renderLeisureCalendar mostra episódios e itens agendados', () => {
  const state = baseState({
    actions: [
      { id: 'item', title: 'Filme', leisure: true, leisureType: 'series', schedule: 'date', scheduledDate: '2026-12-13', deleted: false },
      { id: 't1', title: 'Série', leisure: true, leisureType: 'series', seasonOf: 'serie', season: 1, deleted: false },
    ],
    leisureEpisodes: [{ id: 'e1', itemId: 't1', date: '2026-12-13', episode: 4, deleted: false }],
  });
  const { render } = createRender(state);
  const html = render.renderLeisureCalendar(state.actions);
  assert.match(html, /Filme/);
  assert.match(html, /E4/);
  assert.match(html, /data-leisure-calendar-date="2026-12-13"/);
});

test('renderLeisureTypeSettings lista tipos e contagem de uso', () => {
  const state = baseState({
    actions: [{ id: 'item', title: 'Filme', leisure: true, leisureType: 'series', deleted: false }],
  });
  const { render, elements } = createRender(state);
  render.renderLeisureTypeSettings();
  const html = elements.get('#leisure-type-list').innerHTML;
  assert.match(html, /Série/);
  assert.match(html, /1 item/);
  assert.match(html, /data-edit-leisure-type="series"/);
});
