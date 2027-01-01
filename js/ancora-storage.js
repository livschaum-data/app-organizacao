/*
 * Leitura e gravação segura do estado local do Âncora.
 * Não decide o que fazer com dados corrompidos: devolve um resultado
 * estruturado para a camada de aplicação preservar a cópia original.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AncoraStorage = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const FORMAT_PREFIX = 'ancora-gz1:';

  function storageError(code, message, cause) {
    const error = new Error(message);
    error.code = code;
    if (cause) error.cause = cause;
    return error;
  }

  function binaryFromBytes(bytes) {
    const chunks = [];
    const chunkSize = 0x8000;
    for (let index = 0; index < bytes.length; index += chunkSize) {
      chunks.push(String.fromCharCode.apply(null, bytes.subarray(index, index + chunkSize)));
    }
    return chunks.join('');
  }

  function bytesFromBinary(binary) {
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    return bytes;
  }

  function assertCompressor(compressor) {
    if (!compressor || typeof compressor.deflate !== 'function' || typeof compressor.inflate !== 'function') {
      throw storageError('COMPRESSOR_UNAVAILABLE', 'Compactador indisponível');
    }
  }

  function encodeState(data, compressor, options = {}) {
    const json = JSON.stringify(data);
    if (!compressor || typeof compressor.deflate !== 'function') {
      if (options.allowPlain) return json;
      throw storageError('COMPRESSOR_UNAVAILABLE', 'Compactador indisponível');
    }
    try {
      const compressed = compressor.deflate(json, { level: 9 });
      const binary = binaryFromBytes(compressed);
      return JSON.stringify({ ancoraCompressed: btoa(binary), routines: [], history: {} });
    } catch (error) {
      if (options.allowPlain) return json;
      throw error;
    }
  }

  function decodeState(value, compressor) {
    assertCompressor(compressor);
    const bytes = bytesFromBinary(atob(value));
    return JSON.parse(compressor.inflate(bytes, { to: 'string' }));
  }

  function decodeRawState(raw, compressor) {
    try {
      if (raw.startsWith(FORMAT_PREFIX)) {
        return { status: 'ok', data: decodeState(raw.slice(FORMAT_PREFIX.length), compressor) };
      }
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.ancoraCompressed === 'string') {
        return { status: 'ok', data: decodeState(parsed.ancoraCompressed, compressor) };
      }
      return { status: 'ok', data: parsed };
    } catch (error) {
      return { status: 'error', error, code: error.code || 'DECODE_ERROR', raw };
    }
  }

  function readState(storage, key, compressor) {
    const raw = storage.getItem(key);
    if (!raw) return { status: 'empty' };
    const result = decodeRawState(raw, compressor);
    result.raw = raw;
    return result;
  }

  function stateLooksValid(data) {
    return Boolean(data && typeof data === 'object' && Array.isArray(data.routines) && data.history && typeof data.history === 'object' && !Array.isArray(data.history));
  }

  function removeQuietly(storage, itemKey) {
    if (!itemKey) return false;
    try {
      if (storage.getItem(itemKey) === null) return false;
      storage.removeItem(itemKey);
      return true;
    } catch (error) {
      return false;
    }
  }

  function writeEncodedState(storage, key, encoded, options = {}) {
    const backupKey = options.backupKey;
    const previous = backupKey ? storage.getItem(key) : null;

    // A cópia de segurança ocupa o mesmo espaço do estado principal. Quando o
    // estado muda, ela é removida antes da gravação para não faltar espaço ao
    // estado novo; se a gravação principal falhar, o estado anterior continua
    // intacto. Sem estado anterior, a cópia existente é preservada.
    if (previous && previous !== encoded) removeQuietly(storage, backupKey);

    const attempt = () => {
      try {
        storage.setItem(key, encoded);
        return null;
      } catch (error) {
        return error;
      }
    };
    const releaseExtras = () => {
      let freed = false;
      const keys = [...(options.disposableKeys || []), ...(backupKey ? [backupKey] : [])];
      for (const disposableKey of keys) {
        if (disposableKey && disposableKey !== key && removeQuietly(storage, disposableKey)) freed = true;
      }
      return freed;
    };

    let error = attempt();
    if (error) {
      if (releaseExtras()) {
        const retry = attempt();
        if (!retry) error = null;
        else error = retry;
      }
      if (error) {
        // Último recurso: alguns navegadores contam o valor antigo e o novo
        // durante a substituição. Remover o principal antes libera esse espaço;
        // se ainda assim falhar, o valor anterior é restaurado.
        const current = storage.getItem(key);
        if (current !== null) {
          removeQuietly(storage, key);
          const retry = attempt();
          if (retry) {
            try { storage.setItem(key, current); } catch (restoreError) { /* mantém o erro original */ }
            throw retry;
          }
          error = null;
        }
      }
      if (error) throw error;
    }

    // A cópia de segurança é uma proteção extra: se não couber, a gravação
    // principal (que acabou de ser concluída) continua válida.
    if (backupKey && previous && previous !== encoded) {
      try { storage.setItem(backupKey, previous); } catch (error) { /* ignore */ }
    }
    return encoded;
  }

  function writeState(storage, key, data, compressor, options = {}) {
    const encoded = encodeState(data, compressor, { allowPlain: options.allowPlain !== false });
    return writeEncodedState(storage, key, encoded, options);
  }

  function openFallbackDatabase() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined' || !indexedDB) { resolve(null); return; }
      let request;
      try { request = indexedDB.open('ancora-storage-fallback', 1); } catch (error) { reject(error); return; }
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('IndexedDB indisponível'));
      request.onblocked = () => reject(new Error('IndexedDB bloqueado'));
    });
  }

  async function writeFallbackState(key, encoded, savedAt) {
    const db = await openFallbackDatabase();
    if (!db) return false;
    return new Promise((resolve, reject) => {
      try {
        const transaction = db.transaction('kv', 'readwrite');
        transaction.objectStore('kv').put({ encoded, savedAt }, key);
        transaction.oncomplete = () => { db.close(); resolve(true); };
        transaction.onerror = () => { db.close(); reject(transaction.error || new Error('Falha ao gravar reserva local')); };
        transaction.onabort = () => { db.close(); reject(transaction.error || new Error('Gravação da reserva local cancelada')); };
      } catch (error) {
        db.close();
        reject(error);
      }
    });
  }

  async function readFallbackState(key) {
    const db = await openFallbackDatabase();
    if (!db) return null;
    return new Promise((resolve, reject) => {
      try {
        const transaction = db.transaction('kv', 'readonly');
        const request = transaction.objectStore('kv').get(key);
        let value = null;
        request.onsuccess = () => { value = request.result || null; };
        transaction.oncomplete = () => { db.close(); resolve(value); };
        transaction.onerror = () => { db.close(); reject(transaction.error || new Error('Falha ao ler reserva local')); };
        transaction.onabort = () => { db.close(); reject(transaction.error || new Error('Leitura da reserva local cancelada')); };
      } catch (error) {
        db.close();
        reject(error);
      }
    });
  }

  function copyRaw(storage, fromKey, toKey) {
    const raw = storage.getItem(fromKey);
    if (!raw) return false;
    try {
      storage.setItem(toKey, raw);
      return true;
    } catch (error) {
      return false;
    }
  }

  return {
    FORMAT_PREFIX,
    storageError,
    encodeState,
    decodeState,
    decodeRawState,
    readState,
    stateLooksValid,
    writeState,
    writeEncodedState,
    writeFallbackState,
    readFallbackState,
    copyRaw,
  };
});
