const test = require('node:test');
const assert = require('node:assert/strict');
const habitsModule = require('../../js/ancora-habits.js');

function createHabits(overrides = {}) {
  return habitsModule.createHabits({
    isoToday: () => '2026-12-11',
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
    projectMonthKey: value => String(value).slice(0, 7).replace('-', ''),
    projectMonthClosed: () => false,
    resolveProgress: (task, options) => ({ value: task.history?.[options.period] ?? null }),
    projectList: () => [{ id: 'p1', tasks: [{ id: 'a1', code: '1', title: 'Hábito', type: 'Hábito', status: 'Em andamento' }] }],
    ...overrides,
  });
}

test('hábito projeta o esperado até hoje e calcula a aderência', () => {
  const habits = createHabits();
  const task = {
    type: 'Hábito',
    frequency: 'daily',
    habitTarget: 30,
    startDate: '2026-12-01',
    occurrences: [1, 2, 3, 4, 5].map(day => ({ date: `2026-12-0${day}`, result: 'realized', progress: 100 })),
  };
  const stats = habits.habitMonthStats(task, '2026-12');
  assert.equal(stats.done, 5);
  assert.equal(stats.expected, Math.round(30 * 11 / 31));
  assert.equal(stats.percent, Math.min(100, 5 / Math.round(30 * 11 / 31) * 100));
});

test('consistência 3m aplica os pesos 3, 2 e 1', () => {
  const habits = createHabits();
  const task = {
    type: 'Hábito',
    status: 'Em andamento',
    startDate: '2020-01-01',
    history: { 202611: 60, 202610: 80, 202609: 50 },
  };
  const stats = habits.habitConsistencyStats(task, '2026-11');
  assert.equal(stats.percent, 65);
});

test('hábito quantitativo usa a unidade e o período', () => {
  const habits = createHabits();
  const task = {
    type: 'Hábito',
    habitTracking: 'quantity',
    habitUnitLabel: 'páginas',
    habitQuantityTarget: 70,
    habitQuantityPeriod: 'week',
  };
  assert.equal(habits.habitUnitOf(task), 'páginas');
  assert.equal(habits.habitQuantityPeriodShort(task), 'semana');
  assert.match(habits.habitQuantityTargetLabel(task), /70 páginas\/semana/);
});

test('activeHabits lista apenas hábitos em andamento', () => {
  const habits = createHabits();
  assert.equal(habits.activeHabits().length, 1);
  assert.equal(habits.activeHabits()[0].task.id, 'a1');
});
