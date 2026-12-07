// Даты — строки 'YYYY-MM-DD' в местном календаре. Арифметика через UTC, чтобы переход на летнее время не сдвигал дни.
const RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (n, w = 2) => String(n).padStart(w, '0');

export function parse(iso) {
  const m = RE.exec(iso);
  if (!m) throw new RangeError('Неверная дата: ' + iso);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}
export const iso = (y, m, d) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
export const lastDayOfMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function isIsoDate(s) {
  if (typeof s !== 'string' || !RE.test(s)) return false;
  const [y, m, d] = parse(s);
  return y >= 1970 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= lastDayOfMonth(y, m);
}
const toUtc = (s) => { const [y, m, d] = parse(s); return Date.UTC(y, m - 1, d); };
const fromUtc = (t) => { const x = new Date(t); return iso(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate()); };

export const addDays = (s, n) => fromUtc(toUtc(s) + n * 86_400_000);
export const daysBetween = (a, b) => Math.round((toUtc(b) - toUtc(a)) / 86_400_000);

/** Сдвиг на n месяцев; если такого числа нет (31 → февраль), берём последний день месяца. day — «якорный» день, по умолчанию из s. */
export function addMonthsClamped(s, n, day) {
  const [y, m, d] = parse(s);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12), nm = (total % 12) + 1;
  return iso(ny, nm, Math.min(day ?? d, lastDayOfMonth(ny, nm)));
}

/** Сколько полных месяцев от a до b (a ≤ b), по календарю с прижатием к концу месяца */
export function fullMonthsBetween(a, b) {
  const [ya, ma] = parse(a), [yb, mb] = parse(b);
  let n = (yb - ya) * 12 + (mb - ma);
  while (n > 0 && addMonthsClamped(a, n) > b) n--;
  return Math.max(0, n);
}

export const monthKey = (s) => s.slice(0, 7);
export function shiftMonth(key, n) {
  const [y, m] = key.split('-').map(Number);
  const t = y * 12 + (m - 1) + n;
  return `${pad(Math.floor(t / 12), 4)}-${pad((t % 12) + 1)}`;
}
export const formatDateRu = (s) => { const [y, m, d] = parse(s); return `${pad(d)}.${pad(m)}.${y}`; };

/** Сегодня по часам телефона */
export function today(now = new Date()) { return iso(now.getFullYear(), now.getMonth() + 1, now.getDate()); }

const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTHS_PREP = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const monthName = (key) => cap(MONTHS[Number(key.slice(5, 7)) - 1]);
export const monthNameYear = (key) => `${monthName(key)} ${key.slice(0, 4)}`;
export const monthPrep = (key) => MONTHS_PREP[Number(key.slice(5, 7)) - 1];
export const monthShort = (key) => MONTHS[Number(key.slice(5, 7)) - 1].slice(0, 3);
export const dayMonth = (s) => { const [, m, d] = parse(s); return `${d} ${MONTHS_GEN[m - 1]}`; };
