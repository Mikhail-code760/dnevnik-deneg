// Резервная копия: строгая проверка, лимиты, отбрасывание лишних полей, защита от __proto__, round-trip.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBackup, validateBackup, parseBackupText, SCHEMA, MAX_FILE_BYTES } from '../js/backup.js';
import { fullData } from './fixture.mjs';

const NOW = '2026-12-07T09:00:00.000Z';
const roundTrip = (d) => validateBackup(JSON.parse(JSON.stringify(makeBackup(d, NOW))));

test('экспорт → JSON → импорт возвращает всё один в один', () => {
  const r = roundTrip(fullData());
  assert.equal(r.ok, true, r.error);
  assert.deepEqual(r.data, fullData());
  assert.equal(r.exportedAt, NOW);
});
test('файл помечен приложением и версией схемы', () => {
  const b = makeBackup(fullData(), NOW);
  assert.equal(b.app, 'dengi-pwa');
  assert.equal(b.schema, SCHEMA);
});
test('чужой или битый файл отклоняется', () => {
  for (const v of [null, [], 'x', 1, { hello: 1 }, { ...makeBackup(fullData(), NOW), app: 'forma-pwa' }]) {
    assert.equal(validateBackup(v).ok, false);
  }
  assert.deepEqual(parseBackupText('{oops'), { ok: false, error: 'corrupt' });
  assert.equal(parseBackupText('"x"').error, 'foreign');
});
test('копия из новой версии схемы → отдельная ошибка', () => {
  assert.deepEqual(validateBackup({ ...makeBackup(fullData(), NOW), schema: SCHEMA + 1 }), { ok: false, error: 'newer' });
});
test('суммы только целые копейки в пределах', () => {
  const bad = (mut) => { const d = fullData(); mut(d); return validateBackup(JSON.parse(JSON.stringify(makeBackup(d, NOW)))).ok; };
  assert.equal(bad((d) => { d.txs[0].amount = 1.5; }), false);
  assert.equal(bad((d) => { d.txs[0].amount = '100'; }), false);
  assert.equal(bad((d) => { d.txs[0].amount = 0; }), false);
  assert.equal(bad((d) => { d.txs[0].amount = 10_000_000_001; }), false);
  assert.equal(bad((d) => { d.moves[0].amount = 0; }), false);
  assert.equal(bad((d) => { d.settings.startBalance = -1; }), false);
  assert.equal(bad((d) => { d.txs[0].kind = 'transfer'; }), false);
  assert.equal(bad((d) => { d.txs[0].date = '2026-02-30'; }), false);
  assert.equal(bad((d) => { d.recurring[0].freq = 'day'; }), false);
  assert.equal(bad((d) => { d.recurring[0].remindDays = 2; }), false);
});
test('ссылки и уникальность', () => {
  const bad = (mut) => { const d = fullData(); mut(d); return validateBackup(makeBackup(d, NOW)).ok; };
  assert.equal(bad((d) => { d.txs[0].categoryId = 'nope'; }), false);
  assert.equal(bad((d) => { d.txs[0].categoryId = 'c-salary'; }), false); // расход в категории доходов
  assert.equal(bad((d) => { d.moves[0].goalId = 'nope'; }), false);
  assert.equal(bad((d) => { d.limits[0].categoryId = 'nope'; }), false);
  assert.equal(bad((d) => { d.txs[1].id = 't-1'; }), false);
  assert.equal(bad((d) => { d.categories = d.categories.filter((c) => c.id !== 'c-other-e'); }), false); // «Другое» обязательно
});
test('лимиты размеров: длина строк и число записей', () => {
  const bad = (mut) => { const d = fullData(); mut(d); return validateBackup(makeBackup(d, NOW)).ok; };
  assert.equal(bad((d) => { d.txs[0].note = 'x'.repeat(201); }), false);
  assert.equal(bad((d) => { d.categories[0].name = 'x'.repeat(25); }), false);
  assert.equal(bad((d) => { d.goals = Array.from({ length: 101 }, (_, i) => ({ ...d.goals[1], id: 'g-x' + i })); d.moves = []; }), false);
  assert.equal(parseBackupText('x'.repeat(MAX_FILE_BYTES + 1)).error, 'too-big');
});
test('неизвестные поля отбрасываются', () => {
  const d = fullData();
  const b = makeBackup(d, NOW);
  b.data.txs[0].evil = '<img src=x onerror=alert(1)>';
  b.data.settings.isAdmin = true;
  b.extra = 1;
  const r = validateBackup(b);
  assert.equal(r.ok, true);
  assert.ok(!('evil' in r.data.txs[0]));
  assert.ok(!('isAdmin' in r.data.settings));
  assert.deepEqual(r.data, fullData());
});
test('__proto__ и constructor не загрязняют прототип', () => {
  const b = makeBackup(fullData(), NOW);
  let text = JSON.stringify(b);
  text = text.replace('"id":"t-1"', '"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":2}},"id":"t-1"');
  text = text.replace('"limitWarnShown":{', '"limitWarnShown":{"__proto__":{"polluted":3},');
  const r = parseBackupText(text);
  assert.equal(r.ok, true, r.error);
  assert.equal(({}).polluted, undefined);
  assert.equal(r.data.txs[0].polluted, undefined);
  assert.ok(!Object.hasOwn(r.data.txs[0], '__proto__'));
  assert.deepEqual(r.data.settings.limitWarnShown, { '2026-12': { 'c-food': 'warn' } });
});
