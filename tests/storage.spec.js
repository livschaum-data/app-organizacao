const { test, expect } = require('@playwright/test');

const STORAGE_KEY = 'ritmo-routine-tracker-v1';
const BACKUP_KEY = `${STORAGE_KEY}-backup`;
const CORRUPT_KEY = `${STORAGE_KEY}-corrupt`;

async function boot(page) {
  await page.goto('/index.html');
  await page.waitForFunction(() => Boolean(window.__ancoraTest));
}

async function waitReady(page) {
  await page.waitForFunction(() => Boolean(document.querySelector('#app-version')?.textContent?.trim()));
  await page.waitForFunction(() => Boolean(window.__ancoraTest));
}

test('recupera a cópia de segurança quando o estado principal está corrompido', async ({ page }) => {
  await boot(page);
  const encoded = await page.evaluate(() => {
    const state = window.__ancoraTest.getState();
    state.dayNotes = state.dayNotes || {};
    state.dayNotes['2026-01-01'] = { text: 'MARCADOR-BACKUP', updatedAt: '2026-01-01T00:00:00.000Z' };
    return window.AncoraStorage.encodeState(state, window.pako);
  });
  await page.evaluate(({ backupKey, storageKey, encoded }) => {
    localStorage.setItem(backupKey, encoded);
    localStorage.setItem(storageKey, 'ancora-gz1:conteudo-invalido');
  }, { backupKey: BACKUP_KEY, storageKey: STORAGE_KEY, encoded });

  await page.reload();
  await waitReady(page);

  await expect(page.locator('#storage-alert')).toBeVisible();
  await expect(page.locator('#storage-alert-text')).toContainText('cópia de segurança');

  const result = await page.evaluate(({ storageKey, backupKey, corruptKey }) => {
    const raw = localStorage.getItem(storageKey);
    return {
      decoded: window.AncoraStorage.decodeRawState(raw, window.pako),
      backup: window.AncoraStorage.decodeRawState(localStorage.getItem(backupKey), window.pako),
      corruptPreserved: Boolean(localStorage.getItem(corruptKey)),
    };
  }, { storageKey: STORAGE_KEY, backupKey: BACKUP_KEY, corruptKey: CORRUPT_KEY });

  expect(result.decoded.status).toBe('ok');
  expect(result.decoded.data.dayNotes['2026-01-01'].text).toBe('MARCADOR-BACKUP');
  expect(result.backup.status).toBe('ok');
  expect(result.backup.data.dayNotes['2026-01-01'].text).toBe('MARCADOR-BACKUP');
  expect(result.corruptPreserved).toBe(true);
});

test('sem o compactador, não sobrescreve os dados existentes', async ({ page }) => {
  await boot(page);
  const encoded = await page.evaluate(() => {
    const state = window.__ancoraTest.getState();
    state.dayNotes = state.dayNotes || {};
    state.dayNotes['2026-01-02'] = { text: 'NAO-SOBRESCREVER', updatedAt: '2026-01-02T00:00:00.000Z' };
    return window.AncoraStorage.encodeState(state, window.pako);
  });
  await page.evaluate(({ storageKey, encoded }) => localStorage.setItem(storageKey, encoded), { storageKey: STORAGE_KEY, encoded });

  await page.route(url => url.href.includes('pako'), route => route.abort());
  await page.reload();
  await waitReady(page);

  await expect(page.locator('#storage-alert')).toBeVisible();
  await expect(page.locator('#storage-alert-text')).toContainText('compactador não carregou');

  const raw = await page.evaluate(storageKey => localStorage.getItem(storageKey), STORAGE_KEY);
  expect(raw).toBe(encoded);
});

test('primeiro uso sem compactador grava JSON simples e continua utilizável', async ({ page }) => {
  await page.route(url => url.href.includes('pako'), route => route.abort());
  await page.goto('/index.html');
  await waitReady(page);

  await expect(page.locator('#storage-alert')).toBeHidden();
  const result = await page.evaluate(storageKey => {
    const raw = localStorage.getItem(storageKey);
    return {
      plain: raw.trim().startsWith('{'),
      decoded: window.AncoraStorage.decodeRawState(raw, window.pako),
    };
  }, STORAGE_KEY);

  expect(result.plain).toBe(true);
  expect(result.decoded.status).toBe('ok');
  expect(Array.isArray(result.decoded.data.routines)).toBe(true);
});

test('anotações são gravadas após o debounce e antes de recarregar', async ({ page }) => {
  await boot(page);
  await page.locator('[data-section="planner"]').click();
  const notes = page.locator('#planner-notes-input');
  await notes.fill('primeira versão');

  await page.waitForTimeout(700);
  const saved = await page.evaluate(storageKey => {
    const raw = localStorage.getItem(storageKey);
    return window.AncoraStorage.decodeRawState(raw, window.pako).data;
  }, STORAGE_KEY);
  await expect.poll(() => Object.values(saved.dayNotes || {}).some(note => note.text === 'primeira versão')).toBe(true);

  await notes.fill('versão final');
  await page.reload();
  await waitReady(page);
  const restored = await page.evaluate(() => window.__ancoraTest.getState());
  await expect.poll(() => Object.values(restored.dayNotes || {}).some(note => note.text === 'versão final')).toBe(true);
});
