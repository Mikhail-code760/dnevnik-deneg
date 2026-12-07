// Точка входа: загрузка данных, маршруты (#/...), оболочка экрана, service worker, постоянное хранилище.
import { state, load, setDevice } from './store.js';
import { h, toast } from './ui.js';
import { page, setRender } from './shell.js';
import { t, APP_VERSION } from './strings.js';
import { resolvePersist } from './storage.js';
import { homeScreen, opsScreen } from './screens/home.js';
import { addScreen, txScreen } from './screens/add.js';
import { goalsScreen } from './screens/goals.js';
import { reportScreen } from './screens/report.js';
import { settingsScreen, backupScreen, aboutScreen } from './screens/settings.js';
import { categoriesScreen } from './screens/categories.js';
import { limitsScreen } from './screens/limits.js';
import { recurringScreen } from './screens/recurring.js';
import { onboardingScreen } from './screens/onboarding.js';

const ROUTES = [
  [/^\/?$/, homeScreen], [/^\/add\/(expense|income)$/, addScreen], [/^\/tx\/([\w-]+)$/, txScreen], [/^\/ops$/, opsScreen],
  [/^\/goals$/, goalsScreen], [/^\/report(?:\/(\d{4}-\d{2}))?$/, reportScreen], [/^\/settings$/, settingsScreen],
  [/^\/categories$/, categoriesScreen], [/^\/limits$/, limitsScreen], [/^\/recurring$/, recurringScreen],
  [/^\/backup$/, backupScreen], [/^\/about$/, aboutScreen],
];
async function render() {
  const app = document.getElementById('app');
  let path = '/';
  try { path = decodeURIComponent(location.hash.replace(/^#/, '')) || '/'; } catch { /* битый адрес → главная */ }
  let nodes;
  try {
    if (!state.settings.onboarded) nodes = onboardingScreen();
    else {
      const r = ROUTES.find(([re]) => re.test(path));
      nodes = r ? await r[1](...path.match(r[0]).slice(1)) : homeScreen();
    }
  } catch (e) {
    console.warn(e);
    nodes = page({ title: t('sys.saveErr'), back: '#/' });
  }
  app.replaceChildren(...[nodes].flat());
  window.scrollTo(0, 0);
  window.__ready = true;
}

async function setupSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    // Первая установка тоже вызывает controllerchange (clients.claim) — перезагружаемся только при ОБНОВЛЕНИИ
    const hadController = !!navigator.serviceWorker.controller;
    const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
    const offer = (w) => toast(t('sys.update'), t('sys.updateBtn'), () => w.postMessage('SKIP_WAITING'), 20_000);
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloaded || !hadController) return;
      reloaded = true;
      sessionStorage.setItem('dengi.updated', '1');
      location.reload();
    });
  } catch (e) { console.warn('SW', e); }
}

async function main() {
  // Защита от встраивания в чужую страницу (кликджекинг): meta-CSP не умеет frame-ancestors, поэтому проверяем сами
  if (window.top !== window.self) { document.getElementById('app').replaceChildren(); return; }
  await load();
  // Просим браузер не чистить данные; результат показываем на главной и в «Резервной копии»
  const persist = await resolvePersist(navigator.storage);
  if (persist !== state.device.persist) await setDevice({ persist });
  setRender(render);
  window.addEventListener('hashchange', render);
  await render();
  setupSW();
  if (sessionStorage.getItem('dengi.updated')) { sessionStorage.removeItem('dengi.updated'); toast(t('sys.updated', { version: APP_VERSION })); }
}
main().catch((e) => { console.error(e); document.getElementById('app').replaceChildren(h('main', { class: 'body' }, h('p', {}, t('sys.saveErr')))); });
