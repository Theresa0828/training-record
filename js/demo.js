// Made-up students for trying the app before connecting Google. Never sent to Drive.
import * as store from './store.js';
import { dateKey, makeRow, setPainMap } from './core.js';

const DEMO_PILATES = [
  { id: 'demo_ex_1', name: 'Footwork', group: 'Reformer', kind: 'pilates', tags: { region: '下肢', posture: '仰躺', stability: ['軀幹中立', '下肢'], mobility: ['髖', '膝'], focus: [], level: 1, muscles: ['股四頭肌', '臀肌'], family: '腳踩踏' } },
  { id: 'demo_ex_2', name: 'Hundred', group: 'Reformer', kind: 'pilates', tags: { region: '核心', posture: '仰躺', stability: ['軀幹屈曲', '肩胛'], mobility: ['髖'], focus: ['協調'], level: 2, muscles: ['腹肌'], family: '捲腹' } },
  { id: 'demo_ex_3', name: 'Elephant', group: 'Reformer', kind: 'pilates', tags: { region: '全身', posture: '站姿', stability: ['軀幹中立', '肩胛'], mobility: ['骨盆'], focus: [], level: 1, muscles: ['腹肌', '腿後肌'], family: '推拉車台' } },
  { id: 'demo_ex_4', name: 'Swan', group: 'Arc Barrel', kind: 'pilates', tags: { region: '脊椎', posture: '俯趴', stability: ['軀幹伸展', '肩胛'], mobility: ['脊椎伸展', '肩'], focus: [], level: 2, muscles: ['背伸肌'], family: '伸展脊椎' } },
];

function strength(name) {
  return store.all('exercises').find((e) => e.name === name);
}

function dayOffset(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

function doneRow(exercise, weight, reps, sets = 3) {
  const row = makeRow(exercise, sets, { weight, reps });
  row.sets.forEach((set) => { set.done = true; });
  row.rpe = 7;
  return row;
}

function session(id, studentId, date, kind, rows, extra = {}) {
  return {
    id, studentId, date, kind, rows, demo: true, status: 'done', finishedAt: `${date}T12:00`, updatedAt: 1,
    bpSys: 118, bpDia: 76, hr: 72, flags: {}, tags: [], note: '', coachSigned: true, studentSignature: null, ...extra,
  };
}

export function loadDemo() {
  // Kept only so the sample class can show its exercise names; the library hides them (store.isSamplePilates).
  // One already linked to a handout exercise is the teacher's now, so it is left alone.
  for (const exercise of DEMO_PILATES) {
    if (store.get('exercises', exercise.id)?.handoutId) continue;
    store.saveFromSync('exercises', { ...exercise, demo: true, updatedAt: 1 });
  }

  store.saveFromSync('students', {
    id: 'demo_s1', name: '示範學員 A', aliases: [], demo: true, updatedAt: 1,
    goal: '能無痛爬樓梯、增加下肢肌力', contraindications: '左膝半月板術後，避免深屈膝超過 90 度',
    nextNotes: '上次分腿蹲時左膝內夾，先用輕重量確認',
    bodyComp: [
      { date: dayOffset(-100), weight: 63.4, fat: 28.2, muscle: 23.1 },
      { date: dayOffset(-10), weight: 62.6, fat: 26.9, muscle: 23.8 },
    ],
    assessments: [
      {
        id: 'demo_as1', date: dayOffset(-35), createdAt: 1, summary: '下蹲時左膝會往內倒、骨盆往前翻，所以爬樓梯膝蓋容易痛。先練臀部出力和核心穩定。',
        problems: [
          { id: 'demo_pb1', text: '深蹲膝內夾', parts: ['左膝'], status: 'open' },
          { id: 'demo_pb2', text: '骨盆前傾', parts: ['骨盆', '下背'], status: 'open' },
          { id: 'demo_pb3', text: '踝背屈不足', parts: ['左踝'], status: 'open' },
        ],
      },
      {
        id: 'demo_as2', date: dayOffset(-5), createdAt: 2, summary: '左膝往內倒比上次少，腳踝也比較能彎。接下來加單腳的練習，讓兩邊一樣穩。',
        problems: [
          { id: 'demo_pb1', text: '深蹲膝內夾', parts: ['左膝'], status: 'better', carried: true },
          { id: 'demo_pb2', text: '骨盆前傾', parts: ['骨盆', '下背'], status: 'open', carried: true },
          { id: 'demo_pb3', text: '踝背屈不足', parts: ['左踝'], status: 'solved', carried: true },
          { id: 'demo_pb4', text: '單腳站骨盆下沉', parts: [], status: 'open' },
        ],
      },
    ],
  });
  store.saveFromSync('students', {
    id: 'demo_s2', name: '示範學員 B', aliases: [], demo: true, updatedAt: 1,
    goal: '改善久坐下背緊繃', contraindications: '腰椎第四、五節椎間盤突出，避免負重屈曲',
    nextNotes: 'Elephant 時留意是否腰代償',
  });
  store.saveFromSync('students', { id: 'demo_s3', name: '示範學員 C', aliases: [], demo: true, updatedAt: 1, goal: '', contraindications: '', nextNotes: '' });

  const squat = strength('高腳杯深蹲');
  const row1 = strength('坐姿划船');
  const split = strength('分腿蹲');
  const press = strength('肩推');
  const makeStrength = (w1, w2, painScore) => {
    const fallback = { id: 'demo_ex_s', name: '深蹲', kind: 'strength' };
    const rows = [doneRow(squat || fallback, w1, 10), doneRow(row1 || fallback, w2, 12), doneRow(split || fallback, 8, 8), doneRow(press || fallback, 6, 10)];
    rows[0].equipment = '壺鈴';
    rows[2].equipment = '啞鈴';
    rows[3].equipment = '啞鈴';
    if (painScore) {
      setPainMap(rows[2], { 左膝: painScore });
      rows[2].painNote = '下蹲到底時才痛';
      rows[2].tags = ['膝代償'];
      rows[2].sets[2].done = false;
    }
    return rows;
  };
  store.saveFromSync('sessions', session('demo_a3', 'demo_s1', dayOffset(-35), 'strength', makeStrength(12, 25), { classNo: 2, packageSize: 12 }));
  store.saveFromSync('sessions', session('demo_a4', 'demo_s1', dayOffset(-28), 'strength', makeStrength(14, 27.5), { classNo: 3, packageSize: 12 }));
  store.saveFromSync('sessions', session('demo_a5', 'demo_s1', dayOffset(-21), 'strength', makeStrength(14, 30), { classNo: 4, packageSize: 12 }));
  store.saveFromSync('sessions', session('demo_a1', 'demo_s1', dayOffset(-14), 'strength', makeStrength(16, 30), { classNo: 5, packageSize: 12 }));
  store.saveFromSync('sessions', session('demo_a2', 'demo_s1', dayOffset(-7), 'strength', makeStrength(16, 30, 3), { bpSys: 124, bpDia: 82, flags: { sleep: true }, classNo: 6, packageSize: 12 }));

  const pilatesRow = (exercise, spring, reps) => {
    const row = makeRow(exercise, 2, { spring, reps });
    row.sets.forEach((set) => { set.done = true; });
    row.quality = 4;
    row.assist = '少';
    return row;
  };
  store.saveFromSync('sessions', session('demo_b1', 'demo_s2', dayOffset(-5), 'pilates', [
    pilatesRow(DEMO_PILATES[0], '2r1b', 10), pilatesRow(DEMO_PILATES[1], '1r1b', 10),
    pilatesRow(DEMO_PILATES[2], '1r1y', 8), pilatesRow(DEMO_PILATES[3], '', 6),
  ], { classNo: 23, packageSize: 24 }));

  // A 1:2 class (2026-11-24): the same exercises, each with their own weights. D came once while E was on 病假,
  // so the pair's next class carries on from D's count.
  store.saveFromSync('students', { id: 'demo_s4', name: '示範學員 D', aliases: [], demo: true, updatedAt: 1, goal: '和家人一起練，維持肌力', contraindications: '', nextNotes: '' });
  store.saveFromSync('students', { id: 'demo_s5', name: '示範學員 E', aliases: [], demo: true, updatedAt: 1, goal: '改善肩頸緊繃', contraindications: '右肩夾擠，避免過頭推', nextNotes: '' });
  const pairRows = (w1, w2) => {
    const fallback = { id: 'demo_ex_s', name: '深蹲', kind: 'strength' };
    const rows = [doneRow(squat || fallback, w1, 10), doneRow(row1 || fallback, w2, 12)];
    rows[0].equipment = '壺鈴';
    return rows;
  };
  store.saveFromSync('sessions', session('demo_p1', 'demo_s4', dayOffset(-14), 'strength', pairRows(14, 27.5), { classNo: 2, packageSize: 12, pairWith: 'demo_s5' }));
  store.saveFromSync('sessions', session('demo_p2', 'demo_s5', dayOffset(-14), 'strength', pairRows(6, 12.5), { classNo: 2, packageSize: 12, pairWith: 'demo_s4' }));
  store.saveFromSync('sessions', session('demo_p3', 'demo_s4', dayOffset(-7), 'strength', pairRows(16, 30), { classNo: 3, packageSize: 12 }));
  // 預約診 (2026-12-11): a student from the clinic calendar, recorded like a class but with no number and no Trainge.
  store.saveFromSync('students', { id: 'demo_s7', name: '示範學員 H', aliases: [], demo: true, updatedAt: 1, goal: '術後回到日常走路', contraindications: '', nextNotes: '' });
  store.saveFromSync('sessions', session('demo_c1', 'demo_s7', dayOffset(-7), 'strength', makeStrength(10, 8), { clinic: true }));

  const today = dayOffset(0);
  store.replaceEvents([
    { id: 'demo_e1', date: today, time: '10:00', student: '示範學員 A', kind: 'strength', demo: true },
    { id: 'demo_e2', date: today, time: '11:00', student: '示範學員 B', kind: 'pilates', demo: true },
    { id: 'demo_e3', date: today, time: '14:00', student: '示範學員 C', kind: 'strength', demo: true },
    { id: 'demo_e4', date: dayOffset(2), time: '10:00', student: '示範學員 A', kind: 'strength', demo: true },
    { id: 'demo_e5#1', group: 'demo_e5', date: today, time: '15:00', student: '示範學員 D', kind: 'strength', demo: true },
    { id: 'demo_e5#2', group: 'demo_e5', date: today, time: '15:00', student: '示範學員 E', kind: 'strength', demo: true },
    { id: 'demo_e6', date: today, time: '16:00', student: '示範學員 F', kind: 'pilates', change: '病假', demo: true },
    { id: 'demo_e7#1', group: 'demo_e7', date: dayOffset(3), time: '15:00', student: '示範學員 D', kind: 'strength', demo: true },
    { id: 'demo_e7#2', group: 'demo_e7', date: dayOffset(3), time: '15:00', student: '示範學員 E', kind: 'strength', demo: true },
    { id: 'demo_e8', date: today, time: '17:00', student: '示範學員 H', kind: 'strength', clinic: true, demo: true },
  ]);
  store.setMeta('demoLoaded', true);
}

export function clearDemo() {
  // Photos taken while trying the app on a sample student go with that student, before they could ever upload.
  for (const photo of store.allIncludingDeleted('photos')) {
    if (store.get('students', photo.studentId)?.demo) {
      store.removeLocal('photos', photo.id);
      store.removePhotoBlob(photo.id).catch(() => {});
    }
  }
  for (const collection of ['students', 'exercises', 'sessions', 'plans', 'events']) {
    for (const record of store.all(collection)) {
      // A sample exercise linked to a handout is part of the handout library now: keep it.
      if (record.demo && !(collection === 'exercises' && record.handoutId)) store.removeLocal(collection, record.id);
    }
  }
  store.setMeta('demoLoaded', false);
}
