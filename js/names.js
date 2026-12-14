// 動作名稱用中文或英文 (2026-12-14, v79): each teacher's own choice, kept on this device for whoever is signed in.
import * as store from './store.js';
import { exerciseNameIn } from './core.js';
import { currentLogin } from './identity.js';

const keyFor = () => `nameLang:${currentLogin()?.id || ''}`;

export function nameLang() {
  const value = store.getMeta(keyFor(), '');
  return value === 'zh' || value === 'en' ? value : '';
}

export function setNameLang(value) {
  store.setMeta(keyFor(), value === 'zh' || value === 'en' ? value : '');
}

/** An exercise's or a class row's name in the chosen language. A row looks up its exercise; one gone keeps its own name. */
export function shownName(thing) {
  if (!thing) return '';
  const lang = nameLang();
  if (!lang) return thing.name || '';
  const exercise = thing.exerciseId ? store.get('exercises', thing.exerciseId) : thing;
  // A row whose exercise was renamed since keeps the name it was recorded with, unless the language asks otherwise.
  if (!exercise) return thing.name || '';
  const named = exerciseNameIn(exercise, lang);
  return named === exercise.name && thing.exerciseId ? thing.name || named : named;
}
