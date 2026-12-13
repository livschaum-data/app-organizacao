const test = require('node:test');
const assert = require('node:assert/strict');
const orchestratorModule = require('../../js/render/orchestrator.js');

function setup() {
  const calls = [];
  let currentSection = 'timeline';
  let selectedDate = '2026-12-13';
  let selectedWeekDate = '2026-12-13';
  let selectedTaskWeekDate = '2026-12-13';
  let selectedActionWeekDate = '2026-12-13';
  let actionView = 'annual';
  let activeOccurrenceId = null;
  let activeOccurrenceDate = '';
  let activeOccurrenceKey = '';
  let renderedCalendarDate = '2026-12-13';
  const base = {
    getState: () => ({ occurrences: [] }),
    getCurrentSection: () => currentSection,
    setCurrentSection: value => { currentSection = value; },
    getSelectedDateValue: () => selectedDate,
    setSelectedDateValue: value => { selectedDate = value; },
    getSelectedWeekDate: () => selectedWeekDate,
    setSelectedWeekDate: value => { selectedWeekDate = value; },
    getSelectedTaskWeekDate: () => selectedTaskWeekDate,
    setSelectedTaskWeekDate: value => { selectedTaskWeekDate = value; },
    getSelectedActionWeekDate: () => selectedActionWeekDate,
    setSelectedActionWeekDate: value => { selectedActionWeekDate = value; },
    getActionView: () => actionView,
    setActionView: value => { actionView = value; },
    getActiveOccurrenceId: () => activeOccurrenceId,
    setActiveOccurrenceId: value => { activeOccurrenceId = value; },
    getActiveOccurrenceDate: () => activeOccurrenceDate,
    setActiveOccurrenceDate: value => { activeOccurrenceDate = value; },
    getActiveOccurrenceKey: () => activeOccurrenceKey,
    setActiveOccurrenceKey: value => { activeOccurrenceKey = value; },
    getRenderedCalendarDate: () => renderedCalendarDate,
    setRenderedCalendarDate: value => { renderedCalendarDate = value; },
    $: () => ({ open: false, classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {}, removeAttribute() {}, textContent: '' }),
    $$: () => [],
    isoToday: () => '2026-12-13',
    safeDate: value => new Date(value),
    stamp: () => '2026-12-13T12:00:00.000Z',
    ensureDay: () => ({ routines: {} }),
    ensureTaskDay: () => ({ tasks: {} }),
    saveLocal: () => {},
    restoreHorizontalScroll: () => {},
    applyMenuLayout: () => {},
    applyMenuIcons: () => {},
  };
  const spy = name => (...args) => { calls.push(name); };
  const renderNames = ['renderFocusRoutine','renderTaskFocus','renderActionFocus','renderLeisureFocus','renderOccurrenceFocus','renderDay','renderManage','renderHistory','renderTasks','renderTaskReview','renderPlanner','renderWeekly','renderMonthly','renderRegistries','renderTaskWeekly','renderTaskMonthly','renderTaskAnnual','renderTaskCalendar','renderSummaryWorkspace','renderAnchors','renderActions','renderStudies','renderLeisure','renderProjects','renderOccurrences','renderSettings','renderTimeline'];
  for (const name of renderNames) base[name] = spy(name);
  const deps = new Proxy(base, { get(target, property) { return property in target ? target[property] : () => {}; } });
  const api = orchestratorModule.createRenderOrchestrator(deps);
  return { api, calls, getSection: () => currentSection, getDate: () => selectedDate };
}

test('render all chama as telas principais', () => {
  const { api, calls } = setup();
  api.render({ all: true });
  assert.ok(calls.includes('renderDay'));
  assert.ok(calls.includes('renderTasks'));
  assert.ok(calls.includes('renderProjects'));
});

test('render atualiza somente a seção atual', () => {
  const { api, calls } = setup();
  api.render();
  assert.deepEqual(calls, ['renderTimeline']);
});

test('setSection troca a seção e renderiza', () => {
  const originalDocument = global.document;
  const originalWindow = global.window;
  global.document = { body: { classList: { remove() {}, contains: () => false } } };
  global.window = { matchMedia: () => ({ matches: false }) };
  try {
    const { api, calls, getSection } = setup();
    api.setSection('tasks');
    assert.equal(getSection(), 'tasks');
    assert.ok(calls.includes('renderTasks'));
  } finally {
    global.document = originalDocument;
    global.window = originalWindow;
  }
});

test('setSelectedDate atualiza a data e renderiza', () => {
  const { api, calls, getDate } = setup();
  api.setSelectedDate('2026-12-20');
  assert.equal(getDate(), '2026-12-20');
  assert.ok(calls.includes('renderPlanner'));
});
