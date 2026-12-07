// Общие куски экранов и действия, которые вызываются из нескольких мест.
import { commit, put, setSettings, snapshot, uid, nowIso, catById } from '../store.js';
import { h, icon, toast, download, sheet, field, errText, showErr } from '../ui.js';
import { t } from '../strings.js';
import { formatMoney, parseMoney, toInputString } from '../money.js';
import { today, addDays, dayMonth, formatDateRu, daysBetween } from '../dates.js';
import { markPaid } from '../recurring.js';
import { makeBackup, validateBackup } from '../backup.js';
import { rerender } from '../shell.js';

export const money = (k, o) => formatMoney(k, o);
export const catName = (id) => catById(id)?.name ?? '—';

/** «сегодня» / «завтра» / «10 декабря» */
export function whenText(date) {
  const d = daysBetween(today(), date);
  if (d === 0) return t('home.todayLower');
  if (d === 1) return t('home.tomorrow');
  return dayMonth(date);
}

export function txRow(tx) {
  const c = catById(tx.categoryId);
  const sign = tx.kind === 'income' ? tx.amount : -tx.amount;
  return h('a', { class: 'item', href: '#/tx/' + tx.id, 'data-tx': tx.id },
    h('span', { class: 'ico' }, icon(c?.icon || 'dots', 20)),
    h('span', { class: 'grow' }, h('span', { class: 'ellip', 'data-cat': true }, c?.name ?? '—'), tx.note ? h('span', { class: 't-small ellip' }, tx.note) : null),
    h('span', { class: 'sum ' + (tx.kind === 'income' ? 'income' : 'expense') }, money(sign, { sign: true })));
}

/** Операции, сгруппированные по дням: Сегодня · Вчера · дата */
export function txList(txs) {
  const sorted = [...txs].sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1));
  const out = [];
  let day = null;
  const td = today(), yd = addDays(td, -1);
  for (const tx of sorted) {
    if (tx.date !== day) {
      day = tx.date;
      out.push(h('h3', { class: 'day-h' }, day === td ? t('home.today') : day === yd ? t('home.yesterday') : formatDateRu(day)));
    }
    out.push(txRow(tx));
  }
  return h('div', { class: 'list', 'data-ops': true }, out);
}

/** Сохранить копию: сначала дата копии (она попадёт в файл), потом скачивание */
export async function exportBackup() {
  const d = today();
  await setSettings({ lastBackupAt: d, backupDismissedAt: null });
  const name = `dengi-backup-${d}.json`;
  const backup = makeBackup(snapshot(), nowIso());
  // самопроверка: копия должна открываться нашим же импортом (скачиваем в любом случае — данные важнее)
  const check = validateBackup(JSON.parse(JSON.stringify(backup)));
  if (!check.ok) console.warn('Копия не прошла самопроверку:', check.detail || check.error);
  download(name, 'application/json', JSON.stringify(backup));
  toast(t('backup.saved', { file: name }));
  rerender();
}

/** «Оплачено»: расход + следующая дата одной транзакцией, с «Отменить» */
export async function payRecurring(p) {
  const before = { ...p };
  const { tx, payment } = markPaid(p, today(), uid);
  const full = { ...tx, createdAt: nowIso() };
  await commit([{ store: 'txs', put: full }, { store: 'recurring', put: payment }]);
  toast(t('rec.paidDone', { sum: money(tx.amount), cat: catName(tx.categoryId) }), t('undo'), async () => {
    await commit([{ store: 'txs', del: full.id }, { store: 'recurring', put: before }]);
    rerender();
  });
  rerender();
}
export async function snoozeRecurring(p) {
  await put('recurring', { ...p, snoozedUntil: addDays(today(), 1) });
  rerender();
}

/** Поле суммы для форм (текстовое, цифровая клавиатура iPhone). Возвращает {el, input, err, read()} */
export function amountField(label, initial, { allowZero = false } = {}) {
  const input = h('input', { class: 'field num', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', maxlength: 16, placeholder: t('add.amountHint'), value: initial ? toInputString(initial) : '' });
  const err = errText();
  const read = () => {
    if (allowZero && !input.value.trim()) return 0;
    const r = parseMoney(input.value);
    if (!r.ok) {
      if (allowZero && r.error === 'zero') return 0;
      showErr(err, t('err.' + r.error)); input.classList.add('err'); return null;
    }
    showErr(err, ''); input.classList.remove('err');
    return r.value;
  };
  return { el: field(label, input, err), input, err, read };
}

export const emptyState = (title, text, btn) => h('div', { class: 'card center stack', 'data-empty': true }, h('h2', { class: 't-h2' }, title), h('p', { class: 'muted' }, text), btn || null);

/** Безопасная запись с понятной ошибкой (мало места и т.п.) */
export async function safe(fn) {
  try { return await fn(); } catch (e) {
    console.warn(e);
    toast(e && e.name === 'QuotaExceededError' ? t('sys.full') : t('sys.saveErr'), null, null, 6000);
    return undefined;
  }
}
export { sheet, field, errText, showErr };
