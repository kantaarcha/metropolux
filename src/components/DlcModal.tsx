import { createPortal } from 'react-dom';
import { Check, Layers, Package, Sparkles, X } from 'lucide-react';
import { useTransitStore } from '../store/useTransitStore';
import { ModeIcon } from './ModeIcon';
import { TRANSLATIONS } from '../i18n/translations';
import type { TransitMode } from '../types/transit';

export interface DlcPack {
  id: string;
  isBase?: boolean;
  nameTh: string;
  nameEn: string;
  taglineTh: string;
  taglineEn: string;
  modes: TransitMode[];
  accent: string;
  gradient: string;
  badgeTh: string;
  badgeEn: string;
}

export const DLC_PACKS: DlcPack[] = [
  {
    id: 'core-metro',
    isBase: true,
    nameTh: 'Metropolux Core · รถไฟฟ้า',
    nameEn: 'Metropolux Core · Metro',
    taglineTh: 'ระบบหลักของ Metropolux — รถไฟฟ้าสายเมือง สถานีเชื่อม LED และแผนผังสาย',
    taglineEn: 'Core Metropolux experience — urban metro lines, interchanges, LED & strip maps.',
    modes: ['metro'],
    accent: '#2563eb',
    gradient: 'linear-gradient(135deg, #1d4ed8 0%, #0ea5e9 100%)',
    badgeTh: 'ตัวเกมหลัก',
    badgeEn: 'BASE GAME',
  },
  {
    id: 'dlc-train',
    nameTh: 'Railways Expansion · รถไฟ',
    nameEn: 'Railways Expansion · Train',
    taglineTh: 'รถไฟทางไกล–ชานเมือง ตารางเวลา TTS ละเอียด ชานชาลา และสถานีผ่านไม่จอด',
    taglineEn: 'Intercity & commuter rail with detailed TTS timetables, delays & pass-through stops.',
    modes: ['train'],
    accent: '#ef4444',
    gradient: 'linear-gradient(135deg, #b91c1c 0%, #f97316 100%)',
    badgeTh: 'DLC ฟรี',
    badgeEn: 'FREE DLC',
  },
  {
    id: 'dlc-tram',
    nameTh: 'Tramways Pack · รถราง',
    nameEn: 'Tramways Pack · Tram',
    taglineTh: 'รถรางสมัยใหม่และเส้นทางรางระยะสั้นเชื่อมย่านเมือง',
    taglineEn: 'Modern streetcars and short urban tram loops connecting neighborhoods.',
    modes: ['tram'],
    accent: '#f59e0b',
    gradient: 'linear-gradient(135deg, #d97706 0%, #facc15 100%)',
    badgeTh: 'DLC ฟรี',
    badgeEn: 'FREE DLC',
  },
  {
    id: 'dlc-bus',
    nameTh: 'City Bus Pack · รถเมล์',
    nameEn: 'City Bus Pack · Bus',
    taglineTh: 'สายรถประจำทางหลักและสายป้อนเข้าสถานีรถไฟฟ้า (Feeder)',
    taglineEn: 'Main city bus routes and station feeder lines across your network.',
    modes: ['bus'],
    accent: '#10b981',
    gradient: 'linear-gradient(135deg, #047857 0%, #34d399 100%)',
    badgeTh: 'DLC ฟรี',
    badgeEn: 'FREE DLC',
  },
  {
    id: 'dlc-ferry',
    nameTh: 'River & Ferry Pack · เรือโดยสาร',
    nameEn: 'River & Ferry Pack · Ferry',
    taglineTh: 'เส้นทางเรือด่วน ท่าเรือข้ามฟาก พร้อมสีธงประจำสาย',
    taglineEn: 'River express boats, piers, and color-coded flag badges.',
    modes: ['ferry'],
    accent: '#0ea5e9',
    gradient: 'linear-gradient(135deg, #0369a1 0%, #38bdf8 100%)',
    badgeTh: 'DLC ฟรี',
    badgeEn: 'FREE DLC',
  },
  {
    id: 'dlc-thai-local',
    nameTh: 'Thai Local Pack · ขนส่งท้องถิ่นไทย',
    nameEn: 'Thai Local Pack · Local Transit',
    taglineTh: 'รวมรถตู้ สองแถว รถแดง ซูบารุ และป๊อปบัส ครบในแพ็กเดียว',
    taglineEn: 'Bundle of Van, Songthaew, Red Truck, Subaru, and Pop Bus.',
    modes: ['van', 'songthaew', 'redtruck', 'subaru', 'popbus'],
    accent: '#8b5cf6',
    gradient: 'linear-gradient(135deg, #6d28d9 0%, #ec4899 100%)',
    badgeTh: 'DLC ฟรี',
    badgeEn: 'FREE DLC',
  },
];

export function DlcModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const language = useTransitStore((s) => s.language);
  const enabledDlcIds = useTransitStore((s) => s.enabledDlcIds);
  const setDlcEnabled = useTransitStore((s) => s.setDlcEnabled);
  const setEnabledDlcs = useTransitStore((s) => s.setEnabledDlcs);
  const t = TRANSLATIONS[language];

  if (!open) return null;

  const isPackEnabled = (pack: DlcPack) => enabledDlcIds.includes(pack.id);

  const enabledCount = DLC_PACKS.filter(isPackEnabled).length;

  const togglePack = (pack: DlcPack) => {
    const next = !isPackEnabled(pack);
    setDlcEnabled(pack.id, pack.modes, next);
  };

  const enableAll = () => {
    const allIds = DLC_PACKS.map((p) => p.id);
    const allModes = DLC_PACKS.flatMap((p) => p.modes);
    setEnabledDlcs(allIds, allModes, allModes);
  };

  const resetCorePlusRail = () => {
    const allModes = DLC_PACKS.flatMap((p) => p.modes);
    setEnabledDlcs(['core-metro', 'dlc-train'], ['metro', 'train'], allModes);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={language === 'th' ? 'คลัง DLC ประเภทขนส่ง' : 'Transit DLC Store'}
      className="mp-dlc-backdrop"
      onClick={onClose}
    >
      <div className="mp-dlc-card" onClick={(e) => e.stopPropagation()}>
        <div className="mp-dlc-head">
          <div className="mp-dlc-title-wrap">
            <span className="mp-dlc-head-icon">
              <Package size={18} />
            </span>
            <div>
              <h2>
                {language === 'th' ? 'คลัง DLC · ประเภทการขนส่ง' : 'Metropolux DLC Store'}
              </h2>
              <p>
                {language === 'th'
                  ? 'เลือกเปิดแพ็กเสริมได้ซ้อนกัน เพื่อกรองและแสดงผลบนแผนที่'
                  : 'Stack multiple transit expansions freely to filter and display on the map.'}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="mp-dlc-count-pill">
              <Layers size={12} />
              <span>
                {enabledCount} / {DLC_PACKS.length}
              </span>
            </span>
            <button
              type="button"
              className="mp-mini-btn"
              onClick={onClose}
              aria-label={language === 'th' ? 'ปิด' : 'Close'}
              style={{ color: '#cbd5e1' }}
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="mp-dlc-body">
          <div className="mp-dlc-grid">
            {DLC_PACKS.map((pack) => {
              const active = isPackEnabled(pack);
              return (
                <div
                  key={pack.id}
                  className={`mp-dlc-item ${active ? 'is-active' : ''} ${
                    pack.isBase ? 'is-base' : ''
                  }`}
                >
                  <div
                    className="mp-dlc-item-banner"
                    style={{ backgroundImage: pack.gradient }}
                  >
                    <div className="mp-dlc-item-icons">
                      {pack.modes.slice(0, 3).map((m) => (
                        <span key={m} className="mp-dlc-mode-orb">
                          <ModeIcon mode={m} size={15} />
                        </span>
                      ))}
                    </div>
                    <span className="mp-dlc-item-badge">
                      {language === 'th' ? pack.badgeTh : pack.badgeEn}
                    </span>
                  </div>

                  <div className="mp-dlc-item-content">
                    <h3>{language === 'th' ? pack.nameTh : pack.nameEn}</h3>
                    <p>{language === 'th' ? pack.taglineTh : pack.taglineEn}</p>

                    <div className="mp-dlc-mode-chips">
                      {pack.modes.map((m) => (
                        <span key={m} className="mp-dlc-chip">
                          <ModeIcon mode={m} size={11} />
                          <span>{t.modes[m]}</span>
                        </span>
                      ))}
                    </div>

                    <div className="mp-dlc-item-footer">
                      <span className="mp-dlc-price">
                        {pack.isBase
                          ? language === 'th'
                            ? 'รวมอยู่ในระบบ'
                            : 'Included'
                          : language === 'th'
                            ? 'ฟรี'
                            : 'FREE'}
                      </span>
                      <button
                        type="button"
                        className={`mp-dlc-toggle-btn ${active ? 'is-on' : ''}`}
                        onClick={() => togglePack(pack)}
                      >
                        {active ? (
                          <>
                            <Check size={13} />
                            <span>
                              {language === 'th' ? 'กำลังใช้งาน' : 'Active'}
                            </span>
                          </>
                        ) : (
                          <>
                            <Sparkles size={13} />
                            <span>
                              {language === 'th' ? 'เปิดใช้งาน' : 'Enable DLC'}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mp-dlc-foot">
          <span className="mp-dlc-foot-note">
            {language === 'th'
              ? 'เปิดซ้อนกันได้ทุกแพ็ก • ไม่มีค่าใช้จ่ายจริง • ตัวกรองเชื่อมกับแถบซ้ายมือทันที'
              : 'All packs are free and stackable — changes sync instantly with map filters.'}
          </span>
          <div className="mp-dlc-foot-actions">
            <button
              type="button"
              className="mp-dlc-foot-btn"
              onClick={resetCorePlusRail}
            >
              {language === 'th' ? 'รถไฟฟ้า + รถไฟ' : 'Metro + Train'}
            </button>
            <button
              type="button"
              className="mp-dlc-foot-btn is-primary"
              onClick={enableAll}
            >
              {language === 'th' ? 'เปิดทั้งหมด' : 'Enable All'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
