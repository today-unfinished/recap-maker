import { TEMPLATES } from './templates/index.js';
import { state, design, template, photoCount, setYear, resetText, swapPhotos, SLOTS } from './store.js';
import { render, coverFit, coverIndex, monthLabel, resolveColors, RATIOS, MONTH_STYLES, TONES } from './render.js';
import { FONTS, fontCss, loadFontsFor, addUserFont } from './fonts.js';
import { loadPhoto, releasePhoto, describeErrors } from './photos.js';
import { makeImage, saveErrorText, canShare, download, inAppBrowser } from './export.js';

const $ = (id) => document.getElementById(id);
const app = $('app'), panel = $('panel'), sheet = $('sheet'), slotsEl = $('slots'), preview = $('preview');
const coarse = matchMedia('(pointer: coarse)').matches;
const ui = { tab: 'photo', selected: null, busy: null, dirty: false };
const buffer = document.createElement('canvas');
let layout = { slots: [] };

/** 작은 DOM 도우미: h('button.btn', { onclick }, '글자') */
function h(spec, props = {}, ...kids) {
  const [tag, ...cls] = spec.split('.');
  const el = document.createElement(tag);
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else if (k in el && !k.startsWith('aria')) el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter((x) => x != null && x !== false));
  return el;
}
const icon = (d) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${d}"/></svg>`; return t.content.firstChild; };

/* ───────── 미리보기 ───────── */
let queued = false, fontKey = '';
function draw() {
  if (queued) return;
  queued = true;
  // 가려진 창에서는 rAF가 오지 않을 수 있어 타이머를 함께 건다. 먼저 온 쪽이 한 번만 그린다.
  const run = () => { if (queued) { queued = false; paint(); } };
  requestAnimationFrame(run);
  setTimeout(run, 200);
}
function paint() {
  // 새로 필요한 글꼴이 있으면 불러온 뒤 다시 그린다.
  const d = design();
  const key = [d.font, d.title, d.subtitle, d.closing, d.issue, d.fontAll, ...state.notes].join('|');
  if (key !== fontKey) { fontKey = key; loadFontsFor(state, d).then(draw, () => { fontKey = ''; }); }
  // Safari는 DOM에 붙은 캔버스에서 커닝을 빠뜨린다. 저장과 같은 결과가 되도록 화면 밖에서 그려 옮긴다.
  layout = render(buffer, state);
  if (preview.width !== layout.W || preview.height !== layout.H) { preview.width = layout.W; preview.height = layout.H; }
  preview.getContext('2d').drawImage(buffer, 0, 0);
  sheet.style.setProperty('--r', layout.W / layout.H);
  sheet.style.setProperty('--ink', layout.colors.ink);
  syncSlots();
}
function changed({ panel: p = false } = {}) { ui.dirty = photoCount() > 0; draw(); if (p) buildPanel(); }

function syncSlots() {
  const focus = document.activeElement?.dataset?.slot;
  while (slotsEl.children.length > layout.slots.length) slotsEl.lastChild.remove();
  while (slotsEl.children.length < layout.slots.length) slotsEl.append(makeSlot());
  layout.slots.forEach((s, k) => {
    const el = slotsEl.children[k], has = !!state.photos[s.i];
    el.dataset.slot = s.i;
    el.className = `slot${has ? '' : ' empty'}${ui.selected === s.i ? ' on' : ''}`;
    el.setAttribute('aria-label', `${s.i + 1}월 ${has ? '사진 편집' : '사진 추가'}`);
    el.style.cssText = `left:${(s.x / layout.W) * 100}%;top:${(s.y / layout.H) * 100}%;width:${(s.w / layout.W) * 100}%;height:${(s.h / layout.H) * 100}%${s.rot ? `;transform:rotate(${s.rot}rad)` : ''}`;
    if (focus === String(s.i) && el !== document.activeElement && slotsEl.contains(document.activeElement)) el.focus({ preventScroll: true });
  });
}

/** 선택한 사진을 미리보기에서 끌어 옮기고, 두 손가락이나 휠로 확대한다. */
function makeSlot() {
  const el = h('button', { type: 'button' });
  const pts = new Map();
  let moved = false, pinch = 0;
  const idx = () => Number(el.dataset.slot);
  const shift = (mx, my) => {
    const p = state.photos[idx()], s = layout.slots.find((x) => x.i === idx());
    if (!p || !s) return;
    const cos = Math.cos(s.rot), sin = Math.sin(s.rot), dx = mx * cos + my * sin, dy = my * cos - mx * sin; // 기울어진 사진 기준의 방향
    const f = coverFit(p, s.w, s.h), k = layout.W / sheet.clientWidth;
    if (f.slackX > 0.5) p.px = clamp(p.px - (dx * k) / f.slackX, 0, 1);
    if (f.slackY > 0.5) p.py = clamp(p.py - (dy * k) / f.slackY, 0, 1);
    changed(); syncAdjust();
  };
  const zoom = (z) => { const p = state.photos[idx()]; if (!p) return; p.zoom = clamp(z, 1, 3); changed(); syncAdjust(); };
  const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };

  el.addEventListener('click', () => {
    if (moved) { moved = false; return; }
    if (!state.photos[idx()]) pick(idx()); else select(idx());
  });
  el.addEventListener('pointerdown', (e) => {
    moved = false;
    if (ui.selected !== idx() || !state.photos[idx()]) return;
    el.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) pinch = spread() / state.photos[idx()].zoom;
  });
  el.addEventListener('pointermove', (e) => {
    const last = pts.get(e.pointerId);
    if (!last) return;
    const dx = e.clientX - last.x, dy = e.clientY - last.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2 && pinch) zoom(spread() / pinch); else if (pts.size === 1) shift(dx, dy);
  });
  for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, (e) => { pts.delete(e.pointerId); pinch = 0; });
  el.addEventListener('wheel', (e) => {
    if (ui.selected !== idx() || !state.photos[idx()]) return;
    e.preventDefault();
    zoom(state.photos[idx()].zoom * Math.exp(-e.deltaY * 0.002));
  }, { passive: false });
  el.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
    if (d && ui.selected === idx()) { e.preventDefault(); shift(...d); }
  });
  return el;
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function select(i) {
  ui.selected = i;
  if (i != null) { ui.tab = 'photo'; app.classList.remove('closed'); }
  buildTabs(); buildPanel(); draw();
  panel.scrollTop = 0;
}

/* ───────── 사진 불러오기 ───────── */
const fileInput = $('file');
const iOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// iOS는 허용 형식에 HEIC가 없으면 사진을 JPG로 자동 변환해 넘겨준다.
fileInput.accept = 'image/jpeg,image/png,image/webp' + (iOS ? '' : ',image/heic,image/heif,.heic,.heif');
let target = null;
function pick(i = null) {
  if (ui.busy) return;
  target = i;
  fileInput.multiple = i == null;
  fileInput.value = '';
  fileInput.click();
}
fileInput.addEventListener('change', () => { if (fileInput.files.length) addFiles([...fileInput.files], target); });

/** at이 있으면 그 달을 교체하고, 없으면 빈 달을 1월부터 순서대로 채운다. */
async function addFiles(files, at = null) {
  if (ui.busy || !files.length) return;
  const free = state.photos.map((p, i) => (p ? -1 : i)).filter((i) => i >= 0);
  const queue = files.slice(0, SLOTS * 2);
  const errors = [];
  let done = 0, extra = 0;
  ui.busy = { now: 0, total: at == null ? Math.min(queue.length, free.length) : 1 };
  if (at == null && !free.length) { ui.busy = null; toast('12장이 모두 찼어요. 바꿀 사진을 골라 교체해 주세요.'); return; }
  ui.tab = 'photo'; app.classList.remove('closed'); buildTabs(); buildPanel();
  try {
    for (const file of queue) {
      if (at == null ? !free.length : done) { extra++; continue; }
      ui.busy.now = Math.min(ui.busy.total, done + errors.length + 1);
      buildPanel();
      try {
        const photo = await loadPhoto(file);
        const i = at ?? free.shift();
        const old = state.photos[i];
        state.photos[i] = photo;
        if (old) { if (state.coverId === old.id) state.coverId = photo.id; releasePhoto(old); }
        done++;
        changed();
      } catch (e) { errors.push(e); }
      await new Promise((r) => setTimeout(r)); // 진행 표시를 그릴 틈
    }
  } finally {
    extra += files.length - queue.length;
    ui.busy = null;
    buildPanel(); draw();
  }
  const msg = [describeErrors(errors), extra > 0 && `12장까지만 담을 수 있어 ${extra}장은 제외했어요.`].filter(Boolean).join(' ');
  if (msg) toast(msg, { ms: 7000 });
  else if (at == null) toast(`사진 ${done}장을 담았어요. 순서를 확인해 주세요.`);
}

function removePhotos(indexes, label) {
  const kept = indexes.map((i) => [i, state.photos[i]]).filter(([, p]) => p);
  const cover = state.coverId;
  if (!kept.length) return;
  for (const [i] of kept) state.photos[i] = null;
  ui.selected = null;
  changed({ panel: true });
  toast(label, {
    ms: 6000,
    action: ['되돌리기', () => {
      const lost = [];
      for (const [i, p] of kept) {
        const spot = state.photos[i] ? state.photos.indexOf(null) : i;
        if (spot >= 0) state.photos[spot] = p; else lost.push(p);
      }
      lost.forEach(releasePhoto);
      state.coverId = cover;
      changed({ panel: true });
    }],
    expire: () => kept.forEach(([, p]) => { if (!state.photos.includes(p)) releasePhoto(p); }),
  });
}

function move(from, to) {
  if (!swapPhotos(from, to)) return;
  if (ui.selected === from) ui.selected = to; else if (ui.selected === to) ui.selected = from;
  changed({ panel: true });
}

for (const t of ['dragenter', 'dragover']) addEventListener(t, (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); app.classList.add('dropping'); } });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) app.classList.remove('dropping'); });
addEventListener('drop', (e) => {
  e.preventDefault(); app.classList.remove('dropping');
  const files = [...(e.dataTransfer?.files || [])];
  const slot = e.target.closest?.('[data-slot]');
  addFiles(files, files.length === 1 && slot ? Number(slot.dataset.slot) : null);
});

/* ───────── 도구 패널 ───────── */
const TABS = [['photo', '사진'], ['text', '문구'], ['design', '디자인'], ['ratio', '비율']];
const wide = matchMedia('(min-width:860px),(orientation:landscape) and (max-height:520px) and (min-width:560px)');

function buildTemplates() {
  $('templates').replaceChildren(...TEMPLATES.map((t) => h('button', {
    type: 'button', 'aria-pressed': String(t.id === state.template),
    onclick: () => { state.template = t.id; buildTemplates(); changed({ panel: true }); },
  }, t.name, h('small', {}, t.hint))));
}
function buildTabs() {
  $('tabs').replaceChildren(...TABS.map(([id, name]) => h('button', {
    type: 'button', role: 'tab', id: `tab-${id}`, 'aria-selected': String(ui.tab === id && !app.classList.contains('closed')), 'aria-controls': 'panel',
    onclick: () => {
      // 열린 탭을 다시 누르면 패널을 접어 미리보기를 크게 본다.
      const closing = !wide.matches && ui.tab === id && !app.classList.contains('closed');
      app.classList.toggle('closed', closing);
      ui.tab = id;
      if (id !== 'photo') ui.selected = null;
      buildTabs(); buildPanel(); draw();
      panel.scrollTop = 0;
      $(`tab-${id}`).focus({ preventScroll: true });
    },
  }, name)));
}
function buildPanel() {
  const top = panel.scrollTop;
  panel.replaceChildren(...{ photo: photoPanel, text: textPanel, design: designPanel, ratio: ratioPanel }[ui.tab]().filter(Boolean));
  panel.scrollTop = top;
}

const choice = (label, on, onclick, extra = {}) => h('button.btn', { type: 'button', 'aria-pressed': String(on), onclick, ...extra }, label);
const group = (label, ...kids) => h('div.group', { role: 'group', 'aria-label': label }, h('div.legend', {}, label), ...kids);
function slider(label, { min, max, step = 1, value, unit = '%', disabled, id, oninput }) {
  const out = h('output', {}, `${Math.round(value)}${unit}`);
  const input = h('input', { type: 'range', min, max, step, disabled, id, 'aria-label': label });
  input.value = value;
  input.addEventListener('input', () => { out.textContent = `${Math.round(input.value)}${unit}`; oninput(Number(input.value)); });
  return h('label.slider', {}, h('span', {}, label), input, out);
}

/* 사진 탭 */
function photoPanel() {
  const n = photoCount(), i = ui.selected, p = i != null ? state.photos[i] : null;
  if (ui.busy) {
    const { now, total } = ui.busy;
    return [h('div.row', { role: 'status' }, `사진을 정리하고 있어요 (${now}/${total})`), h('div.progress', {}, h('i', { style: `width:${(now / total) * 100}%` })), tray()];
  }
  if (p) {
    const isCover = coverIndex(state) === i;
    return [
      h('div.row.tools', {},
        h('strong', {}, monthLabel(state, i)),
        h('button.icon', { type: 'button', 'aria-label': '앞으로 옮기기', disabled: i === 0, onclick: () => move(i, i - 1) }, icon('M12 4 6 10l6 6')),
        h('button.icon', { type: 'button', 'aria-label': '뒤로 옮기기', disabled: i === SLOTS - 1, onclick: () => move(i, i + 1) }, icon('m8 4 6 6-6 6')),
        template().usesCover && choice('대표', isCover, () => { state.coverId = p.id; changed({ panel: true }); }),
        h('button.btn', { type: 'button', onclick: () => pick(i) }, '교체'),
        h('button.btn', { type: 'button', onclick: () => removePhotos([i], '사진을 삭제했어요.') }, '삭제'),
        h('button.text', { type: 'button', onclick: () => select(null) }, '완료')),
      template().usesNotes && noteInput(i),
      ...adjusters(p, i), tray(),
    ];
  }
  return [
    h('div.row', {},
      n < SLOTS ? h('button.primary.grow', { type: 'button', onclick: () => pick() }, n ? `사진 더 담기 (${n}/12)` : '사진 고르기 (최대 12장)') : h('span.grow', {}, '12장을 모두 담았어요'),
      n > 0 && h('button.text', { type: 'button', onclick: () => removePhotos([...Array(SLOTS).keys()], '사진을 모두 비웠어요.') }, '전체 비우기')),
    tray(),
    h('p.hint', {}, !n ? '고른 순서대로 1월부터 담겨요. 사진은 서버로 전송되지 않고 이 기기에서만 처리돼요.'
      : `${coarse ? '길게 눌러 끌면' : '끌어다 놓으면'} 두 사진의 자리가 바뀌어요. 사진을 누르면 확대·위치${template().usesCover ? '·대표 사진' : ''}을 조절할 수 있어요.`),
  ];
}
function adjusters(p, i) {
  const s = layout.slots.find((x) => x.i === i);
  const f = s ? coverFit(p, s.w, s.h) : { slackX: 1, slackY: 1 };
  return [
    slider('확대', { id: 'adj-zoom', min: 100, max: 300, value: p.zoom * 100, oninput: (v) => { p.zoom = v / 100; changed(); requestAnimationFrame(syncAdjust); } }),
    slider('좌우 위치', { id: 'adj-x', min: 0, max: 100, value: p.px * 100, disabled: f.slackX < 1, oninput: (v) => { p.px = v / 100; changed(); } }),
    slider('상하 위치', { id: 'adj-y', min: 0, max: 100, value: p.py * 100, disabled: f.slackY < 1, oninput: (v) => { p.py = v / 100; changed(); } }),
  ];
}
function syncAdjust() {
  const p = state.photos[ui.selected], s = layout.slots.find((x) => x.i === ui.selected);
  if (!p || !s || !$('adj-zoom')) return;
  const f = coverFit(p, s.w, s.h);
  for (const [id, v, off] of [['adj-zoom', p.zoom * 100, false], ['adj-x', p.px * 100, f.slackX < 1], ['adj-y', p.py * 100, f.slackY < 1]]) {
    const el = $(id);
    if (document.activeElement !== el || Math.abs(el.value - v) > 1) el.value = v;
    el.disabled = off;
    el.nextElementSibling.textContent = `${Math.round(v)}%`;
  }
}

function tray() {
  const cover = template().usesCover && photoCount() ? coverIndex(state) : -1;
  const box = h('div.tray', {});
  state.photos.forEach((p, i) => {
    const b = h(`button${p ? '' : '.none'}${i === cover ? '.cover' : ''}`, {
      type: 'button', 'data-slot': i, 'aria-pressed': String(ui.selected === i), 'aria-label': `${i + 1}월 ${p ? '사진 편집' : '사진 추가'}`,
    }, h('span', {}, monthLabel(state, i)));
    if (p) {
      // 썸네일 캔버스는 하나뿐이므로 트레이를 다시 그릴 때마다 옮겨 붙인다.
      b.prepend(p.thumb);
    }
    trayPointer(b, i);
    box.append(b);
  });
  return box;
}
/** 마우스는 바로, 터치는 길게 눌러 끌기. 끌지 않으면 누르기로 처리한다. */
function trayPointer(b, i) {
  let start = null, timer = 0, ghost = null, over = null, suppress = false;
  const begin = () => {
    if (!state.photos[i] || !start) return;
    ghost = h('canvas.ghost');
    const t = state.photos[i].thumb;
    const s = Math.min(t.width, t.height);
    ghost.width = ghost.height = 128;
    ghost.getContext('2d').drawImage(t, (t.width - s) / 2, (t.height - s) / 2, s, s, 0, 0, 128, 128);
    document.body.append(ghost);
    b.classList.add('lift');
    b.setPointerCapture(start.id);
    place(start.x, start.y);
    navigator.vibrate?.(10);
  };
  const place = (x, y) => {
    ghost.style.left = `${x}px`; ghost.style.top = `${y}px`;
    const el = document.elementFromPoint(x, y)?.closest('[data-slot]');
    if (el !== over) { over?.classList.remove('over'); over = el && el !== b ? el : null; over?.classList.add('over'); }
  };
  const end = (drop) => {
    clearTimeout(timer);
    const to = over ? Number(over.dataset.slot) : null;
    if (ghost) { ghost.remove(); ghost = null; suppress = true; setTimeout(() => { suppress = false; }, 50); }
    over?.classList.remove('over'); over = null;
    b.classList.remove('lift');
    start = null;
    if (drop && to != null && to !== i) move(i, to);
  };
  b.addEventListener('pointerdown', (e) => {
    if (ui.busy || e.button) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    if (e.pointerType !== 'mouse') timer = setTimeout(begin, 280);
  });
  b.addEventListener('pointermove', (e) => {
    if (!start) return;
    if (ghost) { place(e.clientX, e.clientY); return; }
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 7) { if (e.pointerType === 'mouse') { begin(); if (ghost) place(e.clientX, e.clientY); } else { clearTimeout(timer); start = null; } }
  });
  b.addEventListener('pointerup', () => end(true));
  b.addEventListener('pointercancel', () => end(false));
  b.addEventListener('touchmove', (e) => { if (ghost) e.preventDefault(); }, { passive: false });
  b.addEventListener('contextmenu', (e) => { if (coarse) e.preventDefault(); });
  b.addEventListener('dragstart', (e) => e.preventDefault());
  b.addEventListener('click', () => { if (suppress || ui.busy) return; if (state.photos[i]) select(ui.selected === i ? null : i); else pick(i); });
}

/* 문구 탭 */
function textField(label, key, max) {
  const input = h('input', { type: 'text', maxLength: max, autocomplete: 'off', oninput: () => { design()[key] = input.value; changed(); } });
  input.value = design()[key];
  return h('label.field', {}, h('span', {}, label), input);
}
function noteInput(i) {
  const input = h('input', { type: 'text', maxLength: 40, autocomplete: 'off', enterKeyHint: 'next', 'aria-label': `${i + 1}월 추억`, placeholder: i === 0 || ui.tab === 'photo' ? '예) 처음 본 겨울 바다' : '',
    oninput: () => { state.notes[i] = input.value; changed(); },
    onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); (panel.querySelectorAll('.notes input')[i + 1] || document.body).focus?.(); if (ui.tab === 'photo') input.blur(); } } });
  input.value = state.notes[i];
  return input;
}
function textPanel() {
  const t = template();
  const year = h('input', { type: 'text', inputMode: 'numeric', maxLength: 4, autocomplete: 'off',
    oninput: () => { year.value = year.value.replace(/\D/g, ''); if (setYear(year.value)) { changed(); buildPanel(); panel.querySelector('input').focus({ preventScroll: true }); } },
    onblur: () => { year.value = state.year; } });
  year.value = state.year;
  return [
    h('div.pair', {}, h('label.field', {}, h('span', {}, '연도'), year), textField('메인 타이틀', 'title', 60)),
    textField(t.id === 'receipt' ? '날짜 · 보조 타이틀' : '보조 타이틀', 'subtitle', 80),
    t.defaults.issue && textField('상단 문구', 'issue', 60),
    textField('마지막 문구', 'closing', 60),
    t.usesNotes && group('달마다 짧은 추억', h('div.notes', {}, state.notes.map((_, i) => h('label', {}, h('span', {}, monthLabel(state, i)), noteInput(i))))),
    h('div.row', {}, h('button.text', { type: 'button', onclick: () => { resetText(); changed({ panel: true }); } }, '기본 문구로 되돌리기')),
  ];
}

/* 디자인 탭 */
function designPanel() {
  const t = template(), d = design(), c = resolveColors(t, d);
  const set = (k, v) => () => { d[k] = v; changed({ panel: true }); };
  const color = (label, key) => {
    const input = h('input', { type: 'color', oninput: () => { d[key] = input.value; changed(); } });
    input.value = c[key].toLowerCase();
    return h('label.color', {}, input, label);
  };
  return [
    t.themes.length > 1 && group('컬러 테마', h('div.choices', {}, t.themes.map((th) => {
      const { bg, ink, paper, accent, strip } = th.colors;
      return h('button.theme', { type: 'button', 'aria-pressed': String(d.theme === th.id && !d.bg && !d.ink),
        onclick: () => { d.theme = th.id; d.bg = d.ink = null; changed({ panel: true }); } },
      h('i', {}, ...[bg, paper || accent, strip && strip !== ink ? strip : ink].map((x) => h('b', { style: `background:${x}` }))), th.name);
    }))),
    group('사진 톤', h('div.choices', {}, Object.entries(TONES).map(([id, x]) => choice(x.name, state.tone === id, () => { state.tone = id; changed({ panel: true }); })))),
    group('직접 고르기', h('div.choices', {}, color('배경색', 'bg'), color('글자색', 'ink'))),
    group('제목 글꼴', h('div.choices', {}, Object.entries(FONTS).filter(([, f]) => f.title).map(([id, f]) => choice(f.name, d.font === id, set('font', id), { style: `font:${fontCss(id, 16).replace(/"/g, "'")}` })),
      h('button.btn', { type: 'button', onclick: () => { fontInput.value = ''; fontInput.click(); } }, '+ 내 글꼴 파일')),
    h('label.check', {}, h('input', { type: 'checkbox', checked: d.fontAll, onchange: (e) => { d.fontAll = e.target.checked; changed(); } }), '보조 문구와 추억에도 적용')),
    group('크기와 간격',
      slider('제목 크기', { min: 60, max: 140, value: d.titleScale * 100, oninput: (v) => { d.titleScale = v / 100; changed(); } }),
      slider('사진 간격', { min: 0, max: 250, value: d.gap * 100, oninput: (v) => { d.gap = v / 100; changed(); } })),
    group(t.frameLabel, h('div.choices', {}, t.frames.map((f) => choice(f.name, d.frame === f.id, set('frame', f.id))))),
    group('월 표시', h('div.choices', {}, Object.entries(MONTH_STYLES).map(([id, m]) => choice(m.name, state.monthStyle === id, () => { state.monthStyle = id; changed({ panel: true }); })))),
    group('사진이 없는 달', h('div.choices', {},
      choice('빈 프레임 표시', state.showEmpty, () => { state.showEmpty = true; changed({ panel: true }); }),
      choice('숨기고 다시 배치', !state.showEmpty, () => { state.showEmpty = false; changed({ panel: true }); }))),
  ];
}

const fontInput = $('font-file');
fontInput.addEventListener('change', async () => {
  let ok = 0, last = null;
  const files = [...fontInput.files];
  for (const f of files) { try { last = await addUserFont(f); ok++; } catch (e) { console.warn(e); } }
  if (last) { design().font = last; changed(); if (ui.tab === 'design') buildPanel(); }
  toast(ok === files.length ? '글꼴을 적용했어요. 이 기기에서만 쓰이고, 새로고침하면 다시 골라야 해요.' : `글꼴 ${files.length - ok}개를 읽지 못했어요. TTF, OTF, WOFF 파일인지 확인해 주세요.`, { ms: 6000 });
});

/* 비율 탭 */
function ratioPanel() {
  return [
    group('이미지 비율', h('div.choices', {}, Object.entries(RATIOS).map(([id, r]) => choice(`${r.name}  ${r.label}`, state.ratio === id, () => { state.ratio = id; changed({ panel: true }); })))),
    group('파일 형식', h('div.choices', {},
      choice('PNG 고화질', state.format === 'png', () => { state.format = 'png'; buildPanel(); }),
      choice('JPG 작은 용량', state.format === 'jpg', () => { state.format = 'jpg'; buildPanel(); }))),
    h('p.hint', {}, `${RATIOS[state.ratio].w} × ${RATIOS[state.ratio].h}px로 저장돼요. 비율마다 배치가 새로 맞춰져요.`),
  ];
}

/* ───────── 알림과 저장 ───────── */
let toastTimer = 0, toastExpire = null;
function toast(msg, { ms = 3500, action, expire } = {}) {
  clearTimeout(toastTimer);
  toastExpire?.();
  toastExpire = expire || null;
  const el = $('toast');
  const close = () => { el.hidden = true; const f = toastExpire; toastExpire = null; f?.(); };
  el.replaceChildren(h('span', {}, msg), ...(action ? [h('button', { type: 'button', onclick: () => { clearTimeout(toastTimer); action[1](); close(); } }, action[0])] : []));
  el.hidden = false;
  toastTimer = setTimeout(close, ms);
}

let result = null;
$('save').addEventListener('click', async () => {
  const btn = $('save');
  if (btn.disabled) return;
  if (ui.busy) { toast('사진을 다 담은 뒤에 저장할 수 있어요.'); return; }
  if (!photoCount()) { toast('먼저 사진을 한 장 이상 담아 주세요.'); ui.tab = 'photo'; app.classList.remove('closed'); buildTabs(); buildPanel(); return; }
  btn.disabled = true;
  btn.textContent = '저장 중…';
  await new Promise((r) => setTimeout(r, 30));
  try {
    const file = await makeImage();
    if (result) URL.revokeObjectURL(result.url);
    result = { file, url: URL.createObjectURL(file) };
    ui.dirty = false;
    // 공유 창은 사용자의 새 터치가 있어야 열리므로 모바일은 결과 화면을 거친다.
    if (coarse || inAppBrowser()) showResult(); else { download(file, result.url); toast(`${file.name} 파일을 저장했어요.`); }
  } catch (e) {
    console.error(e);
    toast(saveErrorText(e), { ms: 7000 });
  } finally { btn.disabled = false; btn.textContent = '저장'; }
});
function showResult() {
  const share = canShare(result.file), inApp = inAppBrowser();
  $('result-img').src = result.url;
  $('result-share').hidden = !share;
  $('result-download').className = share ? '' : 'primary';
  $('result-tip').textContent = inApp ? '앱 안의 브라우저에서는 저장이 막힐 수 있어요. 메뉴에서 Safari나 Chrome으로 열어 주세요.'
    : iOS ? `${share ? '공유 창에서 ‘이미지 저장’을 고르거나, ' : ''}이미지를 길게 눌러 저장하세요.` : share ? '공유하거나 파일로 내려받으세요.' : '파일로 내려받으세요.';
  $('result').showModal();
}
$('result-share').addEventListener('click', async () => {
  try { await navigator.share({ files: [result.file] }); }
  catch (e) { if (e.name !== 'AbortError') { $('result-tip').textContent = '공유 창을 열지 못했어요. 파일로 내려받아 주세요.'; $('result-share').hidden = true; $('result-download').className = 'primary'; } }
});
$('result-download').addEventListener('click', () => download(result.file, result.url));
$('result-close').addEventListener('click', () => $('result').close());
addEventListener('beforeunload', (e) => { if (ui.dirty) { e.preventDefault(); e.returnValue = ''; } });

/* ───────── 화면 높이와 키보드 ───────── */
const vv = window.visualViewport;
function fitViewport() {
  const typing = !!document.activeElement?.matches?.('input[type=text]') && coarse;
  const kb = typing && vv && vv.scale === 1 && window.innerHeight - vv.height > 120;
  const short = typing && window.innerHeight < 480;
  app.classList.toggle('typing', !!(kb || short) && !wide.matches);
  document.documentElement.style.setProperty('--vh', kb ? `${vv.height}px` : '100dvh');
  app.style.top = kb ? `${vv.offsetTop}px` : '';
  if (kb || short) document.activeElement.scrollIntoView({ block: 'nearest' });
}
vv?.addEventListener('resize', fitViewport);
vv?.addEventListener('scroll', fitViewport);
addEventListener('focusin', () => setTimeout(fitViewport, 60));
addEventListener('focusout', () => setTimeout(fitViewport, 60));
addEventListener('pageshow', draw); // iOS가 탭을 되살릴 때 캔버스를 다시 그린다.

buildTemplates(); buildTabs(); buildPanel(); paint();
