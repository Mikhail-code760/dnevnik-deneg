// Отчёт за месяц: доходы против расходов, топ категорий, норма сбережений, пополнения целей отдельно.
import test from 'node:test';
import assert from 'node:assert/strict';
import { monthReport, freeBalance, monthSeries, monthTotals } from '../js/report.js';

let n = 0;
const tx = (kind, amount, categoryId, date) => ({ id: 't' + n++, kind, amount, categoryId, date });
const txs = [
  tx('income', 10_000_000, 'salary', '2026-12-05'), // 100 000 ₽
  tx('expense', 3_000_000, 'rent', '2026-12-01'), // 30 000 ₽
  tx('expense', 1_234_500, 'food', '2026-12-02'), // 12 345 ₽
  tx('expense', 333_300, 'food', '2026-12-20'), // 3 333 ₽
  tx('expense', 99, 'cafe', '2026-12-31'), // 0,99 ₽
  tx('expense', 500_000, 'food', '2026-11-30'), // прошлый месяц
  tx('income', 7_000_000, 'salary', '2026-11-05'),
];
const moves = [
  { id: 'm1', goalId: 'g1', amount: 1_000_000, date: '2026-12-06' },
  { id: 'm2', goalId: 'g1', amount: -200_000, date: '2026-12-10' },
  { id: 'm3', goalId: 'g1', amount: 300_000, date: '2026-11-10' },
];

test('итоги декабря, посчитанные вручную', () => {
  const r = monthReport(txs, moves, '2026-12');
  assert.equal(r.income, 10_000_000);
  assert.equal(r.expense, 4_567_899); // 30 000 + 12 345 + 3 333 + 0,99 = 45 678,99 ₽
  assert.equal(r.balance, 5_432_101);
  assert.equal(r.savingsRate, 54.3); // 54 321,01 / 100 000 = 54,32 % → 54,3
  assert.equal(r.goalsNet, 800_000); // в цели 10 000 − 2 000 = 8 000 ₽, НЕ в расходах
  assert.equal(r.empty, false);
});
test('топ категорий по убыванию с долей от расходов', () => {
  const r = monthReport(txs, moves, '2026-12');
  assert.deepEqual(r.top.map((c) => [c.categoryId, c.amount, c.percent]), [
    ['rent', 3_000_000, 66],
    ['food', 1_567_800, 34],
    ['cafe', 99, 0],
  ]);
});
test('доходов нет → норма сбережений не считается', () => {
  const r = monthReport([tx('expense', 100, 'food', '2027-01-02')], [], '2027-01');
  assert.equal(r.savingsRate, null);
  assert.equal(r.balance, -100);
});
test('отрицательная норма, когда расходы больше доходов', () => {
  const r = monthReport([tx('income', 100_000, 's', '2027-02-01'), tx('expense', 150_000, 'f', '2027-02-02')], [], '2027-02');
  assert.equal(r.savingsRate, -50);
});
test('пустой месяц', () => {
  const r = monthReport(txs, moves, '2025-01');
  assert.equal(r.empty, true);
  assert.equal(r.top.length, 0);
});
test('сравнение с прошлым месяцем по расходам', () => {
  const r = monthReport(txs, moves, '2026-12');
  assert.equal(r.prevExpense, 500_000);
  assert.equal(r.expenseDelta, 4_067_899);
});
test('«свободно» = старт + доходы − расходы − пополнения целей (стартовый остаток не доход)', () => {
  // 5 000 ₽ + 170 000 − 50 678,99 − 11 000 (10 000 − 2 000 + 3 000)
  assert.equal(freeBalance(500_000, txs, moves), 500_000 + 17_000_000 - 5_067_899 - 1_100_000);
  const dec = monthReport(txs, moves, '2026-12');
  assert.equal(dec.income, 10_000_000); // старт в доходах не участвует
});
test('ряд за 6 месяцев для графика', () => {
  const s = monthSeries(txs, '2026-12', 6);
  assert.equal(s.length, 6);
  assert.deepEqual(s[0], { month: '2026-07', income: 0, expense: 0 });
  assert.deepEqual(s[4], { month: '2026-11', income: 7_000_000, expense: 500_000 });
  assert.deepEqual(s[5], { month: '2026-12', income: 10_000_000, expense: 4_567_899 });
  assert.deepEqual(monthTotals(txs, '2026-11'), { income: 7_000_000, expense: 500_000 });
});
