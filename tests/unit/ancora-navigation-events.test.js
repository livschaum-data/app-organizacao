const test = require('node:test');
const assert = require('node:assert/strict');
const navigationEvents = require('../../js/ancora-navigation-events.js');

function fakeElement(dataset = {}) {
  return {
    dataset,
    value: '',
    onclick: null,
    listeners: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    setAttribute() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
  };
}

function setup() {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const weeklyTabs = [fakeElement({ weeklyView: 'groups' }), fakeElement({ weeklyView: 'days' })];
  const monthlyTabs = [fakeElement({ monthlyView: 'groups' }), fakeElement({ monthlyView: 'weeks' })];
  const $$ = selector => selector === '.weekly-tab' ? weeklyTabs : selector === '.monthly-tab' ? monthlyTabs : [];
  const calls = { weeklyView: null, monthlyView: null, renders: 0 };
  const body = fakeElement();
  navigationEvents.bindNavigationEvents({
    getSelectedWeekDate: () => '2026-12-13',
    setSelectedWeekDate() {},
    getSelectedWeeklyView: () => 'days',
    setSelectedWeeklyView: value => { calls.weeklyView = value; },
    getSelectedMonthlyMonth: () => '2026-12',
    setSelectedMonthlyMonth() {},
    getSelectedMonthlyView: () => 'weeks',
    setSelectedMonthlyView: value => { calls.monthlyView = value; },
    getSelectedTaskWeekDate: () => '2026-12-13',
    setSelectedTaskWeekDate() {},
    getSelectedActionWeekDate: () => '2026-12-13',
    setSelectedActionWeekDate() {},
    getActionView: () => 'annual',
    setActionView() {},
    getSelectedStudyWeekDate: () => '2026-12-13',
    setSelectedStudyWeekDate() {},
    getStudyView: () => 'annual',
    setStudyView() {},
    getSelectedLeisureWeekDate: () => '2026-12-13',
    setSelectedLeisureWeekDate() {},
    getLeisureView: () => 'annual',
    setLeisureView() {},
    getSelectedTaskMonth: () => '2026-12',
    setSelectedTaskMonth() {},
    getTaskAnnualMonthlyHidden: () => false,
    setTaskAnnualMonthlyHidden() {},
    getSelectedAnchorMonth: () => '2026-12',
    getSelectedAnchorWeekDate: () => '2026-12-13',
    setSelectedAnchorWeekDate() {},
    getSelectedDate: () => '2026-12-13',
    $,
    $$,
    document: { addEventListener() {}, querySelector() { return null; }, getElementById() { return null; }, body },
    window: { addEventListener() {}, setInterval() {}, MutationObserver: null, requestAnimationFrame() {} },
    isoToday: () => '2026-12-13',
    shiftWeek() {},
    renderWeekly: () => { calls.renders += 1; },
    renderMonthly: () => { calls.renders += 1; },
    updateMultiSelect() {}, closeMultiSelects() {}, clearMultiSelect() {},
    renderActions() {}, renderOccurrences() {}, renderTaskReview() {}, renderStudies() {},
    renderLeisure() {}, renderTaskAnnual() {},
    setSection() {}, setTaskView() {}, setSelectedDate() {},
    openActionsWeek() {}, openFocusRoutine() {}, openTaskFocus() {}, openActionFocus() {},
    openActionDialog() {}, openLeisureFocus() {}, openOccurrenceFocusFromElement() {},
    openTaskDialog() {}, finishRoutineDay() {}, finishTaskDay() {}, exportCSV() {},
    refreshCalendarDay() {}, updateTimelineNow() {}, refreshFromCloud() {},
    flushScheduledLocalSave() {}, enhanceCollapsibleCategoryRows() {},
    enhanceAnnualMonthControls() {}, decorateProjectProgressModes() {},
    decorateRecurringStatuses() {}, annualHiddenMonths: {}, monthWeekRange() {},
    openProjectOccurrence() {}, setStorageNotice() {}, collapsedCategoryRows: new Set(),
  });
  return { calls, weeklyTabs, monthlyTabs };
}

test('bindNavigationEvents troca a visão semanal', () => {
  const { calls, weeklyTabs } = setup();
  weeklyTabs[0].onclick();
  assert.equal(calls.weeklyView, 'groups');
  assert.ok(calls.renders > 0);
});

test('bindNavigationEvents troca a visão mensal', () => {
  const { calls, monthlyTabs } = setup();
  monthlyTabs[1].onclick();
  assert.equal(calls.monthlyView, 'weeks');
});
