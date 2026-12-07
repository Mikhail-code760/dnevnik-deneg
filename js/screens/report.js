// Отчёт за месяц: итоги, норма сбережений, отложено в цели (отдельно), график 6 месяцев (SVG без библиотек), топ категорий, лимиты.
import { state } from '../store.js';
import { h, s, icon } from '../ui.js';
import { page } from '../shell.js';
import { t } from '../strings.js';
import { today, monthKey, shiftMonth, monthNameYear, monthShort, monthPrep } from '../dates.js';
import { monthReport, monthSeries } from '../report.js';
import { monthLimits } from '../limits.js';
import { money, catName, emptyState } from './common.js';
import { bar } from './home.js';

const pctText = (n) => String(n).replace('.', ',');
const kv = (label, value, data) => h('div', { class: 'kv', ...(data ? { [data]: true } : {}) }, h('span', {}, label), h('b', {}, value));

function chart(series) {
  const W = 320, H = 150, pad = 22, gw = (W - 8) / series.length, bw = Math.min(16, gw / 3);
  const max = Math.max(1, ...series.flatMap((m) => [m.income, m.expense]));
  const y = (v) => Math.round((H - pad) * (1 - v / max) * 10) / 10;
  const groups = series.map((m, i) => {
    const x = 4 + i * gw + gw / 2;
    const label = t('report.chartAria', { month: monthNameYear(m.month), inc: money(m.income), exp: money(m.expense) });
    return s('g', { role: 'img', 'aria-label': label }, s('title', {}, label),
      s('rect', { class: 'inc', x: x - bw - 1, y: y(m.income), width: bw, height: Math.max(0, H - pad - y(m.income)), rx: 3 }),
      s('rect', { class: 'exp', x: x + 1, y: y(m.expense), width: bw, height: Math.max(0, H - pad - y(m.expense)), rx: 3 }),
      s('text', { class: 'axis', x, y: H - 6, 'text-anchor': 'middle' }, monthShort(m.month)));
  });
  return s('svg', { class: 'chart', viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': t('report.chart') },
    s('line', { class: 'grid', x1: 0, x2: W, y1: H - pad + 0.5, y2: H - pad + 0.5 }), groups);
}

export function reportScreen(m) {
  const month = m || monthKey(today());
  const r = monthReport(state.txs, state.moves, month);
  const nav = h('div', { class: 'month-nav' },
    h('a', { class: 'icon-btn', href: '#/report/' + shiftMonth(month, -1), 'aria-label': t('report.prev'), 'data-prev': true }, icon('back')),
    h('b', { class: 't-h2', 'data-month': true }, monthNameYear(month)),
    h('a', { class: 'icon-btn', href: '#/report/' + shiftMonth(month, 1), 'aria-label': t('report.next'), 'data-next': true }, icon('next')));
  if (r.empty) return page({ title: t('report.title'), tab: 'report' }, nav, emptyState(t('report.empty.title', { month: monthNameYear(month).toLowerCase() }), t('report.empty.text')));

  const rateInfo = h('p', { class: 't-small', hidden: true }, t('report.rateHint'));
  const totals = h('section', { class: 'card', 'data-totals': true },
    kv(t('report.income'), money(r.income), 'data-r-income'),
    kv(t('report.expense'), money(r.expense), 'data-r-expense'),
    kv(t('report.balance'), money(r.balance), 'data-r-balance'),
    r.savingsRate === null ? h('p', { class: 't-small', 'data-r-norate': true }, t('report.noIncome'))
      : h('div', { class: 'kv', 'data-r-rate': true }, h('span', {}, t('report.rate'), ' ', h('button', { class: 'link', type: 'button', 'aria-label': t('report.rateHint'), onclick: () => { rateInfo.hidden = !rateInfo.hidden; } }, icon('info', 18))),
        h('b', {}, t('report.rateValue', { pct: pctText(r.savingsRate) }))),
    rateInfo,
    r.balance < 0 ? h('p', { class: 't-small' }, t('report.negative', { sum: money(-r.balance) })) : null,
    r.goalsNet !== 0 ? kv(t('report.goals'), money(r.goalsNet), 'data-r-goals') : null);

  const series = monthSeries(state.txs, month, 6);
  const chartCard = h('section', { class: 'card stack' }, h('h2', { class: 't-h2' }, t('report.chart')), chart(series),
    h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'li' }), t('report.legend.income')), h('span', {}, h('i', { class: 'le' }), t('report.legend.expense'))));

  const top = r.top.length ? h('section', { class: 'card stack', 'data-top': true }, h('h2', { class: 't-h2' }, t('report.top')),
    r.top.slice(0, 8).map((c) => h('div', { class: 'stack' },
      h('div', { class: 'top-row', 'data-top-row': true },
        h('span', { class: 'top-name', 'data-top-name': true }, catName(c.categoryId)),
        h('span', { class: 'top-fig', 'data-top-sum': true }, money(c.amount)),
        h('span', { class: 'top-pct', 'data-top-pct': true }, pctText(c.percent) + '%')),
      bar(c.percent, '')))) : null;

  const prev = monthPrep(shiftMonth(month, -1));
  const cmp = r.prevExpense > 0 ? h('p', { class: 'card', 'data-cmp': true }, r.expenseDelta > 0 ? t('report.cmpMore', { sum: money(r.expenseDelta), month: prev })
    : r.expenseDelta < 0 ? t('report.cmpLess', { sum: money(-r.expenseDelta), month: prev }) : t('report.cmpSame', { month: prev })) : null;

  const lim = monthLimits(state.limits, state.txs, month);
  const limCard = lim.length ? h('section', { class: 'card stack' }, h('h2', { class: 't-h2' }, t('report.limits')),
    lim.map((l) => h('div', {}, h('div', { class: 'ellip' }, t('home.limitRow', { cat: catName(l.categoryId), spent: money(l.spent), limit: money(l.limit) })), bar(l.percent, l.level))),
    h('p', { class: 't-small' }, t('report.limitsSum', { n: lim.filter((l) => l.level !== 'over').length, m: lim.length }))) : null;

  return page({ title: t('report.title'), tab: 'report' }, nav, totals, chartCard, top, cmp, limCard);
}
