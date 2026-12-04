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
    'Elemento', 'Cronograma', 'Principal', 'Secundária',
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
    await page.waitForTimeout(100);
    const weekDrag = await touchDrag(page, '[data-drag-action-week="touch-drag-week"]', `[data-action-week-date="${weekTarget}"]`);
    expect(weekDrag).toMatchObject({ previewsDuring: 0, previews: 0, draggable: 'true' });
    const weekState = await readState(page);
    expect(weekState.actions.find(action => action.id === 'touch-drag-week').scheduledDate).toBe(weekTarget);
  });
});
