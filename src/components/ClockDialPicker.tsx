import { useRef, useState } from 'react';
import { DAY_LABELS_SHORT, formatClockHHMM } from '../utils/clock';

interface ClockDialPickerProps {
  language: 'th' | 'en';
  clockMinutes: number;
  dayOfWeek: number;
  simDate: string;
  simSpeed: number;
  speedLabel: string;
  onChangeClockMinutes: (minutes: number) => void;
  onChangeSimDate: (dateIso: string) => void;
  onChangeDayOfWeek: (day: number) => void;
  onChangeSimSpeed: (speed: number) => void;
}

const DIAL_SIZE = 168;
const CENTER = DIAL_SIZE / 2;
const NUM_RADIUS = 62;
const HAND_RADIUS = 54;

export function ClockDialPicker({
  language,
  clockMinutes,
  dayOfWeek,
  simDate,
  simSpeed,
  speedLabel,
  onChangeClockMinutes,
  onChangeSimDate,
  onChangeDayOfWeek,
  onChangeSimSpeed,
}: ClockDialPickerProps) {
  const [dialMode, setDialMode] = useState<'hour' | 'minute'>('hour');
  const draggingRef = useRef(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const normMin = ((Math.floor(clockMinutes) % 1440) + 1440) % 1440;
  const hour24 = Math.floor(normMin / 60);
  const minute = normMin % 60;
  const isPM = hour24 >= 12;
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;

  const angleDeg =
    dialMode === 'hour' ? (hour24 % 12) * 30 : minute * 6;
  const angleRad = ((angleDeg - 90) * Math.PI) / 180;
  const handX = CENTER + Math.cos(angleRad) * HAND_RADIUS;
  const handY = CENTER + Math.sin(angleRad) * HAND_RADIUS;

  const applyFromClientPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (deg < 0) deg += 360;

    if (dialMode === 'hour') {
      const h12 = Math.round(deg / 30) % 12;
      const nextHour24 = (isPM ? 12 : 0) + h12;
      onChangeClockMinutes(nextHour24 * 60 + minute);
    } else {
      const m = Math.round(deg / 6) % 60;
      onChangeClockMinutes(hour24 * 60 + m);
    }
  };

  const togglePeriod = (nextPm: boolean) => {
    if (nextPm === isPM) return;
    const nextHour24 = nextPm ? hour24 + 12 : hour24 - 12;
    onChangeClockMinutes(((nextHour24 % 24) + 24) % 24 * 60 + minute);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Digital display + AM/PM switch */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
          <button
            type="button"
            onClick={() => setDialMode('hour')}
            style={{
              padding: '3px 7px',
              borderRadius: 7,
              border: '1px solid var(--border)',
              background: dialMode === 'hour' ? 'var(--accent, #2563eb)' : 'transparent',
              color: dialMode === 'hour' ? '#fff' : 'var(--text-primary)',
              fontSize: 16,
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              cursor: 'pointer',
            }}
          >
            {String(hour24).padStart(2, '0')}
          </button>
          <span style={{ fontWeight: 700, opacity: 0.7 }}>:</span>
          <button
            type="button"
            onClick={() => setDialMode('minute')}
            style={{
              padding: '3px 7px',
              borderRadius: 7,
              border: '1px solid var(--border)',
              background: dialMode === 'minute' ? 'var(--accent, #2563eb)' : 'transparent',
              color: dialMode === 'minute' ? '#fff' : 'var(--text-primary)',
              fontSize: 16,
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              cursor: 'pointer',
            }}
          >
            {String(minute).padStart(2, '0')}
          </button>
        </div>

        <div className="mp-seg-toggle" style={{ height: 28 }}>
          <button
            type="button"
            className={!isPM ? 'is-active' : ''}
            onClick={() => togglePeriod(false)}
            style={{ fontSize: 10.5, padding: '0 8px' }}
          >
            AM
          </button>
          <button
            type="button"
            className={isPM ? 'is-active' : ''}
            onClick={() => togglePeriod(true)}
            style={{ fontSize: 10.5, padding: '0 8px' }}
          >
            PM
          </button>
        </div>
      </div>

      {/* Rotary Analog Clock Dial */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <svg
          ref={svgRef}
          width={DIAL_SIZE}
          height={DIAL_SIZE}
          viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            applyFromClientPoint(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            applyFromClientPoint(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
            if (dialMode === 'hour') setDialMode('minute');
          }}
          style={{
            touchAction: 'none',
            cursor: 'grab',
            userSelect: 'none',
          }}
          aria-label={formatClockHHMM(normMin)}
        >
          <circle
            cx={CENTER}
            cy={CENTER}
            r={CENTER - 4}
            fill="var(--bg-subtle)"
            stroke="var(--border)"
            strokeWidth="1.5"
          />

          {/* Dial ticks */}
          {Array.from({ length: 12 }).map((_, i) => {
            const a = ((i * 30 - 90) * Math.PI) / 180;
            const x1 = CENTER + Math.cos(a) * (CENTER - 10);
            const y1 = CENTER + Math.sin(a) * (CENTER - 10);
            const x2 = CENTER + Math.cos(a) * (CENTER - 15);
            const y2 = CENTER + Math.sin(a) * (CENTER - 15);
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="var(--text-secondary)"
                strokeOpacity="0.35"
                strokeWidth="1.5"
              />
            );
          })}

          {/* Clock hand */}
          <line
            x1={CENTER}
            y1={CENTER}
            x2={handX}
            y2={handY}
            stroke="var(--accent, #2563eb)"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <circle cx={handX} cy={handY} r="14" fill="var(--accent, #2563eb)" opacity="0.92" />
          <circle cx={CENTER} cy={CENTER} r="3.5" fill="var(--accent, #2563eb)" />

          {/* Numbers */}
          {Array.from({ length: 12 }).map((_, i) => {
            const label = dialMode === 'hour' ? (i === 0 ? 12 : i) : i * 5;
            const active =
              dialMode === 'hour' ? label === hour12 : Math.round(minute / 5) * 5 % 60 === label;
            const a = ((i * 30 - 90) * Math.PI) / 180;
            const x = CENTER + Math.cos(a) * NUM_RADIUS;
            const y = CENTER + Math.sin(a) * NUM_RADIUS;
            return (
              <text
                key={i}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="11.5"
                fontWeight={active ? '700' : '500'}
                fill={active ? '#ffffff' : 'var(--text-primary)'}
                style={{ pointerEvents: 'none', fontVariantNumeric: 'tabular-nums' }}
              >
                {dialMode === 'minute' ? String(label).padStart(2, '0') : label}
              </text>
            );
          })}
        </svg>
      </div>

      {/* Saved Calendar Date (Day / Month / Year) */}
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)' }}>
          {language === 'th' ? 'วันที่ (วัน / เดือน / ปี)' : 'Calendar Date'}
        </span>
        <input
          type="date"
          className="mp-input"
          value={simDate}
          onChange={(e) => {
            if (!e.target.value) return;
            onChangeSimDate(e.target.value);
          }}
          style={{ width: '100%', height: 32, fontSize: 12.5, fontVariantNumeric: 'tabular-nums' }}
        />
      </label>

      {/* Day of week pills synced with date */}
      <div className="mp-clock-days" role="group" aria-label="Day of week">
        {DAY_LABELS_SHORT[language].map((lbl, idx) => {
          const isWeekend = idx === 0 || idx === 6;
          return (
            <button
              key={idx}
              type="button"
              className={`mp-clock-day-btn ${dayOfWeek === idx ? 'is-active' : ''} ${
                isWeekend ? 'is-weekend' : ''
              }`}
              onClick={() => onChangeDayOfWeek(idx)}
            >
              {lbl}
            </button>
          );
        })}
      </div>

      {/* Simulation speed */}
      <div className="mp-clock-speed-row">
        <span>{speedLabel}</span>
        <input
          type="range"
          className="mp-speed-slider"
          min={0.5}
          max={4}
          step={0.5}
          value={simSpeed}
          onChange={(e) => onChangeSimSpeed(parseFloat(e.target.value))}
        />
        <strong>{simSpeed}x</strong>
      </div>
    </div>
  );
}
