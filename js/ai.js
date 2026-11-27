/* Metro AI: собирает короткий ответ из открытых источников и печатает его. */

import { clampSummary, esc, sentences, tokensOf } from './util.js';
import { $, reduceMotion } from './state.js';

export const SPARKLE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l1.9 5.1 5.1 1.9-5.1 1.9L12 16.6l-1.9-5.1L5 9.6l5.1-1.9L12 2.6z" fill="currentColor"/><path d="M18.5 15.2l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9.9-2.4z" fill="currentColor" opacity=".7"/></svg>`;

export function buildAnswer(query, wiki, results) {
  const tokens = tokensOf(query);
  const sources = [];
  let summary = '';
  let facts = [];

  // Ответ по статье берём только если она действительно про запрос.
  const stem = (token) => token.slice(0, Math.max(4, token.length - 2));
  const titleHay = String(wiki?.title || '').toLowerCase();
  const bodyHay = String(wiki?.extract || '').slice(0, 260).toLowerCase();
  const titleHits = tokens.filter((token) => titleHay.includes(stem(token))).length;
  const bodyHits = tokens.filter((token) => bodyHay.includes(stem(token))).length;
  const wikiOk =
    wiki?.extract &&
    wiki.extract.length > 60 &&
    (tokens.length === 0 || titleHits >= 1 || bodyHits >= Math.ceil(tokens.length * 0.75));

  if (wikiOk) {
    const parts = sentences(wiki.extract);
    const leadParts = [];
    let length = 0;
    for (const sentence of parts) {
      if (leadParts.length >= 3) break;
      if (length + sentence.length > 340 && leadParts.length >= 1) break;
      leadParts.push(sentence);
      length += sentence.length + 1;
    }
    summary = leadParts.join(' ').trim();
    if (summary.length < 60) summary = `${String(wiki.extract).slice(0, 320).trim()}…`;
    const rest = parts.slice(leadParts.length);
    const lead = summary.slice(0, 40).toLowerCase();
    facts = rest
      .filter((sentence) => {
        if (sentence.length <= 30 || sentence.length >= 200) return false;
        return !sentence.toLowerCase().startsWith(lead.slice(0, 20));
      })
      .slice(0, 3)
      .map((sentence) => sentence.replace(/\s+/g, ' '));
    sources.push({ title: wiki.title, url: wiki.url, host: 'wikipedia.org' });
  }

  if (results && results.length) {
    if (!summary) {
      const scored = results
        .map((item) => {
          const haystack = `${item.title} ${item.snippet}`.toLowerCase();
          const score = tokens.reduce((sum, token) => {
            const needle = stem(token);
            return sum + (haystack.includes(needle) ? 1 : 0);
          }, 0);
          return { item, score };
        })
        .sort((a, b) => b.score - a.score);
      const best = scored
        .slice(0, 2)
        .map((row) => row.item)
        .filter(Boolean);
      const text = best
        .map((item) => (item.snippet || item.title).replace(/\s+/g, ' '))
        .filter(Boolean)
        .join(' ');
      summary =
        sentences(text).slice(0, 2).join(' ') ||
        `По запросу «${query}» есть материалы в открытых источниках.`;
      if (summary.length > 340) summary = `${summary.slice(0, 335).trim()}…`;
    }
    for (const item of results.slice(0, 3)) {
      if (sources.some((source) => source.url === item.url)) continue;
      sources.push({ title: item.title, url: item.url, host: item.host });
    }
  }

  if (!summary) return null;
  return { summary: clampSummary(summary), facts: facts.slice(0, 3), sources: sources.slice(0, 4) };
}

export function typewrite(node, text, done) {
  if (reduceMotion || !node) {
    if (node) node.textContent = text;
    done?.();
    return;
  }
  node.textContent = '';
  const caret = document.createElement('span');
  caret.className = 'ai__caret';
  node.append(caret);
  const chunks = text.split(/(\s+)/);
  let index = 0;
  const step = () => {
    if (!node.isConnected) return;
    caret.insertAdjacentText('beforebegin', chunks.slice(index, index + 2).join(''));
    index += 2;
    if (index < chunks.length) {
      setTimeout(step, 14);
    } else {
      caret.remove();
      done?.();
    }
  };
  step();
}

export function aiCardSkeleton() {
  return `<section class="ai" id="aiCard">
  <div class="ai__head">
    <span class="ai__badge">${SPARKLE} Metro AI</span>
    <span class="ai__status" id="aiStatus">читаю источники…</span>
  </div>
  <div class="ai__skeleton"><span class="sk"></span><span class="sk"></span><span class="sk"></span></div>
</section>`;
}

export function aiCardContent(answer) {
  return `<div class="ai__head">
    <span class="ai__badge">${SPARKLE} Metro AI</span>
    <span class="ai__status is-done">ответ по открытым источникам</span>
  </div>
  <p class="ai__text" id="aiText"></p>
  ${
    answer.facts.length
      ? `<ul class="ai__facts">${answer.facts
          .map(
            (fact, index) =>
              `<li style="animation-delay:${220 + index * 90}ms">${esc(fact)}</li>`,
          )
          .join('')}</ul>`
      : ''
  }
  ${
    answer.sources.length
      ? `<div class="ai__sources">${answer.sources
          .map(
            (source) =>
              `<a class="ai__source" href="${esc(source.url)}" target="_blank" rel="noopener"><span>${esc(
                source.host || source.title,
              )}</span></a>`,
          )
          .join('')}</div>`
      : ''
  }`;
}

export function paintAnswer(answer) {
  const card = $('#aiCard');
  if (!card) return;
  card.innerHTML = aiCardContent(answer);
  typewrite($('#aiText'), answer.summary);
}

export function removeAiCard() {
  const card = $('#aiCard');
  if (!card) return;
  card.innerHTML = `<div class="ai__head">
    <span class="ai__badge">${SPARKLE} Metro AI</span>
    <span class="ai__status">нечего добавить — смотрите ссылки ниже</span>
  </div>`;
}
