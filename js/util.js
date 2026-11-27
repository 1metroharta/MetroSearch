/* Общие утилиты: экранирование, токены, предложения, сеть и кэш. */

export const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });

export const REGION = {
  ru: 'ru-ru', uk: 'ua-uk', be: 'by-be', kk: 'kz-kk', en: 'us-en', de: 'de-de', fr: 'fr-fr',
  es: 'es-es', it: 'it-it', pt: 'br-pt', pl: 'pl-pl', nl: 'nl-nl', tr: 'tr-tr', cs: 'cz-cs',
  sv: 'se-sv', ja: 'jp-jp', zh: 'cn-zh', ko: 'kr-kr', ar: 'xa-ar', he: 'il-he', hi: 'in-hi',
  id: 'id-id', vi: 'vn-vn',
};

const STOP = new Set([
  'best', 'the', 'and', 'for', 'with', 'from', 'that', 'this', 'what', 'how', 'are', 'vs',
  'как', 'что', 'для', 'или', 'это', 'мне', 'где', 'чем', 'купить', 'near', 'me',
]);

export function detectLang(query) {
  const q = String(query || '');
  if (/[\u0400-\u04ff]/.test(q)) return 'ru';
  if (/[\u4e00-\u9fff]/.test(q)) return 'zh';
  if (/[\u3040-\u30ff]/.test(q)) return 'ja';
  if (/[\uac00-\ud7af]/.test(q)) return 'ko';
  if (/[\u0600-\u06ff]/.test(q)) return 'ar';
  if (/[\u0590-\u05ff]/.test(q)) return 'he';
  if (/[\u0900-\u097f]/.test(q)) return 'hi';
  return 'en';
}

export function tokensOf(query) {
  return [
    ...new Set(
      String(query)
        .toLowerCase()
        .replace(/ё/g, 'е')
        .split(/[^\p{L}\p{N}]+/u)
        .filter((word) => word.length >= 3 && !STOP.has(word)),
    ),
  ];
}

export function highlight(text, tokens) {
  if (!tokens.length) return esc(text);
  const stems = tokens.map((t) => t.slice(0, Math.max(4, t.length - 2)));
  return String(text)
    .split(/(\s+)/)
    .map((chunk) => {
      const flat = chunk.toLowerCase().replace(/ё/g, 'е');
      if (flat.length >= 3 && stems.some((stem) => flat.includes(stem))) {
        return `<mark>${esc(chunk)}</mark>`;
      }
      return esc(chunk);
    })
    .join('');
}

export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function pathOf(url) {
  try {
    const parsed = new URL(url);
    return parsed.pathname === '/' ? '' : parsed.pathname + parsed.search;
  } catch {
    return '';
  }
}

// \b в JS не работает для кириллицы, поэтому границу слова задаём явно.
const ABBREV =
  /(^|[\s(«"'—–-])((?:им|г|гг|ул|д|т|п|ст|рис|см|др|просп|пер|кв|руб|млн|млрд|тыс|вв|н|э|с|до|ок|напр|тов|акад|проф|англ|рус|лат|араб|нид|нем|фр|итал|исп|греч)\.)(?=\s)/gi;

export function sentences(text) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  // Прячем точки в сокращениях и инициалах, чтобы не резать фразу посередине.
  const masked = clean
    .replace(ABBREV, (match, prefix, abbr) => `${prefix}${abbr.slice(0, -1)}\u0001 `)
    .replace(/(\d)\.(\d)/g, '$1\u0001$2')
    .replace(/(^|[\s(])([А-ЯЁ])\.(?=\s*[А-ЯЁ][а-яё])/g, '$1$2\u0001');
  return (masked.match(/[^.!?…]+[.!?…]+|[^.!?…]+$/g) || [])
    .map((sentence) => sentence.replace(/\u0001/g, '.').trim())
    .filter((sentence) => sentence.length > 1);
}

export function clampSummary(text, max = 360) {
  const clean = String(text).replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const stop = cut.lastIndexOf('. ');
  if (stop > 160) return cut.slice(0, stop + 1);
  const space = cut.lastIndexOf(' ');
  return `${cut.slice(0, space > 0 ? space : max).replace(/[,;:—–-]$/, '')}…`;
}

/* ------------------------------- сеть ---------------------------------- */

export function timeout(ms) {
  if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}

export async function fetchText(url, { timeoutMs = 9000, headers = {}, accept } = {}) {
  const response = await fetch(url, {
    signal: timeout(timeoutMs),
    headers: { ...(accept ? { accept } : {}), ...headers },
    referrerPolicy: 'no-referrer-when-downgrade',
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

export async function fetchJson(url, options) {
  const text = await fetchText(url, { ...options, accept: 'application/json' });
  return JSON.parse(text);
}

/* -------------------------------- кэш ---------------------------------- */

const memory = new Map();
const TTL = 1000 * 60 * 60;

function readCache(key) {
  const hot = memory.get(key);
  if (hot && Date.now() - hot.at < TTL) return hot.value;
  try {
    const raw = localStorage.getItem(`ms:${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - parsed.at > TTL) return null;
    memory.set(key, parsed);
    return parsed.value;
  } catch {
    return null;
  }
}

function writeCache(key, value) {
  const entry = { at: Date.now(), value };
  memory.set(key, entry);
  try {
    localStorage.setItem(`ms:${key}`, JSON.stringify(entry));
  } catch {
    /* приватный режим — обойдёмся памятью */
  }
}

export async function cached(key, producer) {
  const hit = readCache(key);
  if (hit !== null && hit !== undefined) {
    // Источники возвращают и объекты, и массивы — помечаем кэш аккуратно.
    if (Array.isArray(hit)) return Object.assign(hit.slice(), { fromCache: true });
    return { ...hit, fromCache: true };
  }
  const value = await producer();
  if (value !== null && value !== undefined) writeCache(key, value);
  return value;
}
