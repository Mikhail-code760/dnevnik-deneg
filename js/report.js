// Отчёт за месяц. Пополнения целей — перевод, а не расход: в норму сбережений не входят, идут отдельной строкой.
import { shiftMonth } from './dates.js';

const inMonth = (x, month) => x.date.startsWith(month + '-');

export function monthTotals(txs, month) {
  let income = 0, expense = 0;
  for (const t of txs) if (inMonth(t, month)) t.kind === 'income' ? (income += t.amount) : (expense += t.amount);
  return { income, expense };
}

export function monthReport(txs, moves, month) {
  const { income, expense } = monthTotals(txs, month);
  const by = new Map();
  for (const t of txs) if (t.kind === 'expense' && inMonth(t, month)) by.set(t.categoryId, (by.get(t.categoryId) || 0) + t.amount);
  const top = [...by].map(([categoryId, amount]) => ({ categoryId, amount, percent: Math.round((amount * 100) / expense) }))
    .sort((a, b) => b.amount - a.amount || (a.categoryId < b.categoryId ? -1 : 1));
  const balance = income - expense;
  const prevExpense = monthTotals(txs, shiftMonth(month, -1)).expense;
  return {
    month, income, expense, balance,
    // (доходы − расходы) / доходы, в процентах с одним знаком; без доходов — не считаем
    savingsRate: income > 0 ? Math.round((balance * 1000) / income) / 10 : null,
    goalsNet: moves.filter((m) => inMonth(m, month)).reduce((s, m) => s + m.amount, 0),
    top, prevExpense, expenseDelta: expense - prevExpense,
    empty: !txs.some((t) => inMonth(t, month)),
  };
}

/** «Свободно» = стартовый остаток + все доходы − все расходы − всё, что лежит в целях (пополнения − снятия) */
export function freeBalance(start, txs, moves) {
  let s = start || 0;
  for (const t of txs) s += t.kind === 'income' ? t.amount : -t.amount;
  for (const m of moves) s -= m.amount;
  return s;
}

export function monthSeries(txs, lastMonth, count = 6) {
  return Array.from({ length: count }, (_, i) => {
    const month = shiftMonth(lastMonth, i - count + 1);
    return { month, ...monthTotals(txs, month) };
  });
}
