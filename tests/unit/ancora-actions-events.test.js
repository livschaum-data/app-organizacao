const test = require('node:test');
const assert = require('node:assert/strict');
const actionsEvents = require('../../js/ancora-actions-events.js');

function fakeElement(dataset = {}) {
  const classes = new Set();
  return {
    value: '',
    dataset,
    listeners: {},
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      toggle(name, force) { if (force) classes.add(name); else if (force === false) classes.delete(name); else if (classes.has(name)) classes.delete(name); else classes.add(name); },
      contains(name) { return classes.has(name); },
    },
    addEventListener(type, handler) { this.listeners[type] = handler; },
  };
}

function setup() {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const actionTabs = [fakeElement({ actionView: 'week' }), fakeElement({ actionView: 'monthly' })];
  const studyTabs = [fakeElement({ studyView: 'week' }), fakeElement({ studyView: 'monthly' })];
  const $$ = selector => selector === '.action-tab' ? actionTabs : selector === '.study-tab' ? studyTabs : [];
  const calls = { actionView: null, studyView: null, renders: 0 };
  actionsEvents.bindActionsEvents({
    getSelectedActionWeekDate: () => '2026-12-13',
    setSelectedActionWeekDate() {},
    getActionView: () => 'annual',
    setActionView: value => { calls.actionView = value; },
    getHideCompletedActions: () => false,
    setHideCompletedActions() {},
    getSelectedActionMonth: () => '2026-12',
    setSelectedActionMonth() {},
    getActionListSort: () => ({ key: 'due', dir: 'asc' }),
    setActionListSort() {},
    getStudyView: () => 'annual',
    setStudyView: value => { calls.studyView = value; },
    getHideCompletedStudies: () => false,
    setHideCompletedStudies() {},
    getSelectedStudyMonth: () => '2026-12',
    setSelectedStudyMonth() {},
    getSelectedStudyWeekDate: () => '2026-12-13',
    setSelectedStudyWeekDate() {},
    getIgnoreStudyClickUntil: () => 0,
    setIgnoreStudyClickUntil() {},
    getActiveActionId: () => null,
    setActiveActionId() {},
    getCurrentSection: () => 'actions',
    $,
    $$,
    document: { addEventListener() {} },
    window: { addEventListener() {} },
    navigator: {},
    isoToday: () => '2026-12-13',
    safeDate: value => new Date(value),
    renderActions: () => { calls.renders += 1; },
    renderStudies: () => { calls.renders += 1; },
    openActionDialog() {}, toggleAction() {},
    moveStudyToWeekDate() {}, moveStudyToMonthlyWeek() {}, moveStudyToMonth() {},
    openActionAreaDialog() {}, saveActionArea() {}, deleteActionArea() {}, moveActionArea() {},
    updateActionSchedule() {}, saveAction() {}, deleteAction() {}, openActionFocus() {},
    scheduleActionItem() {}, moveActionToMonth() {}, moveActionToWeekDate() {},
    moveActionToMonthlyWeek() {}, renderMonthly() {}, renderWeekly() {}, clearMultiSelect() {},
  });
  return { calls, actionTabs, studyTabs };
}

test('bindActionsEvents troca a visão de ações ao clicar na aba', () => {
  const { calls, actionTabs } = setup();
  actionTabs[0].onclick();
  assert.equal(calls.actionView, 'week');
  assert.ok(calls.renders > 0);
});

test('bindActionsEvents troca a visão de estudos ao clicar na aba', () => {
  const { calls, studyTabs } = setup();
  studyTabs[1].onclick();
  assert.equal(calls.studyView, 'monthly');
});
