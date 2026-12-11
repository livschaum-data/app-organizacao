const test = require('node:test');
const assert = require('node:assert/strict');
const renderModule = require('../../js/render/tasks.js');

function createRenderers(state) {
  return renderModule.createTasksRender({
    getState: () => state,
    getSelectedDate: () => '2026-12-11',
    getTaskManageSort: () => ({ key: 'name', dir: 'asc' }),
    dailyViewOfGroup: () => 'primary',
    orderedActionAreas: () => state.actionAreas,
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    fmtDate: value => String(value),
    monthWeekLabel: week => `Semana ${week}`,
    WEEKDAYS: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    TASK_FREQUENCY_LABELS: { weekly: 'Semanal', monthly: 'Mensal' },
    TASK_FREQUENCY_PLURAL: { weekly: 'Semanais', monthly: 'Mensais' },
    MONTHLY_TASK_FREQUENCIES: ['monthly', 'bimonthly', 'quarterly', 'semiannual', 'annual'],
    taskIsVisibleOnDay: () => true,
    taskIsConsultation: task => task.consultation === true,
    taskFrequencyLabel: frequency => frequency === 'monthly' ? 'Mensal' : 'Semanal',
    blockStatusOf: task => task.blockStatus || '',
    blockStatusLabel: status => status === 'realized' ? 'Realizado' : 'Pendente',
    taskPostponementHistory: () => [],
    postponedDestinationInfo: () => null,
    taskOccurrenceInfoClass: () => '',
    plannerHeadingInk: () => '#25474c',
    taskIsScheduled: () => true,
  });
}

function baseState(extra = {}) {
  return {
    tasks: [],
    actionAreas: [],
    ...extra,
  };
}

test('taskRow escapa o nome e expõe o id da tarefa', () => {
  const state = baseState();
  const render = createRenderers(state);
  const html = render.taskRow({ taskId: 't1', name: '<Tarefa>', icon: '✓', done: false });
  assert.match(html, /&lt;Tarefa&gt;/);
  assert.match(html, /data-open-task="t1"/);
});

test('taskAreaName encontra a área pelo catálogo da tarefa', () => {
  const state = baseState({
    tasks: [{ id: 't1', areaId: 'a1' }],
    actionAreas: [{ id: 'a1', name: 'Casa', color: '#fff', deleted: false }],
  });
  const render = createRenderers(state);
  assert.equal(render.taskAreaName({ taskId: 't1' }), 'Casa');
});

test('taskManageTableHtml monta cabeçalhos e linha da tabela', () => {
  const state = baseState({
    tasks: [{ id: 't1', name: 'Tarefa', frequency: 'weekly', kind: 'regular', weekdays: [1], items: [], startDate: '2026-01-01' }],
  });
  const render = createRenderers(state);
  const html = render.taskManageTableHtml(state.tasks);
  assert.match(html, /<th scope="col"/);
  assert.match(html, /Tarefa/);
  assert.match(html, /data-edit-task="t1"/);
});

test('taskPlanningCard mostra a semana e os dias', () => {
  const state = baseState();
  const render = createRenderers(state);
  const html = render.taskPlanningCard({ id: 't1', name: 'Tarefa', icon: '✓', monthWeek: 2, weekdays: [1, 3] });
  assert.match(html, /Semana 2/);
  assert.match(html, /Seg, Qua/);
  assert.match(html, /data-edit-task="t1"/);
});
