const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const eventsModule = require('../../js/ancora-projects-events.js');

function fakeElement() {
  return {
    value: '',
    dataset: {},
    onclick: null,
    onchange: null,
    listeners: {},
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); },
    close() {},
    showModal() {},
    focus() {},
  };
}

function setup() {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const documentHandlers = [];
  const originalDocument = global.document;
  global.document = {
    addEventListener(type, handler) { if (type === 'click') documentHandlers.push(handler); },
    querySelector: () => null,
  };
  const state = {
    projectView: 'progress', calendarMonth: '2026-12', projectMonth: '2026-12',
    editMode: false, historyId: '', ganttGroup: 'month', showGantt: true,
    habitWeek: '2026-12-13', habitMonth: '2026-12', activeProject: '',
    activeTask: '', activeTaskProject: '', activityMonth: '2026-12',
  };
  const calls = { setView: [], render: 0, openProject: 0, saveHabit: 0, renderHabit: 0 };
  eventsModule.bindProjectsEvents({
    getProjectViewState: () => state.projectView,
    setProjectViewState: value => { state.projectView = value; },
    getSelectedProjectCalendarMonth: () => state.calendarMonth,
    setSelectedProjectCalendarMonth: value => { state.calendarMonth = value; },
    getSelectedProjectMonth: () => state.projectMonth,
    setSelectedProjectMonth: value => { state.projectMonth = value; },
    getProjectMonthEditMode: () => state.editMode,
    setProjectMonthEditMode: value => { state.editMode = value; },
    getSelectedProjectHistoryId: () => state.historyId,
    setSelectedProjectHistoryId: value => { state.historyId = value; },
    getGanttGroup: () => state.ganttGroup,
    setGanttGroup: value => { state.ganttGroup = value; },
    getShowGanttTasks: () => state.showGantt,
    setShowGanttTasks: value => { state.showGantt = value; },
    getSelectedHabitWeekDate: () => state.habitWeek,
    setSelectedHabitWeekDate: value => { state.habitWeek = value; },
    getSelectedHabitMonth: () => state.habitMonth,
    setSelectedHabitMonth: value => { state.habitMonth = value; },
    getActiveProjectId: () => state.activeProject,
    setActiveProjectId: value => { state.activeProject = value; },
    getActiveProjectTaskId: () => state.activeTask,
    setActiveProjectTaskId: value => { state.activeTask = value; },
    getActiveProjectTaskProjectId: () => state.activeTaskProject,
    setActiveProjectTaskProjectId: value => { state.activeTaskProject = value; },
    getSelectedProjectActivityMonth: () => state.activityMonth,
    setSelectedProjectActivityMonth: value => { state.activityMonth = value; },
    getProjectMonthNoteTimer: () => null,
    setProjectMonthNoteTimer: () => {},
    getProjectRecurrenceFilterSaved: () => '',
    setProjectRecurrenceFilterSaved: () => {},
    $,
    $$: () => [],
    isoToday: () => '2026-12-13',
    safeDate: core.safeDate,
    stamp: () => '2026-12-13T12:00:00.000Z',
    toast: () => {},
    saveLocal: () => {},
    renderProjects: () => { calls.render++; },
    setProjectView: value => { calls.setView.push(value); state.projectView = value; },
    projectCalendarView: () => '',
    showProjectClosePreview: () => {},
    reopenProjectMonthHistory: () => {},
    openProjectDialog: () => { calls.openProject++; },
    saveProject: () => {},
    deleteProject: () => {},
    projectList: () => [],
    projectValue: value => value,
    progressInputValue: value => value,
    updateProjectProgressMode: () => {},
    readHistoryEditor: () => ({}),
    applyStatusHistoryEditor: () => {},
    updateProjectTaskRecurrence: () => {},
    updateProjectTaskProgressMode: () => {},
    taskTypeIsHabit: () => false,
    saveProjectTask: () => {},
    deleteProjectTask: () => {},
    saveProjectOccurrence: () => {},
    renderProjectFocus: () => {},
    renderProjectActivity: () => {},
    renderHabitDetail: () => { calls.renderHabit++; },
    openProjectFocus: () => {},
    openProjectOccurrence: () => {},
    openProjectActivity: () => {},
    openProjectTaskDialog: () => {},
    toggleProjectTask: () => {},
    moveProjectTask: () => {},
    refreshProjectCardStatus: () => {},
    refreshTaskStatusRow: () => {},
    findProjectTask: () => ({ project: null, task: null }),
    taskIsHabit: () => false,
    applyProjectHistoryDraft: () => {},
    projectHistoryChart: () => {},
    startProjectHistoryRowEdit: () => {},
    saveProjectHistoryRow: () => {},
    cancelProjectHistoryRow: () => {},
    openProjectMonthEditor: () => {},
    saveProjectMonthEdits: () => {},
    closeProjectMonthFromEditor: () => {},
    confirmProjectClosePreview: () => {},
    deleteProjectOccurrence: () => {},
    saveProjectNotes: () => {},
    renderProjectMonthNotes: () => {},
    projectNotePreview: () => '',
    openNewHabitDialog: () => {},
    commitHabitQuantity: () => {},
    openHabitDetail: () => {},
    toggleHabitDate: () => {},
    shiftProgressMonth: (value) => value,
    saveHabitQuantity: () => { calls.saveHabit++; },
    openProjects: new Set(),
    collapsedRecurringTasks: new Set(),
    collapsedProjectHistory: new Set(),
    expandedProjectTasks: new Set(),
    projectHistoryEditTargets: new Set(),
    projectHistorySnapshots: new Map(),
    projectNoteDirty: new Set(),
    projectOpenNoteMonths: new Set(),
    projectExtraNoteMonths: new Set(),
  });
  return { elements, calls, state, documentHandlers, restore: () => { global.document = originalDocument; } };
}

function eventWith(map) {
  return { preventDefault() {}, target: { closest: selector => map[selector] || null, matches: () => false } };
}

test('bindProjectsEvents troca a aba de projetos', () => {
  const { calls, state, documentHandlers, restore } = setup();
  try {
    const handler = documentHandlers[0];
    handler(eventWith({ '.project-tab': { dataset: { projectView: 'gantt' } } }));
    assert.deepEqual(calls.setView, ['gantt']);
    assert.equal(state.projectView, 'gantt');
  } finally {
    restore();
  }
});

test('bindProjectsEvents abre o diálogo de projeto', () => {
  const { elements, calls, restore } = setup();
  try {
    elements.get('#add-project').onclick();
    assert.equal(calls.openProject, 1);
  } finally {
    restore();
  }
});

test('bindProjectsEvents navega pelo mês do projeto', () => {
  const { elements, state, calls, restore } = setup();
  try {
    for (const handler of elements.get('#projects-content').listeners.click) handler(eventWith({
      '[data-project-month-shift]': { dataset: { projectMonthShift: '1' } },
    }));
    assert.equal(state.projectMonth, '2027-01');
    assert.equal(calls.render, 1);
  } finally {
    restore();
  }
});

test('bindProjectsEvents navega pela semana de hábitos', () => {
  const { elements, state, calls, restore } = setup();
  try {
    for (const handler of elements.get('#projects-content').listeners.click) handler(eventWith({
      '[data-habit-week-shift]': { dataset: { habitWeekShift: '1' } },
    }));
    assert.equal(state.habitWeek, '2026-12-20');
    assert.equal(calls.render, 1);
  } finally {
    restore();
  }
});

test('bindProjectsEvents envia o formulário de quantidade', () => {
  const { elements, calls, restore } = setup();
  try {
    for (const handler of elements.get('#habit-quantity-form').listeners.submit) handler({ preventDefault() {} });
    assert.equal(calls.saveHabit, 1);
  } finally {
    restore();
  }
});
