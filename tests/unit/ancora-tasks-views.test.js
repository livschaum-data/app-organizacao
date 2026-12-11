const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const viewsModule = require('../../js/render/tasks-views.js');

function fakeElement() {
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    classList: { toggle() {} },
  };
}

function createViews(state, overrides = {}) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const views = viewsModule.createTasksViews({
    getState: () => state,
    getSelectedTaskWeekDate: () => '2026-12-11',
    getSelectedTaskMonth: () => '2026-12',
    getSelectedTaskYear: () => 2026,
    getTaskAnnualMonthlyHidden: () => false,
    $,
    weekDates: core.weekDates,
    fmtDate: value => String(value),
    isoToday: () => '2026-12-11',
    escapeHTML: value => String(value),
    taskSnapshots: () => [],
    taskIsVisibleOnDay: () => true,
    taskIsConsultation: () => false,
    blockStatusOf: () => '',
    blockStatusLabel: () => 'Pendente',
    taskPostponementBadge: () => '',
    taskPlanningCard: task => `<button data-edit-task="${task.id}">${task.name}</button>`,
    taskDatesInMonth: () => ['2026-12-01'],
    taskFrequencyLabel: () => 'Mensal',
    reconcileTaskDay: (date, day, tasks, includePast) => {
      day.tasks.reconciled = { taskId: 'reconciled', name: 'Reconciliada' };
      return true;
    },
    weeklyHeaders: () => '<th>Semana</th>',
    monthlyWeekHeader: () => '<th>Semana</th>',
    monthlyWeeksFor: core.monthlyWeeksFor,
    setupTopScroll: () => {},
    TASK_FREQUENCY_PLURAL: { monthly: 'Mensais', bimonthly: 'Bimestrais', quarterly: 'Trimestrais', semiannual: 'Semestrais', annual: 'Anuais' },
    MONTHLY_TASK_FREQUENCIES: ['monthly', 'bimonthly', 'quarterly', 'semiannual', 'annual'],
    ...overrides,
  });
  return { views, elements };
}

test('taskWeekSnapshot devolve o snapshot existente em data passada', () => {
  const existing = { tasks: { t1: { name: 'Existente' } } };
  const state = { taskHistory: { '2026-12-10': existing }, tasks: [] };
  const { views } = createViews(state);
  assert.equal(views.taskWeekSnapshot('2026-12-10'), existing);
});

test('taskWeekSnapshot reconcilia uma cópia em data futura', () => {
  const state = { taskHistory: {}, tasks: [{ id: 't1', name: 'Tarefa' }] };
  const { views } = createViews(state);
  const snapshot = views.taskWeekSnapshot('2026-12-12');
  assert.equal(snapshot.tasks.reconciled.name, 'Reconciliada');
  assert.equal(state.taskHistory['2026-12-12'], undefined);
});

test('renderTaskMonthly monta a grade com tarefa planejada', () => {
  const state = { tasks: [{ id: 't1', name: 'Mensal', frequency: 'monthly', deleted: false }] };
  const { views, elements } = createViews(state);
  views.renderTaskMonthly();
  assert.match(elements.get('#task-month-grid').innerHTML, /data-edit-task="t1"/);
});

test('renderTaskAnnual monta a tabela do ano', () => {
  const state = { tasks: [{ id: 't1', name: 'Anual', frequency: 'annual', deleted: false }] };
  const { views, elements } = createViews(state);
  views.renderTaskAnnual();
  assert.match(elements.get('#task-annual-grid').innerHTML, /task-annual-table/);
});
