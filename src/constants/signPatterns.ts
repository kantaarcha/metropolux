import type { StationSignPattern } from '../types/transit';

export const STATION_SIGN_PATTERNS: Array<{
  id: StationSignPattern;
  group: 'basic' | 'intl' | 'thai';
  labelTh: string;
  labelEn: string;
}> = [
  { id: 'clean', group: 'basic', labelTh: 'เรียบสะอาด (ค่าเริ่มต้น)', labelEn: 'Clean (Default)' },
  { id: 'grid', group: 'intl', labelTh: 'สากล · ตารางโมเดิร์น', labelEn: 'Intl · Modern Grid' },
  { id: 'stripes', group: 'intl', labelTh: 'สากล · เส้นเฉียงไดนามิก', labelEn: 'Intl · Diagonal Stripes' },
  { id: 'chevron', group: 'intl', labelTh: 'สากล · ลูกศรแฮช', labelEn: 'Intl · Chevron' },
  { id: 'thai-kranok', group: 'thai', labelTh: 'ลายไทย · ลายกนก', labelEn: 'Thai · Kranok Flame' },
  { id: 'thai-prajamjam', group: 'thai', labelTh: 'ลายไทย · ลายประจำยาม', labelEn: 'Thai · Prajamjam' },
  { id: 'thai-diamond', group: 'thai', labelTh: 'ลายไทย · ข้าวหลามตัด', labelEn: 'Thai · Diamond Lattice' },
  { id: 'thai-wave', group: 'thai', labelTh: 'ลายไทย · ลายคลื่นน้ำ', labelEn: 'Thai · Thai Wave' },
];

function svgDataUrl(svg: string): string {
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

export function getSignPatternBackground(pattern?: StationSignPattern): string | undefined {
  switch (pattern) {
    case 'grid':
      return svgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M24 0H0v24" fill="none" stroke="white" stroke-opacity="0.10" stroke-width="1"/></svg>`
      );
    case 'stripes':
      return svgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><path d="M-5 20L20 -5M-5 5L5 -5M15 25L25 15" fill="none" stroke="white" stroke-opacity="0.09" stroke-width="2"/></svg>`
      );
    case 'chevron':
      return svgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="20" viewBox="0 0 28 20"><path d="M0 15L14 5L28 15" fill="none" stroke="white" stroke-opacity="0.09" stroke-width="1.6"/></svg>`
      );
    case 'thai-kranok':
      return svgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><path d="M18 3C13 9 11 15 18 22C25 15 23 9 18 3ZM6 21C11 21 15 26 18 33C21 26 25 21 30 21" fill="none" stroke="white" stroke-opacity="0.13" stroke-width="1.3" stroke-linejoin="round"/></svg>`
      );
    case 'thai-prajamjam':
      return svgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M16 4L20 12L28 16L20 20L16 28L12 20L4 16L12 12Z" fill="none" stroke="white" stroke-opacity="0.13" stroke-width="1.2"/><circle cx="16" cy="16" r="2.2" fill="white" fill-opacity="0.14"/></svg>`
      );
    case 'thai-diamond':
      return svgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><path d="M14 2L26 14L14 26L2 14Z" fill="none" stroke="white" stroke-opacity="0.11" stroke-width="1.2"/><path d="M14 8L20 14L14 20L8 14Z" fill="none" stroke="white" stroke-opacity="0.09" stroke-width="1"/></svg>`
      );
    case 'thai-wave':
      return svgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20" viewBox="0 0 40 20"><path d="M0 16Q10 4 20 16T40 16M0 8Q10 -2 20 8T40 8" fill="none" stroke="white" stroke-opacity="0.11" stroke-width="1.2"/></svg>`
      );
    default:
      return undefined;
  }
}
