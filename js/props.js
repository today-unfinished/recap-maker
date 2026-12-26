// 콜라주 소품. 컴퓨터와 휴대폰 화면에서 익숙한 요소를 이미지 파일 없이 캔버스 도형으로 새로 그린다.
// 실제 앱 아이콘이나 로고는 쓰지 않는다. 좌표는 소품의 중심이 (0, 0).
import { roundRect } from './shapes.js';

const TAU = Math.PI * 2;
export function at(ctx, x, y, deg, fn, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((deg * Math.PI) / 180);
  if (scale !== 1) ctx.scale(scale, scale);
  fn();
  ctx.restore();
}
/** 부드러운 그림자를 깔고 fn을 그린다. */
export function lifted(ctx, fn, { blur = 34, dy = 14, alpha = 0.3 } = {}) {
  ctx.save();
  ctx.shadowColor = `rgba(10,12,20,${alpha})`;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = dy;
  fn();
  ctx.restore();
}
function grad(ctx, x0, y0, x1, y1, ...stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
const box = (ctx, x, y, w, h, r, fill) => { ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, r); ctx.fill(); };
const dot = (ctx, x, y, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
const line = (ctx, color, width, ...pts) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); pts.forEach((p) => ctx.lineTo(...p)); ctx.stroke(); };

/** 모서리가 둥근 판. 카드, 창, 위젯의 바탕. */
export const plate = (ctx, w, h, r, fill, shadow) => lifted(ctx, () => box(ctx, -w / 2, -h / 2, w, h, r, fill), shadow);

/** 창 왼쪽 위의 신호등 단추. */
export function lights(ctx, x, y, r, colors) {
  colors.forEach((c, i) => dot(ctx, x + i * r * 3.2, y, r, c));
}

/** 말풍선. 꼬리는 왼쪽(-1) 또는 오른쪽(1) 아래. */
export function bubble(ctx, w, h, side, color) {
  const r = Math.min(h / 2, 46), x = (side * w) / 2, y = h / 2;
  const tail = () => { ctx.beginPath(); ctx.moveTo(x - side * 44, y - 1); ctx.quadraticCurveTo(x - side * 6, y + 3, x + side * 12, y + 11); ctx.quadraticCurveTo(x - side * 3, y - 8, x, y - r); ctx.closePath(); ctx.fill(); };
  lifted(ctx, () => { ctx.fillStyle = color; tail(); box(ctx, -w / 2, -h / 2, w, h, r, color); }, { blur: 18, dy: 6, alpha: 0.18 });
  ctx.fillStyle = color; tail();
}

export function heart(ctx, s, color) {
  ctx.beginPath(); ctx.moveTo(0, s * 0.9); ctx.bezierCurveTo(-s * 1.5, -s * 0.15, -s * 0.85, -s * 1.15, 0, -s * 0.38); ctx.bezierCurveTo(s * 0.85, -s * 1.15, s * 1.5, -s * 0.15, 0, s * 0.9);
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
function thumb(ctx, s, color) {
  box(ctx, -s, -s * 0.12, s * 0.42, s * 1.02, s * 0.12, color);
  ctx.beginPath(); ctx.moveTo(-s * 0.46, -s * 0.08); ctx.lineTo(-s * 0.02, -s * 0.98); ctx.quadraticCurveTo(s * 0.38, -s * 0.98, s * 0.28, -s * 0.5); ctx.lineTo(s * 0.2, -s * 0.2);
  ctx.lineTo(s * 0.8, -s * 0.2); ctx.quadraticCurveTo(s * 1.06, -s * 0.1, s * 0.98, s * 0.2); ctx.lineTo(s * 0.78, s * 0.74); ctx.quadraticCurveTo(s * 0.7, s * 0.92, s * 0.44, s * 0.92); ctx.lineTo(-s * 0.2, s * 0.92); ctx.lineTo(-s * 0.46, s * 0.8);
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
/** 메시지에 남기는 반응 묶음. label(글자, x)로 글자를 그린다. */
export function reactions(ctx, label, { card, on, ink: c }) {
  lifted(ctx, () => { box(ctx, -190, -42, 380, 84, 42, card); dot(ctx, 128, 46, 13, card); dot(ctx, 146, 66, 6, card); }, { blur: 18, dy: 6, alpha: 0.22 });
  dot(ctx, 128, 40, 13, card);
  dot(ctx, -146, 0, 33, on);
  at(ctx, -146, 1, 0, () => heart(ctx, 16, '#FFFFFF'));
  at(ctx, -73, 0, 0, () => thumb(ctx, 17, c));
  at(ctx, 0, 0, 180, () => { ctx.scale(-1, 1); thumb(ctx, 17, c); });
  label('!!', 73, c); label('?', 146, c);
}

/** 폴더 뒤판. 사진을 끼우고 앞은 유리판으로 덮는다. */
export function folderBack(ctx, w, h, dark) {
  lifted(ctx, () => {
    ctx.fillStyle = dark;
    roundRect(ctx, -w / 2, -h / 2 - 22, w * 0.42, 60, 14); ctx.fill();
    roundRect(ctx, -w / 2, -h / 2, w, h, 18); ctx.fill();
  });
}
/** 휴대폰 몸체. 화면 영역 크기 w×h를 감싼다. */
export function phoneBody(ctx, w, h, [edge, shine, body]) {
  const b = 11;
  for (const [x, y, l] of [[-w / 2 - b - 6, -h * 0.26, 24], [-w / 2 - b - 6, -h * 0.17, 40], [-w / 2 - b - 6, -h * 0.05, 40], [w / 2 + b, -h * 0.13, 62]]) box(ctx, x, y, 6, l, 2, edge);
  lifted(ctx, () => box(ctx, -w / 2 - b - 3, -h / 2 - b - 3, w + b * 2 + 6, h + b * 2 + 6, 47, grad(ctx, -w / 2, 0, w / 2, 0, edge, shine, edge)), { blur: 38, dy: 18, alpha: 0.4 });
  box(ctx, -w / 2 - b, -h / 2 - b, w + b * 2, h + b * 2, 44, body);
}
export const island = (ctx, y, w) => box(ctx, -w / 2, y, w, w * 0.29, w * 0.145, '#000000');

/* ───────── 재생 위젯 ───────── */
export function transport(ctx, cx, y, s, color) {
  const tri = (x, d) => { ctx.beginPath(); ctx.moveTo(x - d * s * 0.42, y - s * 0.46); ctx.lineTo(x + d * s * 0.42, y); ctx.lineTo(x - d * s * 0.42, y + s * 0.46); ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = s * 0.14; ctx.fillStyle = ctx.strokeStyle = color; ctx.fill(); ctx.stroke(); };
  for (const d of [-1, 1]) { tri(cx + d * s * 2.5, d); tri(cx + d * s * 3.4, d); }
  box(ctx, cx - s * 0.5, y - s * 0.72, s * 0.36, s * 1.44, s * 0.1, color); box(ctx, cx + s * 0.14, y - s * 0.72, s * 0.36, s * 1.44, s * 0.1, color);
}
export function progress(ctx, x, y, w, k, color) {
  ctx.save(); ctx.globalAlpha *= 0.28; box(ctx, x, y - 3.5, w, 7, 3.5, color); ctx.restore();
  box(ctx, x, y - 3.5, w * k, 7, 3.5, color);
}

/* ───────── 작은 화면 요소 ───────── */
export function toggle(ctx, w, color) {
  const h = w * 0.61;
  box(ctx, -w / 2, -h / 2, w, h, h / 2, color);
  lifted(ctx, () => dot(ctx, w / 2 - h / 2, 0, h / 2 - 3, '#FFFFFF'), { blur: 5, dy: 2, alpha: 0.25 });
}
export function cursor(ctx, color) {
  ctx.save();
  const path = () => { ctx.beginPath(); [[0, 0], [0, 40], [9.5, 31.5], [15.5, 45.5], [22, 42.8], [16, 29], [28.5, 28.5]].forEach((p) => ctx.lineTo(...p)); ctx.closePath(); };
  ctx.lineJoin = 'round';
  path(); lifted(ctx, () => { ctx.lineWidth = 7; ctx.strokeStyle = '#FFFFFF'; ctx.stroke(); }, { blur: 9, dy: 4, alpha: 0.4 });
  path(); ctx.fillStyle = color; ctx.fill();
  ctx.restore();
}
export function badge(ctx, r, color) { lifted(ctx, () => dot(ctx, 0, 0, r, color), { blur: 6, dy: 2, alpha: 0.25 }); }
export function moon(ctx, r, color, behind) { dot(ctx, 0, 0, r, color); dot(ctx, r * 0.46, -r * 0.4, r * 0.82, behind); }

/* ───────── 유리 ───────── */
/** 배경을 여러 번 줄였다 키워 흐린 사본을 만든다. (Safari에는 캔버스 blur 필터가 없다) */
const steps = [];
export function blurred(src, W, H) {
  const pass = (from, k, w, h) => {
    const c = steps[k] || (steps[k] = document.createElement('canvas'));
    c.width = Math.round(w); c.height = Math.round(h);
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    x.drawImage(from, 0, 0, c.width, c.height);
    return c;
  };
  let c = src, k = 0;
  for (const d of [4, 12, 30, 15, 7, 3]) c = pass(c, k++, W / d, H / d);
  return c;
}
/** 뒤가 흐리게 비치는 유리판. back은 화면 전체를 덮는 흐린 배경. */
export function glass(ctx, w, h, r, { back, W, H, tint, rim = 0.85, shadow }) {
  const path = () => roundRect(ctx, -w / 2, -h / 2, w, h, r);
  lifted(ctx, () => { path(); ctx.fillStyle = '#8A765A'; ctx.fill(); }, shadow || { blur: 40, dy: 18, alpha: 0.28 });
  ctx.save(); path(); ctx.clip();
  if (back) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(back, 0, 0, W, H); ctx.restore(); }
  ctx.fillStyle = tint; ctx.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
  ctx.fillStyle = grad(ctx, -w / 2, -h / 2, w * 0.1, h / 2, 'rgba(255,255,255,.30)', 'rgba(255,255,255,.04)', 'rgba(255,255,255,.12)'); ctx.fillRect(-w / 2, -h / 2, w, h);
  // 가장자리에 맺힌 빛
  path(); ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.stroke();
  path(); ctx.lineWidth = 5; ctx.strokeStyle = grad(ctx, -w / 2, -h / 2, w / 2, h / 2, `rgba(255,255,255,${rim})`, 'rgba(255,255,255,.18)', `rgba(255,255,255,${rim * 0.75})`); ctx.stroke();
  ctx.restore();
}
/* ───────── 앱 아이콘 (가상의 앱, 바탕색과 그림색을 받는다) ───────── */
const GLYPH = {
  message(ctx, u, c) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, -u * 0.03, u * 0.31, u * 0.25, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(-u * 0.2, u * 0.1); ctx.quadraticCurveTo(-u * 0.19, u * 0.25, -u * 0.27, u * 0.29); ctx.quadraticCurveTo(-u * 0.1, u * 0.28, -u * 0.02, u * 0.18); ctx.fill(); },
  camera(ctx, u, c, b) { box(ctx, -u * 0.14, -u * 0.29, u * 0.28, u * 0.2, u * 0.06, c); box(ctx, -u * 0.34, -u * 0.2, u * 0.68, u * 0.46, u * 0.09, c); dot(ctx, 0, u * 0.03, u * 0.16, b); dot(ctx, 0, u * 0.03, u * 0.105, c); dot(ctx, u * 0.25, -u * 0.11, u * 0.03, b); },
  photos(ctx, u, c) { ctx.save(); const a = ctx.globalAlpha; for (let i = 0; i < 8; i++) { ctx.globalAlpha = a * (i % 2 ? 0.55 : 0.9); box(ctx, -u * 0.09, -u * 0.36, u * 0.18, u * 0.27, u * 0.09, c); ctx.rotate(TAU / 8); } ctx.restore(); },
  notes(ctx, u, c) { for (const [y, w] of [[-0.24, 0.6], [-0.08, 0.6], [0.08, 0.6], [0.24, 0.36]]) box(ctx, -u * 0.3, u * y - u * 0.028, u * w, u * 0.056, u * 0.028, c); },
  music(ctx, u, c) { line(ctx, c, u * 0.065, [-u * 0.1, u * 0.19], [-u * 0.1, -u * 0.2], [u * 0.2, -u * 0.27], [u * 0.2, u * 0.12]); dot(ctx, -u * 0.165, u * 0.2, u * 0.09, c); dot(ctx, u * 0.135, u * 0.13, u * 0.09, c); },
  weather(ctx, u, c, b, e) { dot(ctx, -u * 0.12, -u * 0.1, u * 0.17, e); ctx.fillStyle = c; for (const [x, y, r] of [[-0.12, 0.14, 0.12], [0.04, 0.06, 0.16], [0.2, 0.14, 0.12]]) { ctx.beginPath(); ctx.arc(u * x, u * y, u * r, 0, TAU); ctx.fill(); } ctx.fillRect(-u * 0.12, u * 0.12, u * 0.32, u * 0.14); },
  phone(ctx, u, c) { ctx.save(); ctx.rotate(-Math.PI / 4); ctx.strokeStyle = c; ctx.lineCap = 'butt'; ctx.lineWidth = u * 0.12; ctx.beginPath(); ctx.arc(0, -u * 0.24, u * 0.33, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke(); for (const d of [-1, 1]) { ctx.save(); ctx.translate(d * u * 0.245, -u * 0.05); ctx.rotate(-d * 0.55); box(ctx, -u * 0.085, -u * 0.085, u * 0.17, u * 0.2, u * 0.045, c); ctx.restore(); } ctx.restore(); },
  calendar(ctx, u, c, b, e, write) { write('DEC', -u * 0.28, u * 0.2, e); write('31', u * 0.1, u * 0.5, c); },
  folder(ctx, u, c) { box(ctx, -u * 0.32, -u * 0.25, u * 0.28, u * 0.2, u * 0.05, c); box(ctx, -u * 0.32, -u * 0.17, u * 0.64, u * 0.42, u * 0.06, c); },
  trash(ctx, u, c) { line(ctx, c, u * 0.06, [-u * 0.26, -u * 0.2], [u * 0.26, -u * 0.2]); line(ctx, c, u * 0.06, [-u * 0.08, -u * 0.28], [u * 0.08, -u * 0.28]); line(ctx, c, u * 0.06, [-u * 0.19, -u * 0.18], [-u * 0.15, u * 0.28], [u * 0.15, u * 0.28], [u * 0.19, -u * 0.18]); for (const k of [-0.055, 0.055]) line(ctx, c, u * 0.04, [u * k, -u * 0.07], [u * k, u * 0.17]); },
};
/** colors: [위쪽 바탕, 아래쪽 바탕, 그림, 강조] */
export function icon(ctx, id, u, [a, b, c, e], write) {
  lifted(ctx, () => box(ctx, -u / 2, -u / 2, u, u, u * 0.235, grad(ctx, 0, -u / 2, 0, u / 2, a, b)), { blur: 8, dy: 3, alpha: 0.2 });
  GLYPH[id](ctx, u, c, b, e, write);
}
/** 앱을 늘어놓은 막대. plate(w, h)로 바탕을 그린다. */
export function dock(ctx, ids, u, colorsOf, write, plateFn) {
  const gap = u * 0.2, pad = u * 0.2, sep = u * 0.24, w = ids.length * u + (ids.length - 1) * gap + sep + pad * 2, h = u + pad * 2;
  plateFn(w, h);
  let x = -w / 2 + pad + u / 2;
  ids.forEach((id, i) => {
    if (i === ids.length - 1) { box(ctx, x - u / 2 - gap / 2 + sep / 2 - 1, -u * 0.42, 2, u * 0.84, 1, 'rgba(68,56,39,.4)'); x += sep; }
    at(ctx, x, 0, 0, () => icon(ctx, id, u, colorsOf(i), write));
    x += u + gap;
  });
}
