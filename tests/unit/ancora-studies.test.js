const test = require('node:test');
const assert = require('node:assert/strict');
const studiesModule = require('../../js/ancora-studies.js');

function makeStudies(actions) {
  return studiesModule.createStudies({
    getState: () => ({ actions }),
    getView: () => ({ view: 'list', hideCompleted: false, month: '2026-12', week: '2026-12-01' }),
    isoToday: () => '2026-12-11',
    weekDates: () => [],
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    monthWeekLabel: week => `Semana ${week}`,
    MONTH_WEEK_OPTIONS: [1, 2, 3, 4, 5, 6],
    actionIsScheduled: () => false,
    actionMonth: () => '',
    actionWeek: () => null,
    actionParent: action => actions.find(item => item.id === action.parentId) || null,
    renderCatalogSchedule: () => {},
    $: () => ({}),
    $$: () => [],
  });
}

test('studyActions ignora excluídos e itens que não são estudo', () => {
  const { studyActions } = makeStudies([
    { id: 's1', title: 'Matemática', study: true, deleted: false },
    { id: 's2', title: 'Excluída', study: true, deleted: true },
    { id: 'a1', title: 'Ação', study: false, deleted: false },
  ]);
  assert.deepEqual(studyActions().map(item => item.id), ['s1']);
});

test('studyCard escapa título e mostra o vínculo com a matéria', () => {
  const actions = [
    { id: 's1', title: 'Matemática', study: true, deleted: false },
    { id: 't1', title: '<Álgebra>', icon: '∑', study: true, deleted: false, parentId: 's1', schedule: 'month', week: 2 },
  ];
  const { studyCard } = makeStudies(actions);
  const html = studyCard(actions[1]);
  assert.match(html, /&lt;Álgebra&gt;/);
  assert.match(html, /Matemática/);
  assert.match(html, /Semana 2/);
  assert.match(html, /data-edit-study="t1"/);
});
