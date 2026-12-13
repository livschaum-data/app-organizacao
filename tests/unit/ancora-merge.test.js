const test = require('node:test');
const assert = require('node:assert/strict');
const mergeModule = require('../../js/ancora-merge.js');

function normalize(data = {}) {
  return {
    ...data,
    areas: data.areas || [],
    anchors: data.anchors || [],
    tasks: data.tasks || [],
    actions: data.actions || [],
    occurrences: data.occurrences || [],
    actionAreas: data.actionAreas || [],
    leisureTypes: data.leisureTypes || [],
    leisureEpisodes: data.leisureEpisodes || [],
    projects: data.projects || [],
    routines: data.routines || [],
    history: data.history || {},
    taskHistory: data.taskHistory || {},
    dayNotes: data.dayNotes || {},
    weekNotes: data.weekNotes || {},
    monthNotes: data.monthNotes || {},
    weekRegistries: data.weekRegistries || {},
    monthRegistries: data.monthRegistries || {},
    recordTypes: data.recordTypes || [],
    measurements: data.measurements || [],
    esmalteEntries: data.esmalteEntries || [],
    dailyViews: data.dailyViews || {},
    menuIcons: data.menuIcons || {},
    menuLayout: data.menuLayout || { order: [], hidden: [], updatedAt: '' },
  };
}

function setup() {
  return mergeModule.createMerge({
    CURRENT_VERSION: 23,
    isoToday: () => '2026-12-13',
    ensurePlannerData: data => normalize(data),
    normalizeSeedItemIds: data => data,
    dedupeActionAreas: () => {},
    reconcileDay: () => {},
    markOpenTasksNotDone: () => {},
    reconcileTaskDay: () => {},
    normalizeEsmalte: item => item,
  });
}

test('mergeState escolhe o registro mais recente', () => {
  const { mergeState } = setup();
  const merged = mergeState(
    { actions: [{ id: 'a', title: 'Antigo', updatedAt: '2026-01-01T00:00:00.000Z' }] },
    { actions: [{ id: 'a', title: 'Novo', updatedAt: '2026-02-01T00:00:00.000Z' }] },
  );
  assert.equal(merged.actions[0].title, 'Novo');
});

test('mergeState preserva a conclusão mais recente da ação', () => {
  const { mergeState } = setup();
  const merged = mergeState(
    { actions: [{ id: 'a', completed: true, completedAt: '2026-02-01', completionChangedAt: '2026-02-01T00:00:00.000Z' }] },
    { actions: [{ id: 'a', completed: false, completedAt: '', completionChangedAt: '2026-01-01T00:00:00.000Z' }] },
  );
  assert.equal(merged.actions[0].completed, true);
  assert.equal(merged.actions[0].completedAt, '2026-02-01');
});

test('mergeState prioriza passos tocados no histórico de rotinas', () => {
  const { mergeState } = setup();
  const merged = mergeState(
    {
      history: {
        '2026-12-10': {
          updatedAt: '2026-12-10T10:00:00.000Z',
          routines: { r1: { items: [{ id: 's1', done: false, touched: false, changedAt: '' }] } },
          excludedRoutines: {},
        },
      },
    },
    {
      history: {
        '2026-12-10': {
          updatedAt: '2026-12-10T09:00:00.000Z',
          routines: { r1: { items: [{ id: 's1', done: true, touched: true, changedAt: '2026-12-10T09:00:00.000Z' }] } },
          excludedRoutines: {},
        },
      },
    },
  );
  assert.equal(merged.history['2026-12-10'].routines.r1.items[0].done, true);
  assert.equal(merged.history['2026-12-10'].routines.r1.items[0].touched, true);
});

test('mergeState prioriza conclusão tocada no histórico de tarefas', () => {
  const { mergeState } = setup();
  const merged = mergeState(
    {
      taskHistory: {
        '2026-12-10': {
          updatedAt: '2026-12-10T10:00:00.000Z',
          tasks: { t1: { done: false, doneTouched: false, items: [] } },
          excludedTasks: {},
        },
      },
    },
    {
      taskHistory: {
        '2026-12-10': {
          updatedAt: '2026-12-10T09:00:00.000Z',
          tasks: { t1: { done: true, doneTouched: true, doneChangedAt: '2026-12-10T09:00:00.000Z', items: [] } },
          excludedTasks: {},
        },
      },
    },
  );
  assert.equal(merged.taskHistory['2026-12-10'].tasks.t1.done, true);
  assert.equal(merged.taskHistory['2026-12-10'].tasks.t1.doneTouched, true);
});

test('mergeState usa a nota mais recente por data', () => {
  const { mergeState } = setup();
  const merged = mergeState(
    { dayNotes: { '2026-12-10': { text: 'Antiga', updatedAt: '2026-01-01' } } },
    { dayNotes: { '2026-12-10': { text: 'Nova', updatedAt: '2026-02-01' } } },
  );
  assert.equal(merged.dayNotes['2026-12-10'].text, 'Nova');
});

test('mergeState mescla medidas e esmaltes pelo updatedAt', () => {
  const { mergeState } = setup();
  const merged = mergeState(
    {
      measurements: [{ id: 'm1', weightKg: 70, updatedAt: '2026-01-01' }],
      esmalteEntries: [{ id: 'e1', name: 'Antigo', updatedAt: '2026-01-01' }],
    },
    {
      measurements: [{ id: 'm1', weightKg: 71, updatedAt: '2026-02-01' }],
      esmalteEntries: [{ id: 'e1', name: 'Novo', updatedAt: '2026-02-01' }],
    },
  );
  assert.equal(merged.measurements[0].weightKg, 71);
  assert.equal(merged.esmalteEntries[0].name, 'Novo');
});

test('mergeState escolhe os ícones e o layout mais recentes', () => {
  const { mergeState } = setup();
  const merged = mergeState(
    { menuIcons: { home: 'A' }, menuIconsUpdatedAt: '2026-01-01', menuLayout: { order: ['a'], hidden: [], updatedAt: '2026-01-01' } },
    { menuIcons: { home: 'B' }, menuIconsUpdatedAt: '2026-02-01', menuLayout: { order: ['b'], hidden: ['a'], updatedAt: '2026-02-01' } },
  );
  assert.equal(merged.menuIcons.home, 'B');
  assert.deepEqual(merged.menuLayout.order, ['b']);
  assert.deepEqual(merged.menuLayout.hidden, ['a']);
});

test('mergeState com actionBackup ignora ações de lazer vazias', () => {
  const { mergeState } = setup();
  const merged = mergeState(
    {},
    {
      actions: [
        { id: 'l1', leisure: true, title: 'Vazia', deleted: false },
        { id: 'l2', leisure: true, title: 'Backlog', backlog: true, parentId: 'p', deleted: false },
      ],
    },
    { actionBackup: true },
  );
  assert.deepEqual(merged.actions.map(action => action.id), ['l2']);
  assert.equal(merged.actions[0].parentId, '');
});
