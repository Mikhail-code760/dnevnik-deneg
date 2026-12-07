// Онбординг: 3 экрана + необязательный стартовый остаток (он не считается доходом).
import { setSettings } from '../store.js';
import { h } from '../ui.js';
import { page, rerender } from '../shell.js';
import { t } from '../strings.js';
import { amountField, safe } from './common.js';

let step = 0;
const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

export function onboardingScreen() {
  const finish = (start) => safe(async () => { await setSettings({ onboarded: true, startBalance: start }); step = 0; location.hash = '#/'; rerender(); });
  if (step === 3) {
    const amt = amountField(t('start.field'), 0, { allowZero: true });
    return page({ title: t('start.title') }, h('form', { class: 'stack', 'data-start-form': true, novalidate: true, onsubmit: (e) => { e.preventDefault(); const v = amt.read(); if (v !== null) finish(v); } },
      h('p', { class: 't-body' }, t('start.text')), amt.el,
      h('button', { class: 'btn pri', type: 'submit' }, t('start.save')),
      h('button', { class: 'btn ghost', type: 'button', 'data-skip-start': true, onclick: () => finish(0) }, t('onb.skip'))));
  }
  const n = step + 1;
  const text = n === 3 && isStandalone() ? t('onb.3.installed') : t(`onb.${n}.text`);
  const next = () => { step++; rerender(); };
  return [h('main', { class: 'body no-tabs' }, h('section', { class: 'onb', 'data-onb': n },
    h('div', { class: 'dots', 'aria-hidden': 'true' }, [0, 1, 2].map((i) => h('i', { class: i === step ? 'on' : '' }))),
    h('h1', { class: 't-h1' }, t(`onb.${n}.title`)), h('p', { class: 't-body' }, text),
    h('button', { class: 'btn pri', type: 'button', 'data-next': true, onclick: next }, n === 3 ? t('onb.start') : t('onb.next')),
    n === 3 ? h('button', { class: 'btn ghost', type: 'button', onclick: () => { step = 3; rerender(); } }, t('onb.skip')) : null))];
}
