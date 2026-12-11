const test = require('node:test');
const assert = require('node:assert/strict');
const progress = require('../../js/ancora-progress.js');

test('projectValue limita e ignora valores inválidos', () => {
  assert.equal(progress.projectValue(42), 42);
  assert.equal(progress.projectValue('60'), 60);
  assert.equal(progress.projectValue(120), 100);
  assert.equal(progress.projectValue(-5), 0);
  assert.equal(progress.projectValue(''), null);
  assert.equal(progress.projectValue(undefined), null);
  assert.equal(progress.projectValue('abc'), null);
});

test('progressResult normaliza valor e preenche o selo', () => {
  const result = progress.progressResult(63.4, 'snapshot', 'month', { monthKey: '2026-10' });
  assert.equal(result.value, 63.4);
  assert.equal(result.origin, 'snapshot');
  assert.equal(result.label, 'Snapshot');
  assert.equal(result.monthKey, '2026-10');
});

test('recurringWeightedValues aplica pesos 3, 2 e 1', () => {
  const task = {
    occurrences: [
      { date: '2026-01-07', result: 'realized', progress: 100 },
      { date: '2026-01-06', result: 'realized', progress: 100 },
      { date: '2026-01-05', result: 'realized', progress: 100 },
      { date: '2026-01-04', result: 'realized', progress: 50 },
      { date: '2026-01-03', result: 'realized', progress: 50 },
      { date: '2026-01-02', result: 'realized', progress: 50 },
      { date: '2026-01-01', result: 'realized', progress: 0 },
    ],
  };
  assert.deepEqual(progress.recurringWeightedValues(task).map(item => item.weight), [3, 3, 3, 2, 2, 2, 1]);
  assert.equal(progress.recurringTaskProgress(task), 75);
});

test('ocorrências ignoradas e programadas não entram na média', () => {
  const task = {
    occurrences: [
      { date: '2026-01-03', result: 'realized', progress: 100 },
      { date: '2026-01-02', result: 'skipped', progress: 0 },
      { date: '2026-01-01', result: 'scheduled', progress: null },
    ],
  };
  assert.equal(progress.recurringTaskProgress(task), 100);
});

test('progressMonthKeyValue aceita YYYY-MM e YYYYMM', () => {
  assert.equal(progress.progressMonthKeyValue('2026-10'), '2026-10');
  assert.equal(progress.progressMonthKeyValue('202610'), '2026-10');
});

test('shiftProgressMonth atravessa o ano', () => {
  assert.equal(progress.shiftProgressMonth('2026-01', -1), '2025-12');
  assert.equal(progress.shiftProgressMonth('2026-12', 1), '2027-01');
});

test('statusIsFinal reconhece apenas os três status finais', () => {
  assert.equal(progress.statusIsFinal('Concluída'), true);
  assert.equal(progress.statusIsFinal('Remodelada'), true);
  assert.equal(progress.statusIsFinal('Descartada'), true);
  assert.equal(progress.statusIsFinal('Em andamento'), false);
  assert.equal(progress.statusIsFinal('Stand-by'), false);
});
