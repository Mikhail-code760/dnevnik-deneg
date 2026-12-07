// Полный набор данных для тестов бэкапа: все сущности и настройки.
export const fullData = () => ({
  categories: [
    { id: 'c-food', kind: 'expense', name: 'Продукты', icon: 'cart', hidden: false, system: false, order: 0 },
    { id: 'c-rent', kind: 'expense', name: 'Жильё и коммуналка', icon: 'home', hidden: false, system: false, order: 1 },
    { id: 'c-old', kind: 'expense', name: 'Старое', icon: 'dot', hidden: true, system: false, order: 2 },
    { id: 'c-other-e', kind: 'expense', name: 'Другое', icon: 'dot', hidden: false, system: true, order: 3 },
    { id: 'c-salary', kind: 'income', name: 'Зарплата', icon: 'wallet', hidden: false, system: false, order: 0 },
    { id: 'c-other-i', kind: 'income', name: 'Другое', icon: 'dot', hidden: false, system: true, order: 1 },
  ],
  txs: [
    { id: 't-1', kind: 'expense', amount: 123456, categoryId: 'c-food', date: '2026-12-05', note: 'обед, «с коллегами»', createdAt: '2026-12-05T10:00:00.000Z', recurringId: null },
    { id: 't-2', kind: 'income', amount: 10_000_000, categoryId: 'c-salary', date: '2026-12-01', note: '', createdAt: '2026-12-01T10:00:00.000Z', recurringId: null },
    { id: 't-3', kind: 'expense', amount: 3_500_000, categoryId: 'c-rent', date: '2026-12-07', note: 'Аренда', createdAt: '2026-12-07T10:00:00.000Z', recurringId: 'r-1' },
    { id: 't-4', kind: 'expense', amount: 1, categoryId: 'c-old', date: '2026-01-31', note: '', createdAt: '2026-01-31T10:00:00.000Z', recurringId: null },
  ],
  goals: [
    { id: 'g-1', name: 'Подушка', target: 30_000_000, initial: 500_000, deadline: '2027-12-31', archived: false, createdAt: '2026-11-01T00:00:00.000Z' },
    { id: 'g-2', name: 'Отпуск', target: 15_000_001, initial: 0, deadline: null, archived: true, createdAt: '2026-11-02T00:00:00.000Z' },
  ],
  moves: [
    { id: 'm-1', goalId: 'g-1', amount: 1_000_000, date: '2026-11-01', createdAt: '2026-11-01T00:00:00.000Z' },
    { id: 'm-2', goalId: 'g-1', amount: -250_050, date: '2026-12-01', createdAt: '2026-12-01T00:00:00.000Z' },
  ],
  limits: [{ id: 'l-1', categoryId: 'c-food', amount: 2_000_000 }],
  recurring: [
    { id: 'r-1', name: 'Аренда', amount: 3_500_000, categoryId: 'c-rent', freq: 'month', anchor: '2026-01-31', next: '2026-12-31', remindDays: 3, snoozedUntil: null },
    { id: 'r-2', name: 'Музыка', amount: 16_900, categoryId: 'c-food', freq: 'year', anchor: '2024-02-29', next: '2027-02-28', remindDays: 0, snoozedUntil: '2026-12-08' },
  ],
  settings: { startBalance: 1_234_567, onboarded: true, lastBackupAt: '2026-11-07', backupDismissedAt: null, limitWarnShown: { '2026-12': { 'c-food': 'warn' } } },
});
