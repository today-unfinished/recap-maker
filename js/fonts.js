// 글꼴 목록과 로딩. 캔버스는 글꼴을 기다려 주지 않으므로 그리기 전에 명시적으로 불러온다.
const SANS = '"RM Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
const PAPER = `"RM Paperlogy",${SANS}`;

// title: 제목 글꼴 선택지에 보일지. tracking: 제목으로 쓸 때의 자간(em).
export const FONTS = {
  paper:      { name: '페이퍼로지',     stack: PAPER, weight: 600, tracking: -0.02, title: true },
  paperLight: { name: '페이퍼로지 라이트', stack: PAPER, weight: 300, tracking: -0.025, title: true },
  paperHeavy: { name: '페이퍼로지 헤비',  stack: PAPER, weight: 800, tracking: -0.025, title: true },
  sansBold:   { name: '프리텐다드',     stack: SANS, weight: 600, tracking: -0.02, title: true },
  serif:      { name: 'Cormorant',    stack: `"RM Cormorant",${SANS}`, weight: 400, tracking: -0.01, title: true },
  sans:       { name: '본문',          stack: SANS, weight: 400, tracking: 0 },
};
const fontOf = (id) => FONTS[id] || FONTS.sans;

export const fontCss = (id, size, { weight } = {}) => `${weight || fontOf(id).weight} ${size}px ${fontOf(id).stack}`;
export const titleTracking = (id) => fontOf(id).tracking;
/** 제목 외 문구의 글꼴. '모든 문구에 적용'을 켜면 제목 글꼴을 따른다. */
export const bodyFont = (design, fallback = 'sans') => (design.fontAll ? design.font : fallback);

/** state를 그리는 데 필요한 글꼴을 모두 불러온다. 하나라도 실패하면 reject. */
export function loadFontsFor(state, design) {
  const text = [design.title, design.subtitle, design.closing, design.issue, state.year,
    ...state.notes, 'JANFEBMRPYULGSOCTVD0123456789월 —.:/'].join('') || ' ';
  return Promise.all([fontCss(design.font, 40), fontCss('sans', 40), fontCss('sans', 40, { weight: 600 })]
    .map((css) => document.fonts.load(css, text)));
}

/** 기기에 있는 글꼴 파일을 등록한다. 파일은 이 탭의 메모리에만 있고 어디에도 전송·저장되지 않는다. */
let count = 0;
export async function addUserFont(file) {
  const family = `RM User ${++count}`;
  const face = new FontFace(family, await file.arrayBuffer());
  await face.load();
  document.fonts.add(face);
  const id = `user${count}`;
  FONTS[id] = { name: file.name.replace(/\.[^.]+$/, '').normalize('NFC').slice(0, 24), stack: `"${family}",${SANS}`, weight: 400, tracking: 0, title: true };
  return id;
}
