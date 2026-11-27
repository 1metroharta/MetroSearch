/* Фото, карты и подсказки. */

import { cached, detectLang, fetchJson } from './util.js';
import { wikiApi } from './sources.js';
import { IMAGE_PAGE } from './state.js';

/* --------------------------------- фото ---------------------------------- */

export async function imageSearch(query, offset = 0) {
  const key = `img:${offset}:${query.toLowerCase()}`;
  return cached(key, async () => {
    const search = new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
      generator: 'search',
      gsrsearch: query,
      gsrnamespace: '6',
      gsrlimit: String(IMAGE_PAGE),
      gsroffset: String(offset),
      prop: 'imageinfo',
      iiprop: 'url|mime',
      iiurlwidth: '560',
    });
    const data = await fetchJson(`https://commons.wikimedia.org/w/api.php?${search}`, {
      timeoutMs: 8000,
    });
    const pages = Object.values(data?.query?.pages || {}).sort((a, b) => a.index - b.index);
    const items = pages
      .map((page) => {
        const info = page.imageinfo?.[0];
        if (!info?.thumburl) return null;
        if (!/^image\/(jpeg|png|webp|svg\+xml|gif)$/i.test(info.mime || '')) return null;
        return {
          title: page.title.replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' '),
          thumb: info.thumburl,
          full: info.url,
          page: `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`,
        };
      })
      .filter(Boolean);
    return { items, hasMore: items.length >= IMAGE_PAGE };
  });
}

/* --------------------------------- карты --------------------------------- */

export async function placeSearch(query) {
  const key = `geo:${query.toLowerCase()}`;
  return cached(key, async () => {
    const search = new URLSearchParams({
      q: query,
      format: 'jsonv2',
      limit: '12',
      addressdetails: '1',
      'accept-language': detectLang(query),
    });
    const data = await fetchJson(`https://nominatim.openstreetmap.org/search?${search}`, {
      timeoutMs: 8000,
    });
    return {
      items: (Array.isArray(data) ? data : []).map((row) => ({
        name: row.name || row.display_name.split(',')[0],
        address: row.display_name,
        lat: Number(row.lat),
        lon: Number(row.lon),
        kind: [row.category, row.type].filter(Boolean).join(' · '),
      })),
    };
  });
}

/* ------------------------------- подсказки ------------------------------- */

export async function suggest(query, lang) {
  const key = `sug:${lang}:${query.toLowerCase()}`;
  return cached(key, async () => {
    const data = await wikiApi(lang, {
      action: 'opensearch',
      search: query,
      limit: '8',
      namespace: '0',
    });
    const titles = Array.isArray(data?.[1]) ? data[1] : [];
    const descriptions = Array.isArray(data?.[2]) ? data[2] : [];
    return titles.map((title, index) => ({ title, hint: descriptions[index] || '' }));
  });
}
