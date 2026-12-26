import { bodyFont, titleTracking } from '../fonts.js';
// 장식용 바코드: 고정된 막대 폭일 뿐 어떤 데이터도 담지 않는다.
const BARS = '3121132211231312211321123113221213112321131221131232112311321221131123211312';

function paperPath(ctx, x, y, w, h) {
  const teeth = 36, tw = w / teeth, th = 13;
  ctx.beginPath();
  ctx.moveTo(x, y + th);
  for (let i = 0; i < teeth; i++) { ctx.lineTo(x + (i + 0.5) * tw, y); ctx.lineTo(x + (i + 1) * tw, y + th); }
  ctx.lineTo(x + w, y + h - th);
  for (let i = teeth; i > 0; i--) { ctx.lineTo(x + (i - 0.5) * tw, y + h); ctx.lineTo(x + (i - 1) * tw, y + h - th); }
  ctx.closePath();
}

export default {
  id: 'receipt',
  name: 'Memory Receipt',
  hint: '달마다 한 줄씩 남기는 영수증',
  slug: 'memory-receipt',
  usesNotes: true,
  defaults: { title: 'MEMORY RECEIPT', subtitle: '01.01.2026 — 12.31.2026', closing: 'THANK YOU, 2026.', font: 'paper' },
  themes: [
    { id: 'classic', name: 'Classic Receipt', colors: { paper: '#FFFCF4', bg: '#E8E3E4', ink: '#393633' } },
    { id: 'pink', name: 'Pink Receipt', colors: { paper: '#F9E9EF', bg: '#D7B9C7', ink: '#49383F' } },
    { id: 'mint', name: 'Mint Receipt', colors: { paper: '#EDF2E8', bg: '#C8CFC1', ink: '#40483C' } },
  ],
  frameLabel: '사진 프레임',
  frames: [{ id: 'none', name: '기본' }, { id: 'line', name: '얇은 선' }, { id: 'round', name: '둥근 모서리' }],

  render({ ctx, W, H, story, state, design, colors, months, fit, text, photo }) {
    const PX = story ? 72 : 54, pw = W - PX * 2, pad = story ? 54 : 46;
    const L = PX + pad, R = W - PX - pad, cw = R - L, mid = W / 2;
    const margin = story ? 64 : 34;
    const row = { font: 'sans', leading: 1.25 };

    // 1) 글자 크기를 먼저 정해 종이 높이를 계산한다.
    const title = fit(design.title, { font: design.font, tracking: titleTracking(design.font), size: (story ? 98 : 78) * design.titleScale, min: 34, maxWidth: cw, maxHeight: (story ? 210 : 130) * Math.max(1, design.titleScale), maxLines: 2, leading: 1.08 });
    const sub = fit(design.subtitle, { ...row, font: bodyFont(design), size: story ? 31 : 26, min: 20, maxWidth: cw, maxLines: 2 });
    const close = fit(design.closing, { font: design.font, tracking: titleTracking(design.font), size: story ? 50 : 38, min: 24, maxWidth: story ? cw : cw * 0.5, maxLines: 2, leading: 1.15 });
    const n = months.length;
    const cols = n <= 3 ? 1 : 2;
    const rows = Math.ceil(n / cols);
    const padY = story ? 58 : 32;
    const headH = title.height + (sub.lines.length ? sub.height + (story ? 12 : 4) : 0) + (story ? 34 : 18);
    const lineS = story ? 32 : 26;
    const footH = story ? 34 + lineS * 1.25 * 2 + 34 + 104 + (close.lines.length ? 26 + close.height : 0) : 22 + 104;
    const availRows = H - margin * 2 - padY * 2 - headH - footH;
    const rowH = Math.min(availRows / rows, cols === 1 ? 420 : story ? 300 : 260);
    const paperH = padY * 2 + headH + rowH * rows + footH;
    const top = (H - paperH) / 2;

    ctx.fillStyle = colors.paper;
    paperPath(ctx, PX, top, pw, paperH);
    ctx.fill();

    const dashed = (y) => {
      ctx.save(); ctx.strokeStyle = colors.ink; ctx.globalAlpha = 0.6; ctx.lineWidth = 2; ctx.setLineDash([9, 8]);
      ctx.beginPath(); ctx.moveTo(L, Math.round(y)); ctx.lineTo(R, Math.round(y)); ctx.stroke(); ctx.restore();
    };

    // 2) 머리
    let y = top + padY;
    text(title, mid, y, { align: 'center' });
    y += title.height;
    if (sub.lines.length) { y += story ? 12 : 4; text(sub, mid, y, { align: 'center' }); }
    y = top + padY + headH;
    dashed(y);

    // 3) 달마다 한 칸
    const colGap = 34 * Math.max(0.5, design.gap), rowGap = (story ? 20 : 13) * design.gap;
    const colW = (cw - colGap * (cols - 1)) / cols;
    const gridTop = y + rowGap / 2 + 4;
    months.forEach((m, k) => {
      const x = L + (k % cols) * (colW + colGap);
      const cy = gridTop + Math.floor(k / cols) * rowH + rowGap / 2;
      const ph = rowH - rowGap - 4;
      const w = Math.min(colW * 0.5, ph * (cols === 1 ? 1.2 : 1));
      photo(m, x, cy, w, ph, { empty: colors.ink, emptyAlpha: 0.09, radius: design.frame === 'round' ? 14 : 0, line: design.frame === 'line' ? colors.ink : null });
      const tx = x + w + 18, tw = colW - w - 18;
      const label = fit(m.label, { ...row, weight: 600, size: story ? 31 : 27, maxWidth: tw });
      text(label, tx, cy - 3);
      if (state.monthStyle !== 'num') {
        const no = fit(String(m.i + 1).padStart(2, '0'), { ...row, size: story ? 22 : 20, maxWidth: tw / 2 });
        text(no, tx + tw, cy + 4, { align: 'right', alpha: 0.65 });
      }
      const ly = Math.round(cy + label.height + 3);
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = colors.ink; ctx.fillRect(tx, ly, tw, 2); ctx.restore();
      if (m.note) {
        const note = fit(m.note, { font: bodyFont(design), size: story ? 31 : 26, min: story ? 22 : 20, maxWidth: tw, maxHeight: cy + ph - ly - 8, maxLines: 5, leading: 1.28, growth: 1 });
        text(note, tx, ly + 9);
      }
    });

    // 4) 합계와 바코드
    y = gridTop + rowH * rows + rowGap / 2;
    dashed(y);
    const line = (s, o) => fit(s, { ...row, weight: 600, size: lineS, maxWidth: cw * 0.7, ...o });
    const count = line(String(n));
    if (story) {
      y += 24;
      text(line('TOTAL MEMORIES:'), L, y); text(count, R, y, { align: 'right' });
      y += lineS * 1.25;
      text(line('AMOUNT'), L, y); text(line('PRICELESS'), R, y, { align: 'right' });
      y += lineS * 1.25 + 26;
      barcode(ctx, L, y, cw, 104, colors.ink);
      y += 104 + 24;
      text(close, mid, y, { align: 'center' });
    } else {
      y += 16;
      const lw = cw * 0.52;
      text(line('TOTAL MEMORIES:', { maxWidth: lw }), L, y); text(count, L + lw, y, { align: 'right' });
      text(line('AMOUNT'), L, y + lineS * 1.25); text(line('PRICELESS'), L + lw, y + lineS * 1.25, { align: 'right' });
      barcode(ctx, L + lw + 40, y + 4, cw - lw - 40, 50, colors.ink);
      text(close, R, y + 58, { align: 'right' });
    }
  },
};

function barcode(ctx, x, y, w, h, color) {
  const sum = [...BARS].reduce((a, c) => a + Number(c), 0), u = w / sum;
  ctx.fillStyle = color;
  let cx = x;
  [...BARS].forEach((c, i) => { const bw = Number(c) * u; if (i % 2 === 0) ctx.fillRect(cx, y, bw * 0.92, h); cx += bw; });
}
