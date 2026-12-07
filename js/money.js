// Деньги — всегда целые копейки (Number.isSafeInteger). Ни одного умножения/деления дробей:
// «0,1 + 0,2» в копейках это 10 + 20 = 30, без ошибок float.
export const MAX_KOP = 10_000_000_000; // 100 000 000 ₽ — верхний предел одной суммы (защита от лишних нулей)

const SPACES = /[\s\u00a0\u202f\u2009]/g;
const SHAPE = /^(\d+)(?:[.,](\d*))?$/;

/** «1 234,56» → { ok:true, value:123456 } или { ok:false, error:'empty'|'format'|'decimals'|'zero'|'too-big' } */
export function parseMoney(input) {
  const s = String(input ?? '').replace(SPACES, '');
  if (!s) return { ok: false, error: 'empty' };
  const m = SHAPE.exec(s);
  if (!m) return { ok: false, error: 'format' };
  const [, int, frac = ''] = m;
  if (frac.length > 2) return { ok: false, error: 'decimals' };
  const intDigits = int.replace(/^0+(?=\d)/, '');
  if (intDigits.length > 9) return { ok: false, error: 'too-big' }; // > 999 999 999 ₽ — заведомо больше предела
  const value = Number(intDigits) * 100 + Number(frac.padEnd(2, '0')); // целые числа < 2^53 — точно
  if (value === 0) return { ok: false, error: 'zero' };
  if (value > MAX_KOP) return { ok: false, error: 'too-big' };
  return { ok: true, value };
}

let intFmt;
function groupInt(n) {
  // ru-RU по умолчанию не разделяет 4-значные числа (1234), а в текстах Копирайтера «1 200 ₽» — просим группировку всегда
  intFmt ||= new Intl.NumberFormat('ru-RU', { useGrouping: 'always', maximumFractionDigits: 0 });
  let out = intFmt.format(n);
  if (n >= 1000 && !/\D/.test(out)) out = out.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); // старый движок без 'always'
  return out.replace(/\u202f/g, '\u00a0');
}

/** 123456 → «1 234,56 ₽» (неразрывные пробелы). sign:true → «+»/«−» */
export function formatMoney(kop, { sign = false } = {}) {
  if (!Number.isSafeInteger(kop)) throw new TypeError('formatMoney: нужны целые копейки, получено ' + kop);
  const neg = kop < 0;
  const abs = neg ? -kop : kop;
  const rub = Math.trunc(abs / 100); // целочисленное деление
  const cents = abs % 100;
  const body = groupInt(rub) + (cents ? ',' + String(cents).padStart(2, '0') : '') + '\u00a0₽';
  if (neg) return '\u2212' + body;
  return sign && kop > 0 ? '+' + body : body;
}

/** Копейки → строка для поля ввода: 123450 → «1234,5» */
export function toInputString(kop) {
  if (!Number.isSafeInteger(kop) || kop <= 0) return '';
  const rub = Math.trunc(kop / 100), c = kop % 100;
  return String(rub) + (c ? ',' + String(c).padStart(2, '0').replace(/0$/, '') : '');
}
