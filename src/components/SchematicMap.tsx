import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import {
  getLineStationIds,
  isLineShown,
  useTransitStore,
} from '../store/useTransitStore';
import type { TransitLine } from '../types/transit';

interface Point2D {
  x: number;
  y: number;
}

const WORLD_W = 1400;
const WORLD_H = 900;
const PAD = 110;

function getStationPairKey(a: string, b: string): string {
  return a < b ? `${a}__${b}` : `${b}__${a}`;
}

export function SchematicMap() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingPanRef = useRef<{ startX: number; startY: number; ox: number; oy: number } | null>(null);

  const [pan, setPan] = useState<Point2D>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);

  const theme = useTransitStore((s) => s.theme);
  const language = useTransitStore((s) => s.language);
  const stations = useTransitStore((s) => s.stations);
  const lines = useTransitStore((s) => s.lines);
  const modeFilters = useTransitStore((s) => s.modeFilters);
  const activeLineId = useTransitStore((s) => s.activeLineId);
  const selectedStationIds = useTransitStore((s) => s.selectedStationIds);
  const setSelectedStationId = useTransitStore((s) => s.setSelectedStationId);
  const setActiveLineId = useTransitStore((s) => s.setActiveLineId);

  const visibleLines = useMemo(
    () => Object.values(lines).filter((l) => isLineShown(l, modeFilters)),
    [lines, modeFilters]
  );

  // Project station coordinates into clean normalized schematic canvas space
  const { nodePos, activeStationIds, hasData } = useMemo(() => {
    const usedIds = new Set<string>();
    visibleLines.forEach((line) => {
      getLineStationIds(line).forEach((sid) => {
        if (stations[sid]) usedIds.add(sid);
      });
    });

    const ids = Array.from(usedIds);
    if (ids.length === 0) {
      return {
        nodePos: new Map<string, Point2D>(),
        activeStationIds: [] as string[],
        hasData: false,
      };
    }

    let minLng = Infinity;
    let maxLng = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    ids.forEach((id) => {
      const [lng, lat] = stations[id].coordinates;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    });

    const spanLng = Math.max(0.005, maxLng - minLng);
    const spanLat = Math.max(0.005, maxLat - minLat);
    const innerW = WORLD_W - PAD * 2;
    const innerH = WORLD_H - PAD * 2;
    const scale = Math.min(innerW / spanLng, innerH / spanLat);
    const drawW = spanLng * scale;
    const drawH = spanLat * scale;
    const offsetX = (WORLD_W - drawW) / 2;
    const offsetY = (WORLD_H - drawH) / 2;

    const posMap = new Map<string, Point2D>();
    ids.forEach((id) => {
      const [lng, lat] = stations[id].coordinates;
      const x = offsetX + (lng - minLng) * scale;
      const y = offsetY + (maxLat - lat) * scale;
      posMap.set(id, { x, y });
    });

    return {
      nodePos: posMap,
      activeStationIds: ids,
      hasData: true,
    };
  }, [visibleLines, stations]);

  // Deduplicate overlapping train segments by (station pair, system) for clean corridor drawing
  const renderSegments = useMemo(() => {
    const out: Array<{
      key: string;
      line: TransitLine;
      fromId: string;
      toId: string;
      p1: Point2D;
      p2: Point2D;
      isDashed: boolean;
      isHighlighted: boolean;
      width: number;
    }> = [];

    const drawOrder = [...visibleLines].reverse();
    if (activeLineId) {
      const idx = drawOrder.findIndex((l) => l.id === activeLineId);
      if (idx >= 0) {
        const [picked] = drawOrder.splice(idx, 1);
        drawOrder.push(picked);
      }
    }

    const ownerMap = new Map<string, string>();
    for (let i = drawOrder.length - 1; i >= 0; i--) {
      const line = drawOrder[i];
      if (line.mode !== 'train') continue;
      const cat = (line.system || '__default__').trim().toLowerCase();
      line.segments.forEach((seg) => {
        if (seg.fromStationId === seg.toStationId) return;
        const key = `${getStationPairKey(seg.fromStationId, seg.toStationId)}__${cat}`;
        if (!ownerMap.has(key)) ownerMap.set(key, line.id);
      });
    }

    const drawnTrainCats = new Set<string>();
    const laneKeyForLine = (line: TransitLine) =>
      line.mode === 'train'
        ? `train:${(line.system || '__default__').trim().toLowerCase()}`
        : `line:${line.id}`;
    const pairLanes = new Map<string, string[]>();
    visibleLines.forEach((line) => {
      const lk = laneKeyForLine(line);
      line.segments.forEach((seg) => {
        if (seg.fromStationId === seg.toStationId) return;
        const pk = getStationPairKey(seg.fromStationId, seg.toStationId);
        let list = pairLanes.get(pk);
        if (!list) {
          list = [];
          pairLanes.set(pk, list);
        }
        if (!list.includes(lk)) list.push(lk);
      });
    });

    drawOrder.forEach((line) => {
      const lk = laneKeyForLine(line);
      const trainCat =
        line.mode === 'train' ? (line.system || '__default__').trim().toLowerCase() : '';
      const isHighlighted = Boolean(activeLineId && line.id === activeLineId);

      line.segments.forEach((seg) => {
        if (seg.fromStationId === seg.toStationId) return;
        const rawP1 = nodePos.get(seg.fromStationId);
        const rawP2 = nodePos.get(seg.toStationId);
        if (!rawP1 || !rawP2) return;

        const pk = getStationPairKey(seg.fromStationId, seg.toStationId);
        if (line.mode === 'train') {
          const dk = `${pk}__${trainCat}`;
          if (ownerMap.get(dk) !== line.id || drawnTrainCats.has(dk)) return;
          drawnTrainCats.add(dk);
        }

        let p1 = { ...rawP1 };
        let p2 = { ...rawP2 };
        const sharing = pairLanes.get(pk);
        if (sharing && sharing.length > 1) {
          const slot = sharing.indexOf(lk);
          const offset = (slot - (sharing.length - 1) / 2) * 7.5;
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len;
          const ny = dx / len;
          p1 = { x: p1.x + nx * offset, y: p1.y + ny * offset };
          p2 = { x: p2.x + nx * offset, y: p2.y + ny * offset };
        }

        const fromSt = stations[seg.fromStationId];
        const toSt = stations[seg.toStationId];
        const fg = fromSt?.gradeByLine?.[line.id] ?? fromSt?.grade ?? 'at-grade';
        const tg = toSt?.gradeByLine?.[line.id] ?? toSt?.grade ?? 'at-grade';
        const isDashed = fg === 'underground' && tg === 'underground';

        out.push({
          key: `${line.id}_${seg.id}`,
          line,
          fromId: seg.fromStationId,
          toId: seg.toStationId,
          p1,
          p2,
          isDashed,
          isHighlighted,
          width: isHighlighted ? 7.5 : line.mode === 'train' ? 4.5 : 6,
        });
      });
    });

    return out;
  }, [visibleLines, nodePos, activeLineId, stations]);

  // Reset view when data toggles
  const resetView = () => {
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.14 : 0.88;
      setZoom((z) => Math.max(0.45, Math.min(4.5, z * factor)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const isDark = theme === 'dark';
  const bg = isDark ? '#090f1d' : '#f8fafc';
  const gridColor = isDark ? 'rgba(148,163,184,0.06)' : 'rgba(15,23,42,0.045)';
  const labelPrimary = isDark ? '#f8fafc' : '#0f172a';
  const labelSecondary = isDark ? '#94a3b8' : '#475569';
  const labelHalo = isDark ? '#090f1d' : '#f8fafc';

  return (
    <div
      ref={containerRef}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        background: bg,
        overflow: 'hidden',
        userSelect: 'none',
        touchAction: 'none',
        cursor: draggingPanRef.current ? 'grabbing' : 'grab',
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest?.('[data-schematic-ui]')) return;
        draggingPanRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          ox: pan.x,
          oy: pan.y,
        };
      }}
      onPointerMove={(e) => {
        const d = draggingPanRef.current;
        if (!d) return;
        setPan({ x: d.ox + (e.clientX - d.startX), y: d.oy + (e.clientY - d.startY) });
      }}
      onPointerUp={() => {
        draggingPanRef.current = null;
      }}
      onPointerLeave={() => {
        draggingPanRef.current = null;
      }}
    >
      {/* Clean SVG Schematic Canvas */}
      <svg
        ref={svgRef}
        viewBox={`0 0 ${WORLD_W} ${WORLD_H}`}
        preserveAspectRatio="xMidYMid meet"
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
        }}
      >
        <defs>
          <pattern id="mp-sch-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke={gridColor} strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={WORLD_W} height={WORLD_H} fill="url(#mp-sch-grid)" />

        <g transform={`translate(${WORLD_W / 2 + pan.x}, ${WORLD_H / 2 + pan.y}) scale(${zoom}) translate(${-WORLD_W / 2}, ${-WORLD_H / 2})`}>
          {/* Transit Lines */}
          {renderSegments.map((s) => (
            <line
              key={s.key}
              x1={s.p1.x}
              y1={s.p1.y}
              x2={s.p2.x}
              y2={s.p2.y}
              stroke={s.line.color}
              strokeWidth={s.width}
              strokeLinecap="round"
              strokeDasharray={s.isDashed ? '10 7' : undefined}
              opacity={
                activeLineId && !s.isHighlighted
                  ? 0.35
                  : s.isDashed
                    ? 0.72
                    : 0.95
              }
              style={{ cursor: 'pointer', transition: 'opacity 0.16s ease' }}
              onClick={(e) => {
                e.stopPropagation();
                setActiveLineId(s.line.id);
              }}
            />
          ))}

          {/* Stations */}
          {activeStationIds.map((sid) => {
            const st = stations[sid];
            const pos = nodePos.get(sid);
            if (!st || !pos) return null;

            const passing = visibleLines.filter((l) => getLineStationIds(l).includes(sid));
            const stopping = passing.filter((l) => !l.skippedStationIds?.includes(sid));
            if (stopping.length === 0) return null;

            const isSelected = selectedStationIds.includes(sid);
            const isTrainOnly = stopping.every((l) => l.mode === 'train');
            const isHub = stopping.length >= 2 && !isTrainOnly;
            const mainColor = stopping[0]?.color ?? '#2563eb';
            const thName = st.nameTh || st.nameEn || st.code;
            const enName = st.nameEn && st.nameEn !== st.nameTh ? st.nameEn : '';

            return (
              <g
                key={sid}
                transform={`translate(${pos.x}, ${pos.y})`}
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedStationId(sid);
                }}
              >
                {isSelected && (
                  <circle
                    r={isHub ? 14 : 11}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth={2.5}
                    opacity={0.9}
                  />
                )}
                <circle
                  r={isHub ? 8.5 : isTrainOnly ? 5 : 6}
                  fill={isDark ? '#0f172a' : '#ffffff'}
                  stroke={isHub ? (isDark ? '#f8fafc' : '#0f172a') : mainColor}
                  strokeWidth={isHub ? 3.2 : 2.6}
                />
                <text
                  y={isHub ? -14 : -11}
                  textAnchor="middle"
                  fontSize={isHub ? 11.5 : 10}
                  fontWeight={isHub || isSelected ? 700 : 600}
                  fill={labelPrimary}
                  stroke={labelHalo}
                  strokeWidth={3.5}
                  paintOrder="stroke fill"
                  style={{ fontFamily: 'var(--font-th)' }}
                >
                  {(language === 'th' ? thName : enName || thName).replace(/\|/g, ' ')}
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      {!hasData && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: labelSecondary,
            fontSize: 14,
            pointerEvents: 'none',
          }}
        >
          {language === 'th'
            ? 'ยังไม่มีสายที่เปิดแสดงในแผนผัง (สร้างสายหรือเปิด DLC)'
            : 'No visible lines yet (create a line or enable a DLC)'}
        </div>
      )}

      {/* Floating Schematic Zoom Controls */}
      <div
        data-schematic-ui
        style={{
          position: 'absolute',
          right: 16,
          bottom: 20,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          zIndex: 15,
        }}
      >
        <button
          type="button"
          className="mp-icon-btn"
          style={{
            width: 34,
            height: 34,
            background: 'var(--bg-surface-solid)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
          onClick={() => setZoom((z) => Math.min(4.5, z * 1.25))}
          title={language === 'th' ? 'ซูมเข้า' : 'Zoom in'}
        >
          <Plus size={15} />
        </button>
        <button
          type="button"
          className="mp-icon-btn"
          style={{
            width: 34,
            height: 34,
            background: 'var(--bg-surface-solid)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
          onClick={() => setZoom((z) => Math.max(0.45, z * 0.8))}
          title={language === 'th' ? 'ซูมออก' : 'Zoom out'}
        >
          <Minus size={15} />
        </button>
        <button
          type="button"
          className="mp-icon-btn"
          style={{
            width: 34,
            height: 34,
            background: 'var(--bg-surface-solid)',
            border: '1px solid var(--border)',
            boxShadow: 'var(--shadow-sm)',
          }}
          onClick={resetView}
          title={language === 'th' ? 'พอดีจอ' : 'Fit view'}
        >
          <Maximize2 size={14} />
        </button>
      </div>
    </div>
  );
}
