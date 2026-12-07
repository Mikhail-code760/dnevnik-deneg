import test from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonthsClamped, daysBetween, fullMonthsBetween, formatDateRu, monthKey, isIsoDate, lastDayOfMonth, shiftMonth } from '../js/dates.js';

test('добавление месяцев с прижатием к концу месяца', () => {
  assert.equal(addMonthsClamped('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonthsClamped('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonthsClamped('2026-12-15', 1), '2027-01-15');
  assert.equal(addMonthsClamped('2026-03-31', -1), '2026-02-28');
  assert.equal(lastDayOfMonth(2026, 2), 28);
});
test('дни между датами и сдвиг', () => {
  assert.equal(daysBetween('2026-12-07', '2027-01-06'), 30);
  assert.equal(daysBetween('2026-12-09', '2026-12-07'), -2);
  assert.equal(addDays('2026-11-01', 124), '2027-03-05');
  assert.equal(addDays('2026-03-28', 2), '2026-03-30'); // переход на летнее время не влияет (UTC-арифметика)
});
test('полные месяцы между датами', () => {
  assert.equal(fullMonthsBetween('2026-12-07', '2027-06-07'), 6);
  assert.equal(fullMonthsBetween('2026-12-07', '2027-06-06'), 5);
  assert.equal(fullMonthsBetween('2026-12-07', '2026-12-31'), 0);
  assert.equal(fullMonthsBetween('2026-01-31', '2026-02-28'), 1);
});
test('формат и проверка дат', () => {
  assert.equal(formatDateRu('2026-12-07'), '07.12.2026');
  assert.equal(monthKey('2026-12-07'), '2026-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.ok(isIsoDate('2028-02-29'));
  assert.ok(!isIsoDate('2026-02-29'));
  assert.ok(!isIsoDate('2026-13-01'));
  assert.ok(!isIsoDate('07.12.2026'));
  assert.ok(!isIsoDate(20261207));
});
