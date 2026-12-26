import { bodyFont, titleTracking } from '../fonts.js';
import { roundRect } from '../shapes.js';
import { coverFit, applyTone } from '../render.js';
import * as P from '../props.js';

// 조각: k 종류, m 담는 달의 자리, x·y 중심, r 기울기(도), w·h 사진 크기. 배열 순서대로 쌓이며 뒤가 위로 온다.
// keep: 사진이 모자랄 때 먼저 채우는 자리.
// props: 종류, x, y, 기울기, 크기, 붙어 있는 사진 자리(그 자리가 비면 함께 빠진다).
const STORY = {
  card: { x: 500, y: 872, w: 820, h: 1050, r: -3 },
  say: { y: 138, y2: 262, right: 664, size: 52, max: 470 },
  keep: [5, 7, 8, 3, 4, 6, 0, 1, 2, 9, 10, 11],
  pieces: [
    { k: 'window', m: [0], x: 864, y: 176, r: 3, w: 312, h: 186 },
    { k: 'window', m: [1], x: 884, y: 384, r: -2, w: 312, h: 186 },
    { k: 'window', m: [2], x: 868, y: 590, r: 3, w: 312, h: 186 },
    { k: 'frame', m: [3], x: 214, y: 794, r: -6, w: 270, h: 230 },
    { k: 'frame', m: [4], x: 888, y: 908, r: 6, w: 236, h: 250 },
    { k: 'window', m: [5], x: 566, y: 932, r: -2, w: 330, h: 350, big: true },
    { k: 'folder', m: [6], x: 160, y: 1140, r: -4, w: 214, h: 190 },
    { k: 'phone', m: [7], x: 366, y: 1238, r: 5, w: 200, h: 412 },
    { k: 'player', m: [8], x: 772, y: 1300, r: -3, w: 540, h: 272 },
    { k: 'tile', m: [9], x: 226, y: 1622, r: 0, w: 262, h: 262 },
    { k: 'tile', m: [10], x: 540, y: 1622, r: 0, w: 262, h: 262 },
    { k: 'tile', m: [11], x: 854, y: 1622, r: 0, w: 262, h: 262 },
  ],
  dock: { x: 540, y: 1846, u: 76 },
  props: [['reactions', 222, 628, -5, 0.8, 3], ['cursor', 716, 1086, 0, 1.5, 5], ['focus', 890, 1118, -3, 0.8], ['alarm', 160, 1384, 3, 0.86], ['badge', 340, 1500, 0, 1, 9]],
};
const FEED = {
  card: { x: 500, y: 672, w: 740, h: 850, r: -2 },
  say: { y: 82, y2: 184, right: 640, size: 42, max: 380 },
  keep: [5, 7, 8, 3, 4, 6, 0, 1, 2, 9, 10, 11],
  pieces: [
    { k: 'window', m: [0], x: 892, y: 132, r: 3, w: 270, h: 156 },
    { k: 'window', m: [1], x: 906, y: 310, r: -2, w: 270, h: 156 },
    { k: 'window', m: [2], x: 894, y: 486, r: 3, w: 270, h: 156 },
    { k: 'frame', m: [3], x: 158, y: 572, r: -6, w: 206, h: 172 },
    { k: 'frame', m: [4], x: 914, y: 738, r: 6, w: 194, h: 190 },
    { k: 'window', m: [5], x: 532, y: 676, r: -2, w: 280, h: 268, big: true },
    { k: 'folder', m: [6], x: 136, y: 850, r: -4, w: 178, h: 152 },
    { k: 'phone', m: [7], x: 334, y: 932, r: 5, w: 160, h: 320 },
    { k: 'player', m: [8], x: 738, y: 984, r: -3, w: 480, h: 226 },
    { k: 'tile', m: [9], x: 150, y: 1212, r: 0, w: 184, h: 184 },
    { k: 'tile', m: [10], x: 362, y: 1212, r: 0, w: 184, h: 184 },
    { k: 'tile', m: [11], x: 574, y: 1212, r: 0, w: 184, h: 184 },
  ],
  dock: { x: 874, y: 1252, u: 56, few: true },
  props: [['reactions', 176, 444, -5, 0.66, 3], ['cursor', 654, 790, 0, 1.3, 5], ['focus', 880, 1146, 2, 0.74], ['alarm', 128, 1044, 3, 0.7], ['badge', 230, 1126, 0, 0.85, 9]],
};
const APPS = ['message', 'phone', 'photos', 'camera', 'calendar', 'notes', 'music', 'weather', 'folder', 'trash'];
const APPS_FEW = ['message', 'photos', 'calendar', 'music', 'trash'];
const DAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** 사진 수만큼의 자리만 남긴다. 비는 곳에는 달력이 그대로 보인다. */
function arrange({ pieces, keep }, n, story) {
  const on = new Set(keep.slice(0, n));
  const out = pieces.filter((p) => on.has(p.m[0])).map((p) => ({ ...p }));
  const slots = out.map((p) => p.m[0]).sort((a, b) => a - b);
  // 아래 줄 타일이 줄어들면 남은 것끼리 가운데로 모은다.
  const tiles = out.filter((p) => p.k === 'tile');
  if (story) tiles.forEach((p, i) => { p.x = 540 + (i - (tiles.length - 1) / 2) * 314; });
  return { pieces: out, on, tiles, rank: (slot) => slots.indexOf(slot) };
}

// 피드 커버에서 뽑은 우드·샌드 계열. 붉은 기가 적은 브라운이다.
const BROWN = {
  ink: '#3B3022', line: 'rgba(68,56,39,.16)', chromeInk: '#645846', paper: '#FDF8EF',
  gray: '#F3EADB', grayInk: '#3B3022', me: '#967B51', accent: '#A9573A', folder: '#A2875B',
  events: ['#A9573A', '#9C845E', '#7F8560', '#D0A75E'], lights: ['#BE6B4E', '#D6AC62', '#8D9469'], phone: ['#A39172', '#F1E7D5', '#2A2118'],
  icons: [['#9C845E', '#7F6845', '#FDF5E5', '#E9CF9C'], ['#FDF8EF', '#EADFCB', '#645846', '#A9573A'], ['#C9B28B', '#B0966A', '#FDF8EF', '#F6E3B8'], ['#645846', '#443827', '#F3E6CF', '#D6AC62'], ['#FDF8EF', '#F1E7D5', '#443827', '#A9573A'], ['#B8A07B', '#9C845E', '#FDF8EF', '#F6E3B8']],
};

export default {
  id: 'collage',
  name: 'Calendar Collage',
  hint: '화면 위에 창처럼 펼친 한 해',
  slug: 'collage',
  usesCover: true,
  defaults: { title: 'Best of 2026', subtitle: '올해 나 뭐 했지?', closing: '꽤 잘 살았는데?', font: 'paper' },
  themes: [{ id: 'glass', name: 'Glass', colors: { ...BROWN, bg: '#C9B591' } }],
  frameLabel: '화면 소품',
  frames: [{ id: 'full', name: '가득' }, { id: 'few', name: '조금' }, { id: 'none', name: '없이' }],

  render({ ctx, W, H, story, state, design, colors, months, cover, fit, text, photo }) {
    const L = story ? STORY : FEED;
    const ui = { font: 'sans', weight: 600, leading: 1.1 };
    const put = (s, x, y, size, o = {}) => {
      const t = fit(s, { ...ui, size, min: 12, maxWidth: o.max || 400, weight: o.weight || 600, tracking: o.tracking || 0 });
      text(t, x, y - t.height / 2, { color: o.color || colors.ink, align: o.align || 'center', alpha: o.alpha ?? 1 });
    };

    // 배경: 대표 사진. 배경색을 직접 고르면 단색.
    const back = !design.bg && state.photos[cover];
    if (back) { const f = coverFit({ ...back, zoom: 1 }, W, H); ctx.drawImage(back.canvas, -f.slackX * back.px, -f.slackY * back.py, f.dw, f.dh); }
    if (back && state.tone !== 'none') { applyTone(ctx, 'brown', 0, 0, W, H); ctx.fillStyle = 'rgba(246,232,206,.15)'; ctx.fillRect(0, 0, W, H); }
    const haze = P.blurred(ctx.canvas, W, H);
    /** 뒤가 흐리게 비치는 유리판. tint는 유리에 덧입히는 색. */
    const plate = (w, h, r, tint, shadow) => P.glass(ctx, w, h, r, { back: haze, W, H, tint, shadow });
    const CREAM = 'rgba(254,245,229,.72)', SMOKE = 'rgba(74,59,39,.56)';

    const { pieces, rank, on, tiles } = arrange(L, months.length, story);
    // 아래 줄이 비는 세로형은 Dock을 뺀 전체를 내려 위아래 여백을 맞춘다.
    ctx.save();
    if (story && !tiles.length) ctx.translate(0, 110);

    // 달력
    const c = L.card, x0 = -c.w / 2, y0 = -c.h / 2, pad = story ? 48 : 42;
    P.at(ctx, c.x, c.y, c.r, () => {
      plate(c.w, c.h, 54, CREAM);
      ctx.strokeStyle = colors.accent; ctx.lineWidth = 6; ctx.lineCap = ctx.lineJoin = 'round';
      const hy = y0 + (story ? 64 : 54);
      ctx.beginPath(); ctx.moveTo(x0 + pad + 14, hy - 15); ctx.lineTo(x0 + pad, hy); ctx.lineTo(x0 + pad + 14, hy + 15); ctx.stroke();
      put(state.year, x0 + pad + 32, hy, story ? 38 : 33, { color: colors.accent, weight: 400, align: 'left' });
      const big = Math.max(1, design.titleScale);
      const title = fit(design.title, { font: design.font, tracking: titleTracking(design.font), size: (story ? 90 : 74) * design.titleScale, min: 34, maxWidth: story ? 545 : 500, maxHeight: (story ? 112 : 90) * big, maxLines: 2, leading: 1.05 });
      const ty = hy + (story ? 38 : 30);
      text(title, x0 + pad - 3, ty);

      const cw = (c.w - pad) / 7, gx = x0 + pad / 2, wy = ty + (story ? 132 : 104) * big;
      DAYS.forEach((d, i) => put(d, gx + (i + 0.5) * cw, wy, story ? 23 : 20, { alpha: i % 6 ? 1 : 0.4 }));
      // 그해 12월의 실제 날짜. 1일에 오늘 표시.
      const first = new Date(Number(state.year), 11, 1).getDay(), rows = Math.ceil((first + 31) / 7);
      const gy = wy + (story ? 26 : 22), rh = (-y0 - gy - 16) / rows, ds = story ? 38 : 32;
      ctx.fillStyle = colors.line;
      for (let r = 0; r < rows; r++) ctx.fillRect(x0, Math.round(gy + r * rh), c.w, 2);
      const { events } = colors;
      for (let d = 1; d <= 31; d++) {
        const p = first + d - 1, col = p % 7, cx = gx + (col + 0.5) * cw, cy = gy + Math.floor(p / 7) * rh + ds;
        if (d === 1) { ctx.fillStyle = colors.accent; ctx.beginPath(); ctx.arc(cx, cy + 1, ds * 0.78, 0, 7); ctx.fill(); }
        put(String(d), cx, cy, ds, { alpha: d === 1 || col % 6 ? 1 : 0.4, color: d === 1 ? '#FFFFFF' : colors.ink });
        if (d % 3) { ctx.save(); ctx.globalAlpha = 0.62; ctx.fillStyle = events[(d * 7) % 11 % 4]; roundRect(ctx, cx - cw * 0.36, cy + ds * 0.95, cw * 0.72, 11, 5.5); ctx.fill(); ctx.restore(); }
      }
    });

    // 사진 조각
    const blank = { empty: '#CFC3AE', emptyAlpha: 1 };
    /** 둥근 화면 모양으로 잘라 fn을 그린다. */
    const clipped = (x, y, w, h, r, fn) => { ctx.save(); roundRect(ctx, x, y, w, h, r); ctx.clip(); fn(); ctx.restore(); };
    const lit = (fn) => P.lifted(ctx, fn, { blur: 10, dy: 1, alpha: 0.55 });
    const draw = {
      window(p, m) {
        const bar = p.big ? 44 : 34, h = p.h + bar, y = -h / 2, r = 24, b = 7, size = p.big ? 25 : 20;
        plate(p.w, h, r, 'rgba(254,246,231,.76)', { blur: 40, dy: 18, alpha: 0.3 });
        clipped(-p.w / 2 + b, y, p.w - b * 2, h - b, r - b, () => photo(m, -p.w / 2 + b, y + bar, p.w - b * 2, p.h - b, blank));
        P.lights(ctx, -p.w / 2 + bar * 0.52 + b, y + bar / 2, bar * 0.165, colors.lights);
        put(m.label, 0, y + bar / 2, size, { color: colors.chromeInk });
      },
      // 유리 액자: 사진 아래에 이름표
      frame(p, m) {
        const b = 13, h = p.h + b * 2 + 44;
        plate(p.w + b * 2, h, 38, 'rgba(254,246,231,.62)');
        photo(m, -p.w / 2, -h / 2 + b, p.w, p.h + 6, { ...blank, radius: 27 });
        put(m.label, 0, h / 2 - 26, 25);
      },
      folder(p, m) {
        const fw = p.w + 34, front = 74, h = p.h + front * 0.62;
        P.at(ctx, 0, 26, 0, () => P.folderBack(ctx, fw, h - 26, colors.folder));
        photo(m, -p.w / 2, -h / 2, p.w, p.h, { ...blank, radius: 10 });
        P.at(ctx, 0, h / 2 - front / 2 + 26, 0, () => {
          P.glass(ctx, fw, front, 20, { back: haze, W, H, tint: 'rgba(190,162,115,.66)', shadow: { blur: 10, dy: -3, alpha: 0.2 } });
          put(m.label, 0, 1, 27, { color: '#FFFFFF' });
        });
      },
      phone(p, m) {
        P.phoneBody(ctx, p.w, p.h, colors.phone);
        photo(m, -p.w / 2, -p.h / 2, p.w, p.h, { ...blank, radius: 35 });
        P.island(ctx, -p.h / 2 + 11, p.w * 0.32);
        lit(() => {
          put(m.label, 0, -p.h / 2 + p.h * 0.155, p.w * 0.1, { color: '#FFFFFF', max: p.w * 0.8 });
          put(`${m.i + 1}:${state.year.slice(2)}`, 0, -p.h / 2 + p.h * 0.245, p.w * 0.31, { color: '#FFFFFF', max: p.w * 0.9, tracking: -0.02 });
          ctx.fillStyle = '#FFFFFF'; roundRect(ctx, -p.w * 0.17, p.h / 2 - 13, p.w * 0.34, 5, 2.5); ctx.fill();
        });
      },
      player(p, m) {
        const q = p.h - 44, x = -p.w / 2 + 22, tx = x + q + 26, tw = p.w / 2 - 28 - tx, mid = tx + tw / 2, u = p.h / 272;
        const on = '#FDF8EF', off = '#E2D5BD';
        plate(p.w, p.h, 44, SMOKE);
        photo(m, x, -q / 2, q, q, { ...blank, radius: 24 });
        put(m.label, tx, -p.h * 0.31, 34 * u, { color: on, align: 'left' });
        put(`${state.year} Recap`, tx, -p.h * 0.17, 24 * u, { color: off, align: 'left', weight: 400, max: tw });
        P.progress(ctx, tx, -p.h * 0.02, tw, (m.i + 1) / 12, on);
        put(`${m.i + 1}:00`, tx, p.h * 0.065, 17 * u, { color: off, align: 'left', weight: 400 });
        put('12:00', tx + tw, p.h * 0.065, 17 * u, { color: off, align: 'right', weight: 400 });
        P.transport(ctx, mid, p.h * 0.27, 24 * u, on);
      },
      tile(p, m) {
        const b = 10, r = p.w * 0.2;
        plate(p.w, p.h, r, 'rgba(254,246,231,.48)');
        photo(m, -p.w / 2 + b, -p.h / 2 + b, p.w - b * 2, p.h - b * 2, { ...blank, radius: r - b });
        lit(() => put(m.label, 0, p.h / 2 + 21, story ? 25 : 22, { color: '#FFFFFF' }));
      },
    };
    const scale = 1.02 - 0.02 * design.gap;
    for (const p of pieces) P.at(ctx, p.x, p.y, p.r, () => draw[p.k](p, months[rank(p.m[0])]), scale);

    // 말풍선. 글이 길어도 오른쪽 창에 닿지 않는 폭 안에서 줄어든다.
    const say = (str, side, y, color, ink) => {
      const s = L.say, t = fit(str, { font: bodyFont(design), size: s.size, min: 22, maxWidth: s.max, maxLines: 2, leading: 1.2 });
      if (!t.lines.length) return;
      const w = t.width + s.size * 1.4, h = Math.min(t.height + s.size * 0.8, 110);
      P.at(ctx, side < 0 ? 56 + w / 2 : s.right - w / 2, y, 0, () => { P.bubble(ctx, w, h, side, color); text(t, 0, -t.height / 2, { align: 'center', color: ink }); });
    };
    say(design.subtitle, -1, L.say.y, colors.gray, colors.grayInk);
    say(design.closing, 1, L.say.y2, colors.me, '#FFFFFF');

    // 화면 소품
    const sticker = {
      reactions: () => P.reactions(ctx, (s, x, color) => put(s, x, 0, 42, { color }), { card: colors.paper, on: colors.me, ink: '#958468' }),
      cursor: () => P.cursor(ctx, colors.ink),
      badge: () => { P.badge(ctx, 27, colors.accent); put(String(months.length), 0, 0, 30, { color: '#FFFFFF' }); },
      focus() {
        plate(270, 100, 50, 'rgba(254,246,231,.7)', { blur: 20, dy: 8, alpha: 0.28 });
        ctx.fillStyle = colors.me; ctx.beginPath(); ctx.arc(-85, 0, 34, 0, 7); ctx.fill();
        P.at(ctx, -85, 0, 0, () => P.moon(ctx, 19, '#FFFFFF', colors.me));
        put('좋은 한 해', -38, -17, 31, { align: 'left' });
        put('켬', -38, 21, 25, { color: '#8C7B60', align: 'left', weight: 400 });
      },
      alarm() {
        plate(290, 104, 34, SMOKE, { blur: 20, dy: 8, alpha: 0.3 });
        put('12:31', -122, -13, 50, { color: '#FDF8EF', align: 'left', weight: 400 });
        put(`안녕, ${Number(state.year) + 1}`, -121, 30, 20, { color: '#E8DCC6', align: 'left', weight: 400 });
        P.at(ctx, 91, 0, 0, () => P.toggle(ctx, 70, '#8D9469'));
      },
    };
    const some = design.frame === 'few' ? ['cursor', 'reactions'] : Object.keys(sticker);
    if (design.frame !== 'none') for (const [k, x, y, r, s, slot] of L.props) if (some.includes(k) && (slot == null || on.has(slot))) P.at(ctx, k === 'badge' ? tiles[0].x + tiles[0].w / 2 - 12 : x, y, r, sticker[k], s);
    ctx.restore();
    if (design.frame !== 'none') P.at(ctx, L.dock.x, L.dock.y, 0, () => P.dock(ctx, L.dock.few ? APPS_FEW : APPS, L.dock.u, (i) => colors.icons[i % 6],
      (s, y, size, color) => put(s, 0, y, size, { color }),
      (w, h) => plate(w, h, h * 0.3, 'rgba(254,246,231,.42)', { blur: 26, dy: 8, alpha: 0.2 })));
  },
};
