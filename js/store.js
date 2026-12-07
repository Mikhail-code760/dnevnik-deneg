// Состояние приложения: копия базы в памяти + изменения, которые сначала пишутся в IndexedDB, потом в память.
import * as db from './db.js';
import { defaultCategories, reassignCategory } from './categories.js';

export const defaultSettings = () => ({ startBalance: 0, onboarded: false, lastBackupAt: null, backupDismissedAt: null, limitWarnShown: {} });
export const state = { categories: [], txs: [], goals: [], moves: [], limits: [], recurring: [], settings: defaultSettings(), device: { persist: 'unsupported' } };

export function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
}
export const nowIso = () => new Date().toISOString();

export async function load() {
  const d = await db.loadAll();
  if (!d.settings) {
    // первый запуск: категории по умолчанию
    const fresh = { categories: defaultCategories(), txs: [], goals: [], moves: [], limits: [], recurring: [], settings: defaultSettings() };
    await db.replaceAll(fresh);
    Object.assign(state, fresh);
  } else {
    Object.assign(state, d, { settings: { ...defaultSettings(), ...d.settings } });
  }
  state.device = await db.kvGet('device', { persist: 'unsupported' });
}

const KEY = { categories: 'categories', txs: 'txs', goals: 'goals', moves: 'moves', limits: 'limits', recurring: 'recurring' };
function upsertMem(store, row) {
  const arr = state[store];
  const i = arr.findIndex((x) => x.id === row.id);
  if (i >= 0) arr[i] = row; else arr.push(row);
}
const removeMem = (store, id) => { state[store] = state[store].filter((x) => x.id !== id); };

/** Записать изменения одной транзакцией и отразить в памяти */
export async function commit(ops) {
  await db.apply(ops.map((o) => ({ store: KEY[o.store], put: o.put, del: o.del })));
  for (const o of ops) o.del !== undefined ? removeMem(o.store, o.del) : upsertMem(o.store, o.put);
}
export const put = (store, row) => commit([{ store, put: row }]);
export const del = (store, id) => commit([{ store, del: id }]);

export async function setSettings(patch) {
  const next = { ...state.settings, ...patch };
  await db.apply([{ store: 'kv', put: { key: 'settings', value: next } }]);
  state.settings = next;
}
export async function setDevice(patch) {
  state.device = { ...state.device, ...patch };
  await db.apply([{ store: 'kv', put: { key: 'device', value: state.device } }]);
}

export function snapshot() {
  return { categories: state.categories, txs: state.txs, goals: state.goals, moves: state.moves, limits: state.limits, recurring: state.recurring, settings: state.settings };
}

export async function replaceData(data) {
  await db.replaceAll(data);
  Object.assign(state, structuredClone(data));
}

export async function wipe() {
  await replaceData({ categories: defaultCategories(), txs: [], goals: [], moves: [], limits: [], recurring: [], settings: { ...defaultSettings(), onboarded: true } });
}

/** Удалить категорию, перенеся всё в toId (одной транзакцией, ни одной копейки не теряется) */
export async function deleteCategoryMoving(fromId, toId) {
  const next = reassignCategory(snapshot(), fromId, toId);
  const ops = [{ store: 'categories', del: fromId }];
  for (const s of ['txs', 'recurring']) next[s].forEach((row, i) => { if (row !== state[s][i]) ops.push({ store: s, put: row }); });
  for (const l of state.limits) if (!next.limits.some((x) => x.id === l.id)) ops.push({ store: 'limits', del: l.id });
  for (const l of next.limits) if (!state.limits.includes(l)) ops.push({ store: 'limits', put: l });
  await commit(ops);
}

export const catById = (id) => state.categories.find((c) => c.id === id);
export const hasData = () => state.txs.length > 0 || state.goals.length > 0 || state.recurring.length > 0;
