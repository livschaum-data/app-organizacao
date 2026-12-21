const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const medidasModule = require('../../js/ancora-medidas.js');

const MEDIDA_FIELDS = [
  { key: 'umbigo', label: 'Umbigo', group: 'main', min: 20, max: 250 },
  { key: 'cintura', label: 'Cintura', group: 'main', min: 20, max: 250 },
  { key: 'bodyFatPct', label: '% de gordura', group: 'extra', min: 1, max: 70, unit: '%' },
];
const MEDIDA_FIELD_BY_KEY = new Map(MEDIDA_FIELDS.map(field => [field.key, field]));
const MEDIDA_CIRCUMFERENCE_FIELDS = MEDIDA_FIELDS.filter(field => field.key !== 'bodyFatPct');
const MEDIDA_BMI_FMT = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const MEDIDA_HEIGHT_CM = 176;

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    hidden: false,
    open: false,
    dataset: {},
    style: { setProperty() {} },
    classList: {
      toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    reset() {},
    focus() {},
    setSelectionRange() {},
    close() { this.open = false; },
    showModal() { this.open = true; },
  };
}

function setup(state) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  let period = 'all';
  let mode = 'daily';
  let key = 'cintura';
  let view = 'graficos';
  let search = '';
  let autoPull = 0;
  const calls = { saves: 0, toast: [], renders: 0, backups: 0 };
  const api = medidasModule.createMedidas({
    getState: () => state,
    getSelectedMedidasPeriod: () => period,
    setSelectedMedidasPeriod: value => { period = value; },
    getSelectedMedidasMode: () => mode,
    setSelectedMedidasMode: value => { mode = value; },
    getSelectedMedidaKey: () => key,
    setSelectedMedidaKey: value => { key = value; },
    getSelectedMedidasView: () => view,
    setSelectedMedidasView: value => { view = value; },
    getMedidasSearch: () => search,
    setMedidasSearch: value => { search = value; },
    getMedidasAutoPullAt: () => autoPull,
    setMedidasAutoPullAt: value => { autoPull = value; },
    getSession: () => null,
    getSaving: () => false,
    getSyncKind: () => 'offline',
    getLocationSearch: () => '',
    getActiveElement: () => null,
    $,
    $$: () => [],
    isoToday: () => '2026-12-13',
    isoDateKey: core.isoDateKey,
    safeDate: core.safeDate,
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    weekDates: core.weekDates,
    MEDIDA_FIELDS,
    MEDIDA_FIELD_BY_KEY,
    MEDIDA_CIRCUMFERENCE_FIELDS,
    MEDIDA_BMI_FMT,
    MEDIDA_HEIGHT_CM,
    normalizeMeasurement: (item, index) => ({ ...item, id: item.id || `n${index}`, deleted: false }),
    csvCell: value => `"${String(value ?? '').replace(/"/g, '""')}"`,
    toast: message => { calls.toast.push(message); },
    confirm: () => true,
    saveLocal: () => { calls.saves++; },
    writeMeasurementsBackup: () => { calls.backups++; },
    pullSync: async () => {},
    weekRegistryLabel: value => `Semana de ${value}`,
  });
  return {
    api, $, calls,
    getPeriod: () => period, getMode: () => mode, getKey: () => key, getView: () => view,
    setMode: value => { mode = value; },
    setSearch: value => { search = value; },
  };
}

function baseState(extra = {}) {
  return { measurements: [], ...extra };
}

test('parseMedidaNumber aceita vírgula e rejeita inválidos', () => {
  const { api } = setup(baseState());
  assert.equal(api.parseMedidaNumber('70,5'), 70.5);
  assert.equal(api.parseMedidaNumber(' 80 '), 80);
  assert.equal(api.parseMedidaNumber(''), null);
  assert.equal(api.parseMedidaNumber('abc'), null);
});

test('medidaPeso, medidaBmi e fmtMedida calculam o básico', () => {
  const { api } = setup(baseState());
  const item = { weightKg: 70.4, measures: { cintura: 80 } };
  assert.equal(api.medidaPeso(item), 70.4);
  assert.equal(api.medidaPeso({ weightKg: 0 }), null);
  assert.ok(Math.abs(api.medidaBmi(item) - 22.73) < 0.02);
  assert.equal(api.fmtMedida(70.44, 1), '70,4');
  assert.equal(api.fmtMedida(undefined), '—');
});

test('medidasAtivas filtra excluídos e ordena por data', () => {
  const state = baseState({
    measurements: [
      { id: 'b', date: '2026-12-10', weightKg: 71, deleted: false },
      { id: 'a', date: '2026-11-01', weightKg: 72, deleted: false },
      { id: 'c', date: '2026-12-01', deleted: true },
    ],
  });
  const { api } = setup(state);
  assert.deepEqual(api.medidasAtivas().map(item => item.id), ['a', 'b']);
});

test('medidasPesoPontos agrega a média mensal', () => {
  const state = baseState({
    measurements: [
      { id: 'a', date: '2026-11-02', weightKg: 70, deleted: false },
      { id: 'b', date: '2026-11-20', weightKg: 72, deleted: false },
      { id: 'c', date: '2026-12-05', weightKg: 71, deleted: false },
    ],
  });
  const { api, setMode } = setup(state);
  setMode('monthly');
  const monthly = api.medidasPesoPontos();
  assert.equal(monthly.length, 2);
  assert.equal(monthly[0].value, 71);
  assert.equal(monthly[0].count, 2);
  setMode('daily');
  const daily = api.medidasPesoPontos();
  assert.equal(daily.length, 3);
  assert.equal(daily[0].value, 70);
});

test('medidasVariacao12 compara com o registro mais próximo de um ano', () => {
  const state = baseState({
    measurements: [
      { id: 'a', date: '2025-12-01', weightKg: 75, deleted: false },
      { id: 'b', date: '2026-12-01', weightKg: 71, deleted: false },
    ],
  });
  const { api } = setup(state);
  const variation = api.medidasVariacao12();
  assert.equal(variation.delta, -4);
  assert.equal(variation.base.id, 'a');
  assert.equal(variation.last.id, 'b');
});

test('medidasChartMarkup gera svg com pontos', () => {
  const { api } = setup(baseState());
  const html = api.medidasChartMarkup([{ date: '2026-12-01', value: 70 }], { unit: 'kg' });
  assert.match(html, /<svg/);
  assert.match(html, /medidas-chart-point/);
  assert.match(html, /70/);
});

test('medidasChartMarkup compara cada peso com o registro anterior e o mais recente', () => {
  const { api } = setup(baseState());
  const points = [
    { date: '2026-11-01', value: 73.5, item: { id: 'a', date: '2026-11-01', weightKg: 73.5 } },
    { date: '2026-11-20', value: 72, item: { id: 'b', date: '2026-11-20', weightKg: 72 } },
    { date: '2026-12-05', value: 70.5, item: { id: 'c', date: '2026-12-05', weightKg: 70.5 } },
  ];
  const html = api.medidasChartMarkup(points, { unit: 'kg', deltas: { latest: points[2].item } });
  assert.match(html, /vs\. registro anterior: -1,5 kg/);
  assert.match(html, /vs\. registro mais recente \(2026-12-05\): \+3 kg/);
  assert.match(html, /vs\. registro mais recente \(2026-12-05\): \+1,5 kg/);
  assert.equal((html.match(/vs\. registro mais recente/g) || []).length, 2);
});

test('medidasChartMarkup usa a média do mês anterior na média mensal', () => {
  const { api } = setup(baseState());
  const points = [
    { date: '2026-11-15', value: 71.5, count: 2, month: '2026-11' },
    { date: '2026-12-15', value: 70, count: 1, month: '2026-12' },
  ];
  const latest = { id: 'c', date: '2026-12-05', weightKg: 69.5 };
  const html = api.medidasChartMarkup(points, { unit: 'kg', deltas: { latest, previousLabel: 'média do mês anterior' } });
  assert.match(html, /vs\. média do mês anterior: -1,5 kg/);
  assert.match(html, /vs\. registro mais recente \(2026-12-05\): \+2 kg/);
  assert.match(html, /vs\. registro mais recente \(2026-12-05\): \+0,5 kg/);
});

test('medidasHistoricoMarkup agrupa por ano e expõe edição', () => {
  const { api } = setup(baseState());
  const html = api.medidasHistoricoMarkup([
    { id: 'a', date: '2026-12-01', weightKg: 70, measures: { cintura: 80 }, note: 'Nota', deleted: false },
  ]);
  assert.match(html, /2026/);
  assert.match(html, /data-edit-measurement="a"/);
  assert.match(html, /Cintura/);
  assert.match(html, /Nota/);
});

test('renderMedidas monta cards, abas e histórico', () => {
  const state = baseState({
    measurements: [{ id: 'a', date: '2026-12-01', weightKg: 70, measures: { cintura: 80 }, deleted: false }],
  });
  const { api, $ } = setup(state);
  api.renderMedidas();
  const html = $('#medidas-content').innerHTML;
  assert.match(html, /PESO ATUAL/);
  assert.match(html, /Histórico/);
  assert.match(html, /data-medida-open/);
  assert.match(html, /data-medidas-view="graficos"/);
});

test('medidasNotasPainel ordena notas do mais recente para o mais antigo', () => {
  const state = baseState({
    measurements: [
      { id: 'a', date: '2025-12-09', weightKg: 70, note: 'Nota dez 2025', deleted: false },
      { id: 'b', date: '2026-11-10', weightKg: 71, note: 'Nota nov 2026', deleted: false },
      { id: 'c', date: '2026-12-08', weightKg: 72, note: 'Nota 08 dez 2026', deleted: false },
      { id: 'd', date: '2026-12-15', weightKg: 73, note: 'Nota 15 dez 2026', deleted: false },
    ],
  });
  const { api } = setup(state);
  const html = api.medidasNotasPainel();
  const assertDescending = (...labels) => {
    const positions = labels.map(label => html.indexOf(label));
    positions.forEach((position, index) => {
      assert.ok(position >= 0, `não encontrou ${labels[index]}`);
      if (index > 0) assert.ok(positions[index - 1] < position, `${labels[index - 1]} deveria vir antes de ${labels[index]}`);
    });
  };
  assertDescending('data-note-year="2026"', 'data-note-year="2025"');
  assertDescending('data-note-month="2026-12"', 'data-note-month="2026-11"');
  assertDescending('Semana de 2026-12-14', 'Semana de 2026-12-07');
  assertDescending('Nota 15 dez 2026', 'Nota 08 dez 2026');
});

test('saveMeasurement cria um registro', () => {
  const state = baseState();
  const { api, $, calls } = setup(state);
  $('#measurement-date').value = '2026-12-13';
  $('#measurement-weight').value = '70,5';
  $('#measurement-cintura').value = '80';
  api.saveMeasurement({ preventDefault() {} });
  assert.equal(state.measurements.length, 1);
  assert.equal(state.measurements[0].weightKg, 70.5);
  assert.equal(state.measurements[0].measures.cintura, 80);
  assert.equal(calls.saves, 1);
  assert.equal(calls.backups, 1);
  assert.match(calls.toast.at(-1), /Medida salva/);
});

test('saveMeasurement completa o registro da mesma data', () => {
  const state = baseState({
    measurements: [{ id: 'a', date: '2026-12-13', weightKg: 70, measures: { cintura: 80 }, note: '', deleted: false }],
  });
  const { api, $ } = setup(state);
  $('#measurement-date').value = '2026-12-13';
  $('#measurement-weight').value = '71';
  api.saveMeasurement({ preventDefault() {} });
  assert.equal(state.measurements.length, 1);
  assert.equal(state.measurements[0].weightKg, 71);
  assert.equal(state.measurements[0].measures.cintura, 80);
});

test('deleteMeasurement marca como excluído', () => {
  const state = baseState({
    measurements: [{ id: 'a', date: '2026-12-13', weightKg: 70, deleted: false }],
  });
  const { api, calls } = setup(state);
  api.deleteMeasurement('a');
  assert.equal(state.measurements[0].deleted, true);
  assert.equal(calls.saves, 1);
  assert.equal(calls.backups, 1);
  assert.match(calls.toast.at(-1), /Medida excluída/);
});
