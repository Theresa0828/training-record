import { APP_VERSION, CALENDAR_KINDS, guessCalendarKind, canDeleteStudent, misreadStudents, madeOnText } from './core.js';
import { h, button, holdButton, tabBar, confirmSheet, openSheet, refreshView, toast } from './dom.js';
import * as store from './store.js';
import { icon } from './icons.js';
import { call, calendarsHere, saveCalendars, currentStatus, isConnected, parsePairingCode, photosWaitingForScript, syncNow, countWaiting, waitingTotal } from './sync.js';
import { recordStatus, recordStatusText } from './fullrecord.js';
import { signaturePad } from './record.js';
import { loadDemo, clearDemo } from './demo.js';
import { teamSection, signInWithCode, showingFreshCode, team, me } from './team.js';
import { forgetLogin, currentLogin } from './identity.js';
import { feedbackSection } from './feedback.js';

export const DEFAULT_PALETTE = 'mint';
export const PALETTES = [
  ['mint', '砂色＋森林綠', ['#F1EEE3', '#B4E5CC', '#41775C', '#A85A45']],
  // 2026-12-01: the milk-tea teal kept from the brand round (砂色＋酒紅、砂色＋灰藍 and the color.png / color1.png ones were dropped the same day).
  ['teal', '奶茶＋湖水綠', ['#EEE8E1', '#DDE5CF', '#0F6F6C', '#A2452F']],
  // 2026-12-01: three from the user's color2.png, used like its ticket-app samples.
  ['sandbrick', '砂色＋磚橘', ['#F7F1E4', '#DCE3E2', '#B0503A', '#A52E45']],
  ['navy', '灰綠＋海軍藍', ['#EEF1F0', '#F1E6CC', '#2B5278', '#A52E45']],
  ['stone', '砂色＋石板綠', ['#F6F0E3', '#EFE2C2', '#4E6467', '#A52E45']],
];

/** A palette saved by an older version may no longer exist; fall back to the default. */
export function paletteId(saved) {
  return PALETTES.some(([id]) => id === saved) ? saved : DEFAULT_PALETTE;
}

function connectSection() {
  const connected = isConnected();
  const conn = store.getMeta('connection');
  const code = h('textarea', { class: 'input', placeholder: '貼上配對碼', 'aria-label': '配對碼' });
  const message = h('p', { class: 'muted', role: 'status' });
  const calendars = h('div', { class: 'stack' });

  async function loadCalendars() {
    message.textContent = '讀取日曆中';
    try {
      const data = await call('calendars');
      const { ids: selected, kinds } = calendarsHere();
      const own = calendarsHere().own && currentLogin()?.name;
      // On an iPad taken in turns each colleague reads their own calendars (2026-12-02, v56).
      const whose = own ? `這是${own}自己的日曆，換到別台 iPad 登入也一樣。` : '';
      message.textContent = (selected.length ? `已選 ${selected.length} 本日曆。皮拉提斯和重訓分開的話，兩本都點。` : '請點存放預約的日曆，可以選好幾本。') + whose;
      // Several calendars can be on at once; a tap turns one on or off (2026-11-11). Each one that is on
      // says what it holds: Pilates, strength, or the shared company calendar with the teacher's name in titles (2026-11-12).
      calendars.replaceChildren(...data.calendars.map((calendar) => {
        const on = selected.includes(calendar.id);
        const toggle = button([h('span', { class: `cal-check${on ? ' is-on' : ''}`, 'aria-hidden': 'true' }, on ? icon('check') : null), calendar.name], () => {
          const next = on ? selected.filter((id) => id !== calendar.id) : [...selected, calendar.id];
          saveCalendars(next, !on && !kinds[calendar.id] ? { ...kinds, [calendar.id]: guessCalendarKind(calendar.name) } : kinds);
          toast(on ? `不再讀取 ${calendar.name}` : `已加入 ${calendar.name}`);
          syncNow();
          loadCalendars();
        }, 'list-item cal-item', { 'aria-pressed': on ? 'true' : 'false' });
        if (!on) return toggle;
        const kind = kinds[calendar.id] || 'shared';
        const choose = h('div', { class: 'cal-kind', role: 'group', 'aria-label': `${calendar.name}裡的課` },
          h('span', { class: 'muted small' }, '這本是'),
          h('span', { class: 'chip-seg' }, CALENDAR_KINDS.map(([value, label]) => button(label, () => {
            saveCalendars(selected, { ...kinds, [calendar.id]: value });
            toast(`${calendar.name}：${label}`);
            syncNow();
            loadCalendars();
          }, 'chip-btn seg-btn', { 'aria-pressed': value === kind ? 'true' : 'false' }))));
        return h('div', { class: 'cal-row' }, toggle, choose,
          h('p', { class: 'muted small' }, kind === 'shared' ? '只讀標題開頭是你名字的課，課別看標題。'
            // 預約診 (2026-12-11): recorded like any class, never counted or checked with Trainge.
            : kind === 'clinic' ? '預約診的學生照樣上課記錄，但不算第幾堂、不和 Trainge 對帳，「本週」另外列。標題寫學生姓名就好。'
              : `每一筆都是你的${kind === 'pilates' ? '皮拉提斯' : '重訓'}課，標題寫學生姓名就好，同名同姓再加生日（例：王小明 0828）。`));
      }));
    } catch (error) {
      message.textContent = `讀取失敗：${error.message}`;
    }
  }

  // Right after pairing the calendar is the only thing left to do, so offer it without another tap.
  if (connected && !calendarsHere().ids.length) loadCalendars();

  return h('section', { class: 'stack settings-card' },
    h('h2', {}, 'Google 連線'),
    connected ? [
      // With colleagues, who is using this device shows under 同事與登入碼; the name given when pairing would mislead (v56).
      h('p', {}, currentLogin() ? '已連線' : `已連線，老師姓名：${conn.teacher || '未設定'}`),
      h('div', { class: `status${currentStatus().state === 'error' ? ' warn' : ''}`, 'data-sync-status': true }, currentStatus().message),
      h('p', { class: `status${recordStatus().problem ? ' warn' : ''}`, 'data-record-status': true }, recordStatusText()),
      (photosWaitingForScript() > 0 || recordStatus().scriptOld) && scriptUpdateHelp(),
      h('div', { class: 'row-wrap' },
        // While the admin's new login code shows below, copying it is the one main button (2026-11-25).
        button('立即同步', () => syncNow(), showingFreshCode() ? '' : 'primary'),
        button('選擇日曆', loadCalendars, ''),
        /^https:\/\/drive\.google\.com\//.test(recordStatus().folderUrl) && button('打開完整紀錄', () => window.open(recordStatus().folderUrl, '_blank', 'noopener'), ''),
        button('中斷連線', async () => {
          // Records not yet up stay only here once disconnected (2026-11-26), so say how many first.
          const left = waitingTotal(await countWaiting());
          confirmSheet('中斷連線', left
            ? `這台 iPad 還有 ${left} 筆紀錄沒上傳到雲端。中斷連線後會先留在這台，重新連線才會上傳；這段時間 iPad 壞掉或清除資料就會不見。建議先按「立即同步」。`
            : '這台裝置將不再同步。紀錄仍會留在這台裝置和 Google 雲端。', '中斷連線', () => {
            store.setMeta('connection', null);
            refreshView();
          });
        }, 'ghost')),
    ] : [
      h('p', { class: 'muted' }, '貼上管理者寄來的整封信，或依照「設定步驟」在 Google Apps Script 取得的配對碼。'),
      code,
      button('連線', async () => {
        try {
          // A colleague's letter also carries their login, so one paste pairs this device and signs them in.
          const { staff: invite, ...conn } = parsePairingCode(code.value);
          store.setMeta('connection', conn);
          message.textContent = '測試連線中';
          const result = await call('ping');
          clearDemo();
          let welcome = '';
          if (invite?.code) {
            const signed = await signInWithCode(invite.code, true);
            if (signed.reason === 'ok') welcome = `，歡迎${signed.staff.name}`;
            else forgetLogin(signed.reason === 'error' || signed.reason === 'offline' ? 'missing' : signed.reason);
          } else if (result.team) {
            forgetLogin('missing');
          }
          toast(`已連上 ${result.email || 'Google'}${welcome}，示範資料已清除`);
          refreshView();
        } catch (error) {
          store.setMeta('connection', null);
          message.textContent = `無法連線：${error.message}。請確認配對碼完整，再試一次。`;
        }
      }, 'primary'),
    ],
    message,
    calendars);
}

/** Shown while photos or full-record PDFs wait because the Apps Script is older than them (2026-11-23, 2026-11-25). */
function scriptUpdateHelp() {
  return h('details', { class: 'script-help' },
    h('summary', {}, '要怎麼更新雲端連線程式'),
    h('div', { class: 'stack-sm' },
      h('p', {}, '紀錄已經正常上傳。照片影片和完整紀錄 PDF 要在電腦把雲端連線程式更新一次，只做一次：'),
      h('ol', {},
        h('li', {}, '電腦打開 script.google.com 裡的連線程式，把新版程式整份貼上，按儲存。'),
        h('li', {}, '「部署」→「管理部署作業」→ 鉛筆 →「版本」選「新版本」→「部署」。不要按「新增部署作業」。'),
        h('li', {}, '回到這裡按「立即同步」，照片影片和完整紀錄 PDF 會自動補上。')),
      h('p', { class: 'muted small' }, '網址和配對碼都不變，iPad 不用重新配對。更新程式不會動到 iPad 上和雲端裡的學生紀錄；雲端資料一律以比較新的那份為準，不會被舊資料蓋掉。')));
}

/**
 * Before v57/v58 some calendar titles were read as students (事假-王小明, SONO, 可排) and got cards (2026-12-03).
 * Only an admin sees this, only while such cards exist. They are deleted the usual way: 30 days to undo.
 */
function misreadSection() {
  if (!canDeleteStudent(team(), me())) return null;
  const { clear, keep } = misreadStudents(store.all('students'), store.all('sessions'));
  if (!clear.length && !keep.length) return null;
  return h('section', { class: 'stack settings-card' },
    h('h2', {}, `讀錯日曆標題建出的學生卡（${clear.length + keep.length}）`),
    h('p', { class: 'muted' }, '舊版把「事假-姓名」「SONO」「可排」這類日曆標題當成學生，多建了學生卡。新版不會再建，這裡一次清掉。'),
    button('看清單', () => misreadSheet(), ''));
}

function misreadSheet() {
  openSheet('讀錯標題建出的學生卡', (close) => {
    const { clear, keep } = misreadStudents(store.all('students'), store.all('sessions'));
    const chosen = new Set(clear.map((s) => s.id));
    const area = h('div', { class: 'stack' });
    function draw() {
      const action = chosen.size
        ? holdButton(`刪除 ${chosen.size} 張`, () => {
          const ids = [...chosen];
          ids.forEach((id) => store.deleteStudent(id, me()?.id || ''));
          close();
          refreshView();
          toast(`已刪除 ${ids.length} 張學生卡，30 天內可以在學生清單最下面復原`, {
            label: '復原',
            run: () => { ids.forEach((id) => store.restoreStudent(id)); refreshView(); },
          });
        }, 'danger')
        : clear.length > 0 && h('p', { class: 'muted' }, '沒有選到要刪的卡。');
      // replaceChildren would print "false"; drop the parts this list does not have.
      area.replaceChildren(...[
        clear.length > 0 && h('p', {}, '這些卡沒有上課紀錄，點一下可以取消不刪。'),
        // Two cards of one name (two SONO) are told apart by the day each was made (v84).
        clear.length > 0 && h('div', { class: 'pick-grid' }, clear.map((student) => button([h('span', {}, student.name), madeOnText(student.id) && h('small', { class: 'pick-sub' }, madeOnText(student.id))], () => {
          if (chosen.has(student.id)) chosen.delete(student.id); else chosen.add(student.id);
          draw();
        }, 'pick', { 'aria-pressed': chosen.has(student.id) ? 'true' : 'false' }))),
        keep.length > 0 && h('div', { class: 'stack-sm' },
          h('h3', {}, `有上課紀錄或寫過學生資料，不會刪（${keep.length}）`),
          h('p', { class: 'muted small' }, '打開這位學生，在學生資料用「這其實是舊學生」併到正確的學生。'),
          h('ul', {}, keep.map((student) => h('li', {}, student.name, madeOnText(student.id) ? `（${madeOnText(student.id)}）` : '')))),
        clear.length > 0 && h('p', { class: 'muted small' }, '會一起藏起這些卡的負責老師和課表。30 天內可以在學生清單最下面的「最近刪除」復原。'),
        action].filter(Boolean));
    }
    draw();
    return area;
  });
}

function signatureSection() {
  const saved = store.getMeta('coachSignature');
  return h('section', { class: 'stack settings-card' },
    h('h2', {}, '教練簽名'),
    h('p', { class: 'muted' }, saved ? '已儲存，每堂會自動帶入。' : '簽一次後，每堂會自動帶入。'),
    button(saved ? '重新簽名' : '現在簽名', () => openSheet('教練簽名', (close) => {
      const pad = signaturePad(saved);
      return h('div', { class: 'stack no-select' }, pad.el, h('div', { class: 'row-between' },
        button('重簽', () => pad.clear(), ''),
        button('儲存', () => {
          store.setMeta('coachSignature', pad.isEmpty() ? null : pad.toDataUrl());
          close();
          refreshView();
        }, 'primary')));
    }), ''));
}

function paletteSection() {
  const current = paletteId(store.getMeta('palette'));
  return h('section', { class: 'stack settings-card' },
    h('h2', {}, '配色'),
    h('div', { class: 'palette-grid' }, PALETTES.map(([id, name, colors]) => h('button', {
      type: 'button',
      class: 'btn palette',
      'aria-pressed': id === current ? 'true' : 'false',
      onclick: () => {
        store.setMeta('palette', id);
        document.documentElement.dataset.palette = id;
        refreshView();
      },
    }, h('span', {}, name), h('span', { class: 'swatches' }, colors.map((color) => {
      const swatch = h('span', { class: 'swatch' });
      swatch.style.background = color;
      return swatch;
    }))))));
}

function dataSection() {
  const demo = store.getMeta('demoLoaded');
  return h('section', { class: 'stack settings-card' },
    h('h2', {}, '資料'),
    h('p', { class: 'muted' }, `目前版本 ${APP_VERSION}`),
    h('div', { class: 'row-wrap' },
      demo
        ? button('清除示範資料', () => { clearDemo(); refreshView(); toast('示範資料已清除'); }, '')
        : button('載入示範資料', () => { loadDemo(); toast('已載入示範資料'); refreshView(); }, ''),
      button('顯示備份資料', () => openSheet('備份資料', () => {
        const area = h('textarea', { class: 'input note-area', readonly: true, 'aria-label': '備份資料' });
        area.value = JSON.stringify(store.exportAll());
        return h('div', { class: 'stack' }, h('p', { class: 'muted' }, '全選後複製到安全的地方。內容含學生資料，請勿傳給他人。'), area);
      }), ''),
      button('清除這台裝置的資料', () => confirmSheet(
        '清除這台裝置的資料',
        '只清除這台裝置上的紀錄與配對碼，Google 雲端的資料不受影響。還沒同步的紀錄會遺失，無法復原。',
        '確定清除',
        async () => {
          await store.wipeAll();
          location.reload();
        },
      ), 'ghost')));
}

export function settingsView() {
  return h('div', { class: 'screen has-tabs' },
    h('header', { class: 'topbar page-title' }, h('h1', {}, '設定')),
    h('main', { class: 'page stack' }, feedbackSection(), connectSection(), teamSection(), misreadSection(), signatureSection(), paletteSection(), dataSection()),
    tabBar('settings'));
}
