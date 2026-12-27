import { useState } from 'react';
import { RotateCcw, Type, X } from 'lucide-react';
import type { AppFontFamily } from '../types/transit';
import { useTransitStore } from '../store/useTransitStore';

export const APP_FONT_OPTIONS: Array<{
  id: AppFontFamily;
  labelTh: string;
  labelEn: string;
  cssStack: string;
  noteTh?: string;
  noteEn?: string;
}> = [
  {
    id: 'google-sans',
    labelTh: 'Google Sans (ค่าเริ่มต้น)',
    labelEn: 'Google Sans (Default)',
    cssStack: "'Google Sans', 'Noto Sans Thai', -apple-system, BlinkMacSystemFont, sans-serif",
  },
  {
    id: 'noto-sans-thai-looped',
    labelTh: 'Noto Sans Thai Looped (Regular / Bold)',
    labelEn: 'Noto Sans Thai Looped (Regular / Bold)',
    cssStack: "'Noto Sans Thai Looped', 'Google Sans', 'Noto Sans Thai', sans-serif",
  },
  {
    id: 'browallia-new',
    labelTh: 'Browallia New (Regular / Bold)',
    labelEn: 'Browallia New (Regular / Bold)',
    cssStack: "'Browallia New', 'BrowalliaUPC', 'Noto Sans Thai Looped', 'Google Sans', sans-serif",
    noteTh: 'ใช้ฟอนต์ในเครื่องหากติดตั้งไว้',
    noteEn: 'Uses local system font if installed',
  },
  {
    id: 'graphik-th',
    labelTh: 'Graphik TH (Regular / Bold)',
    labelEn: 'Graphik TH (Regular / Bold)',
    cssStack: "'Graphik TH', 'Graphik Thai', 'Noto Sans Thai', 'Google Sans', sans-serif",
    noteTh: 'ใช้ฟอนต์ในเครื่องหากติดตั้งไว้',
    noteEn: 'Uses local system font if installed',
  },
  {
    id: 'saochingcha',
    labelTh: 'Saochingcha (Regular / Bold)',
    labelEn: 'Saochingcha (Regular / Bold)',
    cssStack: "'Saochingcha', 'Sao Chingcha', 'Noto Sans Thai', 'Google Sans', sans-serif",
    noteTh: 'ใช้ฟอนต์ในเครื่องหากติดตั้งไว้',
    noteEn: 'Uses local system font if installed',
  },
  {
    id: 'fc-sound',
    labelTh: 'FC Sound (Regular / Bold)',
    labelEn: 'FC Sound (Regular / Bold)',
    cssStack: "'FC Sound', 'FC Sound Regular', 'Noto Sans Thai', 'Google Sans', sans-serif",
    noteTh: 'ใช้ฟอนต์ในเครื่องหากติดตั้งไว้',
    noteEn: 'Uses local system font if installed',
  },
  {
    id: 'cm-prasanmit',
    labelTh: 'CMPrasanmit (ขยายอัตโนมัติ)',
    labelEn: 'CMPrasanmit (Auto-scaled)',
    cssStack: "'CMPrasanmit Scaled', 'CMPrasanmit', 'CM Prasanmit', 'Noto Sans Thai', 'Google Sans', sans-serif",
    noteTh: 'ขยายสัดส่วน 128% อัตโนมัติเพื่อให้ขนาดอ่านสบายขึ้น',
    noteEn: 'Auto-scaled to 128% for better readability',
  },
  {
    id: 'sarabun',
    labelTh: 'Sarabun (Regular / Bold)',
    labelEn: 'Sarabun (Regular / Bold)',
    cssStack: "'Sarabun', 'Noto Sans Thai', 'Google Sans', sans-serif",
  },
];

export function getFontCssStack(id?: AppFontFamily): string {
  return APP_FONT_OPTIONS.find((f) => f.id === id)?.cssStack ?? APP_FONT_OPTIONS[0].cssStack;
}

interface FontPreviewModalProps {
  open: boolean;
  onClose: () => void;
}

export function FontPreviewModal({ open, onClose }: FontPreviewModalProps) {
  const language = useTransitStore((s) => s.language);
  const fontFamily = useTransitStore((s) => s.fontFamily);
  const fontFamilyTh = useTransitStore((s) => s.fontFamilyTh);
  const fontFamilyEn = useTransitStore((s) => s.fontFamilyEn);
  const fontFamilyMeta = useTransitStore((s) => s.fontFamilyMeta);
  const setFontFamily = useTransitStore((s) => s.setFontFamily);
  const setFontFamilyRoles = useTransitStore((s) => s.setFontFamilyRoles);

  const [sampleTh, setSampleTh] = useState('สถานีกลางกรุงเทพอภิวัฒน์');
  const [sampleEn, setSampleEn] = useState('Krung Thep Aphiwat Central Terminal');
  const [sampleMeta, setSampleMeta] = useState('ชานชาลา 1 · ขบวนด่วนพิเศษ 9 · ถึง 06:30 น.');

  if (!open) return null;

  const thStack = getFontCssStack(fontFamilyTh || fontFamily);
  const enStack = getFontCssStack(fontFamilyEn || fontFamily);
  const metaStack = getFontCssStack(fontFamilyMeta || fontFamily);

  const applyAll = (f: AppFontFamily) => {
    setFontFamily(f);
    setFontFamilyRoles({ th: f, en: f, meta: f });
  };

  return (
    <div
      className="mp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={language === 'th' ? 'ทดลองและปรับฟอนต์' : 'Font Preview Studio'}
      onClick={onClose}
      style={{ zIndex: 1200 }}
    >
      <div
        className="mp-modal"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 520, width: 'min(94vw, 520px)' }}
      >
        <div className="mp-modal-head">
          <div className="mp-modal-title">
            <Type size={18} />
            <h2>{language === 'th' ? 'ลองปรับฟอนต์ & สถานีตัวอย่าง' : 'Font Studio & Preview'}</h2>
          </div>
          <button
            type="button"
            className="mp-mini-btn"
            onClick={onClose}
            aria-label={language === 'th' ? 'ปิด' : 'Close'}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '14px 16px 18px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Live Station Signboard Preview */}
          <div
            style={{
              borderRadius: 14,
              overflow: 'hidden',
              border: '1px solid rgba(148,163,184,0.28)',
              background: '#0f172a',
              color: '#f8fafc',
              boxShadow: '0 12px 28px rgba(15,23,42,0.28)',
            }}
          >
            <div
              style={{
                background: 'linear-gradient(135deg, #b91c1c 0%, #7f1d1d 100%)',
                padding: '7px 14px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontFamily: metaStack,
                fontSize: 11.5,
                fontWeight: 700,
                letterSpacing: '0.03em',
              }}
            >
              <span>RN01 · SRT</span>
              <span>{language === 'th' ? 'ตัวอย่างป้ายสถานี' : 'STATION SIGN PREVIEW'}</span>
            </div>
            <div
              style={{
                padding: '18px 16px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                textAlign: 'center',
                gap: 6,
              }}
            >
              <div
                style={{
                  fontFamily: thStack,
                  fontSize: 22,
                  fontWeight: 700,
                  lineHeight: 1.25,
                }}
              >
                {sampleTh || '—'}
              </div>
              <div
                style={{
                  fontFamily: enStack,
                  fontSize: 14.5,
                  fontWeight: 400,
                  color: '#cbd5e1',
                  lineHeight: 1.3,
                }}
              >
                {sampleEn || '—'}
              </div>
              <div
                style={{
                  marginTop: 4,
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.08)',
                  fontFamily: metaStack,
                  fontSize: 11.5,
                  fontWeight: 400,
                  color: '#e2e8f0',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {sampleMeta || '—'}
              </div>
            </div>
          </div>

          {/* Per-role font selectors */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label className="mp-setting-row" style={{ gap: 10 }}>
              <span>{language === 'th' ? 'ฟอนต์ใหญ่ (ไทย)' : 'Large (Thai)'}</span>
              <select
                className="mp-select-input mp-appearance-select"
                value={fontFamilyTh}
                onChange={(e) => {
                  const v = e.target.value as AppFontFamily;
                  setFontFamilyRoles({ th: v });
                  setFontFamily(v);
                }}
              >
                {APP_FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {language === 'th' ? f.labelTh : f.labelEn}
                  </option>
                ))}
              </select>
            </label>

            <label className="mp-setting-row" style={{ gap: 10 }}>
              <span>{language === 'th' ? 'ฟอนต์รอง (อังกฤษ)' : 'Secondary (EN)'}</span>
              <select
                className="mp-select-input mp-appearance-select"
                value={fontFamilyEn}
                onChange={(e) => setFontFamilyRoles({ en: e.target.value as AppFontFamily })}
              >
                {APP_FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {language === 'th' ? f.labelTh : f.labelEn}
                  </option>
                ))}
              </select>
            </label>

            <label className="mp-setting-row" style={{ gap: 10 }}>
              <span>{language === 'th' ? 'ฟอนต์เล็ก (กำกับ/รหัส)' : 'Small (Caption/Code)'}</span>
              <select
                className="mp-select-input mp-appearance-select"
                value={fontFamilyMeta}
                onChange={(e) => setFontFamilyRoles({ meta: e.target.value as AppFontFamily })}
              >
                {APP_FONT_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {language === 'th' ? f.labelTh : f.labelEn}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Editable sample texts */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              paddingTop: 8,
              borderTop: '1px solid var(--border)',
            }}
          >
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)' }}>
              {language === 'th' ? 'แก้ไขข้อความตัวอย่าง' : 'Edit sample text'}
            </span>
            <input
              type="text"
              className="mp-input"
              value={sampleTh}
              onChange={(e) => setSampleTh(e.target.value)}
              placeholder={language === 'th' ? 'ชื่อไทย' : 'Thai name'}
            />
            <input
              type="text"
              className="mp-input"
              value={sampleEn}
              onChange={(e) => setSampleEn(e.target.value)}
              placeholder={language === 'th' ? 'ชื่ออังกฤษ' : 'English name'}
            />
            <input
              type="text"
              className="mp-input"
              value={sampleMeta}
              onChange={(e) => setSampleMeta(e.target.value)}
              placeholder={language === 'th' ? 'ข้อความกำกับ' : 'Caption / metadata'}
            />
          </div>

          {/* Footer actions */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="mp-btn-ghost"
              onClick={() => applyAll('google-sans')}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12 }}
            >
              <RotateCcw size={13} />
              <span>{language === 'th' ? 'รีเซ็ตเป็น Google Sans' : 'Reset to Google Sans'}</span>
            </button>
            <button type="button" className="mp-btn-primary" onClick={onClose}>
              {language === 'th' ? 'เสร็จสิ้น' : 'Done'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
