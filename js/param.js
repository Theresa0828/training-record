// One number to set, such as weight, reps or sets. Each sits in its own box with a picture and a name on top,
// so the boxes can be told apart at a glance, and minus never looks like plus.
import { h } from './dom.js';
import { icon } from './icons.js';

/** 左 or 右 with a circled L or R, since the two characters look alike at a glance (v62, 2026-12-06). */
export function sideMark(side, withWord = true) {
  const letter = side === 'R' ? 'R' : 'L';
  const mark = h('i', { class: 'side-mark', 'aria-hidden': 'true' }, letter);
  return withWord ? h('span', { class: 'side-tag' }, side === 'R' ? '右' : '左', mark) : mark;
}

/** [['L', '8×10'], ['R', '6×6']] as 左Ⓛ 8×10・右Ⓡ 6×6, for the pages that list the two sides. */
export function sidesNode(parts) {
  return parts.flatMap(([side, text], i) => [i ? '・' : '', sideMark(side), ` ${text}`]).filter(Boolean);
}

/**
 * steps: the step sizes on each side, smallest first, e.g. [1, 2] gives −2 −1 value +1 +2.
 * onTap, when given, lets the value be typed directly.
 */
export function paramTile({ name = '', label, iconName, value, text = String(value), unit = '', steps, onStep, onTap, min, max, bump = false, className = '', sides = null, unitSwitch = null }) {
  const stepButton = (delta) => h('button', {
    type: 'button',
    class: `btn param-step ${delta < 0 ? 'is-minus' : 'is-plus'}`,
    'data-repeat': true,
    disabled: (delta < 0 && min !== undefined && value <= min) || (delta > 0 && max !== undefined && value >= max),
    'aria-label': `${name} ${sideWord}${label} ${delta > 0 ? '加' : '減'} ${Math.abs(delta)}`.trim(),
    onclick: () => onStep(delta),
  }, `${delta > 0 ? '+' : '−'}${steps.length > 1 || Math.abs(delta) !== 1 ? Math.abs(delta) : ''}`);
  // 左右 inside the box (v62, 2026-12-06): with neither side picked a change goes to both; L or R changes that side only.
  const sideWord = sides?.pick === 'L' ? '左邊' : sides?.pick === 'R' ? '右邊' : '';
  const shown = sides?.pick === 'L' || sides?.pick === 'R'
    ? [h('span', { class: 'side-now' }, sideMark(sides.pick, false)), text, unit ? h('small', {}, unit) : '']
    : sides?.pair
      ? [h('span', { class: 'side-pair' }, sideMark('L', false), sides.pair[0], h('span', { class: 'side-slash' }, '/'), sideMark('R', false), sides.pair[1]), unit ? h('small', {}, unit) : '']
      : [text, unit ? h('small', {}, unit) : ''];
  const spoken = sides?.pair && !sideWord ? `左邊 ${sides.pair[0]}${unit}，右邊 ${sides.pair[1]}${unit}` : `${sideWord ? `${sideWord} ` : ''}${text}${unit}`;
  const valueEl = onTap
    ? h('button', { type: 'button', class: `param-value value-tap${bump ? ' bump' : ''}`, 'aria-label': `${name} ${label} ${spoken}，點一下直接輸入`.trim(), onclick: onTap }, ...shown)
    : h('span', { class: `param-value${bump ? ' bump' : ''}`, 'aria-label': `${name} ${label} ${spoken}`.trim() }, ...shown);
  return h('div', { class: `param ${className}`.trim(), role: 'group', 'aria-label': label },
    h('div', { class: 'param-head' }, icon(iconName),
      // 次數｜秒數 in place of the name (2026-12-11): any exercise can count seconds; the picked one is the box's name.
      // `words` (2026-12-16): the 有氧 time box switches 分｜秒 the same way, its name kept beside it (`withLabel`).
      unitSwitch?.withLabel && h('span', {}, label),
      unitSwitch
        ? h('span', { class: 'unit-switch', role: 'group', 'aria-label': `${name} ${unitSwitch.aria || '記次數或秒數'}`.trim() },
          (unitSwitch.words || [['次數', false], ['秒數', true]]).map(([word, timed]) => h('button', {
            type: 'button',
            class: 'unit-switch-btn',
            'aria-pressed': unitSwitch.timed === timed ? 'true' : 'false',
            'aria-label': unitSwitch.timed === timed ? `${name} 現在記${word}`.trim() : `${name} 改記${word}`.trim(),
            onclick: () => { if (unitSwitch.timed !== timed) unitSwitch.onPick(timed); },
          }, word)))
        : h('span', {}, label),
      sides && h('span', { class: 'side-pick', role: 'group', 'aria-label': `${label}分左右` },
        ['L', 'R'].map((key) => h('button', {
          type: 'button',
          class: 'side-pick-btn',
          'aria-pressed': sides.pick === key ? 'true' : 'false',
          'aria-label': sides.pick === key ? `${name} ${label}改回兩邊一起改` : `${name} 只改${key === 'L' ? '左邊' : '右邊'}${label}`,
          onclick: () => sides.onPick(sides.pick === key ? 'B' : key),
        }, sideMark(key, false))))),
    h('div', { class: 'param-controls' },
      [...steps].reverse().map((s) => stepButton(-s)),
      valueEl,
      steps.map((s) => stepButton(s))));
}

/** A box like the others whose value opens a chooser, for the spring setting. */
export function paramChoice({ label, iconName, text, ariaLabel, onTap }) {
  return h('div', { class: 'param', role: 'group', 'aria-label': label },
    h('div', { class: 'param-head' }, icon(iconName), h('span', {}, label)),
    h('button', { type: 'button', class: 'btn param-choice', 'aria-label': ariaLabel, onclick: onTap }, text));
}
