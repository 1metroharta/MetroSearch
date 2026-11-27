/* Веб-выдача (открытый индекс), Википедия, подсказки */

import { REGION, cached, fetchJson, fetchText, hostOf } from './util.js';
import { WIKI_LIMIT } from './state.js';

const READER = 'https://r.jina.ai/';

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
    const snippet = node.querySelector('.result__snippet');
    const shown = node.querySelector('.result__url');
    out.push({
      url,
      host: hostOf(url),
      title: anchor.textContent.replace(/\s+/g, ' ').trim(),
      snippet: snippet ? snippet.textContent.replace(/\s+/g, ' ').trim() : '',
      display: shown ? shown.textContent.replace(/\s+/g, ' ').trim() : '',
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
    out.push({ url, host: hostOf(url), title: match[1].trim(), snippet, display: '' });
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

export function wikiApi(lang, params) {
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
    const page = Object.values(data?.query?.pages || {})[0];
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

export async function suggest(query, lang) {
  const key = `sug:${lang}:${query.toLowerCase()}`;
  return cached(key, async () => {
    const data = await wikiApi(lang, { action: 'opensearch', search: query, limit: '8', namespace: '0' });
    const titles = Array.isArray(data?.[1]) ? data[1] : [];
    const descriptions = Array.isArray(data?.[2]) ? data[2] : [];
    return titles.map((title, index) => ({ title, hint: descriptions[index] || '' }));
  });
}
