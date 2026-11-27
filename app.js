/* MetroSearch — точка входа: события интерфейса и запуск. */

import { el, setLoading, state, urlFor } from './js/state.js';
import { go, readLocation, render, setBeforeRender } from './js/router.js';
import { bindSuggest, closeSuggest } from './js/suggest.js';
import { loadMoreImages } from './js/view-images.js';
import { bindShare, closeSheet, sheetIsOpen } from './js/share.js';

setBeforeRender(closeSuggest);
bindShare();
bindSuggest();

el.chips?.addEventListener('click', (event) => {
  const chip = event.target.closest('[data-chip]');
  if (!chip) return;
  el.input.value = chip.dataset.chip;
  go({ q: chip.dataset.chip, tab: 'web', page: 1 });
});

el.hero?.addEventListener('click', (event) => {
  const link = event.target.closest('[data-home]');
  if (!link) return;
  event.preventDefault();
  el.input.value = '';
  go({ q: '', tab: 'web', page: 1 });
});

el.tabs?.addEventListener('click', (event) => {
  const tab = event.target.closest('[data-tab]');
  if (!tab) return;
  event.preventDefault();
  if (!state.q) return;
  go({ q: state.q, tab: tab.dataset.tab, page: 1 });
});

el.view?.addEventListener('click', (event) => {
  const more = event.target.closest('[data-images-more]');
  if (more) {
    loadMoreImages(more);
    return;
  }
  const retry = event.target.closest('[data-retry]');
  if (retry) {
    event.preventDefault();
    render();
    return;
  }
  const queryLink = event.target.closest('[data-query]');
  if (queryLink) {
    event.preventDefault();
    el.input.value = queryLink.dataset.query;
    go({ q: queryLink.dataset.query, tab: 'web', page: 1 });
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && sheetIsOpen()) {
    closeSheet();
    return;
  }
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
  const target = event.target;
  const typing =
    target instanceof HTMLElement &&
    (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
  if (typing) return;
  event.preventDefault();
  el.input.focus();
  el.input.select();
});

window.addEventListener('popstate', () => render());

// При возврате по истории браузер восстанавливает страницу из кэша — синхронизируем состояние.
window.addEventListener('pageshow', () => {
  const next = readLocation();
  if (next.q !== state.q || next.tab !== state.tab || next.page !== state.page) render();
  setLoading(false);
});

const initial = readLocation();
render();
if (!initial.q) history.replaceState(null, '', urlFor({ q: '', tab: 'web', page: 1 }));
