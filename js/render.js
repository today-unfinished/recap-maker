// 공통 렌더러. 미리보기와 저장이 모두 이 render() 하나를 쓴다.
import { templateById } from './templates/index.js';
import { roundRect } from './shapes.js';
import { fitText, drawText } from './text.js';

export const RATIOS = {
  story: { w: 1080, h: 1920, name: '스토리 · 릴스', label: '9:16' },
  feed:  { w: 1080, h: 1350, name: '인스타그램 피드', label: '4:5' },
};

const EN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
export const MONTH_STYLES = {
  en:  { name: 'JAN', label: (i) => EN[i] },
  num: { name: '01',  label: (i) => String(i + 1).padStart(2, '0') },
  ko:  { name: '1월', label: (i) => `${i + 1}월` },
};
export const monthLabel = (state, i) => MONTH_STYLES[state.monthStyle].label(i);

/** 대표 사진의 월. 지정한 사진이 없으면 첫 번째 사진. */
export function coverIndex(state) {
  const chosen = state.photos.findIndex((p) => p && p.id === state.coverId);
  if (chosen >= 0) return chosen;
  const first = state.photos.findIndex(Boolean);
  return first >= 0 ? first : 0;
}

export function resolveColors(template, design) {
  const theme = template.themes.find((t) => t.id === design.theme) || template.themes[0];
  return { ...theme.colors, bg: design.bg || theme.colors.bg, ink: design.ink || theme.colors.ink };
}

/** 프레임을 빈틈없이 채우는 사진의 크기와, 움직일 수 있는 여유. */
export function coverFit(photo, w, h) {
  const k = Math.max(w / photo.w, h / photo.h) * photo.zoom;
  const dw = photo.w * k, dh = photo.h * k;
  return { dw, dh, slackX: dw - w, slackY: dh - h };
}

/**
 * 사진 톤. 원본 사진은 그대로 두고 그릴 때만 색을 겹친다. [합성 방식, 색, 세기]
 * ctx.filter는 Safari에서 쓸 수 없어 합성 모드만 쓴다.
 */
export const TONES = {
  none:  { name: '원본', steps: [] },
  soft:  { name: '은은한 브라운', steps: [['color', '#A58C66', 0.36], ['multiply', '#F9EFDF', 0.5], ['screen', '#3A2F20', 0.55]] },
  brown: { name: '진한 브라운', steps: [['color', '#A08660', 0.58], ['multiply', '#F0E2CA', 0.7], ['screen', '#403423', 0.6]] },
};
export function applyTone(ctx, id, x, y, w, h) {
  ctx.save();
  for (const [op, color, alpha] of TONES[id].steps) { ctx.globalCompositeOperation = op; ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
  ctx.restore();
}

export function render(canvas, state) {
  const { w: W, h: H } = RATIOS[state.ratio];
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas-unavailable');
  const template = templateById(state.template);
  const design = state.designs[template.id];
  const colors = resolveColors(template, design);
  const slots = [];

  let months = state.photos.map((photo, i) => ({ i, photo, note: state.notes[i].trim(), label: monthLabel(state, i) }));
  if (!state.showEmpty) {
    const kept = months.filter((m) => m.photo || (template.usesNotes && m.note));
    if (kept.length) months = kept;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = colors.bg;
  ctx.fillRect(0, 0, W, H);
  if ('fontKerning' in ctx) ctx.fontKerning = 'normal';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  template.render({
    ctx, W, H, state, design, colors, months,
    story: state.ratio === 'story',
    cover: coverIndex(state),
    fit: (text, o) => fitText(ctx, text, o),
    text: (t, x, y, o) => drawText(ctx, t, x, y, { color: colors.ink, ...o }),
    /** 사진 한 칸. 빈 칸은 emptyColor로 채운다. */
    photo(month, x, y, w, h, { empty, emptyAlpha = 1, radius = 0, line = null } = {}) {
      [x, y] = [Math.round(x), Math.round(y)];
      [w, h] = [Math.round(w), Math.round(h)];
      // 템플릿이 기울이거나 키워 그려도 화면 위 터치 영역이 따라가도록 현재 변환을 반영한다.
      const m = ctx.getTransform(), k = Math.hypot(m.a, m.b);
      const cx = m.a * (x + w / 2) + m.c * (y + h / 2) + m.e, cy = m.b * (x + w / 2) + m.d * (y + h / 2) + m.f;
      slots.push({ i: month.i, x: cx - (w * k) / 2, y: cy - (h * k) / 2, w: w * k, h: h * k, rot: Math.atan2(m.b, m.a) });
      ctx.save();
      if (radius) roundRect(ctx, x, y, w, h, radius); else { ctx.beginPath(); ctx.rect(x, y, w, h); }
      ctx.clip();
      const p = month.photo;
      if (p) {
        const f = coverFit(p, w, h);
        ctx.drawImage(p.canvas, x - f.slackX * p.px, y - f.slackY * p.py, f.dw, f.dh);
        applyTone(ctx, state.tone, x, y, w, h);
      } else {
        ctx.globalAlpha = emptyAlpha;
        ctx.fillStyle = empty;
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();
      if (line) {
        ctx.save();
        ctx.strokeStyle = line;
        ctx.lineWidth = 3;
        if (radius) roundRect(ctx, x, y, w, h, radius); else { ctx.beginPath(); ctx.rect(x, y, w, h); }
        ctx.stroke();
        ctx.restore();
      }
    },
  });
  return { W, H, slots, colors };
}
