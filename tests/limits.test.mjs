import test from 'node:test';
import assert from 'node:assert/strict';
import { limitState, monthLimits, warningsToShow, markShown } from '../js/limits.js';

test('пороги 80% и 100% (целые числа, без деления)', () => {
  assert.equal(limitState(79_999, 100_000).level, 'ok');
  assert.equal(limitState(80_000, 100_000).level, 'warn');
  assert.equal(limitState(99_999, 100_000).level, 'warn');
  assert.equal(limitState(100_000, 100_000).level, 'full');
  assert.equal(limitState(100_001, 100_000).level, 'over');
  assert.deepEqual(limitState(80_000, 100_000), { level: 'warn', spent: 80_000, limit: 100_000, left: 20_000, over: 0, percent: 80 });
  assert.deepEqual(limitState(130_000, 100_000), { level: 'over', spent: 130_000, limit: 100_000, left: 0, over: 30_000, percent: 130 });
  assert.equal(limitState(1, 3).percent, 33);
});
const tx = (o) => ({ id: Math.random().toString(36).slice(2), kind: 'expense', amount: 0, categoryId: 'food', date: '2026-12-01', ...o });
test('лимит считает только расходы своей категории за свой месяц', () => {
  const txs = [
    tx({ amount: 50_000 }), tx({ amount: 30_000, date: '2026-12-31' }),
    tx({ amount: 99_000, date: '2026-11-30' }), // прошлый месяц
    tx({ amount: 77_000, categoryId: 'cafe' }), // другая категория
    tx({ amount: 11_000, kind: 'income' }), // доход не трата
  ];
  const r = monthLimits([{ id: 'l1', categoryId: 'food', amount: 100_000 }], txs, '2026-12');
  assert.equal(r.length, 1);
  assert.equal(r[0].categoryId, 'food');
  assert.equal(r[0].spent, 80_000);
  assert.equal(r[0].level, 'warn');
});
test('предупреждение показывается один раз на уровень за месяц', () => {
  const states = [{ categoryId: 'food', level: 'warn' }, { categoryId: 'cafe', level: 'ok' }];
  assert.deepEqual(warningsToShow(states, {}, '2026-12').map((s) => s.categoryId), ['food']);
  const shown = markShown({}, '2026-12', 'food', 'warn');
  assert.deepEqual(shown, { '2026-12': { food: 'warn' } });
  assert.deepEqual(warningsToShow(states, shown, '2026-12'), []);
  // рост до 100% — новое предупреждение
  assert.deepEqual(warningsToShow([{ categoryId: 'food', level: 'full' }], shown, '2026-12').map((s) => s.level), ['full']);
  // новый месяц — счётчик заново
  assert.equal(warningsToShow(states, shown, '2027-01').length, 1);
});
test('markShown хранит только текущий и прошлый месяц', () => {
  let s = markShown({}, '2026-10', 'a', 'warn');
  s = markShown(s, '2026-11', 'a', 'warn');
  s = markShown(s, '2026-12', 'a', 'full');
  assert.deepEqual(Object.keys(s).sort(), ['2026-11', '2026-12']);
});
