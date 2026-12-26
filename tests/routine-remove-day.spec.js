const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'ritmo-routine-tracker-v1';

async function waitAppReady(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('#app-version')?.textContent?.trim()));
}

async function updateState(page, source) {
  await page.evaluate(({ key, source }) => {
    const raw = localStorage.getItem(key);
    const decode = value => {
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

async function readState(page) {
  return page.evaluate(key => {
    const raw = localStorage.getItem(key);
    const decode = value => {
      const binary = atob(value);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
      return JSON.parse(window.pako.inflate(bytes, { to: 'string' }));
    };
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.ancoraCompressed === 'string' ? decode(parsed.ancoraCompressed) : parsed;
  }, STORAGE_KEY);
}

test('remove uma rotina somente do dia aberto pelo foco', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitAppReady(page);
  const today = await page.evaluate(() => {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  });
  await updateState(page, `data => {
    data.routines = (data.routines || []).filter(routine => routine.id !== 'routine-remove-test');
    data.routines.push({
      id: 'routine-remove-test', name: 'Rotina removível', description: '', notes: '', icon: '↻', color: '#d98ba8',
      scheduledTime: '07:00', durationMinutes: 30, weekdays: [0, 1, 2, 3, 4, 5, 6],
      startDate: '', endDate: '', items: [{ id: 'step-1', label: 'Passo único', description: '', active: true }],
      updatedAt: ${JSON.stringify(today + 'T12:00:00.000Z')}, deleted: false,
    });
  }`);
  page.once('dialog', dialog => dialog.accept());
  await page.locator('[data-section="routines"]').click();
  await page.locator('#routine-list [data-open-routine="routine-remove-test"]').click();
  await expect(page.locator('#routine-focus-dialog')).toHaveJSProperty('open', true);
  await expect(page.locator('#routine-focus-remove-day')).toBeVisible();
  await page.locator('#routine-focus-remove-day').click();
  await expect(page.locator('#routine-focus-dialog')).toHaveJSProperty('open', false);
  await expect(page.locator('#routine-list')).not.toContainText('Rotina removível');

  const state = await readState(page);
  expect(state.routines.find(routine => routine.id === 'routine-remove-test').deleted).toBe(false);
  expect(state.history[today].routines['routine-remove-test']).toBeUndefined();
  expect(typeof state.history[today].excludedRoutines['routine-remove-test']).toBe('string');
});
