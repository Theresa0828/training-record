import { h, button, holdButton, tabBar, openSheet, toast, refreshView } from './dom.js';
import * as store from './store.js';
import {
  newId, APPARATUS, BODY_GROUPS, exerciseGroups, withGroups, usageCounts, searchExercises, commonExercises, swapOptions, learnAlternative,
  PILATES_REGIONS, PILATES_POSTURES, PILATES_FOCUS, PILATES_STABILITY, PILATES_MOBILITY, PILATES_LIST_KEYS, PILATES_LEVELS, cleanPilatesTags, pilatesTagText, filterPilates, pilatesSteps,
  STRENGTH_PATTERNS, PLANE_PATTERNS, STRENGTH_PLANES, STRENGTH_SIDES, MUSCLES, cleanStrengthTags, strengthTagText, filterStrength,
  sameNameExercise, similarExercises, NAME_LANGS,
} from './core.js';
import { handoutSheet, importHandoutSheet } from './handout.js';
import { me as signedIn, team } from './team.js';
import { shownName, nameLang, setNameLang } from './names.js';

/*
 * The shared library (2026-11-27): once colleagues sign in, an exercise someone else made says whose it is, and
 * 同事的動作 lists the colleagues' exercises to pick and import. Before colleagues none of this shows.
 */
function staffName(id) {
  return team().find((p) => p.id === id)?.name || '同事';
}

/** '王老師的' for an exercise a colleague made, '' for one's own, built-in and handout ones (and before colleagues). */
function makerText(exercise) {
  const who = signedIn();
  if (!who) return '';
  const { owner } = store.exerciseMaker(exercise.id);
  return owner && owner !== who.id ? `${staffName(owner)}的` : '';
}

function hasColleagues() {
  const who = signedIn();
  return !!who && team().some((p) => p.id !== who.id);
}

function byKind(kind) {
  return store.all('exercises')
    .filter((e) => e.kind === kind)
    .sort((a, b) => (a.group || '').localeCompare(b.group || '', 'zh-Hant')
      // Handout exercises keep the book's order; anything added by hand follows, by name.
      || (a.order ?? Infinity) - (b.order ?? Infinity) || 0
      || a.name.localeCompare(b.name, 'zh-Hant'));
}

function groupsOf(items, kind) {
  const seen = new Set(kind === 'strength' ? BODY_GROUPS : []);
  for (const item of items) for (const group of kind === 'strength' ? exerciseGroups(item) : [item.group || '其他']) seen.add(group);
  if (kind === 'pilates') for (const apparatus of APPARATUS) seen.add(apparatus);
  return [...seen];
}

/** A name with its classification underneath, so similar Pilates names can be told apart. */
function exerciseLabel(exercise, prefix = '', { maker = true } = {}) {
  // The apparatus comes first, because the same name exists on several (Beats on Reformer and on Chair).
  const kindTags = exercise.kind === 'pilates' ? [exercise.group, pilatesTagText(exercise.tags)].filter(Boolean).join('・') : strengthTagText(exercise.tags) || '未分類';
  // Whose it is, so two exercises of the same name (one's own and an imported one) can be told apart.
  const whose = maker && makerText(exercise);
  return [h('span', { class: 'pick-name' }, `${prefix}${shownName(exercise)}`),
    h('small', { class: 'pick-tags' }, kindTags, whose && h('span', { class: 'pick-maker' }, `・${whose}`))];
}

// How the Pilates filters are laid out, so the right chip is found in a second (docs/設計規範.md B-15):
// short fields share a row, chips sit in body order in small groups, and a repeated word such as
// 軀幹 is written once in front of its choices. A value missing from this layout still shows, at the end.
const FILTER_LAYOUT = [
  [{ key: 'apparatus', label: '器材' }, { key: 'level', label: '程度', groups: [PILATES_LEVELS] }],
  [{ key: 'region', label: '部位', groups: [['肩臂', '脊椎', '核心', '下肢', '全身']] }, { key: 'focus', label: '重點', groups: [PILATES_FOCUS] }],
  [{ key: 'posture', label: '姿勢', groups: [['仰躺', '俯趴', '側躺'], ['坐姿', '跪姿', '四足'], ['平板', '站姿', '弓箭步']] }],
  [{ key: 'stability', label: '穩定', all: PILATES_STABILITY, groups: [{ prefix: '軀幹', values: ['軀幹中立', '軀幹屈曲', '軀幹伸展', '軀幹旋轉', '軀幹側彎'] }, ['肩胛', '手臂'], ['骨盆', '下肢']] }],
  [{ key: 'mobility', label: '活動度', all: PILATES_MOBILITY, groups: [{ prefix: '脊椎', values: ['脊椎屈曲', '脊椎伸展', '脊椎旋轉', '脊椎側彎'] }, ['脊椎'], ['肩胛', '肩', '肘'], ['骨盆', '髖', '膝', '踝']] }],
];

function emptyFilters() {
  return { region: '', posture: '', stability: '', mobility: '', focus: '', level: '', apparatus: '' };
}

// Strength filters (2026-11-24): 部位, then 類別 with 方向 beside it once a push or pull is chosen, then 單雙側.
function strengthLayout(filters) {
  return [
    [{ key: 'part', label: '部位', groups: [BODY_GROUPS] }],
    [{ key: 'pattern', label: '類別', groups: [STRENGTH_PATTERNS.slice(0, 4), STRENGTH_PATTERNS.slice(4)] },
      ...(PLANE_PATTERNS.includes(filters.pattern) ? [{ key: 'plane', label: '方向', groups: [STRENGTH_PLANES] }] : [])],
    [{ key: 'side', label: '單雙側', groups: [STRENGTH_SIDES] }],
  ];
}

function emptyStrengthFilters() {
  return { part: '', pattern: '', plane: '', side: '' };
}

function strengthHas(items, key, value) {
  if (key === 'part') return items.some((e) => exerciseGroups(e).includes(value));
  if (key === 'pattern') return items.some((e) => (e.tags?.patterns || []).includes(value));
  return items.some((e) => e.tags?.[key] === value);
}

/**
 * Rows of filters for Pilates: 部位, 姿勢, 穩定, 活動度, 重點, 程度 and, once there is more than one, 器材.
 * One tap per row narrows the list, so a suitable exercise is a few taps away. Only values in use are offered.
 */
function pilatesFinder(items, filters, onChange, renderList) {
  return finder('pilates', items, filters, onChange, renderList);
}

function finder(kind, items, filters, onChange, renderList) {
  const strength = kind === 'strength';
  const has = strength
    ? (key, value) => strengthHas(items, key, value)
    : (key, value) => items.some((e) => (PILATES_LIST_KEYS.includes(key) ? (e.tags?.[key] || []).includes(value) : e.tags?.[key] === value));
  const valueOf = (key, label) => (key === 'level' ? PILATES_LEVELS.indexOf(label) + 1 : label);
  const apparatus = [...new Set(items.map((e) => e.group).filter(Boolean))].sort();
  const chip = (key, value, text = value, cls = 'chip-btn') => {
    const wanted = valueOf(key, value);
    return button(text, () => {
      filters[key] = filters[key] === wanted ? '' : wanted;
      // A direction only means something for a push or pull.
      if (key === 'pattern' && !PLANE_PATTERNS.includes(filters.pattern)) filters.plane = '';
      onChange();
    }, cls,
      { 'aria-pressed': filters[key] === wanted ? 'true' : 'false', 'aria-label': value });
  };
  // Each field: its groups with only the values some exercise has; empty groups and fields drop out.
  const field = ({ key, label, groups, all }) => {
    if (key === 'apparatus') groups = apparatus.length > 1 ? [apparatus] : [];
    const placed = new Set(groups.flatMap((g) => (Array.isArray(g) ? g : g.values)));
    const extra = (all || []).filter((value) => !placed.has(value));
    const kept = [...groups, ...(extra.length ? [extra] : [])]
      .map((g) => (Array.isArray(g) ? { values: g } : g))
      .map((g) => ({ ...g, values: g.values.filter((value) => key === 'apparatus' || has(key, valueOf(key, value))) }))
      .filter((g) => g.values.length);
    if (!kept.length) return null;
    return h('div', { class: 'finder-field', role: 'group', 'aria-label': label },
      h('span', { class: 'finder-label' }, label),
      h('div', { class: 'finder-chips' }, kept.map((g) => (g.prefix
        ? h('span', { class: 'chip-seg' }, h('span', { class: 'chip-seg-name', 'aria-hidden': 'true' }, g.prefix),
          g.values.map((value) => chip(key, value, value.slice(g.prefix.length), 'chip-btn seg-btn')))
        : h('span', { class: 'chip-group' }, g.values.map((value) => chip(key, value)))))));
  };
  const rows = (strength ? strengthLayout(filters) : FILTER_LAYOUT).map((fields) => fields.map(field).filter(Boolean)).filter((fields) => fields.length);
  const active = Object.values(filters).some(Boolean);
  const matches = strength ? filterStrength(items, filters) : filterPilates(items, filters);
  return h('section', { class: 'finder' },
    rows.map((fields) => h('div', { class: 'finder-row' }, fields)),
    active && h('div', { class: 'row-between finder-count' },
      h('strong', {}, `符合 ${matches.length} 個`),
      button('清除條件', () => { Object.assign(filters, strength ? emptyStrengthFilters() : emptyFilters()); onChange(); }, 'ghost')),
    active && (matches.length ? renderList(matches) : h('p', { class: 'muted' }, '沒有符合的動作，少選一個條件試試。')));
}

/** Adds one exercise without leaving the class or the plan. Same rows as editing (docs/設計規範.md B-23). */
function addExerciseSheet(kind, name, group, onAdded) {
  openSheet('新增動作', (close) => {
    const strength = kind === 'strength';
    const names = nameFields(kind, name || '');
    const parts = strength ? groupPicker(group && group !== '其他' ? [group] : []) : null;
    const apparatus = strength ? null : apparatusPicker(group);
    const tags = strength ? strengthTagEditor(null) : tagEditor({});
    names.inputs.forEach((box) => box.addEventListener('input', drawSimilar));
    // 動作庫已經有相似的 (2026-12-14 the user: teachers kept adding exercises already there): shown while typing, with
    // 用這個, so the one in the library is picked instead of a copy. A colleague's not imported yet comes in with it.
    const similar = h('div', { class: 'similar-box', 'aria-live': 'polite' });
    function drawSimilar() {
      const mine = byKind(kind);
      const theirs = store.colleagueExerciseList().filter((e) => e.kind === kind);
      const pool = [...mine, ...theirs];
      // The house library first, then other teachers' (2026-12-14), so the same movement keeps one name.
      const rank = (exercise) => (store.isHouseExercise(exercise.id) ? 0 : 1);
      const found = [...new Set(names.typed().flatMap((text) => similarExercises(text, pool, 6, rank)))]
        .sort((a, b) => rank(a) - rank(b)).slice(0, 3);
      similar.hidden = !found.length;
      // One main button at a time (設計規範): 用這個 while something similar is there, 加入 otherwise.
      addButton?.classList.toggle('primary', !found.length);
      if (addButton) addButton.textContent = found.length ? '還是要新增' : '加入';
      similar.replaceChildren(...(found.length ? [
        h('p', { class: 'similar-title' }, '動作庫已經有相似的，直接用就好：'),
        h('div', { class: 'similar-list' }, found.map((exercise) => h('div', { class: 'similar-item' },
          h('span', { class: 'similar-name' }, exerciseLabel(exercise)),
          button('用這個', () => {
            if (exercise.deleted || !mine.includes(exercise)) store.save('exercises', { ...exercise, deleted: false });
            close();
            onAdded(store.get('exercises', exercise.id) || exercise);
          }, 'primary')))),
      ] : []));
    }
    let addButton = null;
    const view = h('div', { class: 'stack' },
      names.el,
      similar,
      tagHint(kind),
      (parts || apparatus).el,
      tags.el,
      addButton = button('加入', () => {
        const { name: clean, altName } = names.values();
        if (!clean) { toast('中文或英文名稱至少填一個'); return; }
        const same = byKind(kind).find((item) => item.name === clean || (altName && item.name === altName));
        const value = tags.value();
        const fresh = { id: newId('ex'), name: clean, kind, group: apparatus ? apparatus.value() : group || '其他', ...(altName ? { altName } : {}), ...(value ? { tags: value, tagsEdited: true } : {}) };
        const exercise = same || (parts ? withGroups(fresh, parts.value()) : fresh);
        if (!same) store.save('exercises', exercise);
        close();
        onAdded(exercise);
      }, 'big primary pinned'));
    drawSimilar();
    return view;
  });
}

/**
 * Body parts for a strength exercise, several allowed (2026-11-09). The first one tapped is the main one,
 * used when counting what a student has learned; it is marked 主要 so the teacher can see which it is.
 */
function groupPicker(initial) {
  const chosen = [...initial];
  const chips = h('div', { class: 'chips' });
  const draw = () => chips.replaceChildren(...[...BODY_GROUPS, '其他'].map((option) => {
    const at = chosen.indexOf(option);
    return button([option, at === 0 && chosen.length > 1 ? h('small', { class: 'chip-main' }, '主要') : null], () => {
      if (at >= 0) chosen.splice(at, 1);
      else if (option === '其他') chosen.splice(0, chosen.length, '其他');
      else { const other = chosen.indexOf('其他'); if (other >= 0) chosen.splice(other, 1); chosen.push(option); }
      draw();
    }, 'chip-btn', { 'aria-pressed': at >= 0 ? 'true' : 'false', 'aria-label': at === 0 && chosen.length > 1 ? `${option}，主要部位` : option });
  }));
  draw();
  return {
    el: sheetRow('部位', chips),
    value: () => chosen,
  };
}

/** Chooses which exercises to offer in place of this one. */
function alternativesSheet(exercise, onChange) {
  openSheet(`${exercise.name} 的替代動作`, (close) => {
    const list = h('div', { class: 'pick-grid' });
    const draw = () => {
      const latest = store.get('exercises', exercise.id) || exercise;
      const chosen = latest.alternatives || [];
      list.replaceChildren(...byKind(exercise.kind).filter((item) => item.id !== exercise.id).map((item) => button(exerciseLabel(item), () => {
        const next = chosen.includes(item.id) ? chosen.filter((id) => id !== item.id) : [...chosen, item.id];
        store.save('exercises', { ...latest, alternatives: next });
        draw();
        onChange?.();
      }, 'pick', { 'aria-pressed': chosen.includes(item.id) ? 'true' : 'false' })));
    };
    draw();
    return h('div', { class: 'stack' }, h('p', { class: 'muted' }, exercise.kind === 'pilates' ? '點選就會出現在「換動作」最上面，再點一次取消。' : '點選就會出現在「換動作」最上面，再點一次取消。沒點的照「同類別、同單雙側」再「同部位、同單雙側」自動排。'), list, button('完成', close, 'big primary'));
  }, { wide: true });
}

/** Keeps the swaps of a finished class or plan, so the menu gets better without any setting up. */
export function rememberSwaps(rows, demo) {
  if (demo) return;
  for (const row of rows) {
    const from = row.replacedFrom && store.get('exercises', row.replacedFrom.id);
    if (from && !from.deleted) store.save('exercises', { ...from, alternatives: learnAlternative(from, row.exerciseId) });
  }
}

/**
 * The quick lists come first, so most changes take one tap after opening it:
 * alternatives for the current exercise, then the common ones. Searching is the fallback.
 */
export function exercisePicker(defaultKind, onPick, { current = null } = {}) {
  let kind = current?.kind || defaultKind || 'strength';
  let query = '';
  let group = null;
  let managing = false;
  const filters = emptyFilters();
  const strengthFilters = emptyStrengthFilters();
  const results = h('div', { class: 'picker-results' });
  const search = h('input', { class: 'input', placeholder: '搜尋動作，中英文都可以', 'aria-label': '搜尋動作' });
  const tabs = h('div', { class: 'segmented' });

  function drawTabs() {
    const choose = (next) => () => { kind = next; group = null; draw(); };
    tabs.replaceChildren(
      button('重訓', choose('strength'), 'chip-btn', { 'aria-pressed': kind === 'strength' ? 'true' : 'false' }),
      button('皮拉提斯', choose('pilates'), 'chip-btn', { 'aria-pressed': kind === 'pilates' ? 'true' : 'false' }));
  }

  function togglePin(exercise) {
    store.save('exercises', { ...exercise, pinned: !exercise.pinned });
    draw();
  }

  function pick(exercise) {
    if (managing) {
      return button(exerciseLabel(exercise, exercise.pinned ? '★ ' : '☆ '), () => togglePin(exercise), 'pick', { 'aria-pressed': exercise.pinned ? 'true' : 'false' });
    }
    return button(exerciseLabel(exercise), () => onPick(exercise), 'pick');
  }
  /** A Mat exercise offered with the strength ones: the class row records it like strength. */
  function pickMat(exercise) {
    return button(exerciseLabel(exercise), () => onPick({ ...exercise, kind: 'strength' }), 'pick');
  }

  const block = (title, list, extra) => h('section', { class: 'pick-block' },
    h('div', { class: 'row-between pick-head' }, h('h3', {}, title), extra),
    h('div', { class: 'pick-grid' }, list.map(pick)));

  function draw() {
    drawTabs();
    const items = byKind(kind);
    const usage = usageCounts(store.all('sessions'));
    const wanted = query.trim();
    const parts = [];
    const add = () => addExerciseSheet(kind, wanted, group, onPick);
    if (wanted) {
      const matches = searchExercises(items, wanted);
      const mats = kind === 'strength' ? searchExercises(byKind('pilates').filter((item) => item.group === 'Mat'), wanted) : [];
      // Adding is the main button only when nothing matched; a match is almost always what was meant.
      if (matches.length) parts.push(block(`找到 ${matches.length} 個`, matches));
      if (mats.length) parts.push(h('section', { class: 'pick-block' }, h('h3', {}, `墊上（皮拉提斯 Mat）${mats.length} 個`), h('div', { class: 'pick-grid' }, mats.map(pickMat))));
      else if (!mats.length) parts.push(h('p', { class: 'muted' }, '動作庫裡沒有這個名字。'));
      if (!items.some((item) => item.name === wanted)) parts.push(button(`＋ 新增「${wanted}」`, add, matches.length ? 'add-row' : 'big primary'));
    } else {
      let offered = [];
      if (current && current.kind === kind && !managing) {
        const latest = store.get('exercises', current.id) || current;
        // A classified Pilates exercise is offered easier, same-level and harder ones instead of its whole apparatus.
        const steps = kind === 'pilates' ? pilatesSteps(latest, items) : null;
        const stepped = steps && steps.easier.length + steps.same.length + steps.harder.length > 0;
        const { sameGroup, list } = swapOptions(latest, items, usage);
        offered = sameGroup && stepped ? [] : list;
        if (offered.length) {
          parts.push(block(sameGroup ? `同${kind === 'pilates' ? '器材' : '部位'}的動作` : '替代動作', offered,
            store.get('exercises', current.id) && button('編輯', () => alternativesSheet(store.get('exercises', current.id), draw), 'ghost')));
        }
        if (stepped) {
          parts.push(h('section', { class: 'pick-block' },
            h('div', { class: 'row-between pick-head' }, h('h3', {}, '退階、同級、進階'), h('span', { class: 'muted small' }, pilatesTagText(latest.tags))),
            h('div', { class: 'step-cols' }, [['easier', '退階'], ['same', '同級'], ['harder', '進階']].map(([key, title]) => h('div', { class: 'step-col' },
              h('span', { class: 'step-title' }, title),
              steps[key].length ? steps[key].map(pick) : h('span', { class: 'muted small' }, '沒有'))))));
          offered = [...offered, ...steps.easier, ...steps.same, ...steps.harder];
        }
      }
      // 墊上 (2026-12-14 the user: 重訓也能用皮拉提斯的 Mat 動作): the Mat exercises of the Pilates library, recorded
      // like strength (weight, reps) when picked here.
      if (kind === 'strength' && !managing) {
        const mats = byKind('pilates').filter((item) => item.group === 'Mat');
        parts.push(h('details', { class: 'pick-block mat-block' },
          h('summary', {}, h('h3', {}, `墊上的動作（皮拉提斯 Mat ${mats.length}）`)),
          mats.length ? h('div', { class: 'pick-grid' }, mats.map(pickMat)) : h('p', { class: 'muted' }, '皮拉提斯還沒有 Mat 的動作。'),
          button('＋ 新增墊上的動作', () => addExerciseSheet('pilates', '', 'Mat', (exercise) => onPick({ ...exercise, kind: 'strength' })), 'add-row')));
      }
      const common = commonExercises(items, usage, current?.id).filter((item) => !offered.includes(item));
      parts.push(block('常用動作', common.length || managing ? (managing ? items : common) : [],
        items.length > 0 && button(managing ? '完成' : '設定常用', () => { managing = !managing; draw(); }, 'ghost')));
      if (!common.length && !managing) parts.push(h('p', { class: 'muted' }, '用過的動作會自動排到這裡，也可以按「設定常用」自己挑。'));
      const tagged = items.some((item) => item.tags);
      if (!managing && tagged) {
        parts.push(h('section', { class: 'pick-block' }, h('h3', {}, '依分類找'),
          finder(kind, items, kind === 'strength' ? strengthFilters : filters, draw, (list) => h('div', { class: 'pick-grid' }, list.map(pick)))));
        parts.push(button('＋ 新增動作', add, 'add-row'));
      }
      if (!managing && !tagged) {
        const groups = groupsOf(items, kind);
        parts.push(h('section', { class: 'pick-block' },
          h('h3', {}, kind === 'pilates' ? '依器材找' : '依部位找'),
          h('div', { class: 'chips' }, groups.map((option) => button(option, () => { group = group === option ? null : option; draw(); }, 'chip-btn', { 'aria-pressed': group === option ? 'true' : 'false' })))));
        if (group) {
          const inGroup = items.filter((item) => (kind === 'strength' ? exerciseGroups(item) : [item.group || '其他']).includes(group));
          parts.push(inGroup.length ? h('div', { class: 'pick-grid' }, inGroup.map(pick)) : h('p', { class: 'muted' }, `${group} 還沒有動作。`));
        }
        parts.push(button('＋ 新增動作', add, 'add-row'));
      }
    }
    results.replaceChildren(...parts);
  }

  search.addEventListener('input', () => {
    query = search.value;
    draw();
  });
  draw();
  return h('div', { class: 'stack' }, tabs, search, results);
}

/** One line of the add and edit sheets: the label in a fixed column, the chips beside it (B-21, B-23). */
function sheetRow(label, chips) {
  return h('div', { class: 'finder-row tag-row', role: 'group', 'aria-label': label }, h('span', { class: 'finder-label' }, label), chips);
}

/**
 * 中文名稱 and 英文名稱, each in its own box (2026-12-14: half the teachers name a new exercise in English first). The
 * box in the teacher's language comes first (英文 chosen, or a Pilates exercise while 照寫的); either one is enough.
 * `values(keep)` gives { name, altName }: `name` stays in the language `keep` ('zh' / 'en') when that box is filled,
 * else it is the first box filled.
 */
function nameFields(kind, name = '', altName = '') {
  const isZh = (text) => /[\u3400-\u9fff]/.test(text || '');
  const zh = h('input', { class: 'input', value: [name, altName].find(isZh) || '', maxlength: 40, placeholder: kind === 'pilates' ? '例如：百次拍擊' : '例如：高腳杯深蹲', 'aria-label': '中文名稱' });
  const en = h('input', { class: 'input', value: [name, altName].find((text) => text && !isZh(text)) || '', maxlength: 60, placeholder: kind === 'pilates' ? '例如：Hundred' : '例如：Goblet Squat', 'aria-label': '英文名稱' });
  const lang = nameLang();
  const englishFirst = lang === 'en' || (!lang && kind === 'pilates');
  const row = (label, input) => h('label', { class: 'tag-row' }, h('span', { class: 'finder-label' }, label), input);
  const rows = englishFirst ? [row('英文名稱', en), row('中文名稱', zh)] : [row('中文名稱', zh), row('英文名稱', en)];
  const order = (keep) => (keep === 'zh' ? [zh, en] : keep === 'en' ? [en, zh] : englishFirst ? [en, zh] : [zh, en]).map((input) => input.value.trim());
  return {
    el: h('div', { class: 'stack-sm name-fields' }, ...rows, h('p', { class: 'stepper-label' }, '填一個就可以；兩個都填，就能在動作庫上方切換中文或英文顯示。')),
    inputs: [zh, en],
    typed: () => [zh.value, en.value].filter((text) => text.trim()),
    values(keep) {
      const [first, second] = order(keep);
      return { name: first || second, altName: first ? second : '' };
    },
  };
}

/** 動作名稱用中文或英文, for every screen (2026-12-14, v79). Each teacher's own choice on this device. */
function nameLangSwitch() {
  const current = nameLang();
  return h('div', { class: 'segmented name-lang', role: 'group', 'aria-label': '動作名稱用哪一種語言' },
    NAME_LANGS.map(([value, label]) => button(value ? label : '照寫的', () => {
      if (value === current) return;
      setNameLang(value);
      refreshView();
    }, 'chip-btn', { 'aria-pressed': value === current ? 'true' : 'false', title: label })));
}

/** One line above the rows instead of a hint on each, so every row label is the same size. */
function tagHint(kind) {
  return h('p', { class: 'stepper-label' }, kind === 'pilates'
    ? '分類是找動作和建議退階、進階用，可以之後再補。'
    : '部位和類別可以複選，第一個點的是主要的。分類是找動作、算學習程度用，可以之後再補。');
}

/** The apparatus of a Pilates exercise. Editing uses the same chips as adding, so a typo can't make a new apparatus. */
function apparatusPicker(initial) {
  let chosen = initial || '其他';
  const chips = h('div', { class: 'chips' });
  const draw = () => chips.replaceChildren(...[...new Set([...groupsOf(byKind('pilates'), 'pilates'), chosen, '其他'])].map((option) => button(option, () => {
    chosen = option;
    draw();
  }, 'chip-btn', { 'aria-pressed': option === chosen ? 'true' : 'false' })));
  draw();
  return { el: sheetRow('器材', chips), value: () => chosen };
}

/** Muscles the teacher added herself, kept as options like 道具 and 備註標籤, so they can be taken off the list again. */
function ownMuscles() {
  return store.all('options').filter((o) => o.type === 'muscle' && !o.deleted);
}

/**
 * Main muscles, tapped like the other rows (2026-11-24). Strength and Pilates share the list, because the handouts
 * use the same words. 「＋ 新增」 adds a missing one for every exercise; it can be removed there, with undo.
 * A muscle this exercise already has always shows, even after it is removed from the list.
 */
function musclePicker(initial) {
  let chosen = Array.isArray(initial) ? initial.filter((m) => typeof m === 'string' && m.trim()) : [];
  const chips = h('div', { class: 'chips' });
  const toggle = (value) => {
    if (!chosen.includes(value) && chosen.length >= 6) { toast('主要肌群最多 6 個'); return; }
    chosen = chosen.includes(value) ? chosen.filter((m) => m !== value) : [...chosen, value];
    draw();
  };
  const addOwn = () => openSheet('新增肌群', (close) => {
    const input = h('input', { class: 'input', maxlength: 12, placeholder: '例如：腹橫肌', 'aria-label': '肌群名稱' });
    const list = h('div', { class: 'stack-sm' });
    const add = () => {
      const name = input.value.trim();
      if (!name) { toast('名稱不可空白'); return; }
      if (!MUSCLES.includes(name) && !ownMuscles().some((o) => o.name === name)) store.save('options', { id: newId('opt'), type: 'muscle', name });
      close();
      if (chosen.includes(name)) draw(); else toggle(name);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    const drawList = () => {
      const own = ownMuscles();
      list.replaceChildren(...(own.length ? [
        h('div', { class: 'stepper-label' }, '你新增的肌群（移除只是不再列成按鈕，已經選了它的動作不會變）'),
        ...own.map((option) => h('div', { class: 'row-between option-row' },
          h('span', {}, option.name),
          holdButton('移除', () => {
            store.save('options', { ...option, deleted: true });
            drawList();
            draw();
            toast(`已移除 ${option.name}`, { label: '復原', run: () => { store.save('options', { ...option, deleted: false }); drawList(); draw(); } });
          }, 'ghost danger-text'))),
      ] : []));
    };
    drawList();
    return h('div', { class: 'stack' }, input, button('加入並選取', add, 'big primary'), list);
  });
  function draw() {
    const extra = [...new Set([...ownMuscles().map((o) => o.name), ...chosen])].filter((m) => !MUSCLES.includes(m));
    chips.replaceChildren(
      ...[...MUSCLES, ...extra].map((value) => button(value, () => toggle(value), 'chip-btn', { 'aria-pressed': chosen.includes(value) ? 'true' : 'false' })),
      button('＋ 新增', addOwn, 'chip-btn chip-add', { 'aria-label': '新增肌群' }));
  }
  draw();
  return { el: sheetRow('主要肌群', chips), value: () => chosen };
}

/**
 * Chips for the strength classification (2026-11-24): 類別 (several, the first tapped is the main one),
 * 方向 for a push or pull, 單雙側 and the main muscles. A hand edit is kept when the built-in list changes.
 */
function strengthTagEditor(initial) {
  const tags = { patterns: [...(initial?.patterns || [])], plane: initial?.plane || '', side: initial?.side || '' };
  const muscles = musclePicker(initial?.muscles);
  const area = h('div', { class: 'stack-sm' });
  const toggle = (list, value) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  const row = (label, chips) => sheetRow(label, h('div', { class: 'chips' }, chips));
  const one = (key, values) => values.map((value) => button(value, () => { tags[key] = tags[key] === value ? '' : value; draw(); },
    'chip-btn', { 'aria-pressed': tags[key] === value ? 'true' : 'false' }));
  function draw() {
    const main = tags.patterns.length > 1 ? tags.patterns[0] : '';
    area.replaceChildren(...[
      row('類別', STRENGTH_PATTERNS.map((value) => button([value, value === main ? h('small', { class: 'chip-main' }, '主要') : null], () => {
        tags.patterns = toggle(tags.patterns, value);
        draw();
      }, 'chip-btn', { 'aria-pressed': tags.patterns.includes(value) ? 'true' : 'false', 'aria-label': value === main ? `${value}，主要類別` : value }))),
      tags.patterns.some((p) => PLANE_PATTERNS.includes(p)) && row('方向', one('plane', STRENGTH_PLANES)),
      row('單雙側', one('side', STRENGTH_SIDES)),
      muscles.el,
    ].filter(Boolean));
  }
  draw();
  return { el: area, value: () => cleanStrengthTags({ ...tags, muscles: muscles.value() }) };
}

/** Chips for the Pilates classification. The teacher's changes are kept even when the handout is imported again. */
function tagEditor(exercise) {
  const tags = { region: '', posture: '', stability: [], mobility: [], focus: [], level: 0, muscles: [], family: '', ...(exercise.tags || {}) };
  for (const key of PILATES_LIST_KEYS) if (!Array.isArray(tags[key])) tags[key] = [];
  const area = h('div', { class: 'stack-sm' });
  const muscles = musclePicker(tags.muscles);
  const single = (key, label, values, toValue = (v) => v) => sheetRow(label,
    h('div', { class: 'chips' }, values.map((value) => button(value, () => {
      tags[key] = tags[key] === toValue(value) ? (key === 'level' ? 0 : '') : toValue(value);
      draw();
    }, 'chip-btn', { 'aria-pressed': tags[key] === toValue(value) ? 'true' : 'false' }))));
  // Several values each: tap to add, tap again to take away.
  const many = (key, label, values) => sheetRow(label,
    h('div', { class: 'chips' }, values.map((value) => button(value, () => {
      tags[key] = tags[key].includes(value) ? tags[key].filter((f) => f !== value) : [...tags[key], value];
      draw();
    }, 'chip-btn', { 'aria-pressed': tags[key].includes(value) ? 'true' : 'false' }))));
  function draw() {
    area.replaceChildren(
      single('region', '部位', PILATES_REGIONS),
      single('posture', '姿勢', PILATES_POSTURES),
      many('stability', '穩定', PILATES_STABILITY),
      many('mobility', '活動度', PILATES_MOBILITY),
      many('focus', '重點', PILATES_FOCUS),
      single('level', '程度', PILATES_LEVELS, (v) => PILATES_LEVELS.indexOf(v) + 1),
      muscles.el);
  }
  draw();
  return {
    el: area,
    value: () => cleanPilatesTags({ ...tags, muscles: muscles.value() }),
  };
}

const OWN_FIELD_NAMES = { name: '名稱', group: '器材', groups: '部位', tags: '分類' };

/**
 * Whose an exercise is, said once above the edit rows once colleagues share the library (2026-11-27): a teacher's
 * change of someone else's exercise is theirs alone (with a way back to the shared one); an admin's reaches everyone.
 */
function ownershipNote(exercise, close, onDone) {
  const who = signedIn();
  if (!who) return null;
  const { owner, source, editedBy } = store.exerciseMaker(exercise.id);
  const editable = store.mayEditSharedExercise(exercise.id);
  const whose = owner ? `${staffName(owner)}建的動作` : source === 'handout' ? '講義的動作' : '內建動作';
  const lastEdit = editedBy && editedBy !== owner && editedBy !== who.id ? `最後由${staffName(editedBy)}改過。` : '';
  if (owner === who.id) return lastEdit ? h('p', { class: 'stepper-label' }, lastEdit) : null;
  if (editable) return h('p', { class: 'stepper-label' }, `${whose}。你是管理者，改了大家都會跟著變。${lastEdit}`);
  const changed = store.ownChangedFields(exercise.id);
  const by = owner ? staffName(owner) : '管理者';
  const back = owner ? `${by}的` : '原本的';
  return h('div', { class: 'stack-sm' },
    h('p', { class: 'stepper-label' }, `${whose}。你改的名稱和分類只改你自己的；${by}之後改了別的地方，你這邊也會跟著變。${lastEdit}`),
    changed.length > 0 && h('div', { class: 'row-between own-changes' },
      h('span', { class: 'muted small' }, `你自己改過：${[...new Set(changed.map((key) => (key === 'group' && exercise.kind !== 'pilates' ? '部位' : OWN_FIELD_NAMES[key])))].join('、')}`),
      button(`改回${back}版本`, () => {
        const before = store.dropOwnChanges(exercise.id);
        close();
        onDone?.();
        refreshView();
        toast(`${exercise.name} 已改回${back}名稱和分類`, {
          label: '復原',
          run: () => { store.restoreOwnChanges(exercise.id, before); onDone?.(); refreshView(); },
        });
      }, 'ghost')));
}

function editSheet(exercise, { onDone } = {}) {
  openSheet('編輯動作', (close) => {
    const names = nameFields(exercise.kind, exercise.name, exercise.altName || '');
    // The name keeps its language, so a Chinese exercise stays Chinese where 照寫的 is chosen.
    const keep = /[\u3400-\u9fff]/.test(exercise.name || '') ? 'zh' : 'en';
    const strength = exercise.kind !== 'pilates';
    const parts = strength ? groupPicker(exerciseGroups(exercise).filter((g) => g !== '其他')) : null;
    const apparatus = strength ? null : apparatusPicker(exercise.group);
    const tags = strength ? strengthTagEditor(exercise.tags) : tagEditor(exercise);
    const who = signedIn();
    const { owner } = store.exerciseMaker(exercise.id);
    // In this teacher's library (an admin can also open a colleague's exercise from 同事的動作 without importing it).
    const inLibrary = !exercise.deleted;
    const done = () => { close(); onDone?.(); refreshView(); };
    const ownRemoval = !!who && owner === who.id;
    const shared = store.sharedExercise(exercise.id);
    const retire = who?.role === 'admin' && !!owner && owner !== who.id && !!shared && !shared.deleted;
    return h('div', { class: 'stack' },
      ownershipNote(exercise, close, onDone),
      names.el,
      tagHint(exercise.kind),
      (parts || apparatus).el,
      tags.el,
      inLibrary && button(exercise.pinned ? '★ 已設為常用，點一下取消' : '☆ 設為常用', () => {
        store.save('exercises', { ...exercise, pinned: !exercise.pinned });
        done();
      }, ''),
      inLibrary && button(`設定替代動作（${(exercise.alternatives || []).length || '自動排'}）`, () => { close(); alternativesSheet(store.get('exercises', exercise.id) || exercise); }, ''),
      retire && holdButton(`刪除${staffName(owner)}的這個動作`, () => {
        store.retireExercise(exercise.id);
        done();
        toast(`已刪除 ${exercise.name}，已經匯入的老師照樣可以用`, {
          label: '復原',
          run: () => { store.unretireExercise(exercise.id); onDone?.(); refreshView(); },
        });
      }, 'ghost'),
      h('div', { class: 'row-between' },
        inLibrary ? holdButton('從動作庫移除', () => {
          store.save('exercises', { ...exercise, deleted: true });
          done();
          toast(ownRemoval && hasColleagues()
            ? `已移除 ${exercise.name}，已經匯入的同事照樣可以用`
            : `已移除 ${exercise.name}，過去的紀錄不受影響`, {
            label: '復原',
            run: () => {
              store.save('exercises', { ...store.get('exercises', exercise.id), deleted: false });
              refreshView();
            },
          });
        }, 'ghost') : h('span', {}),
        button('儲存', () => {
          const { name: clean, altName } = names.values(keep);
          if (!clean) { toast('中文或英文名稱至少填一個'); return; }
          const named = { ...exercise, name: clean };
          // Only a real change counts, so an exercise without an altName is not saved as edited (mylib) for an empty one.
          if (altName !== (exercise.altName || '')) named.altName = altName;
          const next = parts ? withGroups(named, parts.value()) : { ...named, group: apparatus.value() };
          const value = tags.value();
          // Compare cleaned tags, so tags saved before a new field existed do not count as a hand edit.
          const before = strength ? cleanStrengthTags(exercise.tags) : cleanPilatesTags(exercise.tags);
          if (JSON.stringify(value) !== JSON.stringify(before)) Object.assign(next, { tags: value, tagsEdited: true });
          store.save('exercises', next);
          done();
        }, 'primary')));
  });
}

/**
 * Colleague exercises with the same name as one already in the library (2026-11-27: 提醒我，讓我選用哪一個，或兩個都留).
 * Each starts on keeping one's own, so 照這樣匯入 never replaces anything unless chosen.
 */
function sameNameSheet(conflicts, onDone) {
  openSheet('有同名的動作', (close) => {
    const choice = new Map(conflicts.map(({ exercise }) => [exercise.id, 'mine']));
    const rows = h('div', { class: 'stack' });
    const draw = () => rows.replaceChildren(...conflicts.map(({ exercise }) => {
      const maker = staffName(store.exerciseMaker(exercise.id).owner);
      const options = [['mine', '用我原本的'], ['theirs', `改用${maker}的`], ['both', '兩個都留']];
      const explain = {
        mine: '不匯入，繼續用你原本的。',
        theirs: `匯入${maker}的，你原本的從動作庫移除，過去的紀錄不受影響。`,
        both: `兩個都留，${maker}的那個名稱下面會寫「${maker}的」。`,
      };
      return h('section', { class: 'card stack-sm same-name' },
        h('h3', {}, exercise.kind === 'pilates' ? `${exercise.name}（${exercise.group}）` : exercise.name),
        h('p', { class: 'muted small' }, `${maker}的動作和你動作庫裡的同名。`),
        h('div', { class: 'chips', role: 'group', 'aria-label': `${exercise.name}要用哪一個` }, options.map(([value, label]) => button(label,
          () => { choice.set(exercise.id, value); draw(); },
          'chip-btn', { 'aria-pressed': choice.get(exercise.id) === value ? 'true' : 'false' }))),
        h('p', { class: 'muted small' }, explain[choice.get(exercise.id)]));
    }));
    draw();
    return h('div', { class: 'stack' }, rows, button('照這樣匯入', () => { close(); onDone(choice); }, 'big primary pinned'));
  }, { wide: true });
}

/**
 * 同事的動作 (2026-11-27, round 7): the colleagues' own exercises, by colleague, with the same classification filters
 * as the library. Tap to pick several, then import them at once; nothing joins one's library without being picked.
 * An admin can also switch to 管理 and open one to change it for everyone or delete it (a duplicate, say).
 */
const COLLEAGUE_FILTER_MIN = 5;

function colleagueSheet() {
  openSheet('同事的動作', (close) => {
    let kind = store.getMeta('libraryKind', 'strength') === 'pilates' ? 'pilates' : 'strength';
    let maker = '';
    let managing = false;
    const filters = emptyFilters();
    const strengthFilters = emptyStrengthFilters();
    const chosen = new Set();
    const admin = signedIn()?.role === 'admin';
    const area = h('div', { class: 'stack' });
    const action = button('', () => startImport(), 'big primary pinned');
    const ownerOf = (exercise) => store.exerciseMaker(exercise.id).owner;

    function pick(exercise) {
      if (managing) return button(exerciseLabel(exercise, '', { maker: false }), () => editSheet(exercise, { onDone: draw }), 'pick');
      return button(exerciseLabel(exercise, '', { maker: false }), () => {
        if (chosen.has(exercise.id)) chosen.delete(exercise.id); else chosen.add(exercise.id);
        draw();
      }, 'pick', { 'aria-pressed': chosen.has(exercise.id) ? 'true' : 'false' });
    }

    function byMaker(list) {
      const groups = new Map();
      for (const exercise of list) {
        const id = ownerOf(exercise);
        if (!groups.has(id)) groups.set(id, []);
        groups.get(id).push(exercise);
      }
      return [...groups.entries()].map(([id, items]) => h('section', { class: 'pick-block' },
        h('div', { class: 'row-between pick-head' }, h('h3', {}, `${staffName(id)}（${items.length}）`)),
        h('div', { class: 'pick-grid' }, items.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant')).map(pick))));
    }

    function draw() {
      const everyone = store.colleagueExerciseList();
      for (const id of [...chosen]) if (!everyone.some((e) => e.id === id)) chosen.delete(id);
      const ofKind = everyone.filter((e) => e.kind === kind);
      const makers = [...new Set(ofKind.map(ownerOf))];
      if (maker && !makers.includes(maker)) maker = '';
      const items = ofKind.filter((e) => !maker || ownerOf(e) === maker);
      const count = (value) => everyone.filter((e) => e.kind === value).length;
      const tab = (value, label) => button([label, h('span', { class: 'kind-count' }, String(count(value)))], () => { kind = value; maker = ''; draw(); },
        'chip-btn', { 'aria-pressed': kind === value ? 'true' : 'false' });
      const kindFilters = kind === 'strength' ? strengthFilters : filters;
      // Filters only help with a longer list (2026-12-01, v51 review: one exercise under a full filter card was too much).
      const tagged = items.length > COLLEAGUE_FILTER_MIN && items.some((item) => item.tags);
      const kindName = kind === 'pilates' ? '皮拉提斯' : '重訓';
      // Already in one's library: an empty list then says so, not that colleagues added nothing.
      const imported = (value) => store.all('exercises').some((e) => e.kind === value && ownerOf(e) && ownerOf(e) !== signedIn()?.id);
      area.replaceChildren(...[
        h('div', { class: 'row-between colleague-top' },
          h('div', { class: 'segmented', role: 'group', 'aria-label': '動作種類' }, tab('strength', '重訓'), tab('pilates', '皮拉提斯')),
          admin && everyone.length > 0 && button(managing ? '完成管理' : '管理', () => { managing = !managing; chosen.clear(); draw(); }, 'ghost')),
        (managing || items.length > 0) && h('p', { class: 'muted' }, managing
          ? '管理者：點動作可以修改（大家都會跟著變）或刪除，已經匯入的老師照樣可以用。'
          : '同事自己新增的動作。點選要的，再按最下面的「匯入」，才會加進你的動作庫。'),
        makers.length > 1 && h('div', { class: 'chips', role: 'group', 'aria-label': '哪位同事' },
          button('全部', () => { maker = ''; draw(); }, 'chip-btn', { 'aria-pressed': maker ? 'false' : 'true' }),
          makers.map((id) => button(`${staffName(id)} ${ofKind.filter((e) => ownerOf(e) === id).length}`, () => { maker = maker === id ? '' : id; draw(); },
            'chip-btn', { 'aria-pressed': maker === id ? 'true' : 'false' }))),
        !items.length && h('p', {}, imported(kind)
          ? `同事的${kindName}動作你都匯入了。同事之後新增的，會出現在這裡。`
          : `同事還沒有新增自己的${kindName}動作。同事在動作庫按「＋ 新增動作」建的，會出現在這裡。`),
        tagged && h('div', { class: 'card' }, finder(kind, items, kindFilters, draw, (list) => h('div', { class: 'pick-grid' }, list.map(pick)))),
        (!tagged || !Object.values(kindFilters).some(Boolean)) && items.length > 0 && h('div', { class: 'stack' }, byMaker(items)),
      ].filter(Boolean));
      action.hidden = managing || !everyone.length;
      action.disabled = !chosen.size;
      action.textContent = chosen.size ? `匯入 ${chosen.size} 個動作` : '點選要匯入的動作';
    }

    function startImport() {
      const picked = store.colleagueExerciseList().filter((e) => chosen.has(e.id));
      if (!picked.length) return;
      const library = store.all('exercises');
      const conflicts = picked.map((exercise) => ({ exercise, mine: sameNameExercise(exercise, library) })).filter((c) => c.mine);
      if (!conflicts.length) { finish(picked, new Map(), conflicts); return; }
      sameNameSheet(conflicts, (choice) => finish(picked, choice, conflicts));
    }

    function finish(picked, choice, conflicts) {
      const imported = [];
      const replaced = [];
      for (const exercise of picked) {
        const way = choice.get(exercise.id) || 'both';
        if (way === 'mine') continue;
        store.save('exercises', { ...exercise, deleted: false });
        imported.push(exercise.id);
        const mine = way === 'theirs' && conflicts.find((c) => c.exercise.id === exercise.id)?.mine;
        if (mine) {
          store.save('exercises', { ...store.get('exercises', mine.id), deleted: true });
          replaced.push(mine.id);
        }
      }
      chosen.clear();
      if (!imported.length) { draw(); toast('沒有匯入，繼續用你原本的動作'); return; }
      close();
      refreshView();
      toast(`已匯入 ${imported.length} 個動作${replaced.length ? `，換掉你原本的 ${replaced.length} 個` : ''}`, {
        label: '復原',
        run: () => {
          for (const id of imported) store.save('exercises', { ...store.get('exercises', id), deleted: true });
          for (const id of replaced) store.save('exercises', { ...store.get('exercises', id), deleted: false });
          refreshView();
        },
      });
    }

    draw();
    return h('div', { class: 'stack' }, area, action);
  }, { wide: true });
}

/** Each line is 器材, 動作 or just 動作. Duplicates are skipped so importing twice is safe. */
export function parseImport(text, kind) {
  const existing = new Set(store.all('exercises').filter((e) => e.kind === kind).map((e) => e.name));
  const added = [];
  for (const line of text.split(/\r?\n/)) {
    const parts = line.split(/[,，\t]/).map((p) => p.trim()).filter(Boolean);
    if (!parts.length) continue;
    const name = parts[parts.length - 1];
    const group = parts.length > 1 ? parts[0] : '其他';
    if (existing.has(name)) continue;
    existing.add(name);
    added.push({ id: newId('ex'), name, group, kind });
  }
  return added;
}

function importSheet() {
  openSheet('批次匯入動作', (close) => {
    let kind = 'pilates';
    const area = h('textarea', {
      class: 'input note-area',
      'aria-label': '動作清單',
      placeholder: `每行一個動作，可在前面加器材，例如：\nReformer, Footwork\nMat, Hundred\n器材可用：${APPARATUS.join('、')}`,
    });
    const kinds = h('div', { class: 'segmented' });
    const drawKinds = () => kinds.replaceChildren(
      button('皮拉提斯', () => { kind = 'pilates'; drawKinds(); }, 'chip-btn', { 'aria-pressed': kind === 'pilates' ? 'true' : 'false' }),
      button('重訓', () => { kind = 'strength'; drawKinds(); }, 'chip-btn', { 'aria-pressed': kind === 'strength' ? 'true' : 'false' }));
    drawKinds();
    return h('div', { class: 'stack' }, kinds, area, button('匯入', () => {
      const added = parseImport(area.value, kind);
      for (const exercise of added) store.save('exercises', exercise);
      close();
      refreshView();
      toast(`已新增 ${added.length} 個動作`);
    }, 'primary'));
  }, { wide: true });
}

// Kept while the app is open, so going into an exercise and back keeps the same filters.
const libraryFilters = emptyFilters();
const libraryStrengthFilters = emptyStrengthFilters();

/**
 * 已移除的動作 (2026-12-01, v51 review): a removed built-in or handout exercise used to come back only through the
 * undo right after removing it. Here each one can be added back; past records never changed either way.
 */
function removedSheet(kind) {
  openSheet('已移除的動作', (close) => {
    const area = h('div', { class: 'stack' });
    const draw = () => {
      const list = store.removedExerciseList().filter((e) => e.kind === kind).sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));
      if (!list.length) { close(); return; }
      area.replaceChildren(
        h('p', { class: 'muted' }, '從動作庫移除的動作。點「加回來」就回到動作庫，過去的紀錄一直都在。'),
        h('div', { class: 'stack-sm' }, list.map((exercise) => h('div', { class: 'row-between removed-row' },
          h('span', { class: 'removed-name' }, exerciseLabel(exercise, '', { maker: false })),
          button('加回來', () => {
            store.save('exercises', { ...exercise, deleted: false });
            toast(`已加回 ${exercise.name}`);
            draw();
          }, '')))));
    };
    draw();
    return area;
  }, { onClose: () => refreshView() });
}

export function libraryView() {
  const open = (exercise) => (exercise.handoutId ? handoutSheet(exercise, { onEdit: editSheet }) : editSheet(exercise));
  const itemButton = (exercise) => button(exerciseLabel(exercise, exercise.pinned ? '★ ' : ''), () => open(exercise), 'pick');
  const pilatesSection = () => {
    const items = byKind('pilates');
    if (!items.some((item) => item.tags)) return section('pilates', '皮拉提斯');
    const area = h('div', { class: 'stack' });
    const draw = () => {
      const active = Object.values(libraryFilters).some(Boolean);
      const regions = [...PILATES_REGIONS, '未分類'];
      area.replaceChildren(...[
        h('div', { class: 'card' }, pilatesFinder(items, libraryFilters, draw, (list) => h('div', { class: 'pick-grid' }, list.map(itemButton)))),
        !active && h('div', { class: 'bento' }, regions.map((region) => {
          const list = items.filter((item) => (item.tags?.region || '未分類') === region);
          return list.length > 0 && h('div', { class: `card stack-sm ${list.length > 10 ? 'span-6' : 'span-3'}` },
            h('h3', {}, `${region}（${list.length}）`),
            h('div', { class: 'pick-grid' }, list.map(itemButton)));
        })),
      ].filter(Boolean));
    };
    draw();
    return h('section', { class: 'stack span-6', 'aria-label': '皮拉提斯' }, area);
  };
  const strengthSection = () => {
    const items = byKind('strength');
    if (!items.some((item) => item.tags)) return section('strength', '重訓');
    const area = h('div', { class: 'stack' });
    const draw = () => {
      const active = Object.values(libraryStrengthFilters).some(Boolean);
      area.replaceChildren(...[
        h('div', { class: 'card' }, finder('strength', items, libraryStrengthFilters, draw, (list) => h('div', { class: 'pick-grid' }, list.map(itemButton)))),
        !active && groupCards('strength', items),
      ].filter(Boolean));
    };
    draw();
    return h('section', { class: 'stack span-6', 'aria-label': '重訓' }, area);
  };
  const groupCards = (kind, items) => {
    const groups = new Map();
    // A strength exercise in several body parts shows under each of them.
    for (const item of items) {
      for (const group of kind === 'strength' ? exerciseGroups(item) : [item.group || '其他']) {
        if (!groups.has(group)) groups.set(group, []);
        groups.get(group).push(item);
      }
    }
    return h('div', { class: 'bento' }, [...groups.entries()].map(([group, list]) => h('div', { class: `card stack-sm ${list.length > 10 ? 'span-6' : 'span-3'}` },
      h('h3', {}, group),
      h('div', { class: 'pick-grid' }, list.map(itemButton)))));
  };
  const section = (kind, title) => {
    const items = byKind(kind);
    return h('section', { class: 'stack span-6', 'aria-label': title },
      items.length === 0 && h('p', { class: 'muted' }, kind === 'pilates' ? '還沒有動作，可以按「匯入講義」。' : '還沒有動作，可以按「批次匯入」。'),
      groupCards(kind, items));
  };
  // One kind at a time (2026-11-24): strength used to sit under every Pilates exercise and took a long scroll to reach.
  // The switch stays at the top while the list scrolls, and this device remembers the last kind opened.
  const shownKind = () => (store.getMeta('libraryKind', 'strength') === 'pilates' ? 'pilates' : 'strength');
  const kinds = h('div', { class: 'segmented', role: 'group', 'aria-label': '動作種類' });
  const main = h('main', { class: 'page stack-lg' });
  const drawKind = () => {
    const kind = shownKind();
    const tab = (value, label) => button([label, h('span', { class: 'kind-count' }, String(byKind(value).length))], () => {
      if (value === kind) return;
      store.setMeta('libraryKind', value);
      drawKind();
      document.getElementById('app')?.scrollTo({ top: 0 });
    }, 'chip-btn', { 'aria-pressed': value === kind ? 'true' : 'false' });
    kinds.replaceChildren(tab('strength', '重訓'), tab('pilates', '皮拉提斯'));
    const removed = store.removedExerciseList().filter((e) => e.kind === kind).length;
    main.replaceChildren(kind === 'pilates' ? pilatesSection() : strengthSection(),
      ...(removed ? [h('div', { class: 'removed-link' }, button(`已移除的動作（${removed}）`, () => removedSheet(kind), 'ghost'))] : []));
  };
  drawKind();
  return h('div', { class: 'screen has-tabs' },
    h('header', { class: 'topbar page-title library-bar' },
      h('h1', {}, '動作庫'),
      h('div', { class: 'topbar-actions' },
        button('匯入講義', importHandoutSheet, 'ghost'),
        button('批次匯入', importSheet, 'ghost'),
        button('＋ 新增動作', () => addExerciseSheet(shownKind(), '', null, () => refreshView()), 'primary'))),
    h('div', { class: 'library-kinds' }, h('div', { class: 'library-kinds-row' }, kinds, nameLangSwitch(),
      // 同事的動作 (2026-11-27): only once there are colleagues; the number is how many could still be imported.
      hasColleagues() && button(['同事的動作', h('span', { class: 'kind-count' }, String(store.colleagueExerciseList().length))], colleagueSheet, 'ghost colleague-btn'))),
    main,
    tabBar('library'));
}
