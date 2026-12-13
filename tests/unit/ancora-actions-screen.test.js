const test = require('node:test');
const assert = require('node:assert/strict');
const screenModule = require('../../js/render/actions-screen.js');

function fakeElement() {
  return { value: '', textContent: '', innerHTML: '', dataset: {}, classList: { toggle() {} }, setAttribute() {} };
}

test('renderActions delega a visão de lista', () => {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const state = { actions: [{ id: 'a1', title: 'Ação', deleted: false }] };
  const screen = screenModule.createActionsScreen({
    getState: () => state,
    getSelectedActionMonth: () => '2026-12',
    getActionView: () => 'list',
    getHideCompletedActions: () => false,
    $,
    $$: () => [],
    fmtDate: value => String(value),
    escapeHTML: value => String(value),
    isoToday: () => '2026-12-13',
    releaseTopScrolls: () => {},
    setupTopScroll: () => {},
    actionCard: () => '',
    renderActionMonthly: () => {},
    renderActionWeekly: () => {},
    renderActionBacklog: () => '',
    renderActionList: () => { elements.get('#actions-content').innerHTML = 'list'; },
    actionParentHint: () => '',
    actionAreaName: () => '',
    monthWeekNumber: () => 1,
    renderActionAreas: () => {},
  });
  screen.renderActions();
  assert.equal(elements.get('#actions-content').innerHTML, 'list');
});
