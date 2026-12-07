// Файл календаря (RFC 5545) для «Добавить в календарь»: календарь iPhone сам напомнит, даже если приложение закрыто.
import { addDays, parse } from './dates.js';

export function escapeText(s) {
  return String(s)
    .replace(/\r\n|\r/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
    .replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/** Конец месяца: BYMONTHDAY=28,29,30,31;BYSETPOS=-1 — «последний из этих дней, что есть в месяце» = прижатие 31 → 30/28 */
export function rruleFor(p) {
  const [, m, d] = parse(p.anchor);
  const day = d <= 28 ? String(d) : [28, 29, 30, 31].filter((x) => x <= d).join(',') + ';BYSETPOS=-1';
  if (p.freq === 'week') return 'FREQ=WEEKLY';
  if (p.freq === 'month') return 'FREQ=MONTHLY;BYMONTHDAY=' + day;
  if (p.freq === 'year') return `FREQ=YEARLY;BYMONTH=${m};BYMONTHDAY=` + day;
  throw new RangeError('freq: ' + p.freq);
}

const TRIGGER = { 0: 'PT9H', 1: '-PT15H', 3: '-P2DT15H' }; // в 9:00 в день платежа / за 1 день / за 3 дня

/** Перенос строк длиннее 75 байт (UTF-8), не разрывая символы */
function fold(line) {
  const enc = new TextEncoder();
  const out = [];
  let cur = '', bytes = 0, limit = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > limit) { out.push(cur); cur = ' '; bytes = 1; limit = 75; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join('\r\n');
}

const ymd = (s) => s.replace(/-/g, '');
const stamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function buildIcs(p, { now = new Date(), amountText }) {
  const summary = escapeText(`${p.name} · ${amountText}`);
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Dengi PWA//RU', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${String(p.id).replace(/[^A-Za-z0-9-]/g, '')}@dengi.local`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART;VALUE=DATE:${ymd(p.next)}`,
    `DTEND;VALUE=DATE:${ymd(addDays(p.next, 1))}`,
    `RRULE:${rruleFor({ ...p, anchor: p.anchor })}`,
    `SUMMARY:${summary}`,
    'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${summary}`, `TRIGGER:${TRIGGER[p.remindDays] ?? TRIGGER[0]}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

export function icsFileName(name) {
  const base = String(name).normalize('NFC').replace(/[^\p{L}\p{N} _-]+/gu, '-').replace(/\s+/g, ' ').replace(/^[-\s]+|[-\s]+$/g, '').slice(0, 40);
  return (base || 'payment') + '.ics';
}
