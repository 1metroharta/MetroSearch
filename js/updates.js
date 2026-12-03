/* Центр обновлений MetroSearch 1.3.5 */

import { el } from './state.js';
import { toast } from './share.js';

export const VERSION = '1.3.5';

// Имя кэша, которое сервис-воркер этой сборки пишет в sw.js.
const BUILD_CACHE = 'metrosearch-v13-6';

const WHATS_NEW = [
  {
    v: '1.3.5',
    items: [
      'Раскладка для компьютера: узкая шапка, компактные вкладки-пилюли',
      'Убраны лишние кнопки внизу и баннер «поисковик по умолчанию» на ПК',
      'Центр обновлений: проверка версии, установка и очистка кэша',
      'Горячие клавиши: Ctrl/⌘ + K — поиск, Alt + 1…5 — разделы',
      'Выдача прокручивается плавнее: тяжёлые блоки рисуются по мере появления',
      'Кнопка оформления больше не пропадает на компьютере после поиска',
      'Главная на компьютере снова по центру экрана, без пустой полосы снизу',
    ],
  },
  {
    v: '1.3.2',
    items: [
      'Плавный 3D-эффект обоев без рывков',
      'Выбранные обои не сбрасываются при прокрутке панели',
      'Сайт обновляется сам, без двойной перезагрузки',
    ],
  },
];

let registration = null;
let waiting = null;
// Что реально работает в браузере: спрашиваем у самого воркера.
let active = null;
let remoteCache = '';
let remoteVersion = '';
let busy = false;
let pending = false;
let checkedOnce = false;

const online = () => navigator.onLine;

function withTimeout(promise, ms, fallback) {
  return Promise.race([
    Promise.resolve(promise).catch(() => fallback),
    new Promise((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

function escaped(text) {
  return String(text).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[ch]);
}

function fresh() {
  if (waiting) return true;
  if (active && remoteVersion) {
    // Воркер новее страницы: открыта старая копия — нужна перезагрузка.
    if (active.version && active.version !== VERSION) return true;
    if (active.version && active.version !== remoteVersion) return true;
    if (active.cache && remoteCache && active.cache !== remoteCache) return true;
    return false;
  }
  // Воркер ещё не управляет страницей — сравниваем с версией самой страницы.
  if (remoteVersion && remoteVersion !== VERSION) return true;
  return Boolean(remoteCache && remoteCache !== BUILD_CACHE);
}

function askWorker() {
  const worker = navigator.serviceWorker?.controller;
  if (!worker || typeof MessageChannel !== 'function') return Promise.resolve(null);
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(null), 3000);
    channel.port1.onmessage = (event) => {
      clearTimeout(timer);
      resolve(event.data && event.data.type === 'BUILD' ? event.data : null);
    };
    try {
      worker.postMessage({ type: 'GET_BUILD' }, [channel.port2]);
    } catch {
      clearTimeout(timer);
      resolve(null);
    }
  });
}

async function cacheCount() {
  if (!('caches' in window)) return null;
  try {
    const keys = await caches.keys();
    let count = 0;
    for (const key of keys) {
      if (!key.startsWith('metrosearch')) continue;
      const cache = await caches.open(key);
      count += (await cache.keys()).length;
    }
    return count;
  } catch {
    return null;
  }
}

async function fillCacheCell() {
  const cell = el.updPanel?.querySelector('[data-upd-cache]');
  if (!cell) return;
  const count = await cacheCount();
  if (!cell.isConnected) return;
  cell.textContent = count === null ? 'недоступен' : count ? `${count} файлов` : 'пусто';
  cell.className = count ? 'is-ok' : '';
}

function note(text, tone = '') {
  const box = el.updPanel?.querySelector('[data-upd-note]');
  if (!box) return;
  box.textContent = text;
  box.className = `updNote${tone ? ` is-${tone}` : ''}`;
}

function markFresh() {
  const dot = el.updBtn?.querySelector('.updDot');
  if (dot) dot.hidden = !fresh();
}

function nextLabel() {
  if (waiting) return 'установлено';
  if (remoteVersion) return remoteVersion;
  return 'не проверено';
}

export function paintUpdates() {
  const panel = el.updPanel;
  if (!panel) return;

  const sw = 'serviceWorker' in navigator;
  const swLabel = !sw ? 'недоступен' : registration?.active ? 'включён' : registration ? 'готовится' : 'не запущен';
  const swTone = sw ? (registration?.active ? 'is-ok' : '') : 'is-new';
  const hasNew = fresh();

  const cells = `<div class="updCell"><small>Установлено</small><b>${escaped(active?.version || VERSION)}</b></div>
    <div class="updCell"><small>На сайте</small><b class="${hasNew ? 'is-new' : 'is-ok'}">${escaped(nextLabel())}</b></div>
    <div class="updCell"><small>Сеть</small><b class="${online() ? 'is-ok' : 'is-new'}">${online() ? 'онлайн' : 'офлайн'}</b></div>
    <div class="updCell"><small>Офлайн-режим</small><b class="${swTone}">${escaped(swLabel)}</b></div>
    <div class="updCell"><small>Кэш</small><b data-upd-cache>…</b></div>`;

  const whats = WHATS_NEW.map(
    (block) => `<div class="updWhat">
      <span class="updWhat__v">${escaped(block.v)}</span>
      <ul>${block.items.map((line) => `<li>${escaped(line)}</li>`).join('')}</ul>
    </div>`,
  ).join('');

  panel.innerHTML = `<div class="sheet__backdrop" data-upd-close></div>
  <div class="sheet__card" role="dialog" aria-modal="true" aria-label="Центр обновлений">
    <button class="sheet__x" type="button" data-upd-close aria-label="Закрыть">✕</button>
    <h2 class="sheet__title">Центр обновлений <span class="updVersion">${escaped(VERSION)}</span></h2>
    <p class="sheet__sub">${
      hasNew
        ? 'Есть новая версия — установите её, чтобы получить последние правки.'
        : 'Проверьте обновления, установите новую версию или скачайте файлы сайта заново.'
    }</p>
    <div class="updState">${cells}</div>
    <div class="updActions">
      <button class="btn" type="button" data-upd-check>Проверить обновления</button>
      <button class="btn btn--primary" type="button" data-upd-apply${hasNew ? '' : ' hidden'}>Обновить</button>
      <button class="btn btn--ghost" type="button" data-upd-clear>Очистить кэш</button>
    </div>
    <p class="updNote" data-upd-note>${
      hasNew ? 'Найдено обновление.' : checkedOnce ? 'У вас последняя версия.' : 'Нажмите «Проверить обновления».'
    }</p>
    <div class="updWhats">
      <h3>Что нового</h3>
      ${whats}
    </div>
    <p class="updFoot">MetroSearch — статический поисковик: обновления приходят с GitHub Pages, а кэш хранится только в этом браузере.</p>
  </div>`;

  fillCacheCell();
}

async function readRemote() {
  try {
    const response = await withTimeout(
      fetch(`./sw.js?t=${Date.now()}`, { cache: 'no-store' }),
      7000,
      null,
    );
    if (!response || !response.ok) return;
    const text = await withTimeout(response.text(), 5000, '');
    const cache = text.match(/CACHE\s*=\s*'([^']+)'/);
    const version = text.match(/VERSION\s*=\s*'([^']+)'/);
    remoteCache = cache ? cache[1] : '';
    remoteVersion = version ? version[1] : '';
  } catch {
    /* нет сети или файл не отдался */
  }
}

function waitForWaiting(reg, ms) {
  if (reg.waiting) return Promise.resolve(reg.waiting);
  return new Promise((resolve) => {
    let done = false;
    const finish = (worker) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(worker || reg.waiting || null);
    };
    const timer = setTimeout(() => finish(null), ms);
    reg.addEventListener(
      'updatefound',
      () => {
        const worker = reg.installing;
        if (!worker) return;
        worker.addEventListener('statechange', () => {
          if (worker.state === 'installed') finish(reg.waiting || worker);
        });
      },
      { once: true },
    );
  });
}

async function check(manual = true) {
  if (busy) {
    // Повторное нажатие не игнорируем: проверим ещё раз, когда закончится текущая.
    if (manual) pending = true;
    return;
  }
  busy = true;
  const button = el.updPanel?.querySelector('[data-upd-check]');
  if (button) button.disabled = true;
  if (manual) note('Проверяю обновления…');

  try {
    if (!online()) throw new Error('offline');

    await readRemote();

    if ('serviceWorker' in navigator) {
      active = await askWorker();
      const reg = await withTimeout(navigator.serviceWorker.getRegistration(), 4000, null);
      if (reg) {
        registration = reg;
        const before = reg.waiting;
        await withTimeout(reg.update(), 6000, null);
        waiting = reg.waiting || before || null;
        if (!waiting) waiting = await waitForWaiting(reg, 4000);
        active = (await askWorker()) || active;
      }
    }

    checkedOnce = true;
    markFresh();
    if (el.updPanel && !el.updPanel.hidden) {
      paintUpdates();
      note(
        fresh() ? 'Доступна новая версия — нажмите «Обновить».' : 'У вас последняя версия.',
        fresh() ? '' : 'ok',
      );
    }
    if (manual) toast(fresh() ? 'Доступно обновление MetroSearch' : 'У вас последняя версия');
  } catch (error) {
    const offlineCase = error instanceof Error && error.message === 'offline';
    const text = offlineCase
      ? 'Нет сети — проверка обновлений невозможна.'
      : 'Не удалось проверить обновления. Попробуйте ещё раз.';
    if (el.updPanel && !el.updPanel.hidden) note(text, 'error');
    else if (manual) toast(offlineCase ? 'Нет сети' : 'Не удалось проверить обновления');
  } finally {
    busy = false;
    const next = el.updPanel?.querySelector('[data-upd-check]');
    if (next) next.disabled = false;
    if (pending) {
      pending = false;
      check(false);
    }
  }
}

async function apply() {
  if (!online()) {
    note('Нет сети — обновление не скачать.', 'error');
    return;
  }
  note('Устанавливаю обновление…');
  try {
    if (!registration && 'serviceWorker' in navigator) {
      registration = await withTimeout(navigator.serviceWorker.getRegistration(), 4000, null);
    }
    waiting = registration?.waiting || null;

    if (waiting) {
      waiting.postMessage({ type: 'SKIP_WAITING' });
      // pwa.js перезагрузит страницу, когда новый воркер возьмёт управление.
      setTimeout(() => location.reload(), 1600);
      return;
    }

    await withTimeout(registration?.update(), 6000, null);
    location.reload();
  } catch {
    note('Не удалось установить обновление — перезагрузите страницу.', 'error');
  }
}

async function clearCache() {
  if (!('caches' in window)) {
    note('Этот браузер не хранит кэш сайта.', '');
    return;
  }
  note('Очищаю кэш…');
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((key) => key.startsWith('metrosearch')).map((key) => caches.delete(key)),
    );
    await withTimeout(registration?.update(), 6000, null);
    remoteCache = '';
    remoteVersion = '';
    waiting = registration?.waiting || null;
    markFresh();
    paintUpdates();
    note('Кэш очищен — файлы сайта скачаются заново.', 'ok');
    toast('Кэш очищен');
  } catch {
    note('Не удалось очистить кэш.', 'error');
  }
}

export function openUpdates() {
  if (!el.updPanel) return;
  paintUpdates();
  el.updPanel.hidden = false;
  // Тихая проверка: не перебивает надпись, но сразу наполняет «На сайте».
  check(false);
}

export function closeUpdates() {
  if (el.updPanel) el.updPanel.hidden = true;
}

export function initUpdates() {
  el.updBtn?.addEventListener('click', openUpdates);

  el.updPanel?.addEventListener('click', (event) => {
    if (event.target.closest('[data-upd-close]') || event.target === el.updPanel) {
      closeUpdates();
      return;
    }
    if (event.target.closest('[data-upd-check]')) {
      check(true);
      return;
    }
    if (event.target.closest('[data-upd-apply]')) {
      apply();
      return;
    }
    if (event.target.closest('[data-upd-clear]')) clearCache();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && el.updPanel && !el.updPanel.hidden) closeUpdates();
  });

  window.addEventListener('online', () => {
    if (el.updPanel && !el.updPanel.hidden) paintUpdates();
  });
  window.addEventListener('offline', () => {
    if (el.updPanel && !el.updPanel.hidden) paintUpdates();
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready
      .then(async (reg) => {
        registration = reg;
        waiting = reg.waiting || null;
        active = await askWorker();
        markFresh();
      })
      .catch(() => {});
  }

  // Тихая проверка после загрузки — чтобы точка «есть обновление» появлялась сама.
  setTimeout(() => check(false), 9000);
}
