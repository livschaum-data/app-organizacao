const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const actionsModule = require('../../js/ancora-actions.js');

function createActions(state) {
  return actionsModule.createActions({
    getState: () => state,
    isoToday: () => '2026-12-11',
    stamp: () => '2026-12-11T12:00:00.000Z',
    uid: () => 'id-test',
    SEED_TIMESTAMP: '2025-01-01T00:00:00.000Z',
    fmtDate: value => String(value),
    monthWeekPeriod: core.monthWeekPeriod,
    monthWeekMatches: core.monthWeekMatches,
    monthWeekNumber: core.monthWeekNumber,
    monthWeekLabel: core.monthWeekLabel,
  });
}

function baseState(extra = {}) {
  return { actions: [], actionAreas: [], tasks: [], projects: [], ...extra };
}

test('actionDueDate usa a data, o fim do mês ou o fim da semana', () => {
  const actions = createActions(baseState());
  assert.equal(actions.actionDueDate({ schedule: 'date', scheduledDate: '2026-12-10' }), '2026-12-10');
  assert.equal(actions.actionDueDate({ schedule: 'month', scheduledMonth: '2026-12' }), '2026-12-31');
  assert.equal(actions.actionDueDate({ schedule: 'month', scheduledMonth: '2026-12', week: 1 }), '2026-12-06');
});

test('actionStatus distingue concluída, vencida, aberta e algum dia', () => {
  const actions = createActions(baseState());
  assert.equal(actions.actionStatus({ completed: true }), 'Concluída');
  assert.equal(actions.actionStatus({ backlog: true }), 'Algum dia');
  assert.equal(actions.actionStatus({ schedule: 'date', scheduledDate: '2026-12-01' }), 'Vencida');
  assert.equal(actions.actionStatus({ schedule: 'date', scheduledDate: '2026-12-20' }), 'Em aberto');
});

test('actionIsScheduled respeita data e semana do mês', () => {
  const actions = createActions(baseState());
  assert.equal(actions.actionIsScheduled({ schedule: 'date', scheduledDate: '2026-12-11' }, '2026-12-11'), true);
  assert.equal(actions.actionIsScheduled({ schedule: 'month', scheduledMonth: '2026-12' }, '2026-12-11'), true);
  assert.equal(actions.actionIsScheduled({ schedule: 'date', scheduledDate: '2026-12-11', backlog: true }, '2026-12-11'), false);
});

test('actionChildren ordena subações por vencimento', () => {
  const state = baseState({
    actions: [
      { id: 'p', title: 'Mãe', schedule: 'date', scheduledDate: '2026-12-11', deleted: false },
      { id: 'c1', parentId: 'p', title: 'Filha 2', schedule: 'date', scheduledDate: '2026-12-20', deleted: false },
      { id: 'c2', parentId: 'p', title: 'Filha 1', schedule: 'date', scheduledDate: '2026-12-10', deleted: false },
    ],
  });
  const actions = createActions(state);
  assert.deepEqual(actions.actionChildren(state.actions[0]).map(item => item.id), ['c2', 'c1']);
  assert.equal(actions.actionDisplayTitle(state.actions[1]), '↳ Filha 2 · Mãe');
});

test('dedupeActionAreas consolida áreas com o mesmo nome', () => {
  const state = baseState({
    actionAreas: [
      { id: 'a1', name: 'Casa', color: '#ff0000', order: 0, deleted: false },
      { id: 'a2', name: 'casa', color: '#dcebe7', order: 1, deleted: false },
    ],
    actions: [{ id: 'x', areaId: 'a2', deleted: false }],
  });
  const actions = createActions(state);
  assert.equal(actions.actionAreasNeedDedupe(state), true);
  assert.equal(actions.dedupeActionAreas(state), true);
  assert.equal(state.actions[0].areaId, 'a2');
  assert.equal(state.actionAreas[0].deleted, true);
});
