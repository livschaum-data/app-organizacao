const test = require('node:test');
const assert = require('node:assert/strict');
const manageModule = require('../../js/render/tasks-manage.js');

function fakeElement() {
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    disabled: false,
    options: [],
    classList: { toggle() {} },
    setAttribute() {},
  };
}

function createManage(state) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const manage = manageModule.createTasksManage({
    getState: () => state,
    getSelectedDate: () => '2026-12-11',
    getSelectedTaskManageView: () => 'cards',
    getOpenManageTasks: () => new Set(),
    getOpenTaskHistoryDates: () => new Set(),
    $,
    $$: () => [],
    fmtDate: value => String(value),
    isoToday: () => '2026-12-11',
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    ensureTaskDay: () => ({ tasks: {}, finalized: false }),
    resetPostponedOriginsCache: () => {},
    renderDayStatus: () => {},
    taskGroup: () => '',
    monthlyTaskGroups: () => '',
    blockGroup: () => '',
    taskManageType: () => 'regular',
    orderedActionAreas: () => [],
    taskArea: () => null,
    taskFrequencyLabel: () => 'Semanal',
    taskManageTableHtml: () => '<table></table>',
    taskIsVisibleOnDay: () => true,
    taskIsRegistered: () => false,
    taskOccurrenceStatus: () => 'open',
    blockStatusOf: () => '',
    taskIsConsultation: () => false,
    postponedDestinationInfo: () => null,
    blockStatusLabel: () => 'Pendente',
    dayStatus: () => ({}),
    monthWeekLabel: week => `Semana ${week}`,
    WEEKDAYS: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    MONTHLY_TASK_FREQUENCIES: ['monthly', 'bimonthly', 'quarterly', 'semiannual', 'annual'],
  });
  return { manage, elements };
}

test('renderTasks preenche o dia e o histórico', () => {
  const state = {
    tasks: [],
    taskHistory: {
      '2026-12-10': {
        tasks: {
          t1: { taskId: 't1', name: '<Tarefa antiga>', icon: '✓', frequency: 'weekly', done: false, doneTouched: false },
        },
      },
    },
  };
  const { manage, elements } = createManage(state);
  manage.renderTasks();
  assert.match(elements.get('#finish-tasks-day').textContent, /Concluir tarefas/);
  assert.match(elements.get('#task-history-list').innerHTML, /2026-12-10/);
  assert.match(elements.get('#task-history-list').innerHTML, /&lt;Tarefa antiga&gt;/);
});

test('renderTasks mostra estado vazio sem tarefas cadastradas', () => {
  const { manage, elements } = createManage({ tasks: [], taskHistory: {} });
  manage.renderTasks();
  assert.match(elements.get('#task-manage-list').innerHTML, /Suas tarefas começam aqui/);
});
