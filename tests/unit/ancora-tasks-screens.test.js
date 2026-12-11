const test = require('node:test');
const assert = require('node:assert/strict');
const screensModule = require('../../js/render/tasks-screens.js');

function fakeElement() {
  return {
    value: '',
    textContent: '',
    innerHTML: '',
    checked: false,
    disabled: false,
    style: { setProperty() {} },
    classList: { toggle() {}, add() {}, remove() {} },
    insertAdjacentHTML() {},
    insertAdjacentElement() {},
    closest() { return fakeElement(); },
  };
}

function createScreens(state) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const screens = screensModule.createTasksScreens({
    getState: () => state,
    getSelectedDate: () => '2026-12-11',
    getActiveTaskId: () => 't1',
    getActiveTaskDate: () => '2026-12-11',
    getTaskFocusOriginSection: () => 'tasks',
    $,
    $$: () => [],
    fmtDate: value => String(value),
    escapeHTML: value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    plannerHeadingInk: () => '#25474c',
    ensureTaskDay: date => state.taskHistory[date] || { tasks: {}, finalized: false },
    taskIsVisibleOnDay: () => true,
    taskIsConsultation: () => false,
    taskFrequencyLabel: () => 'Semanal',
    blockStatusOf: () => '',
    blockStatusLabel: () => 'Pendente',
    taskArea: () => null,
    taskPostponementHistory: () => [],
    postponedDestinationInfo: () => null,
    taskOccurrenceInfoClass: () => '',
    taskPreviousOccurrences: () => [],
    taskFollowingOccurrences: () => [],
    multiSelectValues: () => [],
    taskReviewOccurrences: () => [{
      date: '2026-12-04',
      id: 't1',
      status: 'open',
      task: { id: 't1', name: '<Tarefa>', frequency: 'weekly', icon: '✓' },
    }],
    TASK_FREQUENCY_LABELS: { weekly: 'Semanal' },
  });
  return { screens, elements };
}

test('renderTaskReview mostra resumo, grupos e ocorrência', () => {
  const state = { taskHistory: {} };
  const { screens, elements } = createScreens(state);
  screens.renderTaskReview();
  assert.match(elements.get('#task-review-summary').innerHTML, /ABERTAS/);
  assert.match(elements.get('#task-review-list').innerHTML, /&lt;Tarefa&gt;/);
  assert.match(elements.get('#task-review-list').innerHTML, /data-review-action="complete"/);
});

test('renderTaskFocus preenche nome, contagem e passos', () => {
  const state = {
    taskHistory: {
      '2026-12-11': {
        finalized: false,
        tasks: {
          t1: {
            taskId: 't1',
            name: 'Tarefa em foco',
            icon: '✓',
            frequency: 'weekly',
            kind: 'regular',
            done: false,
            items: [{ id: 'i1', label: 'Passo 1', done: false }],
          },
        },
      },
    },
    tasks: [{ id: 't1', description: 'Descrição' }],
  };
  const { screens, elements } = createScreens(state);
  screens.renderTaskFocus();
  assert.equal(elements.get('#task-focus-name').textContent, 'Tarefa em foco');
  assert.match(elements.get('#task-focus-count').textContent, /0 de 1 passos/);
  assert.match(elements.get('#task-focus-steps').innerHTML, /Passo 1/);
});
