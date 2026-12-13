const test = require('node:test');
const assert = require('node:assert/strict');
const eventsModule = require('../../js/ancora-sync-events.js');

function fakeElement() {
  return {
    value: '',
    onclick: null,
    listeners: {},
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener(type, handler) { this.listeners[type] = handler; },
    showModal() { this.open = true; },
  };
}

function setup() {
  const elements = new Map();
  const $ = selector => {
    if (!elements.has(selector)) elements.set(selector, fakeElement());
    return elements.get(selector);
  };
  const calls = { push: [], pull: 0, connect: [], reset: 0, savePassword: 0, cancel: 0, syncStatus: [], toast: [], accountDialog: 0, signedOut: 0 };
  let session = { user: { id: 'u1' } };
  const client = { auth: { async signOut() { calls.signedOut++; return {}; } } };
  eventsModule.bindSyncEvents({
    getSupabaseClient: () => client,
    getSession: () => session,
    setSession: value => { session = value; },
    $,
    updateAccountDialog: () => { calls.accountDialog++; },
    connectAccount: value => { calls.connect.push(value); },
    requestPasswordReset: () => { calls.reset++; },
    setNewPassword: () => { calls.savePassword++; },
    cancelRecovery: () => { calls.cancel++; },
    pushSync: message => { calls.push.push(message); },
    pullSync: () => { calls.pull++; },
    setSyncStatus: (kind, message) => { calls.syncStatus.push([kind, message]); },
    toast: message => { calls.toast.push(message); },
  });
  return { elements, calls, getSession: () => session };
}

test('bindSyncEvents envia e baixa dados', () => {
  const { elements, calls } = setup();
  elements.get('#sync-now').onclick();
  elements.get('#sync-download').onclick();
  elements.get('#sync-upload').onclick();
  assert.deepEqual(calls.push, [undefined, 'Dados enviados para a nuvem.']);
  assert.equal(calls.pull, 1);
});

test('bindSyncEvents conecta e recupera a conta', () => {
  const { elements, calls } = setup();
  elements.get('#sign-up').onclick();
  elements.get('#sign-in').onclick();
  elements.get('#forgot-password').onclick();
  elements.get('#save-password').onclick();
  elements.get('#cancel-recovery').onclick();
  assert.deepEqual(calls.connect, [true, false]);
  assert.equal(calls.reset, 1);
  assert.equal(calls.savePassword, 1);
  assert.equal(calls.cancel, 1);
});

test('bindSyncEvents sai da conta', async () => {
  const { elements, calls, getSession } = setup();
  await elements.get('#sign-out').onclick();
  assert.equal(calls.signedOut, 1);
  assert.equal(getSession(), null);
  assert.deepEqual(calls.syncStatus, [['offline', 'Somente neste aparelho']]);
  assert.equal(calls.accountDialog, 1);
  assert.match(calls.toast.at(-1), /saiu da conta/);
});

test('bindSyncEvents abre o diálogo da conta', () => {
  const { elements, calls } = setup();
  elements.get('#sync-indicator').onclick();
  assert.equal(calls.accountDialog, 1);
  assert.equal(elements.get('#account-dialog').open, true);
});
