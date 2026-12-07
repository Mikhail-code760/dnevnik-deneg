// Месячные лимиты на категории расходов. Пороги сравниваются в целых числах: spent·100 ≥ 80·limit.
import { shiftMonth } from './dates.js';

const RANK = { ok: 0, warn: 1, full: 2, over: 3 };

export function limitState(spent, limit) {
  const level = spent > limit ? 'over' : spent === limit ? 'full' : spent * 100 >= limit * 80 ? 'warn' : 'ok';
  return { level, spent, limit, left: Math.max(0, limit - spent), over: Math.max(0, spent - limit), percent: Math.floor((spent * 100) / limit) };
}

export function spentByCategory(txs, month) {
  const out = new Map();
  for (const t of txs) if (t.kind === 'expense' && t.date.startsWith(month + '-')) out.set(t.categoryId, (out.get(t.categoryId) || 0) + t.amount);
  return out;
}

export function monthLimits(limits, txs, month) {
  const spent = spentByCategory(txs, month);
  return limits.map((l) => ({ id: l.id, categoryId: l.categoryId, ...limitState(spent.get(l.categoryId) || 0, l.amount) }));
}

/** Какие предупреждения показать: только если уровень вырос с прошлого показа в этом месяце */
export function warningsToShow(states, shown, month) {
  const seen = (shown && shown[month]) || {};
  return states.filter((s) => s.level !== 'ok' && RANK[s.level] > RANK[seen[s.categoryId] || 'ok']);
}

/** Запомнить показ; храним только текущий и прошлый месяц, чтобы запись не росла бесконечно */
export function markShown(shown, month, categoryId, level) {
  const out = {};
  const prev = shiftMonth(month, -1);
  for (const k of [prev, month]) if (shown && shown[k]) out[k] = { ...shown[k] };
  out[month] = { ...(out[month] || {}), [categoryId]: level };
  return out;
}
