import type { CadDocument, CadEntity, CadLayer, CadPoint, CadUnit } from '../../types/cad.ts';

interface DxfPair {
  code: number;
  value: string;
}

export function parseDxfToCadDocument(
  dxfContent: string,
  fileName: string
): { document: CadDocument; summary: string } {
  const lines = dxfContent.replace(/\r\n/g, '\n').split('\n');
  const pairs: DxfPair[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = parseInt(lines[i].trim(), 10);
    const value = (lines[i + 1] ?? '').trim();
    if (!Number.isNaN(code)) {
      pairs.push({ code, value });
    }
  }

  let unit: CadUnit = 'mm';
  let inHeader = false;
  let inEntities = false;
  let expectingVar = '';

  const rawEntities: Array<Record<string, unknown>> = [];
  let current: Record<string, unknown> | null = null;
  let polyVertices: CadPoint[] = [];
  let inPolyline = false;

  const flushCurrent = () => {
    if (current) {
      rawEntities.push(current);
      current = null;
    }
  };

  for (let i = 0; i < pairs.length; i++) {
    const { code, value } = pairs[i];

    if (code === 0 && value === 'SECTION') {
      const next = pairs[i + 1];
      if (next?.code === 2) {
        inHeader = next.value === 'HEADER';
        inEntities = next.value === 'ENTITIES';
        i++;
      }
      continue;
    }

    if (code === 0 && value === 'ENDSEC') {
      flushCurrent();
      inHeader = false;
      inEntities = false;
      continue;
    }

    if (inHeader) {
      if (code === 9) {
        expectingVar = value;
      } else if (expectingVar === '$INSUNITS' && code === 70) {
        const u = parseInt(value, 10);
        if (u === 1) unit = 'in';
        else if (u === 4) unit = 'mm';
        else if (u === 5) unit = 'cm';
        else if (u === 6) unit = 'm';
        expectingVar = '';
      }
      continue;
    }

    if (!inEntities) continue;

    if (code === 0) {
      if (value === 'VERTEX' && inPolyline) {
        polyVertices.push({ x: 0, y: 0 });
        continue;
      }
      if (value === 'SEQEND' && inPolyline) {
        if (current) current.vertices = polyVertices;
        flushCurrent();
        polyVertices = [];
        inPolyline = false;
        continue;
      }
      flushCurrent();
      if (value === 'POLYLINE') {
        inPolyline = true;
        polyVertices = [];
      }
      current = { type: value, xs: [] as number[], ys: [] as number[] };
      continue;
    }

    if (!current) continue;

    if (inPolyline && polyVertices.length > 0) {
      const last = polyVertices[polyVertices.length - 1];
      if (code === 10) last.x = parseFloat(value) || 0;
      else if (code === 20) last.y = parseFloat(value) || 0;
      continue;
    }

    if (code === 8) current.layer = value;
    else if (code === 10) (current.xs as number[]).push(parseFloat(value) || 0);
    else if (code === 20) (current.ys as number[]).push(parseFloat(value) || 0);
    else if (code === 11) current.x2 = parseFloat(value) || 0;
    else if (code === 21) current.y2 = parseFloat(value) || 0;
    else if (code === 40) current.r = parseFloat(value) || 0;
    else if (code === 50) current.a1 = parseFloat(value) || 0;
    else if (code === 51) current.a2 = parseFloat(value) || 0;
    else if (code === 70) current.flags = parseInt(value, 10) || 0;
    else if (code === 1) current.text = value;
  }
  flushCurrent();

  // Compute bounding box
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  const expand = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };

  for (const e of rawEntities) {
    const xs = (e.xs as number[]) || [];
    const ys = (e.ys as number[]) || [];
    for (let k = 0; k < Math.min(xs.length, ys.length); k++) {
      expand(xs[k], ys[k]);
    }
    if (typeof e.x2 === 'number' && typeof e.y2 === 'number') {
      expand(e.x2, e.y2);
    }
    if (Array.isArray(e.vertices)) {
      for (const v of e.vertices as CadPoint[]) expand(v.x, v.y);
    }
  }

  if (!Number.isFinite(minX)) {
    throw new Error('Tidak ditemukan entitas DXF (LINE, LWPOLYLINE, CIRCLE, TEXT) yang valid.');
  }

  const width = Math.max(1, Number((maxX - minX).toFixed(2)));
  const depth = Math.max(1, Number((maxY - minY).toFixed(2)));

  // Flip Y from DXF (upwards) to CAD canvas (downwards) and normalize to origin (0,0)
  const normPt = (x: number, y: number): CadPoint => ({
    x: Number((x - minX).toFixed(2)),
    y: Number((maxY - y).toFixed(2)),
  });

  const layerMap = new Map<string, CadLayer>();
  const ensureLayer = (name: string): string => {
    const id = `layer-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    if (!layerMap.has(id)) {
      layerMap.set(id, {
        id,
        name,
        visible: true,
        locked: false,
        color: name.toLowerCase().includes('dim') ? '#B08B57' : '#1F2937',
      });
    }
    return id;
  };

  const cadEntities: CadEntity[] = [];
  let idx = 1;

  for (const e of rawEntities) {
    const layerId = ensureLayer(String(e.layer || '0'));
    const xs = (e.xs as number[]) || [];
    const ys = (e.ys as number[]) || [];

    if (e.type === 'LINE' && xs.length >= 1 && ys.length >= 1 && typeof e.x2 === 'number' && typeof e.y2 === 'number') {
      const p1 = normPt(xs[0], ys[0]);
      const p2 = normPt(e.x2, e.y2);
      cadEntities.push({
        id: `dxf-line-${idx++}`,
        layerId,
        view: 'top',
        type: 'polyline',
        name: `Line ${idx}`,
        x: Math.min(p1.x, p2.x),
        y: Math.min(p1.y, p2.y),
        width: Math.max(0.5, Math.abs(p2.x - p1.x)),
        height: Math.max(0.5, Math.abs(p2.y - p1.y)),
        rotation: 0,
        points: [p1, p2],
        thickness: 1.2,
        strokeColor: '#1F2937',
      });
    } else if (e.type === 'LWPOLYLINE' || e.type === 'POLYLINE') {
      const rawPts: CadPoint[] = Array.isArray(e.vertices)
        ? (e.vertices as CadPoint[])
        : xs.map((x, k) => ({ x, y: ys[k] ?? 0 }));
      if (rawPts.length >= 2) {
        const pts = rawPts.map((p) => normPt(p.x, p.y));
        if (((e.flags as number) || 0) & 1) {
          pts.push({ ...pts[0] });
        }
        const pMinX = Math.min(...pts.map((p) => p.x));
        const pMaxX = Math.max(...pts.map((p) => p.x));
        const pMinY = Math.min(...pts.map((p) => p.y));
        const pMaxY = Math.max(...pts.map((p) => p.y));
        cadEntities.push({
          id: `dxf-poly-${idx++}`,
          layerId,
          view: 'top',
          type: 'polyline',
          name: `Polyline ${idx}`,
          x: pMinX,
          y: pMinY,
          width: Math.max(1, pMaxX - pMinX),
          height: Math.max(1, pMaxY - pMinY),
          rotation: 0,
          points: pts,
          thickness: 1.5,
          strokeColor: '#1F2937',
        });
      }
    } else if (e.type === 'CIRCLE' && xs.length >= 1 && ys.length >= 1) {
      const r = Number(e.r || 5);
      const c = normPt(xs[0], ys[0]);
      cadEntities.push({
        id: `dxf-circle-${idx++}`,
        layerId,
        view: 'top',
        type: 'circle',
        name: `Circle Ø${(r * 2).toFixed(1)}`,
        x: Number((c.x - r).toFixed(2)),
        y: Number((c.y - r).toFixed(2)),
        width: Number((r * 2).toFixed(2)),
        height: Number((r * 2).toFixed(2)),
        rotation: 0,
        radius: r,
        strokeColor: '#B08B57',
        fillColor: 'rgba(232, 213, 183, 0.2)',
      });
    } else if ((e.type === 'TEXT' || e.type === 'MTEXT') && xs.length >= 1 && ys.length >= 1 && e.text) {
      const c = normPt(xs[0], ys[0]);
      cadEntities.push({
        id: `dxf-text-${idx++}`,
        layerId,
        view: 'top',
        type: 'text',
        name: String(e.text).slice(0, 32),
        x: c.x,
        y: c.y,
        width: Math.max(20, String(e.text).length * 4),
        height: 12,
        rotation: 0,
        text: String(e.text).replace(/\\P/g, ' '),
      });
    }
  }

  const domain = unit === 'cm' || unit === 'm' || width > 400 ? 'floorplan' : 'enclosure';

  const document: CadDocument = {
    domain,
    unit,
    gridSize: domain === 'floorplan' ? 20 : 10,
    activeView: 'top',
    overallDims: {
      width,
      depth,
      height: domain === 'floorplan' ? 280 : 35,
      wallThickness: domain === 'floorplan' ? 12 : 2.0,
      tolerance: domain === 'floorplan' ? '±1 cm' : '±0.10 mm',
      material: domain === 'floorplan' ? 'Reinforced Brick / Drywall' : 'Aluminum 6061-T6',
    },
    layers: Array.from(layerMap.values()),
    entities: cadEntities,
    pendingQuestions: [],
  };

  return {
    document,
    summary: `Parsed DXF "${fileName}": ${cadEntities.length} entities (${width} × ${depth} ${unit}).`,
  };
}
