// Деньги: ввод «1 234,56» → 123456 копеек без float; вывод через Intl ru-RU.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMoney, formatMoney, MAX_KOP } from '../js/money.js';

const NB = '\u00a0';
const ok = (s, v) => assert.deepEqual(parseMoney(s), { ok: true, value: v }, s);
const bad = (s, e) => assert.deepEqual(parseMoney(s), { ok: false, error: e }, s);

test('разбор суммы в копейки', () => {
  ok('1 234,56', 123456);
  ok('1234.5', 123450);
  ok('0,01', 1);
  ok('100', 10000);
  ok(`1${NB}234`, 123400);
  ok('1\u202f234,5', 123450);
  ok(' 50 ', 5000);
  ok('12,', 1200);
  ok('007', 700);
});
test('0,1 + 0,2 в копейках ровно 0,3', () => {
  assert.equal(parseMoney('0,1').value + parseMoney('0,2').value, 30);
});
test('верхний предел 100 000 000 ₽ включительно', () => {
  ok('100000000', MAX_KOP);
  assert.equal(MAX_KOP, 10_000_000_000);
  bad('100000000,01', 'too-big');
  bad('99999999999999999999', 'too-big');
});
test('ошибки ввода', () => {
  bad('', 'empty');
  bad('   ', 'empty');
  bad(undefined, 'empty');
  bad('0', 'zero');
  bad('0,00', 'zero');
  bad('1,234', 'decimals');
  bad('-5', 'format');
  bad('abc', 'format');
  bad('1e5', 'format');
  bad('1,2,3', 'format');
  bad(',5', 'format');
  bad('Infinity', 'format');
});
test('форматирование ru-RU с неразрывными пробелами', () => {
  assert.equal(formatMoney(123456), `1${NB}234,56${NB}₽`);
  assert.equal(formatMoney(1250000), `12${NB}500${NB}₽`);
  assert.equal(formatMoney(1250050), `12${NB}500,50${NB}₽`);
  assert.equal(formatMoney(0), `0${NB}₽`);
  assert.equal(formatMoney(5), `0,05${NB}₽`);
  assert.equal(formatMoney(MAX_KOP), `100${NB}000${NB}000${NB}₽`);
});
test('знак: минус U+2212 и плюс по запросу', () => {
  assert.equal(formatMoney(-120000), `\u22121${NB}200${NB}₽`);
  assert.equal(formatMoney(5000000, { sign: true }), `+50${NB}000${NB}₽`);
  assert.equal(formatMoney(-5, { sign: true }), `\u22120,05${NB}₽`);
});
test('не целое число копеек — ошибка, а не тихое округление', () => {
  assert.throws(() => formatMoney(1.5));
  assert.throws(() => formatMoney('100'));
});
