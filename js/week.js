/*
 * 本週 (2026-12-08, v66, 課程儀表板第二段). A teacher sees their own week: who was booked, classes held, leave and why,
 * and who needs a word now (剩 2 堂以內, 21 天沒來, 請假超過 1 個月). An admin sees every teacher: the one thing to do now,
 * the totals (a student with two teachers once), a row per teacher, and the classes by kind and time of day.
 * Read from the teachers' own booking calendars, like the Trainge check. From v67 the Trainge mails add what is left to
 * charge, who bought this week, tickets running out, and (managers only) the money bought.
 */
import { h, button, openSheet, currentView, refreshView, tabBar, go } from './dom.js';
import { icon } from './icons.js';
import * as store from './store.js';
import { call, isConnected, calendarsHere, connection } from './sync.js';
import { team, me, visible } from './team.js';
import { traingeByTeacher, openTraingeEveryone, refreshTrainge } from './trainge.js';
import { ledgerFor, refreshLedger } from './traingemail.js';
import {
  dateKey, addDays, weekStartOf, statsStart, weekdayName, WEEK_STARTS, weekLabel, weekRead, weekStats, studentAlerts, calendarBookings,
  traingeSkipped, traingeNames, weekTrend, teacherTrends, weekFlows, shortDate, LEAVE_KINDS, DAY_SLOTS, FEW_CLASSES_LEFT,
  STATUS_RULES, RETURN_DAYS, traingeAccounts, traingeLinks, traingeLeftByStudent, traingePurchases, expiringTickets,
  EXPIRE_REMIND_DAYS, EXPIRE_REMIND_LEFT, percentShares, TRAINGE_CHARGE_DAYS, CLINIC_LABEL,
} from './core.js';

const FRESH_MS = 10 * 60 * 1000;
const SCOPE_KEY = 'weekScope';
const START_KEY = 'weekStart';
// One read per week shown, kept while the app is open.
const reads = new Map();
let shown = '';
let fresh = false;
// Cards rise in once per week and scope shown (動態收藏 #125), not again when the same numbers are read again.
let entered = '';
// Where each switch's pill was before the tap, so it slides from there (#167).
const pillFrom = new Map();
const SVG = 'http://www.w3.org/2000/svg';

function clock(date = new Date()) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** 週一～週日 or 上週三～本週二, kept on this iPad. */
function savedStart() {
  try { return localStorage.getItem(START_KEY) === 'wed' ? 'wed' : 'mon'; } catch { return 'mon'; }
}

function savedScope() {
  try { return localStorage.getItem(SCOPE_KEY) === 'mine' ? 'mine' : 'all'; } catch { return 'all'; }
}

/** Reads the calendars for a week when not read lately (an admin: everyone's, then filtered for 我的). */
function ensureWeek(monday, today, all) {
  if (!isConnected()) return;
  const who = me();
  const key = `${who?.id || ''}|${monday}|${today}|${all}`;
  const known = reads.get(key);
  if (known && (known.loading || Date.now() - known.at < FRESH_MS)) return;
  const { from, days } = weekRead(monday, today);
  const choice = calendarsHere();
  const body = { from, days, all, fresh, names: traingeNames({ name: connection()?.teacher || '' }), calendars: { ids: choice.ids, kinds: choice.kinds }, clinic: true };
  fresh = false;
  reads.set(key, { ...(known || {}), loading: true });
  // An admin's read covers every colleague's calendars: give the cloud longer than usual.
  call('weeks', body, all ? 120000 : undefined)
    .then((raw) => {
      if (!raw?.ok) throw new Error(raw?.error || '讀不到');
      reads.set(key, { raw, at: Date.now(), error: '', loading: false });
    })
    .catch((err) => {
      // A cloud program from before v66 does not know this read yet.
      const text = String(err?.message || err);
      reads.set(key, { ...(reads.get(key) || {}), at: Date.now(), error: /unknown action/.test(text) ? 'old-script' : text, loading: false });
    })
    .then(() => { if (currentView()?.name === 'week' && !document.querySelector('.sheet-overlay')) refreshView(); });
  return key;
}

/** Sample weeks for the sample students, so the page can be tried before connecting. */
function sampleBookings(today) {
  const events = store.all('events').filter((e) => e.demo);
  if (!events.length) return null;
  const name = (id) => store.get('students', id)?.name || '';
  const fromSessions = store.all('sessions').filter((s) => s.demo || store.get('students', s.studentId)?.demo)
    .filter((s) => s.status === 'done' && s.date < today)
    .map((s) => ({ id: `ds_${s.id}`, ...(s.pairWith ? { group: `dp_${s.date}` } : {}), date: s.date, time: s.pairWith ? '15:00' : '10:00', student: name(s.studentId), kind: s.kind || 'strength', teacherId: '' }));
  const leave = (days, student, change, time = '14:00') => ({ id: `dl_${days}_${student}`, date: addDays(today, days), time, student, kind: 'strength', change, teacherId: '' });
  return [
    ...events.map((e) => ({ ...e, teacherId: '' })),
    ...fromSessions,
    leave(-34, '示範學員 C', '病假'), leave(-27, '示範學員 C', '病假'), leave(-20, '示範學員 C', '病假'), leave(-13, '示範學員 C', '事假'),
    leave(-4, '示範學員 E', '出遊', '15:00'),
  ].map((b) => (b.student === '示範學員 H' ? { ...b, clinic: true } : b));
}

/** Everything the page shows for the week picked, or what to say instead. */
function weekData(monday, today, admin) {
  const now = clock();
  if (!isConnected()) {
    const sample = store.getMeta('demoLoaded') && sampleBookings(today);
    if (!sample) return { none: true };
    return { sample: true, bookings: sample, people: [{ id: '', name: '' }], skipped: [], now };
  }
  const key = ensureWeek(monday, today, admin) || `${me()?.id || ''}|${monday}|${today}|${admin}`;
  const read = reads.get(key) || {};
  if (!read.raw) return { loading: !read.error, error: read.error, now };
  const people = read.raw.people || [];
  const skipped = traingeSkipped(people, read.raw.unreadable);
  return { bookings: calendarBookings(read.raw.bookings, people), people, skipped, now, error: read.error };
}

const pct = (n) => `${n}%`;

// The page's security rules allow no style attribute, so sizes are set on the element itself.
function sized(el, prop, value) {
  el.style.setProperty(prop, String(value));
  return el;
}

function tile(label, value, unit, note, extra = '') {
  return h('div', { class: `wk-tile${extra}` },
    h('span', { class: 'wk-label' }, label),
    h('span', { class: 'wk-value' }, h('b', {}, value), unit && h('small', {}, unit)),
    note && h('span', { class: 'wk-note' }, note));
}

function svg(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  el.append(...kids);
  return el;
}

/** Where a number came from, as on the trial page: 日曆, App, Trainge, 老師點, 待確認. */
function source(kind, text) {
  return h('span', { class: `wk-src is-${kind}` }, text);
}

const weekName = (monday, thisMonday) => (monday === thisMonday ? '這週' : `${shortDate(monday)} 那週`);

/**
 * Active students a week, up to ten weeks, as a line (動態收藏 #304: the line draws itself in).
 * Touching a week reads it out below; the newest week is read out to begin with.
 */
function sparkChart(points, value, label, pick, H = 76) {
  const W = 320; const pad = 10;
  const max = Math.max(1, ...points.map(value));
  const x = (i) => (points.length === 1 ? W / 2 : pad + (i * (W - pad * 2)) / (points.length - 1));
  const y = (v) => H - pad - (v / max) * (H - pad * 2 - 6);
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(value(p)).toFixed(1)}`).join(' ');
  const dots = points.map((p, i) => svg('circle', { class: 'wk-spark-dot', cx: x(i), cy: y(value(p)), r: 4 }));
  const slice = (W - pad * 2) / Math.max(1, points.length - 1);
  const hits = points.map((p, i) => {
    const hit = svg('rect', { class: 'wk-spark-hit', x: Math.max(0, x(i) - slice / 2), y: 0, width: points.length === 1 ? W : slice, height: H });
    hit.addEventListener('pointerenter', () => pick(i));
    hit.addEventListener('click', () => pick(i));
    return hit;
  });
  const chart = svg('svg', { class: 'wk-spark', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': label },
    svg('polygon', { class: 'wk-spark-area', points: `${x(0)},${H - pad} ${line} ${x(points.length - 1)},${H - pad}` }),
    svg('polyline', { class: 'wk-spark-line', points: line, pathLength: 1 }),
    ...dots, ...hits);
  chart.addEventListener('pointerleave', () => pick(points.length - 1));
  return { chart, mark: (i) => dots.forEach((dot, j) => dot.classList.toggle('is-on', j === i)) };
}

function trendLine(points, thisMonday) {
  const readout = h('p', { class: 'wk-readout', 'aria-live': 'polite' });
  const show = (i) => {
    const p = points[i];
    readout.replaceChildren(h('b', {}, weekName(p.monday, thisMonday)), ` ${p.students} 人・${p.classes} 堂${p.leave ? `・請假 ${p.leave}` : ''}`);
    spark.mark(i);
  };
  const spark = sparkChart(points, (p) => p.students, `最近 ${points.length} 週活躍人數：${points.map((p) => `${shortDate(p.monday)} ${p.students} 人`).join('、')}`, (i) => show(i));
  show(points.length - 1);
  return h('div', { class: 'wk-trend' }, spark.chart, readout);
}

/** A teacher's active students over the weeks, small beside the name: only a hint that a tap shows the trend. */
function miniLine(points) {
  const W = 56; const H = 20; const pad = 2;
  const max = Math.max(1, ...points.map((p) => p.students));
  const x = (i) => (points.length === 1 ? W / 2 : pad + (i * (W - pad * 2)) / (points.length - 1));
  const y = (v) => H - pad - (v / max) * (H - pad * 2);
  return svg('svg', { class: 'wk-mini', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' },
    svg('polyline', { class: 'wk-mini-line', points: points.map((p, i) => `${x(i).toFixed(1)},${y(p.students).toFixed(1)}`).join(' ') }));
}

const TEACHER_METRICS = [
  { label: '活躍學生', unit: '人', value: (p) => p.students },
  { label: '堂數', unit: '堂', value: (p) => p.classes },
  { label: '請假率', unit: '%', value: (p) => p.leaveRate },
];

/**
 * One teacher's weeks (2026-12-14): 活躍學生, 堂數 and 請假率 as three lines over the same weeks. Touching a week on any
 * line reads that week out above and on all three, so the manager compares a week at once.
 */
function teacherTrendSheet(name, points, thisMonday) {
  openSheet(`${name}・最近 ${points.length} 週`, () => {
    const readout = h('p', { class: 'wk-readout wk-tt-readout', 'aria-live': 'polite' });
    const rows = TEACHER_METRICS.map((m) => {
      const now = h('span', { class: 'wk-value' });
      const spark = sparkChart(points, m.value, `${name}最近 ${points.length} 週${m.label}：${points.map((p) => `${shortDate(p.monday)} ${m.value(p)}${m.unit}`).join('、')}`, (i) => show(i), 56);
      return { m, now, spark };
    });
    const show = (i) => {
      const p = points[i];
      readout.replaceChildren(h('b', {}, weekName(p.monday, thisMonday)), ` ${p.students} 人・${p.classes} 堂・請假 ${p.leave} 堂`);
      for (const r of rows) {
        r.now.replaceChildren(h('b', {}, String(r.m.value(p))), h('small', {}, r.m.unit));
        r.spark.mark(i);
      }
    };
    show(points.length - 1);
    return h('div', { class: 'wk-tt wk-entering' }, readout,
      ...rows.map((r) => h('div', { class: 'wk-tt-row' }, h('div', { class: 'wk-tt-head' }, h('span', { class: 'wk-label' }, r.m.label), r.now), r.spark.chart,
        h('div', { class: 'wk-tt-axis', 'aria-hidden': 'true' }, h('span', {}, `${shortDate(points[0].monday)} 那週`), h('span', {}, weekName(points.at(-1).monday, thisMonday))))),
      h('p', { class: 'muted small' }, '點線上的一週，三條一起看那週。'));
  }, { wide: true });
}

/** 21 天沒來: a tap lists who, on the admin's page too, which has no 要注意 card. */
function absentTile(alerts) {
  const label = `${STATUS_RULES.absentDays} 天沒來`;
  const n = alerts.absent.length;
  if (!n) return tile(label, '0', '位', '都有來');
  const group = alertGroups(alerts).find((g) => g.key === 'absent');
  return button([h('span', { class: 'wk-label' }, label), h('span', { class: 'wk-value' }, h('b', {}, String(n)), h('small', {}, '位')),
    h('span', { class: 'wk-note' }, '看是誰', icon('next'))],
  () => openSheet(label, () => h('ul', { class: 'wk-rows' }, ...group.rows), { wide: true }), 'wk-tile is-button', { 'aria-label': `${label} ${n} 位，點開看是誰` });
}

/**
 * The line under 上了幾堂. A week that has just begun shows 0 with classes still to come; saying which day it counts
 * from keeps that 0 from looking broken (2026-12-09 同事回報：「明明有上課為甚麼顯示 0 堂」, on a Wednesday with the
 * week set to 上週三～本週二, so Monday's class was last week's).
 */
function classNote(stats, isThisWeek) {
  if (!stats.classes && !stats.later) return '這週沒有課';
  if (!isThisWeek) return '';
  // Two parts that never break inside, so a narrow phone tile reads 週三起算 / 還有 6 堂 (the dates are in the header).
  if (!stats.classes) return [h('span', { class: 'wk-note-part' }, `${weekdayName(stats.monday)}起算・`), h('span', { class: 'wk-note-part' }, `還有 ${stats.later} 堂`)];
  return stats.later ? `還有 ${stats.later} 堂` : '這週的課都上完了';
}

/** 我的（全部）活躍學生: the number, how it moved from last week, ten weeks as a line, then three small numbers. */
function heroCard({ stats, trend, alerts, isThisWeek, everyone, thisMonday }) {
  const last = trend.at(-2);
  const change = last ? stats.students - last.students : null;
  const changeText = change === null ? '' : change > 0 ? `↑ +${change} 比上週` : change < 0 ? `↓ ${change} 比上週` : '和上週一樣';
  const tiles = [
    tile(isThisWeek ? '上了幾堂' : '上課', String(stats.classes), '堂', classNote(stats, isThisWeek)),
    tile('請假率', pct(stats.leaveRate), '', stats.leave ? `${stats.leavePeople} 位・${stats.leave} 堂` : '沒有人請假'),
    alerts && absentTile(alerts),
  ].filter(Boolean);
  return h('section', { class: 'card wk-hero span-6' },
    h('div', { class: 'wk-hero-head' },
      h('h2', { class: 'card-title' }, everyone ? '全部活躍學生' : '我的活躍學生'),
      source('cal', '日曆'), h('span', { class: 'muted small' }, '上課＋請假')),
    h('div', { class: 'wk-hero-main' },
      h('div', { class: 'wk-hero-number' },
        h('span', { class: 'wk-value' }, h('b', {}, String(stats.students)), h('small', {}, '人')),
        changeText && h('span', { class: `wk-change${change > 0 ? ' is-up' : ''}` }, changeText)),
      trend.length > 1 ? trendLine(trend, thisMonday) : h('p', { class: 'muted small wk-trend' }, '從 2026/11/2 那週開始算，下週起會畫出趨勢。')),
    h('div', { class: `wk-tiles is-${tiles.length}` }, ...tiles),
    clinicLine(stats.clinic));
}

/** 預約診 apart (2026-12-11 the user chose 另外列): its classes are in none of the numbers above. */
function clinicLine(clinic) {
  if (!clinic || !(clinic.classes + clinic.later + clinic.leave)) return null;
  const parts = [clinic.classes && `上了 ${clinic.classes} 堂`, clinic.later && `還有 ${clinic.later} 堂`, clinic.leave && `請假 ${clinic.leave} 堂`, `${clinic.students} 位`].filter(Boolean);
  return h('p', { class: 'wk-clinic small' }, h('b', {}, CLINIC_LABEL), ` ${parts.join('・')}`, h('span', { class: 'muted' }, '・不算在上面'));
}

const openStudent = (student) => () => go('overview', { studentId: student.id });

/** A student's name as a small button to their overview, or plain text when the calendar name has no card. */
function nameChip(student, name, note) {
  const text = note ? `${name}・${note}` : name;
  return student ? button(text, openStudent(student), 'wk-chip', { 'aria-label': `${text}，打開總覽` }) : h('span', { class: 'wk-chip is-plain' }, text);
}

/** 快上完: 待購課 (this term is used up) first, then 剩 1–2 堂. Only for this week. */
function endingCard(alerts, cls) {
  // Three short columns, names only (2026-12-08 使用者：一個膠囊塞太多字，1 分鐘內要看完整頁). The number of classes is
  // the column; a dashed name had classes held that the app never recorded, already taken off.
  const cols = [['待購課', (a) => !a.left], ['剩 1 堂', (a) => a.left === 1], ['剩 2 堂', (a) => a.left === 2]];
  const dashed = alerts.fewLeft.some((a) => a.source === 'calendar');
  const fromTrainge = alerts.fewLeft.some((a) => a.source === 'trainge');
  const people = alerts.unrecorded.length;
  const classes = alerts.unrecorded.reduce((sum, u) => sum + u.count, 0);
  // Trainge's count and the app's disagree: someone forgot to record, or Trainge charged wrongly.
  const differs = alerts.fewLeft.filter((a) => a.source === 'trainge' && a.differs !== null);
  const chip = (a) => {
    const note = [a.left ? `剩 ${a.left} 堂` : '這期上完了', a.source === 'calendar' && `含 ${a.unrecorded} 堂沒記錄`].filter(Boolean).join('，');
    return button(a.student.name, openStudent(a.student), `wk-chip${a.source === 'calendar' ? ' is-estimate' : ''}`, { 'aria-label': `${a.student.name}，${note}，打開總覽` });
  };
  return h('section', { class: `card wk-ending ${cls}` },
    h('div', { class: 'wk-card-head' }, h('h2', { class: 'card-title' }, '快上完'),
      // Each source this card used: some students may have Trainge's count, others only the app's (2026-12-09).
      fromTrainge && source('sys', 'Trainge'), (!fromTrainge || alerts.fewLeft.some((a) => a.source !== 'trainge')) && source('app', 'App 第幾堂＋日曆')),
    h('div', { class: 'wk-endcols' }, ...cols.map(([label, pick]) => {
      const list = alerts.fewLeft.filter(pick);
      return h('div', { class: `wk-endcol${list.length ? '' : ' is-empty'}` },
        h('div', { class: 'wk-endcol-head' }, h('b', {}, String(list.length)), h('span', {}, label)),
        list.length > 0 && h('div', { class: 'wk-chips' }, ...list.map(chip)));
    })),
    (dashed || people > 0 || differs.length > 0) && h('div', { class: 'wk-endfoot' },
      dashed && h('span', { class: 'wk-legend-dash' }, h('span', { class: 'wk-dash', 'aria-hidden': 'true' }), '有課沒記錄，已先扣掉'),
      people > 0 && button([`${classes} 堂沒記錄・${people} 位`, icon('next')],
        () => openSheet('上完了、App 沒記錄', () => h('div', { class: 'stack' },
          h('p', { class: 'muted' }, '日曆上這幾堂已經上過，App 沒有按「完成上課」（30 天內）。快上完的剩幾堂已經先扣掉；在學生的總覽用「第幾堂」的＋／−修正，以後就準了。'),
          h('ul', { class: 'wk-rows' }, ...alerts.unrecorded.map((u) => studentRow(u.student, `${u.count} 堂沒記錄`, `${dayText(u.since)} 起`)))), { wide: true }),
        'ghost wk-missed', { 'aria-label': `${classes} 堂上完了、App 沒記錄，${people} 位，點開看是誰` }),
      differs.length > 0 && button([`App 算的不一樣・${differs.length} 位`, icon('next')],
        () => openSheet('Trainge 和 App 不一樣', () => h('div', { class: 'stack' },
          h('p', { class: 'muted' }, '快上完用 Trainge 的剩幾堂。App 的第幾堂（扣掉日曆上沒記錄的課）算出來不一樣：可能有課沒在 App 記錄，或 Trainge 扣錯了。'),
          h('ul', { class: 'wk-rows' }, ...differs.map((a) => studentRow(a.student, `Trainge 剩 ${a.left} 堂`, `App 算剩 ${a.differs} 堂`)))), { wide: true }),
        'ghost wk-missed', { 'aria-label': `Trainge 和 App 算的剩幾堂不一樣，${differs.length} 位，點開看是誰` })));
}

/** One line of 客戶流入／流出: what, where it comes from, how many, and who. */
function flowRow({ label, src, list, later }) {
  const known = Array.isArray(list);
  return h('li', { class: 'wk-flow' },
    h('span', { class: 'wk-flow-label' }, label),
    source(src[0], src[1]),
    h('b', { class: `wk-flow-n${known ? '' : ' is-none'}`, 'aria-label': known ? null : `還算不到，${later}` }, known ? String(list.length) : '—'),
    known && list.length > 0 && h('div', { class: 'wk-chips' }, ...list.map((x) => nameChip(x.student, x.name || x.student?.name, x.note))));
}

function flowCard(title, rows, cls, total) {
  const pending = rows.filter((r) => !Array.isArray(r.list)).length;
  return h('section', { class: `card wk-flows ${cls}` },
    h('div', { class: 'wk-card-head' },
      h('h2', { class: 'card-title' }, title),
      h('span', { class: 'wk-flow-total' }, String(total)),
      source('ask', '公式待確認')),
    h('ul', { class: 'wk-flow-list' }, ...rows.map(flowRow)),
    // When each 「—」 will have a number is in 怎麼算的, not on every row.
    pending > 0 && h('p', { class: 'wk-flow-later' }, '「—」之後才算得出來，見「怎麼算的」'));
}

function flowCards(flows, cls, tickets) {
  const returned = flows.returned.map((r) => ({ ...r, note: `隔 ${r.days} 天` }));
  const graduated = flows.graduated.map((s) => ({ student: s, name: s.name }));
  const bought = (list) => list.map((b) => ({ student: b.student, name: b.name, note: `${b.count} 堂` }));
  const first = tickets && bought(tickets.buys.first);
  const again = tickets && bought(tickets.buys.again);
  return [
    flowCard('客戶流入', [
      { label: '初次購課', src: ['sys', 'Trainge 通知信'], list: first, later: '讀 Trainge 信以後' },
      { label: '瞌睡、沉睡客戶回歸', src: ['cal', '日曆'], list: returned },
      { label: '團隊內交接', src: ['tap', '老師點'], later: '轉介做好以後' },
      { label: '續報、流轉', src: ['ask', '待確認'], later: '等主管說明' },
    ], cls, returned.length + (first?.length || 0)),
    flowCard('客戶流出', [
      { label: '已畢業', src: ['tap', '老師封存'], list: graduated },
      { label: '轉介他人', src: ['tap', '老師點'], later: '轉介做好以後' },
      { label: '已續約購課', src: ['sys', 'Trainge 通知信'], list: again, later: '讀 Trainge 信以後' },
    ], cls, graduated.length),
  ];
}

const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;

/** What was bought this week, for managers only (2026-12-08 使用者：金額要記，只有管理者看得到). */
function moneyCard(tickets, cls) {
  const { buys, paid, lastPaid } = tickets;
  const count = buys.first.length + buys.again.length;
  const diff = lastPaid === null ? null : paid - lastPaid;
  return h('section', { class: `card wk-money ${cls}` },
    h('div', { class: 'wk-card-head' }, h('h2', { class: 'card-title' }, '購課金額'), source('sys', 'Trainge 通知信')),
    h('div', { class: 'wk-money-row' },
      h('b', { class: 'wk-money-n' }, money(paid || 0)),
      h('span', { class: 'wk-money-note' }, `${count} 筆・初次 ${buys.first.length}・續約 ${buys.again.length}`),
      diff !== null && h('span', { class: `wk-change${diff > 0 ? ' is-up' : ''}` },
        diff === 0 ? '和上週一樣' : `${diff > 0 ? '↑' : '↓'} ${money(Math.abs(diff))} 比上週`)),
    h('p', { class: 'muted small' }, '只有管理者看得到。'));
}

/**
 * Leave by reason as a pie (2026-12-09 使用者: 改成圓餅圖，清楚列出 % 和堂數): a ring with the leave classes in the
 * middle, and beside it every reason with its share and its classes in words, not by color alone.
 * 颱風 and 國定假日 below it, not counted. The ring sweeps round once when the week first shows (動態收藏 #304).
 */
function leaveCard(stats, cls) {
  const parts = LEAVE_KINDS.map((kind, i) => ({ kind, n: stats.leaveKinds[kind], i })).filter((p) => p.n);
  const total = parts.reduce((sum, p) => sum + p.n, 0);
  const shares = percentShares(parts.map((p) => p.n));
  parts.forEach((p, k) => { p.pct = shares[k]; });
  return h('section', { class: `card wk-leave ${cls}` },
    h('h2', { class: 'card-title' }, '請假原因'),
    !parts.length && h('p', { class: 'muted' }, '這週沒有人請假。'),
    parts.length > 0 && h('div', { class: 'wk-pie' },
      leavePie(parts, total),
      h('ul', { class: 'wk-pie-legend' }, ...parts.map((p) => h('li', {},
        h('span', { class: `wk-dot wk-c${p.i}` }), h('span', { class: 'wk-pie-kind' }, p.kind),
        h('b', { class: 'wk-pie-pct' }, pct(p.pct)), h('span', { class: 'wk-pie-n' }, `${p.n} 堂`))))),
    stats.closed.length > 0 && h('p', { class: 'muted small' },
      `${stats.closed.map((c) => `${c.reason} ${c.count} 堂`).join('、')}：停課，不算請假。`));
}

function leavePie(parts, total) {
  const C = 60;
  const R = 42;
  // A thin gap between slices so two neighbouring colors never run together; none when there is only one.
  const gap = parts.length > 1 ? 1.2 : 0;
  let at = 0;
  const slices = parts.map((p) => {
    const size = (p.n * 100) / total;
    const slice = svg('circle', { class: `wk-pie-slice wk-s${p.i}`, cx: C, cy: C, r: R, pathLength: 100,
      'stroke-dasharray': `${Math.max(0.5, size - gap)} ${100 - Math.max(0.5, size - gap)}`, 'stroke-dashoffset': -at,
      transform: `rotate(-90 ${C} ${C})` });
    at += size;
    return slice;
  });
  const sweep = svg('mask', { id: 'wk-pie-mask' },
    svg('circle', { class: 'wk-pie-sweep', cx: C, cy: C, r: R, pathLength: 1, transform: `rotate(-90 ${C} ${C})` }));
  return svg('svg', { class: 'wk-pie-chart', viewBox: '0 0 120 120', role: 'img',
    'aria-label': `請假 ${total} 堂：${parts.map((p) => `${p.kind} ${pct(p.pct)}，${p.n} 堂`).join('；')}` },
  sweep,
  svg('g', { mask: 'url(#wk-pie-mask)' }, ...slices),
  svg('text', { class: 'wk-pie-total', x: C, y: C + 2 }, String(total)),
  svg('text', { class: 'wk-pie-unit', x: C, y: C + 20 }, '堂請假'));
}

function studentRow(student, main, sub) {
  return h('li', {}, button([h('span', { class: 'wk-who' }, student.name), h('span', { class: 'wk-what' }, main), sub && h('small', { class: 'muted' }, sub)],
    () => go('overview', { studentId: student.id }), 'wk-row', { 'aria-label': `${student.name}，${main}${sub ? `，${sub}` : ''}，打開總覽` }));
}

// Days on this page are written 12/16（週三）, like the week at the top (2026-12-08 使用者).
const dayText = (key) => `${shortDate(key)}（${weekdayName(key)}）`;
const nextText = (next) => (next ? `下次 ${dayText(next)}` : '還沒約下次');

function alertGroups(alerts) {
  return [
    alerts.fewLeft.length > 0 && { key: 'few', title: `剩 ${FEW_CLASSES_LEFT} 堂以內`, rows: alerts.fewLeft.map((a) => studentRow(a.student, a.left ? `剩 ${a.left} 堂` : '這期上完了', nextText(a.next))) },
    alerts.longLeave.length > 0 && { key: 'leave', title: '請假超過 1 個月', rows: alerts.longLeave.map((a) => studentRow(a.student, `請假 ${a.days} 天`, `${dayText(a.since)} 起・${a.reason}`)) },
    alerts.absent.length > 0 && { key: 'absent', title: `${STATUS_RULES.absentDays} 天沒來`, rows: alerts.absent.map((a) => studentRow(a.student, `${a.days} 天沒來`, nextText(a.next))) },
    alerts.expiring?.length > 0 && { key: 'expire', title: '票券快到期', rows: alerts.expiring.map((a) => studentRow(a.student, `剩 ${a.left} 堂`, `${dayText(a.expires)} 到期`)) },
  ].filter(Boolean);
}

function alertsCard(alerts, cls) {
  // 快上完 has its own card above.
  const groups = alertGroups(alerts).filter((g) => g.key !== 'few');
  return h('section', { class: `card wk-alerts ${cls}` },
    h('h2', { class: 'card-title' }, '要注意的學生'),
    !groups.length && h('p', { class: 'muted' }, '沒有很久沒來、請長假或票券快到期的學生。'),
    ...groups.map((g) => h('div', { class: 'wk-group' }, h('h3', {}, g.title, h('span', { class: 'muted' }, ` ${g.rows.length} 位`)), h('ul', { class: 'wk-rows' }, ...g.rows))));
}

/** Classes by kind and by time of day: how the people are spread over the week. */
function staffingCard(stats, cls) {
  const max = Math.max(1, ...stats.slots.flat());
  const total = stats.byKind.strength + stats.byKind.pilates;
  return h('section', { class: `card wk-staff ${cls}` },
    h('h2', { class: 'card-title' }, '人力'),
    h('div', { class: 'wk-kinds' },
      h('span', {}, '重訓 ', h('b', {}, String(stats.byKind.strength)), ' 堂'),
      h('span', {}, '皮拉提斯 ', h('b', {}, String(stats.byKind.pilates)), ' 堂')),
    total > 0 && h('div', { class: 'wk-kindbar', role: 'img', 'aria-label': `重訓 ${stats.byKind.strength} 堂，皮拉提斯 ${stats.byKind.pilates} 堂` },
      sized(h('span', { class: 'wk-seg wk-strength' }), 'flex-grow', stats.byKind.strength),
      sized(h('span', { class: 'wk-seg wk-pilates' }), 'flex-grow', stats.byKind.pilates)),
    h('table', { class: 'wk-grid' },
      h('thead', {}, h('tr', {}, h('th', {}, ''), ...[0, 1, 2, 3, 4, 5, 6].map((i) => h('th', { scope: 'col' }, weekdayName(addDays(stats.monday, i)).slice(1))))),
      h('tbody', {}, ...DAY_SLOTS.map((slot, i) => h('tr', {}, h('th', { scope: 'row' }, slot),
        ...stats.slots[i].map((n) => sized(h('td', { class: n ? '' : 'is-zero' }, n ? String(n) : ''), '--level', n / max)))))),
  );
}

/** One row per teacher: 活躍, classes, leave rate, and their Trainge slips. A tap on the name shows the trend. */
function teachersCard(stats, data, trainge, cls, withTrainge, trends, thisMonday) {
  const nameOf = (id) => team().find((p) => p.id === id)?.name || data.people.find((p) => p.id === id)?.name || '老師';
  const rows = new Map(stats.teachers.map((t) => [t.id, t]));
  // Everyone read is listed, a teacher with no booking this week too.
  const ids = [...new Set([...stats.teachers.map((t) => t.id), ...data.people.map((p) => p.id)])];
  const skip = new Set(data.skipped.map((s) => s.id));
  return h('section', { class: `card wk-teachers ${cls}` },
    h('div', { class: 'wk-hero-head' }, h('h2', { class: 'card-title' }, '每位老師'), h('span', { class: 'muted small' }, '點名字看趨勢')),
    h('table', { class: 'wk-table' },
      h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '老師'), h('th', { scope: 'col' }, '活躍'), h('th', { scope: 'col' }, '堂數'), h('th', { scope: 'col' }, '請假率'), withTrainge && h('th', { scope: 'col' }, 'Trainge'))),
      h('tbody', {}, ...ids.map((id) => {
        const t = rows.get(id);
        const count = trainge?.counts.get(id);
        const points = !skip.has(id) && trends.get(id);
        const name = nameOf(id);
        return h('tr', {},
          h('th', { scope: 'row' }, points && points.length > 1
            ? button([h('span', { class: 'wk-tname' }, name), miniLine(points), icon('next')], () => teacherTrendSheet(name, points, thisMonday), 'wk-tbtn', { 'aria-label': `${name}，看最近 ${points.length} 週的趨勢` })
            : name),
          skip.has(id) ? h('td', { colspan: '3', class: 'muted' }, data.skipped.find((s) => s.id === id).why === 'none' ? '還沒選預約日曆' : '日曆讀不到') : null,
          !skip.has(id) && h('td', {}, t ? `${t.students} 人` : '—'),
          !skip.has(id) && h('td', {}, t ? `${t.classes + t.later} 堂` : '—'),
          !skip.has(id) && h('td', {}, t && (t.leave || t.classes + t.later) ? pct(t.leaveRate) : '—'),
          withTrainge && h('td', {}, !trainge || skip.has(id) ? '—' : count?.urgent ? h('span', { class: 'chip chip-alert' }, `${count.urgent} 件會扣錯`) : count?.all ? `${count.all} 件` : '對上了'));
      }))),
  );
}

/** The one thing for an admin to do now, most pressing first. */
function nowCard(trainge, alerts) {
  const open = (title, groups) => openSheet(title, () => h('div', { class: 'stack' }, ...groups.map((g) => h('ul', { class: 'wk-rows' }, ...g.rows))), { wide: true });
  const groups = alertGroups(alerts);
  const pick = trainge?.urgent
    ? { text: `${trainge.urgent} 堂會被扣錯課`, note: '請假但 Trainge 還有預約，或上完了 Trainge 沒預約', act: () => openTraingeEveryone(trainge.view), urgent: true }
    : alerts.longLeave.length
      ? { text: `${alerts.longLeave.length} 位請假超過 1 個月`, note: '問問老師要不要聯絡', act: () => open('請假超過 1 個月', groups.filter((g) => g.key === 'leave')) }
      : alerts.fewLeft.length
        ? { text: `${alerts.fewLeft.length} 位剩 ${FEW_CLASSES_LEFT} 堂以內`, note: '快要續約', act: () => open(`剩 ${FEW_CLASSES_LEFT} 堂以內`, groups.filter((g) => g.key === 'few')) }
        : alerts.expiring?.length
          ? { text: `${alerts.expiring.length} 位票券快到期`, note: `${EXPIRE_REMIND_DAYS} 天內到期，還剩 ${EXPIRE_REMIND_LEFT} 堂以上`, act: () => open('票券快到期', groups.filter((g) => g.key === 'expire')) }
          : null;
  if (!pick) return h('section', { class: 'wk-now is-clear span-6' }, icon('check'), h('p', {}, '現在沒有要處理的事。'));
  return button([
    h('span', { class: 'wk-now-label' }, '現在要做'),
    h('span', { class: 'wk-now-text' }, pick.text),
    h('span', { class: 'wk-now-note' }, pick.note),
    icon('next'),
  ], pick.act, `wk-now span-6${pick.urgent ? ' is-urgent' : ''}`);
}

function weekNav(monday, thisMonday, start) {
  const step = (days) => { shown = addDays(monday, days); refreshView(); };
  return h('div', { class: 'wk-nav' },
    button(icon('back'), () => step(-7), 'ghost wk-step', { 'aria-label': '上一週', disabled: monday <= statsStart(start) }),
    h('span', { class: 'wk-range' }, weekLabel(monday)),
    button(icon('next'), () => step(7), 'ghost wk-step', { 'aria-label': '下一週', disabled: monday >= thisMonday }),
    monday !== thisMonday && button('回到這週', () => { shown = thisMonday; refreshView(); }, 'wk-back'));
}

/** Two choices with a pill that slides to the one picked (動態收藏 #167): 全部老師／我的, and how a week is counted. */
function pillSwitch(name, label, options, value, pick) {
  const at = options.findIndex(([key]) => key === value);
  const from = pillFrom.has(name) ? pillFrom.get(name) : at;
  pillFrom.delete(name);
  const pill = sized(h('span', { class: 'wk-pill', 'aria-hidden': 'true' }), '--at', from);
  if (from !== at) requestAnimationFrame(() => requestAnimationFrame(() => sized(pill, '--at', at)));
  return h('div', { class: 'wk-scope', role: 'group', 'aria-label': label }, pill, ...options.map(([key, text]) => button(text, () => {
    if (key === value) return;
    pillFrom.set(name, at);
    pick(key);
    refreshView();
  }, 'wk-scope-btn', { 'aria-pressed': value === key ? 'true' : 'false' })));
}

function remember(key, value) {
  try { localStorage.setItem(key, value); } catch { /* only a convenience */ }
}

function scopeSwitch(scope) {
  return pillSwitch('scope', '看誰的', [['all', '全部老師'], ['mine', '我的']], scope, (key) => remember(SCOPE_KEY, key));
}

function startSwitch(start) {
  return h('div', { class: 'wk-weekpick' }, h('span', { class: 'wk-weekpick-label' }, '一週'),
    pillSwitch('start', '一週怎麼算', Object.entries(WEEK_STARTS).map(([key, w]) => [key, w.label]), start, (key) => {
      remember(START_KEY, key);
      // The same days stay in view, counted the other way; the week today is in stays this week (2026-12-09: on a
      // Wednesday, 這週 turned into 上週 when switched to 上週三～本週二).
      const today = dateKey();
      if (shown && today >= shown && today < addDays(shown, 7)) shown = '';
      else if (shown) shown = weekStartOf(shown, key);
    }));
}

// How the numbers are counted, behind one small button rather than lines of small print on the page.
const HOW = [
  ['一週', '可以選「週一～週日」或「上週三～本週二」（公司週表的算法），記在這台 iPad。從 2026/11/2 那週開始算。'],
  ['上課和請假', '從老師自己的預約日曆算：時間到了、沒寫請假的算上了一堂；括號寫請假的算請假。一對二算一堂。'],
  ['活躍', '這週有約的學生，上課或請假都算。同一位學生跟兩位老師，總計只算一次，每位老師各算一次。'],
  ['請假率', '請假堂數 ÷（上課＋請假堂數），這週還沒上的也算。颱風、國定假日是停課，不算請假。'],
  ['趨勢', '每週的活躍人數，最多 10 週，從 2026/11/2 那週開始。點線上的點看那一週。'],
  ['快上完', '先看 Trainge 的剩幾堂：買了幾堂，扣掉 Trainge 上已經上過的預約（取消、改時間的不算），每月匯出的購課報表會再對一次；Trainge 還沒有這位學生時，用 App 的第幾堂（各算各的學生用自己的），再扣掉日曆上已經上過、App 沒按「完成上課」的課（30 天內）。這期上完了是「待購課」，剩 1、2 堂另外列。單堂不列。'],
  ['上完了、App 沒記錄', '日曆上時間到了、沒寫請假，App 卻沒有這天完成的課。已經從剩幾堂扣掉；到學生總覽修正第幾堂就不會再出現。'],
  ['瞌睡、沉睡客戶回歸', `這週來上課，上一次來是 ${RETURN_DAYS} 天以前（日曆和 App 的課都算）。第一次來的不算。天數是暫定，等主管決定。`],
  ['已畢業', '這週老師在學生資料按「封存這位學生」的。'],
  ['初次購課、已續約', '從 Trainge 的購課信：這位客人以前沒有買過任何課程是初次購課，買過是續約。2026/9 以前的舊課要先匯出 9、10、11 月的購課報表才分得準。Trainge 的客人對到學生卡：Trainge 上同一位老師、同一天同一時間的預約；對不到時看名字。'],
  ['票券快到期', `Trainge 購課信寫的使用期限，${EXPIRE_REMIND_DAYS} 天內到期、還剩 ${EXPIRE_REMIND_LEFT} 堂以上。`],
  ['購課金額', '這週 Trainge 購課信的付款金額加總（私人預約的課），只有管理者看得到。'],
  ['客戶流入、流出', '公式要等主管說明：現在只加總算得到的幾項；團隊內交接、轉介他人要等轉介功能，續報、流轉等主管說明，先寫「—」。'],
  ['21 天沒來', '最後一堂在 21 到 90 天前；更早的當成已經沒有上了。只在這週出現。'],
  ['請假超過 1 個月', '最後一堂之後都是請假，第一次請假在 30 天以前。'],
  ['人力', '上午是 12 點前、下午 12 到 18 點、晚上 18 點後；請假不算。'],
  ['Trainge', `這週才有：對帳清單的件數；「會扣錯」是請假但 Trainge 還有預約、上課後 ${TRAINGE_CHARGE_DAYS} 天會被扣課這類。`],
];

function howSheet() {
  openSheet('怎麼算的', () => h('dl', { class: 'wk-how' }, ...HOW.flatMap(([term, text]) => [h('dt', {}, term), h('dd', {}, text)])));
}

/**
 * What the Trainge mails add to the week shown (v67), or null before they are read: classes left per student, this
 * week's purchases (a teacher's own students; an admin's 我的 only the students they can see), tickets running out, and
 * for an admin looking at everyone the money bought this week and the week before.
 */
function ticketsFor({ data, admin, everyone, students, allStudents, monday, today }) {
  const ledger = ledgerFor({ all: admin, sampleBookings: data.sample ? data.bookings : null, today });
  if (!ledger.ready) return null;
  const raw = ledger.raw;
  const orders = raw.orders || [];
  const slots = raw.slots || [];
  const people = raw.people || {};
  const accounts = traingeAccounts({ orders, slots, today, now: data.now });
  const links = traingeLinks({ slots, people, bookings: (data.bookings || []).filter((b) => !b.clinic), students: allStudents, staff: team() });
  const shown = new Set(students.map((s) => s.id));
  const left = Object.fromEntries(Object.entries(traingeLeftByStudent(accounts, links, today)).filter(([id]) => shown.has(id)));
  const week = (start) => traingePurchases({ orders, people, links, students: allStudents, from: start, to: addDays(start, 7) });
  const buys = week(monday);
  // A customer with no student card yet: a teacher's cloud read is already theirs; an admin's 我的 cannot tell.
  const keep = (b) => everyone || (b.student ? shown.has(b.student.id) : !admin);
  buys.first = buys.first.filter(keep);
  buys.again = buys.again.filter(keep);
  // Managers see the money on 全部老師; before there are colleagues the one person using the app is the manager.
  const withMoney = raw.money && (everyone || !me());
  return {
    left, buys,
    expiring: expiringTickets({ accounts, links, students, today }),
    paid: withMoney ? buys.paid || 0 : null,
    lastPaid: withMoney ? week(addDays(monday, -7)).paid || 0 : null,
  };
}

/** Reads again now, as when 同步 is pressed. */
export function refreshWeek() {
  reads.clear();
  refreshLedger();
  fresh = true;
  if (me()?.role === 'admin') refreshTrainge();
  refreshView();
}

export function weekView() {
  const today = dateKey();
  const start = savedStart();
  const thisMonday = weekStartOf(today, start);
  if (!shown || shown > thisMonday || shown < statsStart(start) || weekStartOf(shown, start) !== shown) shown = thisMonday;
  const monday = shown;
  const isThisWeek = monday === thisMonday;
  const who = me();
  const admin = who?.role === 'admin';
  const scope = admin ? savedScope() : 'mine';
  const everyone = admin && scope === 'all';
  const data = weekData(monday, today, admin);

  const title = isThisWeek ? '這週' : monday === addDays(thisMonday, -7) ? '上週' : `${shortDate(monday)} 那週`;
  const head = h('header', { class: 'today-head span-6' },
    h('div', {},
      h('p', { class: 'today-date' }, everyone ? '全部老師' : who ? who.name : '我的這週'),
      h('h1', {}, title)),
    isConnected() && h('button', { type: 'button', class: 'btn ghost', 'aria-label': '重新讀日曆', onclick: refreshWeek }, icon('sync')));
  const page = (...body) => h('div', { class: 'screen has-tabs' },
    h('main', { class: 'page bento week' }, head,
      h('div', { class: 'span-6 wk-switches' }, admin && scopeSwitch(scope), startSwitch(start)),
      h('div', { class: 'span-6' }, weekNav(monday, thisMonday, start)), ...body),
    tabBar('week'));

  if (data.none) return page(h('section', { class: 'welcome span-6' }, h('p', {}, '連上公司 Google 帳號、選好預約日曆以後，這裡會算出每週上了幾堂、誰請假、誰快上完。')));
  if (data.loading) return page(h('section', { class: 'card span-6 wk-wait', role: 'status' }, h('p', { class: 'muted' }, '正在讀日曆…第一次要十幾秒。')));
  if (!data.bookings) {
    const old = data.error === 'old-script';
    return page(h('section', { class: 'card span-6', role: 'status' },
      h('p', { class: 'warn-text' }, old ? '雲端連線程式還是舊版，還不能算本週。更新雲端程式以後就會出現。' : `讀不到日曆：${data.error}`),
      !old && button('再讀一次', refreshWeek, '')));
  }

  const myId = who?.id || '';
  // The sample bookings belong to nobody in particular.
  const bookings = everyone || !who || data.sample ? data.bookings : data.bookings.filter((b) => b.teacherId === myId);
  const allStudents = store.all('students');
  const students = (everyone ? allStudents : visible()).filter((s) => !s.deleted);
  const stats = weekStats({ bookings, students: allStudents, monday, today, now: data.now });
  const trend = weekTrend({ bookings, students: allStudents, monday, today, now: data.now });
  // A teacher's returns are to their own classes; a class before colleagues joined is the first admin's.
  const sessions = store.all('sessions').filter((s) => everyone || !who || data.sample || s.staffId === myId || (!s.staffId && who.first));
  const flows = weekFlows({ bookings, students: allStudents, sessions, monday, today, now: data.now });
  const mineIds = new Set(students.map((s) => s.id));
  flows.graduated = flows.graduated.filter((s) => mineIds.has(s.id));
  const tickets = ticketsFor({ data, admin, everyone, students, allStudents, monday, today });
  const alerts = isThisWeek ? studentAlerts({ students, sessions: store.all('sessions'), bookings, today, now: data.now, staffId: everyone ? '' : myId, staff: team(), traingeLeft: tickets?.left || null }) : null;
  if (alerts) alerts.expiring = tickets?.expiring || [];
  // Trainge is about now: what will be charged in the coming days. A past week leaves it out.
  const trainge = everyone && isThisWeek && !data.sample ? traingeByTeacher() : null;
  const skippedMe = data.skipped.find((s) => s.id === myId);
  const enterKey = `${monday}|${scope}|${start}`;
  const entering = entered !== enterKey;
  entered = enterKey;

  const body = [
    data.sample && h('p', { class: 'muted span-6' }, h('span', { class: 'chip' }, '示範'), ' 用示範學員算的，連上公司 Google 以後換成你的預約。'),
    everyone && isThisWeek && nowCard(trainge, alerts),
    !everyone && skippedMe && h('p', { class: 'warn-text span-6' }, skippedMe.why === 'none' ? '你還沒選預約日曆：到「設定」選好，這裡才算得出來。' : '你的預約日曆有一本讀不到，數字可能少算。請確認日曆有分享給共用帳號。'),
    heroCard({ stats, trend, alerts, isThisWeek, everyone, thisMonday }),
    alerts && endingCard(alerts, 'span-6'),
    !everyone && alerts && alertsCard(alerts, 'span-6'),
    ...flowCards(flows, 'span-3', tickets),
    tickets && tickets.paid !== null && moneyCard(tickets, 'span-6'),
    everyone && teachersCard(stats, data, trainge, 'span-6', isThisWeek, teacherTrends({ bookings, students: allStudents, monday, today, now: data.now }), thisMonday),
    leaveCard(stats, everyone ? 'span-3' : 'span-6'),
    everyone && staffingCard(stats, 'span-3'),
    everyone && trainge && button(['全部老師的 Trainge 預約', h('span', { class: 'muted' }, ` ${trainge.view.items.length} 件`)], () => openTraingeEveryone(trainge.view), 'span-6 wk-link'),
    h('div', { class: 'span-6 wk-foot' }, button('怎麼算的', howSheet, 'ghost'),
      !isThisWeek && h('span', { class: 'muted small' }, everyone ? '過去的週只看數字，Trainge 對帳看這週。' : '「快上完」「要注意的學生」只在這週出現。')),
  ].filter(Boolean);
  // Staggered rise: each card a little after the one above it (#125). The numbers are there from the start.
  body.forEach((el, i) => { el.classList.add('wk-in'); sized(el, '--i', Math.min(i, 8)); });
  const screen = page(...body);
  if (entering) screen.classList.add('wk-entering');
  return screen;
}
