/* Пасхалки: 67, MetroDown и MetroSearch 1998 */

import { el } from './state.js';
import { toast } from './share.js';

const clean = (value) => value.trim().toLowerCase().replace(/\s+/g, ' ');

export function resetEggs() {
  el.html.classList.remove('egg-67', 'egg-1998');
  el.body.classList.remove('is-flipped');
}

export function bindEggs() {
  el.input?.addEventListener('input', () => {
    const word = clean(el.input.value);
    if (!word) return;

    if (word === '67') {
      el.input.value = '67';
      el.html.classList.add('egg-67');
      toast('6 7 — весь текст теперь 67');
      setTimeout(() => el.html.classList.remove('egg-67'), 2800);
      return;
    }

    if (word === 'metrodown') {
      el.input.value = '';
      el.body.classList.toggle('is-flipped');
      toast(el.body.classList.contains('is-flipped') ? 'MetroDown — экран перевёрнут' : 'Всё вернулось на место');
      return;
    }

    if (word === 'metrosearch 1998' || word === 'metrosearch1998') {
      el.input.value = '';
      el.html.classList.add('egg-1998');
      toast('MetroSearch 1998 — добро пожаловать в девяностые');
    }
  });

  window.addEventListener('popstate', () => {
    if (!new URLSearchParams(location.search).get('q')) resetEggs();
  });
}
