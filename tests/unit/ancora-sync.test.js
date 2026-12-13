const test = require('node:test');
const assert = require('node:assert/strict');
const syncModule = require('../../js/ancora-sync.js');

function fakeElement() {
  const classes = new Set();
  return {
    value: '',
    textContent: '',
    className: '',
    disabled: false,
    dataset: {},
    classList: {
      toggle(name, force) { if (force) classes.add(name); else classes.delete(name); },
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
    },
    focus() {},
    showModal() {},
    close() {},
  };
}

function setup(state, options = {}) {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const session = options.session !== undefined ? options.session : { user: { id: 'u1', email: 'a@b.com' } };
  const storage = new Map(Object.entries(options.storage || {}));
  const calls = { toast: [], render: 0 };
  const api = syncModule.createSync({
    getState: () => state,
    setState: value => { state = value; },
    getSession: () => session,
    setSession: () => {},
    getSupabaseClient: () => options.client || null,
    setSupabaseClient: () => {},
    getSyncTimer: () => null,
    setSyncTimer: () => {},
    getSyncKind: () => state.syncKind || 'offline',
    setSyncKind: value => { state.syncKind = value; },
    getSyncMessage: () => state.syncMessage || 'Somente neste aparelho',
    setSyncMessage: value => { state.syncMessage = value; },
    getSaving: () => false,
    setSaving: () => {},
    getSaveAgain: () => false,
    setSaveAgain: () => {},
    getRecoveryMode: () => options.recoveryMode === true,
    setRecoveryMode: () => {},
    getPendingRecovery: () => false,
    setPendingRecovery: () => {},
    getLastAutoSyncAt: () => 0,
    setLastAutoSyncAt: () => {},
    getLocalRevision: () => 0,
    $,
    stamp: () => '2026-12-13T12:00:00.000Z',
    toast: message => { calls.toast.push(message); },
    render: () => { calls.render++; },
    mergeState: (a, b) => ({ ...a, ...b }),
    writeStoredState: () => {},
    writeMeasurementsBackup: () => {},
    LAST_SYNC_KEY: 'last-sync',
    PENDING_KEY: 'pending-sync',
  });
  return { api, $, calls, storage };
}

function baseState(extra = {}) {
  return { measurements: [], measurementsImportedAt: '', actions: [], actionAreas: [], leisureTypes: [], leisureEpisodes: [], ...extra };
}

test('configured reconhece a configuração do Supabase', () => {
  const originalWindow = global.window;
  const { api } = setup(baseState());
  global.window = {};
  try {
    assert.equal(api.configured(), false);
    global.window = { ANCORA_SUPABASE: { url: 'u', anonKey: 'k' }, supabase: { createClient() {} } };
    assert.equal(api.configured(), true);
  } finally {
    global.window = originalWindow;
  }
});

test('mergeMeasurementBackup escolhe o registro mais recente', () => {
  const state = baseState({
    measurements: [{ id: 'm1', weightKg: 70, updatedAt: '2026-01-01' }],
  });
  const { api } = setup(state);
  const changed = api.mergeMeasurementBackup({
    measurements: [
      { id: 'm1', weightKg: 71, updatedAt: '2026-02-01' },
      { id: 'm2', weightKg: 80, updatedAt: '2026-02-01' },
    ],
    measurementsImportedAt: '2026-02-02',
  });
  assert.equal(changed, true);
  assert.equal(state.measurements.length, 2);
  assert.equal(state.measurements.find(item => item.id === 'm1').weightKg, 71);
  assert.equal(state.measurementsImportedAt, '2026-02-02');
});

test('actionBackupData e measurementBackupData resumem o estado', () => {
  const state = baseState({
    version: 23,
    actions: [{ id: 'a' }],
    actionAreas: [{ id: 'area' }],
    leisureTypes: [{ id: 'type' }],
    leisureEpisodes: [{ id: 'ep' }],
    measurements: [{ id: 'm' }],
    measurementsImportedAt: '2026-01-01',
  });
  const { api } = setup(state);
  const actions = api.actionBackupData();
  assert.deepEqual(actions.actions, state.actions);
  assert.deepEqual(actions.leisureEpisodes, state.leisureEpisodes);
  const measurements = api.measurementBackupData();
  assert.deepEqual(measurements.measurements, state.measurements);
  assert.equal(measurements.measurementsImportedAt, '2026-01-01');
});

test('recoveryRequested lê hash e query', () => {
  const originalLocation = global.location;
  const { api } = setup(baseState());
  try {
    global.location = { hash: '#type=recovery', search: '' };
    assert.equal(api.recoveryRequested(), true);
    global.location = { hash: '', search: '?type=recovery' };
    assert.equal(api.recoveryRequested(), true);
    global.location = { hash: '', search: '' };
    assert.equal(api.recoveryRequested(), false);
  } finally {
    global.location = originalLocation;
  }
});

test('setSyncStatus atualiza indicador e resumo', () => {
  const originalWindow = global.window;
  const originalStorage = global.localStorage;
  global.window = { ANCORA_SUPABASE: { url: 'u', anonKey: 'k' }, supabase: { createClient() {} } };
  global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  try {
    const state = baseState();
    const { api, $ } = setup(state);
    api.setSyncStatus('online', 'Sincronizado');
    assert.equal(state.syncKind, 'online');
    assert.equal($('#sync-label').textContent, 'Sincronizado');
    assert.equal($('#account-status').textContent, 'Sincronizado');
    assert.equal($('#sync-now').disabled, false);
    assert.equal($('#sync-detail-status').textContent, 'Conectada');
  } finally {
    global.window = originalWindow;
    global.localStorage = originalStorage;
  }
});

test('updateSyncSummary mostra conta e pendência', () => {
  const originalWindow = global.window;
  const originalStorage = global.localStorage;
  global.window = { ANCORA_SUPABASE: { url: 'u', anonKey: 'k' }, supabase: { createClient() {} } };
  global.localStorage = {
    getItem: key => key === 'last-sync' ? '2026-12-13T12:00:00.000Z' : key === 'pending-sync' ? 'u1' : null,
    setItem() {}, removeItem() {},
  };
  try {
    const { api, $ } = setup(baseState());
    api.updateSyncSummary();
    assert.equal($('#sync-detail-account').textContent, 'a@b.com');
    assert.equal($('#sync-detail-pending').textContent, 'Aguardando confirmação');
  } finally {
    global.window = originalWindow;
    global.localStorage = originalStorage;
  }
});

test('updateAccountDialog alterna os campos conforme a sessão', () => {
  const originalWindow = global.window;
  const originalStorage = global.localStorage;
  global.window = { ANCORA_SUPABASE: { url: 'u', anonKey: 'k' }, supabase: { createClient() {} } };
  global.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  try {
    const { api, $ } = setup(baseState(), { session: null });
    api.updateAccountDialog();
    assert.equal($('#account-fields').classList.contains('hidden'), false);
    assert.equal($('#connected-actions').classList.contains('hidden'), true);
    assert.equal($('#account-status').textContent, 'Somente neste aparelho');
  } finally {
    global.window = originalWindow;
    global.localStorage = originalStorage;
  }
});
