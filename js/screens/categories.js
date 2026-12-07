// Категории: добавить, переименовать, сменить иконку, скрыть; удалить — только с переносом операций (или скрыть вместо удаления).
import { state, put, uid, deleteCategoryMoving } from '../store.js';
import { h, icon, confirmDialog } from '../ui.js';
import { page, rerender } from '../shell.js';
import { t, plural } from '../strings.js';
import { validateCategoryName, opsCount, ICONS, NAME_MAX } from '../categories.js';
import { safe, sheet, field, errText, showErr } from './common.js';

let tab = 'expense';
const other = (kind) => state.categories.find((c) => c.kind === kind && c.system);

export function categoriesScreen() {
  const list = state.categories.filter((c) => c.kind === tab).sort((a, b) => a.order - b.order);
  return page({ title: t('cat.title'), back: '#/settings' },
    h('div', { class: 'seg', role: 'group' }, ['expense', 'income'].map((k) => h('button', { type: 'button', 'aria-pressed': String(k === tab), onclick: () => { tab = k; rerender(); } }, t('cat.tab.' + k)))),
    h('button', { class: 'btn pri', type: 'button', 'data-add-cat': true, onclick: () => editSheet(null) }, t('cat.add')),
    h('div', { class: 'card list' }, list.map((c) => h('button', { class: 'item', type: 'button', 'data-cat-row': c.id, onclick: () => editSheet(c) },
      h('span', { class: 'ico' }, icon(c.icon, 20)),
      h('span', { class: 'grow' }, h('span', { class: 'ellip' }, c.name), h('span', { class: 't-small' }, c.hidden ? t('cat.hidden') : t('cat.rowHint'))),
      icon('next', 18)))));
}

function editSheet(cat) {
  const kind = cat ? cat.kind : tab;
  return sheet(cat ? t('cat.edit') : t('cat.new'), (close) => {
    let ic = cat ? cat.icon : 'dots';
    const nameIn = h('input', { class: 'field', name: 'name', maxlength: NAME_MAX + 10, value: cat ? cat.name : '', placeholder: t('cat.nameHint'), autocomplete: 'off' });
    const err = errText();
    const icons = h('div', { class: 'chips', role: 'group', 'aria-label': t('cat.icon') }, ICONS.map((x) => h('button', { type: 'button', class: 'chip', 'aria-label': x, 'aria-pressed': String(x === ic), onclick: (e) => {
      ic = x; icons.querySelectorAll('.chip').forEach((b) => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
    } }, icon(x, 20))));
    const submit = async (e) => {
      e.preventDefault();
      const v = validateCategoryName(nameIn.value, state.categories, kind, cat?.id);
      if (v) { showErr(err, t('cat.err.' + v, { name: nameIn.value.trim() })); return; }
      const row = cat ? { ...cat, name: nameIn.value.trim(), icon: ic }
        : { id: uid(), kind, name: nameIn.value.trim(), icon: ic, hidden: false, system: false, order: Math.max(0, ...state.categories.filter((c) => c.kind === kind).map((c) => c.order)) + 1 };
      if (await safe(() => put('categories', row).then(() => true))) { close(true); rerender(); }
    };
    const extra = [];
    if (cat && !cat.system) {
      extra.push(h('button', { class: 'btn sec', type: 'button', 'data-hide': true, onclick: () => safe(async () => { await put('categories', { ...cat, hidden: !cat.hidden }); close(true); rerender(); }) }, cat.hidden ? t('cat.show') : t('cat.hide')));
      extra.push(h('button', { class: 'btn danger', type: 'button', 'data-del-cat': true, onclick: () => { close(true); deleteFlow(cat); } }, t('cat.del')));
    } else if (cat && cat.system) extra.push(h('p', { class: 't-small' }, t('cat.otherLocked')));
    return h('form', { class: 'stack', onsubmit: submit, novalidate: true }, h('h2', { class: 't-h2' }, cat ? t('cat.edit') : t('cat.new')),
      field(t('cat.name'), nameIn, err), h('span', { class: 'lbl' }, t('cat.icon')), icons,
      h('button', { class: 'btn pri', type: 'submit' }, t('cat.save')), extra);
  });
}

async function deleteFlow(cat) {
  const n = opsCount(state.txs, cat.id);
  if (n === 0) {
    if (await confirmDialog(t('cat.delEmpty', { name: cat.name }), t('cat.del'), { danger: true })) {
      await safe(() => deleteCategoryMoving(cat.id, other(cat.kind).id)); // платежи и лимит (если были) — в «Другое»
      rerender();
    }
    return;
  }
  await sheet(t('cat.del'), (close) => {
    const targets = state.categories.filter((c) => c.kind === cat.kind && c.id !== cat.id);
    const sel = h('select', { class: 'field', 'data-move-to': true }, targets.map((c) => h('option', { value: c.id, selected: c.system }, c.name)));
    return h('div', { class: 'stack' },
      h('p', { class: 't-body' }, t('cat.delWithOps', { name: cat.name, n: `${n} ${plural(n, ['операция', 'операции', 'операций'])}` })), sel,
      h('button', { class: 'btn danger', type: 'button', 'data-move-delete': true, onclick: () => safe(async () => { await deleteCategoryMoving(cat.id, sel.value); close(true); rerender(); }) }, t('cat.moveDelete')),
      h('p', { class: 't-small' }, t('cat.hideHint')),
      cat.hidden ? null : h('button', { class: 'btn sec', type: 'button', onclick: () => safe(async () => { await put('categories', { ...cat, hidden: true }); close(true); rerender(); }) }, t('cat.hide')),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => close(false) }, t('cancel')));
  });
}
