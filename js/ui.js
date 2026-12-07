// Помощники интерфейса. DOM строится только через createElement/textContent — пользовательский текст
// никогда не попадает в innerHTML (защита от XSS, в том числе из импортированной копии).
import { t } from './strings.js';

const SVGNS = 'http://www.w3.org/2000/svg';

/** h('div', {class:'card', onclick}, 'текст', child, [children]) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  append(el, children);
  return el;
}
function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}
export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) el.setAttribute(k, String(v));
  for (const c of children.flat()) if (c) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}

// Иконки — простые линии 24×24 (временные, финальные даст AI-Креатор)
const P = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  target: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 11.5v1',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
  back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', close: 'M6 6l12 12M18 6L6 18',
  del: 'M4 12h0M21 6H8l-6 6 6 6h13zM12 9l6 6M18 9l-6 6',
  cart: 'M3 4h2l2.5 11h11L21 8H7M9 20h0M18 20h0', cup: 'M4 8h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 9h2a2 2 0 0 1 0 4h-2M8 3v2M12 3v2',
  bus: 'M5 4h14v12H5zM5 11h14M7 16v3M17 16v3M8 14h0M16 14h0', phone: 'M8 2h8v20H8zM11 18h2',
  repeat: 'M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2M20 4v5h-5M4 20v-5h5', heart: 'M12 20s-8-5-8-11a4 4 0 0 1 8-1a4 4 0 0 1 8 1c0 6-8 11-8 11z',
  shirt: 'M8 3l4 2 4-2 5 4-3 3-2-1v11H8V9l-2 1-3-3z', star: 'M12 3l2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1L3.2 9.4l6.1-.8z',
  gift: 'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C9 9 7 7 9 5s3 4 3 4c0 0 1-6 3-4s0 4-3 4', dots: 'M6 12h.01M12 12h.01M18 12h.01',
  wallet: 'M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-4v4M16 13h.01', bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', car: 'M3 13l2-6h14l2 6v5H3zM3 13h18M7 18v2M17 18v2', book: 'M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6M20 4v14h-6',
  paw: 'M12 13c3 0 5 3 5 5s-2 2-5 2-5 0-5-2 2-5 5-5M6 9h.01M10 5h.01M14 5h.01M18 9h.01', plane: 'M2 13l20-8-6 16-4-6zM12 15l10-10',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4', cal: 'M4 5h16v16H4zM4 10h16M9 3v4M15 3v4', shield: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
  info: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 11v6M12 7.5v.5',
};
export function icon(name, size = 22) {
  return s('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
    s('path', { d: P[name] || P.dots }));
}

/** Шторка снизу. build(close) возвращает содержимое. Promise → значение close(v) */
export function sheet(label, build) {
  return new Promise((resolve) => {
    const box = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': label });
    const ov = h('div', { class: 'overlay' }, box);
    const prev = document.activeElement;
    const close = (v) => { ov.remove(); document.removeEventListener('keydown', onKey); prev?.focus?.({ preventScroll: true }); resolve(v); };
    const onKey = (e) => { if (e.key === 'Escape') close(null); };
    box.append(h('div', { class: 'grab' }), build(close));
    ov.addEventListener('click', (e) => { if (e.target === ov) close(null); });
    document.addEventListener('keydown', onKey);
    document.body.append(ov);
    const first = box.querySelector('input:not([type=hidden]),select,textarea,button');
    first?.focus({ preventScroll: true });
  });
}

export function confirmDialog(text, yes, { no = t('cancel'), danger = false } = {}) {
  return new Promise((resolve) => {
    const yesBtn = h('button', { class: 'btn ' + (danger ? 'danger' : 'pri'), type: 'button', 'data-yes': true }, yes);
    const noBtn = h('button', { class: 'btn sec', type: 'button', 'data-no': true }, no);
    const ov = h('div', { class: 'overlay mid' }, h('div', { class: 'dialog', role: 'alertdialog', 'aria-modal': 'true' }, h('p', { class: 't-body' }, text), h('div', { class: 'grid2' }, noBtn, yesBtn)));
    const close = (v) => { ov.remove(); resolve(v); };
    yesBtn.onclick = () => close(true);
    noBtn.onclick = () => close(false);
    ov.addEventListener('click', (e) => { if (e.target === ov) close(false); });
    document.body.append(ov);
    noBtn.focus();
  });
}

let toastTimer = null;
export function toast(text, action, onAction, ms = 3000) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  clearTimeout(toastTimer);
  const el = h('div', { class: 'toast', role: 'status' }, h('span', {}, text),
    action ? h('button', { type: 'button', onclick: () => { el.remove(); onAction?.(); } }, action) : null);
  document.body.append(el);
  toastTimer = setTimeout(() => el.remove(), action ? Math.max(ms, 5000) : ms);
}

/** Скачать файл (копия .json, событие .ics). На iPhone Safari предложит «Открыть в…» / «Сохранить в Файлы». */
export function download(name, mime, text) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = h('a', { href: url, download: name, class: 'sr' });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export const field = (label, input, err) => h('label', { class: 'stack' }, h('span', { class: 'lbl' }, label), input, err || null);
export const errText = (id) => h('p', { class: 'err-text', id, role: 'alert', hidden: true });
export function showErr(el, text) { el.textContent = text || ''; el.hidden = !text; }
