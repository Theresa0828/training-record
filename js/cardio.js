// 有氧 (2026-12-14, v81): treadmill and bike lines in 暖身期／訓練期／緩和期, intervals in one go, the heart rate's
// zone shown as it is typed. Needs from two teachers and another therapist's treadmill tool, in docs/同事需求回覆.md.
// Laid out like the class screen (2026-12-14 使用者「完全看不出來要怎麼填」): the lines on top as a list, the line
// picked is edited below in boxes with an icon and a name, − outlined and + filled, numbers typed on the App's own
// pad, and one main button that moves on to the next line.
import { h, button, holdButton, openSheet, toast } from './dom.js';
import * as store from './store.js';
import { icon } from './icons.js';
import { paramTile } from './param.js';
import { numberSheet } from './numpad.js';
import { currentLogin } from './identity.js';
import {
  CARDIO_PHASES, CARDIO_MACHINES, CARDIO_NOTES, RPE_SCALES, ageOn, maxHr, hrrPercent, hrZone, zoneRanges, cardioMet,
  cardioRows, cardioSummaryText, cardioPlanText, newCardioRow, intervalRows, copyCardio, rpeScale, medsFlags, medsText,
  hasCardio, durText, dateKey, TALK_TEST, lineReading, cardioSummary, cardioTimeUnit,
} from './core.js';

const scaleKey = () => `cardioScale:${currentLogin()?.id || ''}`;
/** The RPE scale this teacher starts a new aerobic block with (0–10 unless they picked 6–20). */
export function cardioScaleDefault() {
  return Number(store.getMeta(scaleKey(), 10)) === 20 ? 20 : 10;
}
function setCardioScaleDefault(scale) {
  store.setMeta(scaleKey(), scale === 20 ? 20 : 10);
}

const round1 = (v) => Math.round(v * 10) / 10;
const phaseName = (phase) => (CARDIO_PHASES.find(([key]) => key === phase) || [])[1] || '';

function segmented(options, current, onPick, label) {
  return h('div', { class: 'seg', role: 'group', 'aria-label': label },
    options.map(([value, text]) => button(text, () => onPick(value), 'seg-btn', { 'aria-pressed': current === value ? 'true' : 'false' })));
}

/** The line in a few words for the list: 「走 5 km/h・3%」「阻力 4・60 RPM」. */
/**
 * The time box with 分｜秒 in place of its name (2026-12-16). The number is always kept in seconds (`sec`);
 * minutes step by half a minute and one, seconds by 5 and 10. `floor` is the fewest seconds allowed.
 */
function timeTile({ name = '', label = '時間', sec, unit, floor = 0, onSec, onUnit }) {
  const min = unit === 'min';
  // In minutes the least an interval line can be is half a minute, so the box never shows 0.1 分.
  const keep = (s) => Math.max(min && floor ? Math.max(floor, 30) : floor, Math.round(s));
  return paramTile({
    name, label, iconName: 'clock',
    value: min ? sec / 60 : sec, text: String(min ? round1(sec / 60) : sec), unit: min ? '分' : '秒',
    steps: min ? [0.5, 1] : [5, 10], min: min ? (floor ? 0.5 : 0) : floor,
    onStep: (d) => onSec(keep(min ? sec + d * 60 : sec + d)),
    onTap: () => numberSheet(label, min ? round1(sec / 60) : sec || '', min ? '分' : '秒', min, (x) => onSec(keep(min ? x * 60 : x))),
    unitSwitch: { withLabel: true, timed: min, aria: `${label}記分鐘或秒數`, words: [['分', true], ['秒', false]], onPick: (m) => onUnit(m ? 'min' : 'sec') },
  });
}

function loadText(row) {
  if ((row.machine || 'treadmill') === 'bike') return [row.level !== null && row.level !== undefined ? `阻力 ${row.level}` : '', row.rpm ? `${row.rpm} RPM` : ''].filter(Boolean).join('・') || '飛輪';
  return [row.speed ? `${row.gait === 'run' ? '跑' : '走'} ${row.speed} km/h` : '', Number(row.grade) ? `${row.grade}%` : ''].filter(Boolean).join('・') || '跑步機';
}

/**
 * The aerobic sheet. Everything is saved as it is changed (persist), like the rest of the class.
 * `previous` is this student's last class, for 帶入上次.
 */
export function openCardioSheet({ session, studentId, previous, persist, onChange, planning = false }) {
  // planning (排課): only the machine, load and time are planned; heart rate, RPE and how it felt are for the class.
  openSheet(planning ? '排有氧' : '有氧', (close) => {
    const root = h('div', { class: 'cardio' });
    const student = () => store.get('students', studentId) || {};
    const rows = () => cardioRows(session.cardio);
    // The lines as the list shows them, phase by phase, for 下一列.
    const ordered = () => CARDIO_PHASES.flatMap(([phase]) => rows().filter((r) => r.phase === phase));
    const ensure = () => {
      if (!session.cardio) session.cardio = { scale: cardioScaleDefault(), rows: [] };
      if (!Array.isArray(session.cardio.rows)) session.cardio.rows = [];
      return session.cardio;
    };
    const limits = () => {
      const s = student();
      const age = ageOn(s, session.date || dateKey());
      return { rest: Number(s.restHr) || null, max: maxHr(age), age };
    };
    const save = () => {
      // The age and resting rate the zones were worked out with, kept with the class for 過去紀錄 and the PDF.
      if (session.cardio) {
        const { rest, age } = limits();
        session.cardio.restHr = rest;
        session.cardio.age = age;
      }
      persist();
      onChange?.();
    };
    // It opens on the first line still without a heart rate: where the teacher left off.
    let selectedId = ((planning ? null : ordered().find((r) => !r.hr)) || ordered()[0])?.id || null;
    let showInterval = false;
    const selectedRow = () => rows().find((r) => r.id === selectedId) || null;
    const zoneOf = (hr) => {
      const { rest, max } = limits();
      const pct = hrrPercent(hr, rest, max);
      const zone = hrZone(pct);
      return zone ? { ...zone, pct: Math.round(pct) } : null;
    };

    // ① Who: age and resting rate for the zones, and the medicines to keep in mind.
    function infoBar() {
      if (planning) return null;
      const { rest, max, age } = limits();
      const ranges = zoneRanges(rest, max);
      const s = student();
      const meds = medsFlags(s.meds);
      const edit = () => openSheet('出生年、安靜心跳', (closeInfo) => {
        const tiles = h('div', { class: 'param-grid' });
        const saveStudent = (fields) => {
          store.save('students', { ...student(), ...fields, isNew: false });
          paintTiles();
          draw();
        };
        const paintTiles = () => tiles.replaceChildren(
          paramTile({ label: '出生年', iconName: 'today', value: Number(student().birthYear) || 0, text: student().birthYear ? String(student().birthYear) : '—', steps: [1],
            onStep: (d) => saveStudent({ birthYear: (Number(student().birthYear) || 1960) + d }),
            onTap: () => numberSheet('出生年', student().birthYear || '', '', false, (v) => {
              if (v > 1900 && v <= new Date().getFullYear()) saveStudent({ birthYear: Math.round(v) });
              else toast('出生年寫 4 碼，例如 1965');
            }, { max: 9999 }) }),
          paramTile({ label: '安靜心跳', iconName: 'heart', value: Number(student().restHr) || 0, text: student().restHr ? String(student().restHr) : '—', unit: '下/分', steps: [1],
            onStep: (d) => saveStudent({ restHr: (Number(student().restHr) || 70) + d }),
            onTap: () => numberSheet('安靜心跳', student().restHr || '', '下/分', false, (v) => { if (v > 20 && v < 150) saveStudent({ restHr: Math.round(v) }); }) }));
        paintTiles();
        return h('div', { class: 'stack' },
          h('p', { class: 'muted' }, `用來算心跳的強度區間（220 − 年齡，儲備心跳法），會存進學生資料。${session.hr ? `今天上課前心跳 ${session.hr}，安靜心跳由老師決定。` : ''}`),
          tiles, button('完成', closeInfo, 'big primary'));
      });
      return h('div', { class: 'stack-xs' },
        button([icon('heart'), h('span', { class: 'cardio-info-text' }, ranges
          ? `${age} 歲・安靜心跳 ${rest}　強度區間 ${ranges}`
          : '先填出生年和安靜心跳，心跳旁邊才會寫強度')], edit, 'cardio-info'),
        meds.slows.length > 0 && h('p', { class: 'cardio-meds' }, `有吃會壓低心跳的藥（${medsText(s)}）：心跳區間只供參考，請看 RPE 和說話測試，並量運動前後血壓。`),
        !meds.slows.length && meds.bp.length > 0 && h('p', { class: 'cardio-meds' }, `有吃血壓、心臟藥（${medsText(s)}）：記得量運動前後血壓，運動後注意頭暈。`));
    }

    // ② The lines, phase by phase, like the exercise list of the class.
    function lineButton(row) {
      const zone = zoneOf(row.hr);
      const on = row.id === selectedId;
      return h('button', { type: 'button', class: `cardio-line-btn${on ? ' is-on' : ''}${row.work === 'W' ? ' is-work' : ''}`, 'aria-pressed': on ? 'true' : 'false', onclick: () => { selectedId = row.id; showInterval = false; draw(); } },
        h('span', { class: 'cl-tag' }, row.work === 'W' ? `運動 ${row.round || ''}` : row.work === 'R' ? '休息' : CARDIO_MACHINES[row.machine || 'treadmill']),
        h('span', { class: 'cl-load' }, loadText(row)),
        h('span', { class: 'cl-time' }, durText(row.sec) || '—'),
        h('span', { class: `cl-hr${zone ? ` zone-${zone.key}` : ''}` }, row.hr ? `${row.hr}${zone ? ` ${zone.label}` : ''}` : '心跳 —'),
        h('span', { class: 'cl-rpe' }, row.rpe !== null && row.rpe !== undefined ? `RPE ${row.rpe}` : ''),
        lineReading(row).text && h('span', { class: `cl-reading${lineReading(row).high || lineReading(row).lowO2 ? ' is-alert' : ''}` }, lineReading(row).text));
    }
    function addLine(phase) {
      const machine = selectedRow()?.machine || [...rows()].reverse()[0]?.machine || 'treadmill';
      const row = newCardioRow(session.cardio, phase, machine);
      // A new line goes after the last line of its phase, so the list reads in order.
      const list = ensure().rows;
      const lastAt = list.map((r) => r.phase).lastIndexOf(phase);
      const order = CARDIO_PHASES.map(([key]) => key);
      const at = lastAt >= 0 ? lastAt + 1 : list.findIndex((r) => order.indexOf(r.phase) > order.indexOf(phase));
      list.splice(at < 0 ? list.length : at, 0, row);
      selectedId = row.id;
      showInterval = false;
      save();
      draw();
    }
    function listBlock() {
      const last = previous && hasCardio(previous) ? previous : null;
      const empty = !rows().length;
      return h('div', { class: 'cardio-list' },
        planning && empty && !last && h('p', { class: 'muted' }, '從暖身期開始，一期一期加；上課時這些數字會帶入，老師再寫實際做的。'),
        empty && last && button(`帶入上次（${last.date.slice(5).replace('-', '/')}：${cardioSummaryText(last.cardio)}）`, () => {
          session.cardio = copyCardio(last.cardio);
          selectedId = session.cardio.rows[0]?.id || null;
          save();
          draw();
        }, 'big primary'),
        CARDIO_PHASES.map(([phase, title]) => {
          const mine = rows().filter((r) => r.phase === phase);
          // With nothing written and nothing to bring in, the first line of 暖身期 is where to start.
          const startHere = empty && !last && phase === 'warm';
          return h('section', { class: 'cardio-phase', 'aria-label': title },
            h('div', { class: 'cardio-phase-head' }, h('span', { class: 'cardio-phase-title' }, title),
              h('button', { type: 'button', class: `grid-add${startHere ? ' is-next' : ''}`, onclick: () => addLine(phase) }, icon('plus'), h('span', {}, '加一列')),
              phase === 'main' && h('button', { type: 'button', class: 'grid-add', 'aria-expanded': showInterval ? 'true' : 'false', onclick: () => { showInterval = !showInterval; draw(); } }, icon('plus'), h('span', {}, '間歇'))),
            mine.map(lineButton),
            phase === 'main' && showInterval && intervalForm());
        }));
    }

    function intervalForm() {
      const list = rows();
      const lastWork = [...list].reverse().find((r) => r.work === 'W');
      const lastRest = [...list].reverse().find((r) => r.work === 'R');
      const machine = selectedRow()?.machine || [...list].reverse()[0]?.machine || 'treadmill';
      const bike = machine === 'bike';
      const v = {
        workSec: lastWork?.sec || 30, restSec: lastRest?.sec ?? 60, rounds: 8, grade: lastWork?.grade || 0,
        workSpeed: lastWork?.speed ?? 8, restSpeed: lastRest?.speed ?? 4, workLevel: lastWork?.level ?? 8, restLevel: lastRest?.level ?? 2,
      };
      const grid = h('div', { class: 'param-grid' });
      // Fixed when the form opens, so stepping 30 → 60 秒 does not turn the box into minutes under the finger.
      const units = { workSec: cardioTimeUnit({ work: 'W', sec: v.workSec }), restSec: cardioTimeUnit({ work: 'R', sec: v.restSec }) };
      const tile = (label, key, iconName, unit, steps, decimals = false, min = 0) => paramTile({
        label, iconName, value: v[key], text: String(v[key]), unit, steps, min,
        onStep: (d) => { v[key] = Math.max(min, round1(v[key] + d)); paint(); },
        onTap: () => numberSheet(label, v[key], unit, decimals, (x) => { v[key] = Math.max(min, x); paint(); }),
      });
      const timeOf = (key, label, floor) => timeTile({ label, sec: v[key], unit: units[key], floor,
        onSec: (s) => { v[key] = s; paint(); },
        onUnit: (u) => { units[key] = u; paint(); } });
      const paint = () => grid.replaceChildren(...[
        timeOf('workSec', '運動時間', 5),
        bike ? tile('運動阻力', 'workLevel', 'layers', '', [1]) : tile('運動速度', 'workSpeed', 'arrow', 'km/h', [0.5], true),
        timeOf('restSec', '休息時間', 0),
        bike ? tile('休息阻力', 'restLevel', 'layers', '', [1]) : tile('休息速度', 'restSpeed', 'arrow', 'km/h', [0.5], true),
        !bike && tile('坡度', 'grade', 'up', '%', [1]),
        tile('回合', 'rounds', 'repeat', '次', [1], false, 1)].filter(Boolean));
      paint();
      return h('div', { class: 'cardio-interval' },
        h('p', { class: 'muted small' }, `一次建好「運動＋休息」× 回合（${CARDIO_MACHINES[machine]}），之後每一列可以再改。`),
        grid,
        button('建立間歇', () => {
          const gait = [...list].reverse().find((r) => r.gait)?.gait || 'walk';
          const made = intervalRows({ ...v, gait, machine });
          // A unit the teacher switched here stays on the lines it made.
          for (const r of made) r.secUnit = units[r.work === 'W' ? 'workSec' : 'restSec'];
          ensure().rows.push(...made);
          selectedId = made[0].id;
          showInterval = false;
          save();
          draw();
        }, 'big primary'));
    }

    // ③ The line picked, in boxes like the class's 重量 and 次數.
    function editor(row) {
      const bike = (row.machine || 'treadmill') === 'bike';
      const change = (fn) => { fn(); save(); draw(); };
      const name = phaseName(row.phase);
      const tile = (label, field, iconName, unit, steps, decimals, min = 0) => paramTile({
        name, label, iconName, value: Number(row[field]) || 0,
        text: row[field] === null || row[field] === undefined || row[field] === '' ? '—' : String(row[field]), unit, steps, min,
        onStep: (d) => change(() => { row[field] = Math.max(min, round1((Number(row[field]) || 0) + d)); }),
        onTap: () => numberSheet(label, row[field] ?? '', unit, decimals, (x) => change(() => { row[field] = Math.max(min, x); })),
      });
      const time = timeTile({ name, sec: row.sec || 0, unit: cardioTimeUnit(row), floor: row.work ? 5 : 0,
        // The unit shown is kept once the time is changed, so the box does not switch while it is being used.
        onSec: (s) => change(() => { row.secUnit = cardioTimeUnit(row); row.sec = s; }),
        onUnit: (u) => change(() => { row.secUnit = u; }) });
      const zone = zoneOf(row.hr);
      const hrTile = paramTile({ name, label: '心跳', iconName: 'heart', value: Number(row.hr) || 0, text: row.hr ? String(row.hr) : '—', unit: '下/分', steps: [5], min: 0,
        onStep: (d) => change(() => { row.hr = Math.max(0, (Number(row.hr) || Number(student().restHr) || 70) + d); }),
        onTap: () => numberSheet('心跳', row.hr ?? '', '下/分', false, (x) => change(() => { row.hr = x ? Math.round(x) : null; })),
        className: 'cardio-hr' });
      // The zone sits in the heart-rate box, where the eye already is (旻蔚: 輸入心跳時直接顯示在哪個強度區間).
      hrTile.append(h('div', { class: `cardio-zone${zone ? ` zone-${zone.key}` : ''}`, role: 'status' },
        zone ? `${zone.pct}%・${zone.label}強度` : row.hr ? '填出生年、安靜心跳才有強度' : '點數字直接輸入'));
      // 每隔幾分鐘記一次心跳 (旻蔚): more rates on the same line, kept apart from the main one.
      const more = (row.hrMore || []).filter((v) => Number(v) > 0);
      hrTile.append(h('div', { class: 'cardio-hr-more' },
        more.length > 0 && h('span', { class: 'muted small' }, `再量 ${more.join('、')}`),
        button('再記一次心跳', () => numberSheet('再記一次心跳', '', '下/分', false, (x) => { if (x > 0) change(() => { row.hrMore = [...more, Math.round(x)]; }); }), 'chip-btn')));
      // 血壓、血氧 (詠馨: 每個階段都有): typed on the App's pad one after another, never in the way.
      const reading = lineReading(row);
      const askReading = () => numberSheet('收縮壓（上面的數字）', row.sys ?? '', 'mmHg', false, (sys) =>
        numberSheet('舒張壓（下面的數字）', row.dia ?? '', 'mmHg', false, (dia) =>
          numberSheet('血氧（沒量就直接按好）', row.spo2 ?? '', '%', false, (spo2) => change(() => {
            row.sys = sys ? Math.round(sys) : null;
            row.dia = dia ? Math.round(dia) : null;
            row.spo2 = spo2 ? Math.round(spo2) : null;
          }))));
      const readingTile = h('button', { type: 'button', class: `param cardio-reading${reading.high || reading.lowO2 ? ' is-alert' : ''}`, onclick: askReading },
        h('div', { class: 'param-head' }, icon('heart'), h('span', {}, '血壓・血氧')),
        h('div', { class: 'cardio-reading-value' }, reading.text ? reading.text.replace('血壓 ', '').replace('血氧 ', '') : '有量才點'),
        (reading.high || reading.lowO2) && h('div', { class: 'cardio-reading-flag' }, [reading.high && '高於 120/80', reading.lowO2 && '血氧低於 95%'].filter(Boolean).join('・')));
      const talkBox = h('div', { class: 'feel-box is-wide', role: 'group', 'aria-label': '說話測試' },
        h('div', { class: 'feel-head' }, icon('people'), h('span', {}, '說話')),
        h('div', { class: 'feel-chips' }, TALK_TEST.map(([key, text]) => button(text, () => change(() => { row.talk = row.talk === key ? null : key; }), 'chip-btn', { 'aria-pressed': row.talk === key ? 'true' : 'false' }))));
      const scale = rpeScale(session.cardio || { scale: cardioScaleDefault() });
      const range = RPE_SCALES[scale];
      const rpeValues = Array.from({ length: range.max - range.min + 1 }, (_, i) => range.min + i);
      const rpeBox = h('div', { class: 'feel-box is-wide', role: 'group', 'aria-label': 'RPE' },
        h('div', { class: 'feel-head' }, icon('effort'), h('span', {}, 'RPE')),
        h('div', { class: `feel-chips cardio-rpe${scale === 20 ? ' is-borg' : ''}` },
          rpeValues.map((v) => button(String(v), () => change(() => { row.rpe = row.rpe === v ? null : v; }), 'chip-btn', { 'aria-pressed': row.rpe === v ? 'true' : 'false' })),
          // Which scale, kept for this teacher (2026-12-14 使用者: 0–10 和 6–20 老師可以自選).
          segmented([[10, '0–10'], [20, '6–20']], scale, (s) => change(() => {
            ensure().scale = s;
            setCardioScaleDefault(s);
          }), 'RPE 量表')));
      const note = h('input', { class: 'input', value: row.text || '', placeholder: '其他，例：學生說小腿緊', 'aria-label': '這一列的其他備註' });
      note.addEventListener('input', () => { row.text = note.value; save(); });
      const noteBox = h('div', { class: 'feel-box is-wide', role: 'group', 'aria-label': '備註' },
        h('div', { class: 'feel-head' }, icon('tag'), h('span', {}, '備註')),
        h('div', { class: 'feel-chips' }, CARDIO_NOTES.map((n) => button(n, () => change(() => {
          const list = row.notes || [];
          row.notes = list.includes(n) ? list.filter((x) => x !== n) : [...list, n];
        }), 'chip-btn', { 'aria-pressed': (row.notes || []).includes(n) ? 'true' : 'false' })), note));
      const met = cardioMet(row);
      const plan = cardioPlanText(row);
      const at = ordered().indexOf(row);
      const next = ordered()[at + 1];
      const remove = holdButton('刪除這一列', () => {
        const list = ensure().rows;
        const i = list.indexOf(row);
        if (i < 0) return;
        list.splice(i, 1);
        selectedId = list[i]?.id || list[i - 1]?.id || null;
        save();
        draw();
        toast('已刪除這一列', { label: '復原', run: () => { ensure().rows.splice(i, 0, row); selectedId = row.id; save(); draw(); } });
      }, 'ghost danger-text');
      const where = row.work === 'W' ? `運動 ${row.round || ''}` : row.work === 'R' ? '休息' : `第 ${rows().filter((r) => r.phase === row.phase).indexOf(row) + 1} 列`;
      const nextWhere = next ? `${phaseName(next.phase)}${next.work === 'W' ? ` 運動 ${next.round || ''}` : next.work === 'R' ? ' 休息' : ''}` : '';
      return h('section', { class: 'cardio-editor', 'aria-label': `${name} ${where}` },
        h('div', { class: 'cardio-editor-head' },
          h('div', { class: 'stack-xs' },
            h('span', { class: 'cardio-editor-title' }, `${name}・${where}`),
            h('span', { class: 'muted small' }, [met ? `${met.toFixed(2)} MET（估計）` : '', plan].filter(Boolean).join('・'))),
          segmented(Object.entries(CARDIO_MACHINES), row.machine || 'treadmill', (m) => change(() => { row.machine = m; }), '器材'),
          !bike && segmented([['walk', '走'], ['run', '跑']], row.gait || 'walk', (g) => change(() => { row.gait = g; }), '走或跑')),
        h('div', { class: 'param-grid cardio-params' }, ...[
          bike ? tile('阻力', 'level', 'layers', '', [1], false) : tile('速度', 'speed', 'arrow', 'km/h', [0.5, 1], true),
          bike ? tile('踏頻', 'rpm', 'repeat', 'RPM', [5], false) : tile('坡度', 'grade', 'up', '%', [1], true),
          time, !planning && hrTile, !planning && readingTile].filter(Boolean)),
        !planning && rpeBox, !planning && talkBox, !planning && noteBox,
        h('div', { class: 'cardio-actions' },
          next
            ? button(`這一列記好了，下一列（${nextWhere}）`, () => { selectedId = next.id; draw(); root.querySelector('.cardio-line-btn.is-on')?.scrollIntoView({ block: 'nearest' }); }, 'big primary')
            : button(planning ? '排好了' : '有氧記好了', close, 'big primary'),
          remove));
    }

    // 心跳恢復 (旻蔚): the rate one minute after stopping, against the highest of 訓練期.
    function recoveryBlock() {
      const s = cardioSummary(session.cardio);
      const after = Number(session.cardio?.recoveryHr) || 0;
      return h('button', { type: 'button', class: 'cardio-info cardio-recovery', onclick: () => numberSheet('停下 1 分鐘後的心跳', after || '', '下/分', false, (x) => {
        ensure().recoveryHr = x ? Math.round(x) : null;
        save();
        draw();
      }) }, icon('heart'), h('span', { class: 'cardio-info-text' }, after
        ? `停下 1 分鐘心跳 ${after}・恢復 ${s.recovery} 下`
        : '心跳恢復：停下 1 分鐘後量心跳，點這裡記'));
    }

    function draw() {
      if (!selectedRow() && rows().length) selectedId = ordered()[0].id;
      const picked = selectedRow();
      root.replaceChildren(...[
        infoBar(),
        listBlock(),
        // While the interval form is open it is the one thing to fill, so the line below waits.
        picked && !showInterval && editor(picked),
        !planning && rows().some((r) => r.phase === 'main' && r.hr) && recoveryBlock(),
        rows().length > 0 && h('p', { class: 'cardio-summary', role: 'status' }, cardioSummaryText(session.cardio) || '還沒有記'),
        h('p', { class: 'muted small' }, 'MET 用 ACSM 走路／跑步公式，強度區間用儲備心跳法（220 − 年齡），都是估計，請搭配症狀和臨床判斷。'),
      ].filter(Boolean));
    }
    draw();
    return root;
  }, { wide: true });
}
