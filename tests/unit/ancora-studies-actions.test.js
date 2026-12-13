const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../../js/ancora-core.js');
const moduleApi = require('../../js/ancora-studies-actions.js');

test('moveStudyToMonth preserva o dia do estudo', () => {
  const state = { actions: [{ id: 's1', title: 'Estudo', study: true, schedule: 'date', scheduledDate: '2026-12-05', deleted: false }] };
  let selectedMonth = '2026-12';
  let saves = 0;
  const api = moduleApi.createStudiesActions({
    getState: () => state,
    getSelectedStudyMonth: () => selectedMonth,
    setSelectedStudyMonth: value => { selectedMonth = value; },
    getSelectedStudyWeekDate: () => '2026-12-13',
    setSelectedStudyWeekDate: () => {},
    actionMonth: action => action.schedule === 'date' ? (action.scheduledDate || '').slice(0, 7) : action.scheduledMonth || '',
    monthWeekNumber: core.monthWeekNumber,
    monthWeekMatches: core.monthWeekMatches,
    monthWeekLabel: core.monthWeekLabel,
    stamp: () => '2026-12-13T12:00:00.000Z',
    saveLocal: () => { saves++; },
    renderStudies: () => {},
    renderPlanner: () => {},
    toast: () => {},
    fmtDate: value => String(value),
  });
  api.moveStudyToMonth('s1', '2027-01');
  assert.equal(state.actions[0].scheduledDate, '2027-01-05');
  assert.equal(selectedMonth, '2027-01');
  assert.equal(saves, 1);
});
