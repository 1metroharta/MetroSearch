/* Линия маршрута: погода, новости и матчи */

import { el, state } from './state.js';
import { newsFeed, weather, wxOf } from './feeds.js';
import { matches } from './sports.js';
import { esc } from './util.js';

const ICON = {
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  news: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 9h7M7 12.5h10M7 16h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  ball: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.4l3.4 2.5-1.3 4h-4.2l-1.3-4L12 7.4z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 7.5V12l3.2 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
};

function station(label, icon, body, index, wide = false) {
  return `<section class="station" style="--i:${index}">
  <span class="station__label">${icon} ${esc(label)}</span>
  <div class="dCard${wide ? ' dCard--wide' : ''}">${body}</div>
</section>`;
}

const skeleton = () => '<span class="sk" style="width:60%;height:14px"></span><span class="sk" style="display:block;margin-top:8px;width:80%;height:10px"></span>';

function weatherBody(data) {
  if (!data) return '<p class="dash__empty">погода недоступна</p>';
  const [emoji, word] = wxOf(data.code);
  const days = data.days
    .map(
      (day) => `<div class="wx__day">${esc(
        new Date(day.date).toLocaleDateString('ru-RU', { weekday: 'short' }),
      )}<b>${wxOf(day.code)[0]} ${day.max}°</b>${day.min}°</div>`,
    )
    .join('');
  return `<div class="wx">
    <span class="wx__icon">${emoji}</span>
    <div><div class="wx__temp">${data.temp}°</div><div class="wx__place">${esc(data.city)} · ${esc(word)}</div></div>
    <div style="margin-left:auto;text-align:right;color:var(--faint);font-size:.78rem">ветер ${data.wind} м/с<br>влажность ${data.humidity}%</div>
  </div>
  <div class="wx__days">${days}</div>`;
}

function newsBody(data) {
  if (!data || !data.items.length) return '<p class="dash__empty">новости не загрузились</p>';
  return `<div class="newsList">${data.items
    .slice(0, 5)
    .map(
      (item) => `<a class="newsItem" href="${esc(item.url)}" target="_blank" rel="noopener">${esc(
        item.title,
      )}<small>${esc(item.source)} · ${esc(item.ago)}</small></a>`,
    )
    .join('')}</div>`;
}

function sportsBody(data) {
  if (!data || !data.items.length) return '<p class="dash__empty">сегодня матчей не нашлось</p>';
  return data.items
    .map(
      (match) => `<div class="match">
      <div><div class="match__teams">${esc(match.name)}</div><div class="match__meta">${esc(
        match.league,
      )} · ${esc(match.detail || 'по расписанию')}</div></div>
      ${match.score ? `<span class="match__score${match.live ? ' is-live' : ''}">${esc(match.score)}</span>` : '<span class="match__score">—</span>'}
    </div>`,
    )
    .join('');
}

export function paintDash() {
  if (!el.dashScroll) return;
  el.dashScroll.innerHTML = `<div class="route">
  ${station('Погода', ICON.sun, skeleton(), 0)}
  ${station('Мир и ваша страна', ICON.news, skeleton(), 1)}
  ${station('Матчи', ICON.ball, skeleton(), 2)}
</div>`;

  Promise.allSettled([weather(), newsFeed('', 'ru', 5), matches()]).then(([wx, news, sport]) => {
    if (!el.dash || !el.dashScroll) return;
    const wxData = wx.status === 'fulfilled' ? wx.value : null;
    const newsData = news.status === 'fulfilled' ? news.value : null;
    const sportData = sport.status === 'fulfilled' ? sport.value : null;
    const time = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    el.dashScroll.innerHTML = `<div class="route">
  ${station('Погода', ICON.sun, weatherBody(wxData), 0)}
  ${station('Новости мира и страны', ICON.news, newsBody(newsData), 1)}
  ${station('Матчи', ICON.ball, sportsBody(sportData), 2)}
  ${station(
    'Сейчас',
    ICON.clock,
    `<div class="wx" style="align-items:baseline;gap:10px"><div class="wx__temp" style="font-size:1.9rem">${time}</div><div class="wx__place">${
      wxData ? esc(wxData.city) : 'ваш регион'
    } · данные обновляются сами</div></div>`,
    3,
  )}
</div>`;
  });
}

export function openDash() {
  if (!el.dash) return;
  state.dashOpen = true;
  el.dash.hidden = false;
  paintDash();
  requestAnimationFrame(() => el.dash.classList.add('is-open'));
  el.body.classList.add('is-locked');
}

export function closeDash() {
  if (!el.dash) return;
  state.dashOpen = false;
  el.dash.classList.remove('is-open');
  setTimeout(() => {
    if (el.dash) el.dash.hidden = true;
  }, 420);
  el.body.classList.remove('is-locked');
}

export function bindDash() {
  el.dashHint?.addEventListener('click', openDash);
  el.dashClose?.addEventListener('click', closeDash);

  let startY = 0;
  let tracking = false;
  document.addEventListener(
    'touchstart',
    (event) => {
      if (state.dashOpen || el.body.dataset.view !== 'home') return;
      startY = event.touches[0].clientY;
      tracking = true;
    },
    { passive: true },
  );
  document.addEventListener(
    'touchend',
    (event) => {
      if (!tracking) return;
      tracking = false;
      const endY = event.changedTouches[0].clientY;
      if (startY - endY > 90) openDash();
    },
    { passive: true },
  );

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && state.dashOpen) closeDash();
    if (event.key === 'ArrowUp' && !state.dashOpen && el.body.dataset.view === 'home') {
      const typing = event.target instanceof HTMLElement && event.target.tagName === 'INPUT';
      if (!typing) openDash();
    }
  });
}
