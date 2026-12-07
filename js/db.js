// Обёртка над IndexedDB без библиотек. Все данные — только на телефоне.
const DB_NAME = 'dengi';
const DB_VERSION = 1;
export const STORES = ['categories', 'txs', 'goals', 'moves', 'limits', 'recurring'];
// kv: {key, value} — 'settings' (входит в копию) и служебное 'device' (не входит: состояние хранилища и т.п.)

let dbp = null;
const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export function openDB() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error('IndexedDB заблокирована другой вкладкой'));
  });
  return dbp;
}

function tx(stores, fn) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(stores, 'readwrite');
    fn(t);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('abort'));
  }));
}

export async function getAll(name) { const db = await openDB(); return req(db.transaction(name).objectStore(name).getAll()); }
export async function kvGet(key, fallback = null) {
  const db = await openDB();
  const r = await req(db.transaction('kv').objectStore('kv').get(key));
  return r ? r.value : fallback;
}

/** Несколько изменений одной транзакцией: [{store, put?: obj, del?: id}] — или всё, или ничего */
export function apply(ops) {
  const names = [...new Set(ops.map((o) => o.store))];
  return tx(names, (t) => {
    for (const o of ops) {
      const os = t.objectStore(o.store);
      if (o.del !== undefined) os.delete(o.del); else os.put(o.put);
    }
  });
}

export async function loadAll() {
  const out = {};
  for (const s of STORES) out[s] = await getAll(s);
  out.settings = await kvGet('settings', null);
  return out;
}

/** Атомарная замена всех данных (импорт копии, «Удалить всё») */
export function replaceAll(data) {
  return tx([...STORES, 'kv'], (t) => {
    for (const s of STORES) {
      const os = t.objectStore(s);
      os.clear();
      for (const row of data[s] || []) os.put(row);
    }
    t.objectStore('kv').put({ key: 'settings', value: data.settings });
  });
}
