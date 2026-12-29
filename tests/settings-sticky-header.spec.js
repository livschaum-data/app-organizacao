const { test, expect } = require('@playwright/test');

test('cabeçalho da matriz de visões permanece fixo ao rolar as configurações', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => Boolean(document.querySelector('#app-version')?.textContent?.trim()));
  await page.locator('[data-section="settings"]').click();
  const result = await page.evaluate(async () => {
    const scroll = document.querySelector('.settings-matrix-scroll');
    const header = document.querySelector('.settings-columns.views-matrix');
    const before = {
      position: getComputedStyle(header).position,
      scrollable: scroll.scrollHeight > scroll.clientHeight,
    };
    scroll.scrollTop = 260;
    await new Promise(resolve => setTimeout(resolve, 50));
    return {
      ...before,
      scrollTop: scroll.scrollTop,
      headerTop: Math.round(header.getBoundingClientRect().top),
      containerTop: Math.round(scroll.getBoundingClientRect().top),
    };
  });
  expect(result.position).toBe('sticky');
  expect(result.scrollable).toBe(true);
  expect(result.scrollTop).toBeGreaterThan(0);
  expect(Math.abs(result.headerTop - result.containerTop)).toBeLessThanOrEqual(1);
});
