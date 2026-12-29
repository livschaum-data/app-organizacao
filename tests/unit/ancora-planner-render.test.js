const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const plannerModule = require('../../js/render/planner.js');

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    dataset: {},
    classList: {
      toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    setAttribute() {},
    querySelector: () => null,
    querySelectorAll: () => [],
  };
}

function setup(state, options = {}) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const base = {
    getState: () => state,
    getSelectedDate: () => options.selectedDate || '2026-12-13',
    getSelectedWeekDate: () => '2026-12-13',
    getTimelineView: () => options.timelineView || 'day',
    getSelectedWeeklyView: () => 'days',
    getSelectedMonthlyMonth: () => '2026-12',
    getSelectedMonthlyView: () => 'weeks',
    getRenderedNotesDate: () => '',
    setRenderedNotesDate: () => {},
    $,
    $$: () => [],
    isoToday: () => '2026-12-13',
    safeDate: core.safeDate,
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    weekDates: core.weekDates,
    monthlyWeeksFor: core.monthlyWeeksFor,
    monthWeekLabel: week => `Semana ${week}`,
    monthWeekNumber: core.monthWeekNumber,
    monthWeekRange: core.monthWeekRange,
    monthWeekMatches: core.monthWeekMatches,
    dayIsScheduled: (routine, date) => (routine.weekdays || []).includes(core.safeDate(date).getDay()),
    weeklyHeaders: () => '',
    dayStatus: () => ({ past: false, routinePending: false, taskPending: false }),
    renderDayStatus: () => {},
    ensureDay: options.ensureDay || (() => ({ routines: {}, finalized: false })),
    ensureTaskDay: options.ensureTaskDay || (() => ({ tasks: {} })),
    orderedAreas: () => state.areas || [],
    scheduledRoutines: () => [],
    dailyViewOfGroup: options.dailyViewOfGroup || (() => 'primary'),
    groupInTimeline: options.groupInTimeline || (() => false),
    groupInWeeklyTimeline: options.groupInWeeklyTimeline || (() => false),
    groupInWeeklyDays: () => false,
    groupInWeeklyGroups: () => false,
    groupInMonthlyWeeks: () => false,
    groupInMonthly: () => false,
    taskIsConsultation: () => false,
    taskFrequencyGroup: () => 'weekly',
    taskIsVisibleOnDay: () => false,
    taskGroup: () => '',
    monthlyTaskGroups: () => '',
    blockGroup: () => '',
    actionAppearsOnDay: options.actionAppearsOnDay || (() => false),
    actionDisplayTitle: action => action?.title || '',
    actionIsScheduled: () => false,
    actionDueDate: () => '',
    leisureIsScheduled: () => false,
    leisureDisplayTitle: action => action?.title || '',
    leisureItemStatus: () => 'wishlist',
    leisureStatusClass: () => 'is-wishlist',
    leisureStatusLabel: () => '',
    leisureInCalendar: () => false,
    leisureFinishedDate: () => '',
    leisureStartedDate: () => '',
    leisureEpisodeProgress: () => ({ watched: 0, total: 0, percent: 0 }),
    overdueTaskOccurrences: options.overdueTaskOccurrences || (() => []),
    overdueTaskOccurrencesInWeek: options.overdueTaskOccurrencesInWeek || (() => []),
    overdueTaskOccurrencesInMonth: options.overdueTaskOccurrencesInMonth || (() => []),
    overdueActions: () => [],
    occurrenceOverdueInstances: () => [],
    occurrenceAppearsOn: () => false,
    occurrenceVisibleOnDate: () => false,
    occurrenceCompletedOn: () => false,
    occurrenceViewDatesInMonth: () => [],
    occurrenceVisibleInMonth: () => false,
    activeHabits: () => [],
    habitDoneOn: () => false,
    habitProgress: () => ({ percent: null, expected: 0, done: 0 }),
    taskIsQuantityHabit: () => false,
    habitQuantityAmount: () => 0,
    habitAmountLabel: value => String(value),
    habitUnitOf: () => 'vezes',
    habitQuantityTargetOf: () => 1,
    habitQuantityTargetLabel: () => '1/vez',
    habitQuantityWeekStats: () => ({ amount: 0, expected: 0, percent: null }),
    projectAreaColor: () => '#6657e8',
    projectOccurrenceEntriesForDate: () => [],
    projectOccurrencePlannerRow: () => '',
    projectOccurrenceCard: () => '',
    projectOccurrenceCompactChip: () => '',
    projectOccurrenceGroupItem: () => '',
    projectOccurrenceItems: () => [],
    projectOccurrenceFlags: () => '',
    resetPostponedOriginsCache: () => {},
    plannerDoneMark: () => '',
    anchorAreaLink: () => '',
    anchorPlanningCard: () => '',
    anchorTypeLink: () => '',
    anchorAppearsInMonth: () => false,
    anchorDatesInMonth: () => [],
    anchorHasSchedule: () => false,
    taskWeekSnapshot: () => ({}),
    taskSnapshots: () => [],
    taskOccurrenceStatus: () => 'open',
    taskPostponementBadge: () => '',
    blockStatusOf: () => '',
    blockStatusLabel: () => '',
    taskIsScheduled: () => false,
    TASK_FREQUENCY_LABELS: { daily: 'Diária', weekly: 'Semanal' },
    TASK_FREQUENCY_PLURAL: { daily: 'Diárias', weekly: 'Semanais' },
    MONTHLY_TASK_FREQUENCIES: [],
    WEEKDAYS: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    AREA_ICONS: {},
    OCCURRENCE_TYPES: {},
    plannerHeadingInk: () => '#25474c',
  };
  const deps = new Proxy(base, {
    get(target, property) {
      if (property in target) return target[property];
      return () => '';
    },
  });
  const api = plannerModule.createPlannerRender(deps);
  return { api, $, elements };
}

function baseState(extra = {}) {
  return { routines: [], history: {}, areas: [], actions: [], tasks: [], taskHistory: {}, occurrences: [], projects: [], ...extra };
}

test('weekRoutinesFor usa o histórico de dias passados', () => {
  const state = baseState({
    routines: [{ id: 'r1', name: 'Rotina atual', deleted: false, weekdays: [0, 1, 2, 3, 4, 5, 6] }],
    history: {
      '2026-12-10': {
        routines: { r1: { routineId: 'r1', name: 'Rotina histórica', icon: '☀', items: [] } },
        excludedRoutines: {},
        finalized: true,
      },
    },
  });
  const { api } = setup(state);
  const entries = api.weekRoutinesFor('2026-12-10');
  assert.equal(entries[0].name, 'Rotina histórica');
});

test('weekRoutinesFor respeita exclusões e dias agendados', () => {
  const state = baseState({
    routines: [
      { id: 'r1', name: 'Rotina', deleted: false, weekdays: [0, 1, 2, 3, 4, 5, 6] },
      { id: 'r2', name: 'Excluída', deleted: false, weekdays: [0, 1, 2, 3, 4, 5, 6] },
    ],
    history: { '2026-12-13': { routines: {}, excludedRoutines: { r2: '2026-12-13T10:00:00.000Z' }, finalized: false } },
  });
  const { api } = setup(state);
  const entries = api.weekRoutinesFor('2026-12-13');
  assert.deepEqual(entries.map(entry => entry.id), ['r1']);
});

test('renderWeekly preenche a grade semanal', () => {
  const originalDocument = global.document;
  global.document = { activeElement: null };
  try {
    const state = baseState({
      routines: [{ id: 'r1', name: 'Rotina', icon: '☀', deleted: false, weekdays: [0, 1, 2, 3, 4, 5, 6] }],
    });
    const { api, $ } = setup(state);
    api.renderWeekly();
    assert.ok($('#weekly-grid').innerHTML.length > 0);
  } finally {
    global.document = originalDocument;
  }
});

test('renderPlanner posiciona cada card de tarefas vencidas pela sua própria configuração', () => {
  const originalDocument = global.document;
  global.document = { activeElement: null };
  try {
    const state = baseState();
    const views = { 'overdue-day': 'primary', 'overdue-week': 'secondary', 'overdue-month': 'primary' };
    const makeEntry = (id, name) => ({ date: '2026-12-10', id, task: { taskId: id, name, frequency: 'weekly' } });
    const { api, $ } = setup(state, {
      dailyViewOfGroup: key => views[key] || 'secondary',
      overdueTaskOccurrences: () => [makeEntry('day-task', 'Tarefa do dia vencida')],
      overdueTaskOccurrencesInWeek: () => [makeEntry('week-task', 'Tarefa da semana vencida')],
      overdueTaskOccurrencesInMonth: () => [makeEntry('month-task', 'Tarefa do mês vencida')],
    });
    api.renderPlanner();
    const primary = $('#planner-grid').innerHTML;
    const secondary = $('#planner-secondary-grid').innerHTML;
    assert.match(primary, /Tarefas vencidas dia/);
    assert.match(primary, /Tarefa do dia vencida/);
    assert.match(primary, /Tarefas vencidas mês/);
    assert.match(primary, /Tarefa do mês vencida/);
    assert.doesNotMatch(primary, /Tarefas vencidas semana/);
    assert.doesNotMatch(primary, /Tarefa da semana vencida/);
    assert.match(secondary, /Tarefas vencidas semana/);
    assert.match(secondary, /Tarefa da semana vencida/);
    assert.doesNotMatch(secondary, /Tarefas vencidas dia/);
    assert.doesNotMatch(secondary, /Tarefas vencidas mês/);
  } finally {
    global.document = originalDocument;
  }
});

test('renderTimeline no modo semana monta colunas dos dias, dia todo e horários', () => {
  const state = baseState({
    areas: [{ id: 'area-1', name: 'Casa', color: '#8eada8', timelineView: true }],
    anchors: [{ id: 'a1', areaId: 'area-1', title: 'Alongar', icon: '⚓', weekdays: [0, 1, 2, 3, 4, 5, 6] }],
    routines: [{ id: 'r1', name: 'Rotina da manhã', icon: '☀', color: '#e8a59c', scheduledTime: '08:00', durationMinutes: 60, weekdays: [0, 1, 2, 3, 4, 5, 6], deleted: false, items: [] }],
  });
  const { api, $ } = setup(state, {
    timelineView: 'week',
    groupInWeeklyTimeline: key => key === 'routines',
    ensureDay: () => ({
      routines: { r1: { routineId: 'r1', name: 'Rotina da manhã', icon: '☀', color: '#e8a59c', scheduledTime: '08:00', durationMinutes: 60, items: [] } },
      finalized: false,
    }),
  });
  api.renderTimeline();
  const html = $('#planner-timeline').innerHTML;
  assert.match(html, /timeline-week/);
  assert.equal((html.match(/data-timeline-week-date=/g) || []).length, 7);
  assert.equal((html.match(/data-timeline-week-day=/g) || []).length, 7);
  assert.match(html, /O dia todo/);
  assert.match(html, /Alongar/);
  assert.equal((html.match(/data-timeline-routine="r1"/g) || []).length, 7);
  assert.match(html, /08:00/);
  assert.match(html, /data-timeline-now/);
  assert.equal($('#timeline-heading').textContent, 'Sua semana, hora a hora.');
});
