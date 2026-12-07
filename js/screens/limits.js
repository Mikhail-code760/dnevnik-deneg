// Лимиты на месяц по категориям расходов: 80% и 100%.
import { state, put, del, uid } from '../store.js';
import { h, confirmDialog } from '../ui.js';
import { page, rerender } from '../shell.js';
import { t } from '../strings.js';
import { today, monthKey } from '../dates.js';
import { monthLimits } from '../limits.js';
import { money, catName, safe, amountField, sheet, field, errText, showErr, emptyState } from './common.js';
import { bar, limitCaption } from './home.js';

export function limitsScreen() {
  const rows = monthLimits(state.limits, state.txs, monthKey(today()));
  const add = h('button', { class: 'btn pri', type: 'button', 'data-add-limit': true, onclick: () => limitSheet(null) }, t('limits.add'));
  return page({ title: t('limits.title'), back: '#/settings' },
    h('p', { class: 't-small' }, t('limits.text')),
    rows.length ? [add, h('div', { class: 'card list' }, rows.map((l) => h('button', { class: 'item', type: 'button', 'data-limit': l.categoryId, onclick: () => limitSheet(state.limits.find((x) => x.id === l.id)) },
      h('span', { class: 'grow' }, h('span', { class: 'ellip' }, l.level === 'over'
        ? t('limits.rowOver', { cat: catName(l.categoryId), spent: money(l.spent), limit: money(l.limit), over: money(l.over) })
        : t('limits.row', { cat: catName(l.categoryId), spent: money(l.spent), limit: money(l.limit), left: money(l.left) })), bar(l.percent, l.level), limitCaption(l))))),
      h('p', { class: 't-small' }, t('limits.newMonth'))]
      : emptyState(t('limits.empty.title'), t('limits.empty.text'), add));
}

function limitSheet(lim) {
  return sheet(t('limits.new'), (close) => {
    const taken = new Set(state.limits.map((l) => l.categoryId));
    const cats = state.categories.filter((c) => c.kind === 'expense' && (!c.hidden || c.id === lim?.categoryId) && (!taken.has(c.id) || c.id === lim?.categoryId));
    const sel = h('select', { class: 'field', name: 'cat', disabled: !!lim }, cats.map((c) => h('option', { value: c.id, selected: c.id === lim?.categoryId }, c.name)));
    const selErr = errText();
    const amt = amountField(t('limits.field.sum'), lim?.amount);
    const submit = async (e) => {
      e.preventDefault();
      const v = amt.read();
      if (v === null) return;
      if (!lim && state.limits.some((l) => l.categoryId === sel.value)) { showErr(selErr, t('limits.err.dup')); return; }
      if (await safe(() => put('limits', { id: lim?.id || uid(), categoryId: lim?.categoryId || sel.value, amount: v }).then(() => true))) { close(true); rerender(); }
    };
    return h('form', { class: 'stack', onsubmit: submit, novalidate: true }, h('h2', { class: 't-h2' }, t('limits.new')),
      field(t('limits.field.cat'), sel, selErr), amt.el, h('button', { class: 'btn pri', type: 'submit' }, t('limits.save')),
      lim ? h('button', { class: 'btn danger', type: 'button', onclick: async () => { if (await confirmDialog(t('limits.delete') + '?', t('limits.delete'), { danger: true })) { await safe(() => del('limits', lim.id)); close(true); rerender(); } } }, t('limits.delete')) : null);
  });
}
