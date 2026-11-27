/* Источники данных: открытая веб-выдача, Википедия, фото, карты, подсказки. */

import { REGION, cached, detectLang, fetchJson, fetchText, hostOf } from './util.js';
import { IMAGE_PAGE, WIKI_LIMIT } from './state.js';

const READER = 'https://r.jina.ai/';

/* ------------------------------ веб-выдача ------------------------------- */

function realHref(raw) {
  if (!raw) return null;
  const clean = String(raw).trim().replace(/&amp;/g, '&');
  try {
    const url = new URL(clean, 'https://duckduckgo.com');
    const target = url.searchParams.get('uddg');
    if (target && /^https?:/i.test(target)) return target;
    if (/^https?:/i.test(url.protocol) && !/(^|\.)duckduckgo\.com$/i.test(url.hostname)) {
      return url.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function parseHtml(source) {
  const doc = new DOMParser().parseFromString(source, 'text/html');
  const out = [];
  const seen = new Set();
  doc.querySelectorAll('div.result').forEach((node) => {
    if (node.classList.contains('result--ad') || node.closest('.result--ad')) return;
    const anchor = node.querySelector('a.result__a');
    if (!anchor) return;
    const url = realHref(anchor.getAttribute('href'));
    if (!url) return;
    const key = url.replace(/#.*$/, '').replace(/\/$/, '');
    if (seen.has(key)) return;
    seen.add(key);
    const snippetNode = node.querySelector('.result__snippet');
    const urlNode = node.querySelector('.result__url');
    out.push({
      url,
      host: hostOf(url),
      title: anchor.textContent.replace(/\s+/g, ' ').trim(),
      snippet: snippetNode ? snippetNode.textContent.replace(/\s+/g, ' ').trim() : '',
      display: urlNode ? urlNode.textContent.replace(/\s+/g, ' ').trim() : '',
    });
  });
  return out;
}

function parseMarkdown(source) {
  const out = [];
  const seen = new Set();
  const lines = String(source).split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(/^#{1,3}\s*\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/);
    if (!match) continue;
    const url = match[2];
    const key = url.replace(/#.*$/, '').replace(/\/$/, '');
    if (seen.has(key)) continue;
    seen.add(key);
    let snippet = '';
    for (let j = i + 1; j < Math.min(i + 6, lines.length); j += 1) {
      const line = lines[j].trim();
      if (!line || line.startsWith('#') || /^!?\[/.test(line)) continue;
      snippet = line.replace(/[*_`]/g, '');
      break;
    }
    out.push({
      url,
      host: hostOf(url),
      title: match[1].replace(/\s+/g, ' ').trim(),
      snippet,
      display: '',
    });
  }
  return out;
}

export async function webSearch(query, lang) {
  const key = `web:${lang}:${query.toLowerCase()}`;
  return cached(key, async () => {
    const region = REGION[lang] || 'wt-wt';
    const target = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}&kl=${region}`;
    const body = await fetchText(READER + target, {
      timeoutMs: 9000,
      headers: { 'x-return-format': 'html' },
      accept: 'text/html',
    });
    let results = parseHtml(body);
    if (results.length === 0) results = parseMarkdown(body);
    if (results.length === 0) throw new Error('пустая выдача');
    return { results };
  });
}

/* ------------------------------- Википедия ------------------------------- */

function wikiApi(lang, params) {
  const search = new URLSearchParams({ format: 'json', origin: '*', ...params });
  return fetchJson(`https://${lang}.wikipedia.org/w/api.php?${search}`, { timeoutMs: 7000 });
}

export async function wikiSearch(query, lang, page = 1) {
  const key = `wiki:${lang}:${page}:${query.toLowerCase()}`;
  return cached(key, async () => {
    const offset = Math.max(0, (page - 1) * WIKI_LIMIT);
    const data = await wikiApi(lang, {
      action: 'query',
      list: 'search',
      srsearch: query,
      srlimit: String(WIKI_LIMIT),
      sroffset: String(offset),
      srprop: 'snippet|wordcount',
      srinfo: 'totalhits',
      utf8: '1',
    });
    const hits = data?.query?.search || [];
    const total = data?.query?.searchinfo?.totalhits ?? hits.length;
    return {
      lang,
      total,
      items: hits.map((hit) => {
        const text = String(hit.snippet || '')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        return {
          title: hit.title,
          url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(String(hit.title).replace(/ /g, '_'))}`,
          // Википедия отдаёт фрагмент с середины фразы — показываем это явно.
          snippet: /^[A-ZА-ЯЁ«"(]/.test(text) ? text : `…${text}`,
        };
      }),
    };
  });
}

export async function wikiTop(query, lang) {
  const key = `wikitop:${lang}:${query.toLowerCase()}`;
  return cached(key, async () => {
    const data = await wikiApi(lang, {
      action: 'query',
      generator: 'search',
      gsrsearch: query,
      gsrlimit: '1',
      prop: 'extracts|pageimages',
      exintro: '1',
      explaintext: '1',
      redirects: '1',
      piprop: 'thumbnail',
      pithumbsize: '320',
      utf8: '1',
    });
    const pages = Object.values(data?.query?.pages || {});
    const page = pages[0];
    if (!page || !page.extract) return null;
    return {
      title: page.title,
      extract: page.extract,
      url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(String(page.title).replace(/ /g, '_'))}`,
      thumb: page.thumbnail?.source || '',
      lang,
    };
  });
}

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
