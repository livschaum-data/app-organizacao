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

test('nota do dia no resumo leva para a visão diária daquela data', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitAppReady(page);
  await updateState(page, `data => {
    data.dayNotes = data.dayNotes || {};
    data.dayNotes['2026-12-08'] = { text: 'Nota de teste da visão diária', updatedAt: '2026-12-08T12:00:00.000Z' };
  }`);
  await page.locator('[data-section="summary"]').click();
  await page.locator('.summary-tab[data-summary-view="notas"]').click();
  await page.locator('details.registry-month[data-registry-month="2026-12"] > summary').click();
  const openDay = page.locator('[data-open-day-note="2026-12-08"]');
  await expect(openDay).toBeVisible();
  await openDay.click();
  await expect(page.locator('#planner-workspace')).toHaveClass(/active-workspace/);
  await expect(page.locator('#planner-date')).toHaveValue('2026-12-08');
  await expect(page.locator('#planner-notes-input')).toHaveValue('Nota de teste da visão diária');
});
