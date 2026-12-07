// Оболочка экрана и навигация (отдельно от app.js, чтобы экраны не импортировали точку входа).
import { state } from './store.js';
import { h, icon } from './ui.js';
import { t } from './strings.js';
import { upcomingCount } from './recurring.js';
import { today } from './dates.js';

let renderFn = () => {};
export const setRender = (f) => { renderFn = f; };
export const rerender = () => renderFn();
const TABS = [['home', '#/', 'home'], ['goals', '#/goals', 'target'], ['report', '#/report', 'chart'], ['settings', '#/settings', 'gear']];

export const go = (hash) => { if (location.hash === hash) renderFn(); else location.hash = hash; };

/** Оболочка экрана: шапка (заголовок, «назад», действие) + содержимое + нижнее меню */
export function page({ title, back, tab, action }, ...content) {
  const top = h('header', { class: 'top' },
    back ? h('a', { class: 'icon-btn', href: back, 'aria-label': t('back') }, icon('back')) : null,
    h('h1', { class: 't-h1 grow ellip' }, title), action || null);
  const body = h('main', { class: 'body' + (tab ? '' : ' no-tabs') }, content);
  const nodes = [top, body];
  if (tab) {
    const n = upcomingCount(state.recurring, today());
    nodes.push(h('nav', { class: 'tabs', 'aria-label': 'Разделы' }, TABS.map(([id, href, ic]) =>
      h('a', { class: 'tab' + (tab === id ? ' on' : ''), href, 'aria-current': tab === id ? 'page' : null },
        icon(ic, 24), t('nav.' + id),
        id === 'home' && n > 0 ? h('span', { class: 'badge', 'aria-label': t('home.soonCount', { n }) }, String(n)) : null))));
  }
  return nodes;
}

