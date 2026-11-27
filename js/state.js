/* Ссылки на DOM, состояние приложения и построение адресов. */

export const CHAT_URL = 'https://1metroharta.github.io/metrochat/';
export const WIKI_LIMIT = 10;
export const IMAGE_PAGE = 24;

export const $ = (selector, root = document) => root.querySelector(selector);

export const el = {
  body: document.body,
  hero: $('#hero'),
  form: $('#searchForm'),
  input: $('#q'),
  clear: $('#clearBtn'),
  suggest: $('#suggest'),
  tabs: $('#tabs'),
  view: $('#view'),
  foot: $('#foot'),
  footMeta: $('#footMeta'),
  tagline: $('#tagline'),
  chips: $('#chips'),
  progress: $('#progress'),
  sheet: $('#sheet'),
  sheetLink: $('#sheetLink'),
  sheetQuery: $('#sheetQuery'),
  sheetChat: $('#sheetChat'),
  sheetNative: $('#sheetNative'),
  toast: $('#toast'),
  shareBtn: $('#shareBtn'),
};

export const state = {
  q: '',
  tab: 'web',
  page: 1,
  token: 0,
  map: null,
  images: 0,
};

export const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function urlFor({ q, tab, page }) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (tab && tab !== 'web') params.set('tab', tab);
  if (page && page > 1) params.set('page', String(page));
  const query = params.toString();
  return `${location.pathname}${query ? `?${query}` : ''}`;
}

export function setLoading(on) {
  el.body.classList.toggle('is-loading', on);
}

export function destroyMap() {
  if (state.map) {
    try {
      state.map.remove();
    } catch {
      /* карта уже удалена */
    }
    state.map = null;
  }
}

export function shareLink() {
  if (!state.q) return location.href;
  return `${location.origin}${urlFor({ q: state.q, tab: state.tab, page: state.page })}`;
}
