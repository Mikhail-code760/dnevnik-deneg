// Цели накопления. Все суммы — целые копейки, все даты — 'YYYY-MM-DD'.
import { addDays, addMonthsClamped, daysBetween, fullMonthsBetween } from './dates.js';

export const MIN_DEPOSITS = 2;      // прогноз — от двух пополнений…
export const MIN_SPAN_DAYS = 30;    // …и не меньше 30 дней между первым и последним (решение AI-Маркетолога 07.12.2026)
export const STALE_DAYS = 60;       // пополнений не было дольше 2 месяцев — прогноз не из чего считать

const own = (goal, moves) => moves.filter((m) => m.goalId === goal.id);

/** Накоплено = «уже отложено» при создании + пополнения − снятия */
export function goalSaved(goal, moves) {
  return own(goal, moves).reduce((s, m) => s + m.amount, goal.initial || 0);
}

/** Сколько откладывать в месяц: остаток / оставшиеся полные месяцы (минимум 1), вверх до копейки */
export function monthlyNeeded(goal, moves, today) {
  const remaining = goal.target - goalSaved(goal, moves);
  if (remaining <= 0) return { state: 'reached' };
  if (!goal.deadline) return { state: 'no-deadline', remaining };
  if (goal.deadline < today) return { state: 'overdue', remaining };
  const months = Math.max(1, fullMonthsBetween(today, goal.deadline));
  const perMonth = Math.floor((remaining + months - 1) / months); // деление вверх в целых числах
  return { state: 'plan', perMonth, months, remaining };
}

/** На сколько месяцев прогноз позже срока (0, если срока нет или успеваем). */
function lateInfo(goal, date) {
  if (!goal.deadline || date <= goal.deadline) return { onTime: true, lateMonths: 0 };
  let late = fullMonthsBetween(goal.deadline, date);
  if (addMonthsClamped(goal.deadline, late) < date) late++;
  return { onTime: false, lateMonths: late };
}

/** Плановая сумма в месяц: явная, иначе (если есть срок) остаток / месяцы до срока, вверх до копейки. */
function plannedMonthly(goal, moves, today) {
  if (goal.plannedPerMonth > 0) return goal.plannedPerMonth;
  const plan = monthlyNeeded(goal, moves, today);
  return plan.state === 'plan' ? plan.perMonth : 0;
}

/**
 * Прогноз даты.
 * Достаточно истории (≥2 пополнения и ≥30 дней между первым и последним, темп > 0):
 *   фактический темп = (все движения − первое пополнение) / дней между первым и последним.
 * Мало истории, но есть план или срок: прогноз по плану.
 * Мало истории и нет ни плана, ни срока: few-data.
 */
/** Цвет точки: plan — серый (прогноз по плану), ok — зелёный (факт, вовремя), late — янтарный, few — серый. */
export function forecastKind(f) {
  if (f.state === 'by-plan') return 'plan';
  if (f.state === 'ok') return f.onTime ? 'ok' : 'late';
  if (f.state === 'few-data' || f.state === 'stale') return 'few';
  return null;
}

export function goalForecast(goal, moves, today) {
  const mine = own(goal, moves);
  const saved = goalSaved(goal, moves);
  const remaining = goal.target - saved;
  if (remaining <= 0) return { state: 'reached' };
  const deposits = mine.filter((m) => m.amount > 0).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const first = deposits[0], last = deposits.at(-1);
  const span = first && last ? daysBetween(first.date, last.date) : 0;
  const hasHistory = deposits.length >= MIN_DEPOSITS && span >= MIN_SPAN_DAYS;
  if (hasHistory) {
    if (daysBetween(last.date, today) > STALE_DAYS) return { state: 'stale', since: last.date };
    const net = mine.reduce((s, m) => s + m.amount, 0) - first.amount;
    if (net > 0) {
      const days = Math.ceil((remaining * span) / net); // remaining·span < 2^53: 10^10 · 7·10^4
      const date = addDays(today, days);
      return { state: 'ok', date, ...lateInfo(goal, date) };
    }
  }
  const perMonth = plannedMonthly(goal, moves, today);
  if (perMonth > 0) {
    const months = Math.max(1, Math.floor((remaining + perMonth - 1) / perMonth));
    const date = addMonthsClamped(today, months);
    return { state: 'by-plan', date, perMonth, ...lateInfo(goal, date) };
  }
  return { state: 'few-data' };
}
