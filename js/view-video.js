/* Вкладка «Видео»: встроенный YouTube + ссылки на Twitch */

import { el, setLoading, state, urlFor } from './state.js';
import { videoSearch } from './videos.js';
import { detectLang, esc, highlight, tokensOf } from './util.js';
import { emptyState } from './view-common.js';

export async function renderVideo(token) {
  const { q } = state;
  const tokens = tokensOf(q);

  el.view.innerHTML = `<div class="wrap wrap--wide">
  <p class="meta"><span class="sk" style="width:160px;height:10px"></span></p>
  <div class="vids">${Array.from(
    { length: 6 },
    () => '<div class="vid vid--skeleton"><div class="vid__frame"></div><div class="vid__body"><span class="sk" style="width:80%;height:14px"></span></div></div>',
  ).join('')}</div>
</div>`;

  setLoading(true);
  let data = null;
  try {
    data = await videoSearch(q);
  } catch {
    data = null;
  }
  if (token !== state.token) return;
  setLoading(false);

  if (!data || !data.items.length) {
    el.view.innerHTML = `<div class="wrap">${emptyState({
      title: 'Видео не нашлись',
      text: 'Попробуйте другой запрос — или откройте поиск на видеосервисах напрямую.',
      actions: `<a class="btn btn--primary" href="https://www.youtube.com/results?search_query=${encodeURIComponent(
        q,
      )}" target="_blank" rel="noopener">YouTube</a>
        <a class="btn" href="https://www.twitch.tv/search?term=${encodeURIComponent(q)}" target="_blank" rel="noopener">Twitch</a>
        <a class="btn" href="${urlFor({ q, tab: 'web' })}">Веб-результаты</a>`,
    })}</div>`;
    return;
  }

  el.footMeta.textContent = `видео · ${data.items.length} роликов · YouTube`;
  el.view.innerHTML = `<div class="wrap wrap--wide">
  <p class="meta"><b>${data.items.length} роликов</b><span class="meta__dot">·</span>источник: YouTube
    <span class="meta__dot">·</span><a href="${esc(data.twitch)}" target="_blank" rel="noopener">искать на Twitch</a></p>
  <div class="vids">${data.items
    .map(
      (item, index) => `<article class="vid" style="--i:${index}">
    <div class="vid__frame" data-video="${esc(item.id)}">
      <img class="vid__thumb" src="https://i.ytimg.com/vi/${esc(item.id)}/hqdefault.jpg" alt="" loading="lazy">
      <button class="vid__play" type="button" aria-label="Смотреть видео"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg></span></button>
    </div>
    <div class="vid__body">
      <h3 class="vid__title">${highlight(item.title, tokens)}</h3>
      <p class="vid__meta"><span class="vid__badge">YouTube</span>${esc(item.channel)}${
        item.views ? `<span class="dot">·</span>${esc(item.views)}` : ''
      }</p>
    </div>
  </article>`,
    )
    .join('')}</div>
</div>`;

  el.view.querySelectorAll('[data-video]').forEach((frame) => {
    frame.addEventListener('click', () => {
      const id = frame.dataset.video;
      if (!id || frame.querySelector('iframe')) return;
      frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" title="Видео" allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
    });
  });
}
