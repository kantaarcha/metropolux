import { CheckCircle2, Compass, Users, X } from 'lucide-react';
import { getActiveStationList, getLineStationIds, useTransitStore } from '../store/useTransitStore';
import type { PassengerQuest } from '../types/transit';
import { panToKeepingZoom } from '../utils/mapBridge';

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
  const questXp = useTransitStore((s) => s.questXp);
  const questCompletedCount = useTransitStore((s) => s.questCompletedCount);
  const setActiveQuest = useTransitStore((s) => s.setActiveQuest);
  const markQuestBoarded = useTransitStore((s) => s.markQuestBoarded);
  const completeActiveQuest = useTransitStore((s) => s.completeActiveQuest);
  const setSelectedStationId = useTransitStore((s) => s.setSelectedStationId);

  if (!open) return null;

  const activeStations = getActiveStationList(stations, lines);
  const lineList = Object.values(lines).filter((l) => getLineStationIds(l).length >= 2);

  const getStName = (id: string) => {
    const st = stations[id];
    if (!st) return id;
    return (language === 'th' ? st.nameTh : st.nameEn) || st.nameTh || st.nameEn || st.code || id;
  };

  const handleGenerateQuest = () => {
    if (lineList.length > 0) {
      const ln = lineList[Math.floor(Math.random() * lineList.length)];
      const ids = getLineStationIds(ln);
      const a = Math.floor(Math.random() * ids.length);
      let b = Math.floor(Math.random() * ids.length);
      if (b === a) b = (a + 1) % ids.length;
      const hops = Math.max(1, Math.abs(b - a));
      const passengers = 12 + Math.floor(Math.random() * 48);
      const q: PassengerQuest = {
        id: `q_${Date.now()}`,
        originStationId: ids[a],
        destStationId: ids[b],
        passengers,
        rewardXp: Math.max(25, hops * 20 + Math.round(passengers / 2)),
        modeHint: ln.mode,
        boarded: false,
      };
      setActiveQuest(q);
      return;
    }
    if (activeStations.length >= 2) {
      const a = Math.floor(Math.random() * activeStations.length);
      let b = Math.floor(Math.random() * activeStations.length);
      if (b === a) b = (a + 1) % activeStations.length;
      setActiveQuest({
        id: `q_${Date.now()}`,
        originStationId: activeStations[a].id,
        destStationId: activeStations[b].id,
        passengers: 15 + Math.floor(Math.random() * 35),
        rewardXp: 50,
        boarded: false,
      });
    }
  };

  const jumpTo = (sid: string) => {
    const st = stations[sid];
    if (!st) return;
    setSelectedStationId(sid);
    panToKeepingZoom(st.coordinates);
  };

  const level = Math.floor(questXp / 200) + 1;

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
          {/* Stats strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 8,
            }}
          >
            <div className="mp-tt-stat">
              <span>{language === 'th' ? 'ระดับ' : 'Level'}</span>
              <strong>Lv.{level}</strong>
            </div>
            <div className="mp-tt-stat">
              <span>{language === 'th' ? 'คะแนน XP' : 'XP'}</span>
              <strong>{questXp}</strong>
            </div>
            <div className="mp-tt-stat">
              <span>{language === 'th' ? 'สำเร็จ' : 'Done'}</span>
              <strong>{questCompletedCount}</strong>
            </div>
          </div>

          {!activeQuest ? (
            <div
              style={{
                padding: '18px 14px',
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
                    ? 'สร้างอย่างน้อย 2 สถานีบนแผนที่ก่อน เพื่อรับเควสรับ–ส่งประชาชน'
                    : 'Place at least 2 stations on the map to accept passenger quests.'
                  : language === 'th'
                    ? 'พร้อมรับประชาชนเดินทางระหว่างสถานีในโครงข่ายของคุณ!'
                    : 'Ready to transport passengers across your transit network!'}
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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}>
                  <Users size={15} />
                  {activeQuest.passengers} {language === 'th' ? 'คน' : 'pax'}
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'color-mix(in srgb, var(--accent, #2563eb) 16%, transparent)',
                    color: 'var(--accent, #2563eb)',
                  }}
                >
                  +{activeQuest.rewardXp} XP
                </span>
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

              <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                {language === 'th'
                  ? 'กดติดตามขบวนรถที่วิ่งผ่านทั้ง 2 สถานี หรือกดยืนยันรับ–ส่งด้านล่างได้เลย'
                  : 'Follow a vehicle visiting both stations, or confirm pickup/drop-off below.'}
              </div>

              <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="mp-btn-ghost"
                  onClick={() => setActiveQuest(null)}
                  style={{ fontSize: 12 }}
                >
                  {language === 'th' ? 'ยกเลิก' : 'Skip'}
                </button>
                {!activeQuest.boarded ? (
                  <button type="button" className="mp-btn-primary" onClick={markQuestBoarded}>
                    {language === 'th' ? 'รับประชาชนขึ้นรถแล้ว' : 'Boarded'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="mp-btn-primary"
                    onClick={completeActiveQuest}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                  >
                    <CheckCircle2 size={14} />
                    <span>{language === 'th' ? 'ส่งถึงปลายทาง!' : 'Complete!'}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
