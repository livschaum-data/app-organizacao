const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const summaryModule = require('../../js/render/summary.js');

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
    setAttribute(name, value) { this[name] = value; },
  };
}

function setup(month, view) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const tabs = [
    Object.assign(fakeElement(), { dataset: { summaryView: 'summary' } }),
    Object.assign(fakeElement(), { dataset: { summaryView: 'esmaltes' } }),
  ];
  const $$ = selector => selector === '.summary-tab' ? tabs : [];
  const calls = { summary: 0, recordacoes: 0, notas: 0, esmaltes: 0, medidas: 0 };
  const render = summaryModule.createSummaryRender({
    getSelectedSummaryMonth: () => month,
    getSelectedSummaryView: () => view,
    $,
    $$,
    isoToday: () => '2026-12-13',
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    weekDates: core.weekDates,
    dayStatus: date => ({ date, routinePending: date === '2026-12-02', taskPending: date === '2026-12-03' }),
    renderRecordacoes: () => { calls.recordacoes++; },
    renderNotas: () => { calls.notas++; },
    renderEsmaltes: () => { calls.esmaltes++; },
    renderMedidas: () => { calls.medidas++; },
  });
  return { render, elements, tabs, calls };
}

test('renderSummary mostra totais, pendências e semanas', () => {
  const { render, elements } = setup('2026-12', 'summary');
  render.renderSummary();
  const html = elements.get('#summary-content').innerHTML;
  assert.match(html, /ROTINAS/);
  assert.match(html, /TAREFAS/);
  assert.match(html, /dias pendentes/);
  assert.match(html, /Rotinas pendentes/);
  assert.match(html, /Tarefas pendentes/);
  assert.match(html, /Por semana/);
  assert.equal(elements.get('#summary-date').value, '2026-12');
});

test('renderSummaryWorkspace alterna para esmaltes', () => {
  const { render, elements, calls } = setup('2026-12', 'esmaltes');
  render.renderSummaryWorkspace();
  assert.equal(calls.esmaltes, 1);
  assert.equal(elements.get('#summary-heading').textContent, 'Registro esmaltes.');
  assert.match(elements.get('#summary-subtitle').textContent, /calendário/);
});

test('renderSummaryWorkspace alterna para medidas', () => {
  const { render, elements, calls } = setup('2026-12', 'medidas');
  render.renderSummaryWorkspace();
  assert.equal(calls.medidas, 1);
  assert.equal(elements.get('#summary-heading').textContent, 'Registro medidas.');
});

test('renderSummaryWorkspace alterna para notas', () => {
  const { render, elements, calls } = setup('2026-12', 'notas');
  render.renderSummaryWorkspace();
  assert.equal(calls.notas, 1);
  assert.equal(elements.get('#summary-heading').textContent, 'Notas.');
  assert.match(elements.get('#summary-subtitle').textContent, /anotações/);
});

test('renderSummaryWorkspace alterna para recordações', () => {
  const { render, elements, calls } = setup('2026-12', 'recordacoes');
  render.renderSummaryWorkspace();
  assert.equal(calls.recordacoes, 1);
  assert.equal(elements.get('#summary-heading').textContent, 'Recordações.');
});

test('renderSummaryWorkspace mantém o resumo como aba padrão', () => {
  const { render, elements, tabs } = setup('2026-12', 'summary');
  render.renderSummaryWorkspace();
  assert.equal(elements.get('#summary-heading').textContent, 'Resumo dos seus dias.');
  assert.match(elements.get('#summary-content').innerHTML, /ROTINAS/);
  assert.equal(tabs[0]['aria-selected'], 'true');
  assert.equal(tabs[1]['aria-selected'], 'false');
});
