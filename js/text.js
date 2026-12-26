// 캔버스 문자 조판: 줄바꿈, 자동 크기 맞춤, 자간.
import { fontCss } from './fonts.js';

const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;
const chars = (s) => (segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : Array.from(s));

// ctx.letterSpacing은 Safari 지원이 고르지 않아 글자별로 직접 배치한다.
export function textWidth(ctx, s, tracking = 0) {
  const w = ctx.measureText(s).width;
  return tracking ? w + tracking * Math.max(0, chars(s).length - 1) : w;
}

function wrap(ctx, text, maxWidth, tracking) {
  const lines = [];
  let broken = false;
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (textWidth(ctx, next, tracking) <= maxWidth) { line = next; continue; }
      if (line) lines.push(line);
      line = word;
      if (textWidth(ctx, word, tracking) > maxWidth) {
        broken = true;
        line = '';
        for (const c of chars(word)) {
          if (line && textWidth(ctx, line + c, tracking) > maxWidth) { lines.push(line); line = c; } else line += c;
        }
      }
    }
    if (line) lines.push(line);
  }
  return { lines, broken };
}

/**
 * 주어진 폭과 높이에 들어가는 가장 큰 글자 크기를 찾는다.
 * tracking은 em 단위. 최소 크기로도 넘치면 말줄임표로 자른다.
 */
export function fitText(ctx, text, o) {
  const { weight, size, min = 18, maxWidth, maxHeight = Infinity, maxLines = 1, tracking = 0, leading = 1.1, growth = 1.25 } = o;
  const { font } = o;
  const setFont = (s) => { ctx.font = fontCss(font, s, { weight }); };
  const base = { font, weight, tracking, leading };
  if (!String(text || '').trim()) return { ...base, lines: [], size, height: 0, width: 0 };

  const fits = (s, n) => {
    if (n * leading * s > Math.max(maxHeight, leading * min)) return null;
    setFont(s);
    const r = wrap(ctx, text, maxWidth, tracking * s);
    return !r.broken && r.lines.length <= n ? r.lines : null;
  };
  // Safari는 글꼴이 도착하는 순간 같은 글자의 폭이 바뀐다. 다시 재지 않고 맞았던 결과를 보관해 쓴다.
  let best = null;
  for (let n = 1; n <= maxLines; n++) {
    let s = size, lines = fits(size, n);
    if (!lines && (lines = fits(min, n))) {
      let lo = min, hi = size;
      for (let i = 0; i < 9; i++) {
        const mid = (lo + hi) / 2, got = fits(mid, n);
        if (got) { lo = mid; lines = got; } else hi = mid;
      }
      s = lo;
    }
    // 줄을 늘리는 것은 글자가 growth배 넘게 커질 때만.
    if (lines && (!best || s > best.size * growth)) best = { size: s, lines };
  }
  if (!best) {
    setFont(min);
    let { lines } = wrap(ctx, text, maxWidth, tracking * min);
    const n = Math.max(1, Math.min(maxLines, Math.floor(maxHeight / (leading * min)) || 1));
    if (lines.length > n) {
      lines = lines.slice(0, n);
      const cs = chars(lines[n - 1]);
      while (cs.length && textWidth(ctx, `${cs.join('')}…`, tracking * min) > maxWidth) cs.pop();
      lines[n - 1] = `${cs.join('')}…`;
    }
    best = { size: min, lines };
  }
  setFont(best.size);
  const width = Math.max(0, ...best.lines.map((l) => textWidth(ctx, l, tracking * best.size)));
  return { ...base, ...best, width, height: best.lines.length * leading * best.size };
}

/** fitText 결과를 (x, y=블록 위쪽)에 그린다. 마지막 줄의 baseline을 돌려준다. */
export function drawText(ctx, t, x, y, { color, align = 'left', alpha = 1 } = {}) {
  ctx.save();
  ctx.font = fontCss(t.font, t.size, t);
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  const track = t.tracking * t.size;
  let base = y;
  t.lines.forEach((line, i) => {
    base = y + (i + 0.5) * t.leading * t.size + 0.33 * t.size;
    const w = textWidth(ctx, line, track);
    let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    if (!track) ctx.fillText(line, cx, base);
    else {
      // 앞부분 전체의 폭으로 자리를 잡아 "Ye" 같은 글자쌍의 커닝을 지킨다.
      let prefix = '';
      chars(line).forEach((c, k) => {
        prefix += c;
        ctx.fillText(c, cx + ctx.measureText(prefix).width - ctx.measureText(c).width + track * k, base);
      });
    }
  });
  ctx.restore();
  return base;
}
