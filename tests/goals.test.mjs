// Цели: сколько откладывать в месяц и прогноз даты по фактическим пополнениям.
import test from 'node:test';
import assert from 'node:assert/strict';
import { goalSaved, monthlyNeeded, goalForecast, forecastKind } from '../js/goals.js';

const g = (o) => ({ id: 'g1', name: 'Отпуск', target: 6_000_000, initial: 0, deadline: null, archived: false, ...o });
const mv = (date, amount) => ({ id: 'm' + date + amount, goalId: 'g1', date, amount });

test('накоплено = уже отложено + пополнения − снятия', () => {
  assert.equal(goalSaved(g({ initial: 100_000 }), [mv('2026-12-01', 50_000), mv('2026-12-02', -20_000), { ...mv('2026-12-03', 999), goalId: 'other' }]), 130_000);
});
test('в месяц = остаток / оставшиеся месяцы', () => {
  // 100 000 ₽, отложено 25 000 ₽, 6 месяцев → 12 500 ₽
  assert.deepEqual(monthlyNeeded(g({ target: 10_000_000, initial: 2_500_000, deadline: '2027-06-07' }), [], '2026-12-07'), { state: 'plan', perMonth: 1_250_000, months: 6, remaining: 7_500_000 });
});
test('округление вверх до копейки: 10 000 ₽ / 3 мес. = 3 333,34 ₽', () => {
  assert.equal(monthlyNeeded(g({ target: 1_000_000, deadline: '2027-03-07' }), [], '2026-12-07').perMonth, 333_334);
});
test('меньше месяца до срока → вся сумма в этом месяце', () => {
  assert.equal(monthlyNeeded(g({ target: 1_000_000, deadline: '2026-12-31' }), [], '2026-12-07').perMonth, 1_000_000);
});
test('краевые случаи плана', () => {
  assert.equal(monthlyNeeded(g({ deadline: null }), [], '2026-12-07').state, 'no-deadline');
  assert.deepEqual(monthlyNeeded(g({ target: 100, initial: 100, deadline: '2027-01-01' }), [], '2026-12-07'), { state: 'reached' });
  assert.deepEqual(monthlyNeeded(g({ target: 1000, initial: 300, deadline: '2026-12-06' }), [], '2026-12-07'), { state: 'overdue', remaining: 700 });
  // срок сегодня — ещё не прошёл, нужно всё сейчас
  assert.equal(monthlyNeeded(g({ target: 1000, deadline: '2026-12-07' }), [], '2026-12-07').perMonth, 1000);
});

const two = [mv('2026-10-01', 1_000_000), mv('2026-11-01', 1_000_000)]; // 31 день между пополнениями
test('прогноз по фактическому темпу: 10 000 ₽ за 31 день, осталось 40 000 ₽ → 124 дня', () => {
  const f = goalForecast(g({ deadline: '2027-06-01' }), two, '2026-11-01');
  assert.deepEqual(f, { state: 'ok', date: '2027-03-05', onTime: true, lateMonths: 0 });
});
test('прогноз позже срока: на сколько месяцев (вверх)', () => {
  assert.deepEqual(goalForecast(g({ deadline: '2027-02-01' }), two, '2026-11-01'), { state: 'ok', date: '2027-03-05', onTime: false, lateMonths: 2 });
});
test('без срока прогноз всё равно считается', () => {
  assert.equal(goalForecast(g(), two, '2026-11-01').date, '2027-03-05');
});
test('мало данных: <2 пополнений или <30 дней между первым и последним', () => {
  assert.equal(goalForecast(g(), [], '2026-11-01').state, 'few-data');
  assert.equal(goalForecast(g(), [mv('2026-10-01', 1_000_000)], '2026-11-01').state, 'few-data');
  assert.equal(goalForecast(g(), [mv('2026-10-01', 1_000_000), mv('2026-10-30', 1_000_000)], '2026-11-01').state, 'few-data');
  assert.equal(goalForecast(g(), [mv('2026-10-01', 1_000_000), mv('2026-10-31', 1_000_000)], '2026-11-01').state, 'ok');
});
test('снятия съели темп → мало данных, а не дата в бесконечности', () => {
  assert.equal(goalForecast(g(), [...two, mv('2026-11-01', -1_000_000)], '2026-11-02').state, 'few-data');
});
test('пополнений не было больше 60 дней → stale с датой последнего', () => {
  assert.deepEqual(goalForecast(g(), two, '2027-01-05'), { state: 'stale', since: '2026-11-01' });
});
test('цель достигнута', () => {
  assert.deepEqual(goalForecast(g({ target: 2_000_000 }), two, '2026-11-01'), { state: 'reached' });
});

// --- правило прогноза v1.2 (три состояния), решение ревьюера 07.12.2026

test('мало истории, но есть срок: прогноз по плану (остаток / месяцы до срока, вверх до копейки)', () => {
  // 60 000 ₽, срок 07.06.2027, сегодня 07.12.2026, одно пополнение 10 000 ₽.
  // Осталось 50 000 ₽, 6 месяцев → 8 333,34 ₽/мес. 50 000 / 8 333,34 = 6 мес. → 07.06.2027.
  const f = goalForecast(g({ target: 6_000_000, deadline: '2027-06-07' }), [mv('2026-12-07', 1_000_000)], '2026-12-07');
  assert.deepEqual(f, { state: 'by-plan', date: '2027-06-07', perMonth: 833_334, onTime: true, lateMonths: 0 });
});

test('мало истории, явная плановая сумма (без срока): прогноз по плану', () => {
  // Осталось 50 000 ₽, план 10 000 ₽/мес. → 5 месяцев → 07.05.2027.
  const f = goalForecast(g({ target: 6_000_000, plannedPerMonth: 1_000_000 }), [mv('2026-12-07', 1_000_000)], '2026-12-07');
  assert.deepEqual(f, { state: 'by-plan', date: '2027-05-07', perMonth: 1_000_000, onTime: true, lateMonths: 0 });
});

test('мало истории и нет ни плана, ни срока: «мало данных»', () => {
  assert.equal(goalForecast(g(), [], '2026-12-07').state, 'few-data');
  assert.equal(goalForecast(g(), [mv('2026-12-07', 1_000_000)], '2026-12-07').state, 'few-data');
  assert.equal(goalForecast(g(), [mv('2026-11-20', 1_000_000), mv('2026-12-07', 1_000_000)], '2026-12-07').state, 'few-data');
});

test('достаточно истории: фактический темп; вовремя — onTime, позже — lateMonths', () => {
  // уже покрыто тестами выше: 10 000 ₽ за 31 день, осталось 40 000 ₽ → 2027-03-05
  assert.equal(goalForecast(g({ deadline: '2027-06-01' }), two, '2026-11-01').onTime, true);
  assert.deepEqual(goalForecast(g({ deadline: '2027-02-01' }), two, '2026-11-01'), { state: 'ok', date: '2027-03-05', onTime: false, lateMonths: 2 });
});

test('явный план важнее расчёта от срока, если истории мало', () => {
  const f = goalForecast(g({ target: 6_000_000, deadline: '2027-06-07', plannedPerMonth: 2_500_000 }), [mv('2026-12-07', 1_000_000)], '2026-12-07');
  // осталось 50 000, план 25 000/мес. → 2 месяца → 07.02.2027, раньше срока
  assert.deepEqual(f, { state: 'by-plan', date: '2027-02-07', perMonth: 2_500_000, onTime: true, lateMonths: 0 });
});

test('план меньше нужного: прогноз по плану позже срока', () => {
  // осталось 50 000, план 5 000/мес. → 10 месяцев → 07.10.2027, позже 07.06.2027 на 4 мес.
  const f = goalForecast(g({ target: 6_000_000, initial: 1_000_000, deadline: '2027-06-07', plannedPerMonth: 500_000 }), [], '2026-12-07');
  assert.equal(f.state, 'by-plan');
  assert.equal(f.date, '2027-10-07');
  assert.equal(f.onTime, false);
  assert.equal(f.lateMonths, 4);
});

test('цвет точки прогноза: по плану серый, по факту вовремя зелёный, позже янтарный', () => {
  assert.equal(forecastKind({ state: 'by-plan', onTime: true }), 'plan');
  assert.equal(forecastKind({ state: 'by-plan', onTime: false }), 'plan');
  assert.equal(forecastKind({ state: 'ok', onTime: true }), 'ok');
  assert.equal(forecastKind({ state: 'ok', onTime: false }), 'late');
  assert.equal(forecastKind({ state: 'few-data' }), 'few');
  assert.equal(forecastKind({ state: 'stale' }), 'few');
});
