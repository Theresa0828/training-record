// Small view helpers. All text goes through textContent, so stored names can never become markup.
import { icon } from './icons.js';

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'onclick') el.addEventListener('click', value);
    else if (key === 'oninput') el.addEventListener('input', value);
    else if (key === 'value') el.value = value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : String(child));
  }
}

export function button(label, onclick, className = '', props = {}) {
  return h('button', { type: 'button', class: `btn ${className}`, onclick, ...props }, label);
}

export const HOLD_MS = 1000;

/**
 * A button that only acts after being held for one second, for everything that removes or deletes.
 * A short tap fills nothing and says how to use it, so a stray finger never deletes.
 */
export function holdButton(label, onHold, className = '', props = {}) {
  const fill = h('span', { class: 'hold-fill', 'aria-hidden': 'true' });
  const el = h('button', { type: 'button', class: `btn hold ${className}`.trim(), 'aria-label': `${label}，按住 1 秒`, ...props },
    fill, h('span', { class: 'hold-label' }, label, h('small', {}, '按住 1 秒')));
  let timer = null;
  let started = 0;
  const begin = () => {
    if (timer) return;
    started = Date.now();
    el.classList.add('is-holding');
    timer = setTimeout(() => {
      timer = null;
      el.classList.remove('is-holding');
      navigator.vibrate?.(15);
      onHold();
    }, HOLD_MS);
  };
  const end = (hint) => {
    if (!timer) return;
    clearTimeout(timer);
    timer = null;
    el.classList.remove('is-holding');
    if (hint && Date.now() - started < HOLD_MS) toast(`要按住 1 秒才會${label.includes('刪除') ? '刪除' : label.includes('移除') ? '移除' : label}`);
  };
  el.addEventListener('pointerdown', (e) => { if (e.button === 0) begin(); });
  el.addEventListener('pointerup', () => end(true));
  el.addEventListener('pointerleave', () => end(false));
  el.addEventListener('pointercancel', () => end(false));
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); begin(); } });
  el.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') end(true); });
  return el;
}

const views = new Map();
const history = [];
let current = null;

export function registerView(name, render) {
  views.set(name, render);
}

// The last few screens opened, newest first, so a problem report can say where the teacher just was (2026-12-01).
const trail = [];
export function recentScreens() {
  return trail.slice();
}

function paint(motion) {
  const root = document.getElementById('app');
  dismissActionToast();
  if (trail[0] !== current.name) {
    trail.unshift(current.name);
    trail.length = Math.min(trail.length, 5);
  }
  const screen = views.get(current.name)(current.params);
  // The new screen is live at once. The movement is only a hint of where it came from.
  if (motion) screen.classList.add(`enter-${motion}`);
  root.replaceChildren(screen);
  root.scrollTop = 0;
  window.scrollTo(0, 0);
}

export function go(name, params = {}) {
  if (current) history.push(current);
  current = { name, params };
  paint('forward');
}

export function back(fallback = 'today') {
  current = history.pop() || { name: fallback, params: {} };
  paint('back');
}

/** Replaces the current screen without adding a step back, e.g. switching between the two students of a 1:2 class. */
export function swap(name, params = {}) {
  current = { name, params };
  paint('fade');
}

/** Returns to the home screen and forgets the path taken to get there. */
export function home() {
  history.length = 0;
  current = { name: 'today', params: {} };
  paint('fade');
}

/** Jumps to one of the main screens. */
export function tab(name) {
  history.length = 0;
  current = { name, params: {} };
  paint('fade');
}

const TABS = [['today', '今日', 'today'], ['week', '本週', 'chart'], ['students', '學生', 'people'], ['library', '動作庫', 'dumbbell'], ['settings', '設定', 'gear']];

export function tabBar(active) {
  return h('nav', { class: 'tabbar', 'aria-label': '主選單' }, TABS.map(([name, label, glyph]) => h('button', {
    type: 'button',
    class: `tab${name === active ? ' is-active' : ''}`,
    'aria-current': name === active ? 'page' : null,
    onclick: () => { if (name !== active) tab(name); },
  }, icon(glyph), h('span', {}, label))));
}

export function backButton() {
  return h('button', { type: 'button', class: 'btn ghost back', 'aria-label': '返回', onclick: () => back() }, icon('back'), h('span', {}, '返回'));
}

export function refreshView() {
  if (current) paint();
}

export function currentView() {
  return current;
}

/** Slides up a panel over the current view. Returns a function that closes it. */
export function openSheet(title, build, { wide = false, onClose = null } = {}) {
  const root = document.getElementById('sheet-root');
  syncViewport();
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    onClose?.();
    // It stops taking taps right away, so the exit animation can never catch a finger.
    overlay.classList.add('closing');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => overlay.remove(), reduced ? 0 : 160);
  };
  const body = h('div', { class: 'sheet-body' });
  const overlay = h('div', { class: 'sheet-overlay' },
    h('div', { class: `sheet${wide ? ' sheet-wide' : ''}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('div', { class: 'sheet-head' }, h('h2', {}, title), button('關閉', close, 'ghost')),
      body));
  root.append(overlay);
  body.append(build(close));
  return close;
}

let toastTimer = null;
/** Removes a toast's undo button once it would no longer undo what it says. */
export function dismissActionToast() {
  document.querySelector('.toast.has-action')?.remove();
}

export function toast(message, action) {
  document.querySelector('.toast')?.remove();
  const top = document.querySelector('.record') ? ' toast-top' : '';
  const el = h('div', { class: `toast${top}${action ? ' has-action' : ''}`, role: 'status' }, h('span', {}, message),
    action && button(action.label, () => { el.remove(); action.run(); }, 'ghost'));
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), action ? 6000 : 3000);
}

/** A confirmation built into the page, used only where undo is impossible. */
export function confirmSheet(title, message, confirmLabel, onConfirm) {
  openSheet(title, (close) => h('div', { class: 'stack' },
    h('p', {}, message),
    h('div', { class: 'row-between' },
      button('取消', close, ''),
      holdButton(confirmLabel, () => { close(); onConfirm(); }, 'danger'))));
}

/**
 * Stops the common causes of a wrong tap: a palm or second finger resting on the
 * screen, a tap that was really a scroll, the fingers holding the iPad at its edge,
 * and an accidental double tap. It runs before any button handler.
 */
export function installTapGuard() {
  const EDGE = 12;
  const MOVE_LIMIT = 12;
  const PALM_SIZE = 150; // iPad reports a normal fingertip as 40-110 wide, so only a real palm passes this.
  const DOUBLE_TAP_MS = 280;
  const DOUBLE_TAP_DISTANCE = 30;
  const TWO_FINGER_MS = 120;
  const active = new Map();
  let down = null;
  let moved = false;
  let blocked = false;
  let lastTap = null;

  document.addEventListener('touchstart', () => {}, { passive: true });

  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') {
      blocked = false;
      moved = false;
      down = { x: e.clientX, y: e.clientY };
      return;
    }
    // A first finger means nothing else is touching, even if a lift was never reported.
    if (e.isPrimary) active.clear();
    const palm = e.width > PALM_SIZE || e.height > PALM_SIZE;
    const edge = e.pointerType === 'touch' && (e.clientX < EDGE || e.clientX > window.innerWidth - EDGE);
    if (palm || edge) {
      // A thumb or palm holding the iPad must not stop the other hand from tapping.
      if (!active.size) blocked = true;
      return;
    }
    const now = performance.now();
    blocked = [...active.values()].some((time) => now - time < TWO_FINGER_MS);
    active.set(e.pointerId, now);
    moved = false;
    down = { x: e.clientX, y: e.clientY };
  }, true);

  // Measured while the finger moves. The click's own position cannot be used, because iOS
  // snaps a slightly missed tap onto the nearest button, which looks like movement.
  document.addEventListener('pointermove', (e) => {
    if (!down || (e.pointerType !== 'mouse' && !active.has(e.pointerId))) return;
    if (Math.abs(e.clientX - down.x) > MOVE_LIMIT || Math.abs(e.clientY - down.y) > MOVE_LIMIT) moved = true;
  }, true);

  const release = (e) => active.delete(e.pointerId);
  document.addEventListener('pointerup', release, true);
  document.addEventListener('pointercancel', release, true);

  document.addEventListener('click', (e) => {
    const target = e.target.closest('button, [data-tap]');
    if (!target || e.detail === 0) return;
    const now = performance.now();
    // Compared by place, because the panel rebuilds its buttons after every tap.
    const repeated = lastTap && now - lastTap.time < DOUBLE_TAP_MS && !target.hasAttribute('data-repeat')
      && Math.abs(e.clientX - lastTap.x) < DOUBLE_TAP_DISTANCE && Math.abs(e.clientY - lastTap.y) < DOUBLE_TAP_DISTANCE;
    if (blocked || moved || repeated) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    lastTap = { time: now, x: e.clientX, y: e.clientY };
  }, true);

  // iOS would otherwise zoom on double tap and pinch, which moves every button.
  document.addEventListener('gesturestart', (e) => e.preventDefault());
}

/**
 * Keeps whatever is being typed above the on-screen keyboard, which iOS does not account for.
 * Sheets shrink to the part of the screen the keyboard leaves free, the page gets room to scroll,
 * and the focused field is scrolled into that free part.
 */
const TYPED = 'input:not([type="file"]):not([type="date"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"]';

function scrollParent(el) {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight) return node;
  }
  return document.getElementById('app');
}

export function revealField(el, viewport = window.visualViewport) {
  if (!el?.matches?.(TYPED)) return;
  const box = scrollParent(el);
  if (!box) return;
  const freeTop = Math.max(box.getBoundingClientRect().top, viewport ? viewport.offsetTop : 0) + 12;
  const freeBottom = Math.min(box.getBoundingClientRect().bottom, viewport ? viewport.offsetTop + viewport.height : window.innerHeight) - 12;
  const rect = el.getBoundingClientRect();
  // A tall note box only needs its top lines showing; the caret is near the top while writing.
  const bottom = Math.min(rect.bottom, rect.top + 120);
  if (bottom > freeBottom) box.scrollTop += bottom - freeBottom;
  else if (rect.top < freeTop) box.scrollTop -= freeTop - rect.top;
}

/**
 * 每次點輸入欄位鍵盤都跳不出來 (2026-11-26): with Apple Pencil and iPad's 隨手寫 (Scribble) on, a field tapped with the
 * pencil gets iPad's handwriting palette instead of the keyboard. That is iPad's own behaviour, which a page cannot
 * change, so the first time it happens on this iPad a note says what to do: write in the box, or tap it with a finger.
 */
const PEN_HINT_KEY = 'penFieldHint';
export function installPenHint() {
  let penAt = -Infinity;
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen' && e.target?.closest?.(TYPED)) penAt = performance.now();
  }, true);
  document.addEventListener('focusin', (e) => {
    const field = e.target;
    if (!field?.matches?.(TYPED) || performance.now() - penAt > 1000) return;
    try { if (localStorage.getItem(PEN_HINT_KEY)) return; } catch { return; }
    setTimeout(() => {
      // A keyboard at the bottom shrinks the part of the page that shows; the handwriting palette does not.
      const viewport = window.visualViewport;
      const covered = viewport ? window.innerHeight - viewport.height - viewport.offsetTop : 0;
      if (covered > 120 || document.activeElement !== field) return;
      try { localStorage.setItem(PEN_HINT_KEY, '1'); } catch { /* shown again next time */ }
      toast('用 Apple Pencil 點欄位，可以直接在框裡寫字；要打字，用手指點一下欄位就會出現鍵盤。', { label: '知道了', run: () => {} });
    }, 900);
  });
}

/** Re-reads the screen size before a sheet opens (set by installKeyboardLift). */
let syncViewport = () => {};

export function installKeyboardLift() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const root = document.documentElement.style;
  let lastCovered = 0;
  // iPad Chrome and Safari ignore touch-action for a two-finger pinch; their own gesture events can stop it (2026-11-23).
  for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  // A second finger moving is always a pinch here (nothing in the app uses two fingers), so it never reaches the browser.
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  // If the page still ends up zoomed in (seen on iPad 2026-11-23, about 7 %), rewriting the viewport tag makes iOS
  // apply its limits again and return to normal size. Not while typing, when the keyboard is what shrinks the view.
  const meta = document.querySelector('meta[name="viewport"]');
  const baseViewport = meta?.content || '';
  let unzooming = false;
  const unzoom = () => {
    if (!meta || unzooming || (viewport.scale || 1) <= 1.01 || document.activeElement?.matches?.(TYPED)) return;
    unzooming = true;
    meta.content = `${baseViewport}, minimum-scale=1, user-scalable=no`;
    setTimeout(() => { meta.content = baseViewport; unzooming = false; }, 400);
  };
  let unzoomTimer = 0;
  const unzoomSoon = () => { clearTimeout(unzoomTimer); unzoomTimer = setTimeout(unzoom, 250); };
  document.addEventListener('touchend', (e) => { if (!e.touches.length) unzoomSoon(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') unzoomSoon(); });
  const update = () => {
    if ((viewport.scale || 1) > 1.01) unzoomSoon();
    // A page left zoomed in shrinks the visual viewport too; that is not a keyboard, so no room is made for one.
    const zoomed = (viewport.scale || 1) > 1.01;
    const covered = zoomed ? 0 : Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
    root.setProperty('--keyboard', `${covered}px`);
    // 上課時動作的「過去紀錄」被切一半 (2026-12-11): iPad Chrome can report a short visual viewport after the keyboard
    // has gone, and a sheet sized from it showed only its top. The keyboard is only up while someone types, so without a
    // focused field (or while zoomed) a sheet always gets the whole screen.
    const typing = !zoomed && document.activeElement?.matches?.(TYPED);
    root.setProperty('--vv-top', `${typing ? Math.max(0, Math.round(viewport.offsetTop)) : 0}px`);
    root.setProperty('--vv-height', typing ? `${Math.round(viewport.height)}px` : '100%');
    // iPad leaves the whole page pushed up after the keyboard closes; put it back.
    if (!covered && (window.scrollY || document.documentElement.scrollTop)) window.scrollTo(0, 0);
    if (covered && covered !== lastCovered) requestAnimationFrame(() => revealField(document.activeElement, viewport));
    lastCovered = covered;
  };
  syncViewport = update;
  document.addEventListener('focusin', (e) => {
    if (!e.target?.matches?.(TYPED)) return;
    // The keyboard takes a moment to slide up, and Chrome on iPad does not always report it at once.
    for (const wait of [60, 350, 700]) setTimeout(() => { update(); revealField(document.activeElement, viewport); }, wait);
  });
  document.addEventListener('focusout', () => setTimeout(() => {
    if (!document.activeElement || document.activeElement === document.body) window.scrollTo(0, 0);
    update();
  }, 100));
  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
  update();
}
