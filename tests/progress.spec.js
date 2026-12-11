const { test, expect } = require('@playwright/test');

function monthKey(offset = 0) {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function period(key) {
  return key.replace('-', '');
}

const BASE_PROJECT = {
  id: 'p-base',
  title: 'Projeto base',
  status: 'Em andamento',
  progress: null,
  startDate: '2020-01-01',
  tasks: [],
};

function baseState(extra = {}) {
  return {
    version: 23,
    routines: [],
    history: {},
    projects: [BASE_PROJECT],
    tasks: [],
    tasks: [],
    actions: [],
    occurrences: [],
    actionAreas: [],
    areas: [],
    anchors: [],
    leisureTypes: [],
    recordTypes: [],
    closedProjectMonths: {},
    everClosedProjectMonths: {},
    closedProjectMonthsUpdatedAt: '',
    dayNotes: {},
    weekNotes: {},
    monthNotes: {},
    weekRegistries: {},
    monthRegistries: {},
    globalEntries: { text: '', updatedAt: '' },
    measurements: [],
    measurementsImportedAt: '',
    esmalteEntries: [],
    ...extra,
  };
}

async function openApp(page, state) {
  await page.goto('/index.html');
  await page.waitForFunction(() => Boolean(window.__ancoraTest));
  await page.evaluate(next => window.__ancoraTest.setState(next), state);
}

async function resolve(page, owner, options) {
  const normalized = withProject(owner);
  return page.evaluate(({ owner, options }) => window.__ancoraTest.resolveProgress(owner, options), { owner: normalized, options });
}

function withProject(owner) {
  return Array.isArray(owner.tasks) ? owner : { projectId: 'p-base', ...owner };
}

test('progresso manual e previsão de mês futuro', async ({ page }) => {
  const owner = { id: 't-manual', title: 'Tarefa', type: 'Tarefa', status: 'Em andamento', progress: 42, startDate: '2020-01-01' };
  await openApp(page, baseState());

  const current = await resolve(page, owner, { mode: 'current' });
  expect(current.value).toBe(42);
  expect(current.origin).toBe('manual');

  const forecast = await resolve(page, owner, { mode: 'month', monthKey: monthKey(1) });
  expect(forecast.value).toBe(42);
  expect(forecast.origin).toBe('forecast');
});

test('Stand-by herda o último mês com valor', async ({ page }) => {
  const previous = monthKey(-1);
  const owner = {
    id: 't-standby',
    title: 'Tarefa',
    type: 'Tarefa',
    status: 'Stand-by',
    progress: 10,
    startDate: '2020-01-01',
    history: { [period(previous)]: 42 },
  };
  await openApp(page, baseState());

  const result = await resolve(page, owner, { mode: 'month', monthKey: monthKey(0) });
  expect(result.value).toBe(42);
  expect(result.origin).toBe('standby');
});

test('status final replica o valor do mês de encerramento', async ({ page }) => {
  const previous = monthKey(-1);
  const owner = {
    id: 't-final',
    title: 'Atividade',
    type: 'Tarefa',
    status: 'Remodelada',
    endDate: `${previous}-15`,
    startDate: '2020-01-01',
    progress: 90,
    history: { [period(previous)]: 63 },
  };
  await openApp(page, baseState());

  const result = await resolve(page, owner, { mode: 'month', monthKey: monthKey(0) });
  expect(result.value).toBe(63);
  expect(result.origin).toBe('final');
});

test('mês fechado usa o snapshot e ignora a ocorrência posterior', async ({ page }) => {
  const previous = monthKey(-1);
  const owner = {
    id: 't-snapshot',
    title: 'Recorrente',
    type: 'Tarefa',
    status: 'Em andamento',
    recurring: true,
    startDate: '2020-01-01',
    progress: null,
    history: { [period(previous)]: 55 },
    occurrences: [{ date: `${previous}-05`, period: period(previous), result: 'realized', progress: 99 }],
  };
  const state = baseState();
  state.closedProjectMonths[period(previous)] = true;
  state.everClosedProjectMonths[period(previous)] = true;
  state.closedProjectMonthsUpdatedAt = new Date().toISOString();
  await openApp(page, state);

  const result = await resolve(page, owner, { mode: 'month', monthKey: previous });
  expect(result.value).toBe(55);
  expect(result.origin).toBe('snapshot');
});

test('hábito projeta o esperado até hoje e calcula a aderência', async ({ page }) => {
  const current = monthKey(0);
  const [year, month] = current.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const todayDay = new Date().getDate();
  const expected = Math.round(30 * todayDay / daysInMonth);
  const done = Math.max(0, expected - 1);
  const occurrences = Array.from({ length: done }, (_, index) => ({
    date: `${current}-${String(index + 1).padStart(2, '0')}`,
    result: 'realized',
    progress: 100,
  }));
  const owner = {
    id: 'h-prorated',
    title: 'Hábito',
    type: 'Hábito',
    status: 'Em andamento',
    frequency: 'daily',
    habitTarget: 30,
    startDate: `${current}-01`,
    occurrences,
  };
  await openApp(page, baseState());

  const stats = await page.evaluate(({ owner, current }) => window.__ancoraTest.habitMonthStats(owner, current), { owner: withProject(owner), current });
  expect(stats.expected).toBe(expected);
  expect(stats.done).toBe(done);
  expect(stats.percent).toBe(expected ? Math.min(100, done / expected * 100) : null);
});

test('consistência 3m aplica os pesos 3, 2 e 1', async ({ page }) => {
  const end = monthKey(-1);
  const owner = {
    id: 'h-consistency',
    title: 'Hábito',
    type: 'Hábito',
    status: 'Em andamento',
    startDate: '2020-01-01',
    history: {
      [period(monthKey(-1))]: 60,
      [period(monthKey(-2))]: 80,
      [period(monthKey(-3))]: 50,
    },
  };
  await openApp(page, baseState());

  const stats = await page.evaluate(({ owner, end }) => window.__ancoraTest.habitConsistencyStats(owner, end), { owner: withProject(owner), end });
  expect(stats.percent).toBeCloseTo(65, 5);
});

test('recorrência global usa os pesos 3/2/1 nas ocorrências mais recentes', async ({ page }) => {
  const current = monthKey(0);
  const values = [0, 50, 50, 50, 100, 100, 100];
  const occurrences = values.map((progress, index) => ({
    date: `${current}-${String(index + 1).padStart(2, '0')}`,
    period: period(current),
    result: 'realized',
    progress,
  }));
  const owner = {
    id: 't-recurring',
    title: 'Recorrente',
    type: 'Tarefa',
    status: 'Em andamento',
    recurring: true,
    progress: null,
    startDate: '2020-01-01',
    occurrences,
  };
  await openApp(page, baseState());

  const result = await resolve(page, owner, { mode: 'current' });
  expect(result.value).toBeCloseTo(75, 5);
  expect(result.origin).toBe('recurring-global');
});

test('projeto calcula a média simples e ignora atividades Remodelada', async ({ page }) => {
  const project = {
    id: 'p-average',
    title: 'Projeto',
    status: 'Em andamento',
    progress: null,
    startDate: '2020-01-01',
    tasks: [
      { id: 'a1', projectId: 'p-average', title: 'A1', type: 'Tarefa', status: 'Em andamento', progress: 42, startDate: '2020-01-01' },
      { id: 'a2', projectId: 'p-average', title: 'A2', type: 'Tarefa', status: 'Em andamento', progress: 60, startDate: '2020-01-01' },
      { id: 'a3', projectId: 'p-average', title: 'A3', type: 'Tarefa', status: 'Remodelada', progress: 90, startDate: '2020-01-01' },
    ],
  };
  await openApp(page, baseState({ projects: [project] }));

  const result = await resolve(page, project, { mode: 'current' });
  expect(result.value).toBe(51);
  expect(result.origin).toBe('average');
});

test('mês passado aberto usa a média simples das ocorrências', async ({ page }) => {
  const previous = monthKey(-1);
  const owner = {
    id: 't-past',
    title: 'Recorrente',
    type: 'Tarefa',
    status: 'Em andamento',
    recurring: true,
    progress: null,
    startDate: '2020-01-01',
    occurrences: [
      { date: `${previous}-05`, period: period(previous), result: 'realized', progress: 60 },
      { date: `${previous}-10`, period: period(previous), result: 'realized', progress: 90 },
    ],
  };
  await openApp(page, baseState());

  const result = await resolve(page, owner, { mode: 'month', monthKey: previous });
  expect(result.value).toBe(75);
  expect(result.origin).toBe('recurring-month');
});

test('mês anterior ao início não tem medição', async ({ page }) => {
  const owner = {
    id: 't-new',
    title: 'Nova',
    type: 'Tarefa',
    status: 'Em andamento',
    progress: 80,
    startDate: `${monthKey(0)}-01`,
  };
  await openApp(page, baseState());

  const result = await resolve(page, owner, { mode: 'month', monthKey: monthKey(-2) });
  expect(result.value).toBeNull();
  expect(result.origin).toBe('empty');
});
