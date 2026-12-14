// How a past class is shown: on the overview's list and beside the plan for reference.
import { h } from './dom.js';
import { classLabel, isBpFlagged, painNoteText, painText, rowDetails, setText, setSideParts, statusText, afterReadings, readingText, readingFlags, readingTime, beforeFlags, warmupLines, cardioLines } from './core.js';
import { sidesNode } from './param.js';
import { kindLabel } from './today.js';
import { icon } from './icons.js';
import { shownName } from './names.js';

const FLAG_NAMES = { pain: '疼痛', sleep: '睡眠', diet: '飲食', mood: '心情' };

export function sessionTitle(session) {
  return `${session.date.replaceAll('-', '/')}・${kindLabel(session.kind)}${session.clinic ? '・預約診' : session.classNo ? `・${classLabel(session.classNo, session.packageSize)}` : ''}`;
}

/** `extra(row)` adds something under an exercise, such as its photos and videos on the overview's record. */
export function sessionTable(session, extra = null) {
  return h('div', { class: 'stack-sm' }, session.rows.map((row) => {
    const missed = row.sets.filter((s) => !s.done).length;
    const details = rowDetails(row).join('・');
    return h('div', { class: 'history-row' },
      h('div', { class: 'history-main' },
        h('strong', {}, shownName(row)),
        h('span', { class: 'history-sets' }, row.sets.map((set) => h('span', { class: set.done ? '' : 'set-missed' }, setSideParts(row, set) ? sidesNode(setSideParts(row, set)) : setText(row, set))))),
      missed > 0 && h('span', { class: 'chip chip-alert' }, `${missed} 組未完成`),
      details && h('div', { class: 'muted small' }, details),
      extra?.(row));
  }));
}

/** Everything about one class apart from its exercises. */
export function sessionFacts(session) {
  const vitals = [
    session.bpSys ? `血壓 ${session.bpSys}/${session.bpDia}${isBpFlagged(session.bpSys, session.bpDia) ? ' 偏高' : ''}` : '',
    session.hr ? `心跳 ${session.hr}` : '',
    session.spo2 ? `血氧 ${session.spo2}%${beforeFlags({ spo2: session.spo2 }).length ? ' 偏低' : ''}` : '',
    ...(session.preFeel || []),
    String(session.preNote || '').trim(),
  ].filter(Boolean).join('・');
  // 運動後血壓 (2026-12-06), each reading on its own line with what was marked.
  const after = afterReadings(session).map((r) => {
    const flags = readingFlags(r, session);
    return `運動後${readingTime(r) ? ` ${readingTime(r)}` : ''}：${readingText(r)}${flags.length ? `（${flags.join('、')}）` : ''}`;
  });
  const flags = Object.entries(FLAG_NAMES).filter(([key]) => session.flags?.[key])
    .map(([key, name]) => (key === 'pain' ? (session.dayPain && painText(session.dayPain) ? `疼痛（${painText(session.dayPain)}）` : name) : statusText(session, key)));
  // Followed pain that is gone today (all 0, 2026-11-27) is not flagged, but the record still says so.
  if (!session.flags?.pain && session.dayPain && painText(session.dayPain)) flags.unshift(`上課前不痛（${painText(session.dayPain)}）`);
  return [
    String(session.classGoal || '').trim() && h('p', {}, `本堂小目標：${session.classGoal.trim()}`),
    String(session.homework || '').trim() && h('p', {}, `回家功課：${session.homework.trim().replace(/\n+/g, '、')}`),
    ...warmupLines(session).map((text) => h('p', {}, text)),
    ...cardioLines(session.cardio).map((text) => h('p', {}, text)),
    vitals && h('p', { class: 'muted' }, `運動前：${vitals}`),
    ...after.map((text) => h('p', { class: 'muted' }, text)),
    flags.length > 0 && h('p', {}, `當天狀況：${flags.join('、')}`),
    session.dayPain && painNoteText(session.dayPain) && h('p', {}, `上課前疼痛附註：${painNoteText(session.dayPain)}`),
    session.special && h('p', {}, `特殊狀況：${session.special}`),
    session.note && h('p', {}, `備註：${session.note}`),
  ].filter(Boolean);
}

/** Last class, beside the plan. Open from the start, since planning is what it is there for. */
export function lastClassCard(session) {
  return h('details', { class: 'fold last-class', open: true },
    h('summary', {},
      h('span', { class: 'stack-xs' }, h('span', {}, '上次上課'), h('span', { class: 'muted small' }, sessionTitle(session))),
      icon('next')),
    h('div', { class: 'fold-body' }, sessionFacts(session), sessionTable(session)));
}
