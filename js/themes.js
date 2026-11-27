/* Темы, обои и панель оформления */

import { el, store } from './state.js';
import { esc } from './util.js';
import { toast } from './share.js';

export const THEMES = [
  { id: 'light', name: 'Светлая', group: 'light', dot: '#f6f4ee' },
  { id: 'mono', name: 'Моно', group: 'light', dot: '#e3e3e7' },
  { id: 'arctic', name: 'Арктика', group: 'light', dot: '#dbe9f2' },
  { id: 'ocean', name: 'Океан', group: 'light', dot: '#cfe2ee' },
  { id: 'forest', name: 'Лес', group: 'light', dot: '#d4e2ce' },
  { id: 'sakura', name: 'Сакура', group: 'light', dot: '#f6dbe4' },
  { id: 'lavender', name: 'Лаванда', group: 'light', dot: '#e4dcf7' },
  { id: 'coffee', name: 'Кофе', group: 'light', dot: '#e8dac8' },
  { id: 'sepia', name: 'Сепия', group: 'light', dot: '#e6d9c6' },
  { id: 'retro', name: 'Ретро', group: 'light', dot: '#eee0bd' },
  { id: 'sunset', name: 'Закат', group: 'light', dot: '#f3d9c8' },
  { id: 'dark', name: 'Тёмная', group: 'dark', dot: '#262b35' },
  { id: 'neon', name: 'Неон', group: 'dark', dot: '#463c6e' },
  { id: 'cyberpunk', name: 'Киберпанк', group: 'dark', dot: '#4a3a63' },
  { id: 'terminal', name: 'Терминал', group: 'dark', dot: '#245230' },
  { id: 'emerald', name: 'Изумруд', group: 'dark', dot: '#245340' },
  { id: 'volcano', name: 'Вулкан', group: 'dark', dot: '#5c2f26' },
];

export const WALLS = [
  { id: 'auto', name: 'По теме', css: '' },
  { id: 'aurora', name: 'Аврора', css: 'radial-gradient(1000px 560px at 12% -8%, #b8ffd9 0%, transparent 58%), radial-gradient(820px 480px at 92% 4%, #c7b5ff 0%, transparent 60%), linear-gradient(160deg, #f3fff9, #eef0ff)' },
  { id: 'ocean', name: 'Глубина', css: 'radial-gradient(900px 520px at 16% -6%, #9fd8ff 0%, transparent 60%), radial-gradient(760px 460px at 96% 10%, #a8f0e6 0%, transparent 62%), linear-gradient(170deg, #f2fbff, #e4f3fb)' },
  { id: 'sunset', name: 'Закат', css: 'radial-gradient(880px 520px at 10% -8%, #ffd0a1 0%, transparent 60%), radial-gradient(760px 460px at 96% 6%, #ffb0c8 0%, transparent 60%), linear-gradient(170deg, #fff6ec, #ffe4d2)' },
  { id: 'night', name: 'Ночь', css: 'radial-gradient(960px 540px at 14% -10%, #24365c 0%, transparent 62%), radial-gradient(800px 460px at 94% 4%, #4a2440 0%, transparent 60%), linear-gradient(165deg, #101420, #0a0c12 72%)' },
  { id: 'forest', name: 'Лес', css: 'radial-gradient(900px 520px at 8% -6%, #cfeecb 0%, transparent 60%), radial-gradient(740px 460px at 96% 2%, #d8f0c0 0%, transparent 62%), linear-gradient(168deg, #f5fbf0, #e6f0dc)' },
  { id: 'neon', name: 'Неон', css: 'radial-gradient(900px 520px at 16% 0%, #4a1a80 0%, transparent 60%), radial-gradient(760px 460px at 96% 8%, #0c3f55 0%, transparent 60%), linear-gradient(165deg, #0b0815, #08070f 74%)' },
  { id: 'paper', name: 'Бумага', css: 'repeating-linear-gradient(45deg, rgba(17,19,24,.045) 0 10px, transparent 10px 20px), linear-gradient(165deg, #fbf8f1, #f1ece1)' },
  { id: 'space', name: 'Космос', css: 'radial-gradient(800px 500px at 74% 8%, rgba(255,255,255,.14) 0 1px, transparent 2px), radial-gradient(700px 460px at 20% 30%, rgba(255,255,255,.1) 0 1px, transparent 2px), radial-gradient(900px 560px at 50% -10%, #2a2350 0%, transparent 62%), linear-gradient(170deg, #0c0a1a, #05040a)' },
];

export function currentTheme() {
  return store.get('theme', 'light');
}

export function currentWall() {
  return store.get('wall', 'auto');
}

export function applyTheme(id) {
  const theme = THEMES.some((item) => item.id === id) ? id : 'light';
  el.html.dataset.theme = theme;
  store.set('theme', theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  const dark = ['dark', 'neon', 'cyberpunk', 'terminal', 'emerald', 'volcano'].includes(theme);
  if (meta) meta.setAttribute('content', dark ? '#0e1014' : '#f6f4ee');
  applyWall(currentWall());
}

export function applyWall(id) {
  const wall = WALLS.find((item) => item.id === id) || WALLS[0];
  if (wall.css) el.html.style.setProperty('--wall', wall.css);
  else el.html.style.removeProperty('--wall');
  store.set('wall', wall.id);
  const dark = ['night', 'neon', 'space'].includes(wall.id);
  el.html.style.setProperty('--wall-text', dark ? '#f4f6fb' : 'var(--ink)');
}

export function initTheme() {
  applyTheme(currentTheme());
  applyWall(currentWall());
}

export function paintPanel() {
  const panel = el.wallPanel;
  if (!panel) return;
  const theme = currentTheme();
  const wall = currentWall();
  const themes = THEMES.map(
    (item) => `<button class="themeChip${item.id === theme ? ' is-on' : ''}" type="button" data-theme-id="${esc(
      item.id,
    )}"><i style="background:${esc(item.dot)}"></i>${esc(item.name)}</button>`,
  ).join('');
  const walls = WALLS.map(
    (item) => `<button class="wallSwatch${item.id === wall ? ' is-on' : ''}" type="button" data-wall-id="${esc(
      item.id,
    )}" style="${item.css ? `background-image:${esc(item.css)}` : 'background-image:var(--wall);background:var(--paper)'}"><span>${esc(
      item.name,
    )}</span></button>`,
  ).join('');

  panel.innerHTML = `<div class="sheet__card" role="dialog" aria-label="Оформление">
  <button class="sheet__x" type="button" data-close-panel aria-label="Закрыть"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
  <h2 class="sheet__title">Оформление</h2>
  <p class="sheet__sub">Тема меняет и главную, и выдачу</p>
  <div class="themeTabs">
    <button type="button" class="is-active" data-group="all">Все темы</button>
    <button type="button" data-group="dark">Тёмные</button>
    <button type="button" data-group="light">Светлые</button>
  </div>
  <div class="themeGrid" id="themeGrid">${themes}</div>
  <h3 class="sheet__title" style="font-size:1rem;margin-top:20px">Обои главного экрана</h3>
  <div class="wallGrid">${walls}</div>
</div>`;
}

export function bindPanel(open) {
  el.wallBtn?.addEventListener('click', open);
  el.wallPanel?.addEventListener('click', (event) => {
    if (event.target.closest('[data-close-panel]') || event.target === el.wallPanel) {
      el.wallPanel.hidden = true;
      return;
    }
    const chip = event.target.closest('[data-theme-id]');
    if (chip) {
      applyTheme(chip.dataset.themeId);
      paintPanel();
      return;
    }
    const wall = event.target.closest('[data-wall-id]');
    if (wall) {
      applyWall(wall.dataset.wallId);
      paintPanel();
      toast('Обои обновлены');
      return;
    }
    const group = event.target.closest('[data-group]');
    if (group) {
      const grid = el.wallPanel.querySelector('#themeGrid');
      if (!grid) return;
      const kind = group.dataset.group;
      grid.querySelectorAll('[data-theme-id]').forEach((node) => {
        const item = THEMES.find((row) => row.id === node.dataset.themeId);
        node.hidden = kind !== 'all' && item && item.group !== kind;
      });
      el.wallPanel.querySelectorAll('[data-group]').forEach((node) => {
        node.classList.toggle('is-active', node === group);
      });
    }
  });
}

export function openPanel() {
  paintPanel();
  if (el.wallPanel) el.wallPanel.hidden = false;
}
