// Регулярные платежи. anchor — дата первого платежа: по ней помним «31-е», даже когда в феврале платили 28-го.
import { addDays, addMonthsClamped, daysBetween, parse } from './dates.js';

export const UPCOMING_DAYS = 7;

export function nextOccurrence(p, from) {
  if (p.freq === 'week') return addDays(from, 7);
  const [ay, am] = parse(p.anchor), [fy, fm] = parse(from);
  if (p.freq === 'month') return addMonthsClamped(p.anchor, (fy - ay) * 12 + (fm - am) + 1);
  if (p.freq === 'year') return addMonthsClamped(p.anchor, 12 * (fy - ay + 1));
  throw new RangeError('freq: ' + p.freq);
}

/** Первая дата повтора не раньше date (для нового платежа или долгого перерыва) */
export function firstOccurrenceOnOrAfter(p, date) {
  let d = p.anchor;
  for (let i = 0; d < date && i < 10_000; i++) d = nextOccurrence(p, d);
  return d;
}

export function dueState(p, today) {
  const days = daysBetween(today, p.next);
  const state = days < 0 ? 'overdue' : days === 0 ? 'today' : days <= p.remindDays ? 'soon' : days <= UPCOMING_DAYS ? 'upcoming' : 'later';
  return { state, days };
}

const SHOW = new Set(['overdue', 'today', 'soon']);
/** Плашка при открытии: просрочено, сегодня и «напомнить за N дней»; «Напомнить завтра» прячет до snoozedUntil */
export function bannerItems(list, today) {
  return list.map((p) => ({ p, ...dueState(p, today) }))
    .filter((x) => SHOW.has(x.state) && !(x.p.snoozedUntil && x.p.snoozedUntil > today))
    .sort((a, b) => (a.p.next < b.p.next ? -1 : a.p.next > b.p.next ? 1 : 0));
}

/** Счётчик «Скоро платежей: N» — просроченные и всё в ближайшие 7 дней */
export function upcomingCount(list, today) {
  return list.filter((p) => daysBetween(today, p.next) <= UPCOMING_DAYS).length;
}

/** «Оплачено»: расход на сумму платежа сегодняшним числом + следующая дата */
export function markPaid(p, today, newId) {
  return {
    tx: { id: newId(), kind: 'expense', amount: p.amount, categoryId: p.categoryId, date: today, note: p.name, recurringId: p.id },
    payment: { ...p, next: nextOccurrence(p, p.next), snoozedUntil: null },
  };
}
