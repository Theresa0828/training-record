// Pure logic with no DOM or storage access, so it can run under `node --test`.

export const MAX_SETS = 5;
export const DEFAULT_TAGS = ['左肩痛', '腰代償', '脖子代償', '肩胛代償', '膝代償', '角度不夠', '太重', '太輕', '縮小腹太多', '骨盆後傾', '肋骨外翻', '肩膀代償'];
export const DEFAULT_PROPS = ['滾筒', '彈力帶', '瑜珈球', 'Box'];
export const APPARATUS = ['Reformer', 'Cadillac', 'Chair', 'Mat', 'Arc Barrel', 'Spine Corrector'];
export const ASSIST_LEVELS = ['無', '少', '中', '多'];
// Each apparatus has its own springs (2026-11-13). Reformer: red, blue, yellow, green. Its low/middle/high bar was
// taken out on 2026-11-26 (使用者：把 reformer 彈簧位置刪除); old records keep what they wrote, such as 2r1b m.
// Chair: black and green, each colour hung in its own Top/High/Middle/Low hole, written in capitals after
// the colour (1kT 1gL, 2026-11-16). Cadillac: yellow, purple, short red, long red, blue.
export const SPRING_SETS = {
  reformer: { colors: ['r', 'b', 'y', 'g'], positions: [], holes: [] },
  chair: { colors: ['k', 'g'], positions: [], holes: ['T', 'H', 'M', 'L'] },
  cadillac: { colors: ['y', 'p', 'rs', 'rl', 'b'], positions: [], holes: [] },
};
const SPRING_ORDER = ['r', 'rs', 'rl', 'b', 'y', 'p', 'k', 'g'];
export const SPRING_WORDS = { r: '紅', rs: '紅短', rl: '紅長', b: '藍', y: '黃', p: '紫', k: '黑', g: '綠' };

/** Which spring set an exercise uses, from its apparatus. */
export function springKind(apparatus) {
  return apparatus === 'Chair' ? 'chair' : apparatus === 'Cadillac' ? 'cadillac' : 'reformer';
}

export function springSet(apparatus) {
  return SPRING_SETS[springKind(apparatus)];
}
export const EQUIPMENT = ['啞鈴', '槓鈴', '壺鈴', '彈力帶', '六角槓', '藥球', '地雷管'];
export const BAND = '彈力帶';
export const BAND_COLORS = ['黃', '紅', '綠', '藍', '黑'];
export const BODY_GROUPS = ['下肢', '胸', '背', '肩', '手臂', '軀幹'];

/**
 * The strength body part 核心 is called 軀幹 since 2026-11-24, so it is never mixed up with the 核心 category.
 * Exercises saved before keep the old word in storage and on Drive; it is read as 軀幹.
 */
export function withTorsoGroup(exercise) {
  if (!exercise || exercise.kind === 'pilates') return exercise;
  const rename = (g) => (g === '核心' ? '軀幹' : g);
  if (exercise.group !== '核心' && !(exercise.groups || []).includes('核心')) return exercise;
  return { ...exercise, group: rename(exercise.group), ...(Array.isArray(exercise.groups) ? { groups: exercise.groups.map(rename) } : {}) };
}

// How strength exercises are classified (2026-11-24, docs/重訓動作分類.md section 2).
export const STRENGTH_PATTERNS = ['蹲類', '硬舉類', '上肢推', '上肢拉', '核心', '其他'];
/** Short names for the learning grid and the plan's count. */
export const PATTERN_SHORT = { 蹲類: '蹲', 硬舉類: '硬舉', 上肢推: '推', 上肢拉: '拉', 核心: '核心', 其他: '其他' };
/** Only pushes and pulls have a direction. */
export const PLANE_PATTERNS = ['上肢推', '上肢拉'];
export const STRENGTH_PLANES = ['水平', '垂直'];
export const STRENGTH_SIDES = ['雙側', '單側'];
/** Muscle words shared with the Pilates classification. */
export const MUSCLES = ['股四頭肌', '臀肌', '腿後肌', '內收肌', '髖外展肌', '小腿肌', '髖屈肌', '腹肌', '腹斜肌', '背伸肌', '闊背肌', '肩胛肌群', '三角肌', '旋轉肌袖', '胸肌', '二頭肌', '三頭肌'];

/** Keeps only known values. The first category is the main one; a direction only goes with a push or pull. */
export function cleanStrengthTags(tags) {
  if (!tags || typeof tags !== 'object') return null;
  const patterns = [...new Set((Array.isArray(tags.patterns) ? tags.patterns : []).filter((p) => STRENGTH_PATTERNS.includes(p)))];
  const clean = {
    patterns,
    plane: patterns.some((p) => PLANE_PATTERNS.includes(p)) && STRENGTH_PLANES.includes(tags.plane) ? tags.plane : '',
    side: STRENGTH_SIDES.includes(tags.side) ? tags.side : '',
    muscles: [...new Set((Array.isArray(tags.muscles) ? tags.muscles : []).filter((m) => typeof m === 'string' && m.trim()).map((m) => m.trim().slice(0, 12)))].slice(0, 6),
  };
  return clean.patterns.length || clean.side || clean.muscles.length ? clean : null;
}

/** The main category of a strength exercise, or 未分類. */
export function mainPattern(exercise) {
  return exercise?.tags?.patterns?.[0] || '未分類';
}

/** One short line under a strength exercise name, such as 上肢推・水平・雙側. */
export function strengthTagText(tags) {
  if (!tags?.patterns) return '';
  return [tags.patterns.join('、'), tags.plane, tags.side].filter(Boolean).join('・');
}

/** Filters strength exercises by 部位, 類別, 方向 and 單雙側. Empty filters let everything through. */
export function filterStrength(list, filters = {}) {
  return list.filter((e) => (!filters.part || exerciseGroups(e).includes(filters.part))
    && (!filters.pattern || (e.tags?.patterns || []).includes(filters.pattern))
    && (!filters.plane || e.tags?.plane === filters.plane)
    && (!filters.side || e.tags?.side === filters.side));
}

/**
 * How many strength exercises of each main category a class or plan holds, such as 蹲 1・推 2,
 * so a missing category shows at a glance. Categories with none are left out.
 */
export function patternCounts(rows, find = () => null) {
  const counts = new Map();
  for (const row of rows || []) {
    if (row.kind !== 'strength') continue;
    const pattern = mainPattern(find(row.exerciseId));
    counts.set(pattern, (counts.get(pattern) || 0) + 1);
  }
  return [...STRENGTH_PATTERNS, '未分類'].filter((p) => counts.has(p)).map((p) => ({ pattern: p, short: PATTERN_SHORT[p] || p, count: counts.get(p) }));
}

/**
 * The calendars to read bookings from. Several are allowed, because the company books Pilates and
 * strength in separate calendars (2026-11-11). Older versions saved one id as calendarId.
 */
export function chosenCalendars(ids, oldId) {
  const list = Array.isArray(ids) ? ids : oldId ? [oldId] : [];
  return [...new Set(list.filter((id) => typeof id === 'string' && id))];
}

/**
 * Each colleague's own calendars (2026-12-02, v56): on an iPad taken in turns, 今日 reads the calendars of whoever is
 * signed in, and they follow that colleague to every device. Kept in options as type 'mycal', id mc_<staff id>.
 */
export function calendarChoiceId(staffId) {
  return `mc_${staffId}`;
}

/**
 * The calendars to read here: { ids, kinds, own }. `device` is this device's own choice ({ ids, kinds }), the only
 * one before colleagues. Signed in, it is the colleague's synced choice; the first admin's falls back to the device's
 * until theirs is saved, since what was chosen before colleagues was theirs. With colleagues and nobody signed in,
 * none: one teacher's bookings must never reach the next one's 今日. `own` says the choice should be saved as theirs.
 */
export function calendarChoice(options, login, device) {
  const staff = staffList(options);
  const who = signedInStaff(staff, login);
  if (!who) {
    if (multiUserOn(staff) || login) return { ids: [], kinds: {}, own: false };
    return { ids: chosenCalendars(device?.ids), kinds: { ...(device?.kinds || {}) }, own: false };
  }
  const saved = options.find((o) => o.id === calendarChoiceId(who.id) && o.type === 'mycal' && !o.deleted);
  if (saved) return { ids: chosenCalendars(saved.calendarIds), kinds: { ...(saved.calendarKinds || {}) }, own: true };
  if (who.id === firstAdminId(staff)) return { ids: chosenCalendars(device?.ids), kinds: { ...(device?.kinds || {}) }, own: true };
  return { ids: [], kinds: {}, own: true };
}

/** One list from every calendar: the same booking shared into two calendars counts once, in time order. */
export function mergeCalendarEvents(lists) {
  const byId = new Map();
  for (const list of lists) for (const event of list || []) if (!byId.has(event.id)) byId.set(event.id, event);
  return [...byId.values()].sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')) || a.id.localeCompare(b.id));
}

/**
 * Every body part a strength exercise belongs to; the first is its main one (2026-11-09).
 * Finding uses all of them, counting uses only the main one so nothing is counted twice.
 */
export function exerciseGroups(exercise) {
  const list = (exercise?.groups || []).filter(Boolean);
  if (list.length) return list;
  return [exercise?.group || '其他'];
}

/** Stores the chosen parts: `groups` holds all of them, `group` the main one, which older code reads. */
export function withGroups(exercise, groups) {
  const list = [...new Set(groups.filter(Boolean))];
  const clean = list.length ? list : ['其他'];
  return { ...exercise, group: clean[0], groups: clean };
}

export function newId(prefix = 'x') {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${random}`;
}

/** When a record made by newId was made, read back from its id (v84); null for ids made otherwise (示範、內建). */
export function idTime(id) {
  const m = /^[a-z]+_([0-9a-z]{8})[0-9a-z]{6,8}$/.exec(String(id || ''));
  if (!m) return null;
  const ms = parseInt(m[1], 36);
  return ms > Date.UTC(2025, 0, 1) && ms < Date.UTC(2100, 0, 1) ? ms : null;
}

/** 「12/03 建」 under a card's name, so two cards with the same name can be told apart (v84); '' when unknown. */
export function madeOnText(id) {
  const ms = idTime(id);
  if (!ms) return '';
  const d = new Date(ms);
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} 建`;
}

export function dateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses a booking title such as 老師名一對一器械皮拉提斯（學生名）【私人預約】.
 * Returns null when the booking is not this teacher's or has no student name.
 */
export function parseBookingTitle(title, teacher) {
  const text = String(title || '').trim();
  if (!teacher || !text.startsWith(teacher) || !text.includes('一對一')) return null;
  const match = text.match(/[（(]([^（）()]+)[）)]/);
  // Marks are never part of the name here either (2026-12-07): 老師名一對一（#王小明） is 王小明.
  const student = match ? match[1].trim().split(/[\s　]+/).map(cleanWord).filter(Boolean).join(' ') : '';
  if (!student) return null;
  return { student, kind: text.includes('皮拉提斯') ? 'pilates' : 'strength' };
}

/** A title that belongs to this teacher but cannot be read, shown so no booking is silently lost. */
export function isUnreadableBooking(title, teacher) {
  const text = String(title || '').trim();
  return !!teacher && text.startsWith(teacher) && text.includes('一對一') && !parseBookingTitle(text, teacher);
}

/**
 * The teacher's own booking calendars (2026-11-12): one calendar per kind of class, so the calendar says
 * Pilates or strength, and the title is only the student's name. Two students with the same name get
 * a four-digit birthday after it: 王小明 0828.
 */
export const CALENDAR_KINDS = [['pilates', '皮拉提斯'], ['strength', '重訓'], ['clinic', '預約診'], ['shared', '公司共用']];

/**
 * 預約診 (2026-12-11 the user): a teacher's own calendar of students who come from 老師（預約診）. They are recorded like
 * any class, but are not checked out or booked in Trainge, so the class has no number (第幾堂), is never reconciled with
 * Trainge, and the weekly numbers list it apart. Titles read like the other own calendars: only the name.
 */
export const CLINIC_LABEL = '預約診';

/** A first guess from the calendar's name; the teacher can change it in 設定. */
export function guessCalendarKind(name) {
  const text = String(name || '').toLowerCase();
  if (/預約診|門診/.test(text)) return 'clinic';
  if (/皮拉提斯|pilates|器械|reformer/.test(text)) return 'pilates';
  if (/重訓|肌力|weight|strength|健身/.test(text)) return 'strength';
  return 'shared';
}

// What colleagues write around a name (2026-11-24 第四輪表單): notes always come after the full name, either stuck
// to it (陳小小女士) or after a space (黃中中女士 會員, 盧OOO 盧姊 VIP). They are dropped and never shown.
// 2026-12-02 the user added VVIP, 舊生, 董事長 and 老師.
const NAME_NOTES = /(會員|V?VIP|家屬|顧問|舊生|董事長)$/i;
const HONORIFICS = /(女士|先生|小姐|老師)$/;
// A whole word that is only one of these is never the name, even when it comes first (VVIP 王小明).
const NOTE_WORD = /^(會員|V?VIP|家屬|顧問|舊生|董事長|女士|先生|小姐|老師)$/i;
const LATIN_WORD = /^[A-Za-z][A-Za-z.'’-]*$/;
// 2026-12-17 (v88, a colleague's 預約診 booking never showed): a foreign student's full name in capitals ran past the
// 12 characters a Chinese name may have, and the whole booking was dropped. A name that starts with a capital may be
// up to 40 characters; only capitalized words join it, so lowercase English after it is a note (Amy Chen lower back).
// One capitalized word followed by lowercase ones reads as a phrase (Lunch break), not a name.
const LATIN_NAME_MAX = 40;
// A price is never the name nor a birthday ($3000, NT$1500, 1500元), and after a comma only a birthday counts.
const MONEY = /^(?:NT\$?|[$＄])\s*[\d,.]+|^[\d,.]+元$/i;
const NOTE_AFTER = /[,，;；]/;
// Titles that are no class at all (2026-12-02): an open slot, the SONO machine, a meal; a 討論會 (2026-12-03), a 讀書會 (2026-12-14, v84).
const NO_CLASS = /可排|吃飯|討論會|讀書會|\bSONO\b/i;
const DASHES = /[-－—–]/g;
// Marks and symbols are never part of a name (2026-12-07 the user: #王小明 is 王小明): #, *, !, ★, emoji…
// Only what a real name may hold stays: letters, digits, the dot of 阿布·都拉, the dash and dot of Latin names.
const MARKS_AT_START = /^[^\p{L}\p{N}（(]+/u;
const NOT_IN_NAME = /[^\p{L}\p{N}·・.'’\-－]/gu;
const NAME_EDGE = /^[·・.'’\-－]+|[·・.'’\-－]+$/g;
const cleanWord = (word) => word.replace(NOT_IN_NAME, '').replace(NAME_EDGE, '');
// 不約課 with its brackets (both, one or none) and a dash after it: (不約課)王小明, 不約課-王小明, 王小明（不約課）.
const NO_TRAINGE = /不約課/;
const NO_TRAINGE_WORD = /[（(]?\s*不約課\s*[）)]?\s*[-－—–]?/g;

/**
 * The colleagues' short ways of writing leave (2026-12-02): (假-病) and 病假- are 病假, (假-事) and 事假- are 事假,
 * (假-遊), 出遊假- and (假-國) are 出遊, (假-師) is the teacher's own leave. Anything else stays as written.
 */
const PERSONAL_LEAVE = /出差|讀書/;
const LEAVE_WORDS = { '假-病': '病假', 病假: '病假', '假-事': '事假', 事假: '事假', '假-遊': '出遊', 出遊假: '出遊', 出遊: '出遊', '假-國': '出遊', '假-師': '老師休假' };
export function leaveReason(text) {
  const raw = String(text || '').replace(/\s+/g, '').replace(DASHES, '-');
  // 2026-12-03 the user: any 旅遊 or 旅假 is 出遊, and anything with off (魚off) is the teacher's own leave.
  if (/off/i.test(raw)) return '老師休假';
  // 特休 and 休假 are the teacher's own leave too (CLAUDE.md, 第十輪: 同事會寫休假／off／特休).
  if (/特休|休假/.test(raw)) return '老師休假';
  if (/旅遊|旅假/.test(raw)) return '出遊';
  // 2026-12-10 the user: 出差 and 讀書 on the calendar count as 事假.
  if (PERSONAL_LEAVE.test(raw)) return '事假';
  return LEAVE_WORDS[raw] || raw;
}
// A word that is only leave, with no student: (事假, 旅遊假, 病假, 出差, 讀書. Such a title cannot be read as a name.
const LEAVE_ONLY = /^[（(]?\s*(?:假\s*[-－—–]\s*\S{1,2}|\S{0,3}假|\S{0,4}(?:off|特休)|\S{0,2}(?:出差|讀書))\s*[）)]?$/i;

/**
 * One person in a title. A change such as 病假 may come first in brackets, sometimes only the closing one
 * ((病假)黃大大, 病假）黃大大). The first word is the name; an English name keeps its surname (Amy Chen).
 * A four-digit birthday may follow, stuck to the name or after a space. Everything else is a note.
 */
function parseTitlePerson(part) {
  // 隔週 in front only says the student comes every other week (2026-12-03): it is a note, not leave.
  let text = String(part || '').trim().replace(MARKS_AT_START, '').replace(/^隔週\s*[-－—–]?\s*/, '');
  // 不約課 (2026-12-11 the user): a class held but on purpose not booked in Trainge, how a teacher gives back a class
  // Trainge charged too many. It is a class, never leave, and never the name, wherever it is written.
  const noTrainge = NO_TRAINGE.test(text);
  if (noTrainge) text = text.replace(NO_TRAINGE_WORD, ' ').trim().replace(MARKS_AT_START, '');
  let change = '';
  const bracket = text.match(/^[（(]?\s*([^（）()\s]{1,8})\s*[）)]\s*/);
  // Leave may also come first with a dash instead of brackets: 病假-王小明, 出遊假-王小明, 魚off-王小明.
  const dashed = !bracket && (text.match(/^(假\s*[-－—–]\s*[病事遊國師]|假\s*[-－—–]\s*旅遊)[\s\-－—–]*/)
    || text.match(/^([^\s（）()\-－—–]{1,3}假|[^\s（）()\-－—–]{0,4}(?:off|特休)|[^\s（）()\-－—–]{0,2}(?:出差|讀書))(?:\s*[-－—–]\s*|\s+)/i));
  // Only the opening bracket, then a space or nothing: (事假 王小明, (事假.
  const opened = !bracket && !dashed && text.match(/^[（(]\s*([^（）()\s]{1,8})(?:\s+|$)/);
  const found = bracket || dashed || opened;
  if (found) {
    change = leaveReason(found[1]);
    text = text.slice(found[0].length);
  }
  // 2026-12-03 the user: whatever is inside brackets is never the name, with both brackets or only one,
  // full- or half-width. Later in the title it is a note (王小明（盧姊）), or the leave when it reads as one (王小明(事假)).
  const notes = [];
  text = text.replace(/[（(]([^（）()]*)[）)]/g, (_, inside) => { notes.push(inside); return ' '; })
    .replace(/[（(]([^（）()]*)$/, (_, inside) => { notes.push(inside); return ' '; })
    .replace(/^([^（）()]*)[）)]/, (_, inside) => { notes.push(inside); return ' '; })
    .replace(/[（）()]/g, ' ');
  if (!change) {
    const leave = notes.map((note) => note.trim()).find((note) => note && LEAVE_ONLY.test(note));
    if (leave) change = leaveReason(leave);
  }
  const wordsOf = (part) => part.split(/[\s　]+/).filter((word) => !MONEY.test(word)).map(cleanWord).filter(Boolean);
  // After a comma only a birthday still counts (王小明，0828); the rest is a note.
  const [head, ...afterComma] = text.split(NOTE_AFTER);
  const words = wordsOf(head);
  const later = wordsOf(afterComma.join(' '));
  while (words.length > 1 && NOTE_WORD.test(words[0])) words.shift();
  // Leave written after the name with a space (王小明 特休, 王小明 事假) is the change, not a note to drop.
  if (!change) {
    const leave = words.slice(1).find((word) => LEAVE_ONLY.test(word));
    if (leave) change = leaveReason(leave);
  }
  if (!words.length) return null;
  let name = words.shift();
  const capital = LATIN_WORD.test(name) && /^[A-Z]/.test(name);
  let phrase = false;
  while (LATIN_WORD.test(name.split(' ').pop()) && words.length && LATIN_WORD.test(words[0]) && !/^v?vip$/i.test(words[0])) {
    if (capital && !/^[A-Z]/.test(words[0])) { phrase = !name.includes(' '); break; }
    name += ` ${words.shift()}`;
  }
  if (phrase) return null;
  let birthday = '';
  for (;;) {
    const stuck = name.match(/^(.+?)(\d{4})$/);
    if (stuck) { birthday = birthday || stuck[2]; name = stuck[1]; continue; }
    // A mark left behind (王小明-0828, 王小明.0828) is not part of the name either.
    const shorter = name.replace(NAME_EDGE, '').replace(NAME_NOTES, '').replace(HONORIFICS, '').trim();
    // A name is at least two characters, so 林先生 alone stays as it is.
    if (shorter !== name && shorter.length >= 2) { name = shorter; continue; }
    break;
  }
  if (!birthday) birthday = [...words, ...later].find((word) => /^\d{4}$/.test(word)) || '';
  if (!name || name.length > (capital ? LATIN_NAME_MAX : 12) || LEAVE_ONLY.test(name)) return null;
  return { student: name, birthday, change, ...(noTrainge ? { noTrainge: true } : {}) };
}

/**
 * A title on the teacher's own calendar. 可排 marks a slot still open for booking: it is no class and is not shown;
 * so are SONO and 吃飯, and the teacher's own leave with no student ((假-師) alone).
 * A 1:2 class has two names split by / (王小明/陳小小), or starts with 一對二 and splits them by 、 (一對二❗️王小明、陳小小).
 * Returns null when a name cannot be read.
 */
export function parseOwnTitle(title) {
  let text = String(title || '').replace(/【[^】]*】/g, '').trim().replace(MARKS_AT_START, '');
  if (!text) return null;
  if (NO_CLASS.test(text)) return { open: true, people: [] };
  if (/^[（(]?\s*假\s*[-－—–]\s*師\s*[）)]?\s*$/.test(text)) return { open: true, people: [] };
  // Only leave and no one's name (事假, 病假, 特休, 老師特休) is no student either (2026-12-03 the user): not shown.
  if (LEAVE_ONLY.test(text.replace(/[（）()]/g, '').trim())) return { open: true, people: [] };
  // 不約課 alone names no one; written in front of a 1:2 class it is for both students.
  if (NO_TRAINGE.test(text) && !text.replace(NO_TRAINGE_WORD, '').replace(/[\s（）()]/g, '')) return { open: true, people: [] };
  const wholeNoTrainge = /^[（(]?\s*不約課/.test(text);
  // 一對二 and the marks after it (❗️, ：, a space) come off; the names follow.
  // Only then do 、 and commas split names, so a comma in any other title is not read as a second student.
  const pairMark = /^一對二/.test(text);
  text = text.replace(/^一對二[^\p{L}\p{N}（(]*/u, '');
  if (!text) return null;
  const people = text.split(pairMark ? /[/／、，,]/ : /[/／]/).map(parseTitlePerson);
  if (people.length > 2 || people.some((person) => !person)) return null;
  // The teacher's own leave or a closed day (颱風, 國定假日) stops the whole 1:2 class, written in front of the first
  // name or not: （假-師） 甲/乙 is no class for 乙 either (2026-12-10, a colleague's 1:2 showed 乙 as held). A student's
  // own leave stays with that student, and the other comes as usual.
  const whole = people.find((person) => person.change && (person.change === '老師休假' || CLOSED_WORDS.test(person.change)));
  if (whole) people.forEach((person) => { if (!person.change) person.change = whole.change; });
  if (wholeNoTrainge) people.forEach((person) => { person.noTrainge = true; });
  return { open: false, people };
}

/**
 * A student card that an older version made from a title it misread (事假-王小明, SONO, 可排, 一對二❗️甲、乙, (事假).
 * Read again as a title today, its name would not come back as itself (2026-12-03).
 */
export function misreadStudentName(name) {
  const text = String(name || '').trim();
  const parsed = parseOwnTitle(text);
  if (!parsed || parsed.open || parsed.people.length !== 1) return true;
  const [person] = parsed.people;
  return person.student !== text || !!person.change;
}

/**
 * Misread cards for the admin to clear: never sample students or ones already deleted. Cards with a class on them
 * are listed apart, because their classes belong to a real student and are merged instead.
 */
const CARD_ONLY_KEYS = new Set(['id', 'name', 'aliases', 'isNew', 'fieldAt', 'updatedAt', 'createdAt', 'archived', 'archivedAt', 'restoredAt', 'by', 'staffId']);
const filled = (value) => value !== undefined && value !== null && value !== '' && value !== false
  && !(Array.isArray(value) && !value.length) && !(typeof value === 'object' && !Array.isArray(value) && !Object.keys(value).length);

export function misreadStudents(students, sessions) {
  const withClass = new Set(sessions.filter((s) => !s.deleted).map((s) => s.studentId));
  // A card someone already wrote on (goal, pain, problems, birthday) is kept too, so nothing typed is lost.
  const used = (s) => withClass.has(s.id) || Object.entries(s).some(([key, value]) => !CARD_ONLY_KEYS.has(key) && filled(value));
  const found = students.filter((s) => !s.deleted && !s.demo && misreadStudentName(s.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  return { clear: found.filter((s) => !used(s)), keep: found.filter(used) };
}

/**
 * A card named with a mark an older version, or an iPad still on it, read from the calendar (#張國蘋, 2026-12-07):
 * the name without the marks, or '' when there are none or what is left is not one plain name (#事假 stays for the
 * admin's list of misread cards).
 */
export function nameWithoutMarks(name) {
  const text = String(name || '').trim();
  const cleaned = text.split(/[\s　]+/).map(cleanWord).filter(Boolean).join(' ');
  if (!cleaned || cleaned === text) return '';
  const parsed = parseOwnTitle(cleaned);
  const person = parsed && !parsed.open && parsed.people.length === 1 ? parsed.people[0] : null;
  return person && person.student === cleaned && !person.change && !person.birthday ? cleaned : '';
}

/**
 * Cards to rename without their marks: { student, name }. A card whose clean name another card already has is left
 * as it is (the admin merges or clears it), so two people are never made into one by the app alone. The old name
 * is kept as another way of writing the name, so an iPad still on the older version finds the same card.
 */
export function markedNameFixes(students) {
  const live = students.filter((s) => !s.deleted);
  const taken = new Set(live.flatMap((s) => [s.name, ...(s.aliases || [])]));
  const fixes = [];
  for (const student of live) {
    const name = nameWithoutMarks(student.name);
    if (!name || taken.has(name)) continue;
    taken.add(name);
    fixes.push({ student, name });
  }
  return fixes;
}

/** The older one-name reading, kept for anything that only needs the name and birthday. */
export function parsePlainTitle(title) {
  const parsed = parseOwnTitle(title);
  if (!parsed || parsed.open || parsed.people.length !== 1) return null;
  return { student: parsed.people[0].student, birthday: parsed.people[0].birthday };
}

/**
 * One calendar event as the bookings the app keeps. A 1:2 class becomes one booking per student, tied by group,
 * so every per-student list (下次上課, new students, plans) keeps working. 可排 gives none. A change such as
 * (病假) stays on the booking as change: the student is found, but it is not a class.
 */
export function bookingsFromEvent(event, teacher) {
  const own = event.calendarKind && event.calendarKind !== 'shared';
  // A 預約診 class is not Pilates or strength by its calendar: strength until the teacher records otherwise.
  const clinic = event.calendarKind === 'clinic';
  const base = { id: event.id, date: event.date, time: event.time, ...(clinic ? { clinic: true } : {}) };
  const ownKind = clinic ? 'strength' : event.calendarKind;
  // An old-style title still reads the same way on any calendar.
  const formal = parseBookingTitle(event.title, teacher);
  if (formal) return [{ ...base, student: formal.student, birthday: '', kind: own && !clinic ? ownKind : formal.kind, unreadable: false, title: '' }];
  if (!own) return [{ ...base, student: '', birthday: '', kind: 'strength', unreadable: isUnreadableBooking(event.title, teacher), title: event.title }];
  const parsed = parseOwnTitle(event.title);
  if (parsed?.open) return [];
  if (!parsed) return [{ ...base, student: '', birthday: '', kind: ownKind, unreadable: true, title: event.title }];
  const pair = parsed.people.length > 1;
  return parsed.people.map((person, index) => ({
    ...base,
    ...(pair ? { id: `${event.id}#${index + 1}`, group: event.id } : {}),
    student: person.student,
    birthday: person.birthday,
    kind: ownKind,
    unreadable: false,
    title: '',
    ...(person.change ? { change: person.change } : {}),
    ...(person.noTrainge ? { noTrainge: true } : {}),
  }));
}

/** A birthday as four digits (月日), or '' when it is not one. */
export function cleanBirthday(text) {
  const digits = String(text || '').replace(/\D/g, '');
  if (digits.length !== 4) return '';
  const month = Number(digits.slice(0, 2));
  const day = Number(digits.slice(2));
  return month >= 1 && month <= 12 && day >= 1 && day <= 31 ? digits : '';
}

/**
 * Which student a booking is for. Same name (or another name for them) first; when the title has a birthday,
 * only the student with that birthday. A title without one belongs to the only student of that name, or else to the
 * only one of them with no birthday recorded. Anything unclear matches nobody rather than the wrong student.
 */
export function studentForEvent(students, event) {
  const name = String(event?.student || '').trim();
  if (!name) return null;
  const same = students.filter((s) => !s.deleted && (s.name === name || (s.aliases || []).includes(name)));
  const birthday = event.birthday || '';
  if (birthday) {
    // A birthday nobody has yet is a new namesake: mixing two people's records would be worse than a new card,
    // which the teacher can still merge into the old one.
    const exact = same.filter((s) => s.birthday === birthday);
    return exact.length === 1 ? exact[0] : null;
  }
  if (same.length === 1) return same[0];
  const plain = same.filter((s) => !s.birthday);
  return plain.length === 1 ? plain[0] : null;
}

/** Several students share this name, all have birthdays, and the title has none: nobody can tell which. */
export function bookingIsUnclear(students, event) {
  if (!event?.student || event.birthday || studentForEvent(students, event)) return false;
  const name = String(event.student).trim();
  return students.filter((s) => !s.deleted && (s.name === name || (s.aliases || []).includes(name))).length > 1;
}

/**
 * Later bookings for someone not in the student list yet, one per person. Creating them before the first class
 * lets a new student's first plan be written ahead (2026-11-17). Unclear or unreadable titles are left out.
 */
export function newStudentBookings(events, students, today) {
  const seen = new Set();
  const result = [];
  for (const event of events) {
    if (!event?.student || event.unreadable || event.date <= today) continue;
    if (studentForEvent(students, event) || bookingIsUnclear(students, event)) continue;
    const key = `${String(event.student).trim()}|${event.birthday || ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(event);
  }
  return result;
}

export function findStudentByName(students, name) {
  const target = String(name || '').trim();
  return students.find((s) => !s.deleted && (s.name === target || (s.aliases || []).includes(target))) || null;
}

/** Normal means below both 120 systolic and 80 diastolic, as the teacher defined it. */
export function isBpFlagged(sys, dia) {
  return (Number(sys) >= 120) || (Number(dia) >= 80);
}

// 運動後血壓 (2026-12-06, from the teachers' form): a class holds any number of readings after exercise in
// session.after, each with blood pressure, heart rate, SpO2, how the student felt and a note. Nothing blocks the class.
export const NO_COMPLAINT = '沒有不舒服';
export const AFTER_FEELINGS = [NO_COMPLAINT, '頭暈', '喘', '胸悶', '頭痛', '噁心', '很累'];
// What gets marked (a colleague's answer): above 120/80, much higher than before class, SpO2 under 95%.
// 「高很多」 is 20 systolic or 10 diastolic over the reading before class; to be confirmed by the user.
export const AFTER_RULES = { sysRise: 20, diaRise: 10, spo2Low: 95 };

export function makeReading(at = new Date()) {
  return { id: newId('aft'), at: at.toISOString(), sys: null, dia: null, hr: null, spo2: null, feel: [], note: '' };
}

/** Whether anything was written in a reading. An empty one (opened and left) does not count. */
export function readingHasContent(reading) {
  return !!(reading && (reading.sys || reading.dia || reading.hr || reading.spo2
    || (reading.feel || []).length || String(reading.note || '').trim()));
}

/** The readings after exercise that hold something, in the order they were taken. */
export function afterReadings(session) {
  return (session?.after || []).filter(readingHasContent);
}

/** What to mark on one reading, in words. Feelings are written as they are, not marked. */
export function readingFlags(reading, session = {}) {
  if (!reading) return [];
  const flags = [];
  if ((reading.sys || reading.dia) && isBpFlagged(reading.sys, reading.dia)) flags.push('高於 120/80');
  const rise = (now, before, limit) => Number(now) > 0 && Number(before) > 0 && Number(now) - Number(before) >= limit;
  if (rise(reading.sys, session.bpSys, AFTER_RULES.sysRise) || rise(reading.dia, session.bpDia, AFTER_RULES.diaRise)) flags.push('比上課前高很多');
  if (Number(reading.spo2) > 0 && Number(reading.spo2) < AFTER_RULES.spo2Low) flags.push(`血氧低於 ${AFTER_RULES.spo2Low}%`);
  return flags;
}

/** 128/84・心跳 96・血氧 97%・頭暈・休息後好多了 */
export function readingText(reading, { feel = true } = {}) {
  if (!reading) return '';
  return [
    reading.sys || reading.dia ? `${reading.sys || '—'}/${reading.dia || '—'}` : '',
    reading.hr ? `心跳 ${reading.hr}` : '',
    reading.spo2 ? `血氧 ${reading.spo2}%` : '',
    ...(feel ? reading.feel || [] : []),
    feel ? String(reading.note || '').trim() : '',
  ].filter(Boolean).join('・');
}

/**
 * The reading before class as one reading (v62, 2026-12-06: 運動前 is written like 運動後): blood pressure, heart
 * rate, SpO2, how the student felt and a note. The numbers stay where they always were (bpSys, bpDia, hr), so older
 * versions still read them; spo2, preFeel and preNote are new.
 */
export function beforeReading(session) {
  if (!session) return null;
  return { sys: session.bpSys, dia: session.bpDia, hr: session.hr, spo2: session.spo2 ?? null, feel: session.preFeel || [], note: session.preNote || '' };
}

/** What to mark before class: above 120/80, SpO2 under 95%. */
export function beforeFlags(session) {
  const r = beforeReading(session);
  if (!r) return [];
  const flags = [];
  if ((r.sys || r.dia) && isBpFlagged(r.sys, r.dia)) flags.push('高於 120/80');
  if (Number(r.spo2) > 0 && Number(r.spo2) < AFTER_RULES.spo2Low) flags.push(`血氧低於 ${AFTER_RULES.spo2Low}%`);
  return flags;
}

/** 14:32 from a reading's time. */
export function readingTime(reading) {
  const when = new Date(reading?.at || '');
  return Number.isNaN(when.getTime()) ? '' : `${String(when.getHours()).padStart(2, '0')}:${String(when.getMinutes()).padStart(2, '0')}`;
}

/**
 * Whether this class should have a reading after exercise, and why: the profile says so (heart disease, high
 * blood pressure, pregnancy), or today's reading before class was high. Only a reminder; it never blocks.
 */
export function afterDue(student, session) {
  if (student?.afterBp) return '學生資料有勾「運動後要量血壓」';
  // Blood-pressure and heart medicines (2026-12-14 使用者): as if 運動後要量血壓 were ticked, the profile left as it is.
  const meds = medsFlags(student?.meds);
  if (meds.slows.length || meds.bp.length) return '有吃血壓、心臟藥';
  if (session && (session.bpSys || session.bpDia) && isBpFlagged(session.bpSys, session.bpDia)) return '上課前血壓偏高';
  return '';
}

/** Before and after, class by class, newest first, for the overview: only classes with a reading after exercise. */
export function bpHistory(history, limit = 12) {
  return history.filter((s) => afterReadings(s).length).slice(0, limit).map((s) => ({
    date: s.date,
    before: s.bpSys || s.bpDia || s.spo2 ? { sys: s.bpSys, dia: s.bpDia, hr: s.hr, ...(s.spo2 ? { spo2: s.spo2 } : {}) } : null,
    after: afterReadings(s),
    flags: [...new Set(afterReadings(s).flatMap((r) => readingFlags(r, s)))],
  }));
}

// 器材格數 (2026-12-06, from the teachers' form): where a machine was set for this student, such as 插銷 5 or
// 座椅 3. Each row holds one number per named spot in row.spots; the next class starts from the last numbers
// written for the same exercise, and a plan can carry them too. The usual names come first; others typed by a
// teacher are found again in the classes, so nothing new is stored or synced for them.
export const SPOT_NAMES = ['座椅', '靠背', '插銷', '架高', '滑輪', '腳踏桿', '頭枕'];

function validSpot(spot) {
  return !!(spot && String(spot.name || '').trim() && Number.isFinite(Number(spot.value)) && spot.value !== null && spot.value !== '');
}

/** The spots of a row worth showing, each { name, value }. */
export function rowSpots(row) {
  return (row?.spots || []).filter(validSpot);
}

/** 插銷 5・座椅 3 */
export function spotsText(row) {
  return rowSpots(row).map((spot) => `${spot.name} ${spot.value}`).join('・');
}

/** Sets one spot's number; null takes the spot away. The order stays as the spots were added. */
export function setSpot(row, name, value) {
  const spots = rowSpots(row).map((spot) => ({ ...spot }));
  const at = spots.findIndex((spot) => spot.name === name);
  if (value === null || value === undefined) {
    if (at !== -1) spots.splice(at, 1);
  } else if (at === -1) spots.push({ name, value });
  else spots[at].value = value;
  if (spots.length) row.spots = spots;
  else delete row.spots;
  return row;
}

/** The last spots written for this exercise in the student's classes (newest first), as a copy, or null. */
export function lastSpots(history, exerciseId) {
  for (const session of history || []) {
    const row = (session.rows || []).find((r) => r.exerciseId === exerciseId && rowSpots(r).length);
    if (row) return rowSpots(row).map((spot) => ({ name: spot.name, value: spot.value }));
  }
  return null;
}

/**
 * Gives every row without spots the last ones written for its exercise. A row that has never been set to 次數 or 秒數
 * takes that too: this student's last time first, then the last time anyone did the exercise (others, any order).
 */
export function fillSpots(rows, history, others = []) {
  for (const row of rows || []) {
    if (!('timed' in row)) {
      const timed = lastTimed(history, row.exerciseId) ?? lastTimedAnywhere(others, row.exerciseId);
      if (timed) row.timed = true;
    }
    if (rowSpots(row).length) continue;
    const spots = lastSpots(history, row.exerciseId);
    if (spots) row.spots = spots;
  }
  return rows;
}

// 動作可以記秒數 (2026-12-11 一位老師回報「棒式要記秒數」，使用者：不限棒式): row.timed means every set's reps are
// seconds. Any exercise can be switched in class or when planning; the next class starts the way it was last done.
// timed: false is kept once a teacher switches back, so an old timed class never switches the row again.
// An iPad still on an older version shows the number as 次數 and keeps row.timed as it is.
export function isTimed(row) {
  return row?.timed === true;
}

/** 秒 for a timed row, 下 otherwise. */
export function repsUnit(row) {
  return isTimed(row) ? '秒' : '下';
}

/**
 * One line of 回家功課 from a row of today's class (2026-12-14, v80: a teacher wished for homework in 回報使用問題):
 * 「橋式 3 組 × 10 下」. The reps are the last set done, else the plan.
 */
// 暖身、放鬆 (2026-12-14 使用者: 上課前後的徒手暖身、滾筒放鬆不知道記在哪裡). v85 (2026-12-14 回報「現在這樣的預設不實用」):
// pick a tool, then the muscles, making lines like 「滾筒・股四頭肌」. Tools are the user's three; the muscles are Claude's
// list, to be confirmed. Each teacher can add their own of both (options 'wtool', 'wmuscle'), in Chinese and English.
export const WARMUP_TOOLS = [
  { name: '滾筒', altName: 'Foam roller' }, { name: '按摩球', altName: 'Massage ball' }, { name: '徒手', altName: 'Bodyweight' },
  // v86 (2026-12-14 使用者: 課前暖身和放鬆都加上動態伸展和靜態伸展).
  { name: '動態伸展', altName: 'Dynamic stretch' }, { name: '靜態伸展', altName: 'Static stretch' },
];
// Movements that are neither a tool nor a muscle (貓牛式, 死蟲…): none built in, each teacher adds their own (v86, 2026-12-14
// 使用者: 其他可以新增動作), options of type 'wmove'. A movement is written on its own, without a tool.
export const WARMUP_MOVES = [];
export const WARMUP_MUSCLES = [
  { name: '頸部', altName: 'Neck' }, { name: '上斜方肌', altName: 'Upper trapezius' }, { name: '胸椎', altName: 'Thoracic spine' },
  { name: '胸大肌', altName: 'Pecs' }, { name: '背闊肌', altName: 'Lats' }, { name: '肩胛周圍', altName: 'Scapular muscles' },
  { name: '旋轉肌袖', altName: 'Rotator cuff' }, { name: '前臂', altName: 'Forearm' }, { name: '下背', altName: 'Lower back' },
  { name: '臀大肌', altName: 'Glute max' }, { name: '臀中肌', altName: 'Glute med' }, { name: '梨狀肌', altName: 'Piriformis' },
  { name: '髖屈肌', altName: 'Hip flexors' }, { name: '內收肌', altName: 'Adductors' }, { name: '股四頭肌', altName: 'Quads' },
  { name: '腿後肌', altName: 'Hamstrings' }, { name: '髂脛束', altName: 'IT band' }, { name: '小腿', altName: 'Calves' },
  { name: '足底', altName: 'Plantar fascia' },
];
const WARMUP_JOIN = '・';
const WARMUP_KINDS = { tool: ['wtool', WARMUP_TOOLS], muscle: ['wmuscle', WARMUP_MUSCLES], move: ['wmove', WARMUP_MOVES] };
/** The option type a teacher's own tool, muscle or movement is saved as. */
export const warmupOptionType = (kind) => WARMUP_KINDS[kind][0];
/** The built-in tools, muscles or movements, then the teacher's own (options 'wtool', 'wmuscle', 'wmove'), without repeats. */
export function warmupChoices(kind, options = []) {
  const [type, base] = WARMUP_KINDS[kind];
  const seen = new Set(base.map((item) => item.name));
  const own = options.filter((o) => o && o.type === type && !o.deleted && String(o.name || '').trim())
    .map((o) => ({ id: o.id, name: String(o.name).trim(), altName: String(o.altName || '').trim(), own: true }))
    .filter((item) => !seen.has(item.name) && seen.add(item.name));
  return [...base, ...own];
}
/** One line: 「滾筒・股四頭肌」. Stored in Chinese (or as written), so older copies and the PDF read it as it is. */
export function warmupItem(tool, muscle) {
  return [tool, muscle].map((part) => String(part || '').trim()).filter(Boolean).join(WARMUP_JOIN);
}
/** A line back into its tool and muscle; an older line like 「貓牛式」 is all muscle-less text: { tool: '', muscle: '', text }. */
export function splitWarmupItem(text) {
  const value = String(text || '');
  const at = value.indexOf(WARMUP_JOIN);
  return at > 0 ? { tool: value.slice(0, at), muscle: value.slice(at + 1), text: value } : { tool: '', muscle: '', text: value };
}
/** A line in the teacher's language (中文／英文／照寫的), looking each part up in the tools and muscles. */
export function warmupItemIn(text, lang, tools = WARMUP_TOOLS, muscles = WARMUP_MUSCLES, moves = WARMUP_MOVES) {
  const { tool, muscle } = splitWarmupItem(text);
  const shown = (name, list) => exerciseNameIn(list.find((item) => item.name === name || item.altName === name) || { name }, lang);
  if (!lang) return String(text || '');
  if (!tool) return shown(String(text || ''), moves);
  return warmupItem(shown(tool, tools), shown(muscle, muscles));
}
/** What was ticked before ('before') or after ('after') the class. */
export function warmupList(session, part) {
  const list = session?.warmup?.[part];
  return Array.isArray(list) ? list.filter(Boolean) : [];
}
/** Tick or untick one item; the order they were tapped is kept. */
export function toggleWarmup(session, part, name) {
  const warmup = { before: [], after: [], note: '', ...(session.warmup || {}) };
  const list = warmupList(session, part);
  warmup[part] = list.includes(name) ? list.filter((n) => n !== name) : [...list, name];
  session.warmup = warmup;
  return session;
}
/** 暖身、放鬆 in one line each for 過去紀錄 and the PDF: ['暖身：滾筒 胸椎、貓牛式', '放鬆：伸展 胸'], note last. */
export function warmupLines(session) {
  const before = warmupList(session, 'before');
  const after = warmupList(session, 'after');
  const note = String(session?.warmup?.note || '').trim();
  return [before.length && `暖身：${before.join('、')}`, after.length && `放鬆：${after.join('、')}`, note && `暖身放鬆備註：${note}`].filter(Boolean);
}
/** The short value under the 暖身・放鬆 button: 「暖身 2・放鬆 1」, or '' when nothing is written. */
export function warmupShort(session) {
  const before = warmupList(session, 'before').length;
  const after = warmupList(session, 'after').length;
  const note = String(session?.warmup?.note || '').trim();
  const parts = [before && `暖身 ${before}`, after && `放鬆 ${after}`].filter(Boolean);
  return parts.length ? parts.join('・') : note ? '已寫' : '';
}

export function homeworkLine(row, name = row?.name) {
  const sets = row?.sets || [];
  const done = [...sets].reverse().find((set) => set.done && Number(set.reps) > 0);
  const reps = Number(done?.reps) || Number(sets[0]?.planReps) || Number(sets[0]?.reps) || 0;
  return `${name || ''} ${sets.length || 1} 組${reps ? ` × ${reps} ${repsUnit(row)}` : ''}`.trim();
}
/** Adds a line to the homework text unless it is there already. */
export function addHomeworkLine(text, line) {
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean);
  if (!line || lines.includes(line.trim())) return lines.join('\n');
  return [...lines, line.trim()].join('\n');
}

/** 秒數 or 次數, the name of the box. */
export function repsLabel(row) {
  return isTimed(row) ? '秒數' : '次數';
}

/** Switches a row between 次數 and 秒數; the numbers stay as they are. */
export function setTimed(row, on) {
  row.timed = !!on;
  return row;
}

/** Whether this exercise was timed the last time in these classes (newest first); null when it was never done. */
export function lastTimed(history, exerciseId) {
  for (const session of history || []) {
    const row = (session.rows || []).find((r) => r.exerciseId === exerciseId);
    if (row) return isTimed(row);
  }
  return null;
}

/** lastTimed over classes in any order: the newest class with the exercise decides. */
export function lastTimedAnywhere(sessions, exerciseId) {
  let newest = null;
  for (const session of sessions || []) {
    if (session.deleted) continue;
    const row = (session.rows || []).find((r) => r.exerciseId === exerciseId);
    if (row && (!newest || String(session.date) > String(newest.date))) newest = { date: session.date, timed: isTimed(row) };
  }
  return newest ? newest.timed : null;
}

/** Names to offer: the usual ones, then the teachers' own as found in the classes, most used first. */
export function spotNames(sessions) {
  const counts = new Map();
  for (const session of sessions || []) {
    for (const row of session.rows || []) {
      for (const spot of rowSpots(row)) {
        const name = String(spot.name).trim();
        if (!SPOT_NAMES.includes(name)) counts.set(name, (counts.get(name) || 0) + 1);
      }
    }
  }
  return [...SPOT_NAMES, ...[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name)];
}

/**
 * How many digits complete a vital reading, so the keypad can move on by itself.
 * Readings that start with 1 or 2 are three digits for systolic. For diastolic
 * and heart rate only a leading 1 means three digits.
 */
export function expectedDigits(field, typed) {
  const first = String(typed)[0];
  if (field === 'sys') return first === '1' || first === '2' ? 3 : 2;
  return first === '1' ? 3 : 2;
}

export function makeSet(plan = {}) {
  const set = {
    planWeight: plan.planWeight ?? plan.weight ?? 0,
    planReps: plan.planReps ?? plan.reps ?? 10,
    planSpring: plan.planSpring ?? plan.spring ?? '',
    weight: plan.weight ?? plan.planWeight ?? 0,
    reps: plan.reps ?? plan.planReps ?? 10,
    spring: plan.spring ?? plan.planSpring ?? '',
    done: false,
  };
  if (plan.right) set.right = rightSide(plan.right);
  return set;
}

// 單側動作記左右 (2026-12-04 使用者選「同一組記兩邊」): a set of a one-sided exercise is one set for both sides.
// While both sides are the same it is an ordinary set. When they differ, set.right holds the right side and the
// set's own weight and reps are the left side's. An iPad still on an older version reads only the left side and
// leaves set.right as it is, so nothing is lost.
function rightSide(from = {}) {
  return {
    planWeight: from.planWeight ?? from.weight ?? 0,
    planReps: from.planReps ?? from.reps ?? 10,
    weight: from.weight ?? from.planWeight ?? 0,
    reps: from.reps ?? from.planReps ?? 10,
  };
}

/** Whether this set has the two sides written apart. */
export function isSplit(set) {
  return !!(set && set.right && typeof set.right === 'object');
}

/** Whether a row may have its sides written apart: a strength exercise marked 單側, or one already split. */
export function canSplit(row, exercise) {
  if (!row) return false;
  if ((row.sets || []).some(isSplit)) return true;
  return row.kind === 'strength' && exercise?.tags?.side === '單側';
}

/** Starts writing the sides apart, the right side beginning as a copy of the set. */
export function splitSet(set) {
  if (!isSplit(set)) set.right = rightSide(set);
  return set;
}

/** Back to one value for both sides; the left side's numbers stay. */
export function joinSet(set) {
  delete set.right;
  return set;
}

/** One side of a set as { weight, reps, planWeight, planReps }: 'L' is the set itself, 'R' its right side. */
export function sideOf(set, side) {
  return side === 'R' && isSplit(set) ? set.right : set;
}

/** The finished sides of a set, each as { weight, reps }: one for an ordinary set, two for a split one. */
export function doneSides(set) {
  return isSplit(set) ? [set, set.right] : [set];
}

/**
 * Which numbers a change goes to (v62, 2026-12-06: 左右 is picked inside the 重量 and 次數 boxes). 'B' is both sides:
 * the set, and its right side when apart. 'L' or 'R' is one side; the set is split first, the other side starting as
 * a copy, so nothing has to be pressed before a side can differ.
 */
export function sidesFor(set, side = 'B') {
  if (side === 'L' || side === 'R') return [sideOf(splitSet(set), side)];
  return isSplit(set) ? [set, set.right] : [set];
}

/** Back to one value once both sides read the same again, planned and done: no tap is needed to undo a split. */
export function tidySides(set) {
  if (!isSplit(set)) return set;
  const r = set.right;
  const same = (a, b) => (a ?? null) === (b ?? null);
  if (same(set.weight, r.weight) && same(set.reps, r.reps) && same(set.planWeight, r.planWeight) && same(set.planReps, r.planReps)) joinSet(set);
  return set;
}

/** A side's mark for a printed page: 左 with a circled L, since 左 and 右 look alike at a glance (v62). */
export function sideMarkHtml(side) {
  return side === 'R' ? '<span class="side-tag">右<i class="side-mark">R</i></span>' : '<span class="side-tag">左<i class="side-mark">L</i></span>';
}

export function makeRow(exercise, setCount = 3, base = {}) {
  const sets = [];
  for (let i = 0; i < Math.min(setCount, MAX_SETS); i++) sets.push(makeSet(base));
  return {
    id: newId('row'),
    exerciseId: exercise.id,
    name: exercise.name,
    kind: exercise.kind,
    equipment: '',
    band: '',
    sets,
    rpe: null,
    painScore: null,
    painParts: [],
    painMap: {},
    painNote: '',
    quality: null,
    assist: null,
    props: [],
    tags: [],
  };
}

export function doneSessions(sessions, studentId) {
  return sessions
    .filter((s) => s.studentId === studentId && s.status === 'done' && !s.deleted)
    .sort((a, b) => (b.date + (b.finishedAt || 0)).localeCompare(a.date + (a.finishedAt || 0)));
}

/** Turns what was actually done into the next plan. Skipped sets keep their old plan values. */
export function rowsFromSession(session) {
  return session.rows.map((row) => ({
    id: newId('row'),
    exerciseId: row.exerciseId,
    name: row.name,
    kind: row.kind,
    equipment: row.equipment || '',
    band: row.band || '',
    sets: row.sets.map((set) => makeSet(set.done
      ? { weight: set.weight, reps: set.reps, spring: springWithoutBar(set.spring), ...(isSplit(set) ? { right: { weight: set.right.weight, reps: set.right.reps } } : {}) }
      : { weight: set.planWeight, reps: set.planReps, spring: springWithoutBar(set.planSpring), ...(isSplit(set) ? { right: { weight: set.right.planWeight, reps: set.right.planReps } } : {}) })),
    rpe: null,
    painScore: null,
    painParts: [],
    painMap: {},
    painNote: '',
    quality: null,
    assist: null,
    props: (row.props || []).slice(),
    tags: [],
    // The note written for the exercise when planning goes on to the next plan, like the props (2026-11-26).
    ...(row.planNote ? { planNote: row.planNote } : {}),
    // Where the machine was set goes on too, so the next class starts from it (器材格數, 2026-12-06).
    ...(rowSpots(row).length ? { spots: rowSpots(row).map((spot) => ({ name: spot.name, value: spot.value })) } : {}),
    // 次數 or 秒數 goes on as it was (2026-12-11).
    ...('timed' in row ? { timed: isTimed(row) } : {}),
  }));
}

export function rowMetTarget(row) {
  return row.sets.length > 0 && row.sets.every((s) => s.done
    && [s, ...(isSplit(s) ? [s.right] : [])].every((side) => side.reps >= side.planReps && side.weight >= side.planWeight));
}

/**
 * Strength only. Suggests a heavier load after two sessions in a row met the plan,
 * unless the latest one recorded any pain. The teacher always decides whether to use it.
 */
export function suggestProgression(exerciseId, history, step = 2) {
  const rows = [];
  for (const session of history) {
    const row = session.rows.find((r) => r.exerciseId === exerciseId);
    if (row) rows.push(row);
    if (rows.length === 2) break;
  }
  if (rows.length < 2) return null;
  const [latest, previous] = rows;
  if (latest.kind !== 'strength') return null;
  // Holding longer says nothing about lifting more (2026-12-11).
  if (isTimed(latest) || isTimed(previous)) return null;
  // A band has no weight, and a dumbbell's weight says nothing about a barbell's.
  if (latest.equipment === BAND || previous.equipment === BAND) return null;
  if (latest.equipment && previous.equipment && latest.equipment !== previous.equipment) return null;
  if (!rowMetTarget(latest) || !rowMetTarget(previous)) return null;
  if ((latest.painScore || 0) >= 1) return null;
  // Sides done apart last time: one number for both would undo the difference, so the teacher sets each side.
  if (latest.sets.some(isSplit)) return null;
  const weight = Math.max(...latest.sets.map((s) => s.weight));
  if (!weight) return null;
  return { from: weight, to: weight + step };
}

export function applySuggestion(row, suggestion) {
  for (const set of row.sets) {
    set.planWeight = suggestion.to;
    set.weight = suggestion.to;
  }
}

/** Starting rows for a new session: the saved plan first, otherwise a copy of last time. */
export function startingRows(plan, history) {
  if (plan && !plan.used && plan.rows && plan.rows.length) {
    const rows = JSON.parse(JSON.stringify(plan.rows));
    // A plan saved before the Reformer bar went (2026-11-26) is written the new way too.
    for (const row of rows) {
      for (const set of row.sets || []) {
        if (set.spring) set.spring = springWithoutBar(set.spring);
        if (set.planSpring) set.planSpring = springWithoutBar(set.planSpring);
      }
    }
    return rows;
  }
  return history.length ? rowsFromSession(history[0]) : [];
}

/**
 * What to do with a class left open on an earlier day. Recorded work is kept as a
 * finished class, and a session opened by mistake with nothing recorded is discarded.
 */
export function resolveStaleDraft(session, today) {
  if (session.status !== 'draft' || session.date >= today) return null;
  const recorded = session.rows.some((row) => row.sets.some((s) => s.done))
    || session.bpSys || session.bpDia || session.hr || session.spo2 || session.note || afterReadings(session).length > 0;
  return recorded ? 'finish' : 'discard';
}

/** A term is usually 12 or 24 classes; a single class or 4 classes can be bought too (2026-12-03). */
export const PACKAGE_SIZES = [1, 4, 12, 24];
/** The size a new student starts with until the teacher picks another. */
export const DEFAULT_PACKAGE_SIZE = 12;

/** 單堂 for a single class, else 4 堂, 12 堂. */
export function packageName(size) {
  return size === 1 ? '單堂' : `${size} 堂`;
}

/** The short count on a card: 單堂, or 第 3 堂. */
export function classShort(no, size) {
  return size === 1 ? '單堂' : `第 ${no} 堂`;
}

/**
 * The number for a new class, counted by itself. history is newest first and leaves out the class being opened.
 * A number the teacher corrected by hand wins, and the count carries on from it.
 */
export function nextClassNumber(history, student) {
  if (student?.classStart?.no) return { no: student.classStart.no, size: student.classStart.size };
  // 預約診 classes have no number and do not move the count (2026-12-11).
  history = (history || []).filter((s) => !s.clinic);
  const index = history.findIndex((s) => s.classNo);
  const size = student?.packageSize || history[Math.max(index, 0)]?.packageSize || DEFAULT_PACKAGE_SIZE;
  if (index === -1) return { no: (history.length % size) + 1, size };
  const lastSize = history[index].packageSize || size;
  const count = history[index].classNo + index + 1;
  return count > lastSize ? { no: count - lastSize, size, newTerm: true } : { no: count, size: lastSize };
}

export function classLabel(no, size) {
  if (!no) return '';
  return size === 1 ? '單堂' : `第 ${no} / ${size} 堂`;
}

/**
 * Which class a later booking will be (2026-11-25, for the 今日 calendar). It is the next number, moved on by one
 * when a class today comes first and is not finished yet; after the last class of a term it starts again from 1.
 * bookedToday: the student has a class today that is not on leave.
 */
export function laterClassNumber(student, sessions, today, bookedToday, staffId = '', staff = []) {
  const step = (count) => (count.no + 1 > count.size ? { no: 1, size: count.size } : { no: count.no + 1, size: count.size });
  // With colleagues, the class booked today is this teacher's own (2026-11-26).
  const own = (s) => !staffId || classTeacherId(s, staff) === staffId;
  const open = sessions.find((s) => s.studentId === student.id && s.date === today && s.status !== 'done' && !s.deleted && !s.clinic && own(s));
  if (open?.classNo) return step({ no: open.classNo, size: open.packageSize || termFor(student, staffId, staff).packageSize || DEFAULT_PACKAGE_SIZE });
  const history = doneSessions(sessions, student.id);
  const next = classCountFor(history, student, staffId, staff);
  const finishedToday = history.some((s) => s.date === today && !s.clinic && own(s));
  return (bookedToday || open) && !finishedToday ? step(next) : { no: next.no, size: next.size };
}

/**
 * The 學生 tab (2026-11-25): a graduated student is archived, folded away at the bottom with every record kept.
 * A search looks through everyone, archived students included, so an old student is never lost.
 */
export function studentGroups(students, query = '') {
  const text = query.trim();
  const matches = students
    .filter((s) => !s.deleted && (!text || s.name.includes(text)))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
  return { active: matches.filter((s) => !s.archived), archived: matches.filter((s) => s.archived) };
}

/*
 * Colleagues and login codes (2026-11-25, multi-user batch 1, part 1). A colleague is an `options` record of type
 * 'staff' (so it syncs like the other lists, with no new database table): { id, type: 'staff', name, role, codeHash,
 * disabled }. The code itself is shown once, when it is made, and only its hash is kept. Until the first colleague
 * exists the app works as before, without any login.
 */
export const STAFF_ROLES = [['teacher', '老師'], ['admin', '管理者']];
// Letters and digits that cannot be mistaken for one another when read off an email: no I, L, O, 0 or 1.
export const LOGIN_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 8;

/** A new code, 'K7QM-4XPA'. randomByte() gives 0–255; bytes past the last whole round of the alphabet are skipped. */
export function makeLoginCode(randomByte) {
  const limit = 256 - (256 % LOGIN_ALPHABET.length);
  let code = '';
  while (code.length < CODE_LENGTH) {
    const byte = randomByte();
    if (byte < limit) code += LOGIN_ALPHABET[byte % LOGIN_ALPHABET.length];
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/** What someone typed or pasted, as the 8 letters the hash is made from; '' when it cannot be a code. */
export function normalizeLoginCode(input) {
  const letters = String(input || '').toUpperCase().replace(/[\s\-–—_.]/g, '');
  return letters.length === CODE_LENGTH && [...letters].every((ch) => LOGIN_ALPHABET.includes(ch)) ? letters : '';
}

/** The stored fingerprint of a code. Salted with the colleague's id, so two people never share a hash. */
export async function hashLoginCode(code, salt) {
  const bytes = new TextEncoder().encode(`training-record:${salt}:${normalizeLoginCode(code)}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function staffList(options) {
  return options.filter((o) => o.type === 'staff' && !o.deleted);
}

/** Multi-user mode starts with the first colleague who can sign in. */
export function multiUserOn(staff) {
  return staff.some((s) => !s.disabled);
}

/**
 * The colleague signed in on this device, or null (none, or disabled since). `login` is what this device keeps:
 * { id, name, role } (or only the id). Right after a first sign-in the colleague list may not have arrived yet, so
 * the name and role kept at sign-in stand in until it does.
 */
export function signedInStaff(staff, login) {
  const id = typeof login === 'string' ? login : login?.id;
  if (!id) return null;
  const person = staff.find((s) => s.id === id);
  if (person) return person.disabled ? null : person;
  return login?.name ? { id, name: login.name, role: login.role === 'admin' ? 'admin' : 'teacher' } : null;
}

/** `required`: the cloud has said this device must sign in, even before the colleague list reached it. */
export function needsLogin(staff, login, required = false) {
  return (multiUserOn(staff) || !!required) && !signedInStaff(staff, login);
}

/** Checks a typed code. reason: 'ok', 'format' (not 8 letters), 'disabled', or 'unknown'. */
export async function checkLoginCode(staff, input) {
  if (!normalizeLoginCode(input)) return { reason: 'format', staff: null };
  for (const person of staff) {
    if (person.codeHash && person.codeHash === await hashLoginCode(input, person.id)) {
      return person.disabled ? { reason: 'disabled', staff: null } : { reason: 'ok', staff: person };
    }
  }
  return { reason: 'unknown', staff: null };
}

/** Disabling someone may never lock the team out: not yourself, and never the last admin who can sign in. */
export function canDisableStaff(staff, target, me) {
  if (target.disabled) return { ok: false, reason: '已經停用了' };
  if (target.id === me?.id) return { ok: false, reason: '不能停用自己' };
  const admins = staff.filter((s) => s.role === 'admin' && !s.disabled);
  if (target.role === 'admin' && admins.length <= 1) return { ok: false, reason: '至少要留一位管理者' };
  return { ok: true, reason: '' };
}

/**
 * A new name or role for a colleague. Names stay unique, nobody changes their own role (another admin does), and
 * the last admin who can sign in stays an admin.
 */
export function canEditStaff(staff, target, me, next) {
  const name = String(next.name || '').trim();
  if (!name) return { ok: false, reason: '請輸入姓名' };
  if (staff.some((s) => s.id !== target.id && s.name === name)) return { ok: false, reason: `已經有${name}了` };
  if (next.role !== target.role) {
    if (target.id === me?.id) return { ok: false, reason: '不能改自己的身分，請另一位管理者改' };
    const admins = staff.filter((s) => s.role === 'admin' && !s.disabled);
    if (target.role === 'admin' && !target.disabled && admins.length <= 1) return { ok: false, reason: '至少要留一位管理者' };
  }
  return { ok: true, reason: '' };
}

/**
 * Only an admin deletes a student once colleagues share the app; before that the teacher alone decides (2026-11-25).
 * Whoever is signed in decides by role, even on a device the colleague list has not reached yet.
 */
export function canDeleteStudent(staff, me) {
  return me ? me.role === 'admin' : !multiUserOn(staff);
}

/*
 * The exercise library shared among colleagues (2026-11-27, round-7 form). Each exercise stays one shared record
 * (name, classification, who made it: `by`). What is each teacher's own sits in an `options` record of type 'mylib',
 * one per teacher and exercise, made only when there is something to keep: imported, removed, pinned, the teacher's
 * own alternatives, and the name or classification they changed for themselves (`over`).
 * - Built-in strength exercises and handout exercises are in everyone's library from the start.
 * - A teacher's own exercise is in their library; colleagues see it under 同事的動作 and import the ones they want.
 * - The maker and the admins change the shared record, so whoever imported it follows; anyone else's change of a
 *   name or classification is theirs alone, field by field, and stays theirs when the maker changes it later.
 * - The maker removing their exercise takes it out of 同事的動作; those who imported it keep it.
 * - Before colleagues (or before anyone signs in) none of this applies: every exercise is the teacher's, as before.
 * Records from before colleagues: an exercise without `by` (not built-in) is the first admin's, and the pinned,
 * removed and alternatives stored on the shared records are the first admin's too, until they change them.
 */
export const OVERRIDE_FIELDS = ['name', 'altName', 'group', 'groups', 'tags'];

/** 'builtin' (starter strength and sample exercises), 'handout' (from a Pilates handout) or 'own' (made by a teacher). */
export function exerciseSource(exercise) {
  const id = String(exercise?.id || '');
  if (id.startsWith('seed_') || id.startsWith('demo_') || exercise?.demo) return 'builtin';
  if (exercise?.handoutId) return 'handout';
  return 'own';
}

export function firstAdminId(staff) {
  return staff.find((s) => s.first)?.id || '';
}

/**
 * Lists each teacher keeps for themself (2026-11-27 round 7: 器材、標籤、道具、常用動作問題各用各的): what a teacher
 * adds carries their `staffId`; ones from before colleagues are the first admin's. Muscles stay shared, since a
 * colleague's exercise brings its muscles along.
 */
// 暖身・放鬆 tools and muscles a teacher adds are theirs too (v85).
export const PERSONAL_OPTION_TYPES = ['equipment', 'tag', 'prop', 'problem', 'wtool', 'wmuscle', 'wmove'];

export function optionOwner(option, staff) {
  return option.staffId || firstAdminId(staff);
}

export function optionVisibleTo(option, who, staff) {
  if (!who || !PERSONAL_OPTION_TYPES.includes(option.type)) return true;
  return optionOwner(option, staff) === who.id;
}

/** Who made an exercise: a colleague's id, or '' for built-in and handout exercises. */
/**
 * The house library (2026-12-14 the user: suggest what I set up first, then other teachers', so everyone names the same
 * movement the same way): built-in and handout exercises, and the first admin's own, which includes everything made
 * before colleagues.
 */
export function houseExercise(exercise, staff) {
  if (!exercise) return false;
  if (exerciseSource(exercise) !== 'own') return true;
  const first = firstAdminId(staff || []);
  return !first || exerciseOwner(exercise, staff || []) === first;
}

export function exerciseOwner(exercise, staff) {
  if (!exercise || exerciseSource(exercise) !== 'own') return '';
  return exercise.by || firstAdminId(staff);
}

export function libraryEntryId(staffId, exerciseId) {
  return `ml_${staffId}_${exerciseId}`;
}

/** Whether `who` changes the shared record (everyone follows) rather than only their own view of it. */
export function mayEditExercise(exercise, who, staff) {
  if (!who) return !multiUserOn(staff);
  if (who.role === 'admin' || !exercise) return true;
  return exerciseSource(exercise) === 'own' && exerciseOwner(exercise, staff) === who.id;
}

/** Whether an exercise is in this teacher's library. */
export function inMyLibrary(raw, entry, who, staff) {
  if (!who) return !raw.deleted;
  const legacy = who.id === firstAdminId(staff);
  if (exerciseSource(raw) !== 'own') return !(entry?.removed !== undefined ? entry.removed : legacy && raw.deleted);
  if (exerciseOwner(raw, staff) === who.id) return !raw.deleted && !entry?.removed;
  return !!entry?.imported && !entry.removed;
}

/**
 * The exercise as this teacher sees it: their own name and classification where they changed them, their pins and
 * alternatives, and `deleted` when it is not in their library. Before colleagues: the record itself.
 */
export function exerciseFor(raw, entry, who, staff) {
  if (!who || !raw) return raw;
  const view = { ...raw };
  const over = entry?.over || {};
  for (const key of OVERRIDE_FIELDS) if (over[key] !== undefined) view[key] = over[key];
  if (over.tags !== undefined) view.tagsEdited = true;
  const legacy = who.id === firstAdminId(staff);
  view.pinned = entry?.pinned !== undefined ? !!entry.pinned : legacy && !!raw.pinned;
  view.alternatives = entry?.alternatives !== undefined ? entry.alternatives : raw.alternatives || [];
  view.deleted = !inMyLibrary(raw, entry, who, staff);
  return view;
}

const sameJson = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Splits a save of the exercise as this teacher sees it (`next`, built from exerciseFor) into what changes the shared
 * record and what changes their own entry. Returns { shared, entry }: the records to store, or null when unchanged.
 * Before colleagues the whole record is stored, as before.
 */
export function routeExerciseSave(next, raw, entry, who, staff) {
  if (!who) return { shared: next, entry: null };
  let mine = entry ? { ...entry, over: { ...(entry.over || {}) } } : null;
  let touched = false;
  const own = () => {
    touched = true;
    if (!mine) mine = { id: libraryEntryId(who.id, next.id), type: 'mylib', staffId: who.id, exerciseId: next.id, over: {} };
    return mine;
  };
  if (!raw) {
    // A new exercise is the maker's, in the shared library; their pin and alternatives are their own.
    const { pinned, alternatives, deleted, tagsEdited, ...rest } = next;
    if (pinned) own().pinned = true;
    if (alternatives?.length) own().alternatives = alternatives;
    return { shared: { ...rest, ...(tagsEdited ? { tagsEdited } : {}), by: who.id }, entry: touched ? mine : null };
  }
  const view = exerciseFor(raw, entry, who, staff);
  let shared = null;
  const sharedCopy = () => shared || (shared = { ...raw });
  // 部位 compares as the list the screens show: a built-in with only `group` and the same part saved as `groups` is no change.
  const same = (key, a, b) => (key === 'groups' ? sameJson(exerciseGroups(a), exerciseGroups(b)) : sameJson(a[key], b[key]));
  const changed = OVERRIDE_FIELDS.filter((key) => !same(key, next, view));
  if (mayEditExercise(raw, who, staff)) {
    for (const key of changed) {
      sharedCopy()[key] = next[key];
      if (mine?.over?.[key] !== undefined) delete own().over[key];
    }
    if (changed.includes('tags')) shared.tagsEdited = true;
    for (const key of ['handoutId', 'order']) if (!sameJson(next[key], raw[key]) && next[key] !== undefined) sharedCopy()[key] = next[key];
    if (shared) shared.editedBy = who.id;
  } else {
    for (const key of changed) {
      if (same(key, next, raw)) delete own().over[key];
      else own().over[key] = next[key];
    }
  }
  if (!!next.deleted !== !!view.deleted) {
    if (exerciseSource(raw) === 'own' && exerciseOwner(raw, staff) === who.id) {
      sharedCopy().deleted = !!next.deleted;
      if (mine?.removed) own().removed = false;
    } else {
      own().removed = !!next.deleted;
      if (!next.deleted) mine.imported = true;
    }
  }
  if (!!next.pinned !== !!view.pinned) own().pinned = !!next.pinned;
  if (!sameJson(next.alternatives || [], view.alternatives || [])) own().alternatives = next.alternatives || [];
  return { shared, entry: touched ? mine : null };
}

/** Colleagues' exercises this teacher could import: made by someone else, not removed by them, not in this library. */
export function colleagueExercises(raws, entryOf, who, staff) {
  if (!who) return [];
  return raws.filter((raw) => {
    const owner = exerciseOwner(raw, staff);
    return !raw.deleted && !raw.demo && owner && owner !== who.id && !inMyLibrary(raw, entryOf(raw.id), who, staff);
  });
}

/**
 * 已移除的動作 (2026-12-01, v51 review): exercises this teacher took out of their library and can add back. Built-in
 * and handout ones always; their own ones too. A colleague's exercise they removed goes back to 同事的動作 instead.
 */
export function removedExercises(raws, entryOf, who, staff) {
  return raws.filter((raw) => {
    if (raw.demo) return false;
    const entry = entryOf(raw.id);
    if (inMyLibrary(raw, entry, who, staff)) return false;
    return exerciseSource(raw) !== 'own' || !who || exerciseOwner(raw, staff) === who.id;
  });
}

/** An exercise of the same name already in the library (for Pilates, on the same apparatus: Beats on Reformer and Chair differ). */
export function sameNameExercise(exercise, library) {
  const name = String(exercise.name || '').trim();
  return library.find((other) => other.id !== exercise.id && other.kind === exercise.kind && String(other.name || '').trim() === name
    && (exercise.kind !== 'pilates' || (other.group || '') === (exercise.group || ''))) || null;
}

/**
 * A deleted student can be brought back for 30 days (2026-11-25: 只有管理者能刪除學生，30 天內可以復原).
 * The student and every record deleted with them carry deletedWith (the student's id) and the same deletedAt; after
 * 30 days any device clears what they held (purged) and only the empty records stay.
 */
export const DELETE_KEEP_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

function deletedOnPurpose(student) {
  return !!student?.deleted && student.deletedWith === student.id && !!student.deletedAt && !student.purged;
}

export function isRestorable(student, now = Date.now()) {
  return deletedOnPurpose(student) && now - student.deletedAt < DELETE_KEEP_DAYS * DAY_MS;
}

/** Whole days left to bring a deleted student back, at least 1 while it still can be. */
export function restoreDaysLeft(student, now = Date.now()) {
  return Math.max(1, Math.ceil((student.deletedAt + DELETE_KEEP_DAYS * DAY_MS - now) / DAY_MS));
}

/** Students that can still be brought back, the latest deleted first. */
export function recentlyDeleted(students, now = Date.now()) {
  return students.filter((s) => isRestorable(s, now)).sort((a, b) => b.deletedAt - a.deletedAt);
}

/** Students deleted 30 days ago or more whose content is still kept. */
export function dueForPurge(students, now = Date.now()) {
  return students.filter((s) => deletedOnPurpose(s) && now - s.deletedAt >= DELETE_KEEP_DAYS * DAY_MS);
}

/**
 * The deleted student a booking is for, while they can still be brought back. Such a booking does not make a new
 * student card, or bringing the old one back would leave two of the same name. A birthday in the title must match.
 */
export function deletedForBooking(students, event, now = Date.now()) {
  const name = String(event?.student || '').trim();
  if (!name || studentForEvent(students, event)) return null;
  const same = recentlyDeleted(students, now).filter((s) => s.name === name || (s.aliases || []).includes(name));
  return (event.birthday ? same.find((s) => s.birthday === event.birthday) : same[0]) || null;
}

/**
 * Who opened or changed which student (2026-11-25). The Apps Script writes each entry from the login code of the
 * request, and the same person doing the same thing to the same student within 30 minutes is one entry (at to to).
 */
export const SEEN_GAP_MS = 30 * 60 * 1000;

const LOG_WHAT = { students: '改了學生資料', plans: '改了課表', photos: '改了照片影片', assign: '改了負責老師' };
const LOG_ACT = { view: '看過', add: '新增學生', delete: '刪除學生', restore: '復原學生', merge: '併入另一位學生' };
// Two teachers changed the same field before either saw the other's (2026-11-26, v47); the older one gave way.
const CONFLICT_TEXT = '和別人同時改了';

// Which part of the student details a field is (2026-11-26: App 記下誰改了什麼). Unlisted fields are bookkeeping.
const FIELD_PARTS = {
  name: '姓名', aliases: '日曆其他寫法', traingeOwner: 'Trainge 課程掛在誰名下', birthday: '生日', job: '生活與運動', sports: '生活與運動', dailyNeeds: '生活與運動',
  contraindications: '疼痛與禁忌', pain: '疼痛與禁忌', conditions: '病史、慢性病', goal: '訓練目標', nextNotes: '下次要注意', assessments: '動作問題',
  bodyComp: '身體組成', packageSize: '第幾堂', classStart: '第幾堂', classCount: '第幾堂', nextClassDate: '下次上課',
  nextClassTime: '下次上課', archived: '封存', afterBp: '運動後要量血壓', meds: '用藥', birthYear: '出生年', restHr: '安靜心跳',
};

/** The parts of the student details a log entry changed, each once: ['訓練目標', '疼痛與禁忌']. */
export function changedParts(fields = []) {
  return [...new Set(fields.map((f) => FIELD_PARTS[f] || (f.startsWith('term_') ? '第幾堂' : '')).filter(Boolean))];
}

export function logActText(entry) {
  if (entry.act === 'conflict') {
    const parts = changedParts((entry.lost || []).map((l) => String(l.field || '').split(':')[0]));
    return `${CONFLICT_TEXT}${parts.join('、') || '學生資料'}，留下比較新的`;
  }
  if (entry.act !== 'edit') return LOG_ACT[entry.act] || '';
  if (entry.what === 'sessions') return entry.day ? `改了 ${dateWithWeek(entry.day)} 的上課紀錄` : '改了上課紀錄';
  const parts = entry.what === 'students' ? changedParts(entry.fields) : [];
  if (parts.length) return `改了${parts.join('、')}`;
  return LOG_WHAT[entry.what] || '改了資料';
}

function clock(ms) {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 14:03, or 14:03–14:50 when the entry spans a while. */
export function logTimeText(entry) {
  const from = clock(entry.at);
  const to = entry.to ? clock(entry.to) : from;
  return to === from ? from : `${from}–${to}`;
}

const LOST_LIMIT = 300;

function shortText(text) {
  const value = String(text).trim();
  return value.length > LOST_LIMIT ? `${value.slice(0, LOST_LIMIT)}…` : value;
}

/**
 * What a change that gave way said, for the access log (2026-11-26: 舊的在「誰改過」看得到). Text shows as it was;
 * the pain map as its parts and notes; a movement-problem assessment as its date and problems.
 */
export function lostValueText(field, value) {
  if (value === null || value === undefined || value === '') return '（空白）';
  // The cloud keeps at most 4000 characters of the JSON; a long text shows its start.
  if (typeof value === 'object' && !Array.isArray(value) && typeof value.clipped === 'string') {
    return shortText(value.clipped.replace(/^"/, '').replace(/\\n/g, '\n').replace(/\\"/g, '"'));
  }
  const name = String(field || '').split(':')[0];
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return shortText(value) || '（空白）';
  if (Array.isArray(value) && value.every((v) => typeof v === 'string' || typeof v === 'number')) return shortText(value.join('、')) || '（空白）';
  if (name === 'pain' && typeof value === 'object') return shortText([painText(value), painNoteText(value)].filter(Boolean).join('；')) || '（空白）';
  if (name === 'assessments' && typeof value === 'object') {
    const problems = (value.problems || []).map((p) => p?.text).filter(Boolean);
    return shortText([value.date, problems.join('、'), value.summary].filter(Boolean).join('：')) || '（空白）';
  }
  if (name === 'bodyComp' && typeof value === 'object') {
    return shortText([value.date, value.weight && `體重 ${value.weight}`, value.fat && `體脂 ${value.fat}`, value.muscle && `肌肉量 ${value.muscle}`].filter(Boolean).join(' ')) || '（空白）';
  }
  return '（表格內容，畫面上無法顯示）';
}

/** One lost value's heading: 「被蓋掉的訓練目標（老師乙 14:03 改的）」. `who` is whoever wrote it, or '' when unknown. */
export function lostValueLabel(lost, who) {
  const part = changedParts([String(lost.field || '').split(':')[0]])[0] || '內容';
  return `被蓋掉的${part}（${who || '另一位'}${lost.at ? ` ${clock(lost.at)}` : ''} 改的）`;
}

/**
 * Who wrote a value that gave way (2026-11-26). The entry's own colleague when it was theirs; otherwise the colleague
 * whose logged change of that student's field covers its time. '' when the log does not say.
 */
export function lostValueWriter(entries, entry, lost) {
  if (lost.mine) return entry.by;
  const field = String(lost.field || '').split(':')[0];
  const match = entries.find((e) => e !== entry && e.act === 'edit' && e.what === 'students' && e.student === entry.student
    && e.by !== entry.by && (e.fields || []).includes(field) && e.at <= lost.at && lost.at <= (e.to || e.at));
  return match ? match.by : '';
}

/**
 * What waits on this iPad for the cloud (2026-11-26, v47 不怕丟資料). Each queued change carries who was signed in
 * (`by`, '' before colleagues); only that person's go up, so a shared iPad never sends one teacher's class under the
 * next one's login, which the cloud would refuse. Changes someone else left wait for them, counted by person.
 */
export const LATE_UPLOAD_MS = 24 * 60 * 60 * 1000;

export function sendsNow(item, signedInId = '') {
  return !item.by || item.by === (signedInId || '');
}

/** { mine, others: { staffId: n }, oldest, late }: late once one's own change has waited a day. */
export function waitingSummary(items, signedInId = '', now = Date.now()) {
  let mine = 0;
  let oldest = 0;
  const others = {};
  for (const item of items) {
    if (sendsNow(item, signedInId)) {
      mine += 1;
      const at = item.at || now;
      if (!oldest || at < oldest) oldest = at;
    } else others[item.by] = (others[item.by] || 0) + 1;
  }
  return { mine, others, oldest, late: mine > 0 && now - oldest >= LATE_UPLOAD_MS };
}

function nameIn(staff, id) {
  return staff.find((p) => p.id === id)?.name || '另一位同事';
}

/** 「另外有老師甲的 3 筆紀錄，等老師甲在這台 iPad 登入後上傳」, or '' when nobody else left any. */
export function othersWaitingText(others = {}, staff = []) {
  const rows = Object.entries(others || {}).filter(([, n]) => n > 0);
  if (!rows.length) return '';
  if (rows.length === 1) {
    const name = nameIn(staff, rows[0][0]);
    return `另外有${name}的 ${rows[0][1]} 筆紀錄，等${name}在這台 iPad 登入後上傳`;
  }
  return `另外有${rows.map(([id, n]) => `${nameIn(staff, id)} ${n} 筆`).join('、')}紀錄，等他們在這台 iPad 登入後上傳`;
}

/** 今天 14:03、昨天 09:10、11/20（6 天前）. */
export function lastSyncText(at, now = Date.now()) {
  if (!at) return '還沒同步過';
  const day = (ms) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
  const days = Math.round((day(now) - day(at)) / DAY_MS);
  if (days <= 0) return `今天 ${clock(at)}`;
  if (days === 1) return `昨天 ${clock(at)}`;
  const d = new Date(at);
  return `${d.getMonth() + 1}/${d.getDate()}（${days} 天前）`;
}

/**
 * One colleague as the cloud last heard of them (2026-11-26), for the admin before disabling someone: when they last
 * synced, and what their iPads still held then. A shared iPad counts by its latest report, so what one teacher left
 * there is counted once even after several others signed in.
 */
export function deviceSummary(devices = [], staffId = '', now = Date.now()) {
  let lastAt = 0;
  const latest = new Map();
  for (const d of devices || []) {
    if (!d || !d.id) continue;
    if (d.by === staffId && d.at > lastAt) lastAt = d.at;
    if (!latest.has(d.id) || d.at > latest.get(d.id).at) latest.set(d.id, d);
  }
  let records = 0;
  let photos = 0;
  for (const d of latest.values()) {
    if (d.by === staffId) { records += d.records || 0; photos += d.photos || 0; }
    else records += (d.others || {})[staffId] || 0;
  }
  return { lastAt, records, photos, text: lastSyncText(lastAt, now) };
}

/** 「還有 3 筆紀錄、1 個照片影片沒上傳」, or ''. */
export function leftText(records = 0, photos = 0) {
  const bits = [records > 0 && `${records} 筆紀錄`, photos > 0 && `${photos} 個照片影片`].filter(Boolean);
  return bits.length ? `還有 ${bits.join('、')}沒上傳` : '';
}

/** Entries by day (the day each one began), the latest day and entry first. */
export function logDays(entries) {
  const days = new Map();
  for (const entry of [...entries].sort((a, b) => (b.to || b.at) - (a.to || a.at))) {
    const day = dateKey(new Date(entry.at));
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(entry);
  }
  return [...days.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([day, list]) => ({ day, entries: list }));
}

/**
 * Who teaches whom (2026-11-24): one record per student and colleague in options, so two iPads adding different
 * teachers never overwrite each other. A removed teacher keeps the record with deleted set, which syncs the removal.
 */
export function assignmentId(studentId, staffId) {
  return `as_${studentId}_${staffId}`;
}

/**
 * Who taught a class. Classes carry the colleague signed in when they began (2026-11-24); classes from before
 * colleagues shared the app were all taught by the teacher who set it up, the first admin. '' when unknown.
 */
export function classTeacherId(session, staff) {
  return session?.staffId || staff.find((s) => s.first)?.id || '';
}

/**
 * Whether the person using this iPad may change a class (2026-11-26: 其他老師的上課紀錄看得到，但只能改自己上的課).
 * Admins too: they see everyone's classes but change only their own. Before colleagues, everything is the teacher's.
 */
export function ownsClass(session, staff, me) {
  return !me || classTeacherId(session, staff) === me.id;
}

/**
 * Each teacher plans their own next class (2026-11-26): the strength teacher's plan is not the Pilates teacher's.
 * The first admin keeps the plans from before, named by the student; anyone else's is named `student~teacher`.
 */
export function planIdFor(studentId, staffId, staff) {
  if (!staffId || staff.find((s) => s.first)?.id === staffId) return studentId;
  return `${studentId}~${staffId}`;
}

/** Whose student a plan is for: plans from before are named by the student. */
export function planStudentId(plan) {
  return plan?.studentId || plan?.id || '';
}

/**
 * The classes a teacher starts a class or a plan from: their own, newest first. Without any of their own yet (a new
 * teacher, a substitute) the student's classes of the same kind, so a Pilates teacher does not start from squats.
 */
export function ownHistory(history, staff, me, kind = '') {
  if (!me) return history;
  const own = history.filter((s) => classTeacherId(s, staff) === me.id);
  if (own.length) return own;
  return kind ? history.filter((s) => s.kind === kind) : history;
}

/*
 * 第幾堂 (2026-11-25 sixth form): a student's teachers count together, or each their own (各算各的: every teacher
 * counts from class 1 and has their own term size). The first admin keeps the student's own packageSize and
 * classStart; another teacher's sit in `term_<id>`, a field of its own so two iPads never overwrite each other's.
 */
export function countsSeparately(student) {
  return student?.classCount === 'separate';
}

function ownTerm(student, staffId, staff) {
  return countsSeparately(student) && staffId && staff.find((s) => s.first)?.id !== staffId;
}

/** The term size and hand-set start a teacher counts with. */
export function termFor(student, staffId, staff) {
  if (!ownTerm(student, staffId, staff)) return { packageSize: student?.packageSize, classStart: student?.classStart || null };
  const own = student[`term_${staffId}`] || {};
  return { packageSize: own.packageSize || student.packageSize, classStart: own.classStart || null };
}

/** The fields to save for a teacher's term size or start. */
export function termFields(student, staffId, staff, term) {
  if (!ownTerm(student, staffId, staff)) return term;
  return { [`term_${staffId}`]: { ...(student[`term_${staffId}`] || {}), ...term } };
}

/** The classes that count towards a teacher's number. */
export function countedClasses(history, student, staffId, staff) {
  return countsSeparately(student) && staffId ? history.filter((s) => classTeacherId(s, staff) === staffId) : history;
}

/** The number a teacher's next class gets, counted together or on its own. */
export function classCountFor(history, student, staffId, staff) {
  return nextClassNumber(countedClasses(history, student, staffId, staff), { ...student, ...termFor(student, staffId, staff) });
}

/**
 * Whose count a screen shows: the colleague using the iPad, unless the student counts separately and someone else
 * teaches them (an admin looking in), then the teacher of the latest class.
 */
export function countViewerId(student, history, staff, me, teacherIds = []) {
  if (!me) return '';
  if (!countsSeparately(student) || teacherIds.includes(me.id)) return me.id;
  if (history.some((s) => classTeacherId(s, staff) === me.id)) return me.id;
  return classTeacherId(history[0], staff) || me.id;
}

/** The classes of the term running now, newest first: back to the latest class numbered 1. */
export function currentTermClasses(history) {
  const start = history.findIndex((s) => s.classNo === 1);
  return start === -1 ? history : history.slice(0, start + 1);
}

/**
 * Switching to 各算各的 (2026-11-26: 中途換的話要有機制防止記錯堂數). The numbers so far were shared, so each teacher's
 * next number is worked out again from their own classes of this term only: a teacher who joined at class 9 and
 * taught twice goes on with class 3, not 11. The teachers check it once before the switch is saved.
 */
export function separateStart(history, staffId, staff, size) {
  const own = currentTermClasses(history).filter((s) => classTeacherId(s, staff) === staffId);
  return { no: (own.length % size) + 1, size, taught: own.length, last: own[0] || null };
}

/** Switching back to 一起算: everyone goes on from the latest class, whoever taught it. */
export function togetherStart(history, student) {
  const next = nextClassNumber(history, { ...student, classStart: null });
  return { no: next.no, size: next.size, last: history[0] || null };
}

/**
 * Whether a class was numbered before the student's count last switched between 一起算 and 各算各的, so its number
 * follows the other way of counting (乙's 第 10 堂 under 一起算 is followed by their 第 3 堂). A class on the day of the
 * switch counts as before when it was last saved before it.
 */
export function numberedBeforeSwitch(student, session) {
  const at = student?.classCount ? student.fieldAt?.classCount : 0;
  if (!at || !session?.date) return false;
  const day = dateKey(new Date(at));
  return session.date < day || (session.date === day && (session.updatedAt || 0) <= at);
}

/**
 * Whether this iPad makes a class's PDF. Only the teacher who taught it has their signature on their iPad, so each
 * makes their own; an admin also makes those of colleagues who can no longer sign in, so none is left undone.
 */
export function makesRecordFor(session, staff, me) {
  if (!me) return true;
  const id = classTeacherId(session, staff);
  return id === me.id || (me.role === 'admin' && !staff.some((s) => s.id === id && !s.disabled));
}

/** The ids of the colleagues teaching a student, in the order they were added. */
export function teachersOf(options, studentId) {
  return options.filter((o) => o.type === 'assign' && !o.deleted && o.studentId === studentId).map((o) => o.staffId);
}

/**
 * Trainge 課程掛在哪位老師名下 (2026-12-11 the user): a student taught by two teachers may be booked in Trainge under one
 * of them for every class (a course both teachers draw on). Set only for students with two or more teachers; with one
 * teacher, Trainge is always that teacher. Returns the owner's id, or '' when each teacher books under their own name.
 */
export function traingeOwnerOf(student, teacherIds) {
  const owner = student?.traingeOwner || '';
  const ids = teacherIds || [];
  return owner && ids.length >= 2 && ids.includes(owner) ? owner : '';
}

/**
 * Bookings of a shared-course student carry traingeAs: the teacher whose Trainge name the class is booked under.
 * A disabled colleague counts neither as a teacher nor as the owner, the same as the cloud (Code.gs traingeShared_).
 */
export function withTraingeOwners(bookings, students, options) {
  const disabled = new Set(staffList(options || []).filter((p) => p.disabled).map((p) => p.id));
  const byName = new Map();
  for (const s of students || []) {
    if (!s || s.deleted || !s.traingeOwner) continue;
    const owner = traingeOwnerOf(s, teachersOf(options || [], s.id).filter((id) => !disabled.has(id)));
    if (owner) for (const n of [s.name, ...(s.aliases || [])]) if (n) byName.set(n, owner);
  }
  return (bookings || []).map((b) => {
    const owner = byName.get(b.student);
    return owner && owner !== b.teacherId ? { ...b, traingeAs: owner } : b;
  });
}

/**
 * The students this colleague sees (2026-11-24): a teacher their own; an admin their own plus anyone left without a
 * teacher who can sign in, so nobody goes missing, or everybody with `everyone`. Before anyone signs in (one teacher,
 * no colleagues yet) every student shows. Demo students are on each iPad for practice and show for everyone.
 */
export function visibleStudents(students, options, staff, me, everyone = false) {
  if (!me || (me.role === 'admin' && everyone)) return students;
  const active = new Set(staff.filter((s) => !s.disabled).map((s) => s.id));
  const teachers = new Map();
  for (const o of options) {
    if (o.type !== 'assign' || o.deleted) continue;
    if (!teachers.has(o.studentId)) teachers.set(o.studentId, []);
    teachers.get(o.studentId).push(o.staffId);
  }
  return students.filter((student) => {
    if (student.demo) return true;
    const ids = teachers.get(student.id) || [];
    if (ids.includes(me.id)) return true;
    return me.role === 'admin' && !ids.some((id) => active.has(id));
  });
}

/** The pairing code as Apps Script prints it: URL-safe base64 of JSON. Also carries a colleague's login (part 2). */
export function encodePairing(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Reads a pairing code, alone or inside the whole letter an admin sent (the longest run of code letters wins).
 * Returns null when there is none.
 */
export function decodePairing(text) {
  const runs = String(text || '').match(/[A-Za-z0-9_-]{40,}={0,2}/g) || [];
  for (const run of runs.sort((a, b) => b.length - a.length)) {
    try {
      const plain = run.replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/');
      const bytes = Uint8Array.from(atob(plain + '='.repeat((4 - (plain.length % 4)) % 4)), (c) => c.charCodeAt(0));
      const value = JSON.parse(new TextDecoder().decode(bytes));
      if (value?.url && value?.key) return value;
    } catch { /* not this run */ }
  }
  return null;
}

/** A colleague's invitation: this device's connection, their own name, and their login code. */
export function invitationCode(connection, person, code) {
  return encodePairing({ ...connection, teacher: person.name, staff: { id: person.id, code: normalizeLoginCode(code) } });
}

export function addDays(key, days) {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + days));
}

export function dateWithWeek(key) {
  const [y, m, d] = key.split('-').map(Number);
  return `${m}/${d}（${'日一二三四五六'[new Date(y, m - 1, d).getDay()]}）`;
}

/** The student's first booking after a day, read from the calendar. A booking marked 病假 or the like is not a class. */
export function nextBooking(student, events, today, students = [student]) {
  return events
    .filter((e) => {
      if (e.date <= today || e.change) return false;
      const found = studentForEvent(students, e);
      return !!found && (found === student || (found.id && found.id === student.id));
    })
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0] || null;
}

/**
 * The next class. The company calendar wins (2026-11-09): when it holds this student's next booking, that date
 * and time show everywhere, so a booking moved in the calendar never leaves an old time in the app.
 * A date picked in the app only counts while the calendar has no booking for the student yet.
 * source: 'calendar' | 'teacher' | '' (nothing known).
 */
export function nextClassInfo(student, events, today, students = [student]) {
  const booking = nextBooking(student, events, today, students);
  if (booking) return { date: booking.date, time: booking.time || '', confirmed: true, source: 'calendar' };
  if (student.nextClassDate > today) {
    return { date: student.nextClassDate, time: student.nextClassTime || '', confirmed: true, source: 'teacher' };
  }
  return { date: '', time: '', confirmed: false, source: '' };
}

/** Moves one exercise and returns where the given row ended up, so the selection stays on it. */
export function moveRow(rows, from, to, keep = from) {
  const kept = rows[keep];
  rows.splice(to, 0, rows.splice(from, 1)[0]);
  return rows.indexOf(kept);
}

/** What the load of a set is called: a spring, a band's colour, a weight, or bodyweight. */
export function setLoad(row, set, useActual = true) {
  if (row.kind === 'pilates') return (useActual ? set.spring : set.planSpring) || '—';
  if (row.equipment === BAND) return row.band ? `${row.band}帶` : '彈力帶';
  const weight = useActual ? set.weight : set.planWeight;
  return weight ? String(weight) : '自體';
}

/** 啞鈴, or 彈力帶 紅 */
export function equipmentText(row) {
  return [row.equipment, row.equipment === BAND ? row.band : ''].filter(Boolean).join(' ');
}

export function setLabel(row, set, useActual = true) {
  return { first: setLoad(row, set, useActual), reps: String(useActual ? set.reps : set.planReps) };
}

/** Builds spring notation in the teacher's own format: 1r1b m, 1kT 1gL, 1y1rl. Colours follow the apparatus order. */
export function springToText(spring, apparatus) {
  const order = [...new Set([...springSet(apparatus).colors, ...SPRING_ORDER])];
  const holes = spring.holes || {};
  const used = order.filter((c) => spring.counts[c] > 0);
  const withHoles = used.some((c) => holes[c]);
  const counts = used.map((c) => `${spring.counts[c]}${c}${holes[c] || ''}`).join(withHoles ? ' ' : '');
  return spring.bar ? `${counts}${counts ? ' ' : ''}${spring.bar}` : counts;
}

export function springFromText(text) {
  const spring = { counts: Object.fromEntries(SPRING_ORDER.map((c) => [c, 0])), holes: {}, bar: '' };
  const value = String(text || '');
  for (const match of value.matchAll(/(\d+)(rs|rl|[rbypkg])([THML]?)/g)) {
    spring.counts[match[2]] = Number(match[1]);
    if (match[3]) spring.holes[match[2]] = match[3];
  }
  const bar = value.match(/(?:^|\s)([lmhTHML])\s*$/);
  if (bar && /[lmh]/.test(bar[1])) spring.bar = bar[1];
  // v21 wrote one Chair hole for every colour at the end (1k1g T); it now belongs to each colour without one.
  if (bar && /[THML]/.test(bar[1])) {
    for (const c of SPRING_ORDER) if (spring.counts[c] > 0 && !spring.holes[c]) spring.holes[c] = bar[1];
  }
  return spring;
}

/**
 * A saved setting with only what this apparatus has, so an old Reformer value with a bar (2r1b m) reads 2r1b now
 * that the bar is gone (2026-11-26). Colours and holes of another apparatus are left out too.
 */
export function springForApparatus(text, apparatus) {
  const spring = springFromText(text);
  const set = springSet(apparatus);
  return springToText({
    counts: Object.fromEntries(set.colors.map((c) => [c, spring.counts[c] || 0])),
    holes: Object.fromEntries(set.colors.filter((c) => set.holes.includes(spring.holes[c])).map((c) => [c, spring.holes[c]])),
    bar: set.positions.includes(spring.bar) ? spring.bar : '',
  }, apparatus);
}

/**
 * The Reformer bar left out of an old setting (2r1b m → 2r1b), for a plan made from an earlier class. Chair holes are
 * capitals and stay. No apparatus has a bar any more, so this needs no apparatus.
 */
export function springWithoutBar(text) {
  const value = String(text || '');
  return springFromText(value).bar ? value.replace(/\s*[lmh]\s*$/, '') : value;
}

/** Whether a saved setting can be used on an apparatus, so Chair presets never show on the Reformer. */
export function springFits(text, apparatus) {
  const spring = springFromText(text);
  const set = springSet(apparatus);
  const used = SPRING_ORDER.filter((c) => spring.counts[c] > 0);
  return used.every((c) => set.colors.includes(c))
    && Object.values(spring.holes).every((hole) => set.holes.includes(hole))
    && (!spring.bar || set.positions.includes(spring.bar));
}

/** Keeps the newer copy of each record. Used on both the device and the Drive side. */
export function mergeRecords(existing, incoming) {
  const byId = new Map(existing.map((r) => [r.id, r]));
  const changed = [];
  for (const record of incoming) {
    const current = byId.get(record.id);
    if (!current || (record.updatedAt || 0) > (current.updatedAt || 0)) {
      byId.set(record.id, record);
      changed.push(record);
    }
  }
  return { records: [...byId.values()], changed };
}

/*
 * Student details merge field by field (2026-11-26). With several teachers on one student, two iPads changing
 * different fields (one the goal, the other the pain map) both keep their change; only the same field changed in both
 * places goes to the later one. Each record carries fieldAt: when each field last changed. The lists of movement
 * assessments and body measurements go one item further (`assessments:as_1`), so two teachers each adding one keep
 * both; an item taken out leaves its time behind, so it stays out. Records from before have no fieldAt and count as
 * changed all at once at updatedAt. The Apps Script does the same (mergeStudent_ in Code.gs).
 */
export const STUDENT_LIST_FIELDS = { assessments: 'id', bodyComp: 'date' };
const STUDENT_META = new Set(['id', 'updatedAt', 'fieldAt']);

/** JSON with object keys sorted, so the same value written in a different key order counts as the same. */
export function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().filter((k) => value[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stableJson(value[k])}`).join(',')}}`;
  }
  return value === undefined ? 'null' : JSON.stringify(value);
}

const sameValue = (a, b) => stableJson(a) === stableJson(b);
const fieldKeys = (record) => Object.keys(record || {}).filter((k) => !STUDENT_META.has(k));
const listItems = (list, by) => (Array.isArray(list) && list.every((item) => item && item[by] !== undefined && item[by] !== null)
  ? new Map(list.map((item) => [String(item[by]), item])) : null);
const hasItemTimes = (record, field) => Object.keys(record?.fieldAt || {}).some((k) => k.startsWith(`${field}:`));

/** When a field last changed in this copy; a copy from before fieldAt changed everything at updatedAt. */
function fieldTime(record, key) {
  if (!record.fieldAt) return record.updatedAt || 0;
  return record.fieldAt[key] ?? -1;
}

/** The times of the fields a save changed, on top of what the copy before it had. */
export function stampFields(before, after, now) {
  const fieldAt = before ? { ...(before.fieldAt || Object.fromEntries(fieldKeys(before).map((k) => [k, before.updatedAt || 0]))) } : {};
  const keys = new Set([...fieldKeys(before), ...fieldKeys(after)]);
  for (const key of keys) {
    const changed = !before || !sameValue(before[key], after[key]);
    if (!changed) continue;
    const by = STUDENT_LIST_FIELDS[key];
    const items = by && listItems(after[key] || [], by);
    if (items) {
      const was = (before && listItems(before[key] || [], by)) || new Map();
      // The first time a list gets item times, the items nobody touched keep the list's old time.
      const first = !hasItemTimes({ fieldAt }, key);
      const old = Math.max(fieldAt[key] ?? 0, 0);
      for (const id of new Set([...was.keys(), ...items.keys()])) {
        if (!sameValue(was.get(id), items.get(id))) fieldAt[`${key}:${id}`] = now;
        else if (first) fieldAt[`${key}:${id}`] = old;
      }
    }
    fieldAt[key] = now;
  }
  return fieldAt;
}

function mergeList(a, b, key, fieldAt) {
  const by = STUDENT_LIST_FIELDS[key];
  const itemsA = listItems(a[key], by) || new Map();
  const itemsB = listItems(b[key], by) || new Map();
  const itemTime = (record, items, id) => {
    const stamp = record.fieldAt?.[`${key}:${id}`];
    if (stamp !== undefined) return stamp;
    // With item times, an item this copy never had is one it did not know about; without, the list is as of its time.
    if (hasItemTimes(record, key)) return items.has(id) ? fieldTime(record, key) : -1;
    return fieldTime(record, key);
  };
  const ids = new Set([...itemsA.keys(), ...itemsB.keys(),
    ...[a, b].flatMap((r) => Object.keys(r.fieldAt || {}).filter((k) => k.startsWith(`${key}:`)).map((k) => k.slice(key.length + 1)))]);
  const kept = new Map();
  for (const id of ids) {
    const ta = itemTime(a, itemsA, id);
    const tb = itemTime(b, itemsB, id);
    const win = tb >= ta ? itemsB : itemsA;
    if (Math.max(ta, tb) >= 0) fieldAt[`${key}:${id}`] = Math.max(ta, tb);
    if (win.has(id)) kept.set(id, win.get(id));
  }
  // The newer copy's order, then anything only the other copy has.
  const first = fieldTime(b, key) >= fieldTime(a, key) ? itemsB : itemsA;
  const order = [...first.keys(), ...ids];
  return [...new Set(order)].filter((id) => kept.has(id)).map((id) => kept.get(id));
}

/** One copy of a student from two, field by field; on a tie the incoming copy b wins. A cleared copy wins outright. */
export function mergeStudent(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (a.purged || b.purged) return b.purged ? b : a;
  const out = { id: b.id };
  const fieldAt = {};
  const keys = new Set([...fieldKeys(a), ...fieldKeys(b),
    ...[a, b].flatMap((r) => Object.keys(r.fieldAt || {}).filter((k) => !k.includes(':')))]);
  for (const key of keys) {
    const ta = fieldTime(a, key);
    const tb = fieldTime(b, key);
    const win = tb >= ta ? b : a;
    if (Math.max(ta, tb) >= 0) fieldAt[key] = Math.max(ta, tb);
    const by = STUDENT_LIST_FIELDS[key];
    if (by && listItems(a[key] || [], by) && listItems(b[key] || [], by) && (hasItemTimes(a, key) || hasItemTimes(b, key))) {
      const list = mergeList(a, b, key, fieldAt);
      if (key in win || list.length) out[key] = list;
    } else if (key in win) out[key] = win[key];
  }
  out.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0);
  out.fieldAt = fieldAt;
  return out;
}

/** Same content, leaving out when it and its fields were saved. */
export function sameStudent(a, b) {
  const strip = (r) => r && Object.fromEntries(Object.entries(r).filter(([k]) => k !== 'updatedAt' && k !== 'fieldAt'));
  return stableJson(strip(a)) === stableJson(strip(b));
}

export function fileForRecord(collection, record) {
  return collection === 'sessions' ? `sessions-${record.studentId}` : collection;
}

export function collectionForFile(file) {
  return file.startsWith('sessions-') ? 'sessions' : file;
}

/** A handout file comes from the teacher's own computer, but it is still checked before it is stored. */
export function isHandoutFile(data) {
  if (data?.format !== 'training-record-handout' || data.version !== 1) return false;
  if (!data.images || typeof data.images !== 'object' || !Array.isArray(data.exercises) || !data.exercises.length) return false;
  return data.exercises.every((e) => typeof e?.id === 'string' && e.id
    && typeof e.name === 'string' && e.name.trim()
    && typeof e.group === 'string'
    && e.fields && typeof e.fields === 'object'
    && Array.isArray(e.noteImages) && e.noteImages.every((path) => typeof data.images[path] === 'string')
    && (!e.chartImage || typeof data.images[e.chartImage] === 'string'));
}

/**
 * Importing twice is safe. An exercise from an earlier import stays as the teacher left it,
 * even if renamed or removed; one the teacher already added by the same name gains the handout.
 */
export function planHandoutImport(file, active, getById) {
  // Different apparatus share names (Beats on Reformer and on Chair), so a name only counts as the
  // same exercise on the same apparatus, or when the teacher's own one has no apparatus set.
  const pilates = active.filter((e) => e.kind === 'pilates');
  const byName = new Map(pilates.map((e) => [`${e.group}|${e.name}`, e]));
  const loose = new Map(pilates.filter((e) => !e.handoutId && !APPARATUS.includes(e.group)).map((e) => [e.name, e]));
  const byHandout = new Map(active.filter((e) => e.handoutId).map((e) => [e.handoutId, e]));
  const add = [];
  const link = [];
  const update = [];
  // The classification in the file refreshes on every import, unless the teacher changed it by hand.
  const withTags = (exercise, tags) => (tags && !exercise.tagsEdited ? { ...exercise, tags } : exercise);
  const differs = (a, b) => JSON.stringify(a || null) !== JSON.stringify(b || null);
  for (const item of file.exercises) {
    const id = `hd_${item.id}`;
    const tags = cleanPilatesTags(item.tags);
    const existing = getById(id) || byHandout.get(item.id);
    if (existing) {
      if (tags && !existing.tagsEdited && differs(existing.tags, tags)) update.push({ ...existing, tags });
      continue;
    }
    const same = byName.get(`${item.group}|${item.name}`) || loose.get(item.name);
    if (same) {
      if (!same.handoutId) link.push(withTags({ ...same, handoutId: item.id, order: item.order }, tags));
      byName.set(`${item.group}|${item.name}`, { ...same, handoutId: item.id });
      loose.delete(item.name);
      continue;
    }
    const exercise = withTags({ id, name: item.name, group: item.group, kind: 'pilates', handoutId: item.id, order: item.order }, tags);
    add.push(exercise);
    byName.set(`${item.group}|${item.name}`, exercise);
  }
  return { add, link, update };
}

/** The release on screen in 設定. Must match VERSION in sw.js (a test checks). */
export const APP_VERSION = 'v88';

// How Pilates exercises are classified, so the right one can be found in a few taps.
export const PILATES_REGIONS = ['下肢', '核心', '脊椎', '肩臂', '全身'];
export const PILATES_POSTURES = ['仰躺', '俯趴', '側躺', '坐姿', '跪姿', '四足', '平板', '站姿', '弓箭步'];
// 2026-11-07: 穩定 and 活動度 are the body areas the handout names; 重點 keeps only 協調 and 平衡 (docs/皮拉提斯動作分類.md).
export const PILATES_FOCUS = ['協調', '平衡'];
export const PILATES_STABILITY = ['軀幹中立', '軀幹屈曲', '軀幹伸展', '軀幹旋轉', '軀幹側彎', '骨盆', '肩胛', '手臂', '下肢'];
export const PILATES_MOBILITY = ['髖', '膝', '踝', '脊椎屈曲', '脊椎伸展', '脊椎旋轉', '脊椎側彎', '脊椎', '骨盆', '肩胛', '肩', '肘'];
/** Classification fields that hold several values each. */
export const PILATES_LIST_KEYS = ['stability', 'mobility', 'focus'];
export const PILATES_LEVELS = ['入門', '中階', '進階'];

/**
 * 2026-11-09 穩定's 脊椎 joined 軀幹. Exercises classified before then (or edited by hand) still say 脊椎:
 * it becomes 軀幹 held the ways the spine moves in 活動度, else 軀幹屈曲, as the handout import now does
 * for "spine during articulation". Re-importing the handout gives the exact words-based result.
 */
export function legacySpine(tags) {
  const list = Array.isArray(tags.stability) ? tags.stability : [];
  if (!list.includes('脊椎')) return list;
  const moves = (Array.isArray(tags.mobility) ? tags.mobility : []).filter((m) => typeof m === 'string' && m.startsWith('脊椎') && m !== '脊椎');
  const holds = moves.length ? moves.map((m) => '軀幹' + m.slice(2)) : ['軀幹屈曲'];
  return [...new Set(list.flatMap((area) => (area === '脊椎' ? holds : [area])))];
}

/** Keeps only known values, so an edited or damaged file can never show odd labels. */
export function cleanPilatesTags(tags) {
  if (!tags || typeof tags !== 'object') return null;
  const one = (value, list) => (list.includes(value) ? value : '');
  const words = (value, max) => (Array.isArray(value)
    ? [...new Set(value.filter((w) => typeof w === 'string' && w.trim()).map((w) => w.trim().slice(0, 12)))].slice(0, max)
    : []);
  const clean = {
    region: one(tags.region, PILATES_REGIONS),
    posture: one(tags.posture, PILATES_POSTURES),
    stability: words(legacySpine(tags).filter((f) => PILATES_STABILITY.includes(f)), PILATES_STABILITY.length),
    mobility: words((tags.mobility || []).filter?.((f) => PILATES_MOBILITY.includes(f)), PILATES_MOBILITY.length),
    focus: words((tags.focus || []).filter?.((f) => PILATES_FOCUS.includes(f)), PILATES_FOCUS.length),
    level: [1, 2, 3].includes(tags.level) ? tags.level : 0,
    muscles: words(tags.muscles, 6),
    family: typeof tags.family === 'string' ? tags.family.trim().slice(0, 20) : '',
  };
  return clean.region || clean.posture || clean.stability.length || clean.mobility.length || clean.focus.length || clean.level || clean.muscles.length ? clean : null;
}

/** One short line under a Pilates exercise name, such as 下肢・仰躺・入門. */
export function pilatesTagText(tags) {
  if (!tags) return '';
  return [tags.region, tags.posture, PILATES_LEVELS[tags.level - 1]].filter(Boolean).join('・');
}

/** Filters the library by any mix of 部位, 姿勢, 穩定, 活動度, 重點, 程度 and 器材. Empty filters let everything through. */
export function filterPilates(list, filters = {}) {
  return list.filter((e) => (!filters.region || e.tags?.region === filters.region)
    && (!filters.posture || e.tags?.posture === filters.posture)
    && PILATES_LIST_KEYS.every((key) => !filters[key] || (e.tags?.[key] || []).includes(filters[key]))
    && (!filters.level || e.tags?.level === filters.level)
    && (!filters.apparatus || e.group === filters.apparatus));
}

/**
 * Easier, same-level and harder exercises for a Pilates exercise. The same series comes first,
 * then the same body region in the same position or with something in common to stabilise, move or focus on.
 */
export function pilatesSteps(current, library, limit = 3) {
  const empty = { easier: [], same: [], harder: [] };
  const mine = current?.tags;
  if (!mine?.level) return empty;
  const shared = (a = [], b = []) => a.filter((x) => b.includes(x)).length;
  const scored = [];
  for (const e of library) {
    const t = e.tags;
    if (e.id === current.id || e.kind !== 'pilates' || e.deleted || !t?.level) continue;
    const family = mine.family && t.family === mine.family;
    const region = t.region === mine.region;
    const posture = t.posture === mine.posture;
    const focus = shared(t.focus, mine.focus);
    const areas = shared(t.stability, mine.stability) + shared(t.mobility, mine.mobility);
    if (!family && !(region && (posture || focus || areas))) continue;
    scored.push({ e, score: (family ? 100 : 0) + (region ? 20 : 0) + (posture ? 10 : 0) + focus * 3 + areas * 2 + shared(t.muscles, mine.muscles) * 2 - Math.abs(t.level - mine.level) });
  }
  scored.sort((a, b) => b.score - a.score || (a.e.order ?? 0) - (b.e.order ?? 0));
  const pick = (test) => scored.filter(({ e }) => test(e.tags.level)).slice(0, limit).map(({ e }) => e);
  return { easier: pick((l) => l < mine.level), same: pick((l) => l === mine.level), harder: pick((l) => l > mine.level) };
}

/** Bookings from the calendar that have no unused plan yet, for the "needs planning" list. */
export function studentsNeedingPlan(events, students, plans, today) {
  const seen = new Set();
  const result = [];
  for (const event of events) {
    if (event.date < today || event.change) continue;
    const student = studentForEvent(students, event);
    if (!student || seen.has(student.id)) continue;
    seen.add(student.id);
    const plan = plans.find((p) => p.id === student.id);
    if (!plan || plan.used || !plan.rows || !plan.rows.length) result.push({ student, event });
  }
  return result;
}

/**
 * 還沒排課表 on 今日 as a calendar (2026-11-25): whole weeks, Monday first, from this week to the week of the last
 * booking still waiting for a plan. Each day lists those bookings by time; days before today are marked past.
 */
export function planCalendarWeeks(need, today) {
  const parse = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  const mondayIndex = (date) => (date.getDay() + 6) % 7;
  const start = parse(today);
  start.setDate(start.getDate() - mondayIndex(start));
  const lastDate = need.reduce((max, item) => (item.event.date > max ? item.event.date : max), today);
  const end = parse(lastDate);
  end.setDate(end.getDate() + 6 - mondayIndex(end));
  const weeks = [];
  for (const day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
    if (!weeks.length || weeks[weeks.length - 1].length === 7) weeks.push([]);
    const date = dateKey(day);
    weeks[weeks.length - 1].push({
      date,
      past: date < today,
      today: date === today,
      items: need.filter((item) => item.event.date === date)
        // A booking with no time goes last.
        .sort((a, b) => (a.event.time || '99:99').localeCompare(b.event.time || '99:99')),
    });
  }
  return weeks;
}

/**
 * Every booking after today for the calendar on 今日, with what it needs (2026-11-26, 篩選：全部、未排課、已排課、請假):
 * the student's next class is 'need' until it has a plan and 'planned' after; a later class of the same student is
 * 'wait', since a plan is only for the next class; a booking with a reason in brackets is 'leave'. Students still to
 * come today (waitIds) wait as well, because a plan written now goes to today's class. events come sorted by time.
 */
export function planCalendarItems(events, students, plans, today, waitIds = new Set()) {
  const seen = new Set();
  const items = [];
  for (const event of events) {
    if (event.date <= today) continue;
    const student = studentForEvent(students, event);
    if (!student) continue;
    if (event.change) { items.push({ student, event, state: 'leave' }); continue; }
    if (seen.has(student.id) || waitIds.has(student.id)) { items.push({ student, event, state: 'wait' }); continue; }
    seen.add(student.id);
    const plan = plans.find((p) => p.id === student.id);
    items.push({ student, event, state: plan && !plan.used && plan.rows?.length ? 'planned' : 'need' });
  }
  return items;
}

/** The calendar's four filters, in the order the teacher asked for them. 全部 shows the waiting classes too. */
export const PLAN_FILTERS = [['all', '全部'], ['need', '還沒排'], ['planned', '已排'], ['leave', '請假']];

export function filterPlanItems(items, filter) {
  return filter === 'all' || !PLAN_FILTERS.some(([key]) => key === filter) ? items : items.filter((item) => item.state === filter);
}

/**
 * 今天狀況 in detail (2026-11-26): 睡眠、飲食、心情 each open a list to pick from and a note. The lists are a first
 * draft for the teacher to confirm (CLAUDE.md 待使用者提供).
 */
export const STATUS_DETAILS = {
  sleep: ['睡不到 6 小時', '不好入睡', '半夜醒來', '太早醒', '睡醒還是累'],
  diet: ['還沒吃東西', '剛吃飽', '吃得比平常少', '水喝得少', '喝了咖啡或茶'],
  mood: ['壓力大', '很疲倦', '緊張焦慮', '心情低落', '煩躁'],
};
export const STATUS_NAMES = { pain: '疼痛', sleep: '睡眠', diet: '飲食', mood: '心情' };

/** What was picked and written for one of 睡眠、飲食、心情 in a class; empty when nothing was. */
export function statusDetail(session, key) {
  const detail = session?.flagDetails?.[key] || {};
  return { items: (detail.items || []).filter(Boolean), note: String(detail.note || '').trim() };
}

/** 睡眠（不好入睡、半夜醒來；昨晚加班） for one marked flag, or just 睡眠 when nothing more was noted. */
export function statusText(session, key) {
  const { items, note } = statusDetail(session, key);
  const more = [items.join('、'), note].filter(Boolean).join('；');
  return more ? `${STATUS_NAMES[key]}（${more}）` : STATUS_NAMES[key];
}

/**
 * The calendar's bookings plus the sample ones (示範資料). Those are in no calendar, so a sync while connected would
 * otherwise drop them within minutes; they stay until the sample is cleared (2026-11-24).
 */
export function keepSampleBookings(bookings, current) {
  return [...bookings, ...current.filter((e) => e.demo && !bookings.some((b) => b.id === e.id))];
}

/**
 * The student's first booking on or after a day, leaving out one marked 病假 or the like.
 * Used to find who shares today's or the next class in a 1:2 lesson.
 */
export function bookingFrom(events, students, studentId, fromDate) {
  return events
    .filter((e) => e.date >= fromDate && !e.change && studentForEvent(students, e)?.id === studentId)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0] || null;
}

/**
 * The other student of a 1:2 booking (two names in one calendar title, 2026-11-24), or null.
 * A partner marked 病假 is not in class, so the lesson runs as a 1:1 that day.
 */
export function partnerFor(events, students, booking) {
  if (!booking?.group || booking.change) return null;
  const other = events.find((e) => e.group === booking.group && e.id !== booking.id && !e.change);
  const student = other ? studentForEvent(students, other) : null;
  return student && !student.deleted ? student : null;
}

/**
 * A 1:2 class counts for both students together (2026-11-24 第三輪表單). When one missed a class the other came to,
 * the pair carries on from the larger count, because that class was still part of their term.
 */
export function pairClassNumber(mine, theirs, mineByHand = false, theirsByHand = false) {
  // A number the teacher set by hand (修正下一堂是第幾堂) wins, so a new term can start lower.
  if (mineByHand || !theirs) return mine;
  if (theirsByHand) return theirs;
  return theirs.no > mine.no ? theirs : mine;
}

/**
 * A plan written for one student of a 1:2 class, made ready for the other (2026-11-24): the same exercises, order
 * and number of sets, with each weight, reps and spring taken from the partner's own last time on that exercise
 * with the same equipment, since the two usually lift different weights. An exercise the partner has never done keeps
 * the planned values and is listed in fresh. history is the partner's finished classes, newest first.
 */
export function planForPartner(rows, history) {
  const same = (a, b) => (a.exerciseId ? a.exerciseId === b.exerciseId : a.name === b.name) && (a.equipment || '') === (b.equipment || '');
  const fresh = [];
  const copied = rows.map((row) => {
    const copy = JSON.parse(JSON.stringify(row));
    copy.id = newId('row');
    let own = null;
    for (const session of history) {
      own = (session.rows || []).find((r) => same(r, row) && r.sets?.some((set) => set.done));
      if (own) break;
    }
    if (!own) {
      fresh.push(row.name);
      return copy;
    }
    const done = own.sets.filter((set) => set.done);
    copy.sets = row.sets.map((set, i) => {
      const from = done[Math.min(i, done.length - 1)];
      return makeSet({ weight: from.weight, reps: from.reps, spring: springWithoutBar(from.spring), ...(isSplit(from) ? { right: { weight: from.right.weight, reps: from.right.reps } } : {}) });
    });
    if (own.band) copy.band = own.band;
    return copy;
  }).map((copy) => {
    // A seat or pin is set for the body, so the partner keeps their own last numbers, never the other student's.
    const spots = lastSpots(history, copy.exerciseId);
    if (spots) copy.spots = spots;
    else delete copy.spots;
    return copy;
  });
  return { rows: copied, fresh };
}

// Past this many reps the estimate drifts too far, so those sets do not count (2026-11-17).
export const ONE_RM_MAX_REPS = 12;

/** Estimated one-rep max from one set (Epley), rounded to 0.5 kg. 0 when the set cannot tell. */
export function estimateOneRm(weight, reps) {
  const w = Number(weight) || 0;
  const r = Number(reps) || 0;
  if (w <= 0 || r < 1 || r > ONE_RM_MAX_REPS) return 0;
  return r === 1 ? w : Math.round(w * (1 + r / 30) * 2) / 2;
}

/** Weight × reps of every finished strength set in one class. Bands have no weight, so they add nothing. */
export function sessionVolume(session) {
  let total = 0;
  for (const row of session.rows || []) {
    // Seconds times kilograms is no training volume (2026-12-11).
    if (row.kind !== 'strength' || row.equipment === BAND || isTimed(row)) continue;
    for (const set of row.sets || []) {
      if (!set.done) continue;
      // A split set counts the average of its two sides, so writing the sides apart does not double the volume.
      const sides = doneSides(set);
      total += sides.reduce((sum, side) => sum + (Number(side.weight) || 0) * (Number(side.reps) || 0), 0) / sides.length;
    }
  }
  return Math.round(total);
}

/** Training volume of recent classes that lifted anything, oldest first. */
export function volumeSeries(history, limit = 12) {
  return history
    .map((session) => ({ date: session.date, volume: sessionVolume(session) }))
    .filter((point) => point.volume > 0)
    .slice(0, limit)
    .reverse();
}

/** The heaviest weight, most reps and best estimate among some sets (or sides of sets). */
function trendSummary(sets, timed = false) {
  // The set the estimate came from, so the chart can say which one it was. Seconds give no estimate.
  const best = sets.reduce((top, s) => (estimateOneRm(s.weight, s.reps) > estimateOneRm(top.weight, top.reps) ? s : top), sets[0]);
  const e1rm = timed ? 0 : estimateOneRm(best.weight, best.reps);
  return {
    weight: Math.max(...sets.map((s) => s.weight)),
    reps: Math.max(...sets.map((s) => s.reps)),
    e1rm,
    e1rmSet: e1rm ? `${best.weight} kg × ${best.reps} 下` : '',
  };
}

/** Weight per session for the overview trend, oldest first. */
export function exerciseTrend(exerciseId, history, limit = 8) {
  const points = [];
  let equipment = '';
  let timed = null;
  for (const session of history) {
    const row = session.rows.find((r) => r.exerciseId === exerciseId);
    if (!row || row.equipment === BAND) continue;
    // One line follows one kind of equipment: the most recent one. Classes with none noted still count.
    if (equipment && row.equipment && row.equipment !== equipment) continue;
    // Seconds and reps are never on one line: the line follows the way it was done most recently (2026-12-11).
    if (timed !== null && isTimed(row) !== timed) continue;
    equipment = equipment || row.equipment || '';
    const done = row.sets.filter((s) => s.done);
    if (done.length) {
      timed = isTimed(row);
      const point = { date: session.date, ...trendSummary(done.flatMap(doneSides), timed), ...(timed ? { timed: true } : {}) };
      // Sides written apart: each side gets its own line too (2026-12-04). An ordinary set counts for both sides.
      if (done.some(isSplit)) {
        point.split = true;
        point.left = trendSummary(done.map((s) => sideOf(s, 'L')), timed);
        point.right = trendSummary(done.map((s) => sideOf(s, 'R')), timed);
      } else {
        const both = trendSummary(done, timed);
        point.left = both;
        point.right = both;
      }
      points.push(point);
    }
    if (points.length === limit) break;
  }
  return points.reverse();
}

/** Round axis values for a line chart: at most about three steps, never a flat range. */
export function trendScale(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const step = [1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000].find((s) => span / s <= 3) || Math.ceil(span / 3);
  let low = Math.floor(min / step) * step;
  let high = Math.ceil(max / step) * step;
  if (low === high) {
    low = Math.max(0, low - step);
    high += step;
  }
  const ticks = [];
  for (let tick = low; tick <= high; tick += step) ticks.push(tick);
  return { low, high, ticks };
}

/** What a chooser offers: the built-in names, the teacher's own, and anything already picked but since removed. */
export function chooserOptions(defaults, added, picked = []) {
  return [...new Set([...defaults, ...added, ...picked])];
}

/** Every painful part of a row with its own score. Rows saved before per-part scores share one score. */
export function painList(row) {
  const map = row.painMap || {};
  const parts = Object.keys(map);
  if (parts.length) return parts.map((part) => ({ part, score: map[part] }));
  if (row.painParts?.length) return row.painParts.map((part) => ({ part, score: row.painScore ?? null }));
  return row.painScore ? [{ part: '', score: row.painScore }] : [];
}

export const DAY_PAIN = '上課前';

/** Part → score of anything that holds pain, leaving out pain with no part. */
export function painScoreMap(target) {
  return Object.fromEntries(painList(target || {}).filter((p) => p.part).map((p) => [p.part, p.score]));
}

/** The highest score of each part over several pain records; a part marked with no score stays null until one has a score. */
export function maxPainScores(targets) {
  const scores = {};
  for (const target of targets) {
    for (const [part, score] of Object.entries(painScoreMap(target))) {
      const prior = scores[part];
      scores[part] = prior === undefined || prior === null ? score : (score === null ? prior : Math.max(prior, score));
    }
  }
  return scores;
}

/**
 * The pain recorded last before a class (2026-11-27, 填寫人體疼痛圖時要可以看到最近一次的疼痛記錄圖): the latest earlier
 * class with any pain, from any teacher, on arrival (`arrival`) and the highest during its exercises (`during`); before
 * any class has pain, the pain in the profile. `scores` is the two together, each part at its highest.
 * { from: 'class' | 'profile', date, scores, arrival, during, notes } or null.
 */
export function lastPainRecord(sessions, student, current) {
  const earlier = doneSessions(sessions, student?.id).filter((s) => s.id !== current?.id && (!current?.date || s.date <= current.date));
  for (const s of earlier) {
    const arrival = painScoreMap(s.dayPain);
    const during = maxPainScores(s.rows || []);
    if (!Object.keys(arrival).length && !Object.keys(during).length) continue;
    return { from: 'class', date: s.date, scores: maxPainScores([{ painMap: arrival }, { painMap: during }]), arrival, during,
      notes: { ...(s.dayPain?.painPartNotes || {}) } };
  }
  const scores = painScoreMap(student?.pain);
  return Object.keys(scores).length
    ? { from: 'profile', date: '', scores, arrival: scores, during: {}, notes: { ...(student.pain.painPartNotes || {}) } }
    : null;
}

/** Whether that pain should be asked about again: some part hurt (a score above 0, or marked without a score). */
export function painToFollow(record) {
  return !!record && Object.values(record.scores).some((score) => score === null || score > 0);
}

/** Whether a class has its arrival pain written: any part marked, a 0 included (今天都不痛 marks the old parts 0). */
export function dayPainWritten(session) {
  return Object.keys(painScoreMap(session?.dayPain)).length > 0;
}

/** Whether a pain map holds pain worth flagging; parts all at 0 mean it is gone. */
export function hasPain(map) {
  return Object.values(map || {}).some((score) => score === null || score > 0);
}

/** Where a class holds pain: how the student felt on arrival, then each exercise. */
export function painSources(session) {
  return [...(session.dayPain ? [session.dayPain] : []), ...(session.rows || [])];
}

/** Stores the per-part scores and keeps the summary fields in step. */
export function setPainMap(row, map) {
  row.painMap = map;
  row.painParts = Object.keys(map);
  const scores = Object.values(map).filter((score) => score !== null);
  row.painScore = scores.length ? Math.max(...scores) : null;
}

/**
 * Each marked part's own note (2026-11-23: one shared note could not say which part it was about).
 * Only parts still marked count, in the order they were marked: ['左膝：下蹲到底才痛'].
 */
export function painPartNotes(target) {
  const notes = target?.painPartNotes || {};
  return painList(target || {})
    .filter((p) => p.part && String(notes[p.part] || '').trim())
    .map((p) => `${p.part}：${String(notes[p.part]).trim()}`);
}

/** Every pain note of one exercise, check-in or profile: each part's first, then the note for no part in particular. */
export function painNoteText(target) {
  return [...painPartNotes(target), String(target?.painNote || '').trim()].filter(Boolean).join('；');
}

/** 左膝 4、下背 2 */
export function painText(row) {
  return painList(row).map(({ part, score }) => [part, score ?? ''].filter((bit) => bit !== '').join(' ')).join('、');
}

/** The short form for the narrow exercise column. */
export function painShort(row) {
  const list = painList(row);
  if (list.length < 2) return painText(row);
  const scores = list.map((p) => p.score).filter((score) => score !== null);
  return `${list.length} 處${scores.length ? `・最高 ${Math.max(...scores)}` : ''}`;
}

export function setText(row, set) {
  const parts = setSideParts(row, set);
  if (parts) return parts.map(([side, text]) => `${side === 'R' ? '右' : '左'} ${text}`).join('・');
  return `${setLoad(row, set)}×${set.reps}${isTimed(row) ? '秒' : ''}`;
}

/** A split set's two sides for a page that draws the circled L and R: [['L', '8×10'], ['R', '6×6']]; null otherwise. */
export function setSideParts(row, set) {
  if (!isSplit(set)) return null;
  const sec = isTimed(row) ? '秒' : '';
  return [['L', `${setLoad(row, set)}×${set.reps}${sec}`], ['R', `${setLoad(row, set.right)}×${set.right.reps}${sec}`]];
}

/**
 * What a cell of the class list shows: the load and the reps. A split set writes left/right only where the two
 * sides differ (8, 10/6), so the cell keeps its two halves; the corner says 左/右.
 */
export function cellText(row, set, useActual = true) {
  const reps = (side) => String(useActual ? side.reps : side.planReps);
  // A timed row says 秒 in the cell (30秒), so it never reads as 30 reps.
  if (!isSplit(set)) return { load: setLoad(row, set, useActual), reps: `${reps(set)}${isTimed(row) ? '秒' : ''}`, split: false };
  const pair = (a, b) => (a === b ? a : `${a}/${b}`);
  return {
    load: pair(setLoad(row, set, useActual), setLoad(row, set.right, useActual)),
    reps: `${pair(reps(set), reps(set.right))}${isTimed(row) ? '秒' : ''}`,
    split: true,
  };
}

// A plan note's usual words are split off at Chinese and Western list marks, never at spaces, so English text
// such as "keep neutral spine" stays whole (2026-11-26).
const NOTE_SEP = /[、，,；;\n]+/;

/** Whether one of the usual notes (腰代償) is already in a plan note. */
export function noteHasTag(text, tag) {
  return String(text || '').split(NOTE_SEP).map((part) => part.trim()).includes(tag);
}

/** Adds a usual note to the end of a plan note, or takes it back out when it is there. */
export function toggleNoteTag(text, tag) {
  const value = String(text || '').trim();
  if (noteHasTag(value, tag)) return value.split(NOTE_SEP).map((part) => part.trim()).filter((part) => part && part !== tag).join('、');
  return value ? `${value}、${tag}` : tag;
}

/** Everything noted about one exercise in one class, for history lists and the PDF. */
export function rowDetails(row) {
  const pain = painText(row);
  return [
    equipmentText(row),
    spotsText(row) ? `格數 ${spotsText(row)}` : '',
    rpeText(row),
    row.replacedFrom ? `由 ${row.replacedFrom.name} 換來` : '',
    pain ? `痛 ${pain}` : '',
    painNoteText(row) ? `疼痛附註：${painNoteText(row)}` : '',
    row.quality ? `品質 ${row.quality}` : '',
    row.assist ? `協助 ${row.assist}` : '',
    ...(row.props || []),
    ...(row.tags || []),
    row.planNote ? `排課備註：${row.planNote}` : '',
  ].filter(Boolean);
}

/** One student's past classes that included this exercise, newest first. */
export function exerciseHistory(exerciseId, history) {
  return history.flatMap((session) => session.rows
    .filter((row) => row.exerciseId === exerciseId)
    .map((row) => ({ date: session.date, row })));
}

export function recentPain(history, limit = 5) {
  const items = [];
  for (const session of history.slice(0, limit)) {
    for (const row of painSources(session)) {
      if (painList(row).length) {
        items.push({ date: session.date, exercise: row.name || DAY_PAIN, text: painText(row), note: painNoteText(row) });
      }
    }
  }
  return items;
}

/** How many times each exercise has been used, for putting the familiar ones first. */
export function usageCounts(sessions) {
  const counts = new Map();
  for (const session of sessions) {
    for (const row of session.rows || []) counts.set(row.exerciseId, (counts.get(row.exerciseId) || 0) + 1);
  }
  return counts;
}

const squeeze = (text) => String(text || '').toLowerCase().replace(/\s+/g, '');

/** Matches the name, the group or another name for it, ignoring spaces and capitals. */
export function searchExercises(items, query) {
  const wanted = squeeze(query);
  if (!wanted) return items;
  return items.filter((item) => [item.name, item.altName, ...exerciseGroups(item), ...(item.tags?.patterns || []), ...(item.aliases || [])].some((text) => squeeze(text).includes(wanted)));
}

// 動作名稱用中文或英文 (2026-12-14 the user: 每位老師自己選，全部畫面一起換). An exercise keeps `name` as written and
// `altName`, its name in the other language. '' shows the name as written in the library.
export const NAME_LANGS = [['', '照動作庫寫的'], ['zh', '中文'], ['en', '英文']];
const CJK = /[\u3400-\u9fff\uf900-\ufaff]/;
/** The exercise's name in the language chosen: the one of name / altName written in it, else the name as written. */
export function exerciseNameIn(exercise, lang) {
  const name = exercise?.name || '';
  if (!lang) return name;
  const wanted = [name, exercise?.altName || ''].find((text) => text.trim() && CJK.test(text) === (lang === 'zh'));
  return wanted ? wanted.trim() : name;
}

// Words that change nothing about which movement it is, so 「啞鈴 深蹲」 still finds 深蹲.
const NAME_NOISE = /(?:啞鈴|槓鈴|壺鈴|彈力帶|繩索|機械|器械|徒手|單手|雙手|單臂|雙臂|單腳|雙腳|單腿|雙腿|單側|雙側|dumbbell|barbell|kettlebell|band|cable|machine|single[- ]?(?:arm|leg)|db|bb|kb|[\s\-_.,，、・·'’()（）])/gi;
const nameKey = (text) => String(text || '').toLowerCase().replace(NAME_NOISE, '');
function bigrams(text) {
  const out = new Set();
  for (let i = 0; i < text.length - 1; i++) out.add(text.slice(i, i + 2));
  return out;
}
function nameCloseness(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length >= 2 && long.includes(short)) return 0.9;
  const x = bigrams(a);
  const y = bigrams(b);
  if (!x.size || !y.size) return 0;
  let both = 0;
  for (const pair of x) if (y.has(pair)) both += 1;
  return (2 * both) / (x.size + y.size);
}
/**
 * Exercises already in the library whose name is close to the one being added (2026-12-14 the user: teachers keep
 * adding exercises the library already has). Compares name, altName and aliases, leaving out equipment words; the
 * closest first, at most `limit`. `rank` puts some first whatever their closeness (0 before 1): the house library
 * before other teachers' (2026-12-14).
 */
export function similarExercises(name, items, limit = 3, rank = () => 0) {
  const wanted = nameKey(name);
  if (wanted.length < 2) return [];
  return (items || [])
    .filter((item) => item && !item.deleted)
    .map((item) => ({ item, score: Math.max(...[item.name, item.altName, ...(item.aliases || [])].filter(Boolean).map((text) => nameCloseness(wanted, nameKey(text))), 0) }))
    .filter((match) => match.score >= 0.5)
    .sort((a, b) => rank(a.item) - rank(b.item) || b.score - a.score || a.item.name.length - b.item.name.length)
    .slice(0, limit)
    .map((match) => match.item);
}

/** The quick list: the ones the teacher pinned, then the most used. */
export function commonExercises(items, usage, excludeId = null, limit = 12) {
  return items
    .filter((item) => item.id !== excludeId && (item.pinned || usage.get(item.id)))
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (usage.get(b.id) || 0) - (usage.get(a.id) || 0))
    .slice(0, limit);
}

/**
 * What to offer in place of an exercise (docs/重訓動作分類.md section 4).
 * Strength, the order the teacher set on 2026-12-01: the swaps they really made or picked themselves, then the same
 * main category on the same side (單側／雙側), then any shared body part on the same side. Inside a layer, the same
 * direction (水平／垂直) first, then more shared main muscles, then the most used. Pilates keeps its own alternatives, or else the same apparatus.
 */
export function swapOptions(current, items, usage, limit = 8) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const own = (current?.alternatives || []).map((id) => byId.get(id)).filter((item) => item && item.id !== current.id);
  if (current?.kind === 'pilates') {
    if (own.length) return { sameGroup: false, list: own.slice(0, limit) };
    const list = items
      .filter((item) => item.id !== current?.id && current?.group && exerciseGroups(item).some((g) => exerciseGroups(current).includes(g)))
      .sort((a, b) => (usage.get(b.id) || 0) - (usage.get(a.id) || 0))
      .slice(0, limit);
    return { sameGroup: true, list };
  }
  const others = items.filter((item) => item.id !== current?.id && !own.includes(item));
  const side = current?.tags?.side || '';
  const sameSide = (item) => !side || (item.tags?.side || '') === side;
  const main = current?.tags?.patterns?.[0] || '';
  const parts = current?.group || current?.groups?.length ? exerciseGroups(current) : [];
  const muscles = new Set(current?.tags?.muscles || []);
  const shared = (item) => (item.tags?.muscles || []).filter((m) => muscles.has(m)).length;
  const plane = current?.tags?.plane || '';
  const samePlane = (item) => (plane && (item.tags?.plane || '') === plane ? 1 : 0);
  const rank = (list) => list.sort((a, b) => samePlane(b) - samePlane(a) || shared(b) - shared(a) || (usage.get(b.id) || 0) - (usage.get(a.id) || 0));
  // 其他 is a catch-all, so there "same category" also needs a shared main muscle (a calf raise is no hip thrust).
  const sameCategory = (item) => item.tags?.patterns?.[0] === main && (main !== '其他' || shared(item) > 0);
  const byCategory = main ? rank(others.filter((item) => sameCategory(item) && sameSide(item))) : [];
  const byPart = rank(others.filter((item) => !byCategory.includes(item) && sameSide(item) && exerciseGroups(item).some((g) => parts.includes(g))));
  return { sameGroup: false, list: [...own, ...byCategory, ...byPart].slice(0, limit) };
}

/**
 * The alternatives a teacher really set, without the default list Claude wrote before 2026-12-01 (seed.js ALTERNATIVES,
 * now replaced by the rule in swapOptions). A swap kept on top of that old list stays; the untouched old tail goes.
 */
export function ownAlternatives(list, seeded) {
  if (!list?.length || !seeded?.length) return list || [];
  for (let k = 0; k <= list.length; k += 1) {
    const kept = list.slice(0, k);
    const rest = seeded.filter((id) => !kept.includes(id));
    if (rest.length && list.length - k === rest.length && rest.every((id, i) => list[k + i] === id)) return kept;
  }
  return list;
}

/**
 * Replaces an exercise and returns the new row's position. Sets already done stay on the old exercise,
 * because that is what the student really did; only the sets left move to the new one. The numbers come
 * from the last time this student did the new exercise, since a squat's weight says nothing about a leg press.
 */
export function swapRow(rows, index, exercise, history = []) {
  const row = rows[index];
  const done = row.sets.filter((set) => set.done).length;
  const left = row.sets.filter((set) => !set.done);
  const past = exerciseHistory(exercise.id, history)[0]?.row;
  const pastSet = past ? [...past.sets].reverse().find((set) => set.done) || past.sets[0] : null;
  const fresh = makeRow(exercise, left.length || row.sets.length || 3, {
    weight: pastSet?.weight ?? 0,
    spring: pastSet?.spring ?? '',
    reps: pastSet?.reps ?? left[0]?.reps ?? row.sets[0]?.reps ?? 10,
    ...(isSplit(pastSet) ? { right: { weight: pastSet.right.weight, reps: pastSet.right.reps } } : {}),
  });
  fresh.equipment = past?.equipment || '';
  fresh.band = past?.band || '';
  const spots = lastSpots(history, exercise.id);
  if (spots) fresh.spots = spots;
  if (lastTimed(history, exercise.id)) fresh.timed = true;
  fresh.replacedFrom = { id: row.exerciseId, name: row.name };
  if (!done) {
    rows.splice(index, 1, fresh);
    return index;
  }
  row.sets = row.sets.filter((set) => set.done);
  rows.splice(index + 1, 0, fresh);
  return index + 1;
}

/** Puts a swap the teacher really kept at the front of that exercise's alternatives. */
export function learnAlternative(exercise, replacementId, limit = 8) {
  return [replacementId, ...(exercise.alternatives || []).filter((id) => id !== replacementId)].slice(0, limit);
}

/**
 * The spring settings used most, so a usual setting takes one tap. `tidy` rewrites each one first, so old values
 * that differ only in what is no longer written (the Reformer bar) count as one.
 */
export function commonSprings(sessions, limit = 6, keep = () => true, tidy = (text) => text) {
  const counts = new Map();
  for (const session of sessions) {
    for (const row of (session.rows || []).filter(keep)) {
      for (const set of row.sets || []) {
        const text = set.spring && tidy(set.spring);
        if (text) counts.set(text, (counts.get(text) || 0) + 1);
      }
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([spring]) => spring);
}

/** How wide text looks: a Latin letter or digit takes about half a Chinese character. */
function textWidth(text) {
  return [...text].reduce((sum, char) => sum + (char.charCodeAt(0) < 128 ? 0.5 : 1), 0);
}

/**
 * Splits free text for a card: a short headline up front, the rest in small type.
 * It breaks at a sentence mark when it can. A 、 only counts after a real phrase, since 第四、五節 must stay together.
 */
export function headline(text, limit = 10) {
  const value = String(text || '').trim();
  if (!value) return { head: '', rest: '' };
  const tidy = (rest) => rest.replace(/^[，。、,;；\s]+/, '');
  const sentence = value.search(/[，。,;；\n]/);
  const first = sentence === -1 ? value : value.slice(0, sentence);
  if (textWidth(first) <= limit) return { head: first, rest: tidy(value.slice(first.length)) };
  const pause = first.indexOf('、');
  if (pause >= 5 && textWidth(first.slice(0, pause)) <= limit) return { head: first.slice(0, pause), rest: tidy(value.slice(pause)) };
  let end = 0;
  while (textWidth(value.slice(0, end + 1)) <= limit) end += 1;
  return { head: `${value.slice(0, end)}…`, rest: value.slice(end) };
}

/**
 * Every exercise the student has really done. Pilates goes by region. Strength goes by body part
 * (the student report), or by category with `byPattern` (the overview's grid, 2026-11-24).
 */
export function learnedSummary(history, library, find = () => null, { byPattern = false } = {}) {
  const strengthGroup = (exercise) => (byPattern ? PATTERN_SHORT[mainPattern(exercise)] || '未分類' : exercise?.group || '其他');
  const learned = new Map();
  for (const session of history) {
    for (const row of session.rows) {
      if (learned.has(row.exerciseId) || !row.sets.some((s) => s.done)) continue;
      const exercise = find(row.exerciseId);
      const group = row.kind === 'pilates' ? exercise?.tags?.region || '未分類' : strengthGroup(exercise);
      learned.set(row.exerciseId, { name: row.name, kind: row.kind, group });
    }
  }
  const forKind = (kind) => {
    const mine = [...learned.values()].filter((item) => item.kind === kind);
    const totals = new Map();
    for (const item of library) {
      if (item.kind !== kind) continue;
      const group = kind === 'pilates' ? item.tags?.region || '未分類' : strengthGroup(item);
      totals.set(group, (totals.get(group) || 0) + 1);
    }
    // A fixed list of groups, so the card keeps the same size however many exercises are learned.
    const names = kind === 'pilates' ? [...PILATES_REGIONS] : byPattern ? STRENGTH_PATTERNS.map((p) => PATTERN_SHORT[p]) : [...BODY_GROUPS];
    for (const item of mine) if (!names.includes(item.group)) names.push(item.group);
    const groups = names.map((group) => {
      const items = mine.filter((item) => item.group === group);
      return { group, learned: items.length, total: Math.max(totals.get(group) || 0, items.length), names: items.map((item) => item.name) };
    });
    return { count: mine.length, groups };
  };
  return { strength: forKind('strength'), pilates: forKind('pilates') };
}

/** Recent Pilates quality and how much help was needed, for the learning card. */
export function pilatesLevel(history, limit = 5) {
  const rows = history.slice(0, limit).flatMap((session) => session.rows.filter((row) => row.kind === 'pilates'));
  const qualities = rows.map((row) => row.quality).filter(Boolean);
  const counts = new Map();
  for (const row of rows) if (row.assist) counts.set(row.assist, (counts.get(row.assist) || 0) + 1);
  const assist = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '';
  return {
    quality: qualities.length ? Math.round((qualities.reduce((a, b) => a + b, 0) / qualities.length) * 10) / 10 : null,
    assist,
  };
}

/** The exercises done most, with how their weight has moved. */
export function weightTrends(history, limit = 3) {
  const seen = new Map();
  for (const session of history.slice(0, 12)) {
    for (const row of session.rows) {
      if (row.kind !== 'strength') continue;
      const item = seen.get(row.exerciseId) || { id: row.exerciseId, name: row.name, count: 0 };
      item.count += 1;
      seen.set(row.exerciseId, item);
    }
  }
  return [...seen.values()]
    .map((item) => ({ ...item, points: exerciseTrend(item.id, history).filter((point) => point.weight > 0) }))
    .filter((item) => item.points.length >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((item) => ({ id: item.id, name: item.name, points: item.points, change: Math.round((item.points.at(-1).weight - item.points[0].weight) * 100) / 100 }));
}

/** Each sore part's highest score per class, oldest first, with a zero for classes it did not hurt. */
export function painSeries(history, limit = 8) {
  const sessions = history.slice(0, limit).reverse();
  const parts = new Map();
  sessions.forEach((session, index) => {
    for (const row of painSources(session)) {
      for (const { part, score } of painList(row)) {
        const name = part || '未標部位';
        if (!parts.has(name)) parts.set(name, new Array(sessions.length).fill(0));
        parts.get(name)[index] = Math.max(parts.get(name)[index], score || 0);
      }
    }
  });
  return [...parts.entries()]
    .filter(([, scores]) => scores.some(Boolean))
    .map(([part, scores]) => {
      const earlier = scores.slice(0, -1).filter(Boolean);
      const before = earlier.at(-1) ?? 0;
      const latest = scores.at(-1);
      return { part, scores, latest, direction: latest > before ? 'up' : latest < before ? 'down' : 'same' };
    })
    .sort((a, b) => b.latest - a.latest || Math.max(...b.scores) - Math.max(...a.scores));
}

/** One word for how training is going. The rules are simple on purpose, so the teacher can check them. */
// Rules in docs/整體狀態判斷.md. Change that file first; when they disagree, the file wins.
export const STATUS_RULES = { painRise: 1, bpClasses: 2, rpeHigh: 7, absentDays: 21, rpeEasier: 1 };

function daysBetween(from, to) {
  const [a, b] = [from, to].map((key) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d); });
  return Math.round((b - a) / 86400000);
}

function maxDoneWeight(row) {
  const done = row.sets.filter((s) => s.done);
  return done.length ? Math.max(...done.map((s) => s.weight)) : null;
}

/** What the teacher wrote about an exercise in one class: its 備註 tags and the pain note. */
function rowNotes(row) {
  return [...(row.tags || []), painNoteText(row)].map((text) => String(text || '').trim()).filter(Boolean);
}

/** Strength exercises done at the same weight as the class before, but felt easier by at least one RPE point. */
function easierCount(history) {
  const [latest, ...older] = history;
  let count = 0;
  for (const row of latest.rows) {
    if (row.kind !== 'strength' || !row.rpe) continue;
    const weight = maxDoneWeight(row);
    if (weight === null) continue;
    for (const session of older) {
      const before = session.rows.find((r) => r.exerciseId === row.exerciseId);
      if (!before) continue;
      if (before.rpe && (before.equipment || '') === (row.equipment || '') && maxDoneWeight(before) === weight
        && before.rpe - row.rpe >= STATUS_RULES.rpeEasier) count += 1;
      break;
    }
  }
  return count;
}

/**
 * The overview's one-glance status. history is newest first.
 * Returns the label and short detail for the card, plus every reason found, for the sheet behind it.
 */
export function overallStatus(history, today = dateKey()) {
  if (!history.length) return { tone: 'none', label: '尚無紀錄', detail: '上完第一堂就會顯示', reasons: [], notes: [] };
  const latest = history[0];
  const alerts = [];
  const gains = [];

  // Things to watch.
  const pains = painSeries(history);
  for (const item of history.length > 1 ? pains.filter((p) => p.direction === 'up') : []) alerts.push(`${item.part}疼痛增加`);
  const bp = history.slice(0, STATUS_RULES.bpClasses);
  if (bp.length === STATUS_RULES.bpClasses && bp.every((s) => s.bpSys && s.bpDia && isBpFlagged(s.bpSys, s.bpDia))) {
    alerts.push(`血壓連續 ${STATUS_RULES.bpClasses} 堂偏高（${latest.bpSys}/${latest.bpDia}）`);
  }
  const rpes = latest.rows.map((row) => row.rpe).filter(Boolean);
  const rpeAverage = rpes.length ? Math.round((rpes.reduce((a, b) => a + b, 0) / rpes.length) * 10) / 10 : null;
  if (rpeAverage !== null && rpeAverage >= STATUS_RULES.rpeHigh) alerts.push(`上次費力偏高（平均 ${rpeAverage}）`);
  const away = today ? daysBetween(latest.date, today) : 0;
  if (away >= STATUS_RULES.absentDays) alerts.push(`已 ${away} 天沒上課`);

  if (history.length < 2) {
    if (alerts.length) return { tone: 'alert', label: '需留意', detail: alerts[0], reasons: alerts.map((text) => ({ tone: 'alert', text })), notes: [] };
    return { tone: 'none', label: '剛開始', detail: '再上一堂就能比較', reasons: [], notes: [] };
  }

  // Changes in weight, with what was written about each lighter exercise.
  const trends = weightTrends(history, 99);
  const heavier = trends.filter((item) => item.change > 0);
  const lighter = trends.filter((item) => item.change < 0);
  const notes = [];
  const classNotes = new Map();
  for (const item of lighter) {
    // The class the lighter weight came from: the latest one where a set of it was done.
    const session = history.find((s) => s.rows.some((r) => r.exerciseId === item.id && r.sets.some((set) => set.done)));
    const row = session?.rows.find((r) => r.exerciseId === item.id);
    const written = row ? rowNotes(row) : [];
    if (written.length) notes.push(`${item.name}：${[...new Set(written)].join('、')}`);
    // The class note is listed once, however many lighter exercises share the class.
    const note = String(session?.note || '').trim();
    if (note) classNotes.set(session.date, note);
  }
  for (const [date, note] of classNotes) notes.push(`${Number(date.slice(5, 7))}/${Number(date.slice(8))} 上課備註：${note}`);
  if (heavier.length) gains.push(`${heavier.length} 個動作加重`);
  const easing = pains.filter((p) => p.direction === 'down');
  for (const item of easing) gains.push(`${item.part}疼痛下降`);
  const quality = (list) => {
    const scores = list.flatMap((session) => session.rows.map((row) => row.quality)).filter(Boolean);
    return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
  };
  const recent = quality(history.slice(0, 3));
  const older = quality(history.slice(3, 6));
  if (recent !== null && older !== null && recent > older) gains.push('動作品質提升');
  const easier = easierCount(history);
  if (easier) gains.push(`${easier} 個動作同重量更輕鬆`);
  const drop = lighter.length > heavier.length ? `${lighter.length} 個動作減輕` : '';

  const reasons = [
    ...alerts.map((text) => ({ tone: 'alert', text })),
    ...(drop ? [{ tone: 'flat', text: drop }] : []),
    ...gains.map((text) => ({ tone: 'up', text })),
  ];
  if (alerts.length) return { tone: 'alert', label: '需留意', detail: alerts[0], reasons, notes };
  if (drop) return { tone: 'flat', label: '重量下降', detail: drop, reasons, notes };
  if (gains.length) return { tone: 'up', label: '穩定進步', detail: gains[0], reasons, notes };
  return { tone: 'flat', label: '維持穩定', detail: '重量和品質持平', reasons, notes };
}

export const BODY_COMP_DAYS = 90;

/** The latest body measurements, the change since the one before, and whether the next is due (every 3 months). */
export function bodyCompSummary(list, today) {
  const sorted = [...(list || [])].sort((a, b) => b.date.localeCompare(a.date));
  const [latest, previous] = sorted;
  if (!latest) return { latest: null, previous: null, sorted, due: true };
  return { latest, previous: previous || null, sorted, due: addDays(latest.date, BODY_COMP_DAYS) <= today };
}

// ---------- The student's report of today's class ----------
// Read by students with no training background, many of them older: plain words, concrete numbers.

/** Body parts in everyday words. Strength groups and Pilates regions share them where they mean the same. */
export const LAY_REGIONS = {
  下肢: '腿和臀部', 胸: '胸部', 背: '背部', 肩: '肩膀', 手臂: '手臂', 軀幹: '腹部（核心）', 核心: '腹部（核心）',
  脊椎: '脊椎活動', 肩臂: '肩膀和手臂', 全身: '全身',
};

export function layRegion(group) {
  return LAY_REGIONS[group] || group || '';
}

/** The springs of one set as colours to draw and words to read: 紅 2・藍 1. Bar and hole stay out of the student report. */
export function springParts(text, apparatus) {
  const spring = springFromText(text);
  const colors = [...new Set([...springSet(apparatus).colors, ...SPRING_ORDER])].filter((c) => spring.counts[c] > 0);
  return {
    dots: colors.flatMap((c) => Array(spring.counts[c]).fill(c)),
    words: colors.map((c) => `${SPRING_WORDS[c]} ${spring.counts[c]}`).join('・'),
  };
}

/** The heaviest finished set of an exercise in a class, on the given equipment ('' matches any). */
function heaviest(row) {
  const weights = row.sets.filter((s) => s.done).flatMap(doneSides).map((s) => s.weight).filter((w) => w > 0);
  return weights.length ? Math.max(...weights) : 0;
}

/** 10 下, or 8–10 下 when the sets differ; 30 秒 for a timed row. */
function repsRange(sets, unit = '下') {
  const reps = [...new Set(sets.map((s) => s.reps).filter(Boolean))].sort((a, b) => a - b);
  return reps.length ? (reps.length === 1 ? `${reps[0]} ${unit}` : `${reps[0]}–${reps.at(-1)} ${unit}`) : '';
}

/**
 * 左 10 下・右 6 下, or 左 8 kg × 10 下・右 6 kg × 6 下 when the weights differ too (2026-12-04 學生報告兩邊都寫).
 * '' when no finished set had its sides apart.
 */
export function sidesText(row) {
  const parts = sidesParts(row);
  return parts ? parts.map(([side, text]) => `${side === 'R' ? '右' : '左'} ${text}`).join('・') : '';
}

/** sidesText as [['L', '8 kg × 10 下'], ['R', '6 kg × 6 下']], for pages that draw the circled L and R (v62). */
export function sidesParts(row) {
  const done = row.sets.filter((s) => s.done);
  if (!done.some(isSplit)) return null;
  const side = (key) => {
    const sets = done.map((s) => sideOf(s, key));
    const weights = sets.map((s) => s.weight).filter((w) => w > 0);
    return { weight: weights.length ? Math.max(...weights) : 0, reps: repsRange(sets, repsUnit(row)) };
  };
  const left = side('L');
  const right = side('R');
  const weighed = row.kind === 'strength' && row.equipment !== BAND && left.weight !== right.weight;
  const one = (s) => `${weighed ? `${s.weight ? `${s.weight} kg` : '自體'} × ` : ''}${s.reps || '—'}`;
  return [['L', one(left)], ['R', one(right)]];
}

/**
 * One line per exercise that had at least one finished set: what it was, how heavy, how many, how hard.
 * history is the student's earlier classes, newest first, for "heavier than last time".
 */
export function reportRows(session, history, find = () => null) {
  return session.rows.filter((row) => row.sets.some((s) => s.done)).map((row) => {
    const exercise = find(row.exerciseId);
    const done = row.sets.filter((s) => s.done);
    const group = row.kind === 'pilates' ? exercise?.tags?.region : exercise?.group;
    let amount;
    if (row.kind === 'pilates') {
      const last = [...done].reverse().find((s) => s.spring);
      amount = last ? { type: 'spring', ...springParts(last.spring, exercise?.group) } : { type: 'none' };
    } else if (row.equipment === BAND) {
      amount = { type: 'band', color: row.band || '' };
    } else {
      const weight = heaviest(row);
      let up = 0;
      if (weight) {
        // The last class with this exercise on the same kind of equipment.
        const before = history.map((s) => s.rows.find((r) => r.exerciseId === row.exerciseId))
          .find((r) => r && r.equipment !== BAND && (!r.equipment || !row.equipment || r.equipment === row.equipment) && heaviest(r));
        if (before) up = Math.max(0, Math.round((weight - heaviest(before)) * 100) / 100);
      }
      amount = weight ? { type: 'weight', weight, up } : { type: 'body' };
    }
    return {
      id: row.id,
      name: row.name,
      kind: row.kind,
      equipment: row.kind === 'pilates' ? (exercise?.group || '') : (row.equipment || ''),
      region: layRegion(group),
      amount,
      reps: repsRange(done, repsUnit(row)),
      sides: sidesText(row),
      sideParts: sidesParts(row),
      sets: done.length,
      rpe: row.rpe || null,
      // Each set when they differ (6・7・8); the bar shows the average (v79).
      rpeEach: rpeText(row, '').includes('・') ? rpeText(row, '') : '',
    };
  });
}

/** How many of today's exercises worked each part, most first: 腿和臀部 3、背部 1. */
export function reportRegions(rows) {
  const counts = new Map();
  for (const row of rows) if (row.region) counts.set(row.region, (counts.get(row.region) || 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([region, count]) => ({ region, count }));
}

// 每一組各記 RPE (2026-12-10 呂旻蔚回報「希望每一組的 RPE 可以獨立開來」): each set keeps its own set.rpe.
// row.rpe stays as the exercise's effort, the average of the sets (2026-12-10 the user; v79, before the hardest set), so the status rules, the student report and an iPad
// still on an older version read it as before (docs/整體狀態判斷.md). A row from before has only row.rpe.
export function setRpes(row) {
  return (row?.sets || []).map((set) => (Number(set?.rpe) > 0 ? Number(set.rpe) : null));
}
export function hasSetRpe(row) {
  return setRpes(row).some(Boolean);
}
/** Sets one set's effort (null clears it) and keeps row.rpe as the average of the sets marked, to one decimal. */
export function setSetRpe(row, index, value) {
  const set = row?.sets?.[index];
  if (!set) return;
  if (value) set.rpe = value;
  else delete set.rpe;
  const all = setRpes(row).filter(Boolean);
  row.rpe = all.length ? Math.round((all.reduce((sum, v) => sum + v, 0) / all.length) * 10) / 10 : null;
}
/** The next set still without an effort, after the one given; -1 when every set has one. */
export function nextSetWithoutRpe(row, from) {
  const rpes = setRpes(row);
  for (let step = 1; step <= rpes.length; step += 1) {
    const i = (from + step) % rpes.length;
    if (!rpes[i]) return i;
  }
  return -1;
}
/** 'RPE 7', or each set when they differ: 'RPE 6・7・8' (— for a set not marked). '' when none. */
export function rpeText(row, prefix = 'RPE ') {
  const rpes = setRpes(row);
  if (!rpes.some(Boolean)) return row?.rpe ? `${prefix}${row.rpe}` : '';
  const marked = rpes.filter(Boolean);
  if (marked.length === rpes.length && marked.every((v) => v === marked[0])) return `${prefix}${marked[0]}`;
  return `${prefix}${rpes.map((v) => v || '—').join('・')}`;
}

// 禁忌填「無」 (2026-12-10 使用者回報「禁忌不能填 無」): writing that there is none is filled in, not a warning.
const NONE_WRITTEN = /^(?:無|沒有|沒|none|nil|n\/?a|[-－—–]+|無禁忌|沒有禁忌|目前無|目前沒有|暫無)[。.！!]?$/i;
export const NO_CONTRA = '無';
export function noneWritten(text) {
  return NONE_WRITTEN.test(String(text || '').trim());
}
/** The contraindications to warn about: '' when none are written or it says there are none. */
export function contraText(student) {
  const text = String(student?.contraindications || '').trim();
  return text && !noneWritten(text) ? text : '';
}
/** 病史、慢性病 (2026-12-10 呂旻蔚回報 Underlying disease), '' when not written or written as none. */
export function conditionsText(student) {
  const text = String(student?.conditions || '').trim();
  return text && !noneWritten(text) ? text : '';
}
// Common chronic conditions to tap (2026-12-10 使用者「慢性病也想要有預設可以直接勾選」). Claude's list, to be
// confirmed by the user; anything else is written in the field.
export const COMMON_CONDITIONS = ['高血壓', '糖尿病', '高血脂', '心臟病', '中風', '骨質疏鬆', '退化性關節炎',
  '類風濕性關節炎', '氣喘', '甲狀腺疾病', '腎臟病', '癌症', '懷孕'];
const TERM_SPLIT = /[、,，;；\n]/;
/** The items written in the 病史 field, each trimmed: '高血壓、糖尿病（吃藥）' → ['高血壓', '糖尿病（吃藥）']. */
export function conditionTerms(text) {
  if (noneWritten(text)) return [];
  return String(text || '').split(TERM_SPLIT).map((t) => t.trim()).filter(Boolean);
}
/** Whether a condition is written, also with a detail after it (糖尿病（吃藥）). */
export function hasCondition(text, name) {
  return conditionTerms(text).some((t) => t.startsWith(name));
}
/**
 * Tap a common condition: added at the end with 、 (無 is replaced), or taken out with any detail written after it.
 * Anything else typed in the field stays as it was.
 */
export function toggleCondition(text, name) {
  const value = noneWritten(text) ? '' : String(text || '');
  if (hasCondition(value, name)) {
    // Each item with the mark before it; the items for this condition go with that mark, so a line break after
    // them stays. The first item left drops its mark.
    const parts = value.split(/([、,，;；\n])/);
    const kept = [];
    for (let i = 0; i < parts.length; i += 2) {
      if (!parts[i].trim().startsWith(name)) kept.push([i ? parts[i - 1] : '', parts[i]]);
    }
    return kept.map(([mark, item], i) => (i ? mark : '') + item).join('').replace(/[、,，;；\s]+$/, '').replace(/^[、,，;；\s]+/, '');
  }
  const trimmed = value.replace(/[、,，;；\s]+$/, '');
  return trimmed ? `${trimmed}、${name}` : name;
}
/** 禁忌 and 病史 for the today, class and plan screens, each on its own line: '禁忌：左膝術後\n病史：高血壓'. '' when neither. */
export function warnLine(student) {
  const contra = contraText(student);
  const conditions = conditionsText(student);
  return [contra && `禁忌：${contra}`, conditions && `病史：${conditions}`].filter(Boolean).join('\n');
}

/** 1–3 easy, 4–6 moderate, 7–10 hard, for colouring the effort bar. */
export function effortLevel(rpe) {
  if (!rpe) return '';
  return rpe >= 7 ? 'high' : rpe >= 4 ? 'mid' : 'low';
}

/** Each sore part's highest score in a class, counting the check-in and every exercise. */
export function classPain(session) {
  const map = {};
  for (const source of painSources(session)) {
    for (const { part, score } of painList(source)) {
      if (!part || score === null || score === undefined) continue;
      map[part] = Math.max(map[part] ?? 0, score);
    }
  }
  return map;
}

/** Today's pain beside the last class that scored the same part. */
export function reportPain(session, history) {
  const today = classPain(session);
  return Object.entries(today).sort((a, b) => b[1] - a[1]).map(([part, score]) => {
    const earlier = history.map(classPain).find((map) => part in map);
    return { part, score, before: earlier ? earlier[part] : null };
  });
}

// 對位拍照的角度（2026-11-17，參考其他治療師的工具）。同一個角度的照片會疊在取景框上對齊。
export const PHOTO_ANGLES = [
  { id: 'front', label: '體態正面' },
  { id: 'side', label: '體態側面' },
  { id: 'back', label: '體態背面' },
  { id: 'squat', label: '深蹲' },
  { id: 'hinge', label: '硬舉' },
  { id: 'single-leg', label: '單腳站' },
  { id: 'bend', label: '前彎' },
  { id: 'gait', label: '步態' },
  { id: 'other', label: '其他' },
];

export function photoAngleLabel(id) {
  return PHOTO_ANGLES.find((angle) => angle.id === id)?.label || '其他';
}

/** One student's photos of one angle (or all angles), newest first. */
export function photosOf(photos, studentId, angle = null) {
  return photos
    .filter((p) => !p.deleted && p.studentId === studentId && (!angle || p.angle === angle))
    .sort((a, b) => (b.date + (b.takenAt || 0)).localeCompare(a.date + (a.takenAt || 0)) || (b.takenAt || 0) - (a.takenAt || 0));
}

const UNSAFE_FILE_CHARS = /[\\/:*?"<>|]/g;

/**
 * Drive file name, so the folder needs no sorting by hand (2026-11-17):
 * 2026-11-17_王小明_第6堂_高腳杯深蹲_第2組 from class, 2026-11-17_王小明_體態正面 from the photo list.
 * The id and the extension are added by Drive.
 */
export function photoFileName(photo, studentName) {
  const parts = [photo.date, String(studentName || '').trim() || '學生'];
  if (photo.exercise) {
    if (photo.classNo) parts.push(`第${photo.classNo}堂`);
    parts.push(photo.exercise);
    if (photo.set) parts.push(`第${photo.set}組`);
  } else {
    parts.push(photoAngleLabel(photo.angle));
  }
  return parts.join('_').replace(UNSAFE_FILE_CHARS, '_');
}

/** One Drive folder per student; namesakes are told apart by the birthday, as in the calendar (王小明 0828). */
export function mediaFolderName(student) {
  const name = String(student?.name || '').trim() || '未分類';
  return (student?.birthday ? `${name} ${student.birthday}` : name).replace(UNSAFE_FILE_CHARS, '_');
}

/** Media taken during one exercise of one class. */
export function rowMedia(photos, sessionId, rowId) {
  if (!sessionId || !rowId) return [];
  return photos.filter((p) => !p.deleted && p.sessionId === sessionId && p.rowId === rowId)
    .sort((a, b) => (a.takenAt || 0) - (b.takenAt || 0));
}

// Videos (2026-11-17, v27) share the photo list: same sync, same delete; `type: 'video'` marks them.
export const VIDEO_MAX_SECONDS = 60;
// Larger files would not fit one upload to Apps Script once encoded.
export const VIDEO_MAX_BYTES = 30 * 1024 * 1024;

export function isVideo(item) {
  return item?.type === 'video';
}

/** What a photo or video shows: the exercise when taken in class, otherwise the angle. */
export function mediaLabel(item) {
  return item?.exercise || photoAngleLabel(item?.angle);
}

/** One student's media taken in class of one exercise, newest first. */
export function exerciseMedia(photos, studentId, exercise) {
  return photosOf(photos, studentId).filter((p) => p.exercise === exercise);
}

/** Exercises that have media from class, the most recently filmed first. */
export function mediaExercises(photos, studentId) {
  const groups = new Map();
  for (const item of photosOf(photos, studentId)) {
    if (!item.exercise) continue;
    if (!groups.has(item.exercise)) groups.set(item.exercise, []);
    groups.get(item.exercise).push(item);
  }
  return [...groups].map(([name, list]) => ({ name, list }));
}

/** File extension for Drive, from the recorded type. */
export function mediaExtension(item) {
  if (!isVideo(item)) return 'jpg';
  const mime = String(item.mime || '');
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('quicktime')) return 'mov';
  return 'mp4';
}

/** 0:07, 1:00. Whole seconds counted down, like the video player shows them. */
export function clockText(seconds) {
  const s = Math.max(0, Math.floor((seconds || 0) + 0.001));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Movement problems found at an assessment, the A of SOAP (2026-11-23). They live on the student record,
// one entry per assessment, and each problem keeps its id from one assessment to the next so it can be followed.
export const PROBLEM_STATUS = [['open', '還在'], ['better', '改善'], ['solved', '解決']];
// A first list for one-tap picking; the teacher confirms it and adds her own (2026-11-23, to be confirmed).
export const DEFAULT_PROBLEMS = [
  '深蹲膝內夾', '深蹲骨盆後捲', '骨盆前傾', '骨盆後傾', '肋骨外翻', '頭前傾', '圓肩', '肩胛穩定不足',
  '胸椎活動度不足', '髖屈曲活動度不足', '踝背屈不足', '單腳站骨盆下沉', '核心控制不足', '呼吸代償', '左右不對稱',
  '硬舉腰椎彎曲', // 2026-12-01 第九輪表單
];

/** Newest first; two on one day keep the order they were made in. */
export function assessmentsByDate(student) {
  return [...(student?.assessments || [])].filter((a) => !a.deleted)
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
}

export function latestAssessment(student) {
  return assessmentsByDate(student)[0] || null;
}

/** The summary the student sees on a class's report: the newest one written on or before that class (2026-11-24). */
export function summaryForDate(student, date) {
  const found = assessmentsByDate(student).find((a) => (a.date || '') <= (date || '9999') && a.summary?.trim());
  return found ? { date: found.date, text: found.summary.trim() } : null;
}

/**
 * A new assessment starts empty (2026-11-27, 動作問題要可以勾選帶入之前的內容): the last one's unsolved problems and its
 * summary are shown beside it, and only what the teacher ticks comes along (carryProblem, see assess.js).
 */
export function startAssessment(student, date, id) {
  return { id, date, problems: [], summary: '', createdAt: Date.now() };
}

/**
 * The assessment before this one: the newest on an earlier day, or null. Another one on the same day never counts
 * (2026-11-27: a second 11/27 assessment took the first one's empty summary as 上次 and had nothing to bring in).
 */
export function previousAssessment(student, assessment) {
  return assessmentsByDate(student).find((a) => a.id !== assessment.id && (a.date || '') < (assessment.date || '')) || null;
}

/** The assessment already written on a day, so 新增評估 opens it instead of starting a second one (2026-11-27). */
export function assessmentOn(student, date) {
  return assessmentsByDate(student).find((a) => a.date === date) || null;
}

/** The problems from before that can be brought in: the ones not solved, in their order. */
export function carryCandidates(previous) {
  return (previous?.problems || []).filter((p) => p.status !== 'solved');
}

/** A problem brought in from last time keeps its id, parts and status, to be checked again. */
export function carryProblem(problem) {
  return { id: problem.id, text: problem.text, parts: [...(problem.parts || [])], status: problem.status || 'open', carried: true };
}

/**
 * The problems still there, in the order to read them: 還在 first, then 改善 (2026-11-27, the card's 「還在 3」 did not
 * say what the 3 counted).
 */
export function openProblems(assessment) {
  const list = (assessment?.problems || []).filter((p) => p.status !== 'solved');
  return [...list.filter((p) => (p.status || 'open') === 'open'), ...list.filter((p) => p.status === 'better')];
}

export function problemCounts(assessment) {
  const counts = { open: 0, better: 0, solved: 0 };
  for (const p of assessment?.problems || []) counts[p.status in counts ? p.status : 'open'] += 1;
  return counts;
}

/** 還在 2・改善 1・解決 1, leaving out the zeros. */
export function problemCountText(assessment) {
  const counts = problemCounts(assessment);
  return PROBLEM_STATUS.filter(([key]) => counts[key]).map(([key, label]) => `${label} ${counts[key]}`).join('・');
}

/** One line per problem for reading back: 骨盆前傾（下背）. */
export function problemText(problem) {
  const parts = (problem.parts || []).join('、');
  return parts ? `${problem.text}（${parts}）` : problem.text;
}

/** Puts an assessment in the student's list, replacing the one with the same id. */
export function withAssessment(student, assessment) {
  const others = (student.assessments || []).filter((a) => a.id !== assessment.id);
  return { ...student, assessments: [...others, assessment] };
}

/*
 * 回報使用問題 (2026-12-01): a report is an option record of type 'report', so it syncs like the rest and needs no
 * change to the cloud program. The teacher sees their own reports and how far each got; admins see everyone's.
 */
export const REPORT_KINDS = ['壞掉了', '不好用', '想要新功能'];
export const REPORT_STATES = { new: '還沒看', seen: '收到了', doing: '處理中', fixed: '修好了' };
export const SCREEN_NAMES = {
  today: '今日', record: '上課', overview: '學生總覽', plan: '排課', library: '動作庫', students: '學生清單',
  settings: '設定', report: '學生今日報告', login: '登入',
};

/** Where the teacher was before opening the report: the newest screen that is not 設定 itself. */
export function reportScreen(trail) {
  const name = trail.find((n) => n !== 'settings') || trail[0] || '';
  return SCREEN_NAMES[name] || name;
}

/** The reports this person sees, newest first: everyone's for an admin (and before colleagues), else their own. */
export function reportsFor(reports, who) {
  const list = reports.filter((r) => r.type === 'report' && !r.deleted);
  const mine = !who || who.role === 'admin' ? list : list.filter((r) => r.staffId === who.id);
  return mine.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

/** The teacher's own reports that were fixed and not yet seen, for the note on 今日. */
export function fixedUnseen(reports, who) {
  return reportsFor(reports, who).filter((r) => r.state === 'fixed' && !r.seenFixed && (!who || r.staffId === who.id));
}

/** A short device line: iPad Chrome on iPadOS says Macintosh, so touch tells it apart from a Mac. */
export function deviceText(userAgent, touchPoints, width, height) {
  const ua = String(userAgent || '');
  const kind = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1) ? 'iPad'
    : /Android/.test(ua) ? 'Android' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows 電腦' : '其他裝置';
  const browser = /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return [kind, browser, width && height ? `${width}×${height}` : ''].filter(Boolean).join('・');
}


/*
 * Trainge 扣課對帳 (2026-12-08, v65). Each class goes on the teacher's own booking calendar first, then the teacher
 * books it in Trainge, which puts it on the shared account's 「Trainge系統」 calendar and charges the student's ticket
 * two days after the class (three until 2026-12-10). Two slips cost the student or the gym: leave on the calendar with the Trainge booking
 * still there (charged anyway), and a class never booked in Trainge (never charged). The two calendars are laid side
 * by side per teacher, day and start time; whatever has no partner is listed for the teacher and the admins.
 */
// 2026-12-10 the user: a class not held but still booked in Trainge has to be fixed within 2 days, or it is charged.
export const TRAINGE_CHARGE_DAYS = 2;
// Red (要先處理) from three days or fewer before the charge (2026-12-08 user), so from the day before the class.
export const TRAINGE_RED_DAYS = 3;
// How far back the calendars are read: past the charge day, so a missed one is still listed for the admins a while.
export const TRAINGE_BACK_DAYS = 7;
// A class not yet booked in Trainge is only worth a reminder from the day before.
export const TRAINGE_REMIND_DAYS = 1;

/**
 * A title on the 「Trainge系統」 calendar: 老師名一對一器械皮拉提斯（學生名）【私人預約】, 老師名一對二（甲、乙）,
 * 昀潔一對一私人課程（學生名）; 【已取消】 in front when cancelled. A group class (3人-TRX包班（老師名）【團體課程】)
 * or anything without 一對一／一對二 is not reconciled: { group: true }.
 */
export function parseTraingeTitle(title) {
  let text = String(title || '').trim();
  const cancelled = /^【已取消】/.test(text);
  text = text.replace(/^【已取消】\s*/, '').replace(MARKS_AT_START, '');
  const head = text.match(/^(.*?)一對([一二])/);
  if (/【團體課程】/.test(text) || !head) return { group: true, cancelled, teacher: '', students: [] };
  const teacher = traingeTeacherWord(head[1]);
  const inside = text.slice(head[0].length).match(/[（(]([^（）()]+)[）)]/);
  const parts = inside ? inside[1].split(/[、，,/／&＆+＋]/) : [];
  const students = parts.map((part) => parseTitlePerson(part)?.student || '').filter(Boolean);
  return { group: false, cancelled, teacher, pair: head[2] === '二', students, kind: text.includes('皮拉提斯') ? 'pilates' : 'strength' };
}

function traingeTeacherWord(text) {
  return String(text || '').split(/[\s　]+/).map(cleanWord).filter(Boolean).join('');
}

/** The teacher word a Trainge title starts with ('' when it is no private class), shared with Code.gs's traingeToken_. */
export function traingeTeacherOf(title) {
  const parsed = parseTraingeTitle(title);
  return parsed.group ? '' : parsed.teacher;
}

/**
 * The names a colleague goes by in Trainge titles. The admin writes them in 同事名單; until then the full name and,
 * for a three-character name, the given name (王小明 → 小明), the way colleagues are usually called.
 */
export function traingeNames(person) {
  // Names the admin filled in come first; the colleague's own name (and a three-character name's given name) always
  // count too, so filling one in never loses the bookings written the usual way (2026-12-08).
  const set = (Array.isArray(person?.traingeNames) ? person.traingeNames : []).map(traingeTeacherWord).filter(Boolean);
  const name = traingeTeacherWord(person?.name);
  const chinese = /^\p{Script=Han}{3}$/u.test(name);
  return [...new Set([...set, name, chinese ? name.slice(1) : ''].filter(Boolean))];
}

/** Names typed in one box (、 or commas between them), cleaned the same way; [] means "use the defaults". */
export function parseTraingeNames(text) {
  // A Trainge name is short; anything longer is a slip of the keyboard, and at most five names are kept.
  return [...new Set(String(text || '').split(/[、，,/／\s　]+/).map(traingeTeacherWord).filter((w) => w && w.length <= 20))].slice(0, 5);
}

/** Which colleague a Trainge teacher word belongs to: their id, or '' when it is nobody's (or more than one's). */
export function traingeTeacherId(word, staff) {
  const target = traingeTeacherWord(word);
  if (!target) return '';
  const found = (staff || []).filter((person) => traingeNames(person).includes(target));
  return found.length === 1 ? found[0].id : '';
}

/** Two ways of writing one student: equal once marks and honorifics are off, or one inside the other (林小姐 / 林). */
export function sameTraingeName(a, b) {
  const clean = (text) => traingeTeacherWord(text).replace(NAME_NOTES, '').replace(HONORIFICS, '');
  const x = clean(a);
  const y = clean(b);
  if (!x || !y) return false;
  if (x === y) return true;
  const short = x.length <= y.length ? x : y;
  const long = short === x ? y : x;
  return short.length >= 2 && long.includes(short);
}

function dayGap(from, to) {
  const [a, b] = [from, to].map((key) => { const [y, m, d] = key.split('-').map(Number); return Date.UTC(y, m - 1, d); });
  return Math.round((b - a) / DAY_MS);
}

/**
 * The slips between the two calendars. `bookings` are the teachers' own bookings, one per student
 * ({ teacherId, id, date, time, student, change }); `trainge` the Trainge events ({ teacherId, id, date, time,
 * cancelled, group, students }); `today` and `now` ('HH:MM') place the classes. Within one teacher, day and time,
 * students pair by name first and then in order, so a name written differently in the two systems still pairs.
 * Kinds:
 * - charge: on leave in the calendar, still booked in Trainge. daysLeft until Trainge charges; charged once past.
 * - missing: a class with no Trainge booking. stage 'before' from the day before, 'after' once the class has begun.
 * - extra: booked in Trainge, nothing in the calendar.
 * - moved: the same student the same day, at another time or with another teacher (timeDiff, teacherDiff);
 *   or one day apart (dateDiff, traingeDate, v84).
 */
export function reconcileTrainge({ bookings = [], trainge = [], today, now = '00:00' }) {
  // A shared course (2026-12-11) is booked in Trainge under its owner (traingeAs), whoever teaches the class.
  const slot = (s) => `${s.traingeAs || s.teacherId}|${s.date}|${s.time}`;
  const mine = bookings.filter((b) => b && b.student && b.date && b.time).map((b) => ({ ...b, pair: null }));
  const seats = [];
  for (const t of trainge) {
    if (!t || t.cancelled || t.group || !t.date || !t.time) continue;
    const names = t.students?.length ? t.students : [''];
    names.forEach((student, index) => seats.push({ teacherId: t.teacherId || '', id: `${t.id}#${index}`, eventId: t.id, date: t.date, time: t.time, student, pair: null }));
    // 一對二 written with one student's name (2026-12-11 a colleague's report: 「路易一對二（甲）」, the calendar had 甲 and
    // 乙 at that time, and 乙 showed 「上完了，Trainge 沒有預約」). The booking covers two students, so the second
    // seat is kept open for the other one. It pairs only with a class actually taught, and an open seat left over is
    // no slip (a 一對二 taught as 一對一 is the teacher's call).
    for (let index = names.length; t.twoSeats && index < 2; index++) {
      seats.push({ teacherId: t.teacherId || '', id: `${t.id}#${index}`, eventId: t.id, date: t.date, time: t.time, student: '', spare: true, pair: null });
    }
  }
  const bySlot = new Map();
  for (const seat of seats) {
    if (!bySlot.has(slot(seat))) bySlot.set(slot(seat), []);
    bySlot.get(slot(seat)).push(seat);
  }
  const link = (b, t) => { b.pair = t; t.pair = b; };
  const slotsOfMine = new Map();
  for (const b of mine) {
    if (!slotsOfMine.has(slot(b))) slotsOfMine.set(slot(b), []);
    slotsOfMine.get(slot(b)).push(b);
  }
  for (const [key, list] of slotsOfMine) {
    const there = bySlot.get(key) || [];
    for (const b of list) {
      const t = there.find((s) => !s.pair && sameTraingeName(b.student, s.student));
      if (t) link(b, t);
    }
    const restB = list.filter((b) => !b.pair);
    const restT = there.filter((s) => !s.pair && !s.spare);
    restB.forEach((b, i) => { if (restT[i]) link(b, restT[i]); });
    // The open seat of a 一對二 goes to a student who had the class, never to one on leave or 不約課, so neither shows
    // as 「會被扣課」 because of a seat Trainge never named them in.
    const spare = there.filter((s) => !s.pair && s.spare);
    list.filter((b) => !b.pair && !b.change && !b.noTrainge).forEach((b, i) => { if (spare[i]) link(b, spare[i]); });
  }
  // The same student booked in Trainge the same day at another time, or under another teacher.
  for (const b of mine) {
    if (b.pair) continue;
    const t = seats.find((s) => !s.pair && s.date === b.date && sameTraingeName(b.student, s.student));
    if (t) link(b, t);
  }
  // One day apart (v84): the calendar on the 9th and Trainge on the 10th are one class booked on the wrong day,
  // so one slip 「日期不一樣」 instead of a missing booking and a stray one. Classes kept out of Trainge are left alone.
  for (const b of mine) {
    if (b.pair || b.change || b.noTrainge || b.clinic) continue;
    const t = seats.find((s) => !s.pair && !s.spare && s.student && Math.abs(dayGap(b.date, s.date)) === 1 && sameTraingeName(b.student, s.student));
    if (t) link(b, t);
  }
  const items = [];
  const chargeItem = (b, t) => {
    const daysLeft = dayGap(today, addDays(b.date, TRAINGE_CHARGE_DAYS));
    items.push({ kind: 'charge', teacherId: b.teacherId, student: b.student, date: b.date, time: b.time, change: b.change,
      ...(b.noTrainge && !b.change ? { noTrainge: true } : {}),
      traingeTime: t.time, traingeTeacherId: t.teacherId, daysLeft, charged: daysLeft < 0, key: `charge|${b.id}` });
  };
  for (const b of mine) {
    const t = b.pair;
    // 不約課 but still booked in Trainge (2026-12-11 the user: 要提醒): Trainge charges it, so the class given back is lost.
    if (t && (b.change || b.noTrainge)) { chargeItem(b, t); continue; }
    if (t) {
      const dateDiff = t.date !== b.date;
      const timeDiff = dateDiff || t.time !== b.time;
      const teacherDiff = t.teacherId !== (b.traingeAs || b.teacherId);
      if (timeDiff || teacherDiff) {
        items.push({ kind: 'moved', teacherId: b.teacherId, student: b.student, date: b.date, time: b.time,
          traingeTime: t.time, traingeTeacherId: t.teacherId, timeDiff, teacherDiff, key: `moved|${b.id}`,
          ...(dateDiff ? { dateDiff: true, traingeDate: t.date, begun: t.date < today || (t.date === today && t.time <= now) } : {}) });
      }
      continue;
    }
    // 不約課: left out of Trainge on purpose to give back a class charged too many (2026-12-11), so nothing is missing.
    if (b.change || b.noTrainge || b.clinic) continue;
    const begun = b.date < today || (b.date === today && b.time <= now);
    if (!begun && dayGap(today, b.date) > TRAINGE_REMIND_DAYS) continue;
    items.push({ kind: 'missing', teacherId: b.teacherId, student: b.student, date: b.date, time: b.time,
      stage: begun ? 'after' : 'before', key: `missing|${b.id}` });
  }
  for (const t of seats) {
    if (t.pair || t.spare) continue;
    const begun = t.date < today || (t.date === today && t.time <= now);
    items.push({ kind: 'extra', teacherId: t.teacherId, student: t.student, date: t.date, time: t.time, begun,
      daysLeft: dayGap(today, addDays(t.date, TRAINGE_CHARGE_DAYS)), key: `extra|${t.id}` });
  }
  return items.sort(compareTraingeItems);
}

// Most urgent first: what Trainge will charge soonest, then classes over without a booking, then the rest by day.
const TRAINGE_ORDER = { charge: 0, extra: 1, missing: 2, moved: 3 };
function traingeRank(item) {
  // Red only within the last three days before the charge (2026-12-08 user), and those lead.
  if (item.kind === 'charge') return item.charged ? 4 : item.daysLeft <= TRAINGE_RED_DAYS ? 0 : 3;
  if (item.kind === 'missing') return item.stage === 'after' ? 1 : 3;
  if (item.kind === 'extra') return item.begun || item.daysLeft <= TRAINGE_RED_DAYS ? 2 : 3;
  if (item.kind === 'moved' && item.dateDiff && item.begun) return 2;
  return 3;
}
function compareTraingeItems(a, b) {
  return traingeRank(a) - traingeRank(b) || (a.date + a.time).localeCompare(b.date + b.time)
    || TRAINGE_ORDER[a.kind] - TRAINGE_ORDER[b.kind] || a.key.localeCompare(b.key);
}

/** What a teacher or admin sees for one slip: { tag, todo, urgent }. `nameOf` gives a colleague's name by id. */
export function traingeItemText(item, nameOf = () => '') {
  // tag: the short label on the row. group and todo: one line per kind under the list, saying what to do (2026-12-08:
  // the user found a to-do line under every row too much; the card is a notice, today's classes are the point).
  if (item.kind === 'charge') {
    if (item.charged) return { tag: '可能已經被扣課', group: '可能已經被扣課', todo: '到 Trainge 查這堂有沒有被扣。', urgent: true };
    const tag = item.daysLeft === 0 ? '今天會被扣課' : `還剩 ${item.daysLeft} 天會被扣課`;
    if (item.noTrainge) {
      return { tag: `寫不約課・${tag}`, group: '寫不約課，Trainge 還有預約', todo: '到 Trainge 取消這堂預約，多扣的課才補得回來。', urgent: item.daysLeft <= TRAINGE_RED_DAYS };
    }
    // Red (and counted as 要先處理) only when three days or fewer are left (2026-12-08 user).
    return { tag, group: '請假會被扣課', todo: '到 Trainge 取消預約。', urgent: item.daysLeft <= TRAINGE_RED_DAYS };
  }
  if (item.kind === 'missing') {
    return item.stage === 'after'
      ? { tag: '上完了，Trainge 沒有預約', group: '上完了，Trainge 沒有預約', todo: '到 Trainge 補預約，才扣得到課。', urgent: true }
      : { tag: '還沒在 Trainge 預約', group: '還沒在 Trainge 預約', todo: '課前到 Trainge 幫學生預約。', urgent: false };
  }
  if (item.kind === 'extra') {
    return { tag: 'Trainge 有、日曆沒有', group: 'Trainge 有、日曆沒有', todo: '要上就寫進日曆，不上就到 Trainge 取消。', urgent: item.begun || item.daysLeft <= TRAINGE_RED_DAYS };
  }
  const teacher = nameOf(item.traingeTeacherId) || '別的老師';
  if (item.dateDiff) {
    const when = `${item.traingeDate.slice(5).replace('-', '/')} ${item.traingeTime}`;
    return { tag: `日期不一樣（Trainge ${when}${item.teacherDiff ? `・${teacher}` : ''}）`, group: '時間或老師不一樣',
      todo: '到 Trainge 改成和日曆同一天。', urgent: !!item.begun };
  }
  const tag = item.timeDiff && item.teacherDiff ? `時間和老師都不一樣（Trainge ${item.traingeTime}・${teacher}）`
    : item.timeDiff ? `時間不一樣（Trainge ${item.traingeTime}）` : `老師不一樣（Trainge 寫${teacher}）`;
  return { tag, group: '時間或老師不一樣', todo: '到 Trainge 改成和日曆一樣。', urgent: false };
}

/** Raw events from the cloud as bookings: own calendars only (預約診 included, marked clinic), readable students, with the teacher. */
export function calendarBookings(events, people) {
  const nameOf = new Map((people || []).map((p) => [p.id, p.name]));
  return (events || []).filter((e) => e.calendarKind && e.calendarKind !== 'shared').flatMap((e) =>
    bookingsFromEvent(e, nameOf.get(e.teacherId) || '').filter((b) => b.student && !b.unreadable)
      .map((b) => ({ ...b, teacherId: e.teacherId || '' })));
}

/** The bookings reconciled with Trainge: 預約診 is never booked there (2026-12-11), so it is left out. */
export function traingeBookings(events, people) {
  return calendarBookings(events, people).filter((b) => !b.clinic);
}

/**
 * Raw 「Trainge系統」 events as Trainge bookings. Each gets the colleague its teacher word belongs to; `fixed` gives a
 * teacher id for every event (one teacher's own check, where the cloud already kept only theirs). Words that belong
 * to no colleague are returned apart, so the admin can add them in 同事名單.
 */
export function traingeEvents(events, staff, fixed = null) {
  const unknown = new Set();
  const list = [];
  for (const e of events || []) {
    const parsed = parseTraingeTitle(e.title);
    if (parsed.group) continue;
    // `owner`: the cloud sent a shared course's booking under its owner (2026-12-11), not the teacher asking.
    const teacherId = e.owner || (fixed !== null ? fixed : traingeTeacherId(parsed.teacher, staff));
    if (fixed === null && !e.owner && !teacherId && parsed.teacher) unknown.add(parsed.teacher);
    list.push({ id: e.id, date: e.date, time: e.time, cancelled: parsed.cancelled, group: false, students: parsed.students, teacherId,
      ...(parsed.pair ? { twoSeats: true } : {}) });
  }
  return { list: list.filter((t) => fixed !== null || t.teacherId), unknown: [...unknown].sort() };
}

/**
 * Teachers with classes in the window but not one Trainge event under their name: their Trainge name is most likely
 * not known yet, so their slips would all be false. They are listed apart instead of flooding the list.
 */
/**
 * Teachers left out of the check: no booking calendar chosen yet ('none'), or one of theirs could not be read
 * ('unreadable'). Their Trainge bookings would all look like 「Trainge 有、日曆沒有」, so they wait instead.
 */
export function traingeSkipped(people, unreadable) {
  const broken = new Set(unreadable || []);
  return (people || []).flatMap((p) => {
    if (broken.has(p.id)) return [{ id: p.id, why: 'unreadable' }];
    return p.calendars ? [] : [{ id: p.id, why: 'none' }];
  });
}

export function traingeUnmatchedTeachers(bookings, trainge) {
  const seen = new Set((trainge || []).map((t) => t.teacherId).filter(Boolean));
  return [...new Set((bookings || []).map((b) => b.traingeAs || b.teacherId).filter((id) => !seen.has(id)))];
}

/*
 * 本週統計 (2026-12-08, v66, 課程儀表板第二段). A week is Monday to Sunday (第十輪). The teachers' own booking calendars are
 * the truth for who came (第十二輪: 有沒有來上課以老師日曆為準): a booking that has begun is a class held, one marked (病假)
 * is leave. 颱風 and 國定假日 are listed apart and left out of the leave rate. Counted from November 2026.
 */
export const STATS_START = '2026-11-02';
// Read this far back before the week shown: nine weeks, for the ten-week trend, 21 天沒來 and 請假超過 1 個月.
export const STATS_BACK_DAYS = 63;
export const TREND_WEEKS = 10;
// Back after this many days away counts as 瞌睡、沉睡客戶回歸 (暫定 until the boss answers ④).
export const RETURN_DAYS = 30;
// The calendars are read this far ahead elsewhere too (Code.gs CALENDAR_DAYS_AHEAD): the next booking of a student.
const STATS_AHEAD_DAYS = 14;
export const LONG_LEAVE_DAYS = 30;
// How far back a class held by the calendar but never finished in the app is still listed (2026-12-08).
export const RECORD_LOOKBACK_DAYS = 30;
export const FEW_CLASSES_LEFT = 2;
// A student last seen longer ago than this has stopped, not paused: they drop off 21 天沒來.
const ABSENT_LIMIT_DAYS = 90;
export const LEAVE_KINDS = ['病假', '事假', '出遊', '老師休假', '其他'];

/**
 * Whole percentages of a list of counts that add up to exactly 100 (largest remainder), so a pie's labels never
 * read 33% + 33% + 33% (2026-12-09 使用者: 請假原因改成圓餅圖, 清楚列出 % 和堂數). Empty or all-zero gives zeros.
 */
export function percentShares(counts) {
  const total = counts.reduce((sum, n) => sum + Math.max(0, n || 0), 0);
  if (!total) return counts.map(() => 0);
  const raw = counts.map((n) => (Math.max(0, n || 0) * 100) / total);
  const out = raw.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, rest: r - Math.floor(r) })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    if (raw[i] > 0) { out[i] += 1; left -= 1; }
  }
  return out;
}
const CLOSED_WORDS = /颱風|國定|天災|停課|休館|地震|停電/;

function weekdayOf(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).getDay();
}

/**
 * How a week is counted (2026-12-08 使用者): 週一～週日, or 上週三～本週二 as on the company's weekly sheet.
 * `day` is the first day of the week (0 = Sunday).
 */
export const WEEK_STARTS = { mon: { day: 1, label: '週一～週日' }, wed: { day: 3, label: '上週三～本週二' } };

/** The first day of the week a day is in: its Monday, or with 'wed' the Wednesday on or before it. */
export function weekStartOf(key, start = 'mon') {
  const first = (WEEK_STARTS[start] || WEEK_STARTS.mon).day;
  return addDays(key, -((weekdayOf(key) - first + 7) % 7));
}

/** The Monday of the week a day is in. */
export function mondayOf(key) {
  return weekStartOf(key, 'mon');
}

/** The first week shown: the one 2026/11/2 is in. */
export function statsStart(start = 'mon') {
  return weekStartOf(STATS_START, start);
}

const WEEKDAY_NAMES = '日一二三四五六';
/** 週一, 週三… for a day. */
export function weekdayName(key) {
  return `週${WEEKDAY_NAMES[weekdayOf(key)]}`;
}

/** 2026-12-07 → 12/7. */
export function shortDate(key) {
  return key.slice(5).replace(/^0/, '').replace('-0', '/').replace('-', '/');
}

/** 12/7（週一）～12/13（週日）, or 12/3（週三）～12/9（週二）. */
export function weekLabel(first) {
  const last = addDays(first, 6);
  return `${shortDate(first)}（${weekdayName(first)}）～${shortDate(last)}（${weekdayName(last)}）`;
}

/** What to read from the calendars for a week: nine weeks before it, and this week's coming bookings too. */
export function weekRead(monday, today) {
  const from = addDays(monday, -STATS_BACK_DAYS);
  const end = addDays(monday, 7);
  const ahead = addDays(today, STATS_AHEAD_DAYS + 1);
  // The week today is in, whichever day it starts on.
  const until = today >= monday && today < end && ahead > end ? ahead : end;
  return { from, days: dayGap(from, until) };
}

/** The group a leave reason is counted in: 病假, 事假, 出遊, 老師休假, 其他, or 'closed' (颱風, 國定假日: not leave). */
export function leaveKind(reason) {
  const text = String(reason || '');
  if (CLOSED_WORDS.test(text)) return 'closed';
  const known = leaveReason(text);
  return LEAVE_KINDS.includes(known) ? known : '其他';
}

function slotOf(time) {
  const hour = Number(String(time || '').slice(0, 2));
  return hour < 12 ? 0 : hour < 18 ? 1 : 2;
}
export const DAY_SLOTS = ['上午', '下午', '晚上'];

/** The key a booking counts under: its student card when one matches, otherwise the name as written. */
function bookingKeys(bookings, students) {
  const cache = new Map();
  return (bookings || []).map((b) => {
    const tag = `${b.student}|${b.birthday || ''}`;
    if (!cache.has(tag)) cache.set(tag, studentForEvent(students || [], b)?.id || `名:${b.student}`);
    return cache.get(tag);
  });
}

function begun(b, today, now) {
  return b.date < today || (b.date === today && String(b.time || '') <= now);
}

function tally(list, today, now) {
  const people = new Set();
  const classes = new Set();
  const later = new Set();
  const leavePeople = new Set();
  const kinds = Object.fromEntries(LEAVE_KINDS.map((k) => [k, 0]));
  const closed = new Map();
  let attend = 0;
  let leave = 0;
  for (const { b, key } of list) {
    people.add(key);
    if (b.change) {
      const kind = leaveKind(b.change);
      if (kind === 'closed') { closed.set(b.change, (closed.get(b.change) || 0) + 1); continue; }
      kinds[kind] += 1;
      leave += 1;
      leavePeople.add(key);
      continue;
    }
    attend += 1;
    const id = `${b.teacherId || ''}|${b.group || b.id}`;
    (begun(b, today, now) ? classes : later).add(id);
  }
  for (const id of classes) later.delete(id);
  return {
    students: people.size, classes: classes.size, later: later.size,
    leave, leavePeople: leavePeople.size, leaveRate: attend + leave ? Math.round((leave / (attend + leave)) * 100) : 0,
    leaveKinds: kinds, closed: [...closed.entries()].map(([reason, count]) => ({ reason, count })),
  };
}

/**
 * The numbers for one week. `bookings` are the teachers' own bookings as traingeBookings gives them (teacherId,
 * student, date, time, kind, change). 活躍 is everyone booked that week, at class or on leave (第十輪). A student with two
 * teachers counts once in the total and once for each teacher. A 一對二 is one class. The leave rate counts bookings:
 * leave ÷ (classes booked + leave), 颱風 and 國定假日 left out.
 */
export function weekStats({ bookings, students, monday, today, now = '23:59' }) {
  const end = addDays(monday, 7);
  const keys = bookingKeys(bookings, students);
  const inWeek = (bookings || []).map((b, i) => ({ b, key: keys[i] })).filter(({ b }) => b.date >= monday && b.date < end);
  // 預約診 is listed apart (2026-12-11 the user): not in 活躍, 堂數, 請假率 or 人力.
  const week = inWeek.filter(({ b }) => !b.clinic);
  const clinicTally = tally(inWeek.filter(({ b }) => b.clinic), today, now);
  const clinic = { students: clinicTally.students, classes: clinicTally.classes, later: clinicTally.later, leave: clinicTally.leave };
  const total = tally(week, today, now);
  const byTeacher = new Map();
  for (const entry of week) {
    const id = entry.b.teacherId || '';
    if (!byTeacher.has(id)) byTeacher.set(id, []);
    byTeacher.get(id).push(entry);
  }
  const teachers = [...byTeacher.entries()].map(([id, list]) => ({ id, ...tally(list, today, now) }))
    .sort((a, b) => b.students - a.students || b.classes + b.later - (a.classes + a.later));
  // 人力: classes by kind and by time of day, held or still to come; each class once.
  const seen = new Set();
  const byKind = { strength: 0, pilates: 0 };
  const slots = DAY_SLOTS.map(() => [0, 0, 0, 0, 0, 0, 0]);
  for (const { b } of week) {
    if (b.change) continue;
    const id = `${b.teacherId || ''}|${b.group || b.id}`;
    if (seen.has(id)) continue;
    seen.add(id);
    byKind[b.kind === 'pilates' ? 'pilates' : 'strength'] += 1;
    slots[slotOf(b.time)][dayGap(monday, b.date)] += 1;
  }
  return { monday, sunday: addDays(monday, 6), ...total, teachers, byKind, slots, clinic };
}

/**
 * Who needs a word now (the teacher's own students, or everyone for an admin):
 * - fewLeft: 剩 2 堂以內 of their term (2026-12-08 使用者：老師沒確實記錄時也要算得出來). Trainge's own count comes first
 *   (traingeLeft, from segment 3's mails: what Trainge will actually charge). Without it, the app's count (the
 *   teacher's when counted separately) less the classes the calendar shows held after the last one finished in the app.
 *   When both are known and differ, `differs` says so: someone forgot to record, or Trainge charged wrongly. 單堂 aside.
 * - unrecorded: classes the calendar shows held in the last 30 days that were never finished in the app.
 * - longLeave: on leave longer than a month: every booking since the first leave after the last class was leave.
 * - absent: 21 天沒來 (STATUS_RULES.absentDays) and seen within the last 90 days, not on long leave.
 * A class is one the calendar shows begun without leave, or one finished in the app.
 */
export function studentAlerts({ students, sessions, bookings, today, now = '23:59', staffId = '', staff = [], traingeLeft = null }) {
  const keys = bookingKeys(bookings, students);
  const byStudent = new Map();
  (bookings || []).forEach((b, i) => {
    // 預約診 is not part of a term, a leave or an absence (2026-12-11).
    if (b.clinic) return;
    if (!byStudent.has(keys[i])) byStudent.set(keys[i], []);
    byStudent.get(keys[i]).push(b);
  });
  const fewLeft = [];
  const longLeave = [];
  const absent = [];
  const unrecorded = [];
  for (const student of students || []) {
    if (student.deleted || student.archived) continue;
    const history = doneSessions(sessions || [], student.id).filter((s) => !s.clinic);
    const own = byStudent.get(student.id) || [];
    const attended = [...history.map((s) => s.date), ...own.filter((b) => !b.change && begun(b, today, now)).map((b) => b.date)];
    const last = attended.sort().at(-1) || '';
    const next = own.filter((b) => !b.change && !begun(b, today, now)).map((b) => b.date).sort()[0] || '';
    const leaves = own.filter((b) => b.change && leaveKind(b.change) !== 'closed' && b.date > last && b.date <= today)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (leaves.length && dayGap(leaves[0].date, today) >= LONG_LEAVE_DAYS) {
      longLeave.push({ student, since: leaves[0].date, days: dayGap(leaves[0].date, today), reason: leaves.at(-1).change, next });
    } else if (last && dayGap(last, today) >= STATUS_RULES.absentDays && dayGap(last, today) <= ABSENT_LIMIT_DAYS) {
      absent.push({ student, last, days: dayGap(last, today), next });
    }
    // Held by the calendar after the last class finished in the app (a day with a finished class is recorded).
    const recordedDays = new Set(history.map((s) => s.date));
    const lastRecorded = history[0]?.date || '';
    const missed = [...new Map(own.filter((b) => !b.change && begun(b, today, now) && b.date >= lastRecorded && !recordedDays.has(b.date)
      && dayGap(b.date, today) <= RECORD_LOOKBACK_DAYS).map((b) => [`${b.date}|${b.group || b.id}`, b.date])).values()].sort();
    if (missed.length) unrecorded.push({ student, count: missed.length, since: missed[0] });
    const fromTrainge = traingeLeft?.[student.id];
    let estimate = null;
    const counted = countedClasses(history, student, staffId, staff);
    if (counted.length && dayGap(history[0].date, today) <= ABSENT_LIMIT_DAYS) {
      const count = classCountFor(history, student, staffId, staff);
      if (count.size > 1) {
        // The next class is number 1 because the last term just ended: nothing left until they buy again.
        const ended = count.newTerm || (count.no === 1 && !termFor(student, staffId, staff).classStart?.no);
        const appLeft = ended ? 0 : count.size - count.no + 1;
        estimate = { left: Math.max(0, appLeft - missed.length), size: count.size, appLeft };
      }
    }
    if (fromTrainge && fromTrainge.size !== 1) {
      const left = Math.max(0, fromTrainge.left);
      const differs = estimate && estimate.left !== left ? estimate.left : null;
      if (left <= FEW_CLASSES_LEFT) fewLeft.push({ student, left, size: fromTrainge.size || estimate?.size || 0, next, source: 'trainge', unrecorded: missed.length, differs });
    } else if (estimate && estimate.left <= FEW_CLASSES_LEFT) {
      // 'calendar' only when the classes not recorded changed the number.
      fewLeft.push({ student, left: estimate.left, size: estimate.size, next, source: estimate.left < estimate.appLeft ? 'calendar' : 'app', unrecorded: missed.length, differs: null });
    }
  }
  const byName = (a, b) => a.student.name.localeCompare(b.student.name, 'zh-Hant');
  return {
    fewLeft: fewLeft.sort((a, b) => a.left - b.left || byName(a, b)),
    longLeave: longLeave.sort((a, b) => b.days - a.days || byName(a, b)),
    absent: absent.sort((a, b) => b.days - a.days || byName(a, b)),
    unrecorded: unrecorded.sort((a, b) => b.count - a.count || byName(a, b)),
  };
}

/**
 * The active students of the last weeks up to the one shown (2026-12-08, from the 試用版): one point per week, never
 * before STATS_START. The read covers nine weeks before the week shown, so every point is a whole week.
 */
export function weekTrend({ bookings, students, monday, today, now = '23:59', weeks = TREND_WEEKS }) {
  const points = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(monday, -7 * i);
    // Weeks over before 2026/11/2 are left out; the week it falls in is the first.
    if (addDays(start, 6) < STATS_START) continue;
    const stats = weekStats({ bookings, students, monday: start, today, now });
    points.push({ monday: start, students: stats.students, classes: stats.classes + stats.later, leave: stats.leave, leaveRate: stats.leaveRate });
  }
  return points;
}

/**
 * 每位老師的趨勢 (2026-12-14 the user: 全部老師 下方每位老師的統計也要可以看趨勢圖): the same weeks as weekTrend, from
 * each teacher's own bookings, so a week of a teacher's line is that teacher's row in weekStats. Keyed by teacherId.
 */
export function teacherTrends({ bookings, students, monday, today, now = '23:59', weeks = TREND_WEEKS }) {
  const byTeacher = new Map();
  for (const b of bookings || []) {
    const id = b.teacherId || '';
    if (!byTeacher.has(id)) byTeacher.set(id, []);
    byTeacher.get(id).push(b);
  }
  return new Map([...byTeacher].map(([id, list]) => [id, weekTrend({ bookings: list, students, monday, today, now, weeks })]));
}

/**
 * 客戶流入、流出 that the calendars and the app can already tell (2026-12-08). The rest waits for the Trainge mails
 * (初次購課, 已續約) or for 轉介 (團隊內交接, 轉介他人); 續報、流轉 waits for the boss.
 * - returned: came this week after RETURN_DAYS or more away (calendar classes and finished classes in the app).
 *   A student never seen before is not a return.
 * - graduated: archived this week (老師在學生資料按「封存這位學生」).
 */
export function weekFlows({ bookings, students, sessions, monday, today, now = '23:59' }) {
  const end = addDays(monday, 7);
  const keys = bookingKeys(bookings, students);
  const came = new Map();
  (bookings || []).forEach((b, i) => {
    if (b.change || b.clinic || !begun(b, today, now)) return;
    if (!came.has(keys[i])) came.set(keys[i], { name: b.student, dates: [] });
    came.get(keys[i]).dates.push(b.date);
  });
  for (const s of sessions || []) {
    if (s.status !== 'done' || s.deleted || !s.date || s.clinic) continue;
    if (!came.has(s.studentId)) came.set(s.studentId, { name: '', dates: [] });
    came.get(s.studentId).dates.push(s.date);
  }
  const byId = new Map((students || []).map((s) => [s.id, s]));
  const returned = [];
  for (const [key, entry] of came) {
    const dates = [...new Set(entry.dates)].sort();
    const first = dates.find((d) => d >= monday && d < end);
    if (!first) continue;
    const before = dates.filter((d) => d < first).at(-1);
    if (!before || dayGap(before, first) < RETURN_DAYS) continue;
    const student = byId.get(key);
    if (student?.deleted) continue;
    returned.push({ student: student || null, name: student?.name || entry.name, days: dayGap(before, first) });
  }
  const graduated = (students || []).filter((s) => !s.deleted && s.archived && s.archivedAt >= monday && s.archivedAt < end);
  return { returned: returned.sort((a, b) => b.days - a.days), graduated };
}

// ---- Trainge 通知信 (2026-12-09, v67, 課程儀表板第三段) ----
// The cloud reads the Trainge mails into a ledger (orders, booked classes, from a monthly export too); these work out
// what is left, who each Trainge customer is, and what was bought in a week.

/** 票券快到期: within this many days, with at least this many classes still unused (第十三輪表單). */
export const EXPIRE_REMIND_DAYS = 30;
export const EXPIRE_REMIND_LEFT = 3;

/** Tickets belong to one course: its number (02, 05), or the whole name when it has none. */
export function traingeCourseKey(course) {
  const text = String(course || '').trim();
  const m = text.match(/^(\d+)\s*\./);
  return m ? m[1] : text;
}

const ledgerDay = (text) => String(text || '').slice(0, 10);

/**
 * Classes left per Trainge customer and course (2026-12-09). orders: { orderNo, cid, course, count, orderAt, expires,
 * refunded, expired, and from a monthly export: left, asOf }; slots: { cid, course, date, time, state }.
 * A class booked (not cancelled or moved) that has begun used a ticket. Classes go to orders oldest first; for an order
 * a monthly export has seen, what Trainge said then counts for the classes up to that day, and only the classes after
 * are added (the mails may have missed some before). An account with no known purchase is left out.
 * Returns [{ cid, course, name, bought, used, left, over, size, expires, first, last, lastClass }].
 */
export function traingeAccounts({ orders = [], slots = [], today, now = '23:59' }) {
  const accounts = new Map();
  const account = (cid, course) => {
    const key = `${cid}|${traingeCourseKey(course)}`;
    if (!accounts.has(key)) accounts.set(key, { cid, course: traingeCourseKey(course), name: String(course || '').trim(), orders: [], held: [] });
    return accounts.get(key);
  };
  for (const o of orders) if (o?.cid && Number(o.count) > 0) account(o.cid, o.course).orders.push(o);
  for (const s of slots) {
    if (!s?.cid || s.state !== 'booked' || !s.date) continue;
    if (s.date < today || (s.date === today && String(s.time || '') <= now)) account(s.cid, s.course).held.push(s);
  }
  const out = [];
  for (const a of accounts.values()) {
    if (!a.orders.length) continue;
    const list = a.orders.map((o) => {
      const cap = Math.max(0, Number(o.count) - Number(o.refunded || 0) - Number(o.expired || 0));
      const asOf = ledgerDay(o.asOf);
      // What Trainge said at the export: classes used by then.
      const snap = asOf ? Math.max(0, cap - Number(o.left ?? cap)) : 0;
      return { o, at: ledgerDay(o.orderAt), asOf, cap, snap, pre: 0, post: 0 };
    }).sort((x, y) => x.at.localeCompare(y.at) || String(x.o.orderNo).localeCompare(String(y.o.orderNo)));
    const usedOf = (x) => (x.asOf ? Math.max(x.snap, x.pre) + x.post : x.pre + x.post);
    let over = 0;
    const held = a.held.sort((x, y) => x.date.localeCompare(y.date) || String(x.time).localeCompare(String(y.time)));
    for (const s of held) {
      const fits = (x) => usedOf(x) < x.cap;
      const order = list.find((x) => (!x.at || x.at <= s.date) && fits(x)) || list.find(fits);
      if (!order) { over++; continue; }
      if (order.asOf && s.date <= order.asOf) order.pre++;
      else order.post++;
    }
    const lefts = list.map((x) => ({ x, left: Math.max(0, x.cap - usedOf(x)) }));
    const leftAll = lefts.reduce((sum, l) => sum + l.left, 0);
    const open = lefts.filter((l) => l.left > 0 && l.x.o.expires).map((l) => String(l.x.o.expires)).sort();
    const newest = list.at(-1);
    out.push({
      cid: a.cid, course: a.course, name: a.name,
      bought: list.reduce((sum, x) => sum + x.cap, 0),
      used: list.reduce((sum, x) => sum + usedOf(x), 0) + over,
      left: Math.max(0, leftAll - over), over,
      size: Number(newest.o.count) || 0, expires: open[0] || '',
      first: list[0].at, last: newest.at, lastClass: held.at(-1)?.date || '',
    });
  }
  return out;
}

/** A name with marks, notes and honorifics off, to compare a Trainge nickname with a student card. */
function plainName(text) {
  return traingeTeacherWord(text).replace(NAME_NOTES, '').replace(HONORIFICS, '');
}

/**
 * Which student card each Trainge customer is (2026-12-09). A class booked in Trainge with the same teacher, day and
 * time as a class in the teacher's own calendar is the same student; most such classes win (in a 一對二, the name that
 * matches). A customer with none of those is matched by name, when exactly one student has that name.
 * slots: ledger slots (teacher is the word Trainge writes); people: { cid: nickname }; bookings: calendar bookings
 * ({ teacherId, date, time, student }); staff: colleagues ([] before colleagues joined: every teacherId is '').
 * Returns a Map of cid → student id.
 */
export function traingeLinks({ slots = [], people = {}, bookings = [], students = [], staff = [] }) {
  const keys = bookingKeys(bookings, students);
  const byId = new Map((students || []).map((s) => [s.id, s]));
  const at = new Map();
  (bookings || []).forEach((b, i) => {
    if (!byId.has(keys[i])) return;
    const slot = `${b.teacherId || ''}|${b.date}|${b.time}`;
    if (!at.has(slot)) at.set(slot, new Set());
    at.get(slot).add(keys[i]);
  });
  const teamOn = (staff || []).some((p) => !p.disabled);
  const votes = new Map();
  for (const s of slots) {
    if (!s?.cid || !s.date || !s.time || s.state === 'moved') continue;
    const teacherId = teamOn ? traingeTeacherId(s.teacher, staff) : '';
    if (teamOn && !teacherId) continue;
    let found = [...(at.get(`${teacherId}|${s.date}|${s.time}`) || [])];
    if (found.length > 1) found = found.filter((id) => sameTraingeName(people[s.cid], byId.get(id).name));
    if (found.length !== 1) continue;
    if (!votes.has(s.cid)) votes.set(s.cid, new Map());
    const tally = votes.get(s.cid);
    tally.set(found[0], (tally.get(found[0]) || 0) + 1);
  }
  const links = new Map();
  for (const [cid, tally] of votes) {
    const best = [...tally.entries()].sort((x, y) => y[1] - x[1]
      || Number(sameTraingeName(people[cid], byId.get(y[0]).name)) - Number(sameTraingeName(people[cid], byId.get(x[0]).name)));
    links.set(cid, best[0][0]);
  }
  const live = (students || []).filter((s) => !s.deleted);
  for (const [cid, nick] of Object.entries(people || {})) {
    if (links.has(cid) || !plainName(nick)) continue;
    const same = live.filter((s) => plainName(s.name) === plainName(nick));
    if (same.length === 1) links.set(cid, same[0].id);
  }
  return links;
}

/**
 * Trainge's classes left per student card, for 快上完 (studentAlerts' traingeLeft). Only courses in use: bought or
 * taken within the last 90 days; a student with two courses (重訓 and 皮拉提斯) has them added up.
 * Returns { [studentId]: { left, size, expires } }.
 */
export function traingeLeftByStudent(accounts, links, today) {
  const out = {};
  for (const a of accounts || []) {
    const id = links.get(a.cid);
    if (!id) continue;
    const recent = [a.last, a.lastClass].filter(Boolean).sort().at(-1) || '';
    if (!recent || dayGap(recent, today) > ABSENT_LIMIT_DAYS) continue;
    const had = out[id];
    out[id] = had
      ? { left: had.left + a.left, size: Math.max(had.size, a.size), expires: [had.expires, a.expires].filter(Boolean).sort()[0] || '' }
      : { left: a.left, size: a.size, expires: a.expires };
  }
  return out;
}

/**
 * 初次購課 and 已續約 in a week (2026-12-09): orders bought from `from` up to `to` (not included). First when the
 * customer had no earlier order of any course. `paid` adds the amounts when the cloud sent them (managers only).
 * Each entry: { student (or null), name, cid, course, count, paid }.
 */
export function traingePurchases({ orders = [], people = {}, links = new Map(), students = [], from, to }) {
  const byId = new Map((students || []).map((s) => [s.id, s]));
  const order = (x, y) => String(x.orderAt).localeCompare(String(y.orderAt)) || String(x.orderNo).localeCompare(String(y.orderNo));
  // Each customer's very first order; the old classes moved in on 2026-09-16 count as one.
  const firstOf = new Map();
  for (const o of [...orders].filter((x) => x?.cid && ledgerDay(x.orderAt)).sort(order)) if (!firstOf.has(o.cid)) firstOf.set(o.cid, o);
  const first = [];
  const again = [];
  let paid = null;
  for (const o of [...orders].filter(Boolean).sort(order)) {
    const day = ledgerDay(o?.orderAt);
    if (!o?.cid || day < from || day >= to) continue;
    const student = byId.get(links.get(o.cid)) || null;
    if (student?.deleted) continue;
    const entry = { student, name: student?.name || people[o.cid] || '', cid: o.cid, course: o.course || '', count: Number(o.count) || 0, paid: typeof o.paid === 'number' ? o.paid : null };
    (firstOf.get(o.cid) === o ? first : again).push(entry);
    if (entry.paid !== null) paid = (paid || 0) + entry.paid;
  }
  return { first, again, paid };
}

/** 票券快到期: a student card whose tickets end within 30 days with 3 or more unused (第十三輪表單). */
export function expiringTickets({ accounts = [], links = new Map(), students = [], today }) {
  const byId = new Map((students || []).map((s) => [s.id, s]));
  const out = [];
  for (const a of accounts) {
    const student = byId.get(links.get(a.cid));
    if (!student || student.deleted || student.archived || !a.expires || a.left < EXPIRE_REMIND_LEFT) continue;
    const days = dayGap(today, a.expires);
    if (days < 0 || days > EXPIRE_REMIND_DAYS) continue;
    out.push({ student, left: a.left, expires: a.expires, days, course: a.name });
  }
  return out.sort((x, y) => x.days - y.days || y.left - x.left);
}

// ---------------------------------------------------------------------------------------------------------------
// 有氧 (2026-12-14, v81). Two teachers' answers and another therapist's treadmill tool (docs/同事需求回覆.md):
// 暖身期／訓練期／緩和期 each with lines; intervals as work and rest lines; the heart rate shows its zone at once.
// Formulas: 220 − age, heart-rate reserve (Karvonen), ACSM walking and running. Estimates only, said on the page.

export const CARDIO_PHASES = [['warm', '暖身期'], ['main', '訓練期'], ['cool', '緩和期']];
export const CARDIO_MACHINES = { treadmill: '跑步機', bike: '飛輪' };
// Notes tapped on a line (腳酸、膝蓋痛、腰痛 from the treadmill tool; 胸悶、頭暈、說話測試 from the teachers).
export const CARDIO_NOTES = ['腳酸', '腳痛', '膝蓋痛', '腰痛', '胸悶', '頭暈', '很喘'];
// 說話測試 (兩位老師都要): its own three answers, kept per line as row.talk.
export const TALK_TEST = [['full', '可以完整說話'], ['short', '只能說短句'], ['none', '說不出話']];
export function talkText(row) {
  return (TALK_TEST.find(([key]) => key === row?.talk) || [])[1] || '';
}
/** Every heart rate written on a line: the main one and the ones taken again later (每隔幾分鐘記一次). */
export function lineHeartRates(row) {
  return [row?.hr, ...(Array.isArray(row?.hrMore) ? row.hrMore : [])].map((v) => Number(v)).filter((v) => v > 0);
}
/** The blood pressure and oxygen written on a line: 「血壓 132/84・血氧 97%」, with what to mark. */
export function lineReading(row) {
  const sys = Number(row?.sys) || 0, dia = Number(row?.dia) || 0, spo2 = Number(row?.spo2) || 0;
  const bp = sys || dia ? `血壓 ${sys || '—'}/${dia || '—'}` : '';
  return {
    text: [bp, spo2 ? `血氧 ${spo2}%` : ''].filter(Boolean).join('・'),
    high: (sys || dia) ? isBpFlagged(sys, dia) : false,
    lowO2: spo2 > 0 && spo2 < 95,
  };
}
// Effort on the 0–10 scale used everywhere else, or Borg 6–20; each teacher picks (2026-12-14 使用者).
export const RPE_SCALES = { 10: { min: 0, max: 10, label: '0–10' }, 20: { min: 6, max: 20, label: '6–20' } };

const num = (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));

/** Age on a day, from 出生年 and, when written, the 4-digit 生日 (月日). null without a birth year. */
export function ageOn(student, day = dateKey()) {
  const year = num(student?.birthYear);
  if (!year || year < 1900) return null;
  const [y, m, d] = String(day).split('-').map(Number);
  let age = y - year;
  const bd = String(student?.birthday || '');
  if (/^\d{4}$/.test(bd) && (m * 100 + d) < Number(bd)) age -= 1;
  return age > 0 && age < 120 ? age : null;
}
export function maxHr(age) {
  return age ? 220 - age : null;
}
/** Where a heart rate sits in the reserve, in % (not rounded), or null when something is missing. */
export function hrrPercent(hr, rest, max) {
  const h = num(hr), r = num(rest), m = num(max);
  if (!h || !r || !m || m <= r) return null;
  return ((h - r) / (m - r)) * 100;
}
/** The intensity zone of a %HRR (ACSM): 低 30–<40, 中 40–<60, 高 60–<90; below and above marked apart. */
export function hrZone(pct) {
  if (pct === null || pct === undefined) return null;
  if (pct < 30) return { key: 'below', label: '很輕' };
  if (pct < 40) return { key: 'low', label: '低' };
  if (pct < 60) return { key: 'mid', label: '中' };
  if (pct < 90) return { key: 'high', label: '高' };
  return { key: 'over', label: '過高' };
}
/** The heart rate for a % of the reserve, rounded. */
export function targetHr(rest, max, pct) {
  const r = num(rest), m = num(max);
  if (!r || !m || m <= r) return null;
  return Math.round((m - r) * (pct / 100) + r);
}
/** 「低 99–107・中 108–125・高 126–152」 for a student, or '' when the age or the resting rate is missing. */
export function zoneRanges(rest, max) {
  const t = (p) => targetHr(rest, max, p);
  if (!t(30)) return '';
  return `低 ${t(30)}–${t(40) - 1}・中 ${t(40)}–${t(60) - 1}・高 ${t(60)}–${t(90) - 1}`;
}
/** 「120（52%・中）」 for a heart rate, or just the number when the zone cannot be worked out. */
export function hrText(hr, rest, max) {
  const h = num(hr);
  if (!h) return '';
  const pct = hrrPercent(h, rest, max);
  const zone = hrZone(pct);
  return zone ? `${h}（${Math.round(pct)}%・${zone.label}）` : String(h);
}

/** ACSM walking (or running) on a treadmill: METs from km/h and grade %. null for a bike or a missing speed. */
export function cardioMet(row) {
  if (!row || (row.machine || 'treadmill') !== 'treadmill') return null;
  const kph = num(row.speed);
  if (!kph) return null;
  const s = (kph * 1000) / 60;
  const g = (num(row.grade) || 0) / 100;
  const vo2 = row.gait === 'run' ? 0.2 * s + 0.9 * s * g + 3.5 : 0.1 * s + 1.8 * s * g + 3.5;
  return vo2 / 3.5;
}
/** A time in seconds as the teachers say it: 30 秒, 5 分, 2.5 分, 1 分 15 秒. */
export function durText(sec) {
  const s = Math.round(num(sec) || 0);
  if (!s) return '';
  if (s < 60) return `${s} 秒`;
  if (s % 60 === 0) return `${s / 60} 分`;
  if (s % 30 === 0) return `${s / 60} 分`;
  return `${Math.floor(s / 60)} 分 ${s % 60} 秒`;
}
export function cardioRows(cardio) {
  return Array.isArray(cardio?.rows) ? cardio.rows : [];
}
export function hasCardio(session) {
  return cardioRows(session?.cardio).some((r) => num(r.sec) || num(r.speed) || num(r.level) || num(r.hr));
}
/**
 * Totals for the summary line, 過去紀錄 and the PDF: time, distance (treadmill), the time-weighted MET of the
 * treadmill lines, and the lowest and highest heart rate written.
 */
export function cardioSummary(cardio) {
  let sec = 0, km = 0, metSec = 0, metSum = 0;
  const hrs = [];
  const mainHrs = [];
  for (const row of cardioRows(cardio)) {
    const t = num(row.sec) || 0;
    sec += t;
    const kph = num(row.speed);
    if ((row.machine || 'treadmill') === 'treadmill' && kph) km += kph * (t / 3600);
    const met = cardioMet(row);
    if (met && t) { metSec += t; metSum += met * t; }
    hrs.push(...lineHeartRates(row));
    if (row.phase === 'main') mainHrs.push(...lineHeartRates(row));
  }
  // 心跳恢復 (旻蔚): the highest rate of 訓練期 less the rate one minute after stopping.
  const peak = mainHrs.length ? Math.max(...mainHrs) : hrs.length ? Math.max(...hrs) : null;
  const after = num(cardio?.recoveryHr);
  return {
    sec,
    km: Math.round(km * 100) / 100,
    met: metSec ? metSum / metSec : null,
    hrMin: hrs.length ? Math.min(...hrs) : null,
    hrMax: hrs.length ? Math.max(...hrs) : null,
    hrAvg: hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null,
    recovery: peak && after ? peak - after : null,
  };
}
/** 「總共 25 分・1.9 km・平均 4.8 MET・心跳 98–132」. */
export function cardioSummaryText(cardio) {
  const s = cardioSummary(cardio);
  return [
    s.sec && `總共 ${durText(s.sec)}`,
    s.km && `${s.km} km`,
    s.met && `平均 ${s.met.toFixed(1)} MET`,
    s.hrAvg && (s.hrMin === s.hrMax ? `心跳 ${s.hrMax}` : `平均心跳 ${s.hrAvg}・最高 ${s.hrMax}`),
    s.recovery !== null && `1 分鐘心跳恢復 ${s.recovery}`,
  ].filter(Boolean).join('・');
}
/** The short value under the 有氧 button: 「25 分・1.9 km」. */
export function cardioShort(cardio) {
  const s = cardioSummary(cardio);
  return [s.sec && durText(s.sec), s.km && `${s.km} km`].filter(Boolean).join('・');
}
export function rpeScale(cardio) {
  return Number(cardio?.scale) === 20 ? 20 : 10;
}
/** One line in words for 過去紀錄 and the PDF. */
export function cardioRowText(row, { rest = null, max = null, scale = 10 } = {}) {
  const bike = (row.machine || 'treadmill') === 'bike';
  const met = cardioMet(row);
  const bits = [
    row.work === 'W' ? '運動' : row.work === 'R' ? '休息' : '',
    bike ? (num(row.level) !== null ? `阻力 ${row.level}` : '') : num(row.speed) !== null ? `${row.gait === 'run' ? '跑' : '走'} ${row.speed} km/h` : '',
    bike ? (num(row.rpm) ? `${row.rpm} RPM` : '') : num(row.grade) ? `坡度 ${row.grade}%` : '',
    durText(row.sec),
    met ? `${met.toFixed(2)} MET` : '',
    num(row.hr) ? `心跳 ${hrText(row.hr, rest, max)}` : '',
    (row.hrMore || []).filter((v) => num(v)).length ? `再量 ${(row.hrMore || []).filter((v) => num(v)).join('、')}` : '',
    lineReading(row).text,
    talkText(row),
    num(row.rpe) !== null ? `RPE ${row.rpe}${scale === 20 ? '／20' : ''}` : '',
    [...(row.notes || []), String(row.text || '').trim()].filter(Boolean).join('、'),
  ];
  return bits.filter(Boolean).join('・');
}
/** What was planned (copied from last time) and is now different, in words: 「原本 5 km/h・10 分」, or ''. */
export function cardioPlanText(row) {
  const plan = row?.plan;
  if (!plan) return '';
  const bike = (row.machine || 'treadmill') === 'bike';
  const fields = bike ? [['level', (v) => `阻力 ${v}`], ['rpm', (v) => `${v} RPM`], ['sec', durText]]
    : [['speed', (v) => `${v} km/h`], ['grade', (v) => `坡度 ${v}%`], ['sec', durText]];
  const changed = fields.filter(([k]) => num(plan[k]) !== null && num(plan[k]) !== num(row[k]));
  return changed.length ? `原本 ${changed.map(([k, f]) => f(plan[k])).join('・')}` : '';
}

const CARDIO_START = {
  warm: { speed: 4, grade: 0, sec: 300 },
  main: { speed: 5, grade: 3, sec: 600 },
  cool: { speed: 3.5, grade: 0, sec: 300 },
};
/** A new line in a phase: the phase's last line again (without what the body said), or a usual start. */
export function newCardioRow(cardio, phase, machine = 'treadmill') {
  const same = cardioRows(cardio).filter((r) => r.phase === phase && (r.machine || 'treadmill') === machine && !r.work);
  const last = same[same.length - 1];
  const gait = [...cardioRows(cardio)].reverse().find((r) => r.gait)?.gait || 'walk';
  const base = last ? { speed: last.speed, grade: last.grade, level: last.level, rpm: last.rpm, sec: last.sec, gait: last.gait }
    : machine === 'bike' ? { level: 3, rpm: 60, sec: CARDIO_START[phase].sec } : { ...CARDIO_START[phase], gait };
  return { id: newId('c'), phase, machine, ...base, hr: null, rpe: null, notes: [], text: '' };
}
/** 運動 30 秒＋休息 60 秒 × 8 回合 in one go: work and rest lines one after the other in 訓練期. */
/**
 * Minutes or seconds in a 有氧 line's time box (2026-12-16, a teacher asked for minutes).
 * The line keeps `sec` either way; `secUnit` is only how the box shows it. The teacher's own pick wins;
 * otherwise plain lines are minutes and interval lines are minutes from a whole or half minute up (60, 90 秒),
 * seconds below that (30 秒) so a number like 0.8 分 never shows.
 */
export function cardioTimeUnit(row) {
  if (row?.secUnit === 'min' || row?.secUnit === 'sec') return row.secUnit;
  if (!row?.work) return 'min';
  const s = num(row.sec) || 0;
  return s >= 60 && s % 30 === 0 ? 'min' : 'sec';
}

export function intervalRows({ workSec, restSec, rounds, workSpeed, restSpeed, grade = 0, gait = 'walk', machine = 'treadmill', workLevel = null, restLevel = null }) {
  const n = Math.max(1, Math.min(30, Math.round(num(rounds) || 1)));
  const rows = [];
  for (let i = 0; i < n; i++) {
    const common = { phase: 'main', machine, grade: num(grade) || 0, gait, hr: null, rpe: null, notes: [], text: '' };
    rows.push({ id: newId('c'), ...common, work: 'W', sec: num(workSec) || 30, speed: num(workSpeed), level: num(workLevel), round: i + 1 });
    if (num(restSec)) rows.push({ id: newId('c'), ...common, work: 'R', sec: num(restSec), speed: num(restSpeed), level: num(restLevel), round: i + 1 });
  }
  return rows;
}
/** Last time's lines as today's plan (帶入上次): what was done becomes `plan`, the body's answers are left blank. */
export function copyCardio(last) {
  return {
    scale: rpeScale(last),
    rows: cardioRows(last).map((r) => {
      const { hr, rpe, notes, text, plan, hrMore, sys, dia, spo2, talk, ...kept } = r;
      return { ...kept, id: newId('c'), hr: null, rpe: null, notes: [], text: '',
        plan: { speed: r.speed ?? null, grade: r.grade ?? null, sec: r.sec ?? null, level: r.level ?? null, rpm: r.rpm ?? null } };
    }),
  };
}

// 用藥 (2026-12-14 使用者: 乙型阻斷劑和常見心臟、血壓用藥都要提醒，也要提醒量血壓). Claude's list, sent to the
// colleagues to confirm (docs/用藥提醒確認表單.html); written in Chinese or English, generic or brand, any case.
export const HR_LOWERING_MEDS = ['乙型阻斷劑', 'β阻斷劑', 'beta阻斷劑', 'bisoprolol', 'concor', 'carvedilol', 'dilatrend',
  'metoprolol', 'betaloc', 'atenolol', 'tenormin', 'propranolol', 'inderal', 'nebivolol', 'nebilet', 'labetalol',
  'diltiazem', 'herbesser', 'verapamil', 'isoptin', 'ivabradine', 'coralan', 'digoxin', 'lanoxin', 'amiodarone', 'cordarone'];
export const BP_MEDS = ['降血壓', '血壓藥', '利尿劑', '硝化甘油', 'amlodipine', 'norvasc', 'nifedipine', 'adalat',
  'losartan', 'cozaar', 'valsartan', 'diovan', 'olmesartan', 'telmisartan', 'micardis', 'irbesartan', 'enalapril',
  'ramipril', 'captopril', 'furosemide', 'lasix', 'hydrochlorothiazide', 'spironolactone', 'doxazosin', 'terazosin',
  'isosorbide', 'nitroglycerin'];
// Tapped in 學生資料 (brand names seen most in Taiwan, then the plain words for when the name is not known).
export const COMMON_MEDS = ['Concor', 'Dilatrend', 'Betaloc', 'Inderal', 'Herbesser', 'Norvasc', 'Adalat', 'Cozaar',
  'Diovan', 'Micardis', 'Lasix', '降血壓藥', '心臟藥', '降血糖藥'];
/** The medicines written that lower the heart rate, and the other blood-pressure and heart medicines. */
export function medsFlags(text) {
  const lower = String(text || '').toLowerCase().replace(/\s+/g, '');
  if (!lower || noneWritten(text)) return { slows: [], bp: [] };
  const found = (list) => list.filter((m) => lower.includes(m.toLowerCase().replace(/\s+/g, '')));
  const slows = found(HR_LOWERING_MEDS);
  // 心臟藥 alone could be either: blood pressure is reminded, the heart-rate note stays off.
  const bp = [...found(BP_MEDS), ...(lower.includes('心臟藥') ? ['心臟藥'] : [])];
  return { slows, bp };
}
export function medsText(student) {
  const text = String(student?.meds || '').trim();
  return text && !noneWritten(text) ? text : '';
}

/** 有氧 for 過去紀錄: the totals, then each phase's lines in words. */
export function cardioLines(cardio) {
  if (!cardioRows(cardio).some((r) => num(r.sec) || num(r.speed) || num(r.level) || num(r.hr))) return [];
  const opts = { rest: num(cardio.restHr), max: maxHr(num(cardio.age)), scale: rpeScale(cardio) };
  const lines = [`有氧：${cardioSummaryText(cardio)}`];
  for (const [phase, title] of CARDIO_PHASES) {
    const rows = cardioRows(cardio).filter((r) => r.phase === phase);
    if (!rows.length) continue;
    lines.push(`${title}：${rows.map((r) => {
      const plan = cardioPlanText(r);
      return `${CARDIO_MACHINES[r.machine || 'treadmill']} ${cardioRowText(r, opts)}${plan ? `（${plan}）` : ''}`;
    }).join('；')}`);
  }
  return lines;
}

/** 有氧 per class for 總覽 (v82, both teachers wanted to see the change): total minutes, km, average MET and heart rate. */
export function cardioSeries(history) {
  return [...(history || [])]
    .filter((s) => s && s.status === 'done' && hasCardio(s))
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .map((s) => {
      const t = cardioSummary(s.cardio);
      return { date: s.date, min: Math.round((t.sec / 60) * 10) / 10, km: t.km ? Math.round(t.km * 100) / 100 : 0, met: t.met ? Math.round(t.met * 10) / 10 : 0, hr: t.hrAvg || 0 };
    });
}
