const test = require('node:test');
const assert = require('node:assert/strict');
const engineModule = require('../../js/ancora-progress-engine.js');

function createEngine(state) {
  return engineModule.createProgressEngine({
    getState: () => state,
    getSelectedProjectMonth: () => '2026-12',
    isoToday: () => '2026-12-11',
    projectMonthKey: value => String(value || '2026-12-11').slice(0, 7).replace('-', ''),
    progressMonthLabel: value => String(value),
    progressMonthKeyValue: value => {
      const raw = String(value || '');
      return /^\d{6}$/.test(raw) ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw.slice(0, 7);
    },
    shiftProgressMonth: (monthKey, delta) => {
      const [year, month] = String(monthKey).split('-').map(Number);
      const date = new Date(year, month - 1 + delta, 1);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    },
    projectStatusClass: status => String(status || 'Em andamento').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '-'),
    statusIsFinal: status => ['Concluída', 'Remodelada', 'Descartada'].includes(status),
    projectValue: value => value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Math.max(0, Math.min(100, Number(value))),
    progressAverage: values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null,
    progressLabel: value => value === null ? 'Sem medição' : `${Math.round(value)}%`,
    progressResult: (value, origin, scope, options = {}) => ({ value, origin, scope, monthKey: options.monthKey || '', detail: options.detail || '' }),
    recurringWeightedValues: () => [],
    recurringTaskProgress: () => null,
    recurringMonthValues: () => [],
    taskIsHabit: task => /hábito/i.test(String(task?.type || '')),
    habitMonthStats: () => ({ percent: null, detail: '' }),
    habitConsistencyStats: () => ({ percent: null, detail: '' }),
    habitHistoryPercent: () => null,
    habitMonthDetail: () => '',
  });
}

function baseState(extra = {}) {
  return {
    projects: [{ id: 'p-base', startDate: '2020-01-01', tasks: [] }],
    closedProjectMonths: {},
    everClosedProjectMonths: {},
    closedProjectMonthsUpdatedAt: '',
    ...extra,
  };
}

test('motor resolve progresso manual e previsão', () => {
  const engine = createEngine(baseState());
  const owner = { id: 't1', projectId: 'p-base', status: 'Em andamento', progress: 42, startDate: '2020-01-01' };
  assert.equal(engine.resolveProgress(owner, { mode: 'current' }).value, 42);
  assert.equal(engine.resolveProgress(owner, { mode: 'current' }).origin, 'manual');
  const forecast = engine.resolveProgress(owner, { mode: 'month', monthKey: '2027-01' });
  assert.equal(forecast.origin, 'forecast');
  assert.equal(forecast.value, 42);
});

test('motor herda Stand-by do mês anterior', () => {
  const engine = createEngine(baseState());
  const owner = {
    id: 't2',
    projectId: 'p-base',
    status: 'Stand-by',
    startDate: '2020-01-01',
    history: { 202611: 42 },
  };
  const result = engine.resolveProgress(owner, { mode: 'month', monthKey: '2026-12' });
  assert.equal(result.origin, 'standby');
  assert.equal(result.value, 42);
});

test('motor usa snapshot em mês fechado', () => {
  const state = baseState({ closedProjectMonths: { 202611: true }, everClosedProjectMonths: { 202611: true }, closedProjectMonthsUpdatedAt: 'x' });
  const engine = createEngine(state);
  const owner = {
    id: 't3',
    projectId: 'p-base',
    status: 'Em andamento',
    recurring: true,
    startDate: '2020-01-01',
    history: { 202611: 55 },
    occurrences: [{ date: '2026-11-05', period: '202611', result: 'realized', progress: 99 }],
  };
  const result = engine.resolveProgress(owner, { mode: 'month', monthKey: '2026-11' });
  assert.equal(result.origin, 'snapshot');
  assert.equal(result.value, 55);
});

test('motor calcula a média do projeto e ignora Remodelada', () => {
  const engine = createEngine(baseState());
  const project = {
    id: 'p-base',
    title: 'Projeto',
    status: 'Em andamento',
    startDate: '2020-01-01',
    progress: null,
    tasks: [
      { id: 'a1', projectId: 'p-base', status: 'Em andamento', progress: 42, startDate: '2020-01-01' },
      { id: 'a2', projectId: 'p-base', status: 'Em andamento', progress: 60, startDate: '2020-01-01' },
      { id: 'a3', projectId: 'p-base', status: 'Remodelada', progress: 90, startDate: '2020-01-01' },
    ],
  };
  const result = engine.resolveProgress(project, { mode: 'current' });
  assert.equal(result.origin, 'average');
  assert.equal(result.value, 51);
});
