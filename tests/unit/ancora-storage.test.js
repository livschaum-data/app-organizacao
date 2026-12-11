const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const storage = require('../../js/ancora-storage.js');

const compressor = {
  deflate: value => zlib.deflateSync(value),
  inflate: bytes => zlib.inflateSync(bytes).toString(),
};

class MemoryStorage {
  constructor(entries = {}) {
    this.map = new Map(Object.entries(entries));
  }
  getItem(key) {
    return this.map.has(key) ? this.map.get(key) : null;
  }
  setItem(key, value) {
    this.map.set(key, String(value));
  }
  removeItem(key) {
    this.map.delete(key);
  }
}

const sampleState = {
  routines: [{ id: 'r1', name: 'Rotina' }],
  history: { '2026-12-01': { routines: {} } },
  version: 17,
};

test('encodeState e decodeRawState fazem roundtrip do estado comprimido', () => {
  const raw = storage.encodeState(sampleState, compressor);
  const result = storage.decodeRawState(raw, compressor);
  assert.equal(result.status, 'ok');
  assert.deepEqual(result.data, sampleState);
});

test('decodeRawState aceita o formato antigo ancora-gz1:', () => {
  const binary = storage.encodeState(sampleState, compressor);
  const encoded = JSON.parse(binary).ancoraCompressed;
  const result = storage.decodeRawState(`${storage.FORMAT_PREFIX}${encoded}`, compressor);
  assert.equal(result.status, 'ok');
  assert.deepEqual(result.data, sampleState);
});

test('decodeRawState aceita JSON sem compressão', () => {
  const result = storage.decodeRawState(JSON.stringify(sampleState), compressor);
  assert.equal(result.status, 'ok');
  assert.deepEqual(result.data, sampleState);
});

test('dados corrompidos viram um resultado de erro, sem exceção', () => {
  const result = storage.decodeRawState('ancora-gz1:isto-nao-e-base64-valido', compressor);
  assert.equal(result.status, 'error');
  assert.ok(result.raw.startsWith('ancora-gz1:'));
});

test('compactador ausente é identificado por código', () => {
  const result = storage.decodeRawState('ancora-gz1:AAAA', null);
  assert.equal(result.status, 'error');
  assert.equal(result.code, 'COMPRESSOR_UNAVAILABLE');
  assert.throws(
    () => storage.encodeState(sampleState, null),
    error => error.code === 'COMPRESSOR_UNAVAILABLE'
  );
});

test('readState distingue vazio, válido e corrompido', () => {
  const empty = new MemoryStorage();
  assert.equal(storage.readState(empty, 'state', compressor).status, 'empty');

  const good = new MemoryStorage({ state: storage.encodeState(sampleState, compressor) });
  assert.equal(storage.readState(good, 'state', compressor).status, 'ok');

  const bad = new MemoryStorage({ state: 'ancora-gz1:quebrado' });
  assert.equal(storage.readState(bad, 'state', compressor).status, 'error');
});

test('writeState guarda a versão anterior na cópia de segurança', () => {
  const db = new MemoryStorage();
  const first = { ...sampleState, version: 1 };
  const second = { ...sampleState, version: 2 };
  storage.writeState(db, 'state', first, compressor, { backupKey: 'backup' });
  storage.writeState(db, 'state', second, compressor, { backupKey: 'backup' });

  const main = storage.readState(db, 'state', compressor);
  const backup = storage.readState(db, 'backup', compressor);
  assert.equal(main.data.version, 2);
  assert.equal(backup.data.version, 1);
});

test('writeState usa JSON simples quando o compactador não está disponível', () => {
  const db = new MemoryStorage();
  const encoded = storage.writeState(db, 'state', sampleState, null, { allowPlain: true });
  assert.equal(encoded, JSON.stringify(sampleState));
  const result = storage.readState(db, 'state', null);
  assert.equal(result.status, 'ok');
  assert.deepEqual(result.data, sampleState);
});

test('stateLooksValid rejeita formatos incompletos', () => {
  assert.equal(storage.stateLooksValid(sampleState), true);
  assert.equal(storage.stateLooksValid({ routines: [] }), false);
  assert.equal(storage.stateLooksValid({ routines: [], history: [] }), false);
  assert.equal(storage.stateLooksValid(null), false);
});
