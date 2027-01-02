import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  ImageDown,
  Maximize2,
  Minus,
  Move,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  getLineStationIds,
  isLineShown,
  useTransitStore,
} from '../store/useTransitStore';
import { useFollowStore, type FollowedVehicleSnapshot } from '../store/useFollowStore';
import {
  getActiveLineSpan,
  getActiveScheduledTrips,
} from '../utils/clock';
import type { TransitLine } from '../types/transit';

interface Point2D {
  x: number;
  y: number;
}

interface SchematicVehicle {
  key: string;
  line: TransitLine;
  x: number;
  y: number;
  angleDeg: number;
  goingForward: boolean;
  label: string;
  snapshot: FollowedVehicleSnapshot;
}

const WORLD_W = 1400;
const WORLD_H = 900;
const PAD = 110;

function getStationPairKey(a: string, b: string): string {
  return a < b ? `${a}__${b}` : `${b}__${a}`;
}

function samplePointOnPolyline(
  pts: Point2D[],
  u: number
): { x: number; y: number; angleDeg: number } {
  if (pts.length === 0) return { x: 0, y: 0, angleDeg: 0 };
  if (pts.length === 1) return { x: pts[0].x, y: pts[0].y, angleDeg: 0 };
  const clamped = Math.max(0, Math.min(1, u));
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segLens.push(l);
    total += l;
  }
  if (total <= 1e-6) return { x: pts[0].x, y: pts[0].y, angleDeg: 0 };
  const target = clamped * total;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const l = segLens[i];
    if (acc + l >= target || i === segLens.length - 1) {
      const localT = l > 1e-6 ? Math.max(0, Math.min(1, (target - acc) / l)) : 0;
      const a = pts[i];
      const b = pts[i + 1];
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
        angleDeg: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      };
    }
    acc += l;
  }
  const last = pts[pts.length - 1];
  return { x: last.x, y: last.y, angleDeg: 0 };
}

export function SchematicMap() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingPanRef = useRef<{ startX: number; startY: number; ox: number; oy: number } | null>(null);
  const draggingNodeRef = useRef<{
    stationId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const [pan, setPan] = useState<Point2D>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [editLayout, setEditLayout] = useState(false);

  const theme = useTransitStore((s) => s.theme);
  const language = useTransitStore((s) => s.language);
  const stations = useTransitStore((s) => s.stations);
  const lines = useTransitStore((s) => s.lines);
  const modeFilters = useTransitStore((s) => s.modeFilters);
  const activeLineId = useTransitStore((s) => s.activeLineId);
  const selectedStationIds = useTransitStore((s) => s.selectedStationIds);
  const clockMinutes = useTransitStore((s) => s.clockMinutes);
  const dayOfWeek = useTransitStore((s) => s.dayOfWeek);
  const setSelectedStationId = useTransitStore((s) => s.setSelectedStationId);
  const setActiveLineId = useTransitStore((s) => s.setActiveLineId);
  const updateStation = useTransitStore((s) => s.updateStation);
  const followedVehicleKey = useFollowStore((s) => s.followedVehicleKey);

  const visibleLines = useMemo(
    () => Object.values(lines).filter((l) => isLineShown(l, modeFilters)),
    [lines, modeFilters]
  );

  // Project station coordinates into clean normalized schematic canvas space
  // Honors manual schematicCoord overrides when set (independent of GPS coordinates)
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
      const sc = stations[id].schematicCoord;
      if (sc && Number.isFinite(sc[0]) && Number.isFinite(sc[1])) {
        posMap.set(id, { x: sc[0], y: sc[1] });
        return;
      }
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

  // Shared lane map for parallel line offsets
  const { renderSegments, pairLanes } = useMemo(() => {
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
    const lanes = new Map<string, string[]>();
    visibleLines.forEach((line) => {
      const lk = laneKeyForLine(line);
      line.segments.forEach((seg) => {
        if (seg.fromStationId === seg.toStationId) return;
        const pk = getStationPairKey(seg.fromStationId, seg.toStationId);
        let list = lanes.get(pk);
        if (!list) {
          list = [];
          lanes.set(pk, list);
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
        const sharing = lanes.get(pk);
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

    return { renderSegments: out, pairLanes: lanes };
  }, [visibleLines, nodePos, activeLineId, stations]);

  // Real-time moving vehicles synced with clockMinutes & dayOfWeek
  const vehicles = useMemo<SchematicVehicle[]>(() => {
    const out: SchematicVehicle[] = [];
    const laneKeyForLine = (line: TransitLine) =>
      line.mode === 'train'
        ? `train:${(line.system || '__default__').trim().toLowerCase()}`
        : `line:${line.id}`;

    visibleLines.forEach((line) => {
      const orderedIds = getLineStationIds(line).filter((id) => Boolean(stations[id]));
      if (orderedIds.length < 2) return;
      const pts = orderedIds
        .map((id) => nodePos.get(id))
        .filter((p): p is Point2D => Boolean(p));
      if (pts.length < 2) return;

      const lk = laneKeyForLine(line);
      const getLaneOffset = (fromIdx: number, toIdx: number) => {
        const a = orderedIds[fromIdx];
        const b = orderedIds[toIdx];
        if (!a || !b) return 0;
        const pk = getStationPairKey(a, b);
        const sharing = pairLanes.get(pk);
        if (!sharing || sharing.length <= 1) return 0;
        const slot = sharing.indexOf(lk);
        return slot >= 0 ? (slot - (sharing.length - 1) / 2) * 7.5 : 0;
      };

      const placeVehicle = (
        key: string,
        u: number,
        goingForward: boolean,
        label: string,
        startIdx: number,
        endIdx: number,
        extra?: Partial<FollowedVehicleSnapshot>
      ) => {
        const clampedU = Math.max(0, Math.min(1, u));
        const sampled = samplePointOnPolyline(pts, clampedU);
        const approxIdx = Math.min(
          orderedIds.length - 2,
          Math.max(0, Math.floor(clampedU * (orderedIds.length - 1)))
        );
        const laneOff = getLaneOffset(approxIdx, approxIdx + 1);
        const rad = (sampled.angleDeg * Math.PI) / 180;
        const nx = -Math.sin(rad);
        const ny = Math.cos(rad);
        const headingAngle = goingForward ? sampled.angleDeg : sampled.angleDeg + 180;
        const refSt = stations[orderedIds[Math.round(clampedU * (orderedIds.length - 1))]];

        out.push({
          key,
          line,
          x: sampled.x + nx * laneOff,
          y: sampled.y + ny * laneOff,
          angleDeg: headingAngle,
          goingForward,
          label,
          snapshot: {
            key,
            lineId: line.id,
            mode: line.mode,
            goingForward,
            u: clampedU,
            startIdx,
            endIdx,
            coord: refSt ? refSt.coordinates : [100.5, 13.75],
            ...extra,
          },
        });
      };

      // Timetable-driven trips (trains & custom scheduled lines)
      if (line.customTrips && line.customTrips.length > 0) {
        const activeTrips = getActiveScheduledTrips(line, clockMinutes, dayOfWeek);
        activeTrips.forEach((tr) => {
          const key = `${line.id}__trip_${tr.tripId}`;
          const tag = tr.label || line.routeNumber || line.code || '';
          placeVehicle(key, tr.u, tr.goingForward, tag, 0, orderedIds.length - 1, {
            tripId: tr.tripId,
            tripLabel: tr.label,
            serviceTier: tr.serviceTier,
            delayMinutes: tr.delayMinutes,
            departTime: tr.departTime,
            arriveTime: tr.arriveTime,
          });
        });
        return;
      }

      // Metro / headway simulation
      const span = getActiveLineSpan(line, stations, clockMinutes);
      if (!span.canOperate) return;
      const count = Math.max(1, Math.min(20, Math.round(line.vehicleCount ?? 2)));
      const oneWayMin = Math.max(8, (span.endIdx - span.startIdx) * 2.5);
      const cycleMin = oneWayMin * 2;
      const normClock = ((clockMinutes % 1440) + 1440) % 1440;
      const subPts = pts.slice(span.startIdx, span.endIdx + 1);
      if (subPts.length < 2) return;

      for (let i = 0; i < count; i++) {
        const offset = (i / count) * cycleMin;
        const posInCycle = (normClock + offset) % cycleMin;
        const goingForward = posInCycle < oneWayMin;
        const spanU = goingForward
          ? posInCycle / oneWayMin
          : 1 - (posInCycle - oneWayMin) / oneWayMin;
        const globalU =
          (span.startIdx + spanU * (span.endIdx - span.startIdx)) /
          Math.max(1, orderedIds.length - 1);
        const key = `${line.id}__sim_${i}`;
        placeVehicle(
          key,
          globalU,
          goingForward,
          line.code || line.routeNumber || '',
          span.startIdx,
          span.endIdx
        );
      }
    });

    return out;
  }, [visibleLines, stations, nodePos, pairLanes, clockMinutes, dayOfWeek]);

  // Reset view when data toggles
  const resetView = () => {
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };

  // Convert screen pixel delta into SVG world coordinate delta
  const screenToWorldScale = () => {
    const svg = svgRef.current;
    if (!svg) return 1;
    const rect = svg.getBoundingClientRect();
    const fitScale = Math.min(rect.width / WORLD_W, rect.height / WORLD_H) || 1;
    return 1 / (fitScale * zoom);
  };

  // Snap visible stations onto a clean 0° / 45° / 90° octilinear schematic layout
  const handleAutoAlignOctilinear = () => {
    if (activeStationIds.length === 0) return;
    const GRID = 28;
    const snap = (v: number) => Math.round(v / GRID) * GRID;
    const working = new Map<string, Point2D>();
    activeStationIds.forEach((id) => {
      const p = nodePos.get(id);
      if (p) working.set(id, { x: p.x, y: p.y });
    });

    const edges: Array<[string, string]> = [];
    const seenEdges = new Set<string>();
    visibleLines.forEach((line) => {
      line.segments.forEach((seg) => {
        if (seg.fromStationId === seg.toStationId) return;
        if (!working.has(seg.fromStationId) || !working.has(seg.toStationId)) return;
        const ek = getStationPairKey(seg.fromStationId, seg.toStationId);
        if (seenEdges.has(ek)) return;
        seenEdges.add(ek);
        edges.push([seg.fromStationId, seg.toStationId]);
      });
    });

    // Gentle iterative projection toward nearest 45° multiple
    for (let iter = 0; iter < 6; iter++) {
      const acc = new Map<string, { dx: number; dy: number; n: number }>();
      edges.forEach(([aId, bId]) => {
        const a = working.get(aId)!;
        const b = working.get(bId)!;
        const vx = b.x - a.x;
        const vy = b.y - a.y;
        const len = Math.max(42, Math.hypot(vx, vy));
        const angle = Math.atan2(vy, vx);
        const octAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
        const tx = Math.cos(octAngle) * len;
        const ty = Math.sin(octAngle) * len;
        const cx = (a.x + b.x) / 2;
        const cy = (a.y + b.y) / 2;
        const targetA = { x: cx - tx / 2, y: cy - ty / 2 };
        const targetB = { x: cx + tx / 2, y: cy + ty / 2 };
        const curA = acc.get(aId) ?? { dx: 0, dy: 0, n: 0 };
        curA.dx += targetA.x - a.x;
        curA.dy += targetA.y - a.y;
        curA.n += 1;
        acc.set(aId, curA);
        const curB = acc.get(bId) ?? { dx: 0, dy: 0, n: 0 };
        curB.dx += targetB.x - b.x;
        curB.dy += targetB.y - b.y;
        curB.n += 1;
        acc.set(bId, curB);
      });
      acc.forEach((v, id) => {
        const cur = working.get(id)!;
        working.set(id, {
          x: cur.x + (v.dx / v.n) * 0.48,
          y: cur.y + (v.dy / v.n) * 0.48,
        });
      });
    }

    working.forEach((p, id) => {
      updateStation(id, {
        schematicCoord: [
          Math.max(40, Math.min(WORLD_W - 40, snap(p.x))),
          Math.max(40, Math.min(WORLD_H - 40, snap(p.y))),
        ],
      });
    });
  };

  const handleResetLayout = () => {
    activeStationIds.forEach((id) => {
      if (stations[id]?.schematicCoord) {
        updateStation(id, { schematicCoord: undefined });
      }
    });
  };

  const serializeCleanSvg = () => {
    const svg = svgRef.current;
    if (!svg) return null;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(WORLD_W));
    clone.setAttribute('height', String(WORLD_H));
    // Prepend solid background rect so exported SVG/PNG matches active theme
    const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bgRect.setAttribute('width', String(WORLD_W));
    bgRect.setAttribute('height', String(WORLD_H));
    bgRect.setAttribute('fill', isDark ? '#090f1d' : '#f8fafc');
    clone.insertBefore(bgRect, clone.firstChild);
    return new XMLSerializer().serializeToString(clone);
  };

  const handleExportSvg = () => {
    const xml = serializeCleanSvg();
    if (!xml) return;
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'metropolux-schematic.svg';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPng = () => {
    const xml = serializeCleanSvg();
    if (!xml) return;
    const scale = 2;
    const img = new Image();
    const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = WORLD_W * scale;
      canvas.height = WORLD_H * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = isDark ? '#090f1d' : '#f8fafc';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = 'metropolux-schematic.png';
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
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
  const hasCustomLayout = activeStationIds.some((id) => Boolean(stations[id]?.schematicCoord));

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
        cursor: draggingNodeRef.current
          ? 'move'
          : draggingPanRef.current
            ? 'grabbing'
            : editLayout
              ? 'default'
              : 'grab',
      }}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest?.('[data-schematic-ui]')) return;
        if ((e.target as HTMLElement).closest?.('[data-schematic-node]')) return;
        draggingPanRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          ox: pan.x,
          oy: pan.y,
        };
      }}
      onPointerMove={(e) => {
        const nd = draggingNodeRef.current;
        if (nd) {
          const factor = screenToWorldScale();
          const nx = Math.max(30, Math.min(WORLD_W - 30, nd.origX + (e.clientX - nd.startClientX) * factor));
          const ny = Math.max(30, Math.min(WORLD_H - 30, nd.origY + (e.clientY - nd.startClientY) * factor));
          updateStation(nd.stationId, { schematicCoord: [nx, ny] });
          return;
        }
        const d = draggingPanRef.current;
        if (!d) return;
        setPan({ x: d.ox + (e.clientX - d.startX), y: d.oy + (e.clientY - d.startY) });
      }}
      onPointerUp={() => {
        draggingNodeRef.current = null;
        draggingPanRef.current = null;
      }}
      onPointerLeave={() => {
        draggingNodeRef.current = null;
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
            const nonTrainStopping = stopping.filter((l) => l.mode !== 'train');
            const isTrainOnly = nonTrainStopping.length === 0;
            const isHub = nonTrainStopping.length >= 2;
            const overflowCount = nonTrainStopping.length > 3 ? nonTrainStopping.length - 3 : 0;
            const mainColor = stopping[0]?.color ?? '#2563eb';
            const thName = st.nameTh || st.nameEn || st.code;
            const enName = st.nameEn && st.nameEn !== st.nameTh ? st.nameEn : '';

            return (
              <g
                key={sid}
                data-schematic-node
                transform={`translate(${pos.x}, ${pos.y})`}
                style={{ cursor: editLayout ? 'move' : 'pointer' }}
                onPointerDown={(e) => {
                  if (!editLayout) return;
                  e.stopPropagation();
                  draggingNodeRef.current = {
                    stationId: sid,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    origX: pos.x,
                    origY: pos.y,
                  };
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!editLayout) setSelectedStationId(sid);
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
                {overflowCount > 0 && (
                  <g transform="translate(12, 8)">
                    <rect
                      x={0}
                      y={-7}
                      width={22}
                      height={14}
                      rx={7}
                      fill={isDark ? '#1e293b' : '#0f172a'}
                      stroke={isDark ? '#475569' : '#ffffff'}
                      strokeWidth={1}
                    />
                    <text
                      x={11}
                      y={3.2}
                      textAnchor="middle"
                      fontSize={8.5}
                      fontWeight={700}
                      fill="#ffffff"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      +{overflowCount}
                    </text>
                  </g>
                )}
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

          {/* Real-Time Moving Vehicles */}
          {vehicles.map((v) => {
            const isFollowed = followedVehicleKey === v.key;
            const isTrain = v.line.mode === 'train';
            const pillW = isTrain ? 22 : 16;
            const pillH = isTrain ? 10 : 8.5;
            return (
              <g
                key={v.key}
                transform={`translate(${v.x}, ${v.y})`}
                style={{ cursor: 'pointer' }}
                onClick={(e) => {
                  e.stopPropagation();
                  useFollowStore.getState().followVehicle(v.key);
                  useFollowStore.getState().updateSnapshot(v.snapshot);
                }}
              >
                {isFollowed && (
                  <circle
                    r={isTrain ? 15 : 12}
                    fill="none"
                    stroke="#38bdf8"
                    strokeWidth={2.4}
                    opacity={0.95}
                  />
                )}
                <g transform={`rotate(${v.angleDeg})`}>
                  <rect
                    x={-pillW / 2}
                    y={-pillH / 2}
                    width={pillW}
                    height={pillH}
                    rx={pillH / 2}
                    fill={v.line.color}
                    stroke="#ffffff"
                    strokeWidth={1.8}
                  />
                  {/* Directional nose chevron */}
                  <polygon
                    points={`${pillW / 2 - 4},${-2.5} ${pillW / 2 - 1},0 ${pillW / 2 - 4},2.5`}
                    fill="#ffffff"
                  />
                </g>
                {v.label && (
                  <text
                    y={pillH / 2 + 10}
                    textAnchor="middle"
                    fontSize={8.5}
                    fontWeight={700}
                    fill={isDark ? '#f8fafc' : '#0f172a'}
                    stroke={labelHalo}
                    strokeWidth={3}
                    paintOrder="stroke fill"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {v.label}
                  </text>
                )}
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

      {/* Floating Schematic Layout & Export Toolbar */}
      <div
        data-schematic-ui
        style={{
          position: 'absolute',
          top: 14,
          left: 14,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 6,
          padding: 5,
          borderRadius: 12,
          background: isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.9)',
          backdropFilter: 'blur(12px)',
          border: '1px solid var(--border)',
          boxShadow: 'var(--shadow-sm)',
          zIndex: 15,
        }}
      >
        <button
          type="button"
          className={`mp-icon-btn ${editLayout ? 'is-on' : ''}`}
          style={{ width: 'auto', height: 30, paddingInline: 9, gap: 5, fontSize: 12, fontWeight: 600 }}
          onClick={() => setEditLayout((v) => !v)}
          title={
            language === 'th'
              ? 'เปิดโหมดลากจัดตำแหน่งสถานีเอง (ไม่กระทบพิกัด GPS จริง)'
              : 'Toggle manual node dragging (keeps GPS coordinates unchanged)'
          }
        >
          <Move size={13} />
          <span>{language === 'th' ? 'จัดผังเอง' : 'Edit Layout'}</span>
        </button>

        <button
          type="button"
          className="mp-icon-btn"
          style={{ width: 'auto', height: 30, paddingInline: 9, gap: 5, fontSize: 12, fontWeight: 600 }}
          onClick={handleAutoAlignOctilinear}
          disabled={!hasData}
          title={
            language === 'th'
              ? 'จัดเรียงเส้นอัตโนมัติตามมุม 0° / 45° / 90°'
              : 'Auto-align stations onto a 0°/45°/90° octilinear grid'
          }
        >
          <Sparkles size={13} />
          <span>{language === 'th' ? 'จัดเรียง 0°/45°/90°' : 'Auto 0°/45°/90°'}</span>
        </button>

        {hasCustomLayout && (
          <button
            type="button"
            className="mp-icon-btn"
            style={{ width: 'auto', height: 30, paddingInline: 9, gap: 5, fontSize: 12, fontWeight: 600 }}
            onClick={handleResetLayout}
            title={
              language === 'th'
                ? 'ล้างตำแหน่งที่จัดเอง กลับไปอิงพิกัด GPS'
                : 'Reset manual schematic positions back to GPS projection'
            }
          >
            <RotateCcw size={13} />
            <span>{language === 'th' ? 'รีเซ็ตผัง' : 'Reset'}</span>
          </button>
        )}

        <div style={{ width: 1, height: 18, background: 'var(--border)', marginInline: 2 }} />

        <button
          type="button"
          className="mp-icon-btn"
          style={{ width: 'auto', height: 30, paddingInline: 9, gap: 5, fontSize: 12, fontWeight: 600 }}
          onClick={handleExportSvg}
          disabled={!hasData}
          title={language === 'th' ? 'ส่งออกไฟล์เวกเตอร์ SVG' : 'Export vector SVG'}
        >
          <Download size={13} />
          <span>SVG</span>
        </button>

        <button
          type="button"
          className="mp-icon-btn"
          style={{ width: 'auto', height: 30, paddingInline: 9, gap: 5, fontSize: 12, fontWeight: 600 }}
          onClick={handleExportPng}
          disabled={!hasData}
          title={language === 'th' ? 'ส่งออกโปสเตอร์ PNG ความละเอียดสูง (2×)' : 'Export high-res 2× PNG poster'}
        >
          <ImageDown size={13} />
          <span>PNG</span>
        </button>
      </div>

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
