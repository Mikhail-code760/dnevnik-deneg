// Регулярные платежи: список, «Оплачено» (создаёт расход), «Добавить в календарь» (.ics), форма.
import { state, put, del, uid } from '../store.js';
import { h, icon, confirmDialog, download, toast } from '../ui.js';
import { page, rerender } from '../shell.js';
import { t, plural } from '../strings.js';
import { today, dayMonth, parse, isIsoDate } from '../dates.js';
import { dueState } from '../recurring.js';
import { buildIcs, icsFileName } from '../ics.js';
import { LEN } from '../backup.js';
import { money, whenText, safe, amountField, sheet, field, errText, showErr, emptyState, payRecurring } from './common.js';

const freqText = (p) => p.freq === 'week' ? t('rec.freq.week') : p.freq === 'month' ? t('rec.freq.month', { day: parse(p.anchor)[2] + '-го' }) : t('rec.freq.year', { date: dayMonth(p.anchor) });

function statusText(p) {
  const d = dueState(p, today());
  if (d.state === 'overdue') return t('rec.overdue', { name: p.name, date: dayMonth(p.next) });
  if (d.days <= 1) return whenText(p.next);
  return t('rec.inDays', { n: d.days, days: plural(d.days, ['день', 'дня', 'дней']) }) + ' · ' + dayMonth(p.next);
}

export function addToCalendar(p) {
  try {
    download(icsFileName(p.name), 'text/calendar;charset=utf-8', buildIcs(p, { amountText: money(p.amount) }));
  } catch (e) {
    console.warn(e);
    toast(t('rec.icsFail'));
  }
}

export function recurringScreen() {
  const list = [...state.recurring].sort((a, b) => (a.next < b.next ? -1 : 1));
  const add = h('button', { class: 'btn pri', type: 'button', 'data-add-rec': true, onclick: () => recSheet(null) }, t('rec.add'));
  return page({ title: t('rec.title'), back: '#/settings' },
    h('p', { class: 't-small' }, t('rec.text')),
    list.length ? [add, list.map((p) => h('article', { class: 'card stack', 'data-rec-card': p.id },
      h('button', { class: 'item', type: 'button', onclick: () => recSheet(p) }, h('span', { class: 'grow' },
        h('span', {}, t('rec.row', { name: p.name, sum: money(p.amount), freq: freqText(p) })),
        h('span', { class: 't-small', 'data-rec-status': true }, statusText(p))), icon('next', 18)),
      h('div', { class: 'grid2' },
        h('button', { class: 'btn pri', type: 'button', 'data-paid': true, onclick: () => safe(() => payRecurring(p)) }, t('rec.paid')),
        h('button', { class: 'btn sec', type: 'button', 'data-ics': true, onclick: () => addToCalendar(p) }, icon('cal', 18), t('rec.ics'))),
      h('p', { class: 't-small' }, t('rec.icsHint'))))]
      : emptyState(t('rec.empty.title'), t('rec.empty.text'), add));
}

function recSheet(p) {
  return sheet(p ? t('rec.edit') : t('rec.add'), (close) => {
    const nameIn = h('input', { class: 'field', name: 'name', maxlength: LEN.recName, value: p?.name || '', placeholder: t('rec.form.nameHint'), autocomplete: 'off' });
    const nameErr = errText();
    const amt = amountField(t('rec.form.sum'), p?.amount);
    const cats = state.categories.filter((c) => c.kind === 'expense' && (!c.hidden || c.id === p?.categoryId));
    const sel = h('select', { class: 'field', name: 'cat' }, cats.map((c) => h('option', { value: c.id, selected: p ? c.id === p.categoryId : c.id === 'e-home' }, c.name)));
    const freq = h('select', { class: 'field', name: 'freq' }, ['month', 'week', 'year'].map((f) => h('option', { value: f, selected: (p?.freq || 'month') === f }, t('rec.opt.' + f))));
    const next = h('input', { class: 'field', type: 'date', name: 'next', value: p?.next || today(), min: '1970-01-01', max: '2200-12-31' });
    const rem = h('select', { class: 'field', name: 'remind' }, [0, 1, 3].map((r) => h('option', { value: r, selected: (p?.remindDays ?? 1) === r }, t('rec.rem.' + r))));
    const submit = async (e) => {
      e.preventDefault();
      const name = nameIn.value.trim();
      showErr(nameErr, name ? '' : t('cat.err.empty'));
      const v = amt.read();
      if (!isIsoDate(next.value)) next.value = today();
      if (!name || v === null) return;
      const changedDate = !p || p.next !== next.value || p.freq !== freq.value;
      const row = { id: p?.id || uid(), name: name.slice(0, LEN.recName), amount: v, categoryId: sel.value, freq: freq.value,
        anchor: changedDate ? next.value : p.anchor, next: next.value, remindDays: Number(rem.value), snoozedUntil: p && !changedDate ? p.snoozedUntil : null };
      if (await safe(() => put('recurring', row).then(() => true))) { close(true); rerender(); }
    };
    return h('form', { class: 'stack', onsubmit: submit, novalidate: true }, h('h2', { class: 't-h2' }, p ? t('rec.edit') : t('rec.add')),
      field(t('rec.form.name'), nameIn, nameErr), amt.el, field(t('rec.form.cat'), sel), field(t('rec.form.freq'), freq),
      field(t('rec.form.next'), next), field(t('rec.form.remind'), rem),
      h('button', { class: 'btn pri', type: 'submit', 'data-save-rec': true }, t('rec.save')),
      p ? h('button', { class: 'btn danger', type: 'button', onclick: async () => { if (await confirmDialog(t('rec.confirmDelete', { name: p.name }), t('rec.delete'), { danger: true })) { await safe(() => del('recurring', p.id)); close(true); rerender(); } } }, t('rec.delete')) : null);
  });
}
