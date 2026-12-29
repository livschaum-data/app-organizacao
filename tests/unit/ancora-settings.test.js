const test = require('node:test');
const assert = require('node:assert/strict');
const settingsModule = require('../../js/ancora-settings.js');

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    checked: false,
    dataset: {},
    classList: {
      toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    setAttribute() {},
    reset() {},
    close() {},
    showModal() {},
    appendChild() {},
    insertBefore() {},
  };
}

function fakeLink(section, label, icon, nav) {
  const span = { textContent: icon, remove() {} };
  return {
    dataset: { section },
    parentElement: nav,
    classList: { toggle() {} },
    cloneNode() { return { querySelector: () => null, textContent: label }; },
    querySelector(selector) {
      if (selector === 'span') return span;
      return null;
    },
  };
}

function setup(state, options = {}) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const nav = { appendChild() {} };
  const links = (options.links || [
    fakeLink('home', 'Início', '⌂', nav),
    fakeLink('settings', 'Configuração', '⚙', nav),
  ]);
  const tabs = [
    Object.assign(fakeElement(), { dataset: { settingsView: 'views' } }),
    Object.assign(fakeElement(), { dataset: { settingsView: 'categories' } }),
  ];
  const menuRows = options.menuRows || [];
  const $$ = (selector, root) => {
    if (selector === '.sidebar-link[data-section]') return links;
    if (selector === '.settings-tab') return tabs;
    if (selector === '#menu-icon-list .menu-icon-row') return menuRows;
    return [];
  };
  const calls = { save: 0, anchors: 0, planner: 0, weekly: 0, render: 0, toast: [] };
  const MENU_ICON_DEFAULTS = new Map([['home', '⌂'], ['settings', '⚙']]);
  const DAILY_VIEW_GROUPS = options.groups || [['routines', 'Rotinas', 'primary', true, true, true]];
  const VIEW_GROUP_SECTIONS = options.sections || [{ label: 'Rotinas', keys: ['routines'] }, { label: 'Âncoras', anchors: true }];
  const api = settingsModule.createSettings({
    getState: () => state,
    getSelectedSettingsView: () => options.view || 'views',
    $,
    $$,
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    orderedAreas: () => (state.areas || []).filter(area => !area.deleted).sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0)),
    renderActionAreas: () => {},
    renderLeisureTypeSettings: () => {},
    renderAnchors: () => { calls.anchors++; },
    renderPlanner: () => { calls.planner++; },
    renderWeekly: () => { calls.weekly++; },
    renderTimeline: () => {},
    renderMonthly: () => {},
    renderTaskWeekly: () => {},
    renderActions: () => {},
    render: () => { calls.render++; },
    dailyViewOfGroup: () => 'primary',
    groupInWeeklyDays: () => true,
    groupInWeeklyGroups: () => true,
    groupInMonthlyWeeks: () => true,
    groupInMonthly: () => true,
    groupInTimeline: () => true,
    groupInWeeklyTimeline: options.groupInWeeklyTimeline || (() => true),
    DAILY_VIEW_GROUPS,
    VIEW_GROUP_SECTIONS,
    MENU_ICON_DEFAULTS,
    saveLocal: () => { calls.save++; },
    toast: message => { calls.toast.push(message); },
    confirm: () => true,
    refreshColorPalettes: () => {},
  });
  return { api, $, links, tabs, calls };
}

function baseState(extra = {}) {
  return { menuIcons: {}, menuLayout: { order: [], hidden: [] }, areas: [], anchors: [], dailyViews: {}, ...extra };
}

test('sidebarSectionLabel e sidebarDefaultIcon leem o link', () => {
  const { api, links } = setup(baseState());
  assert.equal(api.sidebarSectionLabel(links[0]), 'Início');
  assert.equal(api.sidebarDefaultIcon(links[0]), '⌂');
});

test('applyMenuIcons aplica ícone personalizado ou padrão', () => {
  const state = baseState({ menuIcons: { home: '★' } });
  const { api, links } = setup(state);
  api.applyMenuIcons();
  assert.equal(links[0].querySelector('span').textContent, '★');
  assert.equal(links[1].querySelector('span').textContent, '⚙');
});

test('saveMenuSettings guarda ícones, ordem e ocultos', () => {
  const state = baseState();
  const homeInput = { value: '★' };
  const homeVisible = { checked: true };
  const settingsInput = { value: '⚙' };
  const menuRows = [
    {
      dataset: { menuIconRow: 'home' },
      querySelector: selector => selector === '[data-menu-icon-input]' ? homeInput : selector === '[data-menu-visible]' ? homeVisible : null,
    },
    {
      dataset: { menuIconRow: 'settings' },
      querySelector: selector => selector === '[data-menu-icon-input]' ? settingsInput : null,
    },
  ];
  const { api, calls } = setup(state, { menuRows });
  api.saveMenuSettings({ preventDefault() {} });
  assert.equal(state.menuIcons.home, '★');
  assert.deepEqual(state.menuLayout.order, ['home']);
  assert.deepEqual(state.menuLayout.hidden, []);
  assert.equal(calls.save, 1);
  assert.match(calls.toast.at(-1), /menu salvas/);
});

test('renderViewSettings monta a matriz de grupos e âncoras', () => {
  const state = baseState({ areas: [{ id: 'casa', name: 'Casa', order: 0, deleted: false }] });
  const { api, $ } = setup(state);
  api.renderViewSettings();
  const html = $('#daily-view-groups').innerHTML;
  assert.match(html, /Rotinas/);
  assert.match(html, /Casa/);
  assert.match(html, /data-view-group-day="routines"/);
  assert.match(html, /data-view-group-weekly-timeline="routines"/);
  assert.match(html, /data-view-anchor-weekly="casa"/);
  assert.match(html, /data-view-anchor-weekly-timeline="casa"/);
});

test('persistDailyViewGroups grava as escolhas de visualização', () => {
  const state = baseState({ areas: [{ id: 'casa', name: 'Casa', order: 0, deleted: false }] });
  const { api, $ } = setup(state);
  for (const selector of ['[data-view-group-day="routines"][value="primary"]', '[data-view-group-weekly-days="routines"]', '[data-view-group-weekly-groups="routines"]', '[data-view-group-monthly-weeks="routines"]', '[data-view-group-monthly="routines"]', '[data-view-group-timeline="routines"]', '[data-view-group-weekly-timeline="routines"]', '[data-view-anchor-day="casa"][value="primary"]', '[data-view-anchor-weekly="casa"]', '[data-view-anchor-timeline="casa"]', '[data-view-anchor-weekly-timeline="casa"]', '[data-view-anchor-monthly="casa"]']) {
    $(selector).checked = true;
  }
  api.persistDailyViewGroups();
  assert.equal(state.dailyViews.routines.view, 'primary');
  assert.equal(state.dailyViews.routines.weekly, true);
  assert.equal(state.dailyViews.routines.weeklyDays, true);
  assert.equal(state.dailyViews.routines.timeline, true);
  assert.equal(state.dailyViews.routines.weeklyTimeline, true);
  assert.equal(state.areas[0].weeklyView, true);
  assert.equal(state.areas[0].weeklyTimelineView, true);
});

test('renderSettings alterna a aba de visualizações', () => {
  const state = baseState();
  const { api, $ } = setup(state, { view: 'views' });
  api.renderSettings();
  assert.match($('#daily-view-groups').innerHTML, /Rotinas/);
  assert.equal($('#settings-subtitle').textContent, 'Escolha quais elementos aparecem em cada visualização.');
});

test('saveArea cria um tipo de âncora', () => {
  const state = baseState();
  const { api, $, calls } = setup(state);
  $('#area-name').value = 'Casa';
  $('#area-color').value = '#dcebe7';
  api.saveArea({ preventDefault() {} });
  assert.equal(state.areas.length, 1);
  assert.equal(state.areas[0].name, 'Casa');
  assert.equal(calls.save, 1);
  assert.equal(calls.render, 1);
});

test('deleteArea bloqueia tipo em uso e exclui tipo livre', () => {
  const state = baseState({
    areas: [{ id: 'casa', name: 'Casa', deleted: false }],
    anchors: [{ id: 'a1', areaId: 'casa', deleted: false }],
  });
  const { api, $, calls } = setup(state);
  $('#area-id').value = 'casa';
  api.deleteArea();
  assert.equal(state.areas[0].deleted, false);
  assert.match(calls.toast.at(-1), /Mova ou exclua/);
  state.anchors[0].deleted = true;
  api.deleteArea();
  assert.equal(state.areas[0].deleted, true);
});

test('moveArea troca a ordem e re-renderiza', () => {
  const state = baseState({
    areas: [
      { id: 'a', name: 'A', order: 0, deleted: false },
      { id: 'b', name: 'B', order: 1, deleted: false },
    ],
  });
  const { api, calls } = setup(state);
  api.moveArea('b', 'up');
  assert.equal(state.areas.find(area => area.id === 'b').order, 0);
  assert.equal(state.areas.find(area => area.id === 'a').order, 1);
  assert.equal(calls.anchors, 1);
  assert.equal(calls.planner, 1);
  assert.equal(calls.weekly, 1);
});

test('cada card de tarefas vencidas tem configuração própria na matriz de visões', () => {
  const groups = [
    ['overdue-day', 'Tarefas vencidas dia', 'primary', false, false],
    ['overdue-week', 'Tarefas vencidas semana', 'primary', false, false],
    ['overdue-month', 'Tarefas vencidas mês', 'primary', false, false],
  ];
  const sections = [{ label: 'Tarefas', keys: ['overdue-day', 'overdue-week', 'overdue-month'] }];
  const state = baseState();
  const { api, $ } = setup(state, { groups, sections });
  api.renderViewSettings();
  const html = $('#daily-view-groups').innerHTML;
  for (const [key, label] of groups) {
    assert.match(html, new RegExp(label));
    assert.match(html, new RegExp(`data-view-group-day="${key}"`));
  }
  $('[data-view-group-day="overdue-day"][value="primary"]').checked = true;
  $('[data-view-group-day="overdue-week"][value="secondary"]').checked = true;
  $('[data-view-group-day="overdue-month"][value="primary"]').checked = true;
  api.persistDailyViewGroups();
  assert.equal(state.dailyViews['overdue-day'].view, 'primary');
  assert.equal(state.dailyViews['overdue-week'].view, 'secondary');
  assert.equal(state.dailyViews['overdue-month'].view, 'primary');
});
