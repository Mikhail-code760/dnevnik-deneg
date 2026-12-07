// Регулярные платежи: даты повторов, «конец месяца», состояние напоминания, «Оплачено».
import test from 'node:test';
import assert from 'node:assert/strict';
import { nextOccurrence, dueState, bannerItems, upcomingCount, markPaid, firstOccurrenceOnOrAfter } from '../js/recurring.js';

const p = (o) => ({ id: 'r1', name: 'Аренда', amount: 3_500_000, categoryId: 'rent', freq: 'month', anchor: '2026-12-07', next: '2026-12-07', remindDays: 1, snoozedUntil: null, ...o });

test('месяц: 31-е → последний день, потом снова 31-е', () => {
  const r = p({ anchor: '2026-01-31' });
  assert.equal(nextOccurrence(r, '2026-01-31'), '2026-02-28');
  assert.equal(nextOccurrence(r, '2026-02-28'), '2026-03-31');
  assert.equal(nextOccurrence(r, '2026-03-31'), '2026-04-30');
  assert.equal(nextOccurrence(r, '2026-04-30'), '2026-05-31');
  assert.equal(nextOccurrence(p({ anchor: '2027-01-30' }), '2027-01-30'), '2027-02-28');
  assert.equal(nextOccurrence(p({ anchor: '2027-12-15' }), '2027-12-15'), '2028-01-15');
});
test('неделя и год (29 февраля → 28-е в невисокосный)', () => {
  assert.equal(nextOccurrence(p({ freq: 'week' }), '2026-12-07'), '2026-12-14');
  assert.equal(nextOccurrence(p({ freq: 'week' }), '2026-12-28'), '2027-01-04');
  const y = p({ freq: 'year', anchor: '2024-02-29' });
  assert.equal(nextOccurrence(y, '2024-02-29'), '2025-02-28');
  assert.equal(nextOccurrence(y, '2027-02-28'), '2028-02-29');
});
test('первая дата не раньше сегодня (для догоняния после долгого перерыва)', () => {
  assert.equal(firstOccurrenceOnOrAfter(p({ anchor: '2026-01-31' }), '2026-06-01'), '2026-06-30');
  assert.equal(firstOccurrenceOnOrAfter(p({ anchor: '2026-01-31' }), '2026-01-31'), '2026-01-31');
});
test('состояние: сегодня / просрочено / через N дней / в ближайшие 7 / позже', () => {
  assert.deepEqual(dueState(p(), '2026-12-07'), { state: 'today', days: 0 });
  assert.deepEqual(dueState(p(), '2026-12-09'), { state: 'overdue', days: -2 });
  assert.deepEqual(dueState(p({ next: '2026-12-10', remindDays: 3 }), '2026-12-07'), { state: 'soon', days: 3 });
  assert.deepEqual(dueState(p({ next: '2026-12-10', remindDays: 1 }), '2026-12-07'), { state: 'upcoming', days: 3 });
  assert.deepEqual(dueState(p({ next: '2026-12-14' }), '2026-12-07'), { state: 'upcoming', days: 7 });
  assert.deepEqual(dueState(p({ next: '2026-12-15' }), '2026-12-07'), { state: 'later', days: 8 });
});
test('плашка: только сегодня/просрочено/«напомнить за N дней», «Напомнить завтра» прячет до завтра', () => {
  const list = [p({ id: 'a' }), p({ id: 'b', next: '2026-12-08' }), p({ id: 'c', next: '2026-12-12' }), p({ id: 'd', next: '2026-12-01' }), p({ id: 'e', snoozedUntil: '2026-12-08' })];
  assert.deepEqual(bannerItems(list, '2026-12-07').map((x) => x.p.id), ['d', 'a', 'b']); // сначала просроченные
  assert.deepEqual(bannerItems([p({ snoozedUntil: '2026-12-07' })], '2026-12-07').length, 1);
  assert.equal(upcomingCount(list, '2026-12-07'), 5); // всё в пределах 7 дней или просрочено
  assert.equal(upcomingCount([p({ next: '2026-12-20' })], '2026-12-07'), 0);
});
test('«Оплачено» создаёт расход и двигает дату на следующий период', () => {
  const r = markPaid(p({ next: '2026-12-07' }), '2026-12-09', () => 'tx1');
  assert.deepEqual(r.tx, { id: 'tx1', kind: 'expense', amount: 3_500_000, categoryId: 'rent', date: '2026-12-09', note: 'Аренда', recurringId: 'r1' });
  assert.equal(r.payment.next, '2027-01-07');
  assert.equal(r.payment.snoozedUntil, null);
  // исходный объект не мутирован
  assert.equal(p().next, '2026-12-07');
});
