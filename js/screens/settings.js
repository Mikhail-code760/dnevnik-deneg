// Настройки, резервная копия (экспорт/импорт JSON), о приложении.
import { state, setSettings, replaceData, wipe } from '../store.js';
import { h, icon, toast, confirmDialog } from '../ui.js';
import { page, go, rerender } from '../shell.js';
import { t, plural, APP_NAME, APP_VERSION } from '../strings.js';
import { formatDateRu } from '../dates.js';
import { parseBackupText, MAX_FILE_BYTES } from '../backup.js';
import { needsStorageWarning, lastBackupLabel } from '../storage.js';
import { money, safe, amountField, sheet, exportBackup, errText, showErr } from './common.js';

const link = (href, label, ic, extra) => h('a', { class: 'item', href }, h('span', { class: 'ico' }, icon(ic, 20)), h('span', { class: 'grow' }, label, extra ? h('span', { class: 't-small' }, extra) : null), icon('next', 18));

export function settingsScreen() {
  const startBtn = h('button', { class: 'item', type: 'button', 'data-start': true, onclick: startSheet },
    h('span', { class: 'ico' }, icon('wallet', 20)), h('span', { class: 'grow' }, t('set.start'), h('span', { class: 't-small' }, money(state.settings.startBalance))), icon('next', 18));
  const lb = lastBackupLabel(state.settings.lastBackupAt);
  return page({ title: t('set.title'), tab: 'settings' },
    h('nav', { class: 'card list' },
      link('#/categories', t('set.categories'), 'dots'), link('#/limits', t('set.limits'), 'chart'), link('#/recurring', t('set.recurring'), 'repeat'),
      link('#/backup', t('set.backup'), 'shield', t(lb.key, lb.vars)), startBtn, link('#/about', t('set.about'), 'info')),
    h('button', { class: 'btn danger', type: 'button', 'data-wipe': true, onclick: async () => {
      if (!(await confirmDialog(t('wipe.confirm'), t('wipe.btn'), { danger: true }))) return;
      await safe(wipe);
      go('#/');
    } }, t('wipe')));
}

function startSheet() {
  return sheet(t('set.start'), (close) => {
    const amt = amountField(t('start.field'), state.settings.startBalance, { allowZero: true });
    return h('form', { class: 'stack', novalidate: true, onsubmit: async (e) => {
      e.preventDefault();
      const v = amt.read();
      if (v === null) return;
      await safe(() => setSettings({ startBalance: v }));
      close(true); rerender();
    } }, h('h2', { class: 't-h2' }, t('start.title')), h('p', { class: 't-small' }, t('start.text')), amt.el, h('button', { class: 'btn pri', type: 'submit' }, t('start.save')));
  });
}

export function backupScreen() {
  const lb = lastBackupLabel(state.settings.lastBackupAt);
  const err = errText('restore-err');
  const file = h('input', { type: 'file', accept: '.json,application/json', class: 'sr', 'data-file': true, 'aria-label': t('backup.restore') });
  file.addEventListener('change', async () => {
    const f = file.files && file.files[0];
    file.value = '';
    if (!f) return;
    showErr(err, '');
    if (f.size > MAX_FILE_BYTES) { showErr(err, t('backup.err.too-big')); return; }
    let text;
    try { text = await f.text(); } catch { showErr(err, t('backup.err.corrupt')); return; }
    const r = parseBackupText(text);
    if (!r.ok) { showErr(err, t('backup.err.' + r.error)); return; }
    const from = formatDateRu(r.exportedAt.slice(0, 10));
    if (!(await confirmDialog(t('backup.confirm', { date: from }), t('backup.restoreBtn'), { danger: true }))) return;
    const ok = await safe(() => replaceData(r.data).then(() => true));
    if (!ok) return;
    const n = r.data.txs.length, m = r.data.goals.length;
    toast(t('backup.restored', { n: `${n} ${plural(n, ['операция', 'операции', 'операций'])}`, m: `${m} ${plural(m, ['цель', 'цели', 'целей'])}` }), null, null, 5000);
    rerender();
  });
  const st = state.device.persist;
  return page({ title: t('backup.title'), back: '#/settings' },
    h('p', { class: 't-body' }, t('backup.text')),
    h('div', { class: 'banner ' + (needsStorageWarning(st) ? 'danger' : 'info'), 'data-storage': st }, h('p', {}, needsStorageWarning(st) ? t('storage.warn') : t('storage.ok'))),
    h('p', { class: 'card', 'data-last-backup': true }, t(lb.key, lb.vars)),
    h('button', { class: 'btn pri', type: 'button', 'data-export': true, onclick: () => safe(exportBackup) }, t('backup.save')),
    h('button', { class: 'btn sec', type: 'button', 'data-import': true, onclick: () => file.click() }, t('backup.restore')),
    file, err);
}

export function aboutScreen() {
  return page({ title: t('about.title'), back: '#/settings' }, h('p', { class: 'card t-body' }, t('about.text', { name: APP_NAME, version: APP_VERSION })));
}
