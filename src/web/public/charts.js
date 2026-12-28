/**
 * The pictures on the overview: a ring that counts down, the limits and the calendar. Each one also says in
 * words what it shows. For single days, the calendar leaves that to the plan and the history.
 */
import { el } from './shared.js';
import { dayName, duration, number, t } from './words.js';

/** @import { OutputOf } from '../../shared/protocol.ts' */
/** @typedef {NonNullable<OutputOf<'overview'>['connections'][number]['calendar']>} Calendar */

/** So many days the calendar looks back, and just as many ahead. */
const SPAN = 14;

/** Where each day of the calendar begins, and where the last one ends. By the calendar and not by hours, because some days have 23 or 25. @param {number} [time] */
export function dayStarts(time = Date.now()) {
  const now = new Date(time);
  return Array.from({ length: 2 * SPAN + 2 }, (_, index) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + index - SPAN).getTime());
}

/** @param {string} tag @param {Record<string, string | number>} attributes @param {...Node} children */
function shape(tag, attributes, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  node.append(...children);
  return node;
}

/** @typedef {'empty' | 'full' | 'spinning' | { from: number, until: number }} Ring */
/** Only a sign. What it means stands beside it. @param {Ring} show */
export function ring(show) {
  const circle = { cx: 38, cy: 38, r: 33 };
  const value = shape('circle', { ...circle, class: 'value', pathLength: 100, 'stroke-dasharray': show === 'spinning' ? '25 100' : '100 100' });
  return shape(
    'svg',
    { class: show === 'spinning' ? 'ring spinning' : 'ring', viewBox: '0 0 76 76', 'aria-hidden': 'true', ...(typeof show === 'object' ? { 'data-from': show.from, 'data-until': show.until } : {}) },
    shape('circle', { ...circle, class: 'track' }),
    ...(show === 'empty' ? [] : [value]),
  );
}

/** The time that is left until then. `tick` keeps it right. @param {number} until */
export const countdown = (until) => el('p', { class: 'big until', role: 'timer', 'data-until': until });

/** Sets everything in there that counts down to this moment. @param {Element} root @param {number} now */
export function tick(root, now) {
  for (const node of /** @type {NodeListOf<HTMLElement>} */ (root.querySelectorAll('.until'))) {
    const left = Number(node.dataset.until) - now;
    const text = left > 0 ? duration(left) : t('soon');
    if (node.textContent !== text) node.textContent = text;
  }
  for (const node of /** @type {NodeListOf<SVGElement>} */ (root.querySelectorAll('.ring'))) {
    const { from, until } = node.dataset;
    if (from === undefined || until === undefined) continue;
    const part = Math.min(Math.max((now - Number(from)) / (Number(until) - Number(from)), 0), 1);
    node.querySelector('.value')?.setAttribute('stroke-dasharray', `${(part * 100).toFixed(1)} 100`);
  }
}

/** How much of a limit is used up: boxes for the hour, a bar for the day. @param {'hour' | 'day'} span @param {number} used @param {number} limit */
export function limitView(span, used, limit) {
  const text = t(span === 'hour' ? 'usedHour' : 'usedDay', used, limit);
  const filled = el('i', { class: 'on' });
  filled.style.setProperty('width', `${Math.min(used / limit, 1) * 100}%`);
  return el(
    'div',
    { class: used >= limit ? 'limit full' : 'limit', role: 'img', 'aria-label': text, title: text },
    el('span', { class: 'soft' }, t(span === 'hour' ? 'hourShort' : 'dayShort')),
    span === 'hour' ? el('span', { class: 'pips' }, Array.from({ length: limit }, (_, index) => el('i', { class: index < used && 'on' }))) : el('span', { class: 'meter' }, filled),
    el('b', {}, number(used), el('span', {}, ` / ${number(limit)}`)),
  );
}

/**
 * What was searched on each day, and what is planned. Pointing at a day names its numbers.
 * @param {Calendar} calendar
 * @param {readonly number[]} starts
 * @param {{ loading: number, isDry: boolean, href: string }} options isDry: nothing of that is going to happen as things stand
 */
export function calendarView({ days, later }, starts, { loading, isDry, href }) {
  const top = Math.max(1, ...days.map(({ searches, planned }) => searches + planned));
  /** @param {'searches' | 'grabbed' | 'planned'} name */
  const sum = (name) => days.reduce((all, day) => all + day[name], 0);
  const past = t('searchedIn', sum('searches'), sum('grabbed'), SPAN);
  const ahead = t('plannedIn', sum('planned'), later, loading);
  const today = t('dayNow', days[SPAN]?.searches ?? 0, days[SPAN]?.planned ?? 0);
  /** @param {'done' | 'todo'} name @param {number} count */
  const column = (name, count) => {
    const node = el('i', { class: name });
    node.style.setProperty('height', `${(count / top) * 100}%`);
    return count > 0 && node;
  };
  return el(
    'div',
    { class: isDry ? 'calendar dry' : 'calendar' },
    el('div', { class: 'caption' }, el('span', { class: 'past' }, past), sum('planned') + later + loading > 0 ? el('a', { href }, ahead) : el('span', { class: 'soft' }, ahead)),
    el(
      'div',
      { class: 'time', role: 'img', 'aria-label': `${past}. ${ahead}. ${today}.` },
      days.map(({ searches, grabbed, planned }, index) =>
        el(
          'span',
          {},
          el('b', {}, index === SPAN ? today : `${dayName(starts[index] ?? 0)}: ${index < SPAN ? t('dayPast', searches, grabbed) : t('dayAhead', planned)}`),
          column('todo', planned),
          column('done', searches),
        ),
      ),
    ),
    el('div', { class: 'axis soft', 'aria-hidden': 'true' }, el('span', {}, t('daysAgo', SPAN)), el('b', {}, t('today')), el('span', {}, t('daysAhead', SPAN))),
  );
}
