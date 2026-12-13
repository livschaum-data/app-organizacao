const test = require('node:test');
const assert = require('node:assert/strict');
const utilsModule = require('../../js/ancora-ui-utils.js');

function setup() {
  const calls = [];
  const api = utilsModule.createUIUtils({
    $: selector => ({ selector }),
    $$: () => [],
    document: { querySelector: () => null },
    COLOR_PALETTE: ['#fff'],
    getCollapsedCategoryRows: () => new Set(),
    getAnnualHiddenMonths: () => ({ tasks: new Set(), actions: new Set(), occurrences: new Set(), anchors: new Set() }),
    escapeHTML: value => String(value),
  });
  return { api, calls };
}

test('multiSelectValues lê os checkboxes marcados', () => {
  const { api } = setup();
  const box = {
    querySelectorAll: () => [{ value: 'a' }, { value: 'b' }],
  };
  assert.deepEqual(api.multiSelectValues(box), ['a', 'b']);
});

test('setMultiSelectValues marca e desmarca os valores', () => {
  const { api } = setup();
  const inputs = [
    { value: 'a', checked: false, closest: () => ({ querySelector: () => ({ textContent: 'A' }) }) },
    { value: 'b', checked: true, closest: () => ({ querySelector: () => ({ textContent: 'B' }) }) },
  ];
  const box = {
    dataset: { placeholder: 'Todos' },
    classList: { toggle() {}, add() {}, remove() {} },
    matches: selector => selector === '[data-multi-select]',
    querySelectorAll: selector => selector.includes(':checked') ? inputs.filter(input => input.checked) : inputs,
    querySelector: selector => selector === '.multi-select-toggle' ? { setAttribute() {}, textContent: '' } : selector === '.multi-select-menu' ? { classList: { contains: () => false } } : null,
  };
  api.setMultiSelectValues(box, ['a']);
  assert.equal(inputs[0].checked, true);
  assert.equal(inputs[1].checked, false);
});

test('annualViewForRoot identifica a origem', () => {
  const { api } = setup();
  assert.equal(api.annualViewForRoot({ closest: selector => selector === '#task-annual-grid' ? {} : null }), 'tasks');
  assert.equal(api.annualViewForRoot({ closest: selector => selector === '#actions-content' ? {} : null }), 'actions');
  assert.equal(api.annualViewForRoot({ closest: () => null }), '');
});
