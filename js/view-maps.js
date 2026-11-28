/* Вкладка «Карты» — Google Maps. */

import { $, el, setLoading, state, urlFor } from './state.js';
import { placeSearch } from './sources-media.js';
import { esc } from './util.js';
import { emptyState } from './view-common.js';

const embed = (query) =>
  `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=14&hl=ru&output=embed`;
const openLink = (query) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
const routeLink = (query) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;

const mapFrame = (query) =>
  `<iframe class="maps__frame" src="${embed(
    query,
  )}" title="Карта ${esc(query)}" loading="lazy" allowfullscreen referrerpolicy="no-referrer-when-downgrade" style="border:0;width:100%;height:100%;min-height:340px;display:block"></iframe>`;

export async function renderMaps(token) {
  const { q } = state;
  el.view.innerHTML = `<div class="wrap wrap--wide">
  <div class="maps">
    <div class="maps__map">${mapFrame(q)}</div>
    <div class="maps__list">${Array.from(
      { length: 4 },
      () =>
        '<div class="place"><span class="sk" style="width:24px;height:24px;border-radius:50%"></span><div><span class="sk" style="display:block;width:70%;height:12px;border-radius:5px"></span><span class="sk" style="display:block;margin-top:6px;width:90%;height:9px;border-radius:5px"></span></div></div>',
    ).join('')}</div>
  </div>
  <div class="more" style="display:flex;gap:10px;flex-wrap:wrap">
    <a class="btn btn--primary" href="${openLink(
      q,
    )}" target="_blank" rel="noopener">Открыть в Google Картах</a>
    <a class="btn" href="${routeLink(q)}" target="_blank" rel="noopener">Маршрут до места</a>
    <a class="btn" href="${urlFor({ q, tab: 'web' })}">Искать в вебе</a>
  </div>
</div>`;
  setLoading(true);
  el.footMeta.textContent = 'карты · Google Maps';

  const places = await placeSearch(q).catch(() => ({ items: [] }));
  if (token !== state.token) return;
  setLoading(false);

  const seen = new Set();
  const items = (places?.items || [])
    .filter((place) => place.lat && place.lon)
    .filter((place) => {
      const key = `${place.name}|${place.address}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);
  if (!items.length) return;

  el.view.innerHTML = `<div class="wrap wrap--wide">
  <div class="maps">
    <div class="maps__map" id="mapBox">${mapFrame(q)}</div>
    <div class="maps__list">${items
      .map(
        (place, index) => `<button class="place" type="button" style="--i:${index}" data-place="${index}">
      <span class="place__pin"><span>${index + 1}</span></span>
      <span><b>${esc(place.name)}</b><small>${esc(place.address)}</small></span>
    </button>`,
      )
      .join('')}</div>
  </div>
  <div class="more" style="display:flex;gap:10px;flex-wrap:wrap">
    <a class="btn btn--primary" href="${openLink(
      q,
    )}" target="_blank" rel="noopener">Открыть в Google Картах</a>
    <a class="btn" href="${routeLink(q)}" target="_blank" rel="noopener">Маршрут до места</a>
  </div>
</div>`;
  el.footMeta.textContent = `карты · ${items.length} мест · Google Maps`;

  const box = $('#mapBox');
  box?.querySelector('.maps__list')?.addEventListener('click', () => {});

  const list = box?.parentElement?.querySelector('.maps__list');
  list?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-place]');
    if (!button) return;
    const place = items[Number(button.dataset.place)];
    if (!place) return;
    list.querySelectorAll('[data-place]').forEach((node) => node.classList.toggle('is-active', node === button));
    const map = document.getElementById('mapBox');
    if (!map) return;
    map.innerHTML = mapFrame(`${place.lat},${place.lon}`);
    map.classList.add('is-flying');
    setTimeout(() => map.classList.remove('is-flying'), 500);
  });
}

export { emptyState };
