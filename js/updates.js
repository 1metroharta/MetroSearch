/* Центр обновлений MetroSearch 1.3.5 */

import { el } from './state.js';
import { toast } from './share.js';

export const VERSION = '1.3.5';

// Имя кэша, которое сервис-воркер этой сборки записывает в sw.js.
const BUILD_CACHE = 'metrosearch-v13-5';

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
let remoteCache = '';
let busy = false;

const online = () => navigator.onLine;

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
  return Boolean(waiting) || Boolean(remoteCache && remoteCache !== BUILD_CACHE);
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
  cell.className = count ? '' : 'is-ok';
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

export function paintUpdates() {
  const panel = el.updPanel;
  if (!panel) return;

  const sw = 'serviceWorker' in navigator;
  const swLabel = !sw ? 'недоступен' : registration?.active ? 'включён' : registration ? 'готовится' : 'не запущен';
  const swTone = sw ? (registration?.active ? 'is-ok' : '') : 'is-new';
  const hasNew = fresh();

  const cells = `<div class="updCell"><small>Версия</small><b>${escaped(VERSION)}</b></div>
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
    <p class="updNote" data-upd-note>${hasNew ? 'Найдено обновление.' : 'Готово к проверке.'}</p>
    <div class="updWhats">
      <h3>Что нового</h3>
      ${whats}
    </div>
    <p class="updFoot">MetroSearch — статический поисковик: обновления приходят с GitHub Pages, а кэш хранится только в этом браузере.</p>
  </div>`;

  fillCacheCell();
}

async function readRemoteCache() {
  try {
    const response = await fetch('./sw.js', { cache: 'no-store' });
    if (!response.ok) return '';
    const text = await response.text();
    const match = text.match(/CACHE\s*=\s*'([^']+)'/);
    return match ? match[1] : '';
  } catch {
    return '';
  }
}

async function check(manual = true) {
  if (busy) return;
  busy = true;
  const button = el.updPanel?.querySelector('[data-upd-check]');
  if (button) button.disabled = true;
  if (manual) note('Проверяю обновления…');

  try {
    if (!online()) throw new Error('offline');
    remoteCache = await readRemoteCache();

    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        registration = reg;
        try {
          await reg.update();
        } catch {
          /* браузер уже проверяет обновление */
        }
        waiting = reg.waiting || null;
      }
    }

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
      registration = await navigator.serviceWorker.getRegistration();
    }
    waiting = registration?.waiting || null;

    if (waiting) {
      waiting.postMessage({ type: 'SKIP_WAITING' });
      // pwa.js перезагрузит страницу, когда новый воркер возьмёт управление.
      setTimeout(() => location.reload(), 1600);
      return;
    }

    try {
      await registration?.update();
    } catch {
      /* уже обновляется */
    }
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
    await Promise.all(keys.filter((key) => key.startsWith('metrosearch')).map((key) => caches.delete(key)));
    try {
      await registration?.update();
    } catch {
      /* обновимся при следующем заходе */
    }
    remoteCache = '';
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
      .then((reg) => {
        registration = reg;
        waiting = reg.waiting || null;
        markFresh();
      })
      .catch(() => {});
  }

  // Тихая проверка после загрузки — чтобы точка «есть обновление» появлялась сама.
  setTimeout(() => check(false), 9000);
}
