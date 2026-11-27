/* Вкладка «Фото» */

import { $, el, setLoading, state, urlFor, IMAGE_PAGE } from './state.js';
import { imageSearch } from './sources-media.js';
import { detectLang, esc, highlight, tokensOf } from './util.js';
import { emptyState } from './view-common.js';
import { toast } from './share.js';

function photoCard(item, index, tokens, order = index) {
  return `<a class="ph" style="--i:${Math.min(order, 18)}" href="${esc(item.full)}" target="_blank" rel="noopener" title="${esc(
    item.title,
  )}">
    <img src="${esc(item.thumb)}" alt="${esc(item.title)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">
    <span class="ph__cap">${highlight(item.title, tokens)}</span>
  </a>`;
}

export async function renderImages(token) {
  const { q, page } = state;
  const lang = detectLang(q);
  const tokens = tokensOf(q);
  const offset = (page - 1) * IMAGE_PAGE;
  state.images = offset;

  el.view.innerHTML = `<div class="wrap wrap--wide">
  <p class="meta"><span class="sk" style="width:170px;height:10px"></span></p>
  <div class="gallery">${Array.from({ length: 12 }, () => '<div class="ph ph--sk"></div>').join('')}</div>
</div>`;

  setLoading(true);
  let data;
  try {
    data = await imageSearch(q, offset, lang);
  } catch {
    if (token !== state.token) return;
    setLoading(false);
    el.view.innerHTML = `<div class="wrap">${emptyState({
      title: 'Фотографии не загрузились',
      text: 'Попробуйте уточнить запрос — например, добавьте город или тип объекта.',
      actions: '<button class="btn btn--primary" data-retry>Повторить</button>',
    })}</div>`;
    return;
  }
  if (token !== state.token) return;
  setLoading(false);
  el.footMeta.textContent = `фото · в выдаче ${data.items.length}${data.hasMore ? '+' : ''}`;

  if (!data.items.length) {
    el.view.innerHTML = `<div class="wrap">${emptyState({
      title: `По запросу «${q}» фотографий не нашлось`,
      text: 'Попробуйте другое слово или английский вариант запроса.',
      actions: `<a class="btn btn--primary" href="${urlFor({ q, tab: 'web' })}">К веб-результатам</a>
        <a class="btn" href="${urlFor({ q, tab: 'images' })}" data-retry>Повторить</a>`,
    })}</div>`;
    return;
  }

  el.view.innerHTML = `<div class="wrap wrap--wide">
  <p class="meta"><b>${data.items.length} фотографий</b><span class="meta__dot">·</span>страница ${page}<span class="meta__dot">·</span>источник: Википедия (${esc(
    lang,
  )})</p>
  <div class="gallery" id="gallery">${data.items.map((item, index) => photoCard(item, index, tokens)).join('')}</div>
  <div class="more">
    ${
      data.hasMore
        ? `<button class="btn" type="button" data-images-more>Показать ещё ${IMAGE_PAGE}</button>`
        : '<span class="meta">Это все фотографии по запросу</span>'
    }
  </div>
  <nav class="pager">${
    page > 1
      ? `<a class="pager__step" href="${urlFor({ q, tab: 'images', page: page - 1 })}">← Назад</a>`
      : ''
  }<span class="pager__page is-active">${page}</span>${
    data.hasMore ? `<a class="pager__step" href="${urlFor({ q, tab: 'images', page: page + 1 })}">Вперёд →</a>` : ''
  }</nav>
</div>`;
}

export async function loadMoreImages(button) {
  const tokens = tokensOf(state.q);
  const lang = detectLang(state.q);
  button.disabled = true;
  button.textContent = 'Загружаем…';
  try {
    const nextOffset = state.images + IMAGE_PAGE;
    const data = await imageSearch(state.q, nextOffset, lang);
    state.images = nextOffset;
    const gallery = $('#gallery');
    const start = gallery ? gallery.children.length : 0;
    if (gallery) {
      gallery.insertAdjacentHTML(
        'beforeend',
        data.items.map((item, index) => photoCard(item, index, tokens, start + index)).join(''),
      );
    }
    button.disabled = !data.hasMore;
    button.textContent = data.hasMore ? `Показать ещё ${IMAGE_PAGE}` : 'Это все фотографии по запросу';
  } catch {
    button.disabled = false;
    button.textContent = 'Повторить';
    toast('Не удалось загрузить ещё фото');
  }
}
