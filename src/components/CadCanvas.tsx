import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { CadDocument, CadEntity, CadPoint, EntityView } from '../types/cad.ts';

export type CadTool = 'select' | 'box' | 'polyline' | 'text' | 'dimension' | 'ruler';

interface CadCanvasProps {
  document: CadDocument;
  selectedId: string | null;
  activeTool: CadTool;
  zoom: number;
  pan: { x: number; y: number };
  snapToGrid: boolean;
  onZoomChange: (zoom: number) => void;
  onPanChange: (pan: { x: number; y: number }) => void;
  onSelectEntity: (id: string | null) => void;
  onUpdateEntity: (id: string, patch: Partial<CadEntity>, commitHistory?: boolean) => void;
  onAddEntity: (entity: CadEntity) => void;
  onToolComplete: () => void;
}

const FABRIC_TEX = '/src/assets/images/texture_fabric_weave_1796732724587.jpg';
const ALUM_TEX = '/src/assets/images/texture_brushed_aluminum_1796732729002.jpg';

function renderCatalogSymbolInBox(entity: CadEntity): React.ReactNode {
  const w = entity.width;
  const h = entity.height;
  const stroke = entity.strokeColor || '#27272A';
  const key = entity.componentKey;

  if (entity.textureId === 'fabric') {
    return (
      <g>
        <image
          href={FABRIC_TEX}
          x={0}
          y={0}
          width={w}
          height={h}
          preserveAspectRatio="xMidYMid slice"
        />
        <rect x={0} y={0} width={w} height={h} fill="none" stroke={stroke} strokeWidth={1} />
      </g>
    );
  }

  if (entity.textureId === 'aluminum') {
    return (
      <g>
        <image
          href={ALUM_TEX}
          x={0}
          y={0}
          width={w}
          height={h}
          preserveAspectRatio="xMidYMid slice"
          opacity={0.45}
        />
        <rect
          x={0}
          y={0}
          width={w}
          height={h}
          rx={entity.radius || 0}
          fill="none"
          stroke={stroke}
          strokeWidth={1.4}
        />
      </g>
    );
  }

  switch (key) {
    case 'office_chair':
      return (
        <g>
          <rect x={w * 0.14} y={h * 0.14} width={w * 0.72} height={h * 0.68} rx={w * 0.15} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <line x1={w * 0.06} y1={h * 0.28} x2={w * 0.06} y2={h * 0.72} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
          <line x1={w * 0.94} y1={h * 0.28} x2={w * 0.94} y2={h * 0.72} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
          <path d={`M ${w * 0.28} ${h * 0.12} Q ${w * 0.5} ${h * 0.02} ${w * 0.72} ${h * 0.12}`} fill="none" stroke={stroke} strokeWidth={1.1} />
          <circle cx={w * 0.22} cy={h * 0.88} r={Math.max(1.5, w * 0.05)} fill="#FFF" stroke={stroke} strokeWidth={0.9} />
          <circle cx={w * 0.78} cy={h * 0.88} r={Math.max(1.5, w * 0.05)} fill="#FFF" stroke={stroke} strokeWidth={0.9} />
        </g>
      );
    case 'wing_chair':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={3} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <rect x={w * 0.16} y={h * 0.08} width={w * 0.68} height={h * 0.26} rx={2} fill="#FFFFFF" stroke={stroke} strokeWidth={0.9} />
          <line x1={0} y1={h * 0.34} x2={w * 0.16} y2={h * 0.34} stroke={stroke} strokeWidth={0.9} />
          <line x1={w * 0.84} y1={h * 0.34} x2={w} y2={h * 0.34} stroke={stroke} strokeWidth={0.9} />
          <text x={w / 2} y={h * 0.62} fontSize={Math.max(4, Math.min(7, w * 0.12))} textAnchor="middle" fill="#27272A" fontFamily="Plus Jakarta Sans, sans-serif">
            wing chair
          </text>
          <text x={w / 2} y={h * 0.76} fontSize={Math.max(3.5, Math.min(5.5, w * 0.09))} textAnchor="middle" fill="#71717A" fontFamily="JetBrains Mono, monospace">
            {Math.round(w)} × {Math.round(h)}
          </text>
        </g>
      );
    case 'bar_stool':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={Math.min(w, h) * 0.24} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <text x={w / 2} y={h * 0.48} fontSize={Math.max(4, Math.min(6.5, w * 0.14))} textAnchor="middle" fill="#27272A" fontFamily="Plus Jakarta Sans, sans-serif">
            stool
          </text>
          <text x={w / 2} y={h * 0.68} fontSize={Math.max(3.5, Math.min(5, w * 0.1))} textAnchor="middle" fill="#71717A" fontFamily="JetBrains Mono, monospace">
            {Math.round(w)} × {Math.round(h)}
          </text>
        </g>
      );
    case 'dining_chair':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={1.5} fill="#FFFFFF" stroke={stroke} strokeWidth={1} />
          <line x1={0} y1={h * 0.22} x2={w} y2={h * 0.22} stroke={stroke} strokeWidth={0.9} />
        </g>
      );
    case 'bed':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={2} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <rect x={w * 0.08} y={h * 0.04} width={w * 0.38} height={h * 0.16} rx={2} fill="#FFFFFF" stroke={stroke} strokeWidth={0.9} />
          <rect x={w * 0.54} y={h * 0.04} width={w * 0.38} height={h * 0.16} rx={2} fill="#FFFFFF" stroke={stroke} strokeWidth={0.9} />
          <line x1={0} y1={h * 0.27} x2={w} y2={h * 0.27} stroke={stroke} strokeWidth={1} />
          <text x={w / 2} y={h * 0.58} fontSize={Math.max(6, Math.min(9, w * 0.09))} textAnchor="middle" fill="#27272A" fontFamily="Plus Jakarta Sans, sans-serif">
            bed
          </text>
          <text x={w / 2} y={h * 0.67} fontSize={Math.max(5, Math.min(7, w * 0.07))} textAnchor="middle" fill="#71717A" fontFamily="JetBrains Mono, monospace">
            {Math.round(w)} × {Math.round(h)}
          </text>
        </g>
      );
    case 'desk':
    case 'dining_table':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <text x={w / 2} y={h * 0.48} fontSize={Math.max(5, Math.min(8, Math.min(w, h) * 0.14))} textAnchor="middle" fill="#27272A" fontFamily="Plus Jakarta Sans, sans-serif">
            {entity.name.toLowerCase()}
          </text>
          <text x={w / 2} y={h * 0.68} fontSize={Math.max(4, Math.min(6.5, Math.min(w, h) * 0.11))} textAnchor="middle" fill="#71717A" fontFamily="JetBrains Mono, monospace">
            {Math.round(w)} × {Math.round(h)}
          </text>
        </g>
      );
    case 'sofa':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={2} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          {w >= h ? (
            <>
              <line x1={0} y1={h * 0.22} x2={w} y2={h * 0.22} stroke={stroke} strokeWidth={0.9} />
              <line x1={w * 0.33} y1={h * 0.22} x2={w * 0.33} y2={h} stroke={stroke} strokeWidth={0.8} />
              <line x1={w * 0.66} y1={h * 0.22} x2={w * 0.66} y2={h} stroke={stroke} strokeWidth={0.8} />
            </>
          ) : (
            <>
              <line x1={w * 0.24} y1={0} x2={w * 0.24} y2={h} stroke={stroke} strokeWidth={0.9} />
              <line x1={w * 0.24} y1={h * 0.25} x2={w} y2={h * 0.25} stroke={stroke} strokeWidth={0.8} />
              <line x1={w * 0.24} y1={h * 0.5} x2={w} y2={h * 0.5} stroke={stroke} strokeWidth={0.8} />
              <line x1={w * 0.24} y1={h * 0.75} x2={w} y2={h * 0.75} stroke={stroke} strokeWidth={0.8} />
            </>
          )}
        </g>
      );
    case 'cupboard':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <path d={`M 0 ${h * 0.33} A ${w * 0.45} ${h * 0.16} 0 0 1 ${-w * 0.35} ${h * 0.18}`} fill="none" stroke="#9CA3AF" strokeWidth={0.8} />
          <path d={`M 0 ${h * 0.66} A ${w * 0.45} ${h * 0.16} 0 0 1 ${-w * 0.35} ${h * 0.5}`} fill="none" stroke="#9CA3AF" strokeWidth={0.8} />
          <text x={w / 2} y={h / 2} fontSize={6} textAnchor="middle" fill="#27272A" fontFamily="Plus Jakarta Sans, sans-serif">
            cupboard
          </text>
        </g>
      );
    case 'fridge':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <line x1={0} y1={h * 0.22} x2={w} y2={h * 0.22} stroke={stroke} strokeWidth={0.9} />
          <text x={w / 2} y={h * 0.55} fontSize={5.5} textAnchor="middle" fill="#27272A" fontFamily="Plus Jakarta Sans, sans-serif">
            fridge
          </text>
          <text x={w / 2} y={h * 0.76} fontSize={4.8} textAnchor="middle" fill="#71717A" fontFamily="JetBrains Mono, monospace">
            {Math.round(w)} × {Math.round(h)}
          </text>
        </g>
      );
    case 'stove':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <circle cx={w * 0.32} cy={h * 0.32} r={Math.min(w, h) * 0.13} fill="none" stroke={stroke} strokeWidth={1} />
          <circle cx={w * 0.68} cy={h * 0.32} r={Math.min(w, h) * 0.13} fill="none" stroke={stroke} strokeWidth={1} />
          <circle cx={w * 0.32} cy={h * 0.68} r={Math.min(w, h) * 0.1} fill="none" stroke={stroke} strokeWidth={1} />
          <circle cx={w * 0.68} cy={h * 0.68} r={Math.min(w, h) * 0.13} fill="none" stroke={stroke} strokeWidth={1} />
        </g>
      );
    case 'sink_cornered':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <rect x={w * 0.08} y={h * 0.14} width={w * 0.38} height={h * 0.72} rx={1.5} fill="none" stroke={stroke} strokeWidth={0.9} />
          <rect x={w * 0.54} y={h * 0.14} width={w * 0.38} height={h * 0.72} rx={1.5} fill="none" stroke={stroke} strokeWidth={0.9} />
          <circle cx={w * 0.27} cy={h * 0.5} r={Math.min(w, h) * 0.06} fill="none" stroke={stroke} strokeWidth={0.8} />
          <circle cx={w * 0.73} cy={h * 0.5} r={Math.min(w, h) * 0.06} fill="none" stroke={stroke} strokeWidth={0.8} />
        </g>
      );
    case 'sink_rounded':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={Math.min(w, h) * 0.2} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <ellipse cx={w * 0.3} cy={h * 0.52} rx={w * 0.18} ry={h * 0.3} fill="none" stroke={stroke} strokeWidth={0.9} />
          <ellipse cx={w * 0.7} cy={h * 0.52} rx={w * 0.18} ry={h * 0.3} fill="none" stroke={stroke} strokeWidth={0.9} />
          <circle cx={w * 0.3} cy={h * 0.35} r={2} fill="none" stroke={stroke} strokeWidth={0.8} />
          <circle cx={w * 0.7} cy={h * 0.35} r={2} fill="none" stroke={stroke} strokeWidth={0.8} />
        </g>
      );
    case 'shower':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <rect x={w * 0.08} y={h * 0.08} width={w * 0.84} height={h * 0.84} fill="none" stroke={stroke} strokeWidth={0.8} />
          <circle cx={w * 0.5} cy={h * 0.5} r={Math.min(w, h) * 0.05} fill="none" stroke={stroke} strokeWidth={0.8} />
          <text x={w / 2} y={h * 0.72} fontSize={5.5} textAnchor="middle" fill="#27272A" fontFamily="Plus Jakarta Sans, sans-serif">
            shower
          </text>
        </g>
      );
    case 'bathtub_rounded':
    case 'bathtub_cornered':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={key === 'bathtub_rounded' ? Math.min(w, h) * 0.35 : 2} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <rect x={w * 0.08} y={h * 0.12} width={w * 0.84} height={h * 0.76} rx={key === 'bathtub_rounded' ? Math.min(w, h) * 0.28 : 4} fill="none" stroke={stroke} strokeWidth={0.9} />
          <circle cx={w * 0.82} cy={h * 0.5} r={Math.min(w, h) * 0.05} fill="none" stroke={stroke} strokeWidth={0.8} />
          <text x={w * 0.45} y={h * 0.54} fontSize={5.5} textAnchor="middle" fill="#27272A" fontFamily="Plus Jakarta Sans, sans-serif">
            bathtub
          </text>
        </g>
      );
    case 'toilet':
      return (
        <g>
          <rect x={w * 0.1} y={0} width={w * 0.8} height={h * 0.28} rx={2} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <path d={`M ${w * 0.14} ${h * 0.28} H ${w * 0.86} V ${h * 0.65} C ${w * 0.86} ${h * 0.92} ${w * 0.68} ${h} ${w * 0.5} ${h} C ${w * 0.32} ${h} ${w * 0.14} ${h * 0.92} ${w * 0.14} ${h * 0.65} Z`} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <ellipse cx={w * 0.5} cy={h * 0.64} rx={w * 0.22} ry={h * 0.24} fill="none" stroke={stroke} strokeWidth={0.8} />
        </g>
      );
    case 'round_table':
      return (
        <g>
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) / 2} fill="#FFFFFF" stroke={stroke} strokeWidth={1.1} />
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.4} fill="none" stroke="#9CA3AF" strokeWidth={0.7} strokeDasharray="3 2" />
        </g>
      );
    case 'pcb_outline':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={2} fill="rgba(232, 213, 183, 0.16)" stroke="#B08B57" strokeWidth={1.1} strokeDasharray="4 2" />
          <circle cx={4} cy={4} r={1.6} fill="none" stroke="#B08B57" strokeWidth={0.8} />
          <circle cx={w - 4} cy={4} r={1.6} fill="none" stroke="#B08B57" strokeWidth={0.8} />
          <circle cx={4} cy={h - 4} r={1.6} fill="none" stroke="#B08B57" strokeWidth={0.8} />
          <circle cx={w - 4} cy={h - 4} r={1.6} fill="none" stroke="#B08B57" strokeWidth={0.8} />
        </g>
      );
    case 'usb_c':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={h / 2} fill="rgba(232, 213, 183, 0.25)" stroke="#B08B57" strokeWidth={1} />
          <line x1={w * 0.2} y1={h / 2} x2={w * 0.8} y2={h / 2} stroke="#1F2937" strokeWidth={0.8} />
        </g>
      );
    case 'rj45':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={1} fill="rgba(232, 213, 183, 0.25)" stroke="#B08B57" strokeWidth={1} />
          <line x1={w * 0.2} y1={h * 0.78} x2={w * 0.8} y2={h * 0.78} stroke="#1F2937" strokeWidth={1} />
        </g>
      );
    case 'dc_jack':
      return (
        <g>
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) / 2} fill="rgba(232, 213, 183, 0.25)" stroke="#B08B57" strokeWidth={1} />
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.18} fill="#1F2937" />
        </g>
      );
    case 'oled_bezel':
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={1.5} fill="rgba(232, 213, 183, 0.16)" stroke="#B08B57" strokeWidth={1} />
          <rect x={w * 0.12} y={h * 0.16} width={w * 0.76} height={h * 0.68} fill="none" stroke="#1F2937" strokeWidth={0.7} />
        </g>
      );
    case 'fan_grille':
    case 'heatsink': {
      const slots = Math.max(3, Math.floor(h / 5));
      const lines = [];
      for (let i = 1; i <= slots; i++) {
        const ly = (h / (slots + 1)) * i;
        lines.push(
          <line key={i} x1={w * 0.12} y1={ly} x2={w * 0.88} y2={ly} stroke="#B08B57" strokeWidth={1.1} strokeLinecap="round" />
        );
      }
      return (
        <g>
          <rect x={0} y={0} width={w} height={h} rx={1.5} fill="none" stroke="#9CA3AF" strokeWidth={0.6} strokeDasharray="2 2" />
          {lines}
        </g>
      );
    }
    default:
      return (
        <rect
          x={0}
          y={0}
          width={w}
          height={h}
          rx={entity.radius || 0}
          fill={entity.fillColor || (entity.type === 'cutout' ? 'rgba(232, 213, 183, 0.22)' : '#FFFFFF')}
          stroke={entity.type === 'cutout' ? '#B08B57' : stroke}
          strokeWidth={1.1}
        />
      );
  }
}

export const CadCanvas: React.FC<CadCanvasProps> = ({
  document,
  selectedId,
  activeTool,
  zoom,
  pan,
  snapToGrid,
  onZoomChange,
  onPanChange,
  onSelectEntity,
  onUpdateEntity,
  onAddEntity,
  onToolComplete,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ mx: number; my: number; px: number; py: number } | null>(null);

  const [dragEntity, setDragEntity] = useState<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origPoints?: CadPoint[];
  } | null>(null);

  const [resizeState, setResizeState] = useState<{
    id: string;
    corner: 'se' | 'ne' | 'sw' | 'nw';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const [drawBox, setDrawBox] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    view: EntityView;
  } | null>(null);

  const [polyPoints, setPolyPoints] = useState<CadPoint[]>([]);
  const [polyCursor, setPolyCursor] = useState<CadPoint | null>(null);

  const [measurePts, setMeasurePts] = useState<{ a: CadPoint; b: CadPoint } | null>(null);
  const [dimStart, setDimStart] = useState<{ pt: CadPoint; cur: CadPoint; view: EntityView } | null>(null);

  const snap = useCallback(
    (v: number) => {
      if (!snapToGrid) return Number(v.toFixed(2));
      const g = Math.max(1, document.gridSize || 10);
      return Math.round(v / (g / 2)) * (g / 2);
    },
    [snapToGrid, document.gridSize]
  );

  // Determine multi-view layout offsets when activeView === 'all'
  const viewOffsets = React.useMemo(() => {
    const gap = Math.max(40, Math.round(document.overallDims.width * 0.28));
    const w = document.overallDims.width || 120;
    const d = document.overallDims.depth || 80;
    if (document.activeView === 'all') {
      return {
        top: { ox: 0, oy: 0, label: 'TOP VIEW (XY)' },
        front: { ox: 0, oy: d + gap, label: 'FRONT VIEW (XZ)' },
        side: { ox: w + gap, oy: d + gap, label: 'SIDE VIEW (YZ)' },
      };
    }
    return {
      top: { ox: 0, oy: 0, label: '' },
      front: { ox: 0, oy: 0, label: '' },
      side: { ox: 0, oy: 0, label: '' },
    };
  }, [document.activeView, document.overallDims.width, document.overallDims.depth]);

  const screenToCad = useCallback(
    (clientX: number, clientY: number): CadPoint => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - pan.x) / zoom,
        y: (sy - pan.y) / zoom,
      };
    },
    [pan, zoom]
  );

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      const factor = e.deltaY < 0 ? 1.1 : 0.91;
      const nextZoom = Math.min(12, Math.max(0.2, zoom * factor));
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const wx = (mx - pan.x) / zoom;
      const wy = (my - pan.y) / zoom;
      onZoomChange(nextZoom);
      onPanChange({
        x: mx - wx * nextZoom,
        y: my - wy * nextZoom,
      });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPolyPoints([]);
        setPolyCursor(null);
        setDrawBox(null);
        setDimStart(null);
        setMeasurePts(null);
      } else if (e.key === 'Enter' && polyPoints.length >= 2) {
        finishPolyline();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const finishPolyline = () => {
    if (polyPoints.length < 2) {
      setPolyPoints([]);
      return;
    }
    const minX = Math.min(...polyPoints.map((p) => p.x));
    const maxX = Math.max(...polyPoints.map((p) => p.x));
    const minY = Math.min(...polyPoints.map((p) => p.y));
    const maxY = Math.max(...polyPoints.map((p) => p.y));
    const isFloorplan = document.domain === 'floorplan';

    onAddEntity({
      id: `draw-poly-${Date.now()}`,
      layerId: document.layers[0]?.id || 'layer-walls',
      view: document.activeView === 'front' || document.activeView === 'side' ? document.activeView : 'top',
      type: isFloorplan ? 'wall' : 'polyline',
      name: isFloorplan ? 'Wall Segment' : 'Profile Trace',
      x: minX,
      y: minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
      rotation: 0,
      points: polyPoints,
      thickness: document.overallDims.wallThickness || (isFloorplan ? 12 : 2),
      extrusionHeight: document.overallDims.height,
    });
    setPolyPoints([]);
    setPolyCursor(null);
    onToolComplete();
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const pt = screenToCad(e.clientX, e.clientY);
    const snapped = { x: snap(pt.x), y: snap(pt.y) };
    const activeEntityView: EntityView =
      document.activeView === 'front' || document.activeView === 'side' ? document.activeView : 'top';

    // Middle mouse or Alt+Left drag -> pan
    if (e.button === 1 || e.altKey) {
      setIsPanning(true);
      panStartRef.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y };
      return;
    }

    if (activeTool === 'select') {
      // Clicked on background
      if (e.target === svgRef.current || (e.target as SVGElement).dataset?.bg === 'true') {
        onSelectEntity(null);
        setIsPanning(true);
        panStartRef.current = { mx: e.clientX, my: e.clientY, px: pan.x, py: pan.y };
      }
      return;
    }

    if (activeTool === 'box') {
      setDrawBox({
        startX: snapped.x,
        startY: snapped.y,
        curX: snapped.x,
        curY: snapped.y,
        view: activeEntityView,
      });
      return;
    }

    if (activeTool === 'polyline') {
      setPolyPoints((prev) => [...prev, snapped]);
      setPolyCursor(snapped);
      return;
    }

    if (activeTool === 'text') {
      onAddEntity({
        id: `lbl-${Date.now()}`,
        layerId: document.layers.find((l) => l.id.includes('label'))?.id || document.layers[0]?.id || 'layer-walls',
        view: activeEntityView,
        type: 'text',
        name: document.domain === 'floorplan' ? 'ROOM' : 'CALLOUT',
        x: snapped.x,
        y: snapped.y,
        width: 80,
        height: 24,
        rotation: 0,
        text: document.domain === 'floorplan' ? 'NEW ROOM' : 'PORT / FEATURE',
        subtext: document.domain === 'floorplan' ? '12.0 sq m' : `±0.10 ${document.unit}`,
      });
      onToolComplete();
      return;
    }

    if (activeTool === 'dimension') {
      if (!dimStart) {
        setDimStart({ pt: snapped, cur: snapped, view: activeEntityView });
      } else {
        const dist = Math.hypot(snapped.x - dimStart.pt.x, snapped.y - dimStart.pt.y);
        if (dist > 0.5) {
          onAddEntity({
            id: `dim-${Date.now()}`,
            layerId: document.layers.find((l) => l.id.includes('dim'))?.id || document.layers[0]?.id || 'layer-dims',
            view: dimStart.view,
            type: 'dimension',
            name: `Dim ${dist.toFixed(2)} ${document.unit}`,
            x: Math.min(dimStart.pt.x, snapped.x),
            y: Math.min(dimStart.pt.y, snapped.y),
            width: Math.max(1, Math.abs(snapped.x - dimStart.pt.x)),
            height: Math.max(1, Math.abs(snapped.y - dimStart.pt.y)),
            rotation: 0,
            points: [dimStart.pt, snapped],
            text: `${dist.toFixed(2)} ${document.unit}`,
          });
        }
        setDimStart(null);
        onToolComplete();
      }
      return;
    }

    if (activeTool === 'ruler') {
      setMeasurePts({ a: snapped, b: snapped });
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isPanning && panStartRef.current) {
      onPanChange({
        x: panStartRef.current.px + (e.clientX - panStartRef.current.mx),
        y: panStartRef.current.py + (e.clientY - panStartRef.current.my),
      });
      return;
    }

    const pt = screenToCad(e.clientX, e.clientY);
    const snapped = { x: snap(pt.x), y: snap(pt.y) };

    if (dragEntity) {
      const dx = snap(pt.x - dragEntity.startX);
      const dy = snap(pt.y - dragEntity.startY);
      const patch: Partial<CadEntity> = {
        x: Number((dragEntity.origX + dx).toFixed(2)),
        y: Number((dragEntity.origY + dy).toFixed(2)),
      };
      if (dragEntity.origPoints) {
        patch.points = dragEntity.origPoints.map((p) => ({
          x: Number((p.x + dx).toFixed(2)),
          y: Number((p.y + dy).toFixed(2)),
        }));
      }
      onUpdateEntity(dragEntity.id, patch, false);
      return;
    }

    if (resizeState) {
      const dx = snap(pt.x - resizeState.startX);
      const dy = snap(pt.y - resizeState.startY);
      let nextX = resizeState.origX;
      let nextY = resizeState.origY;
      let nextW = resizeState.origW;
      let nextH = resizeState.origH;

      if (resizeState.corner.includes('e')) {
        nextW = Math.max(2, resizeState.origW + dx);
      }
      if (resizeState.corner.includes('s')) {
        nextH = Math.max(2, resizeState.origH + dy);
      }
      if (resizeState.corner.includes('w')) {
        nextW = Math.max(2, resizeState.origW - dx);
        nextX = resizeState.origX + (resizeState.origW - nextW);
      }
      if (resizeState.corner.includes('n')) {
        nextH = Math.max(2, resizeState.origH - dy);
        nextY = resizeState.origY + (resizeState.origH - nextH);
      }

      onUpdateEntity(
        resizeState.id,
        {
          x: Number(nextX.toFixed(2)),
          y: Number(nextY.toFixed(2)),
          width: Number(nextW.toFixed(2)),
          height: Number(nextH.toFixed(2)),
        },
        false
      );
      return;
    }

    if (drawBox) {
      setDrawBox((prev) => (prev ? { ...prev, curX: snapped.x, curY: snapped.y } : null));
    } else if (polyPoints.length > 0) {
      setPolyCursor(snapped);
    } else if (dimStart) {
      setDimStart((prev) => (prev ? { ...prev, cur: snapped } : null));
    } else if (measurePts && e.buttons === 1 && activeTool === 'ruler') {
      setMeasurePts((prev) => (prev ? { ...prev, b: snapped } : null));
    }
  };

  const handleSvgPointerUp = () => {
    if (isPanning) {
      setIsPanning(false);
      panStartRef.current = null;
    }
    if (dragEntity) {
      onUpdateEntity(dragEntity.id, {}, true);
      setDragEntity(null);
    }
    if (resizeState) {
      onUpdateEntity(resizeState.id, {}, true);
      setResizeState(null);
    }
    if (drawBox) {
      const x = Math.min(drawBox.startX, drawBox.curX);
      const y = Math.min(drawBox.startY, drawBox.curY);
      const w = Math.abs(drawBox.curX - drawBox.startX);
      const h = Math.abs(drawBox.curY - drawBox.startY);
      if (w >= 2 && h >= 2) {
        onAddEntity({
          id: `box-${Date.now()}`,
          layerId: document.layers[0]?.id || 'layer-shell',
          view: drawBox.view,
          type: document.domain === 'enclosure' ? 'cutout' : 'rect',
          name: document.domain === 'enclosure' ? 'Enclosure Cutout' : 'Room Zone',
          x,
          y,
          width: w,
          height: h,
          rotation: 0,
          extrusionHeight: document.overallDims.height,
        });
      }
      setDrawBox(null);
      onToolComplete();
    }
  };

  const visibleLayerSet = new Set(
    document.layers.filter((l) => l.visible).map((l) => l.id)
  );
  const lockedLayerSet = new Set(
    document.layers.filter((l) => l.locked).map((l) => l.id)
  );

  const visibleEntities = document.entities.filter((e) => {
    const layerVisible = visibleLayerSet.size === 0 || visibleLayerSet.has(e.layerId);
    const viewMatches = document.activeView === 'all' || e.view === document.activeView;
    return layerVisible && viewMatches;
  });

  const rulerDist = measurePts
    ? Math.hypot(measurePts.b.x - measurePts.a.x, measurePts.b.y - measurePts.a.y)
    : 0;

  return (
    <div className="absolute inset-0 bg-[#F5F5F6] overflow-hidden">
      <svg
        ref={svgRef}
        onWheel={handleWheel}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onDoubleClick={() => {
          if (activeTool === 'polyline' && polyPoints.length >= 2) {
            finishPolyline();
          }
        }}
        className={`w-full h-full block ${
          isPanning
            ? 'cursor-grabbing'
            : activeTool === 'select'
            ? 'cursor-default'
            : 'cursor-crosshair'
        }`}
      >
        <defs>
          <pattern
            id="cadify-grid"
            width={Math.max(10, document.gridSize * zoom)}
            height={Math.max(10, document.gridSize * zoom)}
            patternUnits="userSpaceOnUse"
            x={pan.x % Math.max(10, document.gridSize * zoom)}
            y={pan.y % Math.max(10, document.gridSize * zoom)}
          >
            <path
              d={`M ${Math.max(10, document.gridSize * zoom)} 0 L 0 0 0 ${Math.max(
                10,
                document.gridSize * zoom
              )}`}
              fill="none"
              stroke="rgba(24, 24, 27, 0.035)"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        <rect data-bg="true" width="100%" height="100%" fill="url(#cadify-grid)" />

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Multi-view Orthographic Frame Titles when activeView === 'all' */}
          {document.activeView === 'all' &&
            (['top', 'front', 'side'] as EntityView[]).map((v) => {
              const off = viewOffsets[v];
              return (
                <text
                  key={v}
                  x={off.ox}
                  y={off.oy - 22}
                  fontSize={7 / Math.min(1.5, Math.max(0.5, zoom / 2))}
                  fontWeight={600}
                  fill="#71717A"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {off.label}
                </text>
              );
            })}

          {/* Render CAD Entities */}
          {visibleEntities.map((entity) => {
            const off = viewOffsets[entity.view] || { ox: 0, oy: 0 };
            const isSelected = entity.id === selectedId;
            const isLocked = lockedLayerSet.has(entity.layerId);
            const cx = entity.x + entity.width / 2;
            const cy = entity.y + entity.height / 2;

            const startDrag = (ev: React.PointerEvent) => {
              if (activeTool !== 'select' || isLocked) return;
              ev.stopPropagation();
              onSelectEntity(entity.id);
              const pt = screenToCad(ev.clientX, ev.clientY);
              setDragEntity({
                id: entity.id,
                startX: pt.x,
                startY: pt.y,
                origX: entity.x,
                origY: entity.y,
                origPoints: entity.points ? entity.points.map((p) => ({ ...p })) : undefined,
              });
            };

            return (
              <g
                key={entity.id}
                transform={`translate(${off.ox}, ${off.oy})`}
                onPointerDown={startDrag}
                className={activeTool === 'select' && !isLocked ? 'cursor-move' : undefined}
              >
                {entity.type === 'wall' && entity.points && entity.points.length >= 2 && (
                  <g>
                    <path
                      d={entity.points
                        .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                        .join(' ')}
                      fill="none"
                      stroke="#3D3F43"
                      strokeWidth={entity.thickness || 12}
                      strokeLinecap="square"
                    />
                  </g>
                )}

                {entity.type === 'polyline' && entity.points && entity.points.length >= 2 && (
                  <path
                    d={entity.points
                      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                      .join(' ')}
                    fill="none"
                    stroke={entity.strokeColor || '#1F2937'}
                    strokeWidth={Math.max(1.2 / zoom, entity.thickness || 1.1)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {(entity.type === 'circle' || entity.type === 'boss') && (
                  <g>
                    <circle
                      cx={entity.x + entity.width / 2}
                      cy={entity.y + entity.height / 2}
                      r={entity.radius || Math.min(entity.width, entity.height) / 2}
                      fill={entity.fillColor || 'rgba(232, 213, 183, 0.2)'}
                      stroke={entity.strokeColor || '#B08B57'}
                      strokeWidth={1.3 / Math.max(0.6, zoom)}
                    />
                    {entity.type === 'boss' && (
                      <circle
                        cx={entity.x + entity.width / 2}
                        cy={entity.y + entity.height / 2}
                        r={(entity.radius || Math.min(entity.width, entity.height) / 2) * 0.45}
                        fill="none"
                        stroke="#27272A"
                        strokeWidth={0.9 / Math.max(0.6, zoom)}
                      />
                    )}
                  </g>
                )}

                {entity.type === 'door' && (
                  <g
                    transform={`translate(${entity.x}, ${entity.y}) rotate(${
                      entity.rotation || 0
                    })`}
                  >
                    <rect x={-2} y={-4} width={entity.width + 4} height={8} fill="#F5F5F6" />
                    <line
                      x1={0}
                      y1={0}
                      x2={entity.width}
                      y2={0}
                      stroke="#1F2937"
                      strokeWidth={1.6}
                    />
                    <path
                      d={`M ${entity.width} 0 A ${entity.width} ${entity.width} 0 0 1 0 ${entity.width}`}
                      fill="none"
                      stroke="#27272A"
                      strokeWidth={1}
                    />
                    <text
                      x={entity.width * 0.48}
                      y={-5}
                      fontSize={7.5}
                      textAnchor="middle"
                      fill="#18181B"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {entity.metadata?.tolerance || '90 cm'}
                    </text>
                  </g>
                )}

                {entity.type === 'text' && (
                  <g transform={`translate(${entity.x}, ${entity.y})`}>
                    <text
                      x={0}
                      y={0}
                      fontSize={10}
                      fontWeight={600}
                      textAnchor="middle"
                      fill="#18181B"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {entity.text || entity.name}
                    </text>
                    {entity.subtext && (
                      <text
                        x={0}
                        y={13}
                        fontSize={8.5}
                        textAnchor="middle"
                        fill="#52525B"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                      >
                        {entity.subtext}
                      </text>
                    )}
                  </g>
                )}

                {entity.type === 'dimension' && entity.points && entity.points.length >= 2 && (
                  <g>
                    <line
                      x1={entity.points[0].x}
                      y1={entity.points[0].y}
                      x2={entity.points[1].x}
                      y2={entity.points[1].y}
                      stroke="#B08B57"
                      strokeWidth={1.1 / Math.max(0.6, zoom)}
                      strokeDasharray={`${3 / zoom} ${2 / zoom}`}
                    />
                    <circle
                      cx={entity.points[0].x}
                      cy={entity.points[0].y}
                      r={2 / Math.max(0.6, zoom)}
                      fill="#B08B57"
                    />
                    <circle
                      cx={entity.points[1].x}
                      cy={entity.points[1].y}
                      r={2 / Math.max(0.6, zoom)}
                      fill="#B08B57"
                    />
                    {entity.text && (
                      <text
                        x={(entity.points[0].x + entity.points[1].x) / 2}
                        y={(entity.points[0].y + entity.points[1].y) / 2 - 4 / zoom}
                        fontSize={9 / Math.max(0.6, zoom * 0.7)}
                        textAnchor="middle"
                        fill="#B08B57"
                        fontWeight={600}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {entity.text}
                      </text>
                    )}
                  </g>
                )}

                {(entity.type === 'component' ||
                  entity.type === 'rect' ||
                  entity.type === 'cutout' ||
                  entity.type === 'window' ||
                  entity.type === 'zone') && (
                  <g
                    transform={`translate(${entity.x}, ${entity.y}) rotate(${
                      entity.rotation || 0
                    } ${entity.width / 2} ${entity.height / 2}) ${
                      entity.flipX ? `translate(${entity.width},0) scale(-1,1)` : ''
                    } ${entity.flipY ? `translate(0,${entity.height}) scale(1,-1)` : ''}`}
                  >
                    {renderCatalogSymbolInBox(entity)}
                  </g>
                )}

                {/* Selection Frame with Corner Resize Handles (matching Image 2 purple outline) */}
                {isSelected && (
                  <g
                    transform={`rotate(${entity.rotation || 0} ${cx} ${cy})`}
                  >
                    <rect
                      x={entity.x - 2 / zoom}
                      y={entity.y - 2 / zoom}
                      width={entity.width + 4 / zoom}
                      height={entity.height + 4 / zoom}
                      fill="none"
                      stroke="#A855F7"
                      strokeWidth={1.6 / zoom}
                    />
                    {(['nw', 'ne', 'sw', 'se'] as const).map((corner) => {
                      const hx = corner.includes('e')
                        ? entity.x + entity.width + 2 / zoom
                        : entity.x - 2 / zoom;
                      const hy = corner.includes('s')
                        ? entity.y + entity.height + 2 / zoom
                        : entity.y - 2 / zoom;
                      const hs = 6 / zoom;
                      return (
                        <rect
                          key={corner}
                          x={hx - hs / 2}
                          y={hy - hs / 2}
                          width={hs}
                          height={hs}
                          fill="#FFFFFF"
                          stroke="#9333EA"
                          strokeWidth={1.2 / zoom}
                          className="cursor-nwse-resize"
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            const pt = screenToCad(ev.clientX, ev.clientY);
                            setResizeState({
                              id: entity.id,
                              corner,
                              startX: pt.x,
                              startY: pt.y,
                              origX: entity.x,
                              origY: entity.y,
                              origW: entity.width,
                              origH: entity.height,
                            });
                          }}
                        />
                      );
                    })}
                  </g>
                )}
              </g>
            );
          })}

          {/* Interactive Tool Previews */}
          {drawBox && (
            <g>
              <rect
                x={Math.min(drawBox.startX, drawBox.curX)}
                y={Math.min(drawBox.startY, drawBox.curY)}
                width={Math.abs(drawBox.curX - drawBox.startX)}
                height={Math.abs(drawBox.curY - drawBox.startY)}
                fill="rgba(232, 213, 183, 0.24)"
                stroke="#B08B57"
                strokeWidth={1.5 / zoom}
              />
              <text
                x={Math.min(drawBox.startX, drawBox.curX)}
                y={Math.min(drawBox.startY, drawBox.curY) - 6 / zoom}
                fontSize={11 / zoom}
                fill="#B08B57"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.abs(drawBox.curX - drawBox.startX).toFixed(1)} ×{' '}
                {Math.abs(drawBox.curY - drawBox.startY).toFixed(1)} {document.unit}
              </text>
            </g>
          )}

          {polyPoints.length > 0 && (
            <g>
              <path
                d={[...polyPoints, ...(polyCursor ? [polyCursor] : [])]
                  .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
                  .join(' ')}
                fill="none"
                stroke="#B08B57"
                strokeWidth={2 / zoom}
                strokeDasharray={`${4 / zoom} ${3 / zoom}`}
              />
              {polyPoints.map((p, idx) => (
                <circle
                  key={idx}
                  cx={p.x}
                  cy={p.y}
                  r={3.5 / zoom}
                  fill="#FFFFFF"
                  stroke="#B08B57"
                  strokeWidth={1.5 / zoom}
                />
              ))}
            </g>
          )}

          {dimStart && (
            <g>
              <line
                x1={dimStart.pt.x}
                y1={dimStart.pt.y}
                x2={dimStart.cur.x}
                y2={dimStart.cur.y}
                stroke="#B08B57"
                strokeWidth={1.4 / zoom}
              />
              <text
                x={(dimStart.pt.x + dimStart.cur.x) / 2}
                y={(dimStart.pt.y + dimStart.cur.y) / 2 - 6 / zoom}
                fontSize={11 / zoom}
                fill="#B08B57"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.hypot(dimStart.cur.x - dimStart.pt.x, dimStart.cur.y - dimStart.pt.y).toFixed(2)}{' '}
                {document.unit}
              </text>
            </g>
          )}

          {measurePts && (
            <g>
              <line
                x1={measurePts.a.x}
                y1={measurePts.a.y}
                x2={measurePts.b.x}
                y2={measurePts.b.y}
                stroke="#8C6A3B"
                strokeWidth={1.8 / zoom}
                strokeDasharray={`${5 / zoom} ${3 / zoom}`}
              />
              <circle cx={measurePts.a.x} cy={measurePts.a.y} r={4 / zoom} fill="#8C6A3B" />
              <circle cx={measurePts.b.x} cy={measurePts.b.y} r={4 / zoom} fill="#8C6A3B" />
              <text
                x={(measurePts.a.x + measurePts.b.x) / 2}
                y={(measurePts.a.y + measurePts.b.y) / 2 - 8 / zoom}
                fontSize={12 / zoom}
                fontWeight={600}
                fill="#8C6A3B"
                textAnchor="middle"
                fontFamily="JetBrains Mono, monospace"
              >
                {rulerDist.toFixed(2)} {document.unit}
              </text>
            </g>
          )}
        </g>
      </svg>

      {/* Polyline active drawing hint pill */}
      {polyPoints.length > 0 && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-white border border-[#ECEEF2] shadow-sm rounded-lg px-3 py-1.5 flex items-center gap-3 text-[12px]">
          <span className="text-[#52525B]">
            Click to add wall/edge nodes ({polyPoints.length} pts)
          </span>
          <button
            type="button"
            onClick={finishPolyline}
            className="px-2.5 py-0.5 bg-[#E8D5B7] text-[#2A2118] rounded text-[11px] font-semibold cursor-pointer"
          >
            Finish (Enter)
          </button>
          <button
            type="button"
            onClick={() => {
              setPolyPoints([]);
              setPolyCursor(null);
            }}
            className="text-[#71717A] hover:text-[#18181B] text-[11px] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
};
