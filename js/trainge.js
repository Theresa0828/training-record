/*
 * Trainge 扣課對帳 (2026-12-08, v65). The cloud reads the teacher's own booking calendars and the 「Trainge系統」
 * calendar (an admin: every colleague's); core.js lays them side by side. Shown at the top of 今日: what Trainge will
 * charge by mistake, and classes it will never charge. A slip disappears once the two calendars agree.
 */
import { h, button, openSheet, currentView, refreshView } from './dom.js';
import * as store from './store.js';
import { call, isConnected, calendarsHere, connection } from './sync.js';
import { team, me } from './team.js';
import {
  dateKey, addDays, dateWithWeek, reconcileTrainge, traingeBookings, withTraingeOwners, traingeEvents, traingeUnmatchedTeachers,
  traingeNames, traingeItemText, traingeSkipped, TRAINGE_CHARGE_DAYS,
} from './core.js';

// Read again at most this often; the cloud keeps each calendar ten minutes too.
const FRESH_MS = 10 * 60 * 1000;

let state = { at: 0, key: '', raw: null, error: '', loading: false };
// Set by 同步: the next read skips the cloud's ten-minute copy, so a booking just fixed in Trainge clears now.
let fresh = false;

function clock(date = new Date()) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function viewer() {
  const who = me();
  return { who, key: `${who?.id || ''}|${dateKey()}`, all: who?.role === 'admin' };
}

/** Starts a fresh read when the last one is old, or was someone else's or another day's. */
export function ensureTrainge() {
  if (!isConnected() || state.loading) return;
  const { key, all } = viewer();
  if (state.key === key && Date.now() - state.at < FRESH_MS) return;
  state.loading = true;
  const today = dateKey();
  const choice = calendarsHere();
  const body = { today, all, fresh, names: traingeNames({ name: connection()?.teacher || '' }), calendars: { ids: choice.ids, kinds: choice.kinds } };
  fresh = false;
  call('trainge', body)
    .then((raw) => { state = { at: Date.now(), key, raw, error: '', loading: false }; })
    .catch((err) => { state = { ...state, at: Date.now(), key, error: String(err?.message || err), loading: false }; })
    .then(() => { if (['today', 'week'].includes(currentView()?.name) && !document.querySelector('.sheet-overlay')) refreshView(); });
}

/** Reads again now, as when the teacher presses 同步 on 今日 after fixing something in Trainge. */
export function refreshTrainge() {
  state.at = 0;
  fresh = true;
  ensureTrainge();
}

/** Sample slips for the sample students, so the card can be tried before connecting. */
function sampleRaw(today) {
  const events = store.all('events').filter((e) => e.demo);
  if (!events.length) return null;
  const skip = new Set(['示範學員 C']);
  const bookings = events.map((e) => ({ ...e, teacherId: '' }));
  // 預約診 is never booked in Trainge (2026-12-11).
  const trainge = events.filter((e) => !skip.has(e.student) && !e.clinic).map((e) => ({
    teacherId: '', id: `T_${e.id}`, date: e.date, cancelled: false, group: false, students: [e.student],
    // 示範學員 A's later class was booked in Trainge an hour late.
    time: e.date !== today && e.student === '示範學員 A' ? '11:00' : e.time,
  }));
  trainge.push({ teacherId: '', id: 'T_extra', date: addDays(today, 1), time: '09:00', cancelled: false, group: false, students: ['示範學員 G'] });
  return { sample: true, bookings, trainge };
}

/** Everything the card and the admin's list need, worked out from the last read. */
export function traingeView() {
  const today = dateKey();
  const now = clock();
  const { who } = viewer();
  if (!isConnected()) {
    const sample = store.getMeta('demoLoaded') && sampleRaw(today);
    if (!sample) return null;
    const items = reconcileTrainge({ bookings: sample.bookings, trainge: sample.trainge, today, now });
    return { sample: true, all: false, found: true, items, mine: items, others: [], unmatched: [], unknown: [], skipped: [], error: '', nameOf: () => '' };
  }
  const raw = state.raw;
  if (!raw || state.key !== viewer().key) return state.error ? { error: state.error, items: [], mine: [], others: [], skipped: [] } : null;
  const staff = team();
  const people = raw.people || [];
  const nameOf = (id) => staff.find((p) => p.id === id)?.name || people.find((p) => p.id === id)?.name || '';
  // A teacher with no calendar chosen, or one that could not be read, waits: every Trainge booking would look wrong.
  const skipped = traingeSkipped(people, raw.unreadable);
  const skip = new Set(skipped.map((s) => s.id));
  // Bookings by another teacher of a shared-course student come only for that student (Code.gs traingeShared_).
  const bookings = withTraingeOwners(traingeBookings(raw.bookings, people), store.all('students'), store.all('options'))
    .filter((b) => !skip.has(b.teacherId));
  const fixed = raw.all ? null : (who?.id || '');
  const events = traingeEvents(raw.trainge, staff, fixed);
  const list = events.list.filter((t) => !skip.has(t.teacherId));
  const unknown = events.unknown;
  const unmatched = raw.found ? traingeUnmatchedTeachers(bookings, list) : [];
  const items = raw.found ? reconcileTrainge({ bookings: bookings.filter((b) => !unmatched.includes(b.traingeAs || b.teacherId)), trainge: list, today, now }) : [];
  const myId = who?.id || '';
  return {
    all: !!raw.all, found: !!raw.found, items, error: state.error, nameOf, unknown, unmatched, skipped,
    mine: items.filter((i) => i.teacherId === myId || i.traingeTeacherId === myId && i.kind === 'moved'),
    others: items.filter((i) => !(i.teacherId === myId || i.traingeTeacherId === myId && i.kind === 'moved')),
  };
}

function itemRow(item, nameOf, showTeacher) {
  const text = traingeItemText(item, nameOf);
  // One line per class: when, who, and what is off.
  return h('li', { class: `tr-row${text.urgent ? ' is-urgent' : ''}` },
    h('span', { class: 'tr-when' }, h('b', {}, item.time), h('small', {}, dateWithWeek(item.date))),
    h('span', { class: 'tr-name' }, item.student || '（Trainge 沒寫名字）', showTeacher ? h('small', { class: 'muted' }, `・${nameOf(item.teacherId) || '名字對不上的老師'}`) : null),
    h('span', { class: `tr-tag${text.urgent ? ' urgent' : ''}` }, text.tag));
}

function itemList(items, nameOf, showTeacher = false) {
  return h('ul', { class: 'tr-list' }, ...items.map((item) => itemRow(item, nameOf, showTeacher)));
}

const FOOT = `比對老師自己的預約日曆和「Trainge系統」日曆，過去 7 天到之後 14 天。Trainge 在上課後 ${TRAINGE_CHARGE_DAYS} 天扣課。兩邊改好、對上了，這裡就自己消失。`;

/** The admin's list: every colleague's slips, by teacher, and the Trainge names that belong to nobody yet. */
function everyoneSheet(view, items = view.others, title = '其他老師的 Trainge 預約') {
  openSheet(title, () => {
    const byTeacher = new Map();
    for (const item of items) {
      const id = item.teacherId || '';
      if (!byTeacher.has(id)) byTeacher.set(id, []);
      byTeacher.get(id).push(item);
    }
    // Teachers with something Trainge will charge by mistake first, then those with the most slips.
    const urgentCount = (items) => items.filter((i) => traingeItemText(i).urgent).length;
    const groups = [...byTeacher.entries()].sort((a, b) => urgentCount(b[1]) - urgentCount(a[1]) || b[1].length - a[1].length);
    return h('div', { class: 'stack' },
      !groups.length && !view.skipped.length && h('p', { class: 'muted' }, items === view.others ? '其他老師的日曆和 Trainge 都對上了。' : '每位老師的日曆和 Trainge 都對上了。'),
      ...groups.map(([id, items]) => h('section', { class: 'tr-group' },
        h('h3', {}, `${view.nameOf(id) || '名字對不上的老師'}・${items.length} 件`),
        itemList(items, view.nameOf))),
      view.unmatched.length > 0 && h('p', { class: 'warn-text' },
        `${view.unmatched.map(view.nameOf).join('、')}在 Trainge 上一筆預約都找不到，可能是 Trainge 上的名字不一樣，先不列對帳。到「設定 → 同事與登入碼」按「修改」，填 Trainge 上的名字。`),
      view.skipped.length > 0 && h('p', { class: 'warn-text' }, skippedText(view)),
      view.unknown.length > 0 && h('p', { class: 'muted small' },
        `Trainge 上這些老師名字對不到同事：${view.unknown.join('、')}。是同事的話，在同事名單填進他的「Trainge 上的名字」。`),
      h('p', { class: 'muted small' }, FOOT));
  }, { wide: true });
}

function skippedText(view) {
  const names = (why) => view.skipped.filter((s) => s.why === why).map((s) => view.nameOf(s.id) || '老師').join('、');
  return [
    names('none') && `${names('none')}還沒選預約日曆，先不列對帳。`,
    names('unreadable') && `${names('unreadable')}的預約日曆有一本讀不到（可能沒分享給共用帳號），先不列對帳。`,
  ].filter(Boolean).join('');
}

/** Everything of one's own: the list, what to do for each kind, and why some could not be checked. */
function mineSheet(view, mine, notes, othersButton) {
  openSheet('Trainge 預約', (close) => h('div', { class: 'stack' },
    ...notes.map((note) => h('p', { class: 'warn-text' }, note)),
    mine.length > 0 && itemList(mine, view.nameOf),
    !mine.length && !notes.length && h('p', { class: 'muted' }, '你的課都對上了。'),
    othersButton && button(othersButton, () => { close(); everyoneSheet(view); }, ''),
    h('p', { class: 'muted small' }, FOOT)), { wide: true });
}

/**
 * The notice at the top of 今日 (2026-12-08 user: it is only a notice, today's classes are the point): one line saying
 * how many classes Trainge and the calendar disagree on, and who first. Tapping it opens the list: one line per class,
 * no notes on what to do (2026-12-08 user: not needed, the labels say it).
 */
export function traingeCard() {
  ensureTrainge();
  const view = traingeView();
  if (!view) return null;
  const { who } = viewer();
  const notes = [];
  if (view.error && !view.items.length) return null;
  if (view.found === false && view.all) notes.push('找不到「Trainge系統」日曆，對帳先停著。請確認共用帳號看得到這本日曆。');
  const mySkip = view.skipped.find((s) => s.id === (who?.id || ''));
  // No calendar yet: 今日 already asks for one below, so the notice waits quietly.
  if (mySkip?.why === 'none' && !view.all) return null;
  if (mySkip?.why === 'none') notes.push('你還沒選預約日曆，你的課先不對帳。');
  if (mySkip?.why === 'unreadable') notes.push('你的預約日曆有一本讀不到，對帳先停著。請確認日曆有分享給共用帳號。');
  if (!view.all && view.unmatched?.includes(who?.id || '')) notes.push('Trainge 上找不到你的預約，可能是你在 Trainge 上的名字不一樣。請管理者在同事名單填你的「Trainge 上的名字」。');
  const mine = view.mine;
  const others = view.all ? view.others : [];
  const adminNotes = view.all && (view.unmatched.length || view.unknown.length || view.skipped.some((s) => s.id !== (who?.id || '')));
  if (!mine.length && !others.length && !notes.length && !adminNotes) return null;
  const urgent = mine.filter((i) => traingeItemText(i).urgent).length;
  const othersButton = view.all && (others.length > 0 || adminNotes) ? (others.length ? `其他老師 ${others.length} 件` : '其他老師的對帳') : '';
  // Whose classes come first on the line: the ones Trainge will charge wrongly lead, as the list is sorted that way.
  const names = [...new Set(mine.map((i) => i.student).filter(Boolean))];
  const own = mine.length
    ? `${names.slice(0, 2).join('、')}${mine.length > 2 || names.length > 2 ? `等 ${mine.length} 件` : ''}`
    : notes.length ? '有一件事要確認' : '你的課都對上了';
  // An admin sees on the same line that colleagues have some too. Colleagues' red ones get a chip of their own,
  // outlined and breathing, apart from the admin's own filled chip and rings (2026-12-08 user).
  const othersUrgent = others.filter((i) => traingeItemText(i).urgent).length;
  const summary = othersButton && !othersUrgent ? `${own}・${othersButton}` : own;
  const open = () => (mine.length || notes.length || !view.all ? mineSheet(view, mine, notes, othersButton) : everyoneSheet(view));
  const label = `Trainge 預約：${urgent ? `${urgent} 件要先處理，` : ''}${summary}${othersUrgent ? `，其他老師 ${othersUrgent} 件要處理` : ''}`;
  const bar = h('button', { type: 'button', class: `tr-bar span-6${urgent ? ' is-urgent' : ''}`, onclick: open, 'aria-label': label },
    // Pulse Rings from the motion library (2026-12-08 user): only while something will be charged wrongly or was missed.
    urgent > 0 && h('span', { class: 'tr-ping', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
    h('span', { class: 'tr-bar-title' }, 'Trainge 預約'),
    urgent > 0 && h('span', { class: 'chip chip-alert' }, `${urgent} 件要先處理`),
    view.sample && h('span', { class: 'chip' }, '示範'),
    h('span', { class: 'tr-bar-text' }, summary),
    othersUrgent > 0 && h('span', { class: 'chip tr-others' }, `其他老師 ${othersUrgent} 件要處理`),
    h('span', { class: 'tr-bar-go', 'aria-hidden': 'true' }, '›'));
  watchPinned(bar);
  return bar;
}

// The notice is pinned to the top of 今日; it knows when it is, so only then does it mask what scrolls under it.
let pinWatch = null;
function watchPinned(bar) {
  pinWatch?.disconnect();
  if (!('IntersectionObserver' in window)) return;
  // Pinned 8px below the top, so one pixel more off the top means it is held there.
  pinWatch = new IntersectionObserver(([entry]) => bar.classList.toggle('is-stuck', entry.intersectionRatio < 1 && entry.boundingClientRect.top < 40),
    { rootMargin: '-9px 0px 0px 0px', threshold: [1] });
  pinWatch.observe(bar);
}

/**
 * For 本週 (2026-12-08, v66): every teacher's slips at once, by teacher, the admin's own among them. Counts per teacher,
 * and how many will be charged by mistake, for the admin's table.
 */
export function traingeByTeacher() {
  ensureTrainge();
  const view = traingeView();
  if (!view || view.sample || (view.error && !view.items.length)) return null;
  const counts = new Map();
  for (const item of view.items) {
    const id = item.teacherId || '';
    const count = counts.get(id) || { all: 0, urgent: 0 };
    count.all += 1;
    if (traingeItemText(item).urgent) count.urgent += 1;
    counts.set(id, count);
  }
  return { view, counts, urgent: view.items.filter((i) => traingeItemText(i).urgent).length, loading: state.loading && !state.raw };
}

export function openTraingeEveryone(view) {
  everyoneSheet(view, view.items, '全部老師的 Trainge 預約');
}
