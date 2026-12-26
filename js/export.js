import { state, design, template } from './store.js';
import { render } from './render.js';
import { loadFontsFor } from './fonts.js';

export const fileName = () => `${state.year}-recap-${template().slug}.${state.format}`;

/** 글꼴을 기다린 뒤 새 캔버스에 미리보기와 같은 render()로 그려 파일로 만든다. */
export async function makeImage() {
  try { await loadFontsFor(state, design()); } catch { throw new Error('font'); }
  const canvas = document.createElement('canvas');
  try {
    render(canvas, state);
    const type = state.format === 'jpg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise((ok) => canvas.toBlob(ok, type, 0.95));
    if (!blob || !blob.size) throw new Error('memory');
    return new File([blob], fileName(), { type });
  } finally { canvas.width = 0; canvas.height = 0; }
}

export const saveErrorText = (e) => (e.message === 'font'
  ? '글꼴을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 저장해 주세요.'
  : '이미지를 만들지 못했어요. 다른 탭이나 앱을 닫고 다시 저장해 주세요.');

export const canShare = (file) => { try { return !!navigator.canShare && navigator.canShare({ files: [file] }); } catch { return false; } };

export function download(file, url) {
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
}

export const inAppBrowser = () => /Instagram|FBAN|FBAV|KAKAOTALK|NAVER\(inapp|Line\//i.test(navigator.userAgent);
