const test = require('node:test');
const assert = require('node:assert/strict');
const eventsModule = require('../../js/ancora-registries-events.js');

function fakeElement() {
  return {
    value: '',
    dataset: {},
    onclick: null,
    onchange: null,
    listeners: {},
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener(type, handler) { this.listeners[type] = handler; },
  };
}

function setup() {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const tabs = [
    Object.assign(fakeElement(), { dataset: { registriesView: 'items' } }),
  ];
  const typeViewButtons = [
    Object.assign(fakeElement(), { dataset: { recordTypeView: 'table' } }),
  ];
  const linkedViewButtons = [
    Object.assign(fakeElement(), { dataset: { recordLinkedView: 'table' } }),
  ];
  const $$ = selector => selector === '.registries-tab' ? tabs
    : selector === '.record-type-view-button' ? typeViewButtons
    : selector === '.record-linked-view-button' ? linkedViewButtons
    : [];
  const state = {
    registriesView: 'trackers', category: '', directorySearch: '', typeSearch: '',
    linkedSearch: '', typeView: 'cards', typeSort: { key: 'name', dir: 'asc' },
    linkedView: 'cards', linkedSort: { key: 'name', dir: 'asc' },
  };
  const calls = { registries: 0, types: 0, directory: 0, linked: 0 };
  eventsModule.bindRegistriesEvents({
    setSelectedRegistriesView: value => { state.registriesView = value; },
    setSelectedRecordTypeCategory: value => { state.category = value; },
    setRecordDirectorySearch: value => { state.directorySearch = value; },
    setRecordTypeSearch: value => { state.typeSearch = value; },
    setRecordLinkedSearch: value => { state.linkedSearch = value; },
    setSelectedRecordTypeView: value => { state.typeView = value; },
    getRecordTypeSort: () => state.typeSort,
    setRecordTypeSort: value => { state.typeSort = value; },
    setSelectedRecordLinkedView: value => { state.linkedView = value; },
    getRecordLinkedSort: () => state.linkedSort,
    setRecordLinkedSort: value => { state.linkedSort = value; },
    $,
    $$,
    openRecordTypeDialog: () => {},
    renderRegistries: () => { calls.registries++; },
    renderRecordTypes: () => { calls.types++; },
    renderRecordDirectory: () => { calls.directory++; },
    renderRecordLinked: () => { calls.linked++; },
    updateRecordTypeKindUI: () => {},
    saveRecordType: () => {},
    deleteRecordType: () => {},
    openTaskFocus: () => {},
    openFocusRoutine: () => {},
    toast: () => {},
    openTaskDialog: () => {},
    openRoutineDialog: () => {},
  });
  return { elements, tabs, typeViewButtons, linkedViewButtons, state, calls };
}

function eventWith(map) {
  return { target: { closest: selector => map[selector] || null } };
}

test('bindRegistriesEvents troca a aba de processos', () => {
  const { tabs, state, calls } = setup();
  tabs[0].onclick();
  assert.equal(state.registriesView, 'items');
  assert.equal(calls.registries, 1);
});

test('bindRegistriesEvents filtra por categoria', () => {
  const { elements, state, calls } = setup();
  elements.get('#record-type-filters').listeners.click(eventWith({
    '[data-record-category]': { dataset: { recordCategory: 'review' } },
  }));
  assert.equal(state.category, 'review');
  assert.equal(calls.types, 1);
});

test('bindRegistriesEvents atualiza as buscas', () => {
  const { elements, state, calls } = setup();
  elements.get('#record-directory-search').listeners.input({ target: { value: 'tópico' } });
  elements.get('#record-type-search').listeners.input({ target: { value: 'processo' } });
  elements.get('#record-linked-search').listeners.input({ target: { value: 'tarefa' } });
  assert.equal(state.directorySearch, 'tópico');
  assert.equal(state.typeSearch, 'processo');
  assert.equal(state.linkedSearch, 'tarefa');
  assert.equal(calls.directory, 1);
  assert.equal(calls.types, 1);
  assert.equal(calls.linked, 1);
});

test('bindRegistriesEvents alterna a visão de tipos', () => {
  const { typeViewButtons, state, calls } = setup();
  typeViewButtons[0].onclick();
  assert.equal(state.typeView, 'table');
  assert.equal(calls.types, 1);
});

test('bindRegistriesEvents ordena os tipos', () => {
  const { elements, state, calls } = setup();
  elements.get('#record-type-list').listeners.click(eventWith({
    '[data-sort-record]': { dataset: { sortRecord: 'done' } },
  }));
  assert.equal(state.typeSort.key, 'done');
  assert.equal(state.typeSort.dir, 'desc');
  assert.equal(calls.types, 1);
});

test('bindRegistriesEvents alterna e ordena vínculos', () => {
  const { linkedViewButtons, elements, state, calls } = setup();
  linkedViewButtons[0].onclick();
  assert.equal(state.linkedView, 'table');
  elements.get('#record-linked-table').listeners.click(eventWith({
    '[data-sort-linked]': { dataset: { sortLinked: 'last' } },
  }));
  assert.equal(state.linkedSort.key, 'last');
  assert.equal(state.linkedSort.dir, 'desc');
  assert.equal(calls.linked, 2);
});
