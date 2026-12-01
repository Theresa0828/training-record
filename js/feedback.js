/*
 * 回報使用問題 (2026-12-01): colleagues trying the app tell the admins what broke, what is awkward or what they want.
 * The app adds who, when, which version, which device and the screen they were on, so they only say what happened.
 * A report is an option record (type 'report') and syncs like the rest; core.js holds the rules (reportsFor).
 */
import { h, button, openSheet, toast, refreshView, recentScreens } from './dom.js';
import * as store from './store.js';
import { newId, APP_VERSION, REPORT_KINDS, REPORT_STATES, reportScreen, reportsFor, fixedUnseen, deviceText } from './core.js';
import { me } from './team.js';
import { syncSoon } from './sync.js';

const SHOT_SIDE = 900;
const REPORTS_SHOWN = 3;

const allReports = () => store.all('options').filter((o) => o.type === 'report');
const isAdmin = () => { const who = me(); return !who || who.role === 'admin'; };
const dayText = (iso) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** An iPad screenshot from the photo album, made small enough to sync with the report. */
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, SHOT_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = h('canvas', { width: Math.round(img.naturalWidth * scale), height: Math.round(img.naturalHeight * scale) });
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.7));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('讀不到這張圖')); };
    img.src = url;
  });
}

function stateChip(report) {
  const state = report.state || 'new';
  return h('span', { class: `report-state is-${state}` }, REPORT_STATES[state]);
}

/** The sheet where a teacher writes a report. */
export function reportProblemSheet() {
  const screen = reportScreen(recentScreens());
  openSheet('回報使用問題', (close) => {
    let kind = '';
    let shot = '';
    const text = h('textarea', { class: 'input', rows: 4, maxlength: 2000, placeholder: '發生了什麼事？例：按「完成上課」沒有反應。可以用 Apple Pencil 寫。', 'aria-label': '說明' });
    const kinds = h('div', { class: 'chips', role: 'group', 'aria-label': '哪一種' });
    const preview = h('div', { class: 'report-shot-row' });
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
    const send = button('送出', submit, 'big primary');
    const drawKinds = () => kinds.replaceChildren(...REPORT_KINDS.map((k) => button(k, () => { kind = k; drawKinds(); ready(); }, 'chip-btn', { 'aria-pressed': kind === k ? 'true' : 'false' })));
    const drawShot = () => preview.replaceChildren(shot
      ? h('img', { class: 'report-shot', src: shot, alt: '附上的截圖' })
      : h('span', { class: 'muted' }, '先按 iPad 的電源鍵＋音量鍵截圖，再從這裡選。'),
    button(shot ? '換一張' : '附上截圖', () => file.click(), ''),
    shot && button('拿掉', () => { shot = ''; drawShot(); }, 'ghost'));
    const ready = () => { send.disabled = !kind || !text.value.trim(); };
    file.addEventListener('change', async () => {
      const picked = file.files?.[0];
      file.value = '';
      if (!picked) return;
      try { shot = await shrink(picked); drawShot(); } catch (err) { toast(err.message); }
    });
    text.addEventListener('input', ready);
    function submit() {
      const who = me();
      store.save('options', {
        id: newId('rp'), type: 'report', kind, text: text.value.trim(), shot,
        staffId: who?.id || '', name: who?.name || '', at: new Date().toISOString(), state: 'new',
        screen, version: APP_VERSION,
        device: deviceText(navigator.userAgent, navigator.maxTouchPoints, window.screen?.width, window.screen?.height),
      });
      syncSoon(1000);
      close();
      toast(isAdmin() && !me() ? '記下來了，在設定的「使用問題回報」看得到' : '送出了，管理者會看到。處理進度在設定的「使用問題回報」');
      refreshView();
    }
    drawKinds();
    drawShot();
    ready();
    return h('div', { class: 'stack' },
      h('p', { class: 'muted' }, `會一起記下：你是誰、時間、版本 ${APP_VERSION}、這台裝置${screen ? `、剛剛在「${screen}」` : ''}。`),
      h('div', { class: 'stack-sm' }, h('h3', {}, '哪一種'), kinds),
      h('div', { class: 'stack-sm' }, h('h3', {}, '說明'), text),
      h('div', { class: 'stack-sm' }, h('h3', {}, '截圖（可以不附）'), preview, file),
      send);
  });
}

/** One report in a list. Admins can move it along; a fixed one drops its screenshot so the synced data stays small. */
function reportRow(report, admin, redraw) {
  const setState = (state) => {
    const fresh = store.get('options', report.id) || report;
    store.save('options', { ...fresh, state, stateAt: new Date().toISOString(), stateBy: me()?.id || '', ...(state === 'fixed' ? { shot: '' } : {}) });
    syncSoon(1000);
    redraw();
  };
  return h('li', { class: 'report-row' },
    h('div', { class: 'row-between' },
      h('strong', {}, report.kind),
      // An admin reads the progress off the pressed button below; only 還沒看 has no button of its own.
      (!admin || (report.state || 'new') === 'new') && stateChip(report)),
    // A long report shows four lines; a tap opens the rest, so a few reports never push the rest of 設定 far down.
    h('p', { class: 'report-text', onclick: (event) => event.currentTarget.classList.toggle('is-open') }, report.text),
    // Only a picture the app made itself: a synced record from another device never sets a link here.
    /^data:image\/jpeg;base64,/.test(report.shot || '') && h('img', { class: 'report-shot', src: report.shot, alt: '回報附上的截圖' }),
    h('p', { class: 'muted small' }, [admin && report.name, dayText(report.at), report.screen && `在「${report.screen}」`, report.version, admin && report.device].filter(Boolean).join('・')),
    admin && h('div', { class: 'chips', role: 'group', 'aria-label': '處理進度' },
      ['seen', 'doing', 'fixed'].map((state) => button(REPORT_STATES[state], () => setState(state), 'chip-btn', { 'aria-pressed': (report.state || 'new') === state ? 'true' : 'false' }))));
}

/** 設定 → 使用問題回報: the button to report, then the reports this person sees. */
export function feedbackSection() {
  const admin = isAdmin();
  const box = h('div', { class: 'stack-sm' });
  let showFixed = false;
  let showAll = false;
  const count = h('p', { class: 'muted small' });
  const draw = () => {
    const list = reportsFor(allReports(), me());
    const waiting = list.filter((r) => (r.state || 'new') === 'new').length;
    count.textContent = admin && waiting ? `${waiting} 個還沒看` : '';
    count.hidden = !count.textContent;
    // Not yet looked at comes first, then the newest.
    const open = list.filter((r) => r.state !== 'fixed').sort((a, b) => ((a.state || 'new') === 'new' ? 0 : 1) - ((b.state || 'new') === 'new' ? 0 : 1));
    const fixed = list.filter((r) => r.state === 'fixed');
    const wanted = showFixed ? list : open;
    const shown = showAll ? wanted : wanted.slice(0, REPORTS_SHOWN);
    box.replaceChildren(...[
      shown.length > 0 && h('ul', { class: 'report-list' }, shown.map((r) => reportRow(r, admin, draw))),
      wanted.length > shown.length && button(`看全部（${wanted.length}）`, () => { showAll = true; draw(); }, 'ghost'),
      !list.length && h('p', { class: 'muted' }, admin ? '還沒有人回報。' : '你還沒有回報過。'),
      list.length > 0 && !open.length && !showFixed && h('p', { class: 'muted' }, '回報的問題都處理好了。'),
      fixed.length > 0 && button(showFixed ? '收起修好的' : `看修好的（${fixed.length}）`, () => { showFixed = !showFixed; draw(); }, 'ghost'),
    ].filter(Boolean));
  };
  draw();
  return h('section', { class: 'stack settings-card' },
    h('div', { class: 'report-head' },
      h('div', {}, h('h2', {}, '使用問題回報'), count),
      button('回報使用問題', reportProblemSheet, '')),
    box);
}

/** 今日: a note when a teacher's own report was fixed (the report button itself is only in 設定, round 8). */
export function fixedNote() {
  const done = fixedUnseen(allReports(), me());
  if (!done.length || !me()) return null;
  const first = done[0];
  return h('section', { class: 'fixed-note span-6', role: 'status' },
    h('p', {}, `你回報的「${first.text.slice(0, 24)}${first.text.length > 24 ? '…' : ''}」修好了${done.length > 1 ? `（還有 ${done.length - 1} 個也修好了）` : ''}。`),
    button('知道了', () => {
      for (const r of done) store.save('options', { ...r, seenFixed: true });
      syncSoon(1000);
      refreshView();
    }, ''));
}
