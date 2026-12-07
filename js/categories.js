// Категории: порядок «последние сверху», перенос операций при удалении, проверка названия.
export const NAME_MAX = 24;

// Категории по умолчанию — из texts.md (раздел 4). id постоянные, «Другое» системная (удалить нельзя).
const DEFAULTS = {
  expense: [['food', 'Продукты', 'cart'], ['cafe', 'Кафе и доставка', 'cup'], ['transport', 'Транспорт', 'bus'], ['home', 'Жильё и коммуналка', 'home'],
    ['phone', 'Связь и интернет', 'phone'], ['subs', 'Подписки', 'repeat'], ['health', 'Здоровье', 'heart'], ['clothes', 'Одежда', 'shirt'],
    ['fun', 'Развлечения', 'star'], ['gifts', 'Подарки', 'gift'], ['other', 'Другое', 'dots']],
  income: [['salary', 'Зарплата', 'wallet'], ['side', 'Подработка', 'bolt'], ['gifts', 'Подарки', 'gift'], ['refund', 'Возвраты', 'undo'], ['other', 'Другое', 'dots']],
};
export const ICONS = ['cart', 'cup', 'bus', 'home', 'phone', 'repeat', 'heart', 'shirt', 'star', 'gift', 'dots', 'wallet', 'bolt', 'undo', 'car', 'book', 'paw', 'plane'];

export function defaultCategories() {
  return Object.entries(DEFAULTS).flatMap(([kind, rows]) => rows.map(([key, name, icon], order) => ({
    id: `${kind === 'expense' ? 'e' : 'i'}-${key}`, kind, name, icon, hidden: false, system: key === 'other', order,
  })));
}

export function orderByRecent(categories, txs, kind) {
  const last = new Map();
  for (const t of txs) {
    const k = t.createdAt || t.date;
    if (!last.has(t.categoryId) || last.get(t.categoryId) < k) last.set(t.categoryId, k);
  }
  return categories.filter((c) => c.kind === kind && !c.hidden).sort((a, b) => {
    const la = last.get(a.id), lb = last.get(b.id);
    if (la && lb && la !== lb) return la < lb ? 1 : -1;
    if (la && !lb) return -1;
    if (lb && !la) return 1;
    return a.order - b.order;
  });
}

export const opsCount = (txs, categoryId) => txs.filter((t) => t.categoryId === categoryId).length;

/** Удаление категории с операциями: всё переезжает в toId (операции, платежи, лимит), затем категория удаляется */
export function reassignCategory(data, fromId, toId) {
  const from = data.categories.find((c) => c.id === fromId), to = data.categories.find((c) => c.id === toId);
  if (!from || !to || fromId === toId) throw new Error('Нет такой категории');
  if (from.system) throw new Error('Системную категорию удалить нельзя');
  if (from.kind !== to.kind) throw new Error('Категории разного типа');
  const toHasLimit = data.limits.some((l) => l.categoryId === toId);
  const move = (x) => (x.categoryId === fromId ? { ...x, categoryId: toId } : x);
  return {
    ...data,
    categories: data.categories.filter((c) => c.id !== fromId),
    txs: data.txs.map(move),
    recurring: data.recurring.map(move),
    limits: data.limits.filter((l) => !(l.categoryId === fromId && toHasLimit)).map(move),
  };
}

export function validateCategoryName(name, categories, kind, selfId = null) {
  const n = String(name ?? '').trim();
  if (!n) return 'empty';
  if (n.length > NAME_MAX) return 'long';
  const low = n.toLocaleLowerCase('ru');
  if (categories.some((c) => c.kind === kind && c.id !== selfId && c.name.trim().toLocaleLowerCase('ru') === low)) return 'dup';
  return null;
}
