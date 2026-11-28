/* Веб-выдача (открытый индекс), Википедия, подсказки */

import { cached, fetchJson, fetchText, hostOf } from './util.js';
import { WIKI_LIMIT } from './state.js';

const READER = 'https://r.jina.ai/';

function plain(text) {
  return String(text ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function rowsFromFeed(text) {
  const data = JSON.parse(text);
  const items = Array.isArray(data?.items) ? data.items : [];
  return items
    .map((row) => {
      const url = String(row.link || '').replace(/^http:/i, 'https:');
      return {
        url,
        host: hostOf(url),
        title: plain(row.title).replace(/\s+-\s+[^-]{2,40}$/, ''),
        snippet: plain(row.description).slice(0, 300),
        display: '',
      };
    })
    .filter((row) => row.title && /^https?:/i.test(row.url));
}

// Свежие материалы по запросу: Google News отдаёт RSS, rss2json — читаемый JSON.
async function newsRows(query, lang) {
  const locale = lang === 'ru' ? { hl: 'ru', gl: 'RU', ceid: 'RU:ru' } : { hl: 'en-US', gl: 'US', ceid: 'US:en' };
  const params = new URLSearchParams({ ...locale, q: query });
  const feed = `https://news.google.com/rss/search?${params.toString()}`;
  const text = await fetchText(
    `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feed)}&count=20`,
    { timeoutMs: 4500 },
  );
  return rowsFromFeed(text).slice(0, 8);
}

async function wikiFallback(query, lang) {
  const data = await wikiApi(lang, {
    action: 'query',
    list: 'search',
    srsearch: query,
    srlimit: '12',
    srprop: 'snippet',
    utf8: '1',
  });
  return (data?.query?.search || []).map((hit) => ({
    url: `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(String(hit.title).replace(/ /g, '_'))}`,
    host: `${lang}.wikipedia.org`,
    title: plain(hit.title),
    snippet: plain(hit.snippet),
    display: '',
  }));
}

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
  const key = `web3:${lang}:${query.toLowerCase()}`;
  return cached(key, async () => {
    const newsPromise = newsRows(query, lang).catch(() => []);
    const wikiPromise = wikiFallback(query, lang).catch(() => []);

    // Свежие ссылки — бонус: не ждём их дольше 1,8 с.
    const fresh = await Promise.race([
      newsPromise,
      new Promise((resolve) => setTimeout(() => resolve([]), 1800)),
    ]);
    const articles = await wikiPromise;
    if (!fresh.length && !articles.length) throw new Error('пустая выдача');

    // Смешиваем: свежие ссылки и статьи Википедии, без повторов.
    const rows = [];
    const seen = new Set();
    const add = (row) => {
      const key = row.url.replace(/#.*$/, '').replace(/\/$/, '');
      if (!row.title || !key || seen.has(key)) return;
      seen.add(key);
      rows.push(row);
    };
    const max = Math.max(articles.length, fresh.length);
    for (let index = 0; index < max; index += 1) {
      if (articles[index]) add(articles[index]);
      if (articles[index + 1]) add(articles[index + 1]);
      if (fresh[index]) add(fresh[index]);
    }
    return { results: rows.slice(0, 20) };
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
