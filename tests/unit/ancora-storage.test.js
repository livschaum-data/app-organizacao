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

class QuotaStorage extends MemoryStorage {
  constructor(limit, entries = {}) {
    super(entries);
    this.limit = limit;
  }
  used() {
    let total = 0;
    for (const [key, value] of this.map) total += key.length + value.length;
    return total;
  }
  setItem(key, value) {
    value = String(value);
    const current = this.map.has(key) ? key.length + this.map.get(key).length : 0;
    if (this.used() - current + key.length + value.length > this.limit) {
      const error = new Error('Quota exceeded');
      error.name = 'QuotaExceededError';
      throw error;
    }
    this.map.set(key, value);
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

test('writeState preserva a cópia de segurança quando ainda não há estado principal', () => {
  const db = new MemoryStorage({ backup: storage.encodeState({ ...sampleState, version: 1 }, compressor) });
  storage.writeState(db, 'state', { ...sampleState, version: 2 }, compressor, { backupKey: 'backup' });

  const backup = storage.readState(db, 'backup', compressor);
  assert.equal(backup.data.version, 1);
});

test('writeState grava o estado principal mesmo quando a cópia de segurança não cabe', () => {  const first = { ...sampleState, version: 1 };
  const second = { ...sampleState, version: 2 };
  const encodedSize = storage.encodeState(first, compressor).length;
  const db = new QuotaStorage(encodedSize + 5);
  storage.writeState(db, 'state', first, compressor, { backupKey: 'backup' });
  storage.writeState(db, 'state', second, compressor, { backupKey: 'backup' });

  const main = storage.readState(db, 'state', compressor);
  assert.equal(main.data.version, 2);
  assert.equal(db.getItem('backup'), null);
});

test('writeState libera cópias auxiliares quando o estado principal não cabe', () => {
  const oldState = { ...sampleState, version: 1 };
  const newState = { ...sampleState, version: 2 };
  const oldEncoded = storage.encodeState(oldState, compressor);
  const newEncoded = storage.encodeState(newState, compressor);
  const db = new QuotaStorage(oldEncoded.length + newEncoded.length + 10, {
    state: oldEncoded,
    cache: 'x'.repeat(200),
  });
  storage.writeState(db, 'state', newState, compressor, { disposableKeys: ['cache'] });

  const main = storage.readState(db, 'state', compressor);
  assert.equal(main.data.version, 2);
  assert.equal(db.getItem('cache'), null);
});

test('writeState remove o estado antigo antes de tentar novamente quando a troca direta excede a cota', () => {
  class ReplaceQuotaStorage extends MemoryStorage {
    constructor(entries) {
      super(entries);
      this.failReplacement = true;
    }
    setItem(key, value) {
      if (this.failReplacement && this.map.has(key)) {
        this.failReplacement = false;
        const error = new Error('Quota exceeded');
        error.name = 'QuotaExceededError';
        throw error;
      }
      super.setItem(key, value);
    }
  }
  const oldState = { ...sampleState, version: 1 };
  const newState = { ...sampleState, version: 2 };
  const db = new ReplaceQuotaStorage({ state: storage.encodeState(oldState, compressor) });
  storage.writeState(db, 'state', newState, compressor);
  const main = storage.readState(db, 'state', compressor);
  assert.equal(main.data.version, 2);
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
