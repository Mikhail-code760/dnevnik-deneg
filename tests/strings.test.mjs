import test from 'node:test';
import assert from 'node:assert/strict';
import { t, plural, S, APP_NAME } from '../js/strings.js';
import { readFileSync } from 'node:fs';

test('подстановка переменных', () => {
  assert.equal(t('limits.warn80', { cat: 'Кафе', sum: '1 000 ₽' }), 'Кафе: потрачено 80% лимита, осталось 1 000 ₽.');
});
test('неизвестный ключ — ошибка (ловим опечатки)', () => {
  assert.throws(() => t('nope.nope'));
});
test('нехватка переменной — ошибка, а не «{sum}» на экране', () => {
  assert.throws(() => t('limits.warn80', { cat: 'Кафе' }));
});
test('склонение по числу', () => {
  const f = ['операция', 'операции', 'операций'];
  assert.deepEqual([1, 2, 5, 11, 21, 22, 25, 111].map((n) => plural(n, f)), ['операция', 'операции', 'операций', 'операций', 'операция', 'операции', 'операций', 'операций']);
});
test('название приложения в одном месте: совпадает с manifest и <title>', () => {
  const root = new URL('..', import.meta.url);
  const m = JSON.parse(readFileSync(new URL('manifest.webmanifest', root), 'utf8'));
  const html = readFileSync(new URL('index.html', root), 'utf8');
  assert.equal(m.name, APP_NAME);
  assert.equal(m.short_name, APP_NAME);
  assert.ok(html.includes(`<title>${APP_NAME}</title>`));
  assert.ok(html.includes(`content="${APP_NAME}"`));
});
test('все ключи — непустые строки', () => {
  for (const [k, v] of Object.entries(S)) assert.ok(typeof v === 'string' && v.length > 0, k);
});

import { PLACEHOLDERS } from '../js/strings.js';

/** Раздел 11 texts.md: «- key: текст». Пометки для разработчика в скобках в строку интерфейса не входят. */
function section11(md) {
  const part = md.split('## 11.')[1].split(/^## /m)[0];
  const out = {};
  for (const line of part.split('\n')) {
    const m = line.match(/^- ([A-Za-z0-9.-]+): (.+)$/);
    if (!m) continue;
    out[m[1]] = m[2]
      .replace(/ \(VoiceOver[^)]*\)$/, '') // пометка для разработчика, напр. «(VoiceOver, кнопка «⋯»)»
      .replace(' (формы: день · дня · дней)', '');
  }
  return out;
}

test('texts.md v1.5: все ключи раздела 11 есть в S, значения совпадают, PLACEHOLDERS пуст', () => {
  const md = readFileSync(new URL('../texts.md', import.meta.url), 'utf8');
  assert.match(md, /версия 1\.[2-9]/);
  const fromCopy = section11(md);
  assert.equal(Object.keys(fromCopy).length, 25); // texts.md v1.5: добавлен goals.menu
  assert.deepEqual(PLACEHOLDERS, []);
  for (const [k, v] of Object.entries(fromCopy)) {
    assert.equal(S[k], v, k);
  }
});

test('прогноз: точные формулировки из texts.md v1.2', () => {
  assert.equal(t('fc.few'), 'Пока мало данных для прогноза. Пополни цель или задай срок.');
  assert.equal(
    t('fc.byPlan', { sum: '8 333,34 ₽', date: '07.06.2027' }),
    'Если откладывать по 8 333,34 ₽ в месяц, наберёшь к 07.06.2027. Прогноз по плану, по факту посчитаю через 30 дней пополнений.',
  );
});

test('texts.md v1.4: подсказка ввода, пустое состояние, прогноз без префикса', () => {
  assert.equal(t('add.tapHint'), 'Нажми категорию, и операция сохранится');
  assert.equal(S['home.empty.text'], 'Нажми «Расход» или «Доход», введи сумму и выбери категорию. Запись сохранится сразу.');
  assert.equal(S['goals.forecast'], '{text}');
});

test('тексты прогноза из texts.md совпадают с S (включая точку в конце fc.byPlan)', () => {
  const md = readFileSync(new URL('../texts.md', import.meta.url), 'utf8');
  const ph = { сумма: 'sum', дата: 'date', название: 'name', процент: 'pct' };
  const remap = (s) => s
    .replace(/\{N\s*мес\.?\}\.?/g, '{n} мес.')
    .replace(/\{([^}]+)\}/g, (_, raw) => {
      const k = raw.trim();
      if (ph[k]) return '{' + ph[k] + '}';
      return '{' + k + '}';
    });
  const found = {};
  const rules = [
    ['fc.ok', /Успеваешь: (.+)$/m],
    ['fc.late', /Не успеваешь: (.+)$/m],
    ['fc.okNoDeadline', /Успеваешь, срока нет: (.+)$/m],
    ['fc.byPlan', /По плану[\s(][^\n]*?: (.+)$/m],
    ['fc.few', /Мало данных[\s(][^\n]*?: (.+)$/m],
    ['fc.stale', /Пополнений не было 2 месяца: (.+)$/m],
    ['fc.noDeadline', /Без срока: (.+)$/m],
    ['fc.overdue', /Срок прошёл: (.+)$/m],
  ];
  for (const [key, re] of rules) {
    const m = md.match(re);
    assert.ok(m, 'в texts.md нет строки для ' + key);
    found[key] = remap(m[1].trim());
    assert.equal(S[key], found[key], key);
  }
});

test('0.1.4: пункт меню цели — ключ goals.deleteMenu = «Удалить цель» (texts.md v1.5)', () => {
  assert.equal(S['goals.deleteMenu'], 'Удалить цель');
});

test('0.1.4: пункт меню «⋯» у цели берёт текст из t(\'goals.deleteMenu\'), без захардкоженной строки', () => {
  const src = readFileSync(new URL('../js/screens/goals.js', import.meta.url), 'utf8');
  const item = src.split('\n').find((l) => l.includes("'data-goal-del'"));
  assert.ok(item, 'в js/screens/goals.js нет пункта меню data-goal-del');
  assert.match(item, /t\('goals\.deleteMenu'\)/, 'пункт меню должен брать текст из ключа goals.deleteMenu');
  assert.doesNotMatch(src, /['"`]Удалить цель['"`]/, 'текст «Удалить цель» захардкожен в экране целей');
  // кнопка подтверждения в диалоге остаётся «Удалить» (texts.md: «Кнопки: Удалить · Отмена»)
  assert.match(src, /confirmDialog\(t\('goals\.confirmDelete'[^)]*\), t\('goals\.delete'\)/);
});
