const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const actionsModule = require('../../js/ancora-actions.js');
const leisureModule = require('../../js/ancora-leisure.js');

const LEISURE_KINDS = ['watch', 'read', 'play', 'listen', 'craft', 'experience', 'other'];
const LEISURE_KIND_BY_ID = { series: 'watch', book: 'read' };
const LEISURE_STATUSES = ['wishlist', 'in-progress', 'paused', 'done', 'dropped'];
const LEISURE_STATUS_LABELS = {
  watch: { wishlist: 'Quero assistir', 'in-progress': 'Assistindo', paused: 'Pausado', done: 'Assistido', dropped: 'Abandonado' },
  read: { wishlist: 'Quero ler', 'in-progress': 'Lendo', paused: 'Pausado', done: 'Lido', dropped: 'Abandonado' },
  other: { wishlist: 'Quero fazer', 'in-progress': 'Em andamento', paused: 'Pausado', done: 'Concluído', dropped: 'Abandonado' },
};
const LEISURE_STATUS_FILTER_LABELS = { wishlist: 'Quero ver/ler/jogar', 'in-progress': 'Em andamento', paused: 'Pausado', done: 'Concluído', dropped: 'Abandonado' };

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

function baseState(extra = {}) {
  return { actions: [], leisureTypes: [], leisureEpisodes: [], ...extra };
}

test('leisureStatusLabel usa o rótulo do tipo de lazer', () => {
  const state = baseState({ leisureTypes: [{ id: 'series', name: 'Série', kind: 'watch' }] });
  const leisure = createLeisure(state);
  assert.equal(leisure.leisureStatusLabel({ leisureType: 'series' }, 'in-progress'), 'Assistindo');
  assert.equal(leisure.leisureStatusLabel({ leisureType: 'book' }, 'done'), 'Lido');
  assert.equal(leisure.leisureStatusLabel({ leisureType: 'desconhecido' }, 'done'), 'Concluído');
});

test('leisureEpisodeProgress conta episódios e sugere o próximo', () => {
  const state = baseState({
    actions: [{ id: 's1', title: 'Série', leisure: true, seasonOf: 'serie', episodeCount: 5, deleted: false }],
    leisureEpisodes: [
      { id: 'e1', itemId: 's1', episode: 1, date: '2026-12-01', deleted: false },
      { id: 'e2', itemId: 's1', episode: 2, date: '2026-12-02', deleted: false },
      { id: 'e3', itemId: 's1', episode: 3, date: '2026-12-03', deleted: true },
    ],
  });
  const leisure = createLeisure(state);
  const progress = leisure.leisureEpisodeProgress(state.actions[0]);
  assert.equal(progress.watched, 2);
  assert.equal(progress.total, 5);
  assert.equal(progress.percent, 40);
  assert.equal(leisure.leisureNextEpisode(state.actions[0]), 3);
});

test('leisureSeriesStatus deriva o status das temporadas', () => {
  const state = baseState({
    actions: [
      { id: 'serie', title: 'Série', leisure: true, deleted: false },
      { id: 't1', title: 'Série', leisure: true, seasonOf: 'serie', season: 1, status: 'done', deleted: false },
      { id: 't2', title: 'Série', leisure: true, seasonOf: 'serie', season: 2, status: 'in-progress', deleted: false },
    ],
  });
  const leisure = createLeisure(state);
  assert.equal(leisure.leisureSeriesStatus(state.actions[0]), 'in-progress');
  state.actions[1].status = 'done';
  state.actions[2].status = 'done';
  assert.equal(leisure.leisureSeriesStatus(state.actions[0]), 'done');
});

test('syncLeisureSeriesCompletion atualiza a série a partir das temporadas', () => {
  const state = baseState({
    actions: [
      { id: 'serie', title: 'Série', leisure: true, status: 'wishlist', deleted: false },
      { id: 't1', title: 'Série', leisure: true, seasonOf: 'serie', season: 1, status: 'done', finishedAt: '2026-12-01', startedAt: '2026-11-01', deleted: false },
      { id: 't2', title: 'Série', leisure: true, seasonOf: 'serie', season: 2, status: 'done', finishedAt: '2026-12-10', startedAt: '2026-11-15', deleted: false },
    ],
  });
  const leisure = createLeisure(state);
  leisure.syncLeisureSeriesCompletion('serie');
  const series = state.actions[0];
  assert.equal(series.status, 'done');
  assert.equal(series.completed, true);
  assert.equal(series.startedAt, '2026-11-01');
  assert.equal(series.finishedAt, '2026-12-10');
});

test('ensureLeisureSeasons cria apenas as temporadas que faltam', () => {
  const state = baseState({
    actions: [
      { id: 'serie', title: 'Série', leisure: true, leisureType: 'series', deleted: false },
      { id: 't1', title: 'Série', leisure: true, seasonOf: 'serie', season: 1, deleted: false },
    ],
  });
  const leisure = createLeisure(state);
  const created = leisure.ensureLeisureSeasons(state.actions[0], 3);
  assert.equal(created.length, 2);
  assert.deepEqual(created.map(item => item.season), [2, 3]);
  assert.equal(leisure.leisureSeasonsOf(state.actions[0]).length, 3);
});

test('leisureIsScheduled ignora backlog e séries com temporadas', () => {
  const state = baseState({
    actions: [
      { id: 'item', title: 'Filme', leisure: true, schedule: 'date', scheduledDate: '2026-12-20', deleted: false },
      { id: 'backlog', title: 'Filme', leisure: true, backlog: true, schedule: 'date', scheduledDate: '2026-12-20', deleted: false },
      { id: 'serie', title: 'Série', leisure: true, schedule: 'date', scheduledDate: '2026-12-20', deleted: false },
      { id: 't1', title: 'Série', leisure: true, seasonOf: 'serie', season: 1, deleted: false },
    ],
  });
  const leisure = createLeisure(state);
  assert.equal(leisure.leisureIsScheduled(state.actions[0], '2026-12-20'), true);
  assert.equal(leisure.leisureIsScheduled(state.actions[1], '2026-12-20'), false);
  assert.equal(leisure.leisureIsScheduled(state.actions[2], '2026-12-20'), false);
});

test('leisureListMatches filtra por status, tipo e texto', () => {
  const state = baseState({ leisureTypes: [{ id: 'book', name: 'Livro', kind: 'read', deleted: false }] });
  const leisure = createLeisure(state);
  const item = { id: 'l1', title: 'O Hobbit', leisureType: 'book', status: 'in-progress', description: 'Tolkien', deleted: false };
  assert.equal(leisure.leisureListMatches(item, { search: 'hobbit' }), true);
  assert.equal(leisure.leisureListMatches(item, { search: 'tolkien' }), true);
  assert.equal(leisure.leisureListMatches(item, { status: 'done' }), false);
  assert.equal(leisure.leisureListMatches(item, { type: 'book' }), true);
  assert.equal(leisure.leisureListMatches(item, { search: 'filme' }), false);
});

test('leisureDisplayTitle e leisureScheduleSummary descrevem a temporada', () => {
  const state = baseState({
    actions: [{ id: 't1', title: 'Série', leisure: true, seasonOf: 'serie', season: 2, schedule: 'month', scheduledMonth: '2026-12', deleted: false }],
  });
  const leisure = createLeisure(state);
  assert.equal(leisure.leisureSeasonLabel(state.actions[0]), 'Temporada 2');
  assert.equal(leisure.leisureDisplayTitle(state.actions[0]), 'Série · Temporada 2');
  assert.match(leisure.leisureScheduleSummary(state.actions[0]), /2026/);
});
