// One line chart per exercise. Tapping a point shows that class in the line above the chart.
import { h } from './dom.js';
import { sideMark } from './param.js';
import { trendScale } from './core.js';

const NS = 'http://www.w3.org/2000/svg';
const HEIGHT = 172;
const LEFT = 36;
const RIGHT = 14;
const TOP = 12;
const BOTTOM = 26;

function svg(tag, attrs, text) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  if (text !== undefined) el.textContent = text;
  return el;
}

const days = (date) => Date.parse(`${date}T00:00:00Z`) / 86400000;
const shortDate = (date) => date.slice(5).replace('-', '/');

/** metric 'weight' follows the heaviest set; 'e1rm' follows the estimated one-rep max (2026-11-17). */
export function trendChart(name, points, available = Math.min(window.innerWidth, 760) - 64, metric = 'weight') {
  // A bodyweight exercise has no weight to follow, so its chart follows the reps.
  const byReps = metric === 'weight' && points.every((p) => !p.weight);
  // A timed exercise counts seconds (2026-12-11).
  const repWord = points.some((p) => p.timed) ? '秒' : '下';
  const unit = byReps ? repWord : 'kg';
  const of = (p) => (metric === 'e1rm' ? p.e1rm : byReps ? p.reps : p.weight);
  // 單側動作左右不一樣 (2026-12-04): once the sides were written apart, each side has its own line.
  const sided = points.some((p) => p.split && p.left && p.right);
  const lines = sided ? [{ key: 'left', word: '左' }, { key: 'right', word: '右' }] : [{ key: '', word: '' }];
  const pick = (p, key) => (key ? p[key] : p);
  const value = (p, key = '') => of(pick(p, key));
  const one = (p) => (metric === 'e1rm'
    ? `推估 ${p.e1rm} kg（從 ${p.e1rmSet} 推算）`
    : byReps ? `${p.reps} ${repWord}` : `${p.weight} kg × ${p.reps} ${repWord}`);
  const describe = (p) => `${shortDate(p.date)}：${sided ? lines.map((line) => `${line.word} ${one(p[line.key])}`).join('・') : one(p)}`;
  const first = points[0];
  const last = points[points.length - 1];
  const changeOf = (key) => Math.round((value(last, key) - value(first, key)) * 10) / 10;
  const change = changeOf('');

  const width = available;
  const { low, high, ticks } = trendScale(lines.flatMap((line) => points.map((p) => value(p, line.key))));
  const start = days(first.date);
  const span = days(last.date) - start || 1;
  const x = (p) => LEFT + ((days(p.date) - start) / span) * (width - LEFT - RIGHT);
  const y = (v) => TOP + (1 - (v - low) / (high - low)) * (HEIGHT - TOP - BOTTOM);

  const chart = svg('svg', { viewBox: `0 0 ${width} ${HEIGHT}`, class: 'trend-chart', role: 'group', 'aria-label': `${name}，${points.map(describe).join('，')}` });
  for (const tick of ticks) {
    chart.append(
      svg('line', { x1: LEFT, x2: width - RIGHT, y1: y(tick), y2: y(tick), class: 'trend-grid' }),
      svg('text', { x: LEFT - 8, y: y(tick) + 4, 'text-anchor': 'end', class: 'trend-axis' }, String(tick)),
    );
  }
  chart.append(
    svg('text', { x: LEFT, y: HEIGHT - 6, class: 'trend-axis' }, shortDate(first.date)),
    svg('text', { x: width - RIGHT, y: HEIGHT - 6, 'text-anchor': 'end', class: 'trend-axis' }, shortDate(last.date)),
    ...lines.map((line) => svg('polyline', { points: points.map((p) => `${x(p)},${y(value(p, line.key))}`).join(' '), class: `trend-line${line.key === 'right' ? ' is-right' : ''}` })),
  );

  const readout = h('p', { class: 'trend-readout' });
  const dots = lines.flatMap((line) => points.map((p, i) => {
    const dot = svg('circle', { cx: x(p), cy: y(value(p, line.key)), r: 4, class: `trend-dot${line.key === 'right' ? ' is-right' : ''}` });
    dot.dataset.index = String(i);
    return dot;
  }));
  chart.append(...dots);
  const select = (index) => {
    readout.textContent = describe(points[index]);
    dots.forEach((dot) => {
      const on = Number(dot.dataset.index) === index;
      dot.setAttribute('r', on ? 7 : 4);
      dot.classList.toggle('is-on', on);
    });
  };
  // Each point owns the space up to halfway to its neighbours, so a finger never has to hit the dot itself.
  points.forEach((p, i) => {
    const from = i === 0 ? 0 : (x(points[i - 1]) + x(p)) / 2;
    const to = i === points.length - 1 ? width : (x(p) + x(points[i + 1])) / 2;
    const hit = svg('rect', { x: from, y: 0, width: to - from, height: HEIGHT, class: 'trend-hit', 'data-tap': '', role: 'button', tabindex: 0, 'aria-label': describe(p) });
    hit.addEventListener('click', () => select(i));
    hit.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      select(i);
    });
    chart.append(hit);
  });
  select(points.length - 1);

  return h('section', { class: 'trend-card' },
    h('div', { class: 'trend-head' },
      h('h3', { class: 'trend-name' }, name),
      sided
        ? h('span', { class: 'trend-now is-sided' }, sideMark('L'), ` ${value(last, 'left')}・`, sideMark('R'), ` ${value(last, 'right')}`, h('small', {}, ` ${unit}`))
        : h('span', { class: 'trend-now' }, String(value(last)), h('small', {}, ` ${unit}`))),
    h('p', { class: 'trend-change' }, sided
      ? `最近 ${points.length} 次 ${lines.map((line) => `${line.word}${changeText(changeOf(line.key), unit)}`).join('、')}`
      : change === 0
        ? `最近 ${points.length} 次持平`
        : `最近 ${points.length} 次${change > 0 ? '增加' : '減少'} ${Math.abs(change)} ${unit}`),
    sided && h('p', { class: 'trend-legend' },
      h('span', {}, h('i', { class: 'trend-key' }), sideMark('L')), h('span', {}, h('i', { class: 'trend-key is-right' }), sideMark('R'))),
    chart,
    readout);
}

function changeText(change, unit) {
  return change === 0 ? '持平' : `${change > 0 ? '增加' : '減少'} ${Math.abs(change)} ${unit}`;
}

/** Training volume per class as thin bars; tapping a bar names its class. */
// opts (v82, 有氧): the same bars for another number per class, with its own title, unit and note.
export function volumeChart(points, available = Math.min(window.innerWidth, 760) - 64, opts = {}) {
  const { title = '每堂訓練量', unit = 'kg', note = '每組重量 × 次數加總，彈力帶與皮拉提斯不算' } = opts;
  const width = available;
  const { high, ticks } = trendScale([0, ...points.map((p) => p.volume)]);
  const plot = width - LEFT - RIGHT;
  const slot = plot / points.length;
  const barWidth = Math.max(6, Math.min(28, slot * 0.6));
  const y = (v) => TOP + (1 - v / high) * (HEIGHT - TOP - BOTTOM);
  const base = y(0);
  const label = (v) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(Math.round(v * 10) / 10));
  const describe = (p) => `${shortDate(p.date)}：${p.volume.toLocaleString()} ${unit}`;
  const chart = svg('svg', { viewBox: `0 0 ${width} ${HEIGHT}`, class: 'trend-chart', role: 'group', 'aria-label': `${title}，${points.map(describe).join('，')}` });
  for (const tick of ticks) {
    chart.append(
      svg('line', { x1: LEFT, x2: width - RIGHT, y1: y(tick), y2: y(tick), class: 'trend-grid' }),
      svg('text', { x: LEFT - 8, y: y(tick) + 4, 'text-anchor': 'end', class: 'trend-axis' }, label(tick)),
    );
  }
  const first = points[0];
  const last = points[points.length - 1];
  chart.append(svg('text', { x: LEFT + slot / 2, y: HEIGHT - 6, 'text-anchor': 'middle', class: 'trend-axis' }, shortDate(first.date)));
  if (points.length > 1) chart.append(svg('text', { x: LEFT + slot * (points.length - 0.5), y: HEIGHT - 6, 'text-anchor': 'middle', class: 'trend-axis' }, shortDate(last.date)));
  const readout = h('p', { class: 'trend-readout' });
  // Rounded top, square foot on the baseline.
  const barPath = (cx, top) => {
    const left = cx - barWidth / 2;
    const r = Math.min(4, barWidth / 2, base - top);
    return `M${left},${base}V${top + r}Q${left},${top} ${left + r},${top}H${left + barWidth - r}Q${left + barWidth},${top} ${left + barWidth},${top + r}V${base}Z`;
  };
  const bars = points.map((p, i) => svg('path', { d: barPath(LEFT + slot * (i + 0.5), y(p.volume)), class: 'volume-bar' }));
  chart.append(...bars);
  const select = (index) => {
    readout.textContent = describe(points[index]);
    bars.forEach((bar, i) => bar.classList.toggle('is-on', i === index));
  };
  points.forEach((p, i) => {
    const hit = svg('rect', { x: LEFT + slot * i, y: 0, width: slot, height: HEIGHT, class: 'trend-hit', 'data-tap': '', role: 'button', tabindex: 0, 'aria-label': describe(p) });
    hit.addEventListener('click', () => select(i));
    hit.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      select(i);
    });
    chart.append(hit);
  });
  select(points.length - 1);
  return h('section', { class: 'trend-card' },
    h('div', { class: 'trend-head' },
      h('h3', { class: 'trend-name' }, title),
      h('span', { class: 'trend-now' }, last.volume.toLocaleString(), h('small', {}, ` ${unit}`))),
    h('p', { class: 'trend-change' }, note),
    chart,
    readout);
}
