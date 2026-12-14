const test = require('node:test');
const assert = require('node:assert/strict');
const projectsModule = require('../../js/ancora-projects.js');

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    open: false,
    dataset: {},
    parentElement: null,
    classList: {
      toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    querySelectorAll: () => [],
    querySelector: () => null,
    reset() {},
    close() { this.open = false; },
    showModal() { this.open = true; },
    style: { setProperty() {} },
  };
}

function setup(state, options = {}) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const $$ = () => [];
  let projectView = options.projectView || 'progress';
  let selectedProjectMonth = '2026-12';
  let projectMonthEditMode = false;
  const calls = { save: 0, render: 0 };
  const api = projectsModule.createProjects({
    getState: () => state,
    getProjectViewState: () => projectView,
    setProjectViewState: value => { projectView = value; },
    getSelectedProjectHistoryId: () => '',
    setSelectedProjectHistoryId: () => {},
    getProjectMonthEditMode: () => projectMonthEditMode,
    setProjectMonthEditMode: value => { projectMonthEditMode = value; },
    getSelectedProjectCalendarMonth: () => '2026-12',
    setSelectedProjectCalendarMonth: () => {},
    getSelectedProjectMonth: () => selectedProjectMonth,
    setSelectedProjectMonth: value => { selectedProjectMonth = value; },
    getActiveProjectId: () => '',
    setActiveProjectId: () => {},
    getProjectMonthNoteTimer: () => null,
    setProjectMonthNoteTimer: () => {},
    getShowGanttTasks: () => true,
    setShowGanttTasks: () => {},
    getGanttGroup: () => 'month',
    setGanttGroup: () => {},
    getProjectGanttScrollLeft: () => 0,
    setProjectGanttScrollLeft: () => {},
    getActiveProjectTaskId: () => '',
    setActiveProjectTaskId: () => {},
    getActiveProjectTaskProjectId: () => '',
    setActiveProjectTaskProjectId: () => {},
    getSelectedProjectActivityMonth: () => '2026-12',
    setSelectedProjectActivityMonth: () => {},
    expandedProjectTasks: new Set(),
    projectHistoryEditTargets: new Set(),
    projectHistorySnapshots: new Map(),
    collapsedRecurringTasks: new Set(),
    collapsedProjectHistory: new Set(),
    projectNoteDirty: new Set(),
    projectOpenNoteMonths: new Set(),
    projectExtraNoteMonths: new Set(),
    openProjects: new Set(),
    $,
    $$,
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    safeDate: value => new Date(value),
    weekDates: () => ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'],
    monthWeekLabel: week => `Semana ${week}`,
    monthWeekRange: () => [new Date('2026-12-01'), new Date('2026-12-07')],
    monthWeekMatches: () => true,
    setupTopScroll: () => {},
    releaseTopScrolls: () => {},
    toast: () => {},
    confirm: () => true,
    saveLocal: () => { calls.save++; },
    scheduleLocalSave: () => {},
    renderPlanner: () => {},
    renderWeekly: () => {},
    renderMonthly: () => {},
    renderTaskWeekly: () => {},
    renderHabitsView: () => '<div class="habits-stub"></div>',
    renderHabitDetail: () => {},
    habitConsistencyBadge: () => '',
    taskIsHabit: () => false,
    taskIsQuantityHabit: () => false,
    defaultHabitTarget: () => 10,
    habitQuantityDailyTarget: () => 1,
    habitMonthStats: () => ({ percent: 0, expected: 0, done: 0 }),
    habitConsistencyStats: () => ({ percent: null }),
    habitHistoryPercent: () => null,
    habitMonthDetail: () => '',
    actionAreaName: () => 'Casa',
    orderedActionAreas: () => state.actionAreas,
    areaNameKey: value => String(value).toLowerCase(),
    projectValue: value => value === '' || value === null || value === undefined ? null : Number(value),
    progressLabel: value => value === null ? '—' : `${value}%`,
    projectStatusClass: () => 'em-andamento',
    statusIsFinal: () => false,
    shiftProgressMonth: value => value,
    progressMonthKeyValue: value => String(value || ''),
    progressMonthLabel: value => String(value),
    recurringTaskProgress: () => null,
    recurringWeightedValues: () => [],
    PROJECT_EXCLUDED_STATUSES: new Set(),
    isStoredRecurringAutoValue: () => false,
    finalProgressResult: () => null,
    resolveCurrentProgress: () => ({ value: null }),
    resolveMonthProgress: () => ({ value: null }),
    resolveHistoryProgress: () => ({ value: null }),
    resolveProgress: () => ({ value: 50, origin: 'manual', detail: '' }),
    taskProgress: () => null,
    projectProgress: () => 50,
    projectTaskCalcResult: () => ({ value: null }),
    projectStatus: () => 'Em andamento',
    ownerEndDate: () => '',
    ownerStartDate: () => '',
    ownerStartPeriod: () => '',
    projectStartPeriod: () => '',
    ownerStartPeriodForExistence: () => '',
    ownerExistsInMonth: () => true,
    monthAfterCompletion: () => false,
    currentConcluidaMonth: () => false,
    completionPeriod: () => '',
    projectStatusForMonth: () => 'Em andamento',
    lastRecordedStatusAtOrBefore: () => '',
    statusForMonthOnClose: () => 'Em andamento',
    finalStatusForMonth: () => '',
    finalStatusProgress: () => null,
    ownerStatusForMonth: () => 'Em andamento',
    isStandByProgressMonth: () => false,
    standBySourceMonth: () => '',
    canRecalculateTaskHistory: () => true,
    completionEndDate: (status, end) => end,
    projectIsFinalized: () => false,
    taskStatusForMonth: () => 'Em andamento',
    taskProgressForMonth: () => 50,
    taskHistoryValue: () => null,
    projectHistoryValue: () => null,
    recurringHistoryPercent: () => null,
    projectProgressForMonth: () => 50,
    projectMonthPeriod: () => '202612',
    projectMonthClosed: () => false,
    lastClosedProjectMonth: () => '',
    projectMonthEverClosed: () => false,
    projectMonthFrozen: () => false,
    projectMonthFrozenDetail: () => '',
    projectCloseValue: () => null,
    taskCloseValue: () => null,
    TASK_FREQUENCY_LABELS: { daily: 'Diária' },
    MONTHLY_TASK_FREQUENCIES: [],
    PROGRESS_ORIGIN_META: { empty: { label: 'Vazio', short: '—', tone: 'empty', detail: '' } },
    recurrenceNextDate: () => '2026-12-14',
    taskStartLabel: () => '',
    taskEndLabel: () => '',
    projectMonthKey: date => String(date || '2026-12').slice(0, 7).replace('-', ''),
    getProjectRecurrenceFilterSaved: () => '',
    setProjectRecurrenceFilterSaved: () => {},
  });
  return { api, $, calls, setView: value => { projectView = value; } };
}

function baseState(extra = {}) {
  return {
    projects: [
      { id: 'p1', code: '1', title: 'Projeto', areaId: 'casa', order: 0, deleted: false, tasks: [] },
      { id: 'p2', code: '2', title: 'Outro', areaId: 'casa', order: 1, deleted: true, tasks: [] },
    ],
    actionAreas: [{ id: 'casa', name: 'Casa', color: '#dcebe7', order: 0, deleted: false }],
    ...extra,
  };
}

test('projectList ignora projetos excluídos', () => {
  const { api } = setup(baseState());
  assert.deepEqual(api.projectList().map(project => project.id), ['p1']);
});

test('projectAreaName e projectAreaColor usam a área', () => {
  const { api } = setup(baseState());
  const project = baseState().projects[0];
  assert.equal(api.projectAreaName(project), 'Casa');
  assert.equal(api.projectAreaColor(project), '#6657e8');
});

test('projectMonthState distingue previsão, fechado, reaberto e aberto', () => {
  const state = baseState();
  const { api } = setup(state);
  assert.equal(api.projectMonthState('2027-01').key, 'forecast');
  assert.equal(api.projectMonthState('2026-12').key, 'open');
});

test('progressInputValue, progressTrend e progressTrendMarkup', () => {
  const { api } = setup(baseState());
  assert.equal(api.progressInputValue('50'), 50);
  assert.equal(api.progressInputValue(''), '');
  assert.deepEqual(api.progressTrend(60, 50), { delta: 10, direction: 'up' });
  assert.deepEqual(api.progressTrend(50, 50), { delta: 0, direction: 'flat' });
  assert.match(api.progressTrendMarkup(60, 50), /Subiu/);
});

test('projectMatchesProgress e projectTaskTypeMatches filtram valores', () => {
  const { api } = setup(baseState());
  assert.equal(api.projectMatchesProgress(50, ''), true);
  assert.equal(api.projectMatchesProgress(null, 'missing'), true);
  assert.equal(api.projectMatchesProgress(100, '100'), true);
  assert.equal(api.projectMatchesProgress(50, '40-60'), true);
  assert.equal(api.projectTaskTypeMatches('Tarefa', 'Tarefa'), true);
  assert.equal(api.projectTaskTypeMatches('Tarefa/Hábito', 'Hábito'), true);
});

test('renderProjects delega a visão de hábitos', () => {
  const { api, $ } = setup(baseState(), { projectView: 'habits' });
  api.renderProjects();
  assert.match($('#projects-content').innerHTML, /habits-stub/);
});

test('saveProject cria um projeto', () => {
  const state = baseState();
  const { api, $, calls } = setup(state);
  $('#project-id').value = '';
  $('#project-code').value = '3';
  $('#project-title').value = 'Novo projeto';
  $('#project-description').value = '';
  $('#project-icon').value = '◈';
  $('#project-color').value = '#6657e8';
  $('#project-area').value = 'casa';
  $('#project-start').value = '';
  $('#project-end').value = '';
  $('#project-progress').value = '';
  $('#project-status').value = 'Em andamento';
  $('#project-notes').value = '';
  api.saveProject({ preventDefault() {} });
  assert.equal(state.projects.length, 3);
  assert.equal(state.projects[2].title, 'Novo projeto');
  assert.equal(calls.save, 1);
});

test('deleteProject marca como excluído', () => {
  const state = baseState();
  const { api, $, calls } = setup(state);
  $('#project-id').value = 'p1';
  api.deleteProject();
  assert.equal(state.projects[0].deleted, true);
  assert.equal(calls.save, 1);
});

test('renderProjectMonthNotes organiza os meses por ano', () => {
  const { api, $ } = setup(baseState());
  const project = { id: 'p1', monthNotes: { '2025-12': 'nota de 2025', '2026-01': 'nota de janeiro' }, monthNotesUpdatedAt: {} };
  api.renderProjectMonthNotes(project);
  const html = $('#project-focus-month-notes').innerHTML;
  const year2026 = html.indexOf('data-project-note-year="2026"');
  const year2025 = html.indexOf('data-project-note-year="2025"');
  assert.ok(year2026 >= 0 && year2025 > year2026);
  const block2025 = html.slice(year2025);
  assert.match(html.slice(year2026, year2025), /data-project-note-month="2026-01"/);
  assert.match(block2025, /data-project-note-month="2025-12"/);
  assert.doesNotMatch(block2025, /data-project-note-month="2026-01"/);
  assert.match(html, /class="project-notes-year-title">2026</);
});

test('projectNotePreview mostra a nota completa sem cortar', () => {
  const { api } = setup(baseState());
  const text = 'Nota longa com detalhes '.repeat(12).trim();
  assert.equal(api.projectNotePreview(text), text);
  assert.equal(api.projectNotePreview('   '), 'Sem nota');
  assert.equal(api.projectNotePreview('linha 1\nlinha 2'), 'linha 1\nlinha 2');
});

test('projectNotesSavedSummary evita mensagem vazia quando há notas sem data', () => {
  const { api } = setup(baseState());
  assert.equal(api.projectNotesSavedSummary({ monthNotes: { '2026-01': 'nota', '2026-02': '  ' } }), '1 mês com nota');
  assert.equal(api.projectNotesSavedSummary({ monthNotes: { '2026-01': 'a', '2026-02': 'b' } }), '2 meses com nota');
  assert.equal(api.projectNotesSavedSummary({ monthNotes: {} }), '');
  assert.match(api.projectNotesSavedSummary({ monthNotes: { '2026-01': 'nota' }, monthNotesUpdatedAt: { '2026-01': '2026-12-13T10:00:00.000Z' } }), /^Salvo por último em /);
});

test('projectNoteSavedLabel distingue nota registrada de nota vazia', () => {
  const { api } = setup(baseState());
  assert.equal(api.projectNoteSavedLabel({ monthNotes: { '2026-01': 'nota' } }, '2026-01'), 'Nota registrada');
  assert.equal(api.projectNoteSavedLabel({ monthNotes: {} }, '2026-01'), 'Ainda não salvo');
});

test('openProjectDialog preenche o formulário', () => {
  const state = baseState();
  const { api, $ } = setup(state);
  api.openProjectDialog('p1');
  assert.equal($('#project-id').value, 'p1');
  assert.equal($('#project-title').value, 'Projeto');
  assert.equal($('#project-dialog').open, true);
});
