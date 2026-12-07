import test from 'node:test';
import assert from 'node:assert/strict';
import { orderByRecent, reassignCategory, validateCategoryName, opsCount, defaultCategories } from '../js/categories.js';
import { fullData } from './fixture.mjs';

test('последние использованные сверху, скрытые не показываются', () => {
  const d = fullData();
  d.txs.push({ ...d.txs[0], id: 't-9', categoryId: 'c-rent', createdAt: '2026-12-08T00:00:00.000Z' });
  assert.deepEqual(orderByRecent(d.categories, d.txs, 'expense').map((c) => c.id), ['c-rent', 'c-food', 'c-other-e']);
  assert.deepEqual(orderByRecent(d.categories, [], 'expense').map((c) => c.id), ['c-food', 'c-rent', 'c-other-e']);
});
test('перенос операций при удалении категории: операции, платежи и лимит переезжают', () => {
  const d = fullData();
  const r = reassignCategory(d, 'c-food', 'c-other-e');
  assert.ok(!r.categories.some((c) => c.id === 'c-food'));
  assert.equal(r.txs.find((t) => t.id === 't-1').categoryId, 'c-other-e');
  assert.equal(r.recurring.find((x) => x.id === 'r-2').categoryId, 'c-other-e');
  assert.deepEqual(r.limits, [{ id: 'l-1', categoryId: 'c-other-e', amount: 2_000_000 }]);
  assert.equal(r.txs.reduce((s, t) => s + t.amount, 0), d.txs.reduce((s, t) => s + t.amount, 0)); // ни копейки не потеряно
  assert.equal(d.txs[0].categoryId, 'c-food'); // исходные данные не тронуты
});
test('если у целевой категории уже есть лимит, лимит удаляемой убирается', () => {
  const d = fullData();
  d.limits.push({ id: 'l-2', categoryId: 'c-rent', amount: 5 });
  const r = reassignCategory(d, 'c-food', 'c-rent');
  assert.deepEqual(r.limits, [{ id: 'l-2', categoryId: 'c-rent', amount: 5 }]);
});
test('нельзя удалить «Другое» и перенести в категорию другого типа', () => {
  assert.throws(() => reassignCategory(fullData(), 'c-other-e', 'c-food'));
  assert.throws(() => reassignCategory(fullData(), 'c-food', 'c-salary'));
  assert.throws(() => reassignCategory(fullData(), 'c-food', 'c-food'));
});
test('название категории', () => {
  const cats = fullData().categories;
  assert.equal(validateCategoryName('  ', cats, 'expense'), 'empty');
  assert.equal(validateCategoryName('продукты', cats, 'expense'), 'dup');
  assert.equal(validateCategoryName('Продукты', cats, 'income'), null); // в доходах такой нет
  assert.equal(validateCategoryName('x'.repeat(25), cats, 'expense'), 'long');
  assert.equal(validateCategoryName('Продукты', cats, 'expense', 'c-food'), null); // переименование в себя
  assert.equal(opsCount(fullData().txs, 'c-food'), 1);
});
test('категории по умолчанию из текстов Копирайтера, «Другое» системная', () => {
  const c = defaultCategories();
  assert.equal(c.filter((x) => x.kind === 'expense').length, 11);
  assert.equal(c.filter((x) => x.kind === 'income').length, 5);
  assert.equal(c.filter((x) => x.system).length, 2);
  assert.equal(new Set(c.map((x) => x.id)).size, c.length);
});
