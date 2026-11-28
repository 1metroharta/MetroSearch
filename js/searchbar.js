/* Плашка «сделать поисковиком по умолчанию» и инструкция */

import { store } from './state.js';
import { toast } from './share.js';

const DISMISS_KEY = 'seBarOff';
const EVERY = 25;

function visits() {
  return Number(store.get('visits', 0)) || 1;
}

function shouldShow() {
  const off = store.get(DISMISS_KEY, false);
  if (!off) return true;
  return visits() % EVERY === 0;
}

function template() {
  return `${location.origin}${location.pathname.replace(/[^/]*$/, '')}?q=%s`;
}

function browserSteps() {
  const ua = navigator.userAgent;
  if (/Firefox|FxiOS/i.test(ua)) {
    return [
      'Откройте меню браузера и выберите «Настройки».',
      'Раздел «Поиск» → «Добавить поисковую систему».',
      'Название — MetroSearch, ссылка — Скопированная ниже.',
      'Выберите MetroSearch в списке поиска по умолчанию.',
    ];
  }
  if (/Edg/i.test(ua)) {
    return [
      'Меню ⋯ → «Настройки» → «Конфиденциальность, поиск и службы».',
      'Внизу — «Адресная строка и поиск» → «Управление поисковыми системами».',
      '«Добавить» и вставьте ссылку ниже.',
      'Сделайте MetroSearch системой по умолчанию.',
    ];
  }
  if (/OPR|Opera/i.test(ua)) {
    return [
      'Меню → «Настройки».',
      'Раздел «Поиск» → «Управление поисковыми системами».',
      '«Добавить» и вставьте ссылку ниже.',
      'Отметьте MetroSearch как основную.',
    ];
  }
  if (/Safari/i.test(ua) && !/Chrome|CriOS/i.test(ua)) {
    return [
      'Safari не разрешает менять поисковик из сайта.',
      'Можно добавить MetroSearch на домашний экран — он откроется как приложение.',
      'Или пользуйтесь адресной строкой: metrosearch.',
    ];
  }
  return [
    'Меню ⋮ → «Настройки» → «Поисковая система».',
    'Выберите «Управление поисковыми системами» → «Добавить».',
    'Название — MetroSearch, ссылка — Скопированная ниже.',
    'Поставьте галочку рядом с MetroSearch.',
  ];
}

function openHelp() {
  let sheet = document.getElementById('seSheet');
  if (sheet) {
    sheet.hidden = false;
    return;
  }
  sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.id = 'seSheet';
  const steps = browserSteps()
    .map(
      (step, index) =>
        `<li style="display:flex;gap:10px;padding:8px 0;border-top:1px solid var(--line);font-size:.92rem;line-height:1.45"><b style="flex:none;width:20px;height:20px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;font-size:.72rem">${
          index + 1
        }</b><span>${step}</span></li>`,
    )
    .join('');
  sheet.innerHTML = `<div class="sheet__backdrop" data-se-close></div>
  <div class="sheet__card" role="dialog" aria-modal="true">
    <button class="sheet__x" type="button" data-se-close aria-label="Закрыть">✕</button>
    <h2 class="sheet__title">MetroSearch по умолчанию</h2>
    <p class="sheet__sub">Браузер не разрешает сайту самому стать поисковиком — но это два-три шага.</p>
    <ol style="margin:12px 0 4px">${steps}</ol>
    <div class="sheet__field"><input id="seTemplate" type="text" readonly value="${template()}"><button class="sheet__copy" type="button" data-se-copy>Копировать</button></div>
    <p class="sheet__sub" style="margin-top:10px">Вместо <b>%s</b> браузер сам подставит запрос. Также можно установить MetroSearch как приложение — тогда он всегда под рукой.</p>
    <button class="btn btn--primary" type="button" data-se-close style="margin-top:12px">Понятно</button>
  </div>`;
  document.body.append(sheet);
  sheet.querySelector('[data-se-copy]')?.addEventListener('click', async () => {
    const link = template();
    try {
      await navigator.clipboard.writeText(link);
      toast('Ссылка скопирована');
    } catch {
      const field = sheet.querySelector('#seTemplate');
      field?.select();
      toast('Скопируйте строку вручную');
    }
  });
  sheet.addEventListener('click', (event) => {
    if (event.target.closest('[data-se-close]')) sheet.hidden = true;
  });
}

export function initSearchBar() {
  if (!shouldShow()) return;
  const bar = document.createElement('div');
  bar.className = 'seBar';
  bar.id = 'seBar';
  bar.innerHTML = '<span class="seBar__dot" aria-hidden="true"></span>' +
    '<span class="seBar__text"><b>Сделать MetroSearch поисковиком по умолчанию?</b><small>Адресная строка браузера — поиск в один шаг</small></span>' +
    '<button class="seBar__go" type="button" data-se-go>Как?</button>' +
    '<button class="seBar__x" type="button" data-se-x aria-label="Скрыть">✕</button>';
  document.body.prepend(bar);
  document.body.classList.add('has-sebar');
  const sync = () =>
    document.documentElement.style.setProperty('--sebar-h', `${bar.offsetHeight}px`);
  sync();
  window.addEventListener('resize', sync);
  window.addEventListener('orientationchange', sync);
  bar.addEventListener('click', (event) => {
    if (event.target.closest('[data-se-x]')) {
      store.set(DISMISS_KEY, true);
      document.body.classList.remove('has-sebar');
      document.documentElement.style.removeProperty('--sebar-h');
      window.removeEventListener('resize', sync);
      window.removeEventListener('orientationchange', sync);
      bar.style.transition = 'opacity .25s ease, transform .25s ease';
      bar.style.opacity = '0';
      bar.style.transform = 'translateY(-100%)';
      setTimeout(() => bar.remove(), 260);
      return;
    }
    if (event.target.closest('[data-se-go]')) openHelp();
  });
}
