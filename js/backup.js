// Резервная копия (JSON). Импорт — недоверенные данные: проверяем каждое поле по схеме,
// собираем НОВЫЕ объекты только из известных полей (лишние и __proto__/constructor отбрасываются),
// суммы — только целые копейки в пределах, ссылки между записями должны сходиться.
import { MAX_KOP } from './money.js';
import { isIsoDate } from './dates.js';

export const APP_ID = 'dengi-pwa';
export const SCHEMA = 1;
export const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 МБ — с большим запасом (10 лет по 30 операций в день ≈ 15 МБ)
export const LIMITS = { categories: 200, txs: 200_000, goals: 100, moves: 50_000, limits: 200, recurring: 200 };
export const LEN = { catName: 24, goalName: 40, recName: 40, note: 200 };

class Bad extends Error {}
const fail = (why) => { throw new Bad(why); };
const ID = /^[A-Za-z0-9-]{1,64}$/;
const DT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;
const ICON = /^[a-z][a-z0-9-]{0,19}$/;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const get = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);

const id = (v) => (typeof v === 'string' && ID.test(v) ? v : fail('id'));
const bool = (v) => (typeof v === 'boolean' ? v : fail('bool'));
const date = (v) => (isIsoDate(v) ? v : fail('date'));
const dateOrNull = (v) => (v === null ? null : date(v));
const dt = (v) => (typeof v === 'string' && DT.test(v) && !Number.isNaN(Date.parse(v)) ? v : fail('datetime'));
const oneOf = (v, set) => (set.includes(v) ? v : fail('enum'));
const int = (v, lo, hi) => (Number.isSafeInteger(v) && v >= lo && v <= hi ? v : fail('int'));
const kop = (v) => int(v, 1, MAX_KOP);
const str = (v, max, { required = true } = {}) => {
  if (typeof v !== 'string' || v.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)) fail('string');
  if (required && !v.trim()) fail('empty');
  return v;
};
function list(v, max, row) {
  if (!Array.isArray(v) || v.length > max) fail('list');
  const seen = new Set();
  return v.map((x) => {
    if (!isObj(x)) fail('row');
    const r = row(x);
    if (seen.has(r.id)) fail('dup id');
    seen.add(r.id);
    return r;
  });
}

const category = (o) => ({
  id: id(get(o, 'id')), kind: oneOf(get(o, 'kind'), ['expense', 'income']), name: str(get(o, 'name'), LEN.catName),
  icon: typeof get(o, 'icon') === 'string' && ICON.test(o.icon) ? o.icon : fail('icon'),
  hidden: bool(get(o, 'hidden')), system: bool(get(o, 'system')), order: int(get(o, 'order'), 0, 100_000),
});
const tx = (o) => ({
  id: id(get(o, 'id')), kind: oneOf(get(o, 'kind'), ['expense', 'income']), amount: kop(get(o, 'amount')),
  categoryId: id(get(o, 'categoryId')), date: date(get(o, 'date')), note: str(get(o, 'note'), LEN.note, { required: false }),
  createdAt: dt(get(o, 'createdAt')), recurringId: get(o, 'recurringId') === null ? null : id(get(o, 'recurringId')),
});
const goal = (o) => ({
  id: id(get(o, 'id')), name: str(get(o, 'name'), LEN.goalName), target: kop(get(o, 'target')), initial: int(get(o, 'initial'), 0, MAX_KOP),
  deadline: dateOrNull(get(o, 'deadline')), archived: bool(get(o, 'archived')), createdAt: dt(get(o, 'createdAt')),
});
const move = (o) => {
  const amount = int(get(o, 'amount'), -MAX_KOP, MAX_KOP);
  if (amount === 0) fail('zero move');
  return { id: id(get(o, 'id')), goalId: id(get(o, 'goalId')), amount, date: date(get(o, 'date')), createdAt: dt(get(o, 'createdAt')) };
};
const limit = (o) => ({ id: id(get(o, 'id')), categoryId: id(get(o, 'categoryId')), amount: kop(get(o, 'amount')) });
const recurring = (o) => ({
  id: id(get(o, 'id')), name: str(get(o, 'name'), LEN.recName), amount: kop(get(o, 'amount')), categoryId: id(get(o, 'categoryId')),
  freq: oneOf(get(o, 'freq'), ['month', 'week', 'year']), anchor: date(get(o, 'anchor')), next: date(get(o, 'next')),
  remindDays: oneOf(get(o, 'remindDays'), [0, 1, 3]), snoozedUntil: dateOrNull(get(o, 'snoozedUntil')),
});
function warnShown(v) {
  if (!isObj(v)) fail('limitWarnShown');
  const out = {};
  for (const m of Object.keys(v).slice(0, 24)) {
    if (!MONTH.test(m) || !isObj(v[m])) continue; // неизвестные ключи (в т.ч. __proto__) просто отбрасываем
    const inner = {};
    for (const c of Object.keys(v[m]).slice(0, LIMITS.categories)) {
      if (ID.test(c) && ['warn', 'full', 'over'].includes(v[m][c])) inner[c] = v[m][c];
    }
    out[m] = inner;
  }
  return out;
}
const settings = (o) => {
  if (!isObj(o)) fail('settings');
  return {
    startBalance: int(get(o, 'startBalance'), 0, MAX_KOP), onboarded: bool(get(o, 'onboarded')),
    lastBackupAt: dateOrNull(get(o, 'lastBackupAt')), backupDismissedAt: dateOrNull(get(o, 'backupDismissedAt')),
    limitWarnShown: warnShown(get(o, 'limitWarnShown')),
  };
};

function checkData(d) {
  if (!isObj(d)) fail('data');
  const out = {
    categories: list(get(d, 'categories'), LIMITS.categories, category),
    txs: list(get(d, 'txs'), LIMITS.txs, tx),
    goals: list(get(d, 'goals'), LIMITS.goals, goal),
    moves: list(get(d, 'moves'), LIMITS.moves, move),
    limits: list(get(d, 'limits'), LIMITS.limits, limit),
    recurring: list(get(d, 'recurring'), LIMITS.recurring, recurring),
    settings: settings(get(d, 'settings')),
  };
  const cat = new Map(out.categories.map((c) => [c.id, c]));
  for (const k of ['expense', 'income']) if (!out.categories.some((c) => c.system && c.kind === k && !c.hidden)) fail('no «other»');
  for (const t of out.txs) if (cat.get(t.categoryId)?.kind !== t.kind) fail('tx category');
  const goals = new Set(out.goals.map((g) => g.id));
  for (const m of out.moves) if (!goals.has(m.goalId)) fail('move goal');
  const limited = new Set();
  for (const l of out.limits) {
    if (cat.get(l.categoryId)?.kind !== 'expense' || limited.has(l.categoryId)) fail('limit category');
    limited.add(l.categoryId);
  }
  for (const r of out.recurring) if (cat.get(r.categoryId)?.kind !== 'expense') fail('recurring category');
  return out;
}

export function makeBackup(data, exportedAt = new Date().toISOString()) {
  return { app: APP_ID, schema: SCHEMA, exportedAt, data: structuredClone(data) };
}

export function validateBackup(obj) {
  if (!isObj(obj) || get(obj, 'app') !== APP_ID) return { ok: false, error: 'foreign' };
  const schema = get(obj, 'schema');
  if (Number.isSafeInteger(schema) && schema > SCHEMA) return { ok: false, error: 'newer' };
  if (schema !== SCHEMA) return { ok: false, error: 'foreign' };
  try {
    return { ok: true, exportedAt: dt(get(obj, 'exportedAt')), data: checkData(get(obj, 'data')) };
  } catch (e) {
    if (e instanceof Bad) return { ok: false, error: 'corrupt', detail: e.message };
    throw e;
  }
}

export function parseBackupText(text) {
  if (typeof text !== 'string' || text.length > MAX_FILE_BYTES) return { ok: false, error: 'too-big' };
  let obj;
  try { obj = JSON.parse(text); } catch { return { ok: false, error: 'corrupt' }; }
  return validateBackup(obj);
}
