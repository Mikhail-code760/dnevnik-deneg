// Цели: карточки с прогрессом, «сколько в месяц», прогноз, пополнить/снять (перевод, не расход), архив.
import { state, put, commit, uid, nowIso } from '../store.js';
import { h, confirmDialog, toast } from '../ui.js';
import { page, rerender } from '../shell.js';
import { t } from '../strings.js';
import { today, formatDateRu, isIsoDate } from '../dates.js';
import { goalSaved, monthlyNeeded, goalForecast, forecastKind } from '../goals.js';
import { LEN } from '../backup.js';
import { parseMoney } from '../money.js';
import { money, safe, amountField, emptyState, sheet, field, errText, showErr } from './common.js';
import { bar } from './home.js';

function forecastText(g) {
  const f = goalForecast(g, state.moves, today());
  const kind = forecastKind(f);
  if (f.state === 'few-data') return { text: t('fc.few'), kind };
  if (f.state === 'stale') return { text: t('fc.stale', { date: formatDateRu(f.since) }), kind };
  if (f.state === 'by-plan') return { text: t('fc.byPlan', { sum: money(f.perMonth), date: formatDateRu(f.date) }), kind };
  if (f.state !== 'ok') return null;
  const text = !g.deadline ? t('fc.okNoDeadline', { date: formatDateRu(f.date) })
    : f.onTime ? t('fc.ok', { date: formatDateRu(f.date) })
    : t('fc.late', { date: formatDateRu(f.date), n: f.lateMonths });
  return { text, kind };
}


function closeGoalMenus() {
  document.querySelectorAll('[data-goal-menu-list]').forEach((el) => { el.hidden = true; });
  document.querySelectorAll('[data-goal-menu]').forEach((el) => el.setAttribute('aria-expanded', 'false'));
}

function goalMenu(g) {
  const btn = h('button', { class: 'icon-btn', type: 'button', 'data-goal-menu': true, 'aria-label': t('goals.menu'), 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, '⋯');
  const item = h('button', { class: 'menu-item', type: 'button', role: 'menuitem', 'data-goal-del': true }, t('goals.deleteMenu'));
  const list = h('div', { class: 'menu', hidden: true, role: 'menu', 'data-goal-menu-list': true }, item);
  const close = () => { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  const onDoc = (ev) => { if (!list.contains(ev.target) && ev.target !== btn) { close(); document.removeEventListener('pointerdown', onDoc); } };
  btn.onclick = (e) => {
    e.stopPropagation();
    const open = list.hidden;
    closeGoalMenus();
    document.removeEventListener('pointerdown', onDoc);
    if (!open) return;
    list.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    setTimeout(() => document.addEventListener('pointerdown', onDoc), 0);
  };
  item.onclick = (e) => { e.stopPropagation(); close(); document.removeEventListener('pointerdown', onDoc); removeGoal(g); };
  return h('div', { class: 'menu-wrap' }, btn, list);
}

function goalCard(g) {
  const saved = goalSaved(g, state.moves);
  const pct = Math.floor((Math.max(0, saved) * 100) / g.target);
  const plan = monthlyNeeded(g, state.moves, today());
  if (plan.state === 'reached' && !g.archived) {
    return h('article', { class: 'card stack', 'data-goal': g.id, 'data-reached': true },
      h('div', { class: 'row' }, h('h2', { class: 't-h2 ellip' }, t('goals.reached.title', { name: g.name })), goalMenu(g)),
      h('p', {}, t('goals.reached.text', { sum: money(saved) })),
      h('button', { class: 'btn sec', type: 'button', onclick: () => safe(async () => { await put('goals', { ...g, archived: true }); rerender(); }) }, t('goals.archive')));
  }
  const lines = [];
  if (g.deadline) lines.push(t('goals.deadline', { date: formatDateRu(g.deadline) }));
  if (plan.state === 'plan') lines.push(t('goals.perMonth', { sum: money(plan.perMonth) }));
  if (plan.state === 'overdue') lines.push(t('fc.overdue', { date: formatDateRu(g.deadline), sum: money(plan.remaining) }));
  if (plan.state === 'no-deadline') lines.push(t('fc.noDeadline'));
  const fc = forecastText(g);
  return h('article', { class: 'card stack', 'data-goal': g.id },
    h('div', { class: 'row' }, h('h2', { class: 't-h2 ellip' }, g.name), goalMenu(g)),
    h('div', { class: 'num', 'data-goal-progress': true }, t('goals.progress', { saved: money(saved), target: money(g.target), pct })),
    bar(pct, 'goal'),
    lines.map((l) => h('p', { class: 't-small', 'data-goal-line': true }, l)),
    fc ? h('p', { class: 'fc ' + fc.kind, 'data-goal-forecast': fc.kind }, fc.text) : null,
    g.archived ? null : h('div', { class: 'grid2' },
      h('button', { class: 'btn pri', type: 'button', 'data-deposit': true, onclick: () => moveSheet(g, 1) }, t('goals.deposit')),
      h('button', { class: 'btn sec', type: 'button', 'data-withdraw': true, onclick: () => moveSheet(g, -1) }, t('goals.withdraw'))));
}

async function removeGoal(g) {
  if (!(await confirmDialog(t('goals.confirmDelete', { name: g.name }), t('goals.delete'), { danger: true }))) return;
  await safe(() => commit([{ store: 'goals', del: g.id }, ...state.moves.filter((m) => m.goalId === g.id).map((m) => ({ store: 'moves', del: m.id }))]));
  rerender();
}

function moveSheet(g, sign) {
  const name = g.name;
  return sheet(t(sign > 0 ? 'goals.dep.title' : 'goals.wd.title', { name }), (close) => {
    const amt = amountField(t('goals.dep.field'));
    const submit = async (e) => {
      e.preventDefault();
      const v = amt.read();
      if (v === null) return;
      const saved = goalSaved(g, state.moves);
      if (sign < 0 && v > saved) { showErr(amt.err, t('goals.wd.err', { sum: money(saved) })); return; }
      const ok = await safe(() => put('moves', { id: uid(), goalId: g.id, amount: sign * v, date: today(), createdAt: nowIso() }).then(() => true));
      if (!ok) return;
      close(true);
      toast(t(sign > 0 ? 'goals.dep.done' : 'goals.wd.done', { sum: money(v) }));
      rerender();
    };
    return h('form', { class: 'stack', onsubmit: submit, novalidate: true }, h('h2', { class: 't-h2' }, t(sign > 0 ? 'goals.dep.title' : 'goals.wd.title', { name })),
      amt.el, h('p', { class: 't-small' }, t('goals.transferNote')),
      h('button', { class: 'btn pri', type: 'submit' }, t(sign > 0 ? 'goals.deposit' : 'goals.withdraw')));
  });
}

function newGoalSheet() {
  return sheet(t('goals.new'), (close) => {
    const nameIn = h('input', { class: 'field', name: 'name', maxlength: LEN.goalName, placeholder: t('goals.form.nameHint'), autocomplete: 'off' });
    const nameErr = errText();
    const target = amountField(t('goals.form.target'));
    const dl = h('input', { class: 'field', type: 'date', name: 'deadline', min: today(), max: '2200-12-31' });
    const dlErr = errText();
    const initial = amountField(t('goals.form.initial'), 0, { allowZero: true });
    const calc = h('p', { class: 't-small', 'data-calc': true, hidden: true });
    const recalc = () => {
      const tv = parseInt0(target.input.value), iv = parseInt0(initial.input.value);
      const plan = tv && dl.value && dl.value >= today() ? monthlyNeeded({ id: '_', target: tv, initial: iv || 0, deadline: dl.value }, [], today()) : null;
      calc.hidden = !(plan && plan.state === 'plan');
      if (!calc.hidden) calc.textContent = t('goals.form.calc', { sum: money(plan.perMonth) });
    };
    [target.input, initial.input, dl].forEach((x) => x.addEventListener('input', recalc));
    const submit = async (e) => {
      e.preventDefault();
      const name = nameIn.value.trim();
      showErr(nameErr, name ? '' : t('goals.err.name'));
      const tv = target.read();
      const iv = initial.read();
      const past = dl.value && (!isIsoDate(dl.value) || dl.value <= today()); // срок только в будущем и в пределах 2200 года
      showErr(dlErr, past ? t('goals.err.past') : '');
      if (!name || tv === null || iv === null || past) return;
      if (iv > tv) { showErr(initial.err, t('goals.err.initial')); return; }
      const ok = await safe(() => put('goals', { id: uid(), name: name.slice(0, LEN.goalName), target: tv, initial: iv, deadline: dl.value || null, archived: false, createdAt: nowIso() }).then(() => true));
      if (ok) { close(true); rerender(); }
    };
    return h('form', { class: 'stack', onsubmit: submit, novalidate: true }, h('h2', { class: 't-h2' }, t('goals.new')),
      field(t('goals.form.name'), nameIn, nameErr), target.el, field(t('goals.form.deadline'), dl, dlErr), initial.el, calc,
      h('button', { class: 'btn pri', type: 'submit', 'data-create': true }, t('goals.form.create')));
  });
}
function parseInt0(str) { const r = parseMoney(str); return r.ok ? r.value : 0; }

export function goalsScreen() {
  const active = state.goals.filter((g) => !g.archived), archived = state.goals.filter((g) => g.archived);
  const newBtn = h('button', { class: 'btn pri', type: 'button', 'data-new-goal': true, onclick: newGoalSheet }, t('goals.new'));
  return page({ title: t('goals.title'), tab: 'goals' },
    state.goals.length ? [newBtn, active.map(goalCard)] : emptyState(t('goals.empty.title'), t('goals.empty.text'), newBtn),
    archived.length ? h('details', {}, h('summary', {}, t('goals.archived') + ' · ' + archived.length), h('div', { class: 'stack' }, archived.map(goalCard))) : null);
}
