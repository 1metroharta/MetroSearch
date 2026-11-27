/* Вкладка «Карты». */

import { $, el, setLoading, state, urlFor } from './state.js';
import { placeSearch } from './sources-media.js';
import { esc } from './util.js';
import { emptyState } from './view-common.js';

let leafletPromise = null;

function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;
  leafletPromise = new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.append(css);
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () => resolve(window.L);
    script.onerror = () => reject(new Error('leaflet'));
    document.head.append(script);
  });
  return leafletPromise;
}

export async function renderMaps(token) {
  const { q } = state;
  el.view.innerHTML = `<div class="wrap wrap--wide">
  <div class="maps">
    <div class="maps__map"><div id="map"></div><div class="maps__hint">Ищу места по запросу…</div></div>
    <div class="maps__list">${Array.from(
      { length: 4 },
      () =>
        '<div class="place"><span class="sk" style="width:24px;height:24px;border-radius:50%"></span><div><span class="sk" style="display:block;width:70%;height:12px;border-radius:5px"></span><span class="sk" style="display:block;margin-top:6px;width:90%;height:9px;border-radius:5px"></span></div></div>',
    ).join('')}</div>
  </div>
</div>`;

  setLoading(true);
  const [placesResult, leaflet] = await Promise.allSettled([placeSearch(q), loadLeaflet()]);
  if (token !== state.token) return;
  setLoading(false);

  if (placesResult.status !== 'fulfilled' || !placesResult.value.items.length) {
    el.view.innerHTML = `<div class="wrap wrap--wide">${emptyState({
      title: `Мест по запросу «${q}» не найдено`,
      text: 'Попробуйте добавить город или уточнить название — например, «кофейня Казань».',
      actions: `<a class="btn btn--primary" href="${urlFor({ q, tab: 'web' })}">Искать в вебе</a>
        <a class="btn" href="https://www.openstreetmap.org/search?query=${encodeURIComponent(q)}" target="_blank" rel="noopener">Открыть на карте</a>`,
    })}</div>`;
    el.footMeta.textContent = 'карты · ничего не найдено';
    return;
  }

  const items = placesResult.value.items;
  el.footMeta.textContent = `карты · ${items.length} мест`;

  el.view.innerHTML = `<div class="wrap wrap--wide">
  <div class="maps">
    <div class="maps__map"><div id="map"></div><div class="maps__hint">Нажмите на место справа, чтобы перелететь</div></div>
    <div class="maps__list">${items
      .map(
        (place, index) => `<button class="place" type="button" style="--i:${index}" data-place="${index}">
      <span class="place__pin"><span>${index + 1}</span></span>
      <span><b>${esc(place.name)}</b><small>${esc(place.address)}</small></span>
    </button>`,
      )
      .join('')}</div>
  </div>
  <div class="more"><a class="btn" href="https://www.openstreetmap.org/search?query=${encodeURIComponent(
    q,
  )}" target="_blank" rel="noopener">Открыть в OpenStreetMap</a></div>
</div>`;

  if (leaflet.status !== 'fulfilled') {
    const mapNode = $('#map');
    if (mapNode) {
      mapNode.innerHTML = `<div class="empty" style="padding:24px"><div class="empty__title">Карта не загрузилась</div>
        <p class="empty__text">Список мест слева работает — откройте любое в OpenStreetMap.</p></div>`;
    }
    return;
  }

  const L = leaflet.value;
  const map = L.map('map', { zoomControl: true, scrollWheelZoom: true }).setView(
    [items[0].lat, items[0].lon],
    13,
  );
  state.map = map;
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap',
  }).addTo(map);

  const markers = items.map((place, index) => {
    const marker = L.circleMarker([place.lat, place.lon], {
      radius: 8,
      weight: 2,
      color: '#fffdf8',
      fillColor: '#d8321f',
      fillOpacity: 1,
    }).addTo(map);
    marker.bindPopup(
      `<b>${esc(place.name)}</b><br><span style="color:#5d6373">${esc(place.address)}</span>`,
    );
    marker.on('click', () => setActivePlace(index));
    return marker;
  });

  if (items.length > 1) {
    map.fitBounds(L.latLngBounds(items.map((place) => [place.lat, place.lon])).pad(0.22));
  }

  $('#map')?.parentElement?.querySelector('.maps__list')?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-place]');
    if (!button) return;
    const index = Number(button.dataset.place);
    const place = items[index];
    if (!place) return;
    map.flyTo([place.lat, place.lon], 16, { duration: 0.9 });
    markers[index]?.openPopup();
    setActivePlace(index);
  });

  function setActivePlace(index) {
    el.view.querySelectorAll('[data-place]').forEach((node, i) => {
      node.classList.toggle('is-active', i === index);
    });
  }
}
