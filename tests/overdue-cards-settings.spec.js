const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'ritmo-routine-tracker-v1';

async function waitAppReady(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('#app-version')?.textContent?.trim()));
}

async function removeState(page) {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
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

test('configura separadamente cada card de tarefas vencidas', async ({ page }) => {
  await removeState(page);
  await page.locator('[data-section="settings"]').click();
  for (const [key, label] of [
    ['overdue-day', 'Tarefas vencidas dia'],
    ['overdue-week', 'Tarefas vencidas semana'],
    ['overdue-month', 'Tarefas vencidas mês'],
  ]) {
    const row = page.locator(`[data-view-group-row="${key}"]`);
    await expect(row).toContainText(label);
    await expect(row.locator(`[data-view-group-day="${key}"][value="primary"]`)).toBeChecked();
  }
  await page.locator('[data-view-group-day="overdue-month"][value="secondary"]').check({ force: true });
  await page.locator('#daily-view-groups-form button[type="submit"]').click();
  const state = await readState(page);
  expect(state.dailyViews['overdue-day'].view).toBe('primary');
  expect(state.dailyViews['overdue-week'].view).toBe('primary');
  expect(state.dailyViews['overdue-month'].view).toBe('secondary');
});
