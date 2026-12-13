const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const habitsUIModule = require('../../js/ancora-habits-ui.js');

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
    focus() {},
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
  let activeHabitId = null;
  let activeHabitProjectId = null;
  let selectedHabitMonth = '2026-12';
  let selectedHabitWeekDate = '2026-12-13';
  const calls = { saves: 0, projects: 0, planner: 0, weekly: 0, monthly: 0, toast: [], opened: [] };
  const projectList = () => state.projects.filter(project => !project.deleted);
  const findProjectTask = (projectId, taskId) => {
    const project = projectList().find(item => item.id === projectId);
    return { project, task: project?.tasks.find(item => item.id === taskId && !item.deleted) };
  };
  const taskIsHabit = task => task?.type === 'Hábito';
  const taskIsQuantityHabit = task => task?.habitTracking === 'quantity';
  const habitDoneOn = (task, date) => (task.occurrences || []).some(item => item.date === date && item.result === 'realized');
  const habitQuantityAmount = (task, date) => (task.occurrences || []).filter(item => item.date === date).reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const api = habitsUIModule.createHabitsUI({
    getActiveHabitId: () => activeHabitId,
    setActiveHabitId: value => { activeHabitId = value; },
    getActiveHabitProjectId: () => activeHabitProjectId,
    setActiveHabitProjectId: value => { activeHabitProjectId = value; },
    getSelectedHabitMonth: () => selectedHabitMonth,
    setSelectedHabitMonth: value => { selectedHabitMonth = value; },
    getSelectedHabitWeekDate: () => selectedHabitWeekDate,
    setSelectedHabitWeekDate: value => { selectedHabitWeekDate = value; },
    $,
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    weekDates: core.weekDates,
    safeDate: core.safeDate,
    toast: message => { calls.toast.push(message); },
    saveLocal: () => { calls.saves++; },
    projectList,
    projectAreaColor: () => '#6657e8',
    projectMonthKey: date => String(date || '2026-12-13').slice(0, 7).replace('-', ''),
    projectMonthState: () => ({ key: 'open', label: 'Aberto' }),
    projectMonthClosed: () => false,
    projectMonthEverClosed: () => false,
    projectFrequencyLabel: () => 'Diária',
    findProjectTask,
    taskIsHabit,
    taskIsQuantityHabit,
    taskStatusForMonth: () => 'Em andamento',
    taskProgressForMonth: () => 50,
    canRecalculateTaskHistory: () => true,
    PROJECT_EXCLUDED_STATUSES: new Set(),
    isStandByProgressMonth: () => false,
    projectMonthFrozen: () => false,
    activeHabits: () => projectList().flatMap(project => project.tasks.filter(task => taskIsHabit(task) && !task.deleted).map(task => ({ project, task }))),
    habitMonthStats: () => ({ percent: 50, expected: 10, done: 5, prorated: true, amount: 5, expectedAmount: 10 }),
    habitConsistencyStats: () => ({ percent: 60, detail: '3m', monthsUsed: 3 }),
    habitProgress: () => ({ expected: 10, done: 5, prorated: true, amount: 5, expectedAmount: 10 }),
    habitDoneOn,
    habitTargetOf: () => 10,
    habitUnitOf: () => 'vezes',
    habitQuantityTargetOf: () => 2,
    habitQuantityTargetLabel: () => '2 vezes/dia',
    habitQuantityPeriodShort: () => 'dia',
    habitAmountLabel: value => String(value),
    habitQuantityAmount,
    habitQuantityDailyTarget: () => 2,
    habitQuantityWeekStats: () => ({ amount: 4, expected: 6, percent: 66 }),
    defaultHabitTarget: () => 10,
    openProjectTaskDialog: (taskId, projectId) => { calls.opened.push({ taskId, projectId }); },
    updateProjectTaskRecurrence: () => {},
    renderProjects: () => { calls.projects++; },
    renderPlanner: () => { calls.planner++; },
    renderWeekly: () => { calls.weekly++; },
    renderMonthly: () => { calls.monthly++; },
  });
  return { api, $, calls, getActiveHabitId: () => activeHabitId, getSelectedMonth: () => selectedHabitMonth };
}

function baseState(extra = {}) {
  return {
    projects: [{
      id: 'p1',
      code: '1',
      title: 'Projeto',
      areaId: 'casa',
      startDate: '2026-12-01',
      endDate: '',
      deleted: false,
      tasks: [{
        id: 'h1',
        projectId: 'p1',
        type: 'Hábito',
        title: 'Beber água',
        code: '1-1',
        status: 'Em andamento',
        frequency: 'daily',
        recurring: true,
        habitTarget: 10,
        habitTracking: 'check',
        startDate: '2026-12-01',
        occurrences: [{ id: 'o1', date: '2026-12-13', result: 'realized' }],
        history: {},
        deleted: false,
      }],
    }],
    ...extra,
  };
}

test('habitConsistencyBadge mostra a consistência 3m', () => {
  const { api } = setup(baseState());
  const html = api.habitConsistencyBadge({ type: 'Hábito' }, '2026-12');
  assert.match(html, /3m 60%/);
});

test('renderHabitsView monta a tabela semanal', () => {
  const { api } = setup(baseState());
  const html = api.renderHabitsView();
  assert.match(html, /Beber água/);
  assert.match(html, /data-toggle-habit="h1"/);
  assert.match(html, /Consistência 3m/);
});

test('openHabitDetail ativa o hábito e o mês', () => {
  const { api, getActiveHabitId, getSelectedMonth, $ } = setup(baseState());
  api.openHabitDetail('h1', 'p1', '2026-11');
  assert.equal(getActiveHabitId(), 'h1');
  assert.equal(getSelectedMonth(), '2026-11');
  assert.equal($('#habit-detail-dialog').open, true);
});

test('renderHabitDetail preenche título, resumo e calendário', () => {
  const state = baseState();
  const { api, $ } = setup(state);
  api.openHabitDetail('h1', 'p1', '2026-12');
  api.renderHabitDetail();
  assert.match($('#habit-detail-title').textContent, /Beber água/);
  assert.match($('#habit-detail-summary').innerHTML, /Aderência/);
  assert.match($('#habit-detail-calendar').innerHTML, /habit-month-day/);
});

test('toggleHabitDate desmarca e marca o hábito', () => {
  const state = baseState();
  const { api, calls } = setup(state);
  api.toggleHabitDate('p1', 'h1', '2026-12-13');
  assert.equal(state.projects[0].tasks[0].occurrences.length, 0);
  assert.equal(calls.projects, 1);
  api.toggleHabitDate('p1', 'h1', '2026-12-13');
  assert.equal(state.projects[0].tasks[0].occurrences.length, 1);
  assert.match(calls.toast.at(-1), /Hábito marcado/);
});

test('commitHabitQuantity registra a quantidade do dia', () => {
  const state = baseState();
  state.projects[0].tasks[0].habitTracking = 'quantity';
  const { api, calls } = setup(state);
  const task = state.projects[0].tasks[0];
  const project = state.projects[0];
  assert.equal(api.commitHabitQuantity(task, project, '2026-12-12', 3), true);
  const entry = task.occurrences.find(item => item.date === '2026-12-12');
  assert.equal(entry.amount, 3);
  assert.equal(calls.saves, 1);
});

test('saveHabitQuantity lê o formulário e fecha o diálogo', () => {
  const state = baseState();
  state.projects[0].tasks[0].habitTracking = 'quantity';
  const { api, $, calls } = setup(state);
  $('#habit-quantity-task').value = 'h1';
  $('#habit-quantity-project').value = 'p1';
  $('#habit-quantity-date').value = '2026-12-12';
  $('#habit-quantity-amount').value = '4';
  api.saveHabitQuantity({ preventDefault() {} });
  const entry = state.projects[0].tasks[0].occurrences.find(item => item.date === '2026-12-12');
  assert.equal(entry.amount, 4);
  assert.equal($('#habit-quantity-dialog').open, false);
  assert.match(calls.toast.at(-1), /Quantidade registrada/);
});

test('openNewHabitDialog abre o diálogo de atividade', () => {
  const { api, calls } = setup(baseState());
  api.openNewHabitDialog();
  assert.deepEqual(calls.opened, [{ taskId: '', projectId: 'p1' }]);
});
