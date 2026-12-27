import { useState } from 'react';
import { Compass, Radio, Users, X } from 'lucide-react';
import { getActiveStationList, getLineStationIds, useTransitStore } from '../store/useTransitStore';
import type { PassengerQuest, QuestDifficulty } from '../types/transit';
import { panToKeepingZoom } from '../utils/mapBridge';

export function formatCompactPassengers(count: number): string {
  const n = Math.max(0, Math.floor(count));
  if (n >= 1_000_000) {
    const val = n / 1_000_000;
    return `${val >= 10 ? val.toFixed(1).replace(/\.0$/, '') : val.toFixed(2).replace(/\.?0+$/, '')}M`;
  }
  if (n >= 1_000) {
    const val = n / 1_000;
    return `${val >= 100 ? Math.round(val) : val >= 10 ? val.toFixed(1).replace(/\.0$/, '') : val.toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(n);
}

const DIFFICULTY_META: Record<
  QuestDifficulty,
  {
    labelTh: string;
    labelEn: string;
    descTh: string;
    descEn: string;
    color: string;
  }
> = {
  easy: {
    labelTh: 'ง่าย',
    labelEn: 'Easy',
    descTh: 'สายเดียวกัน ระยะปานกลาง (3–6 สถานี)',
    descEn: 'Same line, moderate trip (3–6 stops)',
    color: '#16a34a',
  },
  medium: {
    labelTh: 'กลาง',
    labelEn: 'Medium',
    descTh: 'ระยะไกล (6–12 สถานี) หรือข้ามสายปนประเภท',
    descEn: 'Long trip (6–12 stops) or cross-line mixed modes',
    color: '#d97706',
  },
  hard: {
    labelTh: 'ยาก',
    labelEn: 'Hard',
    descTh: 'ระยะไกลมาก (10+ สถานี) / ข้ามสายปนรถไฟ–รถไฟฟ้า',
    descEn: 'Very long (10+ stops) / cross-network train & metro',
    color: '#dc2626',
  },
};

export function QuestPanel({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const language = useTransitStore((s) => s.language);
  const stations = useTransitStore((s) => s.stations);
  const lines = useTransitStore((s) => s.lines);
  const activeQuest = useTransitStore((s) => s.activeQuest);
  const questPassengersDelivered = useTransitStore((s) => s.questPassengersDelivered);
  const questCompletedCount = useTransitStore((s) => s.questCompletedCount);
  const setActiveQuest = useTransitStore((s) => s.setActiveQuest);
  const setSelectedStationId = useTransitStore((s) => s.setSelectedStationId);

  const [difficulty, setDifficulty] = useState<QuestDifficulty>('easy');

  if (!open) return null;

  const activeStations = getActiveStationList(stations, lines);
  const lineList = Object.values(lines).filter((l) => getLineStationIds(l).length >= 2);

  const getStName = (id: string) => {
    const st = stations[id];
    if (!st) return id;
    return (language === 'th' ? st.nameTh : st.nameEn) || st.nameTh || st.nameEn || st.code || id;
  };

  const randInt = (min: number, max: number) =>
    min + Math.floor(Math.random() * Math.max(1, max - min + 1));

  const handleGenerateQuest = () => {
    if (activeStations.length < 2) return;

    const getStoppingIds = (ln: (typeof lineList)[number]) => {
      const sk = new Set(ln.skippedStationIds ?? []);
      const ids = getLineStationIds(ln);
      const stopping = ids.filter((id) => !sk.has(id));
      return stopping.length >= 2 ? stopping : ids;
    };

    const pickSameLine = (minHops: number, maxHops: number) => {
      const candidates = lineList.filter((l) => getStoppingIds(l).length - 1 >= minHops);
      const ln =
        candidates.length > 0
          ? candidates[Math.floor(Math.random() * candidates.length)]
          : lineList[Math.floor(Math.random() * lineList.length)];
      if (!ln) return null;
      const ids = getStoppingIds(ln);
      const maxStart = ids.length - 1;
      const pairs: Array<[string, string, number]> = [];
      for (let i = 0; i <= maxStart; i++) {
        for (let j = 0; j <= maxStart; j++) {
          if (i === j) continue;
          const hops = Math.abs(j - i);
          if (hops >= minHops && hops <= maxHops) {
            pairs.push([ids[i], ids[j], hops]);
          }
        }
      }
      if (pairs.length === 0) {
        return {
          origin: ids[0],
          dest: ids[ids.length - 1],
          hops: ids.length - 1,
          modeHint: ln.mode,
          mixedModes: false,
        };
      }
      const [origin, dest, hops] = pairs[Math.floor(Math.random() * pairs.length)];
      return { origin, dest, hops, modeHint: ln.mode, mixedModes: false };
    };

    const pickCrossNetwork = (preferDifferentMode: boolean) => {
      const modesPresent = new Set(lineList.map((l) => l.mode));
      const a = lineList[Math.floor(Math.random() * lineList.length)];
      if (!a) return null;
      const otherLines = lineList.filter((l) =>
        preferDifferentMode && modesPresent.size > 1 ? l.mode !== a.mode : l.id !== a.id
      );
      const b =
        otherLines.length > 0
          ? otherLines[Math.floor(Math.random() * otherLines.length)]
          : a;
      const aIds = getStoppingIds(a);
      const bIds = getStoppingIds(b);
      const origin = aIds[Math.floor(Math.random() * aIds.length)];
      const destCandidates = bIds.filter((id) => id !== origin);
      if (destCandidates.length === 0) return null;
      const dest = destCandidates[Math.floor(Math.random() * destCandidates.length)];
      return {
        origin,
        dest,
        hops: 6,
        modeHint: a.mode === b.mode ? a.mode : undefined,
        mixedModes: a.mode !== b.mode,
      };
    };

    let chosen:
      | {
          origin: string;
          dest: string;
          hops: number;
          modeHint?: PassengerQuest['modeHint'];
          mixedModes: boolean;
        }
      | null = null;

    if (lineList.length > 0) {
      if (difficulty === 'easy') {
        chosen = pickSameLine(3, 6);
      } else if (difficulty === 'medium') {
        const tryCross = lineList.length >= 2 && Math.random() < 0.6;
        chosen = tryCross ? pickCrossNetwork(false) : pickSameLine(6, 12);
      } else {
        const tryCross = lineList.length >= 2 && Math.random() < 0.85;
        chosen = tryCross ? pickCrossNetwork(true) : pickSameLine(10, 99);
      }
    }

    if (!chosen) {
      const a = Math.floor(Math.random() * activeStations.length);
      let b = Math.floor(Math.random() * activeStations.length);
      if (b === a) b = (a + 1) % activeStations.length;
      chosen = {
        origin: activeStations[a].id,
        dest: activeStations[b].id,
        hops: 1,
        mixedModes: false,
      };
    }

    const passengers =
      difficulty === 'easy'
        ? randInt(80, 250)
        : difficulty === 'medium'
          ? randInt(300, 1200)
          : randInt(1200, 4500);

    setActiveQuest({
      id: `q_${Date.now()}`,
      originStationId: chosen.origin,
      destStationId: chosen.dest,
      passengers,
      difficulty,
      modeHint: chosen.modeHint,
      mixedModes: chosen.mixedModes,
      boarded: false,
    });
  };

  const jumpTo = (sid: string) => {
    const st = stations[sid];
    if (!st) return;
    setSelectedStationId(sid);
    panToKeepingZoom(st.coordinates);
  };

  const activeDiff = activeQuest?.difficulty ?? 'easy';
  const activeDiffMeta = DIFFICULTY_META[activeDiff];

  const getModeLabel = (q: PassengerQuest) => {
    if (q.mixedModes) return language === 'th' ? 'ปนประเภท' : 'Mixed';
    if (q.modeHint === 'train') return language === 'th' ? 'รถไฟ' : 'Train';
    if (q.modeHint === 'metro') return language === 'th' ? 'รถไฟฟ้า' : 'Metro';
    return language === 'th' ? 'ทุกประเภท' : 'Any mode';
  };

  return (
    <div
      className="mp-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={language === 'th' ? 'ภารกิจรับ–ส่งประชาชน' : 'Passenger Quests'}
      onClick={onClose}
      style={{ zIndex: 1100 }}
    >
      <div
        className="mp-modal"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 420, width: 'min(92vw, 420px)' }}
      >
        <div className="mp-modal-head">
          <div className="mp-modal-title">
            <Compass size={18} />
            <h2>{language === 'th' ? 'ภารกิจรับ–ส่งประชาชน' : 'Passenger Quests'}</h2>
          </div>
          <button type="button" className="mp-mini-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '14px 16px 18px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Stats strip (no level / no XP) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: 8,
            }}
          >
            <div className="mp-tt-stat">
              <span>{language === 'th' ? 'ส่งประชาชนแล้ว' : 'Delivered'}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>
                {formatCompactPassengers(questPassengersDelivered)}{' '}
                <small style={{ fontSize: 11, fontWeight: 500, opacity: 0.72 }}>
                  {language === 'th' ? 'คน' : 'pax'}
                </small>
              </strong>
            </div>
            <div className="mp-tt-stat">
              <span>{language === 'th' ? 'ภารกิจสำเร็จ' : 'Completed'}</span>
              <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{questCompletedCount}</strong>
            </div>
          </div>

          {!activeQuest ? (
            <div
              style={{
                padding: '16px 14px',
                borderRadius: 12,
                border: '1px dashed var(--border)',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <Users size={26} style={{ opacity: 0.65 }} />
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                {activeStations.length < 2
                  ? language === 'th'
                    ? 'สร้างอย่างน้อย 2 สถานีบนแผนที่ก่อน เพื่อรับภารกิจรับ–ส่งประชาชน'
                    : 'Place at least 2 stations on the map to accept passenger quests.'
                  : language === 'th'
                    ? 'เลือกระดับความยาก แล้วติดตามขบวนรถเพื่อรับ–ส่งประชาชนอัตโนมัติ'
                    : 'Pick a difficulty, then follow vehicles to auto-detect station stops.'}
              </div>

              {/* Difficulty selector */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 6,
                  width: '100%',
                }}
              >
                {(['easy', 'medium', 'hard'] as QuestDifficulty[]).map((lvl) => {
                  const meta = DIFFICULTY_META[lvl];
                  const active = difficulty === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setDifficulty(lvl)}
                      style={{
                        padding: '7px 6px',
                        borderRadius: 9,
                        border: `1px solid ${active ? meta.color : 'var(--border)'}`,
                        background: active
                          ? `color-mix(in srgb, ${meta.color} 15%, transparent)`
                          : 'transparent',
                        color: active ? meta.color : 'var(--text-primary)',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {language === 'th' ? meta.labelTh : meta.labelEn}
                    </button>
                  );
                })}
              </div>

              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                {language === 'th'
                  ? DIFFICULTY_META[difficulty].descTh
                  : DIFFICULTY_META[difficulty].descEn}
              </div>

              <button
                type="button"
                className="mp-btn-primary"
                disabled={activeStations.length < 2}
                onClick={handleGenerateQuest}
              >
                {language === 'th' ? 'รับภารกิจใหม่' : 'New Quest'}
              </button>
            </div>
          ) : (
            <div
              style={{
                padding: '14px',
                borderRadius: 12,
                border: '1px solid var(--border)',
                background: 'var(--bg-subtle)',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
                  <Users size={15} />
                  {formatCompactPassengers(activeQuest.passengers)} {language === 'th' ? 'คน' : 'pax'}
                </span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: 999,
                      background: `color-mix(in srgb, ${activeDiffMeta.color} 16%, transparent)`,
                      color: activeDiffMeta.color,
                    }}
                  >
                    {language === 'th' ? activeDiffMeta.labelTh : activeDiffMeta.labelEn}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: 999,
                      border: '1px solid var(--border)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    {getModeLabel(activeQuest)}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                <button
                  type="button"
                  className="mp-btn-ghost"
                  onClick={() => jumpTo(activeQuest.originStationId)}
                  style={{ justifyContent: 'space-between', padding: '7px 10px' }}
                >
                  <span style={{ opacity: 0.72, fontSize: 11 }}>
                    {language === 'th' ? 'รับที่สถานี' : 'Pick up'}
                  </span>
                  <strong style={{ color: activeQuest.boarded ? '#16a34a' : undefined }}>
                    {activeQuest.boarded ? '✓ ' : ''}
                    {getStName(activeQuest.originStationId)}
                  </strong>
                </button>
                <button
                  type="button"
                  className="mp-btn-ghost"
                  onClick={() => jumpTo(activeQuest.destStationId)}
                  style={{ justifyContent: 'space-between', padding: '7px 10px' }}
                >
                  <span style={{ opacity: 0.72, fontSize: 11 }}>
                    {language === 'th' ? 'ส่งที่สถานี' : 'Drop off'}
                  </span>
                  <strong>{getStName(activeQuest.destStationId)}</strong>
                </button>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '8px 10px',
                  borderRadius: 9,
                  background: 'color-mix(in srgb, var(--accent, #2563eb) 10%, transparent)',
                  fontSize: 11.5,
                  color: 'var(--text-secondary)',
                  lineHeight: 1.4,
                }}
              >
                <Radio size={14} style={{ color: 'var(--accent, #2563eb)', flexShrink: 0 }} />
                <span>
                  {activeQuest.boarded
                    ? language === 'th'
                      ? 'รับประชาชนขึ้นรถแล้ว — ระบบจะปิดภารกิจให้อัตโนมัติเมื่อขบวนที่กำลังติดตามเข้าจอดสถานีปลายทาง'
                      : 'Passengers aboard — auto-completes when the followed vehicle arrives at the destination.'
                    : language === 'th'
                      ? 'ระบบตรวจจับสถานีอัตโนมัติ (ไม่สามารถกดยืนยันเองได้) กรุณากดติดตามขบวนรถที่วิ่งเข้าสถานีต้นทาง'
                      : 'Auto-detection enabled (manual confirm disabled). Follow a vehicle arriving at the pickup station.'}
                </span>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="mp-btn-ghost"
                  onClick={() => setActiveQuest(null)}
                  style={{ fontSize: 12 }}
                >
                  {language === 'th' ? 'ยกเลิกภารกิจนี้' : 'Cancel Quest'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
