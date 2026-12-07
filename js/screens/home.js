// Главная: плашки (хранилище, копия, платежи, лимиты), остаток месяца, быстрый ввод, лимиты, цели, ближайшие платежи, операции.
import { state, setSettings, hasData } from '../store.js';
import { h } from '../ui.js';
import { page, rerender } from '../shell.js';
import { t } from '../strings.js';
import { today, monthKey, monthName, formatDateRu, dayMonth } from '../dates.js';
import { monthTotals, freeBalance } from '../report.js';
import { monthLimits, warningsToShow, markShown } from '../limits.js';
import { goalSaved } from '../goals.js';
import { bannerItems, dueState, upcomingCount } from '../recurring.js';
import { needsStorageWarning, backupReminderDue, lastBackupLabel } from '../storage.js';
import { money, catName, whenText, txList, exportBackup, payRecurring, snoozeRecurring, emptyState, safe } from './common.js';

const btn = (cls, text, onclick, data) => h('button', { class: 'btn ' + cls, type: 'button', onclick, ...(data || {}) }, text);

function banners() {
  const out = [];
  const td = today(), month = monthKey(td);
  // 1+2) хранилище не постоянное и/или пора сделать копию (раз в 30 дней). Если оба — одна общая плашка.
  const storageWarn = needsStorageWarning(state.device.persist);
  const backupDue = backupReminderDue({ hasData: hasData(), lastBackupAt: state.settings.lastBackupAt, dismissedAt: state.settings.backupDismissedAt, today: td });
  if (storageWarn || backupDue) {
    const last = state.settings.lastBackupAt;
    const lines = [];
    if (storageWarn) lines.push(h('p', { 'data-storage-text': true }, t('storage.warn')));
    if (backupDue) lines.push(h('p', { 'data-backup-text': true }, last ? t('backup.remind', { date: formatDateRu(last) }) : t('backup.remindNever')));
    else if (storageWarn) { const lb = lastBackupLabel(last); lines.push(h('p', { class: 't-small' }, t(lb.key, lb.vars))); }
    out.push(h('div', { class: 'banner ' + (storageWarn ? 'danger' : 'info'), 'data-banner': storageWarn ? 'storage' : 'backup', 'data-backup-due': backupDue ? '1' : null, role: 'status' }, lines,
      h('div', { class: 'acts' }, btn('pri', t('backup.save'), () => safe(exportBackup), { 'data-banner-save': true }),
        backupDue ? btn('sec', t('backup.later'), () => safe(async () => { await setSettings({ backupDismissedAt: td }); rerender(); }), { 'data-later': true }) : null)));
  }
  // 3) регулярные платежи: сегодня, просрочено, «за N дней»
  for (const it of bannerItems(state.recurring, td)) {
    const p = it.p;
    const text = it.state === 'overdue' ? t('rec.overdue', { name: p.name, date: dayMonth(p.next) }) : t('rec.banner.text', { name: p.name, sum: money(p.amount), when: whenText(p.next) });
    out.push(h('div', { class: 'banner', 'data-banner': 'recurring', 'data-rec': p.id },
      it.state === 'overdue' ? null : h('b', {}, t('rec.banner.title')), h('p', {}, text),
      h('div', { class: 'acts' }, btn('pri', t('rec.paid'), () => safe(() => payRecurring(p)), { 'data-paid': true }),
        btn('sec', t('rec.snooze'), () => safe(() => snoozeRecurring(p)), { 'data-snooze': true }))));
  }
  // 4) лимиты: 80% / 100% / сверх — один раз на уровень за месяц
  for (const w of warningsToShow(monthLimits(state.limits, state.txs, month), state.settings.limitWarnShown, month)) {
    const cat = catName(w.categoryId);
    const text = w.level === 'warn' ? t('limits.warn80', { cat, sum: money(w.left) }) : w.level === 'full' ? t('limits.warn100', { cat }) : t('limits.warnOver', { cat, sum: money(w.over) });
    out.push(h('div', { class: 'banner', 'data-banner': 'limit', 'data-level': w.level }, h('p', {}, text),
      h('div', { class: 'acts' }, btn('sec', t('ok'), () => safe(async () => {
        await setSettings({ limitWarnShown: markShown(state.settings.limitWarnShown, month, w.categoryId, w.level) });
        rerender();
      })))));
  }
  return out;
}

export function homeScreen() {
  const td = today(), month = monthKey(td);
  const { income, expense } = monthTotals(state.txs, month);
  const bal = income - expense;
  const free = freeBalance(state.settings.startBalance, state.txs, state.moves);

  const hero = h('section', { class: 'hero', 'aria-label': t('home.balance') },
    h('span', { class: 't-small' }, t('home.balance')),
    h('div', { class: 't-display ' + (bal < 0 ? 'neg' : ''), 'data-balance': true }, money(bal)),
    h('div', { class: 't-small', 'data-incexp': true }, t('home.incExp', { inc: money(income), exp: money(expense) })),
    h('div', { class: 't-small', 'data-free': true, title: t('home.freeHint') }, t('home.free', { sum: money(free) })));

  const quick = h('div', { class: 'quick' },
    h('a', { class: 'btn pri', href: '#/add/expense', 'aria-label': t('home.expense.aria'), 'data-add': 'expense' }, '− ' + t('home.expense')),
    h('a', { class: 'btn inc', href: '#/add/income', 'aria-label': t('home.income.aria'), 'data-add': 'income' }, '+ ' + t('home.income')));

  const blocks = [];
  const lim = monthLimits(state.limits, state.txs, month);
  if (lim.length) {
    blocks.push(h('section', { class: 'card', 'data-home-limits': true }, h('div', { class: 'section-h' }, h('h2', { class: 't-h2' }, t('home.limits')), h('a', { class: 'link', href: '#/limits' }, t('home.allLimits'))),
      lim.slice(0, 4).map((l) => h('div', { class: 'stack', 'data-home-limit': l.categoryId },
        h('div', { class: 'kv' }, h('span', { class: 'ellip' }, t('home.limitRow', { cat: catName(l.categoryId), spent: money(l.spent), limit: money(l.limit) }))),
        bar(l.percent, l.level),
        limitCaption(l)))));
  }
  const goals = state.goals.filter((g) => !g.archived);
  if (goals.length) {
    blocks.push(h('section', { class: 'card', 'data-home-goals': true }, h('div', { class: 'section-h' }, h('h2', { class: 't-h2' }, t('home.goals')), h('a', { class: 'link', href: '#/goals' }, t('home.allGoals'))),
      goals.slice(0, 3).map((g) => { const sv = goalSaved(g, state.moves); return h('div', { class: 'stack' }, h('div', { class: 'kv' }, h('span', { class: 'ellip' }, t('home.goalRow', { name: g.name, saved: money(sv), target: money(g.target) }))), bar(Math.floor((Math.max(0, sv) * 100) / g.target), 'goal')); })));
  }
  const soon = state.recurring.filter((p) => dueState(p, td).days <= 7).sort((a, b) => (a.next < b.next ? -1 : 1));
  if (soon.length) {
    blocks.push(h('section', { class: 'card', 'data-home-soon': true }, h('div', { class: 'section-h' }, h('h2', { class: 't-h2' }, t('home.soon')), h('span', { class: 't-small', 'data-soon-count': true }, t('home.soonCount', { n: upcomingCount(state.recurring, td) }))),
      soon.map((p) => h('a', { class: 'item', href: '#/recurring' }, h('span', { class: 'grow ellip' }, t('home.soonRow', { name: p.name, sum: money(p.amount), when: whenText(p.next) }))))));
  }
  const recent = [...state.txs].sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1)).slice(0, 15);
  const ops = state.txs.length
    ? h('section', { class: 'card' }, h('div', { class: 'section-h' }, h('h2', { class: 't-h2' }, t('home.recent')), h('a', { class: 'link', href: '#/ops' }, t('home.all'))), txList(recent))
    : emptyState(t('home.empty.title'), t('home.empty.text'));

  return page({ title: monthName(month), tab: 'home' }, hero, quick, banners(), blocks, ops);
}

export function limitCaption(l) {
  if (l.level === 'ok') return null;
  const cat = catName(l.categoryId);
  const text = l.level === 'warn' ? t('limits.warn80', { cat, sum: money(l.left) })
    : l.level === 'full' ? t('limits.warn100', { cat })
    : t('limits.warnOver', { cat, sum: money(l.over) });
  const danger = l.level === 'full' || l.level === 'over';
  return h('p', { class: 'lim-msg' + (danger ? ' d' : ''), 'data-limit-label': l.level }, text);
}

export function bar(percent, level) {
  const i = h('i');
  i.style.width = Math.min(100, Math.max(0, percent)) + '%'; // CSSOM — разрешено CSP (не инлайн-атрибут)
  return h('div', { class: 'bar ' + (level || ''), role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.min(100, Math.max(0, percent)) }, i);
}

export function opsScreen() {
  return page({ title: t('all.title'), back: '#/', tab: 'home' }, state.txs.length ? h('section', { class: 'card' }, txList(state.txs)) : emptyState(t('home.empty.title'), t('home.empty.text')));
}
