// 器材格數 (2026-12-06, from the teachers' form): where a machine was set for this student, such as 插銷 5 or
// 座椅 3. One number per named spot on the exercise; the next class starts from the last numbers written.
import { h, button, holdButton, openSheet, toast } from './dom.js';
import * as store from './store.js';
import { rowSpots, spotsText, setSpot, spotNames } from './core.js';
import { numberSheet } from './numpad.js';
import { icon } from './icons.js';
import { paramTile } from './param.js';

/** The button on an exercise: its spots, or what a tap does when there are none. */
export function spotsButton(row, onclick, className = '') {
  const text = spotsText(row);
  return h('button', {
    type: 'button',
    class: `spot-btn${text ? ' is-set' : ''} ${className}`.trim(),
    'aria-label': `${row.name} 的器材格數：${text || '還沒記'}，點一下修改`,
    onclick,
  }, icon('pin'), h('span', { class: 'spot-text' }, text ? h('span', {}, h('span', { class: 'spot-word' }, '格數 '), text) : '器材格數'));
}

/**
 * Writes the spots of one exercise. getRow finds the row again by its id, since an undo puts a new copy of the class
 * in place; change(fn) applies one change as an undo step and saves it. Every change is saved at once.
 */
export function spotsSheet(getRow, change, { onClose } = {}) {
  const first = getRow();
  if (!first) return;
  openSheet(`${first.name}：器材格數`, (close) => {
    const status = h('p', { class: 'muted small', role: 'status' }, '改了會自動儲存，下次上課會自動帶入。');
    const list = h('div', { class: 'spot-list' });
    const names = h('div', { class: 'chips' });
    const custom = h('input', { class: 'input', maxlength: 10, placeholder: '其他位置，例：安全槓', 'aria-label': '其他位置的名稱' });

    const apply = (name, value) => {
      const row = getRow();
      if (!row) return;
      change(() => setSpot(row, name, value));
      status.textContent = '已自動儲存';
      paint();
    };
    const restore = (spots) => {
      const row = getRow();
      if (!row) return;
      change(() => { row.spots = spots; });
      status.textContent = '已自動儲存';
      paint();
    };
    const typeValue = (name, value) => numberSheet(`${name}在第幾格`, value ?? 0, '格', false, (typed) => apply(name, typed));
    const addCustom = () => {
      const name = custom.value.trim();
      if (!name) { toast('請先寫位置的名稱'); return; }
      custom.value = '';
      typeValue(name, rowSpots(getRow()).find((spot) => spot.name === name)?.value);
    };
    custom.addEventListener('keydown', (e) => { if (e.key === 'Enter') addCustom(); });

    function paint() {
      const row = getRow();
      const spots = rowSpots(row);
      list.replaceChildren(...(spots.length
        ? spots.map((spot) => h('div', { class: 'spot-row' },
          paramTile({
            name: row.name,
            label: spot.name,
            iconName: 'pin',
            value: Number(spot.value),
            unit: '格',
            steps: [1],
            min: 0,
            onStep: (delta) => apply(spot.name, Math.max(0, Number(spot.value) + delta)),
            onTap: () => typeValue(spot.name, spot.value),
          }),
          holdButton('移除', () => {
            const before = rowSpots(getRow()).map((item) => ({ ...item }));
            apply(spot.name, null);
            // 復原 puts the whole list back, so the spot returns to its place.
            toast(`已移除 ${spot.name}`, { label: '復原', run: () => restore(before) });
          }, 'ghost danger-text')))
        : [h('p', { class: 'muted' }, '還沒記。點下面的位置，再輸入第幾格。')]));
      names.replaceChildren(...spotNames(store.all('sessions'))
        .filter((name) => !spots.some((spot) => spot.name === name))
        .map((name) => button(`＋ ${name}`, () => typeValue(name), 'chip-btn')));
    }
    paint();
    return h('div', { class: 'stack' },
      status,
      list,
      h('div', { class: 'field' }, h('div', { class: 'stepper-label' }, '加一個位置'), names,
        h('div', { class: 'add-line' }, custom, button('加入', addCustom, ''))),
      button('完成', close, 'big primary'));
  }, { onClose });
}
