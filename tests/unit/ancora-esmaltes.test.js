const test = require('node:test');
const assert = require('node:assert/strict');
const esmaltesModule = require('../../js/ancora-esmaltes.js');

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    textContent: '',
    innerHTML: '',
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
    close() { this.open = false; },
    showModal() { this.open = true; },
  };
}

function setup(state, legacy = []) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  let month = '';
  const calls = { saves: 0, toast: [], renders: 0 };
  const api = esmaltesModule.createEsmaltes({
    getState: () => state,
    getSelectedEsmaltesMonth: () => month,
    setSelectedEsmaltesMonth: value => { month = value; },
    getLegacyData: () => legacy,
    $,
    isoToday: () => '2026-12-13',
    stamp: () => '2026-12-13T12:00:00.000Z',
    uid: () => 'id-test',
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    confirm: () => true,
    toast: message => { calls.toast.push(message); },
    saveLocal: () => { calls.saves++; },
  });
  return { api, $, calls, getMonth: () => month };
}

function baseState(extra = {}) {
  return { esmalteEntries: [], ...extra };
}

test('esmaltesRecords mescla legado e registros atuais', () => {
  const state = baseState({
    esmalteEntries: [
      { id: 'e1', startDate: '2026-12-10', endDate: '', part: 'Mãos', name: 'Nude', color: 'A21E34', deleted: false },
      { id: 'e2', startDate: '2026-12-01', endDate: '2026-12-05', part: 'Pés', name: 'Vermelho', color: 'FFFFFF', deleted: false },
      { id: 'e3', startDate: '2026-11-01', deleted: true },
    ],
  });
  const legacy = [{ date: '2026-10-02', entries: [{ part: 'Mãos', name: 'Legado', color: '000000' }] }];
  const { api } = setup(state, legacy);
  const records = api.esmaltesRecords();
  assert.deepEqual(records.map(record => record.name), ['Legado', 'Vermelho', 'Nude']);
  assert.equal(records[0].legacy, true);
  assert.equal(records[2].legacy, false);
});

test('esmalteActiveOn considera o fim aberto como hoje', () => {
  const state = baseState();
  const { api } = setup(state);
  const open = { startDate: '2026-12-10', endDate: '' };
  assert.equal(api.esmalteActiveOn(open, '2026-12-13'), true);
  assert.equal(api.esmalteActiveOn(open, '2026-12-14'), false);
  assert.equal(api.esmalteActiveOn({ startDate: '2026-12-01', endDate: '2026-12-05' }, '2026-12-03'), true);
  assert.equal(api.esmalteActiveOn({ startDate: '2026-12-01', endDate: '2026-12-05' }, '2026-12-06'), false);
});

test('esmalteTextColor escolhe contraste', () => {
  const state = baseState();
  const { api } = setup(state);
  assert.equal(api.esmalteTextColor('#FFFFFF'), '#1f2a2a');
  assert.equal(api.esmalteTextColor('#000000'), '#ffffff');
  assert.equal(api.esmalteTextColor('inválida'), '#1f2a2a');
});

test('esmalteChip diferencia legado e editável', () => {
  const state = baseState();
  const { api } = setup(state);
  const legacy = api.esmalteChip({ name: 'Legado', part: 'Mãos', startDate: '2026-10-02', endDate: '2026-10-02', color: 'A21E34', legacy: true });
  assert.match(legacy, /<span class="esmalte-chip"/);
  assert.doesNotMatch(legacy, /data-edit-esmalte/);
  const editable = api.esmalteChip({ id: 'e1', name: 'Nude', part: 'Mãos', startDate: '2026-12-10', endDate: '', color: 'A21E34' });
  assert.match(editable, /data-edit-esmalte="e1"/);
  assert.match(editable, /em uso/);
});

test('renderEsmaltes monta o calendário do mês', () => {
  const state = baseState({
    esmalteEntries: [{ id: 'e1', startDate: '2026-12-10', endDate: '', part: 'Mãos', name: 'Nude', color: 'A21E34', deleted: false }],
  });
  const { api, $ } = setup(state);
  api.renderEsmaltes();
  const html = $('#esmaltes-content').innerHTML;
  assert.match(html, /Nude/);
  assert.match(html, /data-add-esmalte/);
  assert.match(html, /data-esmalte-month-shift="-1"/);
});

test('saveEsmalte valida e cria um registro', () => {
  const state = baseState();
  const { api, $, calls } = setup(state);
  $('#esmalte-start').value = '2026-12-13';
  $('#esmalte-end').value = '';
  $('#esmalte-part').value = 'Mãos';
  $('#esmalte-name').value = 'Nude';
  $('#esmalte-color').value = '#A21E34';
  api.saveEsmalte({ preventDefault() {} });
  assert.equal(state.esmalteEntries.length, 1);
  assert.equal(state.esmalteEntries[0].name, 'Nude');
  assert.equal(state.esmalteEntries[0].color, 'A21E34');
  assert.equal(calls.saves, 1);
  assert.match(calls.toast.at(-1), /Esmalte registrado/);
});

test('saveEsmalte recusa data futura', () => {
  const state = baseState();
  const { api, $, calls } = setup(state);
  $('#esmalte-start').value = '2026-12-20';
  $('#esmalte-name').value = 'Nude';
  $('#esmalte-color').value = '#A21E34';
  api.saveEsmalte({ preventDefault() {} });
  assert.equal(state.esmalteEntries.length, 0);
  assert.match(calls.toast.at(-1), /data de início válida/);
});

test('deleteEsmalte marca como excluído', () => {
  const state = baseState({
    esmalteEntries: [{ id: 'e1', startDate: '2026-12-10', part: 'Mãos', name: 'Nude', color: 'A21E34', deleted: false }],
  });
  const { api, calls } = setup(state);
  api.deleteEsmalte('e1');
  assert.equal(state.esmalteEntries[0].deleted, true);
  assert.equal(calls.saves, 1);
  assert.match(calls.toast.at(-1), /Esmalte excluído/);
});
