// 사진 읽기. 모든 처리는 브라우저 안에서만 일어난다.
const coarse = () => matchMedia('(pointer: coarse)').matches;
// 12장을 한꺼번에 들고 있어야 하므로 긴 변을 줄여 보관한다 (모바일 약 92MB, PC 약 174MB 이하).
export const maxEdge = () => (coarse() ? 1600 : 2200);
const THUMB = 160;
let seq = 0;

export class PhotoError extends Error {
  constructor(code, name) { super(code); this.code = code; this.fileName = name; }
}

const isHeic = (f) => /hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name);
const isImage = (f) => /^image\/(jpeg|png|webp|heic|heif)$/i.test(f.type) || /\.(jpe?g|png|webp|hei[cf])$/i.test(f.name);

export async function loadPhoto(file) {
  if (!isImage(file)) throw new PhotoError('type', file.name);
  const url = URL.createObjectURL(file);
  const img = new Image();
  try {
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    // <img>는 EXIF 방향을 적용한 크기와 화소를 돌려준다.
    const nw = img.naturalWidth, nh = img.naturalHeight;
    if (!nw || !nh) throw new Error('empty');
    const canvas = scaled(img, nw, nh, Math.min(1, maxEdge() / Math.max(nw, nh)));
    const thumb = scaled(canvas, canvas.width, canvas.height, Math.min(1, THUMB / Math.min(canvas.width, canvas.height)));
    return { id: ++seq, canvas, thumb, w: canvas.width, h: canvas.height, zoom: 1, px: 0.5, py: 0.5 };
  } catch (e) {
    if (e instanceof PhotoError) throw e;
    throw new PhotoError(isHeic(file) ? 'heic' : 'decode', file.name);
  } finally {
    URL.revokeObjectURL(url);
    img.src = '';
  }
}

function scaled(src, w, h, k) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const ctx = c.getContext('2d');
  if (!ctx) throw new PhotoError('memory');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/** iOS가 캔버스 메모리를 늦게 회수하므로 다 쓴 사진은 크기를 0으로 줄여 즉시 돌려준다. */
export function releasePhoto(p) {
  if (!p) return;
  for (const c of [p.canvas, p.thumb]) { c.width = 0; c.height = 0; }
}

export function describeErrors(errors) {
  const by = (c) => errors.filter((e) => e.code === c).length;
  const out = [];
  if (by('heic')) out.push(`HEIC ${by('heic')}장은 이 브라우저에서 열 수 없어요. JPG로 바꾸거나 iPhone Safari에서 올려 주세요.`);
  if (by('type')) out.push(`JPG, PNG, WEBP가 아닌 파일 ${by('type')}개를 건너뛰었어요.`);
  if (by('decode')) out.push(`사진 ${by('decode')}장을 읽지 못했어요. 파일이 손상되지 않았는지 확인해 주세요.`);
  if (by('memory')) out.push(`메모리가 부족해 사진 ${by('memory')}장을 열지 못했어요. 다른 탭을 닫고 다시 시도해 주세요.`);
  return out.join(' ');
}
