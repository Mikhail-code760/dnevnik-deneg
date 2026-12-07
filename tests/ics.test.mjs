// Файл .ics для «Добавить в календарь»: RRULE, экранирование, перенос строк по RFC 5545.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildIcs, rruleFor, escapeText, icsFileName } from '../js/ics.js';

const p = (o) => ({ id: 'r1', name: 'Аренда', amount: 3_500_000, categoryId: 'rent', freq: 'month', anchor: '2026-12-07', next: '2026-12-07', remindDays: 1, ...o });
const NOW = new Date(Date.UTC(2026, 11, 7, 0, 0, 0));

test('RRULE: обычный день, конец месяца, неделя, год', () => {
  assert.equal(rruleFor(p({ anchor: '2026-01-15' })), 'FREQ=MONTHLY;BYMONTHDAY=15');
  assert.equal(rruleFor(p({ anchor: '2026-01-28' })), 'FREQ=MONTHLY;BYMONTHDAY=28');
  assert.equal(rruleFor(p({ anchor: '2026-01-29' })), 'FREQ=MONTHLY;BYMONTHDAY=28,29;BYSETPOS=-1');
  assert.equal(rruleFor(p({ anchor: '2026-01-30' })), 'FREQ=MONTHLY;BYMONTHDAY=28,29,30;BYSETPOS=-1');
  assert.equal(rruleFor(p({ anchor: '2026-01-31' })), 'FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1');
  assert.equal(rruleFor(p({ freq: 'week' })), 'FREQ=WEEKLY');
  assert.equal(rruleFor(p({ freq: 'year', anchor: '2026-03-15' })), 'FREQ=YEARLY;BYMONTH=3;BYMONTHDAY=15');
  assert.equal(rruleFor(p({ freq: 'year', anchor: '2024-02-29' })), 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYSETPOS=-1');
});
test('экранирование текста', () => {
  assert.equal(escapeText('a\\b;c,d\ne\r\nf'), 'a\\\\b\\;c\\,d\\ne\\nf');
  assert.equal(escapeText('x\u0000\u0007y'), 'xy');
});
test('собранный календарь', () => {
  const s = buildIcs(p({ next: '2026-12-31', anchor: '2026-01-31' }), { now: NOW, amountText: '35 000 ₽' });
  const lines = s.split('\r\n');
  assert.equal(lines[0], 'BEGIN:VCALENDAR');
  assert.equal(lines.at(-1), '');
  assert.equal(lines.at(-2), 'END:VCALENDAR');
  for (const l of ['VERSION:2.0', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', 'UID:r1@dengi.local', 'DTSTAMP:20261207T000000Z',
    'DTSTART;VALUE=DATE:20261231', 'DTEND;VALUE=DATE:20270101', 'RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1',
    'SUMMARY:Аренда · 35 000 ₽', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT15H', 'END:VALARM', 'END:VEVENT']) {
    assert.ok(lines.includes(l), 'нет строки ' + l);
  }
  assert.ok(!/\n(?<!\r\n)/.test(s.replace(/\r\n/g, '')), 'только CRLF');
});
test('напоминание: в день платежа 9:00, за 1 и за 3 дня', () => {
  assert.ok(buildIcs(p({ remindDays: 0 }), { now: NOW, amountText: '1 ₽' }).includes('\r\nTRIGGER:PT9H\r\n'));
  assert.ok(buildIcs(p({ remindDays: 3 }), { now: NOW, amountText: '1 ₽' }).includes('\r\nTRIGGER:-P2DT15H\r\n'));
});
test('инъекция через название не создаёт новых строк и событий', () => {
  const s = buildIcs(p({ name: 'X\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:hack' }), { now: NOW, amountText: '1 ₽' });
  assert.equal(s.split('\r\n').filter((l) => l === 'BEGIN:VEVENT').length, 1);
  assert.ok(s.includes('SUMMARY:X\\nEND:VEVENT\\nBEGIN:VEVENT\\nSUMMARY:hack · 1 ₽'));
});
test('длинные строки переносятся: не длиннее 75 байт, кириллица не рвётся', () => {
  const s = buildIcs(p({ name: 'Ж'.repeat(120) }), { now: NOW, amountText: '1 ₽' });
  for (const l of s.split('\r\n')) assert.ok(Buffer.byteLength(l, 'utf8') <= 75, l);
  const unfolded = s.replace(/\r\n /g, '');
  assert.ok(unfolded.includes('SUMMARY:' + 'Ж'.repeat(120) + ' · 1 ₽'));
});
test('безопасное имя файла', () => {
  assert.equal(icsFileName('Аренда/../x:y'), 'Аренда-x-y.ics');
  assert.equal(icsFileName(''), 'payment.ics');
});
