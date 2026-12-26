// 사진과 디자인 설정의 공통 상태. 템플릿을 바꿔도 사진·연도·추억 문구는 그대로 유지된다.
import { TEMPLATES, DEFAULT_TEMPLATE, templateById } from './templates/index.js';

export const SLOTS = 12;
const freshDesign = (t) => ({ ...t.defaults, theme: t.themes[0].id, bg: null, ink: null, titleScale: 1, gap: 1, frame: t.frames[0].id, fontAll: false });

export const state = {
  template: DEFAULT_TEMPLATE,
  ratio: 'story',
  format: 'png',
  year: '2026',
  monthStyle: 'en',
  showEmpty: true,
  tone: 'soft', // 사진 톤 (render.js의 TONES)
  photos: Array(SLOTS).fill(null),  // { id, canvas, thumb, w, h, zoom, px, py }
  notes: Array(SLOTS).fill(''),
  coverId: null,
  designs: Object.fromEntries(TEMPLATES.map((t) => [t.id, freshDesign(t)])),
};

export const design = () => state.designs[state.template];
export const template = () => templateById(state.template);
export const photoCount = () => state.photos.filter(Boolean).length;

/** 연도를 바꾸면 모든 템플릿 문구 속의 이전 연도도 함께 바꾼다. */
export function setYear(next) {
  const prev = state.year;
  if (!/^\d{4}$/.test(next) || next === prev) return false;
  state.year = next;
  for (const d of Object.values(state.designs)) {
    for (const k of ['title', 'subtitle', 'closing', 'issue']) if (d[k]) d[k] = d[k].split(prev).join(next);
  }
  return true;
}

/** 현재 템플릿의 문구를 기본값으로 (선택한 연도는 유지). */
export function resetText() {
  const d = design();
  for (const [k, v] of Object.entries(template().defaults)) if (k !== 'font') d[k] = v.split('2026').join(state.year);
}

export function swapPhotos(a, b) {
  if (a === b || a < 0 || b < 0 || a >= SLOTS || b >= SLOTS) return false;
  [state.photos[a], state.photos[b]] = [state.photos[b], state.photos[a]];
  return true;
}
