const { test, expect } = require('@playwright/test');

async function waitAppReady(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('#app-version')?.textContent?.trim()));
}

test('cronograma tem aba semanal com dias, dia todo e navegação por semana', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitAppReady(page);

  await page.locator('.timeline-view-tab[data-timeline-view="week"]').click();
  await expect(page.locator('#timeline-heading')).toHaveText('Sua semana, hora a hora.');
  await expect(page.locator('.timeline-week-day-head')).toHaveCount(7);
  await expect(page.locator('[data-timeline-week-day]')).toHaveCount(7);
  await expect(page.locator('.timeline-week-allday-label')).toContainText('O dia todo');

  const more = page.locator('[data-timeline-week-more]').first();
  await expect(more).toBeVisible();
  const extra = more.locator('xpath=following-sibling::*[1]');
  await expect(extra).toHaveClass(/hidden/);
  const moreText = await more.textContent();
  await more.click();
  await expect(more).toHaveText('Mostrar menos');
  await expect(extra).not.toHaveClass(/hidden/);
  await more.click();
  await expect(extra).toHaveClass(/hidden/);
  await expect(more).toHaveText(moreText);

  const initialDate = await page.locator('#timeline-date').inputValue();
  await page.locator('#timeline-next-day').click();
  await expect(page.locator('#timeline-date')).not.toHaveValue(initialDate);
  await expect(page.locator('#timeline-heading')).toHaveText('Sua semana, hora a hora.');

  await page.locator('.timeline-view-tab[data-timeline-view="day"]').click();
  await expect(page.locator('#timeline-heading')).toHaveText('Seu dia, hora a hora.');
  await expect(page.locator('.timeline-axis')).toHaveCount(1);
});

test('configuração separa o cronograma diário do cronograma semanal', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await waitAppReady(page);

  await page.locator('[data-section="settings"]').click();
  await expect(page.locator('.settings-columns.views-matrix span')).toHaveText([
    'Elemento', 'Cronograma diário', 'Cronograma semanal', 'Principal', 'Secundária',
    'Semanal · Dias', 'Semanal · Semana', 'Mensal · Semanas', 'Mensal · Mês',
  ]);
  const daily = page.locator('[data-view-group-timeline="routines"]');
  const weekly = page.locator('[data-view-group-weekly-timeline="routines"]');
  await expect(daily).toBeChecked();
  await expect(weekly).toBeChecked();
  await weekly.uncheck({ force: true });
  await page.getByRole('button', { name: 'Salvar alterações' }).click();
  const views = await page.evaluate(() => {
    const view = window.__ancoraTest.getState().dailyViews.routines;
    return { timeline: view.timeline, weeklyTimeline: view.weeklyTimeline };
  });
  expect(views).toEqual({ timeline: true, weeklyTimeline: false });

  await page.locator('[data-section="timeline"]').click();
  await page.locator('.timeline-view-tab[data-timeline-view="week"]').click();
  await expect(page.locator('#planner-timeline [data-timeline-routine]')).toHaveCount(0);
  await page.locator('.timeline-view-tab[data-timeline-view="day"]').click();
  await expect(page.locator('#planner-timeline [data-timeline-routine]').first()).toBeVisible();
});
