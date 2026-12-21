const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'ritmo-routine-tracker-v1';

async function waitAppReady(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('#app-version')?.textContent?.trim()));
}

async function resetApp(page) {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitAppReady(page);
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

async function readOccurrence(page, id) {
  return page.evaluate(({ key, id }) => {
    const raw = localStorage.getItem(key);
    const decode = value => {
      const binary = atob(value);
      const bytes = new Uint8Array(binary.length);
      for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
      return JSON.parse(window.pako.inflate(bytes, { to: 'string' }));
    };
    const parsed = JSON.parse(raw);
    const data = parsed && typeof parsed.ancoraCompressed === 'string' ? decode(parsed.ancoraCompressed) : parsed;
    return (data.occurrences || []).find(item => item.id === id);
  }, { key: STORAGE_KEY, id });
}

test('ciclo permite editar e restaurar as datas de uma ocorrência específica', async ({ page }) => {
  await resetApp(page);
  const dates = await page.evaluate(() => {
    const key = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const today = new Date();
    const shift = days => { const date = new Date(today); date.setDate(date.getDate() + days); return key(date); };
    return { start: shift(0), end: shift(2), nextStart: shift(1), nextEnd: shift(4), weekday: today.getDay(), rangeEnd: shift(60) };
  });
  await updateState(page, `data => {
    data.occurrences = (data.occurrences || []).filter(item => item.id !== 'cycle-edit-test');
    data.occurrences.push({
      id: 'cycle-edit-test', title: 'Ciclo editável', description: '', notes: '', icon: '↻', color: '#5DFF5D',
      type: 'cycle', schedule: 'recurrence', recurrenceMode: 'every-week',
      scheduledDate: ${JSON.stringify(dates.start)}, scheduledEndDate: ${JSON.stringify(dates.end)},
      weekdays: [${dates.weekday}], monthWeeks: [], intervalDays: null,
      startDate: ${JSON.stringify(dates.start)}, endDate: ${JSON.stringify(dates.rangeEnd)},
      completedDates: [], completionHistory: [], dateExceptions: [], consultative: false,
      leadDays: 0, createdAt: ${JSON.stringify(dates.start)}, updatedAt: ${JSON.stringify(dates.start)}, deleted: false,
    });
  }`);
  await page.locator('[data-section="occurrences"]').click();
  await page.locator('.occurrence-tab[data-occurrence-view="list"]').click();
  await page.locator('#occurrences-content [data-open-occurrence="cycle-edit-test"]').first().click();
  await expect(page.locator('#occurrence-focus-dialog')).toHaveJSProperty('open', true);
  await expect(page.locator('#occurrence-focus-cycle-dates')).toBeVisible();
  await expect(page.locator('#occurrence-focus-cycle-start')).toHaveValue(dates.start);
  await expect(page.locator('#occurrence-focus-cycle-end')).toHaveValue(dates.end);

  await page.locator('#occurrence-focus-cycle-start').fill(dates.nextStart);
  await page.locator('#occurrence-focus-cycle-end').fill(dates.nextEnd);
  await page.locator('#occurrence-focus-cycle-save').click();
  await expect(page.locator('#occurrence-focus-cycle-start')).toHaveValue(dates.nextStart);
  await expect(page.locator('#occurrence-focus-cycle-end')).toHaveValue(dates.nextEnd);
  await expect(page.locator('#occurrence-focus-cycle-reset')).toBeVisible();
  let occurrence = await readOccurrence(page, 'cycle-edit-test');
  expect(occurrence.dateExceptions).toEqual([{ from: dates.start, to: dates.nextStart, end: dates.nextEnd }]);

  await page.locator('#occurrence-focus-cycle-reset').click();
  await expect(page.locator('#occurrence-focus-cycle-start')).toHaveValue(dates.start);
  await expect(page.locator('#occurrence-focus-cycle-end')).toHaveValue(dates.end);
  await expect(page.locator('#occurrence-focus-cycle-reset')).toBeHidden();
  occurrence = await readOccurrence(page, 'cycle-edit-test');
  expect(occurrence.dateExceptions).toEqual([]);
});
