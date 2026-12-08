import type { CadDocument, CadEntity, CadPoint } from '../../types/cad.ts';

function parseAttrs(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const regex = /([a-zA-Z0-9_-]+)\s*=\s*"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(attrString)) !== null) {
    attrs[m[1]] = m[2];
  }
  return attrs;
}

function parseSvgPath(d: string): CadPoint[] {
  const tokens = d.match(/[MLHVZmlhvz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
  const pts: CadPoint[] = [];
  let cx = 0;
  let cy = 0;
  let cmd = 'M';
  let i = 0;

  while (i < tokens.length) {
    const t = tokens[i];
    if (/^[MLHVZmlhvz]$/.test(t)) {
      cmd = t;
      i++;
      if (cmd === 'Z' || cmd === 'z') {
        if (pts.length > 0) pts.push({ ...pts[0] });
      }
      continue;
    }

    const num = () => parseFloat(tokens[i++] || '0') || 0;
    if (cmd === 'M' || cmd === 'L') {
      cx = num();
      cy = num();
      pts.push({ x: cx, y: cy });
      if (cmd === 'M') cmd = 'L';
    } else if (cmd === 'm' || cmd === 'l') {
      cx += num();
      cy += num();
      pts.push({ x: cx, y: cy });
      if (cmd === 'm') cmd = 'l';
    } else if (cmd === 'H') {
      cx = num();
      pts.push({ x: cx, y: cy });
    } else if (cmd === 'h') {
      cx += num();
      pts.push({ x: cx, y: cy });
    } else if (cmd === 'V') {
      cy = num();
      pts.push({ x: cx, y: cy });
    } else if (cmd === 'v') {
      cy += num();
      pts.push({ x: cx, y: cy });
    } else {
      i++;
    }
  }
  return pts;
}

export function parseSvgToCadDocument(
  svgContent: string,
  fileName: string
): { document: CadDocument; summary: string } {
  const entities: CadEntity[] = [];
  let idx = 1;

  const rectRegex = /<rect\b([^>]*)\/?>/gi;
  let m: RegExpExecArray | null;
  while ((m = rectRegex.exec(svgContent)) !== null) {
    const a = parseAttrs(m[1]);
    const x = parseFloat(a.x || '0') || 0;
    const y = parseFloat(a.y || '0') || 0;
    const width = parseFloat(a.width || '10') || 10;
    const height = parseFloat(a.height || '10') || 10;
    entities.push({
      id: `svg-rect-${idx++}`,
      layerId: 'layer-shell',
      view: 'top',
      type: 'rect',
      name: a.id || `Rect ${idx}`,
      x,
      y,
      width,
      height,
      rotation: 0,
      strokeColor: '#1F2937',
    });
  }

  const circleRegex = /<circle\b([^>]*)\/?>/gi;
  while ((m = circleRegex.exec(svgContent)) !== null) {
    const a = parseAttrs(m[1]);
    const cx = parseFloat(a.cx || '0') || 0;
    const cy = parseFloat(a.cy || '0') || 0;
    const r = parseFloat(a.r || '5') || 5;
    entities.push({
      id: `svg-circle-${idx++}`,
      layerId: 'layer-features',
      view: 'top',
      type: 'circle',
      name: a.id || `Hole Ø${(r * 2).toFixed(1)}`,
      x: cx - r,
      y: cy - r,
      width: r * 2,
      height: r * 2,
      rotation: 0,
      radius: r,
      strokeColor: '#B08B57',
    });
  }

  const lineRegex = /<line\b([^>]*)\/?>/gi;
  while ((m = lineRegex.exec(svgContent)) !== null) {
    const a = parseAttrs(m[1]);
    const x1 = parseFloat(a.x1 || '0') || 0;
    const y1 = parseFloat(a.y1 || '0') || 0;
    const x2 = parseFloat(a.x2 || '0') || 0;
    const y2 = parseFloat(a.y2 || '0') || 0;
    entities.push({
      id: `svg-line-${idx++}`,
      layerId: 'layer-shell',
      view: 'top',
      type: 'polyline',
      name: a.id || `Segment ${idx}`,
      x: Math.min(x1, x2),
      y: Math.min(y1, y2),
      width: Math.max(0.5, Math.abs(x2 - x1)),
      height: Math.max(0.5, Math.abs(y2 - y1)),
      rotation: 0,
      points: [{ x: x1, y: y1 }, { x: x2, y: y2 }],
      strokeColor: '#1F2937',
    });
  }

  const pathRegex = /<path\b([^>]*)\/?>/gi;
  while ((m = pathRegex.exec(svgContent)) !== null) {
    const a = parseAttrs(m[1]);
    if (!a.d) continue;
    const pts = parseSvgPath(a.d);
    if (pts.length < 2) continue;
    const minX = Math.min(...pts.map((p) => p.x));
    const maxX = Math.max(...pts.map((p) => p.x));
    const minY = Math.min(...pts.map((p) => p.y));
    const maxY = Math.max(...pts.map((p) => p.y));
    entities.push({
      id: `svg-path-${idx++}`,
      layerId: 'layer-shell',
      view: 'top',
      type: 'polyline',
      name: a.id || `Path ${idx}`,
      x: minX,
      y: minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
      rotation: 0,
      points: pts,
      strokeColor: '#1F2937',
    });
  }

  if (entities.length === 0) {
    throw new Error('Tidak ditemukan elemen SVG vector (<rect>, <circle>, <line>, <path>).');
  }

  const maxX = Math.max(...entities.map((e) => e.x + e.width));
  const maxY = Math.max(...entities.map((e) => e.y + e.height));

  const document: CadDocument = {
    domain: 'enclosure',
    unit: 'mm',
    gridSize: 10,
    activeView: 'top',
    overallDims: {
      width: Number(maxX.toFixed(2)),
      depth: Number(maxY.toFixed(2)),
      height: 30,
      wallThickness: 2.0,
      tolerance: '±0.10 mm',
      material: 'Aluminum 6061-T6',
    },
    layers: [
      { id: 'layer-shell', name: 'SVG Profile', visible: true, locked: false, color: '#1F2937' },
      { id: 'layer-features', name: 'Cutouts & Holes', visible: true, locked: false, color: '#B08B57' },
    ],
    entities,
    pendingQuestions: [],
  };

  return {
    document,
    summary: `Parsed SVG "${fileName}": ${entities.length} vector entities (${maxX.toFixed(1)} × ${maxY.toFixed(1)} mm).`,
  };
}
