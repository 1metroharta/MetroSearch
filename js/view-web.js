/* Вкладка «Веб»: ответ Metro AI сверху и список станций. */

import { $, el, setLoading, state, urlFor } from './state.js';
import { webSearch, wikiTop } from './sources.js';
import { suggest } from './sources-media.js';
import { detectLang, esc, tokensOf } from './util.js';
import { aiCardSkeleton, buildAnswer, paintAnswer, removeAiCard } from './ai.js';
import { emptyState, resultItem, skeletonList } from './view-common.js';

export async function renderWeb(token) {
  const { q } = state;
  const lang = detectLang(q);
  const tokens = tokensOf(q);
  const started = performance.now();

  el.view.innerHTML = `<div class="wrap">
  ${aiCardSkeleton()}
  <p class="meta"><span class="sk" style="width:150px;height:10px;border-radius:5px"></span></p>
  ${skeletonList(10)}
</div>`;

  setLoading(true);
  const webPromise = webSearch(q, lang);
  const wikiPromise = wikiTop(q, lang).catch(() => null);
  const relatedPromise = suggest(q, lang).catch(() => []);

  wikiPromise.then((wiki) => {
    if (token !== state.token || !wiki) return;
    const answer = buildAnswer(q, wiki, null);
    if (answer) paintAnswer(answer);
  });

  let data;
  try {
    data = await webPromise;
  } catch {
    if (token === state.token) renderWebFallback(token, q, started, wikiPromise);
    return;
  }
  if (token !== state.token) return;

  const elapsed = ((performance.now() - started) / 1000).toFixed(2).replace('.', ',');
  const results = data.results.slice(0, 14);
  setLoading(false);

  el.view.innerHTML = `<div class="wrap">
  ${aiCardSkeleton()}
  <p class="meta"><b>${results.length} результатов</b><span class="meta__dot">·</span>${elapsed} с${
    data.fromCache ? '<span class="meta__dot">·</span>из кэша' : ''
  }</p>
  <ol class="list">${results.map((item, index) => resultItem(item, index, tokens)).join('')}</ol>
  <div class="related" id="related" hidden></div>
</div>`;

  const [wiki, related] = await Promise.all([wikiPromise, relatedPromise]);
  if (token !== state.token) return;

  const answer = buildAnswer(q, wiki, results);
  if (answer) paintAnswer(answer);
  else removeAiCard();

  const suggestions = (related || [])
    .map((item) => item.title)
    .filter((title) => title && title.toLowerCase() !== q.toLowerCase())
    .slice(0, 6);
  const holder = $('#related');
  if (holder && suggestions.length >= 2) {
    holder.hidden = false;
    holder.innerHTML = `<h2 class="related__title">Похожие запросы</h2>
  <div class="related__list">${suggestions
    .map(
      (title) =>
        `<a href="${urlFor({ q: title, tab: 'web' })}" data-query="${esc(title)}">${esc(title)}</a>`,
    )
    .join('')}</div>`;
  }
  el.footMeta.textContent = `язык запроса: ${lang} · ${results.length} станций`;
}

async function renderWebFallback(token, q, started, wikiPromise) {
  await wikiPromise.catch(() => null);
  if (token !== state.token) return;
  setLoading(false);
  const elapsed = ((performance.now() - started) / 1000).toFixed(2).replace('.', ',');
  el.view.innerHTML = `<div class="wrap">
  <p class="meta"><b>веб-выдача не отвечает</b><span class="meta__dot">·</span>${elapsed} с</p>
  ${emptyState({
    title: `По запросу «${q}» веб-станция не ответила`,
    text: 'Источник открытой выдачи временно недоступен. Загляните в «Википедию» или повторите попытку через пару секунд.',
    actions: `<a class="btn btn--primary" href="${urlFor({ q, tab: 'web' })}" data-retry>Повторить</a>
      <a class="btn" href="${urlFor({ q, tab: 'wiki' })}">Открыть Википедию</a>
      <a class="btn" href="${urlFor({ q, tab: 'images' })}">Фото</a>`,
  })}
</div>`;
}
