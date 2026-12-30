const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'ritmo-routine-tracker-v1';

async function waitAppReady(page) {
  await page.waitForFunction(() => {
    const version = document.querySelector('#app-version')?.textContent?.trim();
    return Boolean(version);
  });
}

async function resetApp(page) {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitAppReady(page);
}

async function readState(page) {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const decode = (value) => {
      const binary = atob(value);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
      return JSON.parse(window.pako.inflate(bytes, { to: 'string' }));
    };
    if (raw.startsWith('ancora-gz1:')) return decode(raw.slice('ancora-gz1:'.length));
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.ancoraCompressed === 'string') return decode(parsed.ancoraCompressed);
    return parsed;
  }, STORAGE_KEY);
}

async function updateState(page, source) {
  await page.evaluate(({ key, source }) => {
    const raw = localStorage.getItem(key);
    const decode = (value) => {
      const binary = atob(value);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
      return JSON.parse(window.pako.inflate(bytes, { to: 'string' }));
    };
    let data;
    if (raw.startsWith('ancora-gz1:')) data = decode(raw.slice('ancora-gz1:'.length));
    else {
      const parsed = JSON.parse(raw);
      data = parsed && typeof parsed.ancoraCompressed === 'string' ? decode(parsed.ancoraCompressed) : parsed;
    }
    new Function('data', `(${source})(data);`)(data);
    const compressed = window.pako.deflate(JSON.stringify(data), { level: 9 });
    let binary = '';
    const chunkSize = 0x8000;
    for (let index = 0; index < compressed.length; index += chunkSize) {
      binary += String.fromCharCode.apply(null, compressed.subarray(index, index + chunkSize));
    }
    localStorage.setItem(key, JSON.stringify({ ancoraCompressed: btoa(binary), routines: [], history: {} }));
  }, { key: STORAGE_KEY, source });
  await page.reload();
  await waitAppReady(page);
}

async function touchDrag(page, sourceSelector, targetSelector) {
  return page.evaluate(async ({ sourceSelector, targetSelector }) => {
    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
    const source = document.querySelector(sourceSelector);
    const target = document.querySelector(targetSelector);
    if (!source || !target) return { error: 'missing', source: Boolean(source), target: Boolean(target) };
    source.scrollIntoView({ block: 'center', inline: 'center' });
    await sleep(80);
    target.scrollIntoView({ block: 'center', inline: 'center' });
    await sleep(80);
    const sourceRect = source.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const makeTouch = (element, x, y) => new Touch({
      identifier: 9, target: element, clientX: x, clientY: y, pageX: x, pageY: y,
      screenX: x, screenY: y, radiusX: 2, radiusY: 2, rotationAngle: 0, force: 1,
    });
    const start = makeTouch(source, sourceRect.left + sourceRect.width / 2, sourceRect.top + sourceRect.height / 2);
    source.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [start], targetTouches: [start], changedTouches: [start] }));
    await sleep(380);
    const end = makeTouch(target, targetRect.left + targetRect.width / 2, targetRect.top + targetRect.height / 2);
    source.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [end], targetTouches: [end], changedTouches: [end] }));
    await sleep(80);
    const previewsDuring = document.querySelectorAll('.action-drag-preview').length;
    source.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], targetTouches: [], changedTouches: [end] }));
    await sleep(200);
    return {
      previewsDuring,
      previews: document.querySelectorAll('.action-drag-preview').length,
      draggable: source.getAttribute('draggable'),
    };
  }, { sourceSelector, targetSelector });
}

test('configuração mantém Semanas e Mês independentes', async ({ page }) => {
  await resetApp(page);
  await expect(page.locator('#app-version')).toHaveText(/^v\d+$/);

  await page.locator('[data-section="settings"]').click();
  await expect(page.locator('.settings-columns.views-matrix span')).toHaveText([
    'Elemento', 'Cronograma diário', 'Cronograma semanal', 'Principal', 'Secundária',
    'Semanal · Dias', 'Semanal · Semana', 'Mensal · Semanas', 'Mensal · Mês',
  ]);

  const weeks = page.locator('[data-view-group-monthly-weeks="actions"]');
  const month = page.locator('[data-view-group-monthly="actions"]');
  await expect(weeks).toBeChecked();
  await expect(month).toBeChecked();
  await weeks.uncheck({ force: true });
  await page.getByRole('button', { name: 'Salvar alterações' }).click();

  const saved = await readState(page);
  expect(saved.dailyViews.actions.monthlyWeeks).toBe(false);
  expect(saved.dailyViews.actions.monthly).toBe(true);

  await page.reload();
  await waitAppReady(page);
  await page.locator('[data-section="settings"]').click();
  await expect(page.locator('[data-view-group-monthly-weeks="actions"]')).not.toBeChecked();
  await expect(page.locator('[data-view-group-monthly="actions"]')).toBeChecked();
});

test('tela de foco usa a descrição atual do cadastro', async ({ page }) => {
  await resetApp(page);
  const date = '2020-01-06';
  await updateState(page, `data => {
    data.tasks = data.tasks || [];
    data.tasks.push({
      id: 'task-desc-test', name: 'Tarefa com descrição', description: 'Descrição atual do cadastro.',
      icon: '✓', color: '#6f9dc9', frequency: 'weekly', weekdays: [0, 1, 2, 3, 4, 5, 6],
      startDate: '2020-01-01', endDate: '', consultation: false, kind: 'regular', items: [],
      createdAt: '2020-01-01', updatedAt: new Date().toISOString(), deleted: false,
    });
    data.taskHistory = data.taskHistory || {};
    data.taskHistory[${JSON.stringify(date)}] = {
      tasks: {
        'task-desc-test': {
          taskId: 'task-desc-test', name: 'Tarefa com descrição', description: '', icon: '✓',
          color: '#6f9dc9', frequency: 'weekly', scheduledTime: '', durationMinutes: 45,
          consultation: false, kind: 'regular', items: [], done: false, doneTouched: false,
          doneChangedAt: '', blockStatus: '',
        },
      },
      excludedTasks: {}, finalized: false, updatedAt: new Date().toISOString(),
    };
  }`);

  await page.locator('[data-section="planner"]').click();
  await page.evaluate((value) => {
    const input = document.querySelector('#selected-date');
    input.value = value;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, date);
  await expect(page.locator('#selected-date')).toHaveValue(date);
  await page.locator('[data-section="planner-secondary"]').click();
  await page.locator('[data-open-task="task-desc-test"]:visible').first().click();

  await expect(page.locator('#task-focus-dialog')).toHaveJSProperty('open', true);
  await expect(page.locator('#task-focus-description')).toHaveText('Descrição atual do cadastro.');
  await expect(page.locator('#task-focus-description')).toBeVisible();
});

test('tela de foco da tarefa mostra ocorrências anteriores e posteriores', async ({ page }) => {
  await resetApp(page);
  await updateState(page, `data => {
    const now = new Date();
    const iso = date => \`\${date.getFullYear()}-\${String(date.getMonth() + 1).padStart(2, '0')}-\${String(date.getDate()).padStart(2, '0')}\`;
    const start = new Date(now); start.setDate(now.getDate() - 21);
    const nowStamp = now.toISOString();
    const base = { description: '', icon: '✓', color: '#6f9dc9', weekdays: [now.getDay()], startDate: iso(start), endDate: '', consultation: false, kind: 'regular', items: [{ id: 'focus-history-step-1', label: 'Passo de teste', description: '', done: false }], scheduledTime: '', durationMinutes: 45, doneChangedAt: nowStamp, blockStatus: '' };
    data.tasks = (data.tasks || []).filter(task => task.id !== 'focus-history-task');
    data.tasks.push({ ...base, id: 'focus-history-task', name: 'Tarefa com histórico', frequency: 'weekly', createdAt: iso(start), updatedAt: nowStamp, deleted: false });
    data.taskHistory = data.taskHistory || {};
    const snapshot = (done, doneTouched, reviewStatus) => ({ ...base, taskId: 'focus-history-task', name: 'Tarefa com histórico', frequency: 'weekly', done, doneTouched, reviewStatus });
    data.taskHistory[iso(now)] = { tasks: { 'focus-history-task': snapshot(false, false, '') }, excludedTasks: {}, finalized: false, updatedAt: nowStamp };
    const future = new Date(now); future.setDate(now.getDate() + 7);
    data.taskHistory[iso(future)] = { tasks: { 'focus-history-task': snapshot(false, false, '') }, excludedTasks: {}, finalized: false, updatedAt: nowStamp };
    [[7, true, true, 'completed'], [14, false, true, 'not-realized'], [21, false, false, '']].forEach(([days, done, doneTouched, reviewStatus]) => {
      const date = new Date(now); date.setDate(now.getDate() - days);
      data.taskHistory[iso(date)] = { tasks: { 'focus-history-task': snapshot(done, doneTouched, reviewStatus) }, excludedTasks: {}, finalized: false, updatedAt: nowStamp };
    });
  }`);

  await page.locator('[data-section="planner-secondary"]').click();
  await page.locator('[data-open-task="focus-history-task"]:visible').first().click();
  await expect(page.locator('#task-focus-step-section')).toBeVisible();
  const historyAfterSteps = await page.evaluate(() => {
    const steps = document.querySelector('#task-focus-step-section');
    const history = document.querySelector('#task-focus-occurrence-history');
    return Boolean(steps.compareDocumentPosition(history) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(historyAfterSteps).toBe(true);
  await expect(page.locator('#task-focus-history')).toBeVisible();
  await expect(page.locator('#task-focus-history-label')).toContainText('3');
  await expect(page.locator('#task-focus-history-list .focus-history-item')).toHaveCount(3);
  await expect(page.locator('#task-focus-history-list')).toContainText('Concluída');
  await expect(page.locator('#task-focus-history-list')).toContainText('Não realizada');
  await expect(page.locator('#task-focus-history-list')).toContainText('Aberta');
  await expect(page.locator('#task-focus-future-history')).toBeVisible();
  await expect(page.locator('#task-focus-future-history-label')).toContainText('1');
  await expect(page.locator('#task-focus-future-history-list .focus-history-item')).toHaveCount(1);
  await expect(page.locator('#task-focus-future-history-list')).toContainText('Aberta');
});

test('ocorrências de bloco mostram o resultado registrado', async ({ page }) => {
  await resetApp(page);
  await updateState(page, `data => {
    const now = new Date();
    const iso = date => \`\${date.getFullYear()}-\${String(date.getMonth() + 1).padStart(2, '0')}-\${String(date.getDate()).padStart(2, '0')}\`;
    const start = new Date(now); start.setDate(now.getDate() - 21);
    const nowStamp = now.toISOString();
    const base = { description: '', icon: '▣', color: '#c97b4a', weekdays: [now.getDay()], startDate: iso(start), endDate: '', consultation: false, kind: 'block', items: [], scheduledTime: '', durationMinutes: 45, doneChangedAt: nowStamp, blockStatus: '' };
    data.tasks = (data.tasks || []).filter(task => task.id !== 'focus-block-history');
    data.tasks.push({ ...base, id: 'focus-block-history', name: 'Bloco com histórico', frequency: 'weekly', createdAt: iso(start), updatedAt: nowStamp, deleted: false });
    data.taskHistory = data.taskHistory || {};
    const snapshot = blockStatus => ({ ...base, taskId: 'focus-block-history', name: 'Bloco com histórico', frequency: 'weekly', done: Boolean(blockStatus), doneTouched: Boolean(blockStatus), reviewStatus: '', blockStatus });
    data.taskHistory[iso(now)] = { tasks: { 'focus-block-history': snapshot('') }, excludedTasks: {}, finalized: false, updatedAt: nowStamp };
    [[7, 'realized'], [14, 'partial'], [21, 'not-realized']].forEach(([days, blockStatus]) => {
      const date = new Date(now); date.setDate(now.getDate() - days);
      data.taskHistory[iso(date)] = { tasks: { 'focus-block-history': snapshot(blockStatus) }, excludedTasks: {}, finalized: false, updatedAt: nowStamp };
    });
  }`);

  await page.locator('[data-section="planner-secondary"]').click();
  await page.locator('[data-open-task="focus-block-history"]:visible').first().click();
  const history = page.locator('#task-focus-history-list');
  await expect(history.locator('.focus-history-item')).toHaveCount(3);
  await expect(history).toContainText('Realizado');
  await expect(history).toContainText('Realizado parcialmente');
  await expect(history).toContainText('Não realizado');
  await expect(history.locator('.is-block-realized')).toHaveCount(1);
  await expect(history.locator('.is-block-partial')).toHaveCount(1);
  await expect(history.locator('.is-block-not-realized')).toHaveCount(1);
});

test('visão mensal por semanas renderiza os grupos configurados', async ({ page }) => {
  await resetApp(page);
  await updateState(page, `data => {
    const now = new Date();
    const monthKey = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    const day = value => monthKey + '-' + String(value).padStart(2, '0');
    const nowStamp = new Date().toISOString();
    const areaId = (data.actionAreas || []).find(area => !area.deleted)?.id || '';
    const today = now.getDate();
    data.actions = (data.actions || []).filter(action => !String(action.id).startsWith('smoke-'));
    data.actions.push(
      { id: 'smoke-action', title: 'Ação de fumaça', schedule: 'date', scheduledDate: day(today), areaId, completed: false, deleted: false, backlog: false, study: false, leisure: false, history: [], updatedAt: nowStamp },
      { id: 'smoke-study', title: 'Estudo de fumaça', schedule: 'date', scheduledDate: day(today), areaId, completed: false, deleted: false, backlog: false, study: true, leisure: false, history: [], updatedAt: nowStamp },
      { id: 'smoke-leisure', title: 'Lazer de fumaça', schedule: 'date', scheduledDate: day(today), areaId, completed: false, deleted: false, backlog: false, study: false, leisure: true, history: [], updatedAt: nowStamp },
    );
    data.occurrences = (data.occurrences || []).filter(item => !String(item.id).startsWith('smoke-occ-'));
    ['reminder', 'event', 'holiday', 'birthday', 'cycle'].forEach((type) => {
      const scheduledDate = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(today).padStart(2, '0');
      data.occurrences.push({
        id: 'smoke-occ-' + type, type, title: 'Acontecimento ' + type, schedule: 'date',
        scheduledDate, completedDates: [], completionHistory: [], dateExceptions: [],
        consultative: false, deleted: false, updatedAt: nowStamp,
      });
    });
    data.tasks = (data.tasks || []).filter(task => task.id !== 'smoke-monthly-task');
    data.tasks.push({
      id: 'smoke-monthly-task', name: 'Tarefa mensal de fumaça', description: '', icon: '▦',
      color: '#6f9dc9', frequency: 'monthly', monthWeek: 1, weekdays: [0, 1, 2, 3, 4, 5, 6],
      startDate: '2020-01-01', endDate: '', consultation: false, kind: 'regular', items: [],
      createdAt: '2020-01-01', updatedAt: nowStamp, deleted: false,
    });
    const project = (data.projects || []).find(item => !item.deleted);
    if (project) {
      project.tasks = (project.tasks || []).filter(task => task.id !== 'smoke-habit');
      project.tasks.push({
        id: 'smoke-habit', projectId: project.id, code: (project.code || 'P') + '-SMOKE', order: 999,
        title: 'Hábito de fumaça', description: '', type: 'Hábito', recurring: true,
        frequency: 'daily', status: 'Em andamento', progress: null, startDate: '2020-01-01',
        endDate: '', icon: '↻', color: '#73a47e', notes: '', criteria: [],
        occurrences: [{ date: day(1), result: 'realized' }, { date: day(2), result: 'realized' }],
        history: {}, statusHistory: {}, habitTarget: 20, completed: false, updatedAt: nowStamp, deleted: false,
      });
    }
  }`);

  await page.locator('[data-section="monthly"]').click();
  await page.locator('[data-monthly-view="weeks"]').click();
  const seeded = await readState(page);
  expect(seeded.actions.map(action => action.title)).toContain('Ação de fumaça');
  expect(seeded.tasks.map(task => task.name)).toContain('Tarefa mensal de fumaça');
  const labels = await page.locator('#monthly-grid tbody th').allTextContents();
  for (const label of ['Tarefas mensais', 'Ações', 'Estudos', 'Lazer', 'Lembretes', 'Eventos', 'Feriados', 'Aniversários', 'Ciclos', 'Hábitos']) {
    expect(labels.join(' ')).toContain(label);
  }
  await expect(page.locator('#monthly-grid')).toContainText('Tarefa mensal de fumaça');
  await expect(page.locator('#monthly-grid')).toContainText('Ação de fumaça');
  await expect(page.locator('#monthly-grid')).toContainText('Estudo de fumaça');
  await expect(page.locator('#monthly-grid')).toContainText('Lazer de fumaça');
  await expect(page.locator('#monthly-grid')).toContainText('Hábito de fumaça');

  await page.locator('#monthly-grid [data-open-task="smoke-monthly-task"]').first().click();
  await expect(page.locator('#task-focus-dialog')).toHaveJSProperty('open', true);
  await expect(page.locator('#task-focus-name')).toHaveText('Tarefa mensal de fumaça');
  await page.locator('#close-task-focus').click();

  await page.locator('[data-section="settings"]').click();
  await page.locator('[data-view-group-monthly-weeks="actions"]').uncheck({ force: true });
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  await page.locator('[data-section="monthly"]').click();
  await page.locator('[data-monthly-view="weeks"]').click();
  await expect(page.locator('#monthly-grid')).not.toContainText('Ação de fumaça');
  await page.locator('[data-monthly-view="groups"]').click();
  await expect(page.locator('#monthly-groups')).toContainText('Ação de fumaça');

  await page.locator('[data-section="weekly"]').click();
  await page.locator('[data-weekly-view="groups"]').click();
  await expect(page.locator('#weekly-groups')).toContainText('Ação de fumaça');
  await expect(page.locator('#weekly-groups')).toContainText('Estudo de fumaça');
  await expect(page.locator('#weekly-groups')).toContainText('Lazer de fumaça');
  await expect(page.locator('#weekly-groups')).toContainText('Acontecimento reminder');
  await expect(page.locator('#weekly-groups')).toContainText('Hábito de fumaça');
});

test('visão semanal indica tarefas adiadas', async ({ page }) => {
  await resetApp(page);
  const origin = '2020-01-06';
  const target = '2020-01-07';
  await updateState(page, `data => {
    const now = new Date().toISOString();
    const base = {
      name: 'Tarefa adiada', description: '', icon: '✓', color: '#6f9dc9', frequency: 'weekly',
      weekdays: [0, 1, 2, 3, 4, 5, 6], startDate: '2020-01-01', endDate: '', consultation: false,
      kind: 'regular', items: [], scheduledTime: '', durationMinutes: 45, done: false,
      doneTouched: true, doneChangedAt: now, blockStatus: '',
    };
    data.tasks = (data.tasks || []).filter(task => task.id !== 'postpone-weekly-task');
    data.tasks.push({
      id: 'postpone-weekly-task', name: 'Tarefa adiada', description: '', icon: '✓', color: '#6f9dc9',
      frequency: 'weekly', weekdays: [0, 1, 2, 3, 4, 5, 6], startDate: '2020-01-01', endDate: '',
      consultation: false, kind: 'regular', items: [], createdAt: '2020-01-01', updatedAt: now, deleted: false,
    });
    data.taskHistory = data.taskHistory || {};
    data.taskHistory[${JSON.stringify(origin)}] = {
      tasks: {
        'postpone-weekly-task': {
          ...base, taskId: 'postpone-weekly-task', reviewStatus: 'postponed', postponedTo: ${JSON.stringify(target)},
          postponements: [{ from: ${JSON.stringify(origin)}, to: ${JSON.stringify(target)}, at: now }],
        },
      },
      excludedTasks: {}, finalized: false, updatedAt: now,
    };
    data.taskHistory[${JSON.stringify(target)}] = {
      tasks: {
        'postpone-weekly-task': {
          ...base, taskId: 'postpone-weekly-task', doneTouched: false, reviewStatus: '', postponedTo: '',
          manualOccurrence: true, originalDate: ${JSON.stringify(origin)},
          postponements: [{ from: ${JSON.stringify(origin)}, to: ${JSON.stringify(target)}, at: now }],
        },
      },
      excludedTasks: {}, finalized: false, updatedAt: now,
    };
  }`);

  await page.locator('[data-section="weekly"]').click();
  await page.evaluate((date) => {
    const input = document.querySelector('#weekly-date');
    input.value = date;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, origin);

  await expect(page.locator('#weekly-grid')).toContainText('→ 07/01');
  await expect(page.locator('#weekly-grid')).toContainText('← 06/01');

  await page.evaluate(() => document.querySelector('[data-section="tasks"]').click());
  await page.evaluate(() => document.querySelector('[data-task-view="week"]').click());
  await page.evaluate((date) => {
    const input = document.querySelector('#task-week-date');
    input.value = date;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, origin);
  await expect(page.locator('#task-week-grid')).toContainText('→ 07/01');
  await expect(page.locator('#task-week-grid')).toContainText('← 06/01');
});

test('tarefas adiadas mostram o status no dia de destino', async ({ page }) => {
  await resetApp(page);
  const origin = '2020-01-06';
  const target = '2020-01-07';
  await updateState(page, `data => {
    const now = new Date().toISOString();
    const base = {
      name: 'Bloco adiado', description: '', icon: '▣', color: '#c97b4a', frequency: 'weekly',
      weekdays: [0, 1, 2, 3, 4, 5, 6], startDate: '2020-01-01', endDate: '', consultation: false,
      kind: 'block', items: [], scheduledTime: '', durationMinutes: 45, done: false,
      doneTouched: true, doneChangedAt: now, blockStatus: '',
    };
    data.tasks = (data.tasks || []).filter(task => task.id !== 'postpone-block-status');
    data.tasks.push({
      id: 'postpone-block-status', name: 'Bloco adiado', description: '', icon: '▣', color: '#c97b4a',
      frequency: 'weekly', weekdays: [0, 1, 2, 3, 4, 5, 6], startDate: '2020-01-01', endDate: '',
      consultation: false, kind: 'block', items: [], createdAt: '2020-01-01', updatedAt: now, deleted: false,
    });
    data.taskHistory = data.taskHistory || {};
    data.taskHistory[${JSON.stringify(origin)}] = {
      tasks: {
        'postpone-block-status': {
          ...base, taskId: 'postpone-block-status', reviewStatus: 'postponed', postponedTo: ${JSON.stringify(target)},
          postponements: [{ from: ${JSON.stringify(origin)}, to: ${JSON.stringify(target)}, at: now }],
        },
      },
      excludedTasks: {}, finalized: false, updatedAt: now,
    };
    data.taskHistory[${JSON.stringify(target)}] = {
      tasks: {
        'postpone-block-status': {
          ...base, taskId: 'postpone-block-status', done: true, doneTouched: true, reviewStatus: '', postponedTo: '',
          manualOccurrence: true, originalDate: ${JSON.stringify(origin)}, blockStatus: 'partial',
          postponements: [{ from: ${JSON.stringify(origin)}, to: ${JSON.stringify(target)}, at: now }],
        },
      },
      excludedTasks: {}, finalized: false, updatedAt: now,
    };
  }`);

  await page.locator('[data-section="weekly"]').click();
  await page.evaluate((date) => {
    const input = document.querySelector('#weekly-date');
    input.value = date;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, origin);

  await expect(page.locator('#weekly-grid')).toContainText('→ 07/01');
  await expect(page.locator('#weekly-grid')).toContainText('Realizado parcialmente');

  await page.locator('#weekly-grid [data-task-week-date="2020-01-06"]').click();
  await expect(page.locator('#task-focus-postpone-info')).toContainText('Adiada para');
  await expect(page.locator('#task-focus-postpone-info')).toContainText('Realizado parcialmente');
  await page.locator('#close-task-focus').click();

  await page.evaluate(() => document.querySelector('[data-section="tasks"]').click());
  await page.evaluate(() => document.querySelector('[data-task-view="week"]').click());
  await page.evaluate((date) => {
    const input = document.querySelector('#task-week-date');
    input.value = date;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, origin);
  await expect(page.locator('#task-week-grid')).toContainText('→ 07/01');
  await expect(page.locator('#task-week-grid')).toContainText('Realizado parcialmente');
});

test('passos parciais em ocorrência adiada para hoje mantêm o status pendente', async ({ page }) => {
  await resetApp(page);
  const now = new Date();
  const iso = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const target = iso(now);
  const origin = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 3));
  const shortTarget = `${target.slice(8, 10)}/${target.slice(5, 7)}`;
  await updateState(page, `data => {
    const stamp = new Date().toISOString();
    const items = [
      { id: 'step-1', label: 'Passo 1', description: '', active: true },
      { id: 'step-2', label: 'Passo 2', description: '', active: true },
    ];
    const base = {
      name: 'Tarefa com passos adiada', description: '', icon: '✓', color: '#6f9dc9', frequency: 'weekly',
      weekdays: [0, 1, 2, 3, 4, 5, 6], startDate: '2026-01-01', endDate: '', consultation: false, kind: 'regular',
      scheduledTime: '', durationMinutes: 45, done: false, doneTouched: false, doneChangedAt: stamp, blockStatus: '',
      reviewStatus: '', postponedTo: '', taskId: 'postpone-steps-task',
      items: items.map(item => ({ ...item, done: false, touched: false, changedAt: stamp })),
    };
    data.tasks = (data.tasks || []).filter(task => task.id !== 'postpone-steps-task');
    data.tasks.push({
      id: 'postpone-steps-task', name: 'Tarefa com passos adiada', description: '', icon: '✓', color: '#6f9dc9',
      frequency: 'weekly', weekdays: [0, 1, 2, 3, 4, 5, 6], startDate: '2026-01-01', endDate: '',
      consultation: false, kind: 'regular', items, createdAt: '2026-01-01', updatedAt: stamp, deleted: false,
    });
    data.taskHistory = data.taskHistory || {};
    data.taskHistory[${JSON.stringify(origin)}] = {
      tasks: {
        'postpone-steps-task': {
          ...base, reviewStatus: 'postponed', postponedTo: ${JSON.stringify(target)}, doneTouched: true,
          postponements: [{ from: ${JSON.stringify(origin)}, to: ${JSON.stringify(target)}, at: stamp }],
        },
      },
      excludedTasks: {}, finalized: false, updatedAt: stamp,
    };
    data.taskHistory[${JSON.stringify(target)}] = {
      tasks: {
        'postpone-steps-task': {
          ...base, doneTouched: true, reviewStatus: '', postponedTo: '',
          manualOccurrence: true, originalDate: ${JSON.stringify(origin)},
          postponements: [{ from: ${JSON.stringify(origin)}, to: ${JSON.stringify(target)}, at: stamp }],
          items: [
            { ...items[0], done: true, touched: true, changedAt: stamp },
            { ...items[1], done: false, touched: false, changedAt: stamp },
          ],
        },
      },
      excludedTasks: {}, finalized: false, updatedAt: stamp,
    };
  }`);

  await page.locator('[data-section="tasks"]').click();
  await page.evaluate((date) => {
    const input = document.querySelector('#task-date');
    input.value = date;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, target);
  await page.locator('[data-open-task="postpone-steps-task"]:visible').first().click();
  await expect(page.locator('#task-focus-dialog')).toBeVisible();

  const history = page.locator('#task-focus-history-list');
  await expect(history).toContainText(`→ ${shortTarget} · Pendente`);
  await expect(history).not.toContainText('Não realizada');
  await expect(page.locator('#task-focus-steps input[data-task-item="step-1"]')).toBeChecked();

  await page.locator('#task-focus-steps input[data-task-item="step-2"]').check();
  await expect(history).toContainText(`→ ${shortTarget} · Concluída`);

  await page.locator('#task-focus-steps input[data-task-item="step-2"]').uncheck();
  await expect(history).toContainText(`→ ${shortTarget} · Pendente`);
  await expect(history).not.toContainText('Não realizada');
  const saved = await readState(page);
  expect(saved.taskHistory[target].tasks['postpone-steps-task'].doneTouched).toBe(false);
});

test('calendário de projetos risca ocorrências realizadas, parciais, não realizadas e ignoradas', async ({ page }) => {
  await resetApp(page);
  await updateState(page, `data => {
    const project = (data.projects || []).find(item => !item.deleted);
    if (!project) return;
    const now = new Date();
    const monthKey = \`\${now.getFullYear()}-\${String(now.getMonth() + 1).padStart(2, '0')}\`;
    const nowStamp = now.toISOString();
    const results = ['realized', 'partial', 'not-realized', 'skipped', 'scheduled'];
    project.tasks = (project.tasks || []).filter(task => task.id !== 'project-calendar-results');
    project.tasks.push({
      id: 'project-calendar-results', projectId: project.id, code: (project.code || 'P') + '-CAL', order: 999,
      title: 'Ocorrência de calendário', description: '', type: 'Tarefa', recurring: true, frequency: 'monthly',
      monthWeek: 1, weekdays: [], status: 'Em andamento', progress: 100, startDate: '2020-01-01', endDate: '',
      icon: '◈', color: '#73a47e', notes: '', criteria: [],
      occurrences: results.map((result, index) => ({
        id: 'project-calendar-result-' + result,
        date: monthKey + '-' + String(15 + index).padStart(2, '0'),
        expectedDate: monthKey + '-' + String(15 + index).padStart(2, '0'),
        result, progress: 100,
      })),
      history: {}, statusHistory: {}, habitTarget: null, completed: false, updatedAt: nowStamp, deleted: false,
    });
  }`);

  await page.locator('[data-section="projects"]').click();
  await page.locator('[data-project-view="calendar"]').click();
  for (const result of ['realized', 'partial', 'not-realized', 'skipped']) {
    const title = page.locator(`.project-calendar-item.is-${result} .project-calendar-item-title`, { hasText: 'Ocorrência de calendário' }).first();
    await expect(title).toBeVisible();
    const decoration = await title.evaluate(element => getComputedStyle(element).textDecorationLine);
    expect(decoration).toContain('line-through');
  }
  const scheduled = page.locator('.project-calendar-item.is-scheduled .project-calendar-item-title', { hasText: 'Ocorrência de calendário' }).first();
  await expect(scheduled).toBeVisible();
  const scheduledDecoration = await scheduled.evaluate(element => getComputedStyle(element).textDecorationLine);
  expect(scheduledDecoration).not.toContain('line-through');
});

test('ações concluídas recebem risco nas visões principal, secundária, semanal e mensal', async ({ page }) => {
  await resetApp(page);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  await updateState(page, `data => {
    const nowStamp = new Date().toISOString();
    data.actions = (data.actions || []).filter(action => action.id !== 'completed-action-views');
    data.actions.push({
      id: 'completed-action-views', title: 'Ação concluída nas visões', schedule: 'date', scheduledDate: ${JSON.stringify(today)},
      areaId: '', completed: true, completedAt: nowStamp, deleted: false, backlog: false, study: false,
      leisure: false, history: [], updatedAt: nowStamp,
    });
    data.dailyViews.actions.view = 'primary';
  }`);

  const struck = async locator => (await locator.evaluate(element => getComputedStyle(element).textDecorationLine)).includes('line-through');

  await page.locator('[data-section="planner"]').click();
  expect(await struck(page.locator('#planner-grid .planner-action-item.is-done .planner-action-link').first())).toBe(true);

  await updateState(page, `data => { data.dailyViews.actions.view = 'secondary'; }`);
  await page.locator('[data-section="planner-secondary"]').click();
  expect(await struck(page.locator('#planner-secondary-grid .planner-action-item.is-done .planner-action-link').first())).toBe(true);

  await page.locator('[data-section="weekly"]').click();
  expect(await struck(page.locator('#weekly-grid .weekly-action-done > span:last-child').first())).toBe(true);
  await page.locator('[data-weekly-view="groups"]').click();
  expect(await struck(page.locator('#weekly-groups .monthly-group-item.is-done .monthly-group-copy strong').first())).toBe(true);

  await page.locator('[data-section="monthly"]').click();
  await page.locator('[data-monthly-view="weeks"]').click();
  expect(await struck(page.locator('#monthly-grid .weekly-action-done > span:last-child').first())).toBe(true);
  await page.locator('[data-monthly-view="groups"]').click();
  expect(await struck(page.locator('#monthly-groups .monthly-group-item.is-done .monthly-group-copy strong').first())).toBe(true);
});

test('estudos, lazer e acontecimentos concluídos recebem risco nas mesmas visões', async ({ page }) => {
  await resetApp(page);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  await updateState(page, `data => {
    const nowStamp = new Date().toISOString();
    data.actions = (data.actions || []).filter(action => !String(action.id).startsWith('completed-'));
    data.actions.push(
      { id: 'completed-study-views', title: 'Estudo concluído nas visões', study: true, leisure: false, schedule: 'date', scheduledDate: ${JSON.stringify(today)}, areaId: '', completed: true, completedAt: nowStamp, deleted: false, backlog: false, history: [], updatedAt: nowStamp },
      { id: 'completed-leisure-views', title: 'Lazer concluído nas visões', study: false, leisure: true, schedule: 'date', scheduledDate: ${JSON.stringify(today)}, areaId: '', completed: true, completedAt: nowStamp, deleted: false, backlog: false, history: [], updatedAt: nowStamp },
    );
    data.occurrences = (data.occurrences || []).filter(item => item.id !== 'completed-occurrence-views');
    data.occurrences.push({
      id: 'completed-occurrence-views', type: 'reminder', title: 'Acontecimento concluído nas visões',
      schedule: 'date', scheduledDate: ${JSON.stringify(today)}, completedDates: [${JSON.stringify(today)}],
      completionHistory: [], dateExceptions: [], consultative: false, deleted: false, updatedAt: nowStamp,
    });
    ['studies', 'leisure', 'occurrence-reminder'].forEach(key => { data.dailyViews[key].view = 'primary'; });
  }`);

  const struck = async locator => (await locator.evaluate(element => getComputedStyle(element).textDecorationLine)).includes('line-through');
  const titles = ['Estudo concluído nas visões', 'Lazer concluído nas visões', 'Acontecimento concluído nas visões'];

  await page.locator('[data-section="planner"]').click();
  for (const title of titles) {
    expect(await struck(page.locator('#planner-grid .planner-action-item.is-done').filter({ hasText: title }).locator('.planner-action-link').first())).toBe(true);
  }

  await updateState(page, `data => { ['studies', 'leisure', 'occurrence-reminder'].forEach(key => { data.dailyViews[key].view = 'secondary'; }); }`);
  await page.locator('[data-section="planner-secondary"]').click();
  for (const title of titles) {
    expect(await struck(page.locator('#planner-secondary-grid .planner-action-item.is-done').filter({ hasText: title }).locator('.planner-action-link').first())).toBe(true);
  }

  await page.locator('[data-section="weekly"]').click();
  for (const title of titles) {
    expect(await struck(page.locator('#weekly-grid .weekly-action-done').filter({ hasText: title }).locator('span:last-child').first())).toBe(true);
  }
  await page.locator('[data-weekly-view="groups"]').click();
  for (const title of titles) {
    expect(await struck(page.locator('#weekly-groups .monthly-group-item.is-done').filter({ hasText: title }).locator('.monthly-group-copy strong').first())).toBe(true);
  }

  await page.locator('[data-section="monthly"]').click();
  await page.locator('[data-monthly-view="weeks"]').click();
  for (const title of titles) {
    expect(await struck(page.locator('#monthly-grid .weekly-action-done').filter({ hasText: title }).locator('span:last-child').first())).toBe(true);
  }
  await page.locator('[data-monthly-view="groups"]').click();
  for (const title of titles) {
    expect(await struck(page.locator('#monthly-groups .monthly-group-item.is-done').filter({ hasText: title }).locator('.monthly-group-copy strong').first())).toBe(true);
  }
});

test('revisão de pendências aceita múltiplos filtros de frequência e situação', async ({ page }) => {
  await resetApp(page);
  const now = new Date();
  const iso = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const openDate = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const doneDate = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 2));
  await updateState(page, `data => {
    const nowStamp = new Date().toISOString();
    const base = { description: '', icon: '✓', color: '#6f9dc9', weekdays: [0, 1, 2, 3, 4, 5, 6], consultation: false, kind: 'regular', items: [], scheduledTime: '', durationMinutes: 45, doneTouched: false, doneChangedAt: '', blockStatus: '', reviewStatus: '' };
    data.tasks = (data.tasks || []).filter(task => !String(task.id).startsWith('review-filter-'));
    data.tasks.push(
      { ...base, id: 'review-filter-weekly', name: 'Semanal aberta', frequency: 'weekly', startDate: ${JSON.stringify(openDate)}, endDate: ${JSON.stringify(openDate)}, createdAt: ${JSON.stringify(openDate)}, updatedAt: nowStamp, deleted: false },
      { ...base, id: 'review-filter-monthly', name: 'Mensal concluída', frequency: 'monthly', monthWeek: 1, startDate: ${JSON.stringify(doneDate)}, endDate: ${JSON.stringify(doneDate)}, createdAt: ${JSON.stringify(doneDate)}, updatedAt: nowStamp, deleted: false },
    );
    data.taskHistory = data.taskHistory || {};
    data.taskHistory[${JSON.stringify(openDate)}] = {
      tasks: { 'review-filter-weekly': { ...base, taskId: 'review-filter-weekly', name: 'Semanal aberta', frequency: 'weekly', done: false } },
      excludedTasks: {}, finalized: false, updatedAt: nowStamp,
    };
    data.taskHistory[${JSON.stringify(doneDate)}] = {
      tasks: { 'review-filter-monthly': { ...base, taskId: 'review-filter-monthly', name: 'Mensal concluída', frequency: 'monthly', done: true, doneTouched: true, reviewStatus: 'completed' } },
      excludedTasks: {}, finalized: false, updatedAt: nowStamp,
    };
  }`);

  await page.locator('[data-section="tasks"]').click();
  await page.locator('[data-task-view="review"]').click();
  await expect(page.locator('#task-review-list')).toContainText('Semanal aberta');
  await expect(page.locator('#task-review-list')).not.toContainText('Mensal concluída');

  await page.locator('#task-review-frequency .multi-select-toggle').click();
  await page.locator('#task-review-frequency input[value="weekly"]').check();
  await page.locator('#task-review-frequency input[value="monthly"]').check();
  await expect(page.locator('#task-review-frequency .multi-select-toggle')).toHaveText('2 selecionados');
  await expect(page.locator('#task-review-list')).toContainText('Semanal aberta');
  await expect(page.locator('#task-review-list')).not.toContainText('Mensal concluída');

  await page.locator('#task-review-status .multi-select-toggle').click();
  await page.locator('#task-review-status input[value="completed"]').check();
  await expect(page.locator('#task-review-status .multi-select-toggle')).toHaveText('2 selecionados');
  await expect(page.locator('#task-review-list')).toContainText('Semanal aberta');
  await expect(page.locator('#task-review-list')).toContainText('Mensal concluída');

  await page.locator('#task-review-clear').click();
  await expect(page.locator('#task-review-frequency .multi-select-toggle')).toHaveText('Todas');
  await expect(page.locator('#task-review-status .multi-select-toggle')).toHaveText('Abertas');
  await expect(page.locator('#task-review-list')).toContainText('Semanal aberta');
  await expect(page.locator('#task-review-list')).not.toContainText('Mensal concluída');
});

test('migração habilita acontecimentos mensais sem sobrescrever escolha posterior', async ({ page }) => {
  await resetApp(page);
  await updateState(page, `data => {
    data.version = 16;
    data.dailyViews['occurrence-reminder'].monthly = false;
    data.dailyViews['occurrence-reminder'].monthlyWeeks = false;
  }`);

  const migrated = await readState(page);
  expect(migrated.version).toBeGreaterThanOrEqual(17);
  expect(migrated.dailyViews['occurrence-reminder'].monthly).toBe(true);
  expect(migrated.dailyViews['occurrence-reminder'].monthlyWeeks).toBe(true);
  expect(migrated.dailyViews['occurrences-overdue'].monthly).toBe(false);

  await updateState(page, `data => {
    data.dailyViews['occurrence-reminder'].monthly = false;
    data.dailyViews['occurrence-reminder'].monthlyWeeks = false;
  }`);
  const configured = await readState(page);
  expect(configured.dailyViews['occurrence-reminder'].monthly).toBe(false);
  expect(configured.dailyViews['occurrence-reminder'].monthlyWeeks).toBe(false);
});

test.describe('arraste por toque', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('move ações nas visões Dia e Semana e limpa o preview', async ({ page }) => {
    await resetApp(page);
    const now = new Date();
    const iso = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    const tuesday = new Date(monday); tuesday.setDate(monday.getDate() + 1);
    const thursday = new Date(monday); thursday.setDate(monday.getDate() + 3);
    const dateTarget = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2));
    const weekTarget = iso(thursday);

    await updateState(page, `data => {
      const nowStamp = new Date().toISOString();
      data.actions = (data.actions || []).filter(action => !String(action.id).startsWith('touch-drag-'));
      data.actions.push(
        { id: 'touch-drag-date', title: 'Arraste dia', schedule: 'date', scheduledDate: ${JSON.stringify(iso(now))}, areaId: '', completed: false, deleted: false, backlog: false, study: false, leisure: false, history: [], updatedAt: nowStamp },
        { id: 'touch-drag-week', title: 'Arraste semana', schedule: 'date', scheduledDate: ${JSON.stringify(iso(tuesday))}, areaId: '', completed: false, deleted: false, backlog: false, study: false, leisure: false, history: [], updatedAt: nowStamp },
      );
    }`);

    await page.evaluate(() => document.querySelector('[data-section="actions"]').click());
    await page.evaluate(() => document.querySelector('[data-action-view="date"]').click());
    const dateDrag = await touchDrag(page, '[data-drag-action-calendar="touch-drag-date"]', `[data-action-calendar-date="${dateTarget}"]`);
    expect(dateDrag).toMatchObject({ previewsDuring: 0, previews: 0, draggable: 'true' });
    const dateState = await readState(page);
    expect(dateState.actions.find(action => action.id === 'touch-drag-date').scheduledDate).toBe(dateTarget);

    await page.evaluate(() => document.querySelector('[data-action-view="week"]').click());
    await page.evaluate((date) => {
      const input = document.querySelector('#action-week-date');
      input.value = date;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, iso(tuesday));
    await page.waitForTimeout(100);
    const weekDrag = await touchDrag(page, '[data-drag-action-week="touch-drag-week"]', `[data-action-week-date="${weekTarget}"]`);
    expect(weekDrag).toMatchObject({ previewsDuring: 0, previews: 0, draggable: 'true' });
    const weekState = await readState(page);
    expect(weekState.actions.find(action => action.id === 'touch-drag-week').scheduledDate).toBe(weekTarget);
  });
});

test('registro medidas cria, mescla, edita e exclui', async ({ page }) => {
  await resetApp(page);
  await page.locator('[data-section="summary"]').click();
  await page.locator('[data-summary-view="medidas"]').click();
  await expect(page.locator('#summary-medidas')).toBeVisible();
  await page.locator('[data-medidas-view="historico"]').click();
  await expect(page.locator('#medidas-history')).toContainText('Nenhuma medida registrada');

  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  await page.locator('[data-medida-open]').click();
  await expect(page.locator('#measurement-dialog')).toHaveJSProperty('open', true);
  await page.locator('#measurement-date').fill(date);
  await page.locator('#measurement-weight').fill('89,9');
  await page.locator('#measurement-cintura').fill('93');
  await page.locator('#measurement-note').fill('teste de medidas');
  await page.locator('#measurement-form button[type="submit"]').click();

  await expect(page.locator('.medidas-item')).toHaveCount(1);
  await expect(page.locator('.medidas-card').first()).toContainText('89,9');
  let saved = await readState(page);
  expect(saved.version).toBeGreaterThanOrEqual(18);
  expect(saved.measurements).toHaveLength(1);
  expect(saved.measurements[0]).toMatchObject({ date, weightKg: 89.9, note: 'teste de medidas', deleted: false });
  expect(saved.measurements[0].measures.cintura).toBe(93);

  page.once('dialog', dialog => dialog.accept());
  await page.locator('[data-medida-open]').click();
  await page.locator('#measurement-date').fill(date);
  await page.locator('#measurement-quadril').fill('110,5');
  await page.locator('#measurement-form button[type="submit"]').click();
  await expect(page.locator('.medidas-item')).toHaveCount(1);
  await expect(page.locator('.medidas-item-values')).toContainText('Quadril');
  await expect(page.locator('.medidas-item-values')).toContainText('110,5');

  await page.locator('[data-edit-measurement]').click();
  await page.locator('#measurement-weight').fill('90,1');
  await page.locator('#measurement-form button[type="submit"]').click();
  await expect(page.locator('.medidas-item-weight')).toHaveText('90,1 kg');

  page.once('dialog', dialog => dialog.accept());
  await page.locator('[data-delete-measurement]').click();
  await expect(page.locator('.medidas-item')).toHaveCount(0);
  saved = await readState(page);
  expect(saved.measurements[0].deleted).toBe(true);
});

test('registro medidas importa o legado e mantém registros só de medidas', async ({ page }) => {
  await page.goto('/index.html?importar-medidas=1');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitAppReady(page);
  await expect(page.locator('#summary-medidas')).toBeVisible();
  await expect(page.locator('.medidas-import')).toBeVisible();

  const stamp = new Date().toISOString();
  const payload = {
    schema: 1,
    source: 'teste',
    generatedAt: stamp,
    heightCm: 176,
    records: [
      { id: 'legado-peso', date: '2020-01-01', weightKg: 70, note: 'peso real', measures: {}, source: 'legacy-peso', createdAt: stamp, updatedAt: stamp, deleted: false },
      { id: 'legado-medida', date: '2020-02-01', weightKg: null, note: 'só medidas', measures: { umbigo: 100, cintura: 85 }, source: 'legacy-geral', createdAt: stamp, updatedAt: stamp, deleted: false },
      { id: 'legado-mesclado', date: '2020-03-01', weightKg: 71, note: 'peso + medidas', measures: { cintura: 86 }, source: 'legacy-merged', createdAt: stamp, updatedAt: stamp, deleted: false },
    ],
  };
  await page.locator('#medidas-import-file').setInputFiles({
    name: 'legado-medidas.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(payload), 'utf8'),
  });

  await expect(page.locator('.medidas-item')).toHaveCount(3);
  await expect(page.locator('.medidas-item-weight')).toHaveText(['71 kg', 'Sem peso', '70 kg']);
  await expect(page.locator('.medidas-card').first()).toContainText('71');

  const saved = await readState(page);
  expect(saved.measurements).toHaveLength(3);
  expect(saved.measurements.filter(item => !item.deleted && !item.weightKg)).toHaveLength(1);
  expect(saved.measurementsImportedAt).toBeTruthy();

  await page.reload();
  await waitAppReady(page);
  await expect(page.locator('.medidas-item')).toHaveCount(3);
});

test('registro esmaltes permite novo registro, edição e exclusão', async ({ page }) => {
  await resetApp(page);
  await page.locator('[data-section="summary"]').click();
  await page.locator('[data-summary-view="esmaltes"]').click();
  await expect(page.locator('#summary-esmaltes')).toBeVisible();
  expect(await page.locator('.esmalte-chip').count()).toBeGreaterThan(0);
  expect(await page.locator('.esmalte-chip[data-edit-esmalte]').count()).toBe(0);

  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const startDate = `${monthKey}-01`;
  const endDate = `${monthKey}-${String(Math.min(now.getDate(), 3)).padStart(2, '0')}`;

  await page.locator('[data-add-esmalte]').click();
  await expect(page.locator('#esmalte-dialog')).toHaveJSProperty('open', true);
  await page.locator('#esmalte-start').fill(startDate);
  await page.locator('#esmalte-end').fill(endDate);
  await page.locator('#esmalte-part').selectOption('Pés');
  await page.locator('#esmalte-name').fill('Esmalte de teste');
  await page.locator('#esmalte-color').evaluate(element => { element.value = '#123456'; });
  await page.locator('#esmalte-form button[type="submit"]').click();

  const chip = page.locator('.esmalte-chip[data-edit-esmalte]').filter({ hasText: 'Esmalte de teste' }).first();
  await expect(chip).toBeVisible();
  let saved = await readState(page);
  expect(saved.version).toBeGreaterThanOrEqual(20);
  expect(saved.esmalteEntries).toHaveLength(1);
  expect(saved.esmalteEntries[0]).toMatchObject({ startDate, endDate, part: 'Pés', name: 'Esmalte de teste', color: '123456', deleted: false });

  await chip.click();
  await expect(page.locator('#esmalte-dialog')).toHaveJSProperty('open', true);
  await expect(page.locator('#esmalte-start')).toHaveValue(startDate);
  await expect(page.locator('#esmalte-end')).toHaveValue(endDate);
  await page.locator('#esmalte-name').fill('Esmalte editado');
  await page.locator('#esmalte-form button[type="submit"]').click();
  const edited = page.locator('.esmalte-chip[data-edit-esmalte]').filter({ hasText: 'Esmalte editado' }).first();
  await expect(edited).toBeVisible();

  page.once('dialog', dialog => dialog.accept());
  await edited.click();
  await page.locator('#delete-esmalte').click();
  await expect(page.locator('.esmalte-chip[data-edit-esmalte]').filter({ hasText: 'Esmalte editado' })).toHaveCount(0);
  saved = await readState(page);
  expect(saved.esmalteEntries[0].deleted).toBe(true);
});

test('aba notas do resumo mostra as anotações do dia, da semana e do mês', async ({ page }) => {
  await resetApp(page);
  const now = new Date();
  const mondayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const monday = `${mondayDate.getFullYear()}-${String(mondayDate.getMonth() + 1).padStart(2, '0')}-${String(mondayDate.getDate()).padStart(2, '0')}`;
  const dayDate = new Date(mondayDate.getFullYear(), mondayDate.getMonth(), mondayDate.getDate() + 1);
  const day = `${dayDate.getFullYear()}-${String(dayDate.getMonth() + 1).padStart(2, '0')}-${String(dayDate.getDate()).padStart(2, '0')}`;
  const thursday = new Date(mondayDate.getFullYear(), mondayDate.getMonth(), mondayDate.getDate() + 3);
  const month = `${thursday.getFullYear()}-${String(thursday.getMonth() + 1).padStart(2, '0')}`;

  await updateState(page, `data => {
    const stamp = new Date().toISOString();
    data.version = 22;
    data.dayNotes = { ${JSON.stringify(day)}: { text: 'Anotação do dia de teste', updatedAt: stamp } };
    data.weekNotes = { ${JSON.stringify(monday)}: { text: 'Anotação da semana de teste', updatedAt: stamp } };
    data.monthNotes = { ${JSON.stringify(month)}: { text: 'Anotação do mês de teste', updatedAt: stamp } };
    data.weekRegistries = { ${JSON.stringify(monday)}: { text: 'Registro da semana existente', updatedAt: stamp } };
    data.monthRegistries = { ${JSON.stringify(month)}: { text: 'Registro do mês existente', updatedAt: stamp } };
  }`);

  await page.locator('[data-section="summary"]').click();
  await page.locator('[data-summary-view="notas"]').click();
  await expect(page.locator('#summary-notas')).toBeVisible();
  await expect(page.locator('#notas-list')).toContainText('Anotação do mês de teste');
  await expect(page.locator('#notas-list')).toContainText('Anotação da semana de teste');
  await expect(page.locator('#notas-list')).toContainText('Anotação do dia de teste');
  await expect(page.locator('#notas-list')).not.toContainText('Registro');

  await page.locator('[data-summary-view="recordacoes"]').click();
  await expect(page.locator('#summary-notas')).toBeHidden();
  await expect(page.locator('#summary-recordacoes')).toBeVisible();
  await expect(page.locator('#recordacoes-list')).toContainText('Registro do mês existente');
});

test('registro medidas mostra apenas as notas das medidas em hierarquia com peso', async ({ page }) => {
  await resetApp(page);
  const now = new Date();
  const year = String(now.getFullYear());
  const month = `${year}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const date = `${month}-${String(now.getDate()).padStart(2, '0')}`;
  const mondayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const monday = `${mondayDate.getFullYear()}-${String(mondayDate.getMonth() + 1).padStart(2, '0')}-${String(mondayDate.getDate()).padStart(2, '0')}`;

  await updateState(page, `data => {
    const stamp = new Date().toISOString();
    data.version = 22;
    data.dayNotes = { ${JSON.stringify(date)}: { text: 'Nota antiga do dia', updatedAt: stamp } };
    data.weekNotes = { ${JSON.stringify(monday)}: { text: 'Nota antiga da semana', updatedAt: stamp } };
    data.monthNotes = { ${JSON.stringify(month)}: { text: 'Nota antiga do mês', updatedAt: stamp } };
    data.monthRegistries = { ${JSON.stringify(month)}: { text: 'Registro antigo do mês', updatedAt: stamp } };
    data.measurements = [{ id: 'note-test', date: ${JSON.stringify(date)}, weightKg: 89.9, note: 'Observação da medida', measures: { cintura: 93 }, source: 'manual', createdAt: stamp, updatedAt: stamp, deleted: false }];
  }`);

  await page.locator('[data-section="summary"]').click();
  await page.locator('[data-summary-view="medidas"]').click();
  await page.locator('[data-medidas-view="peso-notas"]').click();
  await expect(page.locator('.medidas-notes-year')).toHaveCount(1);
  await expect(page.locator('#medidas-notes')).toContainText('Observação da medida');
  await expect(page.locator('#medidas-notes')).toContainText('1 nota');
  await expect(page.locator('#medidas-notes')).not.toContainText('Nota antiga');
  await expect(page.locator('#medidas-notes')).not.toContainText('Registro antigo');
  await expect(page.locator('.medidas-note-day .medidas-weight-badge')).toHaveText('89,9 kg');
  await expect(page.locator('[data-year-note]')).toHaveCount(0);
});

test('lazer registra status, datas e episódios com calendário e histórico', async ({ page }) => {
  await resetApp(page);
  await updateState(page, `data => {
    const now = new Date();
    const monthKey = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    const today = monthKey + '-' + String(now.getDate()).padStart(2, '0');
    const nowStamp = new Date().toISOString();
    data.actions = (data.actions || []).filter(action => !String(action.id).startsWith('leisure-test-'));
    data.actions.push({
      id: 'leisure-test-series', title: 'Série de teste', leisure: true, leisureType: 'series',
      backlog: true, seasonOf: '', season: null, schedule: 'month', scheduledMonth: '', scheduledDate: '',
      completed: false, completedAt: '', deleted: false, status: 'wishlist', startedAt: '', finishedAt: '',
      episodeCount: null, autoCompleted: false, history: [], createdAt: today, updatedAt: nowStamp,
      parentId: '', study: false, description: '', notes: '', icon: '📺', color: '#d58ca6',
      areaId: '', scheduledTime: '', durationMinutes: null, week: null, dueDate: ''
    });
    data.actions.push({
      id: 'leisure-test-season', title: 'Série de teste', leisure: true, leisureType: 'series',
      backlog: false, seasonOf: 'leisure-test-series', season: 1, schedule: 'date', scheduledDate: today,
      scheduledMonth: '', completed: false, completedAt: '', deleted: false, status: 'wishlist',
      startedAt: '', finishedAt: '', episodeCount: 3, autoCompleted: false, history: [],
      createdAt: today, updatedAt: nowStamp, parentId: '', study: false, description: '', notes: '',
      icon: '📺', color: '#d58ca6', areaId: '', scheduledTime: '', durationMinutes: null, week: null, dueDate: ''
    });
    data.actions.push({
      id: 'leisure-test-film', title: 'Filme de teste', leisure: true, leisureType: 'film',
      backlog: true, seasonOf: '', season: null, schedule: 'month', scheduledMonth: '', scheduledDate: '',
      completed: false, completedAt: '', deleted: false, status: 'wishlist', startedAt: '', finishedAt: '',
      episodeCount: null, autoCompleted: false, history: [], createdAt: today, updatedAt: nowStamp,
      parentId: '', study: false, description: '', notes: '', icon: '🎬', color: '#d58ca6',
      areaId: '', scheduledTime: '', durationMinutes: null, week: null, dueDate: ''
    });
    data.actions.push({
      id: 'leisure-test-book', title: 'Livro de teste', leisure: true, leisureType: 'book',
      backlog: false, seasonOf: '', season: null, schedule: 'month', scheduledMonth: monthKey, scheduledDate: '',
      completed: false, completedAt: '', deleted: false, status: 'in-progress', startedAt: today, finishedAt: '',
      episodeCount: null, autoCompleted: false, history: [], createdAt: today, updatedAt: nowStamp,
      parentId: '', study: false, description: '', notes: '', icon: '📚', color: '#d58ca6',
      areaId: '', scheduledTime: '', durationMinutes: null, week: null, dueDate: ''
    });
    data.leisureEpisodes = [];
  }`);

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  let saved;

  await page.locator('[data-section="leisure"]').click();
  const seasonCard = page.locator('.leisure-item[data-drag-leisure="leisure-test-season"]');
  await expect(seasonCard).toContainText('Quero assistir');
  await expect(seasonCard).toContainText('0/3 episódios');

  await page.locator('[data-leisure-view="backlog"]').click();
  const filmCard = page.locator('.leisure-item', { hasText: 'Filme de teste' });
  await expect(filmCard).toContainText('Quero assistir');
  await filmCard.locator('.leisure-status-chip').click();
  await page.locator('[data-leisure-status-menu="leisure-test-film"] [data-leisure-status="done"]').click();
  saved = await readState(page);
  expect(saved.actions.find(action => action.id === 'leisure-test-film').status).toBe('done');
  expect(saved.actions.find(action => action.id === 'leisure-test-film').completed).toBe(true);
  await page.locator('[data-leisure-view="annual"]').click();

  await seasonCard.locator('.leisure-status-chip').click();
  await expect(page.locator('[data-leisure-status-menu="leisure-test-season"]')).toBeVisible();
  await page.locator('[data-leisure-status-menu="leisure-test-season"] [data-leisure-status="paused"]').click();
  saved = await readState(page);
  expect(saved.actions.find(action => action.id === 'leisure-test-season').status).toBe('paused');
  await expect(seasonCard).toContainText('Pausado');

  await page.locator('[data-add-leisure-episode="leisure-test-season"]').click();
  await expect(page.locator('#leisure-episode-dialog')).toBeVisible();
  await page.locator('#leisure-episode-note').fill('Primeiro episódio');
  await page.locator('#leisure-episode-form .primary-button').click();
  await expect(page.locator('#toast')).toContainText('Episódio 1');

  saved = await readState(page);
  expect(saved.leisureEpisodes).toHaveLength(1);
  expect(saved.actions.find(action => action.id === 'leisure-test-season').status).toBe('in-progress');

  await seasonCard.locator('.leisure-item-main').click();
  await expect(page.locator('#leisure-focus-dialog')).toBeVisible();
  await expect(page.locator('#leisure-focus-episodes')).toContainText('Primeiro episódio');

  await page.locator('#leisure-focus-add-episode').click();
  await page.locator('#leisure-episode-number').fill('2');
  await page.locator('#leisure-episode-save-next').click();
  await page.locator('#leisure-episode-number').fill('3');
  await page.locator('#leisure-episode-form .primary-button').click();
  await expect(page.locator('#leisure-undo-banner')).toBeVisible();

  saved = await readState(page);
  let season = saved.actions.find(action => action.id === 'leisure-test-season');
  expect(season.status).toBe('done');
  expect(season.completed).toBe(true);
  expect(season.finishedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  await page.locator('#leisure-focus-undo-complete').click();
  saved = await readState(page);
  season = saved.actions.find(action => action.id === 'leisure-test-season');
  expect(season.status).toBe('in-progress');
  expect(season.finishedAt).toBe('');
  await page.locator('#close-leisure-focus').click();

  await page.locator('[data-leisure-view="calendar"]').click();
  await expect(page.locator('.leisure-calendar')).toContainText('Série de teste');
  await expect(page.locator('.leisure-calendar')).toContainText('E1');
  await expect(page.locator('.action-calendar-item.leisure-calendar-completed')).toContainText('Filme de teste');
  await expect(page.locator('.leisure-calendar-undated')).toContainText('Livro de teste');

  await page.locator('[data-leisure-view="list"]').click();
  await expect(page.locator('.leisure-list-table')).toContainText('Assistindo');
  await expect(page.locator('.leisure-list-table')).toContainText('3/3');
  await page.locator('#leisure-filter-status').selectOption('done');
  await expect(page.locator('.leisure-list-table')).toContainText('Filme de teste');
  await expect(page.locator('.leisure-list-table')).not.toContainText('Série de teste');
  await page.locator('#leisure-filter-status').selectOption('');

  await page.locator('.leisure-list-actions [data-open-leisure="leisure-test-season"]').click();
  await expect(page.locator('#leisure-focus-dialog')).toBeVisible();
  await page.locator('[data-leisure-focus-finished="leisure-test-season"]').fill(todayKey);
  await page.locator('[data-leisure-focus-finished="leisure-test-season"]').press('Tab');
  saved = await readState(page);
  season = saved.actions.find(action => action.id === 'leisure-test-season');
  expect(season.status).toBe('done');
  expect(season.finishedAt).toBe(todayKey);
});

test('aba Progresso abre a tela de projetos que têm hábitos', async ({ page }) => {
  await resetApp(page);
  const state = await readState(page);
  const project = state.projects.find(item => !item.deleted &&
    (item.tasks || []).some(task => !task.deleted && (task.type === 'Hábito' || task.habitTracking)));
  expect(project).toBeTruthy();

  await page.locator('[data-section="projects"]').click();
  await page.locator('[data-project-view="progress"]').click();
  await page.locator(`#projects-content [data-open-project="${project.id}"]`).click();

  await expect(page.locator('#project-focus-dialog')).toBeVisible();
  await expect(page.locator('#project-focus-name')).toHaveText(project.title);
  await expect(page.locator('#project-focus-month-notes .project-notes-year')).toHaveCount(1);
  await expect(page.locator('#project-focus-month-notes .project-notes-year-title')).toHaveText(String(new Date().getFullYear()));
  await expect(page.locator('#project-focus-month-notes .project-month-note-title').first()).not.toContainText(String(new Date().getFullYear()));
});

test('notas do projeto mostram a nota completa recolhida e o editor ao abrir', async ({ page }) => {
  await resetApp(page);
  const state = await readState(page);
  const project = state.projects.find(item => !item.deleted &&
    (item.tasks || []).some(task => !task.deleted && (task.type === 'Hábito' || task.habitTracking)));
  expect(project).toBeTruthy();

  const now = new Date();
  const previous = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const month = `${previous.getFullYear()}-${String(previous.getMonth() + 1).padStart(2, '0')}`;
  const note = 'Esta é uma nota longa de projeto que precisa aparecer inteira quando o mês está recolhido, sem cortes nem reticências.';
  expect(note.length).toBeGreaterThan(90);

  await updateState(page, `data => {
    const project = data.projects.find(item => item.id === ${JSON.stringify(project.id)});
    const stamp = new Date().toISOString();
    project.monthNotes = { ...(project.monthNotes || {}), ${JSON.stringify(month)}: ${JSON.stringify(note)} };
    project.monthNotesUpdatedAt = { ...(project.monthNotesUpdatedAt || {}), ${JSON.stringify(month)}: stamp };
  }`);

  await page.locator('[data-section="projects"]').click();
  await page.locator('[data-project-view="progress"]').click();
  await page.locator(`#projects-content [data-open-project="${project.id}"]`).click();

  const monthNote = page.locator(`#project-focus-month-notes [data-project-note-month="${month}"]`);
  await expect(monthNote.locator('.project-month-note-preview')).toHaveText(note);
  await expect(monthNote.locator('textarea')).toBeHidden();

  await monthNote.locator('summary').click();
  await expect(monthNote.locator('textarea')).toBeVisible();
  await expect(monthNote.locator('textarea')).toHaveValue(note);
  await expect(monthNote.locator('.project-month-note-preview')).toBeHidden();
});

test('notas do projeto mantêm ano e mês abertos após re-renderizar', async ({ page }) => {
  await resetApp(page);
  const state = await readState(page);
  const project = state.projects.find(item => !item.deleted);
  expect(project).toBeTruthy();

  await page.locator('[data-section="projects"]').click();
  await page.locator('[data-project-view="progress"]').click();
  await page.locator(`#projects-content [data-open-project="${project.id}"]`).click();

  const openMonthSummaries = page.locator('#project-focus-month-notes details[data-project-note-month][open] > summary');
  while (await openMonthSummaries.count()) await openMonthSummaries.first().click();
  const openYearSummaries = page.locator('#project-focus-month-notes details[data-project-note-year][open] > summary');
  while (await openYearSummaries.count()) await openYearSummaries.first().click();

  await page.locator('#project-focus-month-notes details[data-project-note-year] > summary').first().click();
  await page.locator('[data-focus-month-shift="-1"]').click();
  await expect(page.locator('#project-focus-month-notes details[data-project-note-year][open]')).toHaveCount(1);

  await page.locator('#project-focus-month-notes details[data-project-note-month] > summary').first().click();
  await page.locator('[data-focus-month-shift="-1"]').click();
  await expect(page.locator('#project-focus-month-notes details[data-project-note-month][open]')).toHaveCount(1);
});

test('histórico de projetos abre a tela de uma atividade', async ({ page }) => {
  await resetApp(page);
  const state = await readState(page);
  let candidate = null;
  for (const project of state.projects.filter(item => !item.deleted)) {
    const task = (project.tasks || []).find(item => !item.deleted && item.type !== 'Hábito' && !item.habitTracking);
    if (task) { candidate = task; break; }
  }
  expect(candidate).toBeTruthy();

  await page.locator('[data-section="projects"]').click();
  await page.locator('[data-project-view="history"]').click();
  const button = page.locator(`#projects-content [data-open-project-task="${candidate.id}"]`).first();
  await button.scrollIntoViewIfNeeded();
  await button.click();

  await expect(page.locator('#project-activity-dialog')).toBeVisible();
  await expect(page.locator('#project-activity-name')).toHaveText(candidate.title);
});

test('notas e recordações mantêm o mês aberto após re-renderizar', async ({ page }) => {
  await resetApp(page);
  await updateState(page, `data => {
    const now = new Date();
    const month = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    const date = month + '-15';
    const stamp = now.toISOString();
    data.monthNotes = { [month]: { text: 'Nota do mês para expandir', updatedAt: stamp } };
    data.weekNotes = { [date]: { text: 'Nota da semana para expandir', updatedAt: stamp } };
    data.monthRegistries = { [month]: { text: 'Registro do mês para expandir', updatedAt: stamp } };
    data.weekRegistries = { [date]: { text: 'Registro da semana para expandir', updatedAt: stamp } };
  }`);

  await page.locator('[data-section="summary"]').click();
  await page.locator('[data-summary-view="notas"]').click();
  const notesMonth = page.locator('#notas-list details.registry-month').first();
  await notesMonth.locator('summary').click();
  await expect(notesMonth).toHaveJSProperty('open', true);

  await page.locator('[data-summary-view="recordacoes"]').click();
  const recordsMonth = page.locator('#recordacoes-list details.registry-month').first();
  await recordsMonth.locator('summary').click();
  await expect(recordsMonth).toHaveJSProperty('open', true);

  await page.locator('[data-summary-view="notas"]').click();
  await expect(page.locator('#notas-list details.registry-month').first()).toHaveJSProperty('open', true);
  await page.locator('[data-summary-view="recordacoes"]').click();
  await expect(page.locator('#recordacoes-list details.registry-month').first()).toHaveJSProperty('open', true);
});

test('configurações do menu mantêm os ícones escolhidos até salvar', async ({ page }) => {
  await resetApp(page);
  await page.locator('[data-section="settings"]').click();
  await page.locator('[data-settings-view="menu"]').click();

  const inputs = page.locator('#menu-icon-list [data-menu-icon-input]');
  const first = inputs.nth(0);
  const second = inputs.nth(1);
  const firstSection = await first.getAttribute('data-menu-icon-input');
  const secondSection = await second.getAttribute('data-menu-icon-input');

  await first.fill('★');
  await second.click();
  await expect(first).toHaveValue('★');
  await expect(page.locator(`#menu-icon-list [data-menu-icon-row="${firstSection}"] [data-menu-icon-preview]`)).toHaveText('★');
  await expect(page.locator(`#menu-icon-list [data-menu-icon-row="${firstSection}"] [data-menu-icon-status]`)).toHaveText('Ícone personalizado');

  await second.fill('◆');
  await first.click();
  await expect(second).toHaveValue('◆');
  await expect(first).toHaveValue('★');

  await page.locator('[data-settings-view="views"]').click();
  await page.locator('[data-settings-view="menu"]').click();
  await expect(first).toHaveValue('★');
  await expect(second).toHaveValue('◆');
  await expect(page.locator(`#menu-icon-list [data-menu-icon-row="${secondSection}"] [data-menu-icon-preview]`)).toHaveText('◆');

  await page.locator('#menu-settings-form button[type="submit"]').click();
  await expect(page.locator(`.sidebar-link[data-section="${firstSection}"] span`)).toHaveText('★');
  await expect(page.locator(`.sidebar-link[data-section="${secondSection}"] span`)).toHaveText('◆');
  const saved = await readState(page);
  expect(saved.menuIcons[firstSection]).toBe('★');
  expect(saved.menuIcons[secondSection]).toBe('◆');
});
