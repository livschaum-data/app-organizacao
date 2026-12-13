const test = require('node:test');
const assert = require('node:assert/strict');
const moduleApi = require('../../js/ancora-action-areas.js');

test('moveActionArea troca a ordem das áreas', () => {
  const state = {
    actionAreas: [
      { id: 'a', name: 'A', order: 0, deleted: false },
      { id: 'b', name: 'B', order: 1, deleted: false },
    ],
    actions: [], tasks: [], projects: [],
  };
  let saved = 0, rendered = 0;
  const api = moduleApi.createActionAreas({
    getState: () => state,
    orderedActionAreas: () => state.actionAreas.filter(area => !area.deleted).sort((left, right) => left.order - right.order),
    areaNameKey: value => String(value).toLowerCase(),
    $: () => ({ classList: { toggle() {} }, value: '', showModal() {}, reset() {} }),
    escapeHTML: value => String(value),
    uid: () => 'id',
    stamp: () => '2026-12-13T12:00:00.000Z',
    saveLocal: () => { saved++; },
    render: () => { rendered++; },
    renderActions: () => {},
    renderPlanner: () => {},
    renderTasks: () => {},
    refreshColorPalettes: () => {},
    toast: () => {},
  });
  api.moveActionArea('b', 'up');
  assert.equal(state.actionAreas.find(area => area.id === 'b').order, 0);
  assert.equal(state.actionAreas.find(area => area.id === 'a').order, 1);
  assert.equal(saved, 1);
  assert.equal(rendered, 1);
});
