const test = require('node:test');
const assert = require('node:assert/strict');
const eventsModule = require('../../js/ancora-records-events.js');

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
    Object.assign(fakeElement(), { dataset: { summaryView: 'medidas' } }),
    Object.assign(fakeElement(), { dataset: { summaryView: 'esmaltes' } }),
    Object.assign(fakeElement(), { dataset: { summaryView: 'notas' } }),
  ];
  const $$ = selector => selector === '.summary-tab' ? tabs : [];
  const state = {
    summaryMonth: '2026-12',
    summaryView: 'summary',
    esmaltesMonth: '2026-12',
    medidasView: 'graficos',
    medidasPeriod: 'all',
    medidasMode: 'daily',
    medidaKey: 'cintura',
    search: '',
  };
  const calls = {
    summary: 0, workspace: 0, esmaltes: 0, medidas: 0, filter: 0,
    selectedDate: null, section: null, taskView: null, view: null,
    saveMeasurement: 0, saveEsmalte: 0,
  };
  eventsModule.bindRecordsEvents({
    getSelectedSummaryMonth: () => state.summaryMonth,
    setSelectedSummaryMonth: value => { state.summaryMonth = value; },
    setSelectedSummaryView: value => { state.summaryView = value; },
    getSelectedEsmaltesMonth: () => state.esmaltesMonth,
    setSelectedEsmaltesMonth: value => { state.esmaltesMonth = value; },
    setSelectedMedidasView: value => { state.medidasView = value; },
    setSelectedMedidasPeriod: value => { state.medidasPeriod = value; },
    setSelectedMedidasMode: value => { state.medidasMode = value; },
    setSelectedMedidaKey: value => { state.medidaKey = value; },
    getMedidasSearch: () => state.search,
    setMedidasSearch: value => { state.search = value; },
    $,
    $$,
    isoToday: () => '2026-12-13',
    renderSummary: () => { calls.summary++; },
    renderSummaryWorkspace: () => { calls.workspace++; },
    renderEsmaltes: () => { calls.esmaltes++; },
    esmaltesLatestMonth: () => '2026-12',
    openEsmalteDialog: () => {},
    renderMedidas: () => { calls.medidas++; },
    openMeasurementDialog: () => {},
    exportMeasurementsCSV: () => {},
    importarLegadoAutomatico: () => {},
    importarLegadoMedidas: () => {},
    deleteMeasurement: () => {},
    filtrarMedidasHistorico: () => { calls.filter++; },
    showMedidasTip: () => {},
    hideMedidasTip: () => {},
    saveMeasurement: () => { calls.saveMeasurement++; },
    deleteEsmalte: () => {},
    saveEsmalte: () => { calls.saveEsmalte++; },
    setSelectedDate: value => { calls.selectedDate = value; },
    setSection: value => { calls.section = value; },
    setTaskView: value => { calls.taskView = value; },
    setView: value => { calls.view = value; },
  });
  return { elements, tabs, calls, state };
}

function eventWith(map) {
  return { target: { closest: selector => map[selector] || null, matches: () => false } };
}

test('bindRecordsEvents troca a aba do resumo', () => {
  const { tabs, calls, state } = setup();
  tabs[0].onclick();
  assert.equal(state.summaryView, 'medidas');
  assert.equal(calls.workspace, 1);
  tabs[2].onclick();
  assert.equal(state.summaryView, 'notas');
  assert.equal(calls.workspace, 2);
});

test('bindRecordsEvents navega pelos meses do resumo', () => {
  const { elements, calls, state } = setup();
  elements.get('#summary-next-month').onclick();
  assert.equal(state.summaryMonth, '2027-01');
  assert.equal(calls.summary, 1);
  elements.get('#summary-prev-month').onclick();
  assert.equal(state.summaryMonth, '2026-12');
  elements.get('#summary-today').onclick();
  assert.equal(state.summaryMonth, '2026-12');
});

test('bindRecordsEvents muda o mês de esmaltes', () => {
  const { elements, calls, state } = setup();
  elements.get('#summary-esmaltes').listeners.click(eventWith({
    '[data-esmalte-month-shift]': { dataset: { esmalteMonthShift: '1' } },
  }));
  assert.equal(state.esmaltesMonth, '2027-01');
  assert.equal(calls.esmaltes, 1);
});

test('bindRecordsEvents alterna as visões de medidas', () => {
  const { elements, calls, state } = setup();
  elements.get('#summary-medidas').listeners.click(eventWith({
    '[data-medidas-view]': { dataset: { medidasView: 'historico' } },
  }));
  assert.equal(state.medidasView, 'historico');
  assert.equal(calls.medidas, 1);
  elements.get('#summary-medidas').listeners.click(eventWith({
    '[data-medida-period]': { dataset: { medidaPeriod: '1y' } },
  }));
  assert.equal(state.medidasPeriod, '1y');
  elements.get('#summary-medidas').listeners.click(eventWith({
    '[data-medida-mode]': { dataset: { medidaMode: 'monthly' } },
  }));
  assert.equal(state.medidasMode, 'monthly');
});

test('bindRecordsEvents abre o dia pendente do resumo', () => {
  const { elements, calls } = setup();
  elements.get('#summary-content').listeners.click(eventWith({
    '[data-summary-date][data-summary-section]': { dataset: { summaryDate: '2026-12-02', summarySection: 'tasks' } },
  }));
  assert.equal(calls.selectedDate, '2026-12-02');
  assert.equal(calls.section, 'tasks');
  assert.equal(calls.taskView, 'day');
});

test('bindRecordsEvents abre a visão diária a partir da nota do dia', () => {
  const { elements, calls } = setup();
  elements.get('#notas-list').listeners.click(eventWith({
    '[data-open-day-note]': { dataset: { openDayNote: '2026-12-08' } },
  }));
  assert.equal(calls.selectedDate, '2026-12-08');
  assert.equal(calls.section, 'planner');
});

test('bindRecordsEvents envia os formulários de medida e esmalte', () => {
  const { elements, calls } = setup();
  elements.get('#measurement-form').listeners.submit({ preventDefault() {} });
  elements.get('#esmalte-form').listeners.submit({ preventDefault() {} });
  assert.equal(calls.saveMeasurement, 1);
  assert.equal(calls.saveEsmalte, 1);
});
