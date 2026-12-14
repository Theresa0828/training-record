// Today's class for the student to read on the teacher's iPad. Plain words and pictures, one screen.
// Internal notes, quality scores, help, tags, blood pressure and contraindications are never shown.
// Going back to the records needs a one-second hold, so the student never wanders into another student's file.
import { h, holdButton, back, openSheet } from './dom.js';
import * as store from './store.js';
import {
  dateKey, doneSessions, nextClassInfo, learnedSummary, exerciseTrend, layRegion,
  reportRows, reportRegions, reportPain, effortLevel, BAND_COLORS, summaryForDate,
  afterReadings,
} from './core.js';
import { termRing, calendarPage } from './charts.js';
import { bodyMap } from './bodymap.js';
import { equipmentIcon } from './equipment.js';
import { icon } from './icons.js';
import { sideMark } from './param.js';
import { mine } from './team.js';

const NS = 'http://www.w3.org/2000/svg';
const WEEK = '日一二三四五六';
// The student's words for effort: a high score means they worked hard, not that something is wrong (2026-11-07).
const EFFORT_WORDS = { low: '輕鬆', mid: '剛好', high: '很努力' };

function svg(tag, attrs = {}) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  return el;
}

function longDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return `${m} 月 ${d} 日（星期${WEEK[new Date(y, m - 1, d).getDay()]}）`;
}

/**
 * The class to show: the one asked for, else today's once something is done (this teacher's own first, when two
 * teachers had the student today), else the latest finished.
 */
function pickSession(studentId, sessionId) {
  const all = store.all('sessions').filter((s) => s.studentId === studentId && !s.deleted);
  if (sessionId) return all.find((s) => s.id === sessionId) || null;
  const today = all.filter((s) => s.date === dateKey() && s.rows.some((r) => r.sets.some((x) => x.done)))
    .sort((a, b) => (Number(mine(b)) - Number(mine(a))) || (b.finishedAt || b.updatedAt || 0) - (a.finishedAt || a.updatedAt || 0))[0];
  return today || doneSessions(all, studentId)[0] || null;
}

function card(span, title, ...body) {
  return h('section', { class: `card rp-card ${span}` }, title && h('h3', {}, title), ...body);
}

function goalCard(student, span = 'span-2') {
  return card(span, '我們的目標', h('div', { class: 'rp-goal' },
    h('p', { class: student.goal ? 'rp-say' : 'rp-note' }, student.goal || '下次和老師一起訂')));
}

/** 20 when the whole text fits, else 16 for all of it (as on the overview, L-8). */
function fitSay(el) {
  requestAnimationFrame(() => {
    if (el.isConnected && el.scrollHeight > el.clientHeight + 1) el.classList.add('is-small');
  });
  return el;
}

/** The teacher's summary for the student, read as the reason for the goal beside it (2026-11-24). */
function whyCard(student, summary) {
  return card('span-4 rp-why', null,
    h('div', { class: 'rp-why-part' }, h('h3', {}, '老師的觀察'), fitSay(h('p', { class: 'rp-say rp-fit' }, summary.text))),
    h('span', { class: 'rp-why-arrow', 'aria-hidden': 'true' }, icon('next')),
    h('div', { class: 'rp-why-part' }, h('h3', {}, '所以我們的目標'),
      student.goal ? fitSay(h('p', { class: 'rp-say rp-fit' }, student.goal)) : h('p', { class: 'rp-note' }, '下次和老師一起訂')));
}

/** 今天的小目標 (2026-11-26): the line the teacher set for this class, told to the student as it was written. */
function classGoalCard(session) {
  const goal = String(session.classGoal || '').trim();
  return goal ? card('span-6 rp-class-goal', null,
    h('h3', {}, icon('star'), '今天的小目標'),
    fitSay(h('p', { class: 'rp-say rp-fit' }, goal))) : null;
}

/** 回家功課 (2026-12-14, v80): what to do at home, each line as written. */
function homeworkCard(session) {
  const lines = String(session.homework || '').split('\n').map((l) => l.trim()).filter(Boolean);
  return lines.length ? card('span-6 rp-homework', null,
    h('h3', {}, icon('heart'), '回家功課'),
    h('ul', { class: 'rp-homework-list' }, lines.map((line) => h('li', {}, line)))) : null;
}

function termCard(session) {
  // 預約診 (2026-12-11) is not part of a term: no count for the student either.
  if (session.clinic) return null;
  if (!session.classNo) return card('span-2', '這一期上到第幾堂', h('p', { class: 'rp-note' }, '老師還沒設定'));
  // A single class (單堂, 2026-12-03) has no term to count down.
  if (session.packageSize === 1) return card('span-2', '今天的課', h('p', { class: 'rp-big' }, '單堂'));
  const left = Math.max(0, session.packageSize - session.classNo);
  return card('span-2', '這一期上到第幾堂', h('div', { class: 'rp-side' },
    termRing(session.classNo, session.packageSize, false),
    h('div', {}, h('p', { class: 'rp-big' }, `第 ${session.classNo} 堂`), h('p', { class: 'rp-say' }, left ? `還有 ${left} 堂` : '這期最後一堂'))));
}

function nextTime(info) {
  if (!info.time) return '';
  const [hour, minute] = info.time.split(':').map(Number);
  return `${hour >= 12 ? '下午' : '上午'} ${hour > 12 ? hour - 12 : hour}:${String(minute).padStart(2, '0')}`;
}

/** The class count and the next class in one card, when the summary takes the room of the first row. */
function termNextCard(session, student) {
  const info = nextClassInfo(student, store.all('events'), dateKey(), store.all('students'));
  const left = session.classNo ? Math.max(0, session.packageSize - session.classNo) : 0;
  const time = nextTime(info);
  const week = info.date ? `星期${WEEK[new Date(`${info.date}T00:00`).getDay()]}` : '';
  return card('span-2 rp-term-next', null,
    session.clinic ? null : session.classNo
      ? h('div', { class: 'rp-side' }, termRing(session.classNo, session.packageSize, false),
        h('div', {}, h('p', { class: 'rp-big' }, session.packageSize === 1 ? '單堂' : `第 ${session.classNo} 堂`),
          session.packageSize !== 1 && h('p', { class: 'rp-note' }, left ? `這一期還有 ${left} 堂` : '這期最後一堂')))
      : h('p', { class: 'rp-note' }, '第幾堂：老師還沒設定'),
    h('div', { class: 'rp-side' }, calendarPage(info.date || ''),
      h('div', {}, h('p', { class: 'rp-note' }, info.date ? `下次上課・${week}` : '下次上課'),
        info.date
          ? h('p', { class: 'rp-big' }, time || '時間再確認')
          : h('p', { class: 'rp-big' }, '和老師約時間'))));
}

function nextCard(student) {
  const info = nextClassInfo(student, store.all('events'), dateKey(), store.all('students'));
  if (!info.date) return card('span-2', '下次上課', h('div', { class: 'rp-side' }, calendarPage(''), h('p', { class: 'rp-say' }, '和老師約時間')));
  const [hour, minute] = (info.time || '').split(':').map(Number);
  const time = info.time ? `${hour >= 12 ? '下午' : '上午'} ${hour > 12 ? hour - 12 : hour}:${String(minute).padStart(2, '0')}` : '';
  return card('span-2', '下次上課', h('div', { class: 'rp-side' }, calendarPage(info.date),
    h('div', {}, time ? h('p', { class: 'rp-big' }, time.split(' ')[1]) : null, h('p', { class: 'rp-say' }, time ? time.split(' ')[0] : '時間再確認'))));
}

function dots(colors, prefix) {
  return h('span', { class: 'rp-dots', 'aria-hidden': 'true' }, colors.map((c) => h('i', { class: `${prefix}${c}` })));
}

function amountCell(row) {
  const { amount } = row;
  if (amount.type === 'weight') {
    return h('span', { class: 'rp-amount' }, h('b', { class: 'rp-num' }, amount.weight), h('span', { class: 'rp-unit' }, '公斤'),
      amount.up > 0 && h('span', { class: 'rp-up', 'aria-label': `比上次重 ${amount.up} 公斤` }, `↑${amount.up}`));
  }
  if (amount.type === 'spring') {
    return h('span', { class: 'rp-amount' }, dots(amount.dots, 'spring-'), h('span', { class: 'rp-unit' }, amount.words));
  }
  if (amount.type === 'band') {
    const index = BAND_COLORS.indexOf(amount.color);
    return h('span', { class: 'rp-amount' }, index >= 0 && dots([index], 'band-'), h('span', { class: 'rp-unit' }, `${amount.color}色彈力帶`));
  }
  if (amount.type === 'body') return h('span', { class: 'rp-amount' }, h('span', { class: 'rp-unit' }, '用自己的體重'));
  return h('span', { class: 'rp-amount' }, h('span', { class: 'rp-unit' }, '—'));
}

// The bar is the average of the sets (v79); when the sets differ, each is written small under it (2026-12-10).
function effortCell(rpe, each = '') {
  if (!rpe) return h('span', { class: 'rp-effort' }, h('span', { class: 'rp-unit' }, '—'));
  const level = effortLevel(rpe);
  return h('span', { class: `rp-effort${each ? ' has-each' : ''}`, 'aria-label': `費力 ${rpe} 分，10 分是最努力${each ? `，每組 ${each}` : ''}` },
    h('span', { class: `rp-bar is-${level}`, 'aria-hidden': 'true' }, Array.from({ length: 10 }, (_, i) => h('i', { class: i < Math.round(rpe) ? 'on' : '' }))),
    h('b', {}, rpe),
    each && h('small', { class: 'rp-each', 'aria-hidden': 'true' }, `每組 ${each}`));
}

function exercisesCard(rows) {
  const regions = reportRegions(rows);
  const anyUp = rows.some((r) => r.amount.up > 0);
  return card(rows.length > 5 ? 'span-6 rp-ex is-dense' : 'span-6 rp-ex', null,
    h('div', { class: 'rp-ex-top' },
      h('h3', {}, '今天做的動作'),
      h('p', { class: 'rp-sum' }, '今天完成 ', h('b', {}, `${rows.length} 個動作`), regions.length ? '，練到' : '',
        regions.map((r) => h('span', { class: 'rp-tag' }, `${r.region} ${r.count}`)))),
    h('div', { class: 'rp-head', 'aria-hidden': 'true' },
      h('span', {}, '動作'), h('span', {}, '重量／彈簧'), h('span', {}, '次數・組數'),
      h('span', {}, '費力')),
    h('ol', { class: 'rp-list' }, rows.map((row) => h('li', { class: 'rp-row' },
      h('span', { class: 'rp-what' },
        h('span', { class: 'rp-eq' }, row.equipment ? equipmentIcon(row.equipment) : icon('dumbbell')),
        h('span', { class: 'rp-name' }, h('b', { class: row.name.length > 16 ? 'is-long' : '' }, row.name), h('small', {}, [row.equipment, row.region].filter(Boolean).join('・')))),
      amountCell(row),
      h('span', { class: 'rp-reps' },
        // 單側動作左右不一樣 (2026-12-04): each side on its own line, 左Ⓛ 10 下 / 右Ⓡ 6 下 (circled since v62).
        row.sideParts ? h('b', { class: 'rp-sides' }, row.sideParts.map(([side, text]) => h('span', {}, sideMark(side), ` ${text}`))) : h('b', {}, row.reps || '—'),
        h('span', { class: 'rp-sets', 'aria-label': `${row.sets} 組` }, Array.from({ length: row.sets }, () => h('i')))),
      effortCell(row.rpe, row.rpeEach)))),
    h('p', { class: 'rp-legend' },
      anyUp && h('span', {}, h('span', { class: 'rp-up' }, '↑2'), ' 比上次重 2 公斤'),
      h('span', {}, h('span', { class: 'rp-sets' }, h('i')), ' 一個圓點是一組'),
      h('span', {}, '費力', ['low', 'mid', 'high'].map((level) => h('span', { class: 'rp-key' }, h('i', { class: `is-${level}` }), EFFORT_WORDS[level])))));
}

/**
 * 運動前後的血壓 (2026-12-06, a colleague's answer: the student's report shows it): the numbers only, in plain ink, under
 * 身體的感覺. Nothing is marked here; the teacher explains a high reading in person.
 */
function bpLine(session) {
  const readings = afterReadings(session);
  const last = readings[readings.length - 1];
  if (!last || !(last.sys || last.dia || last.spo2)) return null;
  // Before and after each on its own line, with SpO2 beside the blood pressure (運動前血氧, v62).
  const line = (word, sys, dia, spo2) => (sys || dia || spo2
    ? `${word} ${[sys || dia ? `${sys || '—'}/${dia || '—'}` : '', spo2 ? `血氧 ${spo2}%` : ''].filter(Boolean).join('・')}` : '');
  const before = line('運動前', session.bpSys, session.bpDia, session.spo2);
  const after = line('運動後', last.sys, last.dia, last.spo2);
  return h('p', { class: 'rp-bp' }, h('span', {}, '血壓'),
    h('span', { class: 'rp-bp-values' }, [before, after].filter(Boolean).map((text) => h('span', {}, text))));
}

function painCard(session, history) {
  const items = reportPain(session, history);
  const bp = bpLine(session);
  // Told calmly: the score in plain ink, and a drop since last time said as progress (2026-11-07).
  if (!items.length) return card('span-2', '身體的感覺', h('p', { class: 'rp-none' }, icon('check'), '今天身體沒有不舒服'), bp);
  const map = bodyMap(() => {}, { readOnly: true });
  map.update(Object.fromEntries(items.filter((i) => i.score > 0).map((i) => [i.part, i.score])), null);
  const change = (item) => {
    if (item.before === null) return null;
    if (item.before > item.score) return h('p', { class: 'rp-better' }, icon('check'), `比上次少 ${item.before - item.score} 分`);
    if (item.before === item.score) return h('p', { class: 'rp-note' }, '和上次一樣');
    return h('p', { class: 'rp-note' }, `上次 ${item.before} 分`);
  };
  return card('span-2 rp-pain-card', '身體的感覺', h('div', { class: 'rp-pain' }, map.el,
    h('div', { class: 'rp-pain-list' }, items.slice(0, 2).map((item) => h('div', {},
      h('p', { class: 'rp-say' }, `${item.part} `, h('b', { class: 'rp-score' }, `${item.score} 分`)),
      change(item))),
      h('p', { class: 'rp-scale' }, '0 分是完全不痛'))), bp);
}

/** One exercise's weight over the last classes: the one done most often that has a line to draw. */
function trendCard(session, history) {
  const ordered = [session, ...history];
  const candidates = session.rows.filter((r) => r.kind === 'strength')
    .map((r) => ({ name: r.name, points: exerciseTrend(r.exerciseId, ordered, 6).filter((p) => p.weight > 0) }))
    .filter((c) => c.points.length >= 2)
    .sort((a, b) => b.points.length - a.points.length);
  const pick = candidates[0];
  if (!pick) return null;
  const values = pick.points.map((p) => p.weight);
  const W = 200; const H = 110; const L = 8; const R = 62; const T = 16; const B = 22;
  const min = Math.min(...values); const max = Math.max(...values);
  const x = (i) => L + (i * (W - L - R)) / (values.length - 1);
  const y = (v) => (max === min ? (H - B + T) / 2 : T + (1 - (v - min) / (max - min)) * (H - T - B));
  const chart = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'rp-trend', role: 'img', 'aria-label': `${pick.name}的重量：${values.join('、')} 公斤` });
  chart.append(svg('line', { x1: L, x2: W - R + 8, y1: H - B, y2: H - B, class: 'rp-axis' }));
  chart.append(svg('polyline', { points: values.map((v, i) => `${x(i)},${y(v)}`).join(' '), class: 'rp-line' }));
  values.forEach((v, i) => chart.append(svg('circle', { cx: x(i), cy: y(v), r: i === values.length - 1 ? 5 : 3.5, class: i === values.length - 1 ? 'rp-dot is-last' : 'rp-dot' })));
  const label = svg('text', { x: x(values.length - 1) + 10, y: y(values.at(-1)) + 6, class: 'rp-label' });
  label.textContent = `${values.at(-1)} 公斤`;
  const first = svg('text', { x: L, y: H - 4, class: 'rp-tick' });
  first.textContent = pick.points[0].date.slice(5).replace('-', '/');
  const last = svg('text', { x: x(values.length - 1), y: H - 4, class: 'rp-tick', 'text-anchor': 'middle' });
  last.textContent = '今天';
  chart.append(label, first, last);
  return card('span-2', `${pick.name}的重量`, chart, h('p', { class: 'rp-note' }, `最近 ${values.length} 次：${values[0]} → ${values.at(-1)} 公斤`));
}

function learnedCard(session, history, span) {
  const summary = learnedSummary([session, ...history], store.all('exercises'), (id) => store.get('exercises', id));
  // Grouped by the student's words for each body part; a tap lists the exercises themselves (2026-11-09).
  const byRegion = new Map();
  for (const group of [...summary.strength.groups, ...summary.pilates.groups]) {
    if (!group.learned) continue;
    const name = group.group === '未分類' || group.group === '其他' ? '其他' : layRegion(group.group);
    byRegion.set(name, [...(byRegion.get(name) || []), ...group.names]);
  }
  const total = summary.strength.count + summary.pilates.count;
  const tiles = [...byRegion.entries()].filter(([name]) => name !== '其他')
    .sort((a, b) => b[1].length - a[1].length).slice(0, span === 'span-2' ? 4 : 6);
  const open = () => openSheet('已經學會的動作', () => h('div', { class: 'stack rp-learned' },
    [...byRegion.entries()].sort((a, b) => (a[0] === '其他') - (b[0] === '其他') || b[1].length - a[1].length).map(([name, names]) => h('section', { class: 'field' },
      h('h3', { class: 'rp-learned-head' }, name, h('span', {}, `${names.length} 個`)),
      h('ul', { class: 'rp-learned-list' }, names.map((n) => h('li', {}, n))))),
    total === 0 && h('p', { class: 'rp-note' }, '做完第一個動作就會出現在這裡。')));
  return h('button', { type: 'button', class: `card rp-card rp-learn ${span}`, onclick: open, 'aria-label': `已經學會 ${total} 個動作，點一下看是哪些` },
    h('h3', {}, '已經學會的動作', h('span', { class: 'rp-more', 'aria-hidden': 'true' }, icon('next'))),
    h('p', { class: 'rp-big' }, `${total} 個`),
    tiles.length > 0 && h('div', { class: 'rp-tiles' }, tiles.map(([name, names]) => h('div', { class: 'rp-tile' }, h('b', {}, `${names.length} 個`), h('span', {}, name)))));
}

export function reportView({ studentId, sessionId }) {
  const student = store.get('students', studentId);
  const session = student && pickSession(studentId, sessionId);
  const leave = holdButton('回到紀錄畫面', () => back(), 'rp-back');
  if (!student || !session) {
    return h('div', { class: 'screen report' },
      h('header', { class: 'topbar rp-top' }, h('div', { class: 'rp-title' }, h('h1', {}, student?.name || '')), leave),
      h('p', { class: 'rp-empty' }, '還沒有上課紀錄。'));
  }
  const history = doneSessions(store.all('sessions'), studentId).filter((s) => s.id !== session.id && (s.date + (s.finishedAt || 0)) <= (session.date + (session.finishedAt || Number.MAX_SAFE_INTEGER)));
  const rows = reportRows(session, history, (id) => store.get('exercises', id));
  const trend = trendCard(session, history);
  const summary = summaryForDate(student, session.date);
  return h('div', { class: 'screen report' },
    h('header', { class: 'topbar rp-top' },
      h('div', { class: 'rp-title' }, h('h1', {}, student.name), h('p', {}, longDate(session.date))),
      leave),
    h('main', { class: 'page bento rp-grid' },
      // With a summary the first row reads "what the teacher saw → so our goal"; the class count and next class share a card.
      ...(summary ? [whyCard(student, summary), termNextCard(session, student)] : [goalCard(student, session.clinic ? 'span-4' : 'span-2'), termCard(session), nextCard(student)]),
      classGoalCard(session),
      homeworkCard(session),
      rows.length ? exercisesCard(rows) : card('span-6', '今天做的動作', h('p', { class: 'rp-note' }, '做完第一組就會出現在這裡。')),
      painCard(session, history),
      trend,
      learnedCard(session, history, trend ? 'span-2' : 'span-4')));
}
