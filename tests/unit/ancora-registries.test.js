const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const registriesModule = require('../../js/ancora-registries.js');

const RECORD_FREQUENCY_LABELS = { daily: 'Diária', weekly: 'Semanal', biweekly: 'Quinzenal', monthly: 'Mensal', bimonthly: 'Bimestral', quarterly: 'Trimestral', semiannual: 'Semestral', annual: 'Anual' };
const RECORD_CATEGORY_LABELS = { record: 'Registro', review: 'Revisão', planning: 'Planejamento', alignment: 'Alinhamento', capture: 'Entrada | Captura', processing: 'Entrada | Processamento' };
const RECORD_CATEGORY_COLORS = { record: '#8fb2aa', review: '#9fbcd9', planning: '#e3cf7f', alignment: '#7484a8', capture: '#d98ba8', processing: '#c77fa6' };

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
    reset() {},
    close() {},
    showModal() {},
    setAttribute(name, value) { this[name] = value; },
  };
}

function setup(state) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const tabs = [
    Object.assign(fakeElement(), { dataset: { registriesView: 'trackers' } }),
    Object.assign(fakeElement(), { dataset: { registriesView: 'items' } }),
  ];
  const $$ = selector => selector === '.registries-tab' ? tabs : [];
  let selectedRegistriesView = 'trackers';
  let selectedRecordTypeCategory = '';
  let selectedRecordTypeView = 'cards';
  let recordTypeSort = { key: 'name', dir: 'asc' };
  let selectedRecordLinkedView = 'cards';
  let recordLinkedSort = { key: 'name', dir: 'asc' };
  let recordDirectorySearch = '';
  let recordTypeSearch = '';
  let recordLinkedSearch = '';
  const calls = { saves: 0, toast: [] };
  const api = registriesModule.createRegistries({
    getState: () => state,
    getSelectedRegistriesView: () => selectedRegistriesView,
    getSelectedRecordTypeCategory: () => selectedRecordTypeCategory,
    setSelectedRecordTypeCategory: value => { selectedRecordTypeCategory = value; },
    getSelectedRecordTypeView: () => selectedRecordTypeView,
    getRecordTypeSort: () => recordTypeSort,
    getSelectedRecordLinkedView: () => selectedRecordLinkedView,
    getRecordLinkedSort: () => recordLinkedSort,
    getRecordDirectorySearch: () => recordDirectorySearch,
    getRecordTypeSearch: () => recordTypeSearch,
    getRecordLinkedSearch: () => recordLinkedSearch,
    $,
    $$,
    isoToday: () => '2026-12-13',
    safeDate: core.safeDate,
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    weekDates: core.weekDates,
    monthWeekNumber: core.monthWeekNumber,
    weekRegistryLabel: value => `Semana ${value}`,
    taskIsConsultation: () => false,
    taskOccurrenceStatus: record => record.done ? 'completed' : 'open',
    taskIsScheduled: (task, date) => date === '2026-12-13',
    dayIsScheduled: (routine, date) => date === '2026-12-13',
    RECORD_FREQUENCY_LABELS,
    RECORD_CATEGORY_LABELS,
    RECORD_CATEGORY_COLORS,
    toast: message => { calls.toast.push(message); },
    confirm: () => true,
    saveLocal: () => { calls.saves++; },
  });
  return { api, $, tabs, calls };
}

function baseState(extra = {}) {
  return { tasks: [], routines: [], recordTypes: [], taskHistory: {}, history: {}, monthRegistries: {}, weekRegistries: {}, ...extra };
}

test('recordTypeTargetOptions lista tarefas e passos de rotina', () => {
  const state = baseState({
    tasks: [{ id: 't1', name: 'Tarefa', icon: '✓', deleted: false }],
    routines: [{ id: 'r1', name: 'Rotina', icon: '☀', deleted: false, items: [{ id: 's1', label: 'Passo', active: true }] }],
  });
  const { api } = setup(state);
  const tasks = api.recordTypeTargetOptions('task');
  assert.match(tasks, /value="t1"/);
  assert.match(tasks, /Tarefa/);
  const routines = api.recordTypeTargetOptions('routine');
  assert.match(routines, /value="r1::s1"/);
  assert.match(routines, /Passo/);
});

test('recordTypeOccurrences lê o histórico da tarefa', () => {
  const state = baseState({
    tasks: [{ id: 't1', name: 'Tarefa', startDate: '2026-12-01', deleted: false }],
    taskHistory: { '2026-12-13': { tasks: { t1: { done: true } } } },
  });
  const { api } = setup(state);
  const result = api.recordTypeOccurrences({ kind: 'task', targetId: 't1' });
  assert.equal(result.target.id, 't1');
  assert.equal(result.occurrences.length, 1);
  assert.equal(result.occurrences[0].done, true);
  assert.equal(result.occurrences[0].status, 'completed');
});

test('recordTypeOccurrences lê o passo da rotina', () => {
  const state = baseState({
    routines: [{ id: 'r1', name: 'Rotina', deleted: false, items: [{ id: 's1', label: 'Passo' }] }],
    history: { '2026-12-13': { routines: { r1: { items: [{ id: 's1', done: true }] } }, finalized: false } },
  });
  const { api } = setup(state);
  const result = api.recordTypeOccurrences({ kind: 'routine', targetId: 'r1', stepId: 's1' });
  assert.equal(result.step.id, 's1');
  assert.equal(result.occurrences.length, 1);
  assert.equal(result.occurrences[0].done, true);
});

test('recordTypeCardStatus e recordOccurrenceLabel descrevem o estado', () => {
  const { api } = setup(baseState());
  assert.equal(api.recordTypeCardStatus([]).key, 'empty');
  assert.equal(api.recordTypeCardStatus([{ done: true }]).key, 'ok');
  assert.equal(api.recordTypeCardStatus([{ done: false, date: '2026-12-13' }]).key, 'pending');
  assert.equal(api.recordTypeCardStatus([{ done: false, date: '2026-12-01' }]).key, 'late');
  assert.equal(api.recordOccurrenceLabel({ done: true }), 'Realizado');
  assert.equal(api.recordOccurrenceLabel({ done: false, date: '2026-12-13' }), 'Pendente');
  assert.equal(api.recordOccurrenceLabel({ done: false, date: '2026-12-01' }), 'Atrasado');
});

test('recordTypeInfo calcula vínculo, status e taxa', () => {
  const state = baseState({
    tasks: [{ id: 't1', name: 'Tarefa', icon: '✓', deleted: false }],
    taskHistory: { '2026-12-13': { tasks: { t1: { done: true } } } },
  });
  const { api } = setup(state);
  const info = api.recordTypeInfo({ id: 'rt', name: 'Processo', category: 'record', frequency: 'weekly', kind: 'task', targetId: 't1' });
  assert.equal(info.linked, true);
  assert.equal(info.status.key, 'ok');
  assert.equal(info.doneCount, 1);
  assert.equal(info.rate, 100);
  assert.match(info.meta, /Registro/);
});

test('renderRecordTypes monta cartões e filtros', () => {
  const state = baseState({
    tasks: [{ id: 't1', name: 'Tarefa', deleted: false }],
    recordTypes: [{ id: 'rt', name: 'Processo', category: 'record', frequency: 'weekly', kind: 'task', targetId: 't1', deleted: false }],
  });
  const { api, $ } = setup(state);
  api.renderRecordTypes();
  assert.match($('#record-type-list').innerHTML, /Processo/);
  assert.match($('#record-type-filters').innerHTML, /Registro/);
});

test('recordDirectoryGroups agrupa tópicos pelo nome', () => {
  const { api } = setup(baseState());
  const groups = api.recordDirectoryGroups([
    { name: 'Processo', category: 'record' },
    { name: 'processo', category: 'review' },
    { name: 'Outro', category: 'record' },
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups.find(group => group.name === 'Processo').types.length, 2);
});

test('renderRecordDirectory mostra resumo e cartões', () => {
  const state = baseState({
    tasks: [{ id: 't1', name: 'Tarefa', deleted: false }],
    recordTypes: [{ id: 'rt', name: 'Processo', category: 'record', frequency: 'weekly', kind: 'task', targetId: 't1', deleted: false }],
  });
  const { api, $ } = setup(state);
  api.renderRecordDirectory();
  assert.match($('#record-directory-summary').textContent, /1 tópico/);
  assert.match($('#record-directory-list').innerHTML, /Processo/);
});

test('recordLinkedEntries e renderRecordLinked agrupam vínculos', () => {
  const state = baseState({
    tasks: [{ id: 't1', name: 'Tarefa', deleted: false }],
    recordTypes: [{ id: 'rt', name: 'Processo', category: 'record', frequency: 'weekly', kind: 'task', targetId: 't1', deleted: false }],
  });
  const { api, $ } = setup(state);
  const entries = api.recordLinkedEntries();
  assert.equal(entries.length, 1);
  assert.equal(entries[0].name, 'Tarefa');
  assert.equal(entries[0].topics.length, 1);
  api.renderRecordLinked();
  assert.match($('#record-linked-list').innerHTML, /Tarefa/);
  assert.match($('#record-linked-summary').textContent, /1 item/);
});

test('saveRecordType cria um tipo de processo', () => {
  const state = baseState({ tasks: [{ id: 't1', name: 'Tarefa', deleted: false }] });
  const { api, $, calls } = setup(state);
  $('#record-type-id').value = '';
  $('#record-type-name').value = 'Processo';
  $('#record-type-icon').value = '✍';
  $('#record-type-category').value = 'record';
  $('#record-type-frequency').value = 'weekly';
  $('#record-type-kind').value = 'task';
  $('#record-type-target').value = 't1';
  api.saveRecordType({ preventDefault() {} });
  assert.equal(state.recordTypes.length, 1);
  assert.equal(state.recordTypes[0].name, 'Processo');
  assert.equal(state.recordTypes[0].targetId, 't1');
  assert.equal(calls.saves, 1);
  assert.match(calls.toast.at(-1), /Tipo de processo salvo/);
});

test('saveRecordType recusa tarefa ausente', () => {
  const state = baseState();
  const { api, $, calls } = setup(state);
  $('#record-type-name').value = 'Processo';
  $('#record-type-category').value = 'record';
  $('#record-type-frequency').value = 'weekly';
  $('#record-type-kind').value = 'task';
  $('#record-type-target').value = '';
  api.saveRecordType({ preventDefault() {} });
  assert.equal(state.recordTypes.length, 0);
  assert.match(calls.toast.at(-1), /Escolha uma tarefa/);
});

test('deleteRecordType marca como excluído', () => {
  const state = baseState({ recordTypes: [{ id: 'rt', name: 'Processo', deleted: false }] });
  const { api, $, calls } = setup(state);
  $('#record-type-id').value = 'rt';
  api.deleteRecordType();
  assert.equal(state.recordTypes[0].deleted, true);
  assert.equal(calls.saves, 1);
  assert.match(calls.toast.at(-1), /excluído/);
});

test('renderRegistries alterna entre as abas', () => {
  const state = baseState({
    tasks: [{ id: 't1', name: 'Tarefa', deleted: false }],
    recordTypes: [{ id: 'rt', name: 'Processo', category: 'record', frequency: 'weekly', kind: 'task', targetId: 't1', deleted: false }],
  });
  const { api, $, tabs } = setup(state);
  api.renderRegistries();
  assert.equal($('#registries-heading').textContent, 'Acompanhamento de processos.');
  assert.match($('#record-type-list').innerHTML, /Processo/);
  assert.equal(tabs[0]['aria-selected'], 'true');
});

test('renderRecordacoes monta meses e semanas', () => {
  const state = baseState({
    monthRegistries: { '2026-12': { text: 'Registro do mês' } },
    weekRegistries: { '2026-12-07': { text: 'Registro da semana' } },
  });
  const { api, $ } = setup(state);
  api.renderRecordacoes();
  const html = $('#recordacoes-list').innerHTML;
  assert.match(html, /2026/);
  assert.match(html, /Registro do mês/);
  assert.match(html, /Registro da semana/);
  assert.doesNotMatch(html, /data-open-day-note/);
});

test('renderNotas monta as anotações do mês, das semanas e dos dias', () => {
  const state = baseState({
    monthNotes: { '2026-12': { text: 'Anotação do mês' } },
    weekNotes: { '2026-12-07': { text: 'Anotação da semana' } },
    dayNotes: { '2026-12-08': { text: 'Anotação do dia' } },
  });
  const { api, $ } = setup(state);
  api.renderNotas();
  const html = $('#notas-list').innerHTML;
  assert.match(html, /2026/);
  assert.match(html, /Anotação do mês/);
  assert.match(html, /Anotação da semana/);
  assert.match(html, /Anotação do dia/);
  assert.match(html, /registry-day/);
  assert.match(html, /data-open-day-note="2026-12-08"/);
  assert.match(html, /Visão diária/);
  assert.doesNotMatch(html, /Registro/);
});

test('renderNotas mostra estado vazio sem anotações', () => {
  const { api, $ } = setup(baseState());
  api.renderNotas();
  assert.match($('#notas-list').innerHTML, /Nenhuma anotação ainda/);
});

test('renderNotas e renderRecordacoes ordenam do mais recente para o mais antigo', () => {
  const state = baseState({
    monthNotes: { '2026-12': { text: 'Nota dez 2026' }, '2026-11': { text: 'Nota nov 2026' }, '2025-12': { text: 'Nota dez 2025' } },
    weekNotes: { '2026-12-07': { text: 'Semana 07/12' }, '2026-12-14': { text: 'Semana 14/12' } },
    dayNotes: { '2026-12-08': { text: 'Dia 08/12' }, '2026-12-15': { text: 'Dia 15/12' } },
    monthRegistries: { '2026-12': { text: 'Registro dez 2026' }, '2026-11': { text: 'Registro nov 2026' } },
    weekRegistries: { '2026-12-07': { text: 'Registro semana 07/12' }, '2026-12-14': { text: 'Registro semana 14/12' } },
  });
  const { api, $ } = setup(state);
  const assertDescending = (html, ...labels) => {
    const positions = labels.map(label => html.indexOf(label));
    positions.forEach((position, index) => {
      assert.ok(position >= 0, `não encontrou ${labels[index]}`);
      if (index > 0) assert.ok(positions[index - 1] < position, `${labels[index - 1]} deveria vir antes de ${labels[index]}`);
    });
  };
  api.renderNotas();
  const notes = $('#notas-list').innerHTML;
  assertDescending(notes, 'Nota dez 2026', 'Nota nov 2026', 'Nota dez 2025');
  assertDescending(notes, 'Semana 14/12', 'Semana 07/12');
  assertDescending(notes, 'Dia 15/12', 'Dia 08/12');
  api.renderRecordacoes();
  const records = $('#recordacoes-list').innerHTML;
  assertDescending(records, 'Registro dez 2026', 'Registro nov 2026');
  assertDescending(records, 'Registro semana 14/12', 'Registro semana 07/12');
});
