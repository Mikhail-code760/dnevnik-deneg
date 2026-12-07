// Подпись плитки категории: до двух строк, без переносов через дефис.
// 0.1.4: встроенные категории всегда 11px (узкие экраны решаются раскладкой: 3 колонки <360px).
// Свои названия: крайний случай — ужать до 10px; если и так не влезло в 2 строки — многоточие.

export function isStockCategoryId(id) {
  return /^(e|i)-(food|cafe|transport|home|phone|subs|health|clothes|fun|gifts|other|salary|side|refund)$/.test(id || '');
}

export function fitCatLabel(span, { custom = false } = {}) {
  if (!span) return;
  span.classList.remove('cat-sm', 'cat-ellip');
  const overflow = () => span.scrollWidth > span.clientWidth + 1 || span.scrollHeight > span.clientHeight + 1;
  if (!custom || !overflow()) return;
  span.classList.add('cat-sm'); // 10px — нижняя граница
  if (overflow()) span.classList.add('cat-ellip');
}

/** Следит за сеткой: пересчитывает подписи при появлении в DOM и при смене ширины. */
export function watchCatLabels(grid) {
  const run = () => {
    for (const tile of grid.querySelectorAll('.cat')) {
      const span = tile.querySelector('span');
      fitCatLabel(span, { custom: !isStockCategoryId(tile.getAttribute('data-catid')) });
    }
  };
  const ro = new ResizeObserver(() => run());
  ro.observe(grid);
  requestAnimationFrame(() => requestAnimationFrame(run));
  return ro;
}
