import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock, X } from 'lucide-react';
import { useTransitStore } from '../store/useTransitStore';
import { TRANSLATIONS } from '../i18n/translations';
import { DAY_LABELS_SHORT, formatClockHHMM } from '../utils/clock';
import { ClockDialPicker } from './ClockDialPicker';

interface PopPosition {
  top: number;
  left: number;
}

const DESKTOP_POP_WIDTH = 268;

export function ClockPopoverButton({
  className = '',
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<PopPosition>({ top: 56, left: 16 });
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 640
  );

  const language = useTransitStore((s) => s.language);
  const clockMinutes = useTransitStore((s) => s.clockMinutes);
  const dayOfWeek = useTransitStore((s) => s.dayOfWeek);
  const simDate = useTransitStore((s) => s.simDate);
  const simSpeed = useTransitStore((s) => s.simSpeed);

  const setClockMinutes = useTransitStore((s) => s.setClockMinutes);
  const setDayOfWeek = useTransitStore((s) => s.setDayOfWeek);
  const setSimDate = useTransitStore((s) => s.setSimDate);
  const setSimSpeed = useTransitStore((s) => s.setSimSpeed);

  const t = TRANSLATIONS[language];

  const updatePosition = useCallback(() => {
    if (typeof window === 'undefined') return;
    const mobile = window.innerWidth <= 640;
    setIsMobile(mobile);
    if (mobile || !btnRef.current) return;

    const rect = btnRef.current.getBoundingClientRect();
    const maxLeft = Math.max(12, window.innerWidth - DESKTOP_POP_WIDTH - 12);
    const desiredLeft = rect.right - DESKTOP_POP_WIDTH;
    const left = Math.min(maxLeft, Math.max(12, desiredLeft));
    const top = Math.max(12, Math.min(window.innerHeight - 120, rect.bottom + 8));
    setPos({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onResize = () => updatePosition();
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        setOpen(false);
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, updatePosition]);

  const handleToggle = () => {
    if (!open) updatePosition();
    setOpen((v) => !v);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        className={`mp-icon-btn mp-clock-btn ${compact ? 'is-compact' : ''} ${open ? 'is-on' : ''} ${className}`.trim()}
        onClick={handleToggle}
        title={t.clock.title}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        <Clock size={compact ? 14 : 13} />
        <span className="mp-clock-text">
          {compact
            ? formatClockHHMM(clockMinutes)
            : `${DAY_LABELS_SHORT[language][dayOfWeek]} ${formatClockHHMM(clockMinutes)}`}
        </span>
      </button>

      {open &&
        createPortal(
          <div
            role="dialog"
            aria-label={t.clock.title}
            className={`mp-clock-portal-backdrop ${isMobile ? 'is-mobile' : ''}`}
            onMouseDown={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) setOpen(false);
            }}
            onClick={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div
              className="mp-dropdown-menu mp-clock-popover mp-clock-portal-popover"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={
                isMobile
                  ? {
                      position: 'fixed',
                      top: 'max(72px, calc(env(safe-area-inset-top, 0px) + 60px))',
                      left: 16,
                      right: 16,
                      width: 'auto',
                      maxWidth: 340,
                      margin: '0 auto',
                      zIndex: 9995,
                      display: 'flex',
                      flexDirection: 'column',
                      padding: '14px 16px',
                      borderRadius: 16,
                      boxShadow: '0 20px 50px rgba(0, 0, 0, 0.42)',
                    }
                  : {
                      position: 'fixed',
                      top: pos.top,
                      left: pos.left,
                      right: 'auto',
                      width: DESKTOP_POP_WIDTH,
                      zIndex: 9995,
                      display: 'flex',
                      flexDirection: 'column',
                      padding: '12px 14px',
                      borderRadius: 14,
                      boxShadow: '0 18px 46px rgba(0, 0, 0, 0.34)',
                    }
              }
            >
              <div
                className="mp-clock-pop-head"
                style={{ alignItems: 'center', marginBottom: 4 }}
              >
                <span style={{ fontSize: 11.5, fontWeight: 700 }}>
                  {language === 'th' ? 'นาฬิกา & ปฏิทิน' : 'Clock & Calendar'}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={language === 'th' ? 'ปิด' : 'Close'}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 24,
                    height: 24,
                    borderRadius: 999,
                    border: '1px solid var(--border)',
                    background: 'transparent',
                    color: 'var(--text-secondary)',
                    padding: 0,
                  }}
                >
                  <X size={13} />
                </button>
              </div>
              <ClockDialPicker
                language={language}
                clockMinutes={clockMinutes}
                dayOfWeek={dayOfWeek}
                simDate={simDate}
                simSpeed={simSpeed}
                speedLabel={t.tools.speed}
                onChangeClockMinutes={setClockMinutes}
                onChangeSimDate={setSimDate}
                onChangeDayOfWeek={setDayOfWeek}
                onChangeSimSpeed={setSimSpeed}
              />
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
