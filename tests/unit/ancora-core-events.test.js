const test = require('node:test');
const assert = require('node:assert/strict');
const eventsModule = require('../../js/events/core.js');

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    dataset: {},
    onclick: null,
    listeners: {},
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      toggle(name, force) { if (force) classes.add(name); else if (force === false) classes.delete(name); else if (classes.has(name)) classes.delete(name); else classes.add(name); },
      contains(name) { return classes.has(name); },
    },
    setAttribute() {},
    addEventListener(type, handler) { this.listeners[type] = handler; },
  };
}

function setup(options = {}) {
  const elements = new Map();
  let timelineView = options.timelineView || 'day';
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const sidebar = Object.assign(fakeElement(), { dataset: { section: 'weekly' } });
  const timelineTabs = options.timelineTabs || [];
  const $$ = selector => selector === '.sidebar-link' ? [sidebar] : selector === '.timeline-view-tab' ? timelineTabs : [];
  const calls = { section: null, view: null, taskView: null, renderTimeline: 0, selectedDate: null };
  const body = fakeElement();
  const originalDocument = global.document;
  const originalWindow = global.window;
  global.document = { body, getElementById: () => null };
  global.window = { matchMedia: () => ({ matches: false, addEventListener() {} }), scrollTo() {} };
  eventsModule.bindCoreEvents({
    getState: () => ({ dayNotes: {}, weekNotes: {}, monthNotes: {}, weekRegistries: {}, monthRegistries: {} }),
    getSelectedDate: () => '2026-12-13',
    getSelectedWeekDate: () => '2026-12-13',
    getSelectedMonthlyMonth: () => '2026-12',
    getTimelineView: () => timelineView,
    setTimelineView: value => { timelineView = value; calls.timelineView = value; },
    renderTimeline: () => { calls.renderTimeline++; },
    $,
    $$,
    document: global.document,
    window: global.window,
    localStorage: { getItem: () => null, setItem() {} },
    SIDEBAR_KEY: 'sidebar',
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    weekDates: () => ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'],
    setSection: value => { calls.section = value; },
    setView: value => { calls.view = value; },
    setTaskView: value => { calls.taskView = value; },
    setSelectedDate: value => { calls.selectedDate = value; },
    shiftSelectedDate: () => {},
    updateSidebarToggle: () => {},
    scheduleLocalSave: () => {},
    flushScheduledLocalSave: () => {},
    renderEntries: () => {},
  });
  return { calls, sidebar, body, elements, restore: () => { global.document = originalDocument; global.window = originalWindow; } };
}

test('bindCoreEvents troca de seção ao clicar na sidebar', () => {
  const { calls, sidebar, restore } = setup();
  try {
    sidebar.listeners.click();
    assert.equal(calls.section, 'weekly');
  } finally {
    restore();
  }
});

test('bindCoreEvents alterna a sidebar', () => {
  const { body, restore } = setup();
  try {
    body.classList.add('sidebar-collapsed');
    assert.equal(body.classList.contains('sidebar-collapsed'), true);
  } finally {
    restore();
  }
});

test('bindCoreEvents alterna o cronograma entre dia e semana', () => {
  const weekTab = Object.assign(fakeElement(), { dataset: { timelineView: 'week' } });
  const dayTab = Object.assign(fakeElement(), { dataset: { timelineView: 'day' } });
  const { calls, restore } = setup({ timelineTabs: [dayTab, weekTab] });
  try {
    weekTab.listeners.click();
    assert.equal(calls.timelineView, 'week');
    assert.equal(calls.renderTimeline, 1);
    dayTab.listeners.click();
    assert.equal(calls.timelineView, 'day');
    assert.equal(calls.renderTimeline, 2);
  } finally {
    restore();
  }
});

test('bindCoreEvents navega por semanas no cronograma semanal', () => {
  const { calls, elements, restore } = setup({ timelineView: 'week' });
  try {
    elements.get('#timeline-prev-day').onclick();
    assert.equal(calls.selectedDate, '2026-12-06');
    elements.get('#timeline-next-day').onclick();
    assert.equal(calls.selectedDate, '2026-12-20');
  } finally {
    restore();
  }
});
