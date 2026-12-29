const test = require('node:test');
const assert = require('node:assert/strict');
const stateModule = require('../../js/ancora-state.js');

function createState(groups) {
  return stateModule.createState({
    CURRENT_VERSION: 23,
    SEED_TIMESTAMP: '2025-01-01T00:00:00.000Z',
    SEED: [['✨', 'Rotina', '#ffffff', ['Passo']]],
    AREA_SEED: [['casa', 'Casa', '#ffffff']],
    LEISURE_TYPE_SEED: [['filme', 'Filme', '🎬', '#ffffff', false, 'watch']],
    ANCHOR_SEED: [['casa', '⚓', 'Âncora', [0]]],
    DAILY_VIEW_GROUPS: groups || [['routines', 'Rotinas', 'primary', true, true]],
    MONTHLY_TASK_FREQUENCIES: ['monthly', 'bimonthly', 'quarterly', 'semiannual', 'annual'],
    OCCURRENCE_TYPES: { reminder: { label: 'Lembrete', icon: '!' } },
    RECORD_FREQUENCY_LABELS: { daily: 'Diária', weekly: 'Semanal' },
    RECORD_CATEGORY_LABELS: { record: 'Registro' },
    LEISURE_KINDS: ['watch'],
    MEDIDA_FIELDS: [{ key: 'waist' }],
    uid: () => 'id-test',
    isoToday: () => '2026-12-11',
    stamp: () => '2026-12-11T12:00:00.000Z',
    getProjectSeed: () => [],
    getProjectImportSeed: () => [],
    ensureProjectArea: () => {},
    actionAreasNeedDedupe: () => false,
    dedupeActionAreas: () => {},
    taskIsHabit: task => /hábito/i.test(String(task?.type || '')),
    defaultHabitTarget: () => 30,
    leisureKindFromName: () => 'watch',
    leisureStatusFallback: action => action.status || 'wishlist',
    leisureDateOnly: value => String(value || '').slice(0, 10),
  });
}

test('makeSeed cria a estrutura inicial', () => {
  const state = createState();
  const seed = state.makeSeed();
  assert.equal(seed.version, 23);
  assert.equal(seed.routines.length, 1);
  assert.equal(seed.areas.length, 1);
  assert.equal(seed.anchors.length, 1);
  assert.equal(seed.leisureTypes.length, 1);
});

test('ensurePlannerData completa estado antigo e aplica defaults', () => {
  const state = createState();
  const data = { version: 1, routines: [], history: {} };
  const result = state.ensurePlannerData(data);
  assert.equal(result.version, 23);
  assert.equal(Array.isArray(result.projects), true);
  assert.equal(Array.isArray(result.actions), true);
  assert.equal(Array.isArray(result.occurrences), true);
  assert.equal(result.areas.length, 1);
  assert.equal(result.anchors.length, 1);
  assert.equal(result.dailyViews.routines.view, 'primary');
  assert.equal(result.dailyViews.routines.weeklyTimeline, true);
});

test('ensurePlannerData copia a configuração antiga de cronograma para o semanal', () => {
  const state = createState([['routines', 'Rotinas', 'primary', true, true]]);
  const data = {
    version: 23,
    routines: [],
    history: {},
    dailyViews: { routines: { view: 'primary', weekly: true, timeline: false } },
    areas: [{ id: 'casa', name: 'Casa', weeklyView: true, timelineView: false, deleted: false }],
  };
  const result = state.ensurePlannerData(data);
  assert.equal(result.dailyViews.routines.timeline, false);
  assert.equal(result.dailyViews.routines.weeklyTimeline, false);
  assert.equal(result.areas[0].weeklyTimelineView, false);
});

test('ensurePlannerData reabre tarefa com passos parciais marcada como não realizada', () => {
  const state = createState();
  const data = {
    version: 23,
    routines: [], history: {},
    taskHistory: {
      '2026-12-17': {
        finalized: false,
        tasks: {
          partial: { taskId: 'partial', done: false, doneTouched: true, reviewStatus: '', items: [{ done: true, touched: true }, { done: false, touched: false }] },
          reviewed: { taskId: 'reviewed', done: false, doneTouched: true, reviewStatus: 'not-realized', items: [{ done: true, touched: true }] },
        },
      },
      '2026-12-10': {
        finalized: true,
        tasks: {
          closed: { taskId: 'closed', done: false, doneTouched: true, reviewStatus: '', items: [{ done: true, touched: true }] },
        },
      },
    },
  };
  const result = state.ensurePlannerData(data);
  assert.equal(result.taskHistory['2026-12-17'].tasks.partial.doneTouched, false);
  assert.equal(result.taskHistory['2026-12-17'].tasks.reviewed.doneTouched, true);
  assert.equal(result.taskHistory['2026-12-10'].tasks.closed.doneTouched, true);
});

test('ensurePlannerData define meta padrão de hábito', () => {
  const state = createState();
  const data = {
    version: 23,
    routines: [],
    history: {},
    projects: [{
      id: 'p1',
      title: 'Projeto',
      startDate: '2020-01-01',
      tasks: [{ id: 't1', title: 'Hábito', type: 'Hábito', frequency: 'daily', status: 'Em andamento' }],
    }],
  };
  const result = state.ensurePlannerData(data);
  assert.equal(result.projects[0].tasks[0].habitTarget, 30);
  assert.equal(result.projects[0].tasks[0].recurring, true);
});

test('plannerNeedsUpgrade reconhece versão antiga', () => {
  const state = createState();
  assert.equal(state.plannerNeedsUpgrade({ version: 1, routines: [], history: {}, areas: [], anchors: [], occurrences: [], globalEntries: {}, measurements: [], esmalteEntries: [] }), true);
});

test('ensurePlannerData migra a configuração antiga de tarefas vencidas para os três cards', () => {
  const state = createState([
    ['overdue-day', 'Tarefas vencidas dia', 'primary', false, false],
    ['overdue-week', 'Tarefas vencidas semana', 'primary', false, false],
    ['overdue-month', 'Tarefas vencidas mês', 'primary', false, false],
  ]);
  const data = {
    version: 23,
    routines: [],
    history: {},
    dailyViews: {
      overdue: { view: 'secondary', weekly: false, timeline: false, monthly: false, updatedAt: '2026-01-01T00:00:00.000Z' },
    },
  };
  const result = state.ensurePlannerData(data);
  assert.equal(result.dailyViews.overdue, undefined);
  for (const key of ['overdue-day', 'overdue-week', 'overdue-month']) {
    assert.equal(result.dailyViews[key].view, 'secondary');
    assert.equal(result.dailyViews[key].updatedAt, '2026-01-01T00:00:00.000Z');
  }
});

test('normalizeMeasurement descarta campos inválidos', () => {
  const state = createState();
  const item = state.normalizeMeasurement({ date: '2026-12-01', weightKg: '70', measures: { waist: '80', other: '10' } }, 0);
  assert.equal(item.id, 'measurement-1');
  assert.equal(item.weightKg, 70);
  assert.equal(item.measures.waist, 80);
});
