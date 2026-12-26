// 새 템플릿은 파일을 하나 만들고 이 배열에 추가하면 UI와 저장에 자동으로 연결된다.
import collage from './collage.js';
import receipt from './receipt.js';

export const TEMPLATES = [collage, receipt];
export const DEFAULT_TEMPLATE = 'collage';
export const templateById = (id) => TEMPLATES.find((t) => t.id === id) || collage;
