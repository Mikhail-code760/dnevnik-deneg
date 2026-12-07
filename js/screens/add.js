// Ввод операции в 3 тапа: «Расход»/«Доход» → сумма → нажатие категории сразу сохраняет. «Сохранить» только если раскрыты дата и комментарий (тогда категория лишь выбирается).
import { state, put, del, uid, nowIso, catById } from '../store.js';
import { h, icon, toast, confirmDialog } from '../ui.js';
import { page, go } from '../shell.js';
import { t } from '../strings.js';
import { parseMoney, formatMoney } from '../money.js';
import { today, isIsoDate } from '../dates.js';
import { orderByRecent } from '../categories.js';
import { watchCatLabels } from '../cat-label.js';
import { safe, amountField, errText, showErr, field } from './common.js';

const NOTE_MAX = 200;

/** Показ набранной строки: «1234,5» → «1 234,5 ₽» (как пользователь набирает, без округления) */
function display(str) {
  if (!str) return '';
  const [i, f] = str.split(',');
  const grouped = i.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  return grouped + (f !== undefined ? ',' + f : '') + '\u00a0₽';
}

export function addScreen(kind) {
  let str = '';
  let catId = null;
  const cats = orderByRecent(state.categories, state.txs, kind); // последние использованные сверху; выбор = сохранение

  const amount = h('div', { class: 'amount ph', 'data-amount': true, 'aria-live': 'polite' }, t('add.amountHint'));
  const amountErr = errText('amount-err');
  const catErr = errText('cat-err');
  const dateIn = h('input', { class: 'field', type: 'date', name: 'date', value: today(), max: today(), min: '1970-01-01' });
  const noteIn = h('input', { class: 'field', name: 'note', maxlength: NOTE_MAX, placeholder: t('add.noteHint'), autocomplete: 'off' });
  const dateErr = errText();

  const update = () => {
    amount.textContent = str ? display(str) : t('add.amountHint');
    amount.classList.toggle('ph', !str);
    const r = parseMoney(str);
    showErr(amountErr, !r.ok && (r.error === 'decimals' || r.error === 'too-big') ? t('err.' + r.error) : '');
  };
  const press = (k) => {
    if (k === 'del') str = str.slice(0, -1);
    else if (k === ',') { if (!str.includes(',')) str = (str || '0') + ','; }
    else if (str.length < 13) str = str === '0' ? k : str + k;
    update();
  };
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', 'del'].map((k) =>
    h('button', { type: 'button', 'data-key': k, 'aria-label': k === 'del' ? t('add.backspace') : k, onclick: () => press(k) }, k === 'del' ? icon('del', 26) : k));

  const extra = h('details', { 'data-more': true }, h('summary', {}, t('add.more')), h('div', { class: 'stack' }, field(t('add.date'), dateIn, dateErr), field(t('add.note'), noteIn)));
  const hint = h('p', { class: 'tap-hint', 'data-tap-hint': true }, t('add.tapHint'));
  const saveBtn = h('button', { class: 'btn pri big', type: 'button', 'data-save': true, onclick: () => save() }, t('add.save'));
  const saveBar = h('div', { class: 'save-bar' }, saveBtn);
  const syncSave = () => { saveBar.hidden = !extra.open; };
  extra.addEventListener('toggle', syncSave);
  syncSave();

  const grid = h('div', { class: 'cats', role: 'group', 'aria-label': t('add.category') }, cats.map((c) =>
    h('button', { type: 'button', class: 'cat', 'data-catid': c.id, 'aria-pressed': 'false', onclick: () => {
      catId = c.id;
      grid.querySelectorAll('.cat').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.catid === catId)));
      showErr(catErr, '');
      if (!extra.open) save();
    } }, icon(c.icon), h('span', {}, c.name))));
  watchCatLabels(grid);

  const save = async () => {
    const r = parseMoney(str);
    if (!r.ok) { showErr(amountErr, t('err.' + r.error)); return; }
    if (!catId || !catById(catId)) { showErr(catErr, t('err.category')); return; }
    if (!isIsoDate(dateIn.value) || dateIn.value > today()) { showErr(dateErr, t('err.future')); return; }
    const tx = { id: uid(), kind, amount: r.value, categoryId: catId, date: dateIn.value, note: noteIn.value.trim().slice(0, NOTE_MAX), createdAt: nowIso(), recurringId: null };
    const ok = await safe(() => put('txs', tx).then(() => true));
    if (!ok) return;
    go('#/');
    toast(t(kind === 'income' ? 'add.saved.income' : 'add.saved.expense'), t('undo'), () => safe(async () => { await del('txs', tx.id); go('#/'); }));
  };

  // физическая клавиатура (компьютер, Bluetooth)
  const onKey = (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (/^\d$/.test(e.key)) press(e.key);
    else if (e.key === ',' || e.key === '.') press(',');
    else if (e.key === 'Backspace') press('del');
    else if (e.key === 'Enter') save();
    else return;
    e.preventDefault();
  };
  document.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', () => document.removeEventListener('keydown', onKey), { once: true });

  const seg = h('div', { class: 'seg', role: 'group' },
    ['expense', 'income'].map((k) => h('button', { type: 'button', 'aria-pressed': String(k === kind), onclick: () => k !== kind && location.replace('#/add/' + k) }, t('add.kind.' + k))));

  return page({ title: t('add.title.' + kind), back: '#/' },
    seg, amount, amountErr,
    h('div', { class: 'keypad' }, keys),
    h('span', { class: 'lbl' }, t('add.category')), hint, grid, catErr, extra,
    h('a', { class: 'btn ghost', href: '#/' }, t('add.cancel')),
    saveBar);
}

/** Редактирование операции */
export function txScreen(id) {
  const tx = state.txs.find((x) => x.id === id);
  if (!tx) { go('#/'); return []; }
  const amt = amountField(t('goals.dep.field'), tx.amount);
  const cats = state.categories.filter((c) => c.kind === tx.kind && (!c.hidden || c.id === tx.categoryId));
  const sel = h('select', { class: 'field', name: 'cat' }, cats.map((c) => h('option', { value: c.id, selected: c.id === tx.categoryId }, c.name)));
  const dateIn = h('input', { class: 'field', type: 'date', value: tx.date, max: today(), min: '1970-01-01' });
  const dateErr = errText();
  const noteIn = h('input', { class: 'field', maxlength: NOTE_MAX, value: tx.note, placeholder: t('add.noteHint') });
  const save = async (e) => {
    e.preventDefault();
    const v = amt.read();
    if (v === null) return;
    if (!isIsoDate(dateIn.value) || dateIn.value > today()) { showErr(dateErr, t('err.future')); return; }
    if (await safe(() => put('txs', { ...tx, amount: v, categoryId: sel.value, date: dateIn.value, note: noteIn.value.trim().slice(0, NOTE_MAX) }).then(() => true))) go('#/');
  };
  const remove = async () => {
    if (!(await confirmDialog(t('tx.confirmDelete'), t('tx.delete'), { danger: true }))) return;
    if (!(await safe(() => del('txs', tx.id).then(() => true)))) return;
    go('#/');
    toast(t('tx.deleted'), t('undo'), () => safe(async () => { await put('txs', tx); go('#/'); }));
  };
  return page({ title: t('tx.title'), back: '#/' },
    h('form', { class: 'stack', onsubmit: save, novalidate: true },
      h('p', { class: 't-small' }, t('add.kind.' + tx.kind) + ' · ' + formatMoney(tx.amount)),
      amt.el, field(t('add.category'), sel), field(t('add.date'), dateIn, dateErr), field(t('add.note'), noteIn),
      h('button', { class: 'btn pri', type: 'submit' }, t('tx.save')),
      h('button', { class: 'btn danger', type: 'button', onclick: remove, 'data-delete': true }, t('tx.delete'))));
}
