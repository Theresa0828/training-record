/*
 * Trainge 通知信 (2026-12-09, v67, 課程儀表板第三段). The cloud reads the Trainge mails every ten minutes into a ledger:
 * who bought how many classes of which course, when they expire, and every class booked, cancelled or moved. 本週 uses
 * it for 快上完 (what Trainge will really charge), 初次購課, 已續約, 票券快到期 and, for managers only, the money.
 * A teacher's iPad only gets the customers who had classes with them, and never the amounts.
 */
import { currentView, refreshView } from './dom.js';
import { call, isConnected, connection } from './sync.js';
import { me } from './team.js';
import { addDays, traingeNames } from './core.js';

// Read again at most this often: the cloud reads the mails every ten minutes too.
const FRESH_MS = 10 * 60 * 1000;

let state = { key: '', at: 0, raw: null, error: '', loading: false };

function keyOf(all) {
  return `${me()?.id || ''}|${all ? 'all' : 'mine'}`;
}

/** Starts a read when the last one is old, or was someone else's. */
function ensureLedger(all) {
  if (!isConnected() || state.loading) return;
  const key = keyOf(all);
  if (state.key === key && Date.now() - state.at < FRESH_MS) return;
  state = { ...state, key, loading: true };
  call('traingeLedger', { all, names: traingeNames({ name: connection()?.teacher || '' }) }, all ? 60000 : undefined)
    .then((raw) => {
      if (!raw?.ok) throw new Error(raw?.error || '讀不到');
      state = { key, at: Date.now(), raw, error: '', loading: false };
    })
    .catch((err) => {
      // A cloud program from before v67 does not know this read: nothing to show yet, quietly.
      const text = String(err?.message || err);
      state = { key, at: Date.now(), raw: null, error: /unknown action/.test(text) ? 'old-script' : text, loading: false };
    })
    .then(() => { if (currentView()?.name === 'week' && !document.querySelector('.sheet-overlay')) refreshView(); });
}

/** Reads again now (同步 on 本週). */
export function refreshLedger() {
  state.at = 0;
}

/**
 * Sample ledger for the sample students, so 本週 can be tried before connecting: a term each, 示範學員 B renewing today,
 * a new customer buying a trial class today, 示範學員 C's tickets running out in three weeks.
 */
function sampleLedger(bookings, today) {
  const names = [...new Set((bookings || []).map((b) => b.student).filter(Boolean))];
  const cidOf = (name) => `demo_${name.slice(-1)}`;
  const people = Object.fromEntries(names.map((n) => [cidOf(n), n]));
  people.demo_new = '林小姐';
  const course = (name) => ((bookings || []).find((b) => b.student === name)?.kind === 'pilates' ? '06.一對一器械皮拉提斯' : '02.一對一運動指導課程');
  const slots = (bookings || []).filter((b) => !b.change && b.student).map((b) => ({
    cid: cidOf(b.student), course: course(b.student), teacher: '', date: b.date, time: b.time, state: 'booked',
  }));
  const order = (name, days, count, extra = {}) => ({
    orderNo: `TR_demo_${name.slice(-1)}_${days}`, cid: cidOf(name), course: course(name), count,
    orderAt: `${addDays(today, days)} 10:00`, expires: addDays(today, days + 180), paid: count * 2500, pay: '信用卡', ...extra,
  });
  const orders = [
    order('示範學員 A', -70, 12),
    order('示範學員 B', -80, 8),
    order('示範學員 B', 0, 12),
    order('示範學員 C', -160, 12, { expires: addDays(today, 20) }),
    order('示範學員 D', -30, 4),
    order('示範學員 E', -30, 4),
    { orderNo: 'TR_demo_new', cid: 'demo_new', course: '01.一對一運動指導課程（體驗價）', count: 1, orderAt: `${today} 09:30`, expires: addDays(today, 30), paid: 1500, pay: '現金' },
  ].filter((o) => people[o.cid]);
  return { ok: true, ready: true, sample: true, money: !me() || me().role === 'admin', people, orders, slots };
}

/**
 * What 本週 can use: { ready, raw } when the ledger is in, { ready: false, why } otherwise ('loading', 'old-script',
 * 'not-installed' when the mails are not read yet, or an error). `all`: an admin reads everyone's once.
 */
export function ledgerFor({ all, sampleBookings, today }) {
  if (!isConnected()) {
    return sampleBookings ? { ready: true, raw: sampleLedger(sampleBookings, today) } : { ready: false, why: 'none' };
  }
  ensureLedger(all);
  if (state.key !== keyOf(all) || (!state.raw && !state.error)) return { ready: false, why: 'loading' };
  if (state.error) return { ready: false, why: state.error };
  if (!state.raw.ready) return { ready: false, why: 'not-installed' };
  return { ready: true, raw: state.raw };
}
