/* Погода (Open-Meteo) и новости (RSS через прокси) */

import { PROXY, cached, detectLang, fetchJson, fetchText, timeAgo } from './util.js';

export const WX_CODES = {
  0: ['☀️', 'ясно'], 1: ['🌤️', 'малооблачно'], 2: ['⛅', 'переменно'], 3: ['☁️', 'облачно'],
  45: ['🌫️', 'туман'], 48: ['🌫️', 'изморозь'], 51: ['🌦️', 'морось'], 53: ['🌦️', 'морось'],
  55: ['🌧️', 'морось'], 61: ['🌧️', 'дождь'], 63: ['🌧️', 'дождь'], 65: ['🌧️', 'ливень'],
  66: ['🌧️', 'ледяной'], 67: ['🌧️', 'ледяной'], 71: ['🌨️', 'снег'], 73: ['🌨️', 'снег'],
  75: ['❄️', 'снегопад'], 77: ['🌨️', 'крупа'], 80: ['🌦️', 'ливень'], 81: ['🌦️', 'ливень'],
  82: ['⛈️', 'ливень'], 85: ['🌨️', 'снег'], 86: ['🌨️', 'снег'], 95: ['⛈️', 'гроза'],
  96: ['⛈️', 'гроза'], 99: ['⛈️', 'гроза'],
};

export const wxOf = (code) => WX_CODES[code] || ['🌡️', 'погода'];

function coords() {
  return new Promise((resolve) => {
    const fallback = () => resolve({ lat: 55.7558, lon: 37.6173, city: 'Москва' });
    if (!navigator.geolocation) {
      fallback();
      return;
    }
    let settled = false;
    const done = (value) => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };
    navigator.geolocation.getCurrentPosition(
      (pos) => done({ lat: pos.coords.latitude, lon: pos.coords.longitude, city: '' }),
      () => done({ lat: 55.7558, lon: 37.6173, city: 'Москва' }),
      { timeout: 6000, maximumAge: 900000 },
    );
    setTimeout(() => done({ lat: 55.7558, lon: 37.6173, city: 'Москва' }), 6500);
  });
}

async function placeName(lat, lon) {
  const search = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    format: 'jsonv2',
    zoom: '10',
    'accept-language': 'ru',
  });
  const data = await fetchJson(`https://nominatim.openstreetmap.org/reverse?${search}`, { timeoutMs: 6000 });
  const address = data?.address || {};
  return address.city || address.town || address.village || address.state || data?.name || '';
}

export async function weather() {
  return cached('weather:v1', async () => {
    const spot = await coords();
    const params = new URLSearchParams({
      latitude: spot.lat.toFixed(3),
      longitude: spot.lon.toFixed(3),
      current: 'temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min',
      timezone: 'auto',
      forecast_days: '4',
    });
    const data = await fetchJson(`https://api.open-meteo.com/v1/forecast?${params}`, { timeoutMs: 7000 });
    const city = spot.city || (await placeName(spot.lat, spot.lon).catch(() => '')) || 'Ваш город';
    const daily = data?.daily || {};
    return {
      city,
      temp: Math.round(data?.current?.temperature_2m ?? 0),
      wind: Math.round(data?.current?.wind_speed_10m ?? 0),
      humidity: Math.round(data?.current?.relative_humidity_2m ?? 0),
      code: data?.current?.weather_code ?? 0,
      days: (daily.time || []).slice(1, 4).map((day, index) => ({
        date: day,
        code: daily.weather_code?.[index + 1] ?? 0,
        max: Math.round(daily.temperature_2m_max?.[index + 1] ?? 0),
        min: Math.round(daily.temperature_2m_min?.[index + 1] ?? 0),
      })),
      at: Date.now(),
    };
  });
}

function rssUrl(query, lang) {
  const locale = lang === 'ru' ? { hl: 'ru', gl: 'RU', ceid: 'RU:ru' } : { hl: 'en-US', gl: 'US', ceid: 'US:en' };
  const params = new URLSearchParams(locale);
  const base = query ? 'https://news.google.com/rss/search' : 'https://news.google.com/rss';
  if (query) params.set('q', query);
  return `${base}?${params.toString()}`;
}

function parseRss(xml, limit) {
  const nodes = [...xml.querySelectorAll('item')];
  return nodes.slice(0, limit).map((item) => {
    const title = item.querySelector('title')?.textContent || '';
    const link = item.querySelector('link')?.textContent || '';
    const date = item.querySelector('pubDate')?.textContent || '';
    const source = item.querySelector('source')?.textContent || '';
    return {
      title: title.replace(/\s+-\s+[^-]+$/, '').trim(),
      url: link.trim(),
      source: source.trim() || 'новости',
      date,
      ago: date ? timeAgo(date) : '',
    };
  });
}

export async function newsFeed(query, lang = 'ru', limit = 8) {
  const key = `news:${lang}:${query || 'top'}:${limit}`;
  return cached(key, async () => {
    const xml = await fetchText(PROXY + encodeURIComponent(rssUrl(query, lang)), { timeoutMs: 9000 });
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const items = parseRss(doc, limit);
    if (!items.length) throw new Error('пусто');
    return { items };
  });
}

export async function newsFor(query) {
  return newsFeed(query, detectLang(query), 18);
}
