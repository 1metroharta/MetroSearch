/* Подсказки при вводе и предзагрузка выдачи. */

import { el } from './state.js';
import { webSearch, wikiTop } from './sources.js';
import { suggest } from './sources-media.js';
import { detectLang, esc } from './util.js';
import { go } from './router.js';

let suggestTimer = 0;
let suggestItems = [];
let suggestIndex = -1;

export function closeSuggest() {
  if (!el.suggest) return;
  el.suggest.hidden = true;
  el.suggest.innerHTML = '';
  suggestItems = [];
  suggestIndex = -1;
}

function paintSuggest() {
  if (!el.suggest) return;
  if (!suggestItems.length) {
    closeSuggest();
    return;
  }
  el.suggest.innerHTML = suggestItems
    .map(
      (item, index) => `<li class="suggest__item${index === suggestIndex ? ' is-active' : ''}">
        <button type="button" data-suggest="${index}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.4" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M15.8 15.8 L21 21" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>
          <span>${esc(item.title)}${item.hint ? `<small>${esc(item.hint)}</small>` : ''}</span>
        </button>
      </li>`,
    )
    .join('');
  el.suggest.hidden = false;
}

// Пока человек печатает, тихо подогреваем кэш — Enter открывает результаты сразу.
let prefetchAt = 0;
let prefetchTimer = 0;

function schedulePrefetch(term) {
  clearTimeout(prefetchTimer);
  if (term.length < 4) return;
  prefetchTimer = setTimeout(() => {
    if (el.input.value.trim() !== term) return;
    const now = Date.now();
    if (now - prefetchAt < 2500) return;
    prefetchAt = now;
    const lang = detectLang(term);
    webSearch(term, lang).catch(() => {});
    wikiTop(term, lang).catch(() => {});
  }, 700);
}

export async function loadSuggest(term) {
  try {
    const list = await suggest(term, detectLang(term));
    if (el.input.value.trim() !== term) return;
    suggestItems = list.filter((item) => item.title && item.title.length < 90).slice(0, 7);
    suggestIndex = -1;
    paintSuggest();
    schedulePrefetch(term);
  } catch {
    closeSuggest();
  }
}

export function bindSuggest() {
  el.form?.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = el.input.value.trim();
    if (!value) {
      el.input.focus();
      return;
    }
    closeSuggest();
    go({ q: value, tab: 'web', page: 1 });
  });

  el.input?.addEventListener('input', () => {
    const term = el.input.value.trim();
    el.clear.hidden = !el.input.value;
    clearTimeout(suggestTimer);
    if (term.length < 2) {
      closeSuggest();
      return;
    }
    suggestTimer = setTimeout(() => loadSuggest(term), 130);
  });

  el.input?.addEventListener('keydown', (event) => {
    if (el.suggest.hidden || suggestItems.length === 0) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      suggestIndex =
        (suggestIndex + (event.key === 'ArrowDown' ? 1 : -1) + suggestItems.length) %
        suggestItems.length;
      paintSuggest();
      el.suggest.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && suggestIndex >= 0) {
      event.preventDefault();
      el.input.value = suggestItems[suggestIndex].title;
      closeSuggest();
      go({ q: el.input.value, tab: 'web', page: 1 });
    } else if (event.key === 'Escape') {
      closeSuggest();
    }
  });

  el.input?.addEventListener('blur', () => {
    setTimeout(() => {
      if (!el.form?.contains(document.activeElement)) closeSuggest();
    }, 130);
  });

  el.clear?.addEventListener('click', () => {
    el.input.value = '';
    el.clear.hidden = true;
    closeSuggest();
    el.input.focus();
  });

  el.suggest?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-suggest]');
    if (!button) return;
    const item = suggestItems[Number(button.dataset.suggest)];
    if (!item) return;
    el.input.value = item.title;
    closeSuggest();
    go({ q: item.title, tab: 'web', page: 1 });
  });

  document.addEventListener('click', (event) => {
    if (!el.form?.contains(event.target)) closeSuggest();
  });
}
