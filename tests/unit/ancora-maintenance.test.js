const test = require('node:test');
const assert = require('node:assert/strict');
const maintenanceModule = require('../../js/ancora-maintenance.js');

test('cleanupDuplicateScreenshotOccurrences remove duplicatas e recalcula', () => {
  const state = {
    projects: [{
      id: 'p1',
      updatedAt: '',
      tasks: [{
        id: 't1',
        history: {},
        occurrences: [
          { id: 'screenshot-2026-12-01', date: '2026-12-01', period: '202612', result: 'realized', progress: 100 },
          { id: 'screenshot-2026-12-01', date: '2026-12-02', period: '202612', result: 'realized', progress: 50, updatedAt: '2026-12-02T00:00:00.000Z' },
          { id: 'manual', date: '2026-12-03', period: '202612', result: 'realized', progress: 100 },
        ],
      }],
    }],
  };
  let stored = null;
  let saves = 0;
  const maintenance = maintenanceModule.createMaintenance({
    getState: () => state,
    canRecalculateTaskHistory: () => true,
    projectValue: value => value === null || value === undefined ? null : Number(value),
    recurringTaskProgress: () => 75,
    stamp: () => '2026-12-13T12:00:00.000Z',
    saveLocal: () => { saves++; },
    localStorage: {
      getItem: () => null,
      setItem: (key, value) => { stored = [key, value]; },
    },
  });
  maintenance.cleanupDuplicateScreenshotOccurrences();
  assert.equal(state.projects[0].tasks[0].occurrences.length, 2);
  assert.equal(state.projects[0].tasks[0].progress, 75);
  assert.deepEqual(stored, ['project-recurrence-screenshot-dedupe-v1', '1']);
  assert.equal(saves, 1);
});

test('cleanupDuplicateScreenshotOccurrences não repete a limpeza', () => {
  let saves = 0;
  const maintenance = maintenanceModule.createMaintenance({
    getState: () => ({ projects: [] }),
    canRecalculateTaskHistory: () => true,
    projectValue: Number,
    recurringTaskProgress: () => 0,
    stamp: () => '',
    saveLocal: () => { saves++; },
    localStorage: { getItem: () => '1', setItem() {} },
  });
  maintenance.cleanupDuplicateScreenshotOccurrences();
  assert.equal(saves, 0);
});
