import type { CadDocument, CadEntity, CadLayer, CadUnit } from '../../types/cad.ts';

interface Point3D {
  x: number;
  y: number;
  z: number;
}

interface Axis2Placement3D {
  origin: Point3D;
  zDir: Point3D;
  xDir: Point3D;
}

interface StepEntity {
  id: number;
  type: string;
  rawArgs: string;
}

function splitTopLevelArgs(raw: string): string[] {
  const result: string[] = [];
  let depth = 0;
  let inQuote = false;
  let current = '';

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "'" && raw[i - 1] !== '\\') {
      inQuote = !inQuote;
      current += ch;
      continue;
    }
    if (!inQuote) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if (ch === ',' && depth === 0) {
        result.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim().length > 0) {
    result.push(current.trim());
  }
  return result;
}

function parseTupleNumbers(arg: string): number[] {
  const cleaned = arg.trim().replace(/^\(/, '').replace(/\)$/, '');
  if (!cleaned) return [];
  return cleaned.split(',').map((s) => {
    const val = parseFloat(s.trim());
    return Number.isFinite(val) ? val : 0;
  });
}

function parseRef(arg: string | undefined): number | null {
  if (!arg) return null;
  const m = arg.trim().match(/^#(\d+)$/);
  return m ? parseInt(m[1], 10) : null;
}

function parseRefList(arg: string | undefined): number[] {
  if (!arg) return [];
  const matches = arg.match(/#(\d+)/g);
  if (!matches) return [];
  return matches.map((m) => parseInt(m.slice(1), 10));
}

function dedupeEdges(
  edges: Array<{ x1: number; y1: number; x2: number; y2: number }>
): Array<{ x1: number; y1: number; x2: number; y2: number }> {
  const seen = new Set<string>();
  const out: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  for (const e of edges) {
    const len = Math.hypot(e.x2 - e.x1, e.y2 - e.y1);
    if (len < 0.05) continue;
    const a = `${e.x1.toFixed(2)},${e.y1.toFixed(2)}`;
    const b = `${e.x2.toFixed(2)},${e.y2.toFixed(2)}`;
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(e);
    }
  }
  return out;
}

export function parseStepToCadDocument(
  stepContent: string,
  fileName: string
): { document: CadDocument; summary: string } {
  // Strip C-style /* ... */ comments
  const cleaned = stepContent.replace(/\/\*[\s\S]*?\*\//g, ' ');
  const dataMatch = cleaned.match(/DATA\s*;([\s\S]*?)ENDSEC\s*;/i);
  const dataSection = dataMatch ? dataMatch[1] : cleaned;

  const entities = new Map<number, StepEntity>();
  const statements = dataSection.split(';');
  for (const stmt of statements) {
    const trimmed = stmt.trim();
    if (!trimmed) continue;
    const match = trimmed.match(/^#(\d+)\s*=\s*([A-Z0-9_]+)\s*\(([\s\S]*)\)$/i);
    if (match) {
      entities.set(parseInt(match[1], 10), {
        id: parseInt(match[1], 10),
        type: match[2].toUpperCase(),
        rawArgs: match[3],
      });
    }
  }

  if (entities.size === 0) {
    throw new Error(
      'File STEP tidak memiliki blok DATA ISO 10303-21 yang valid.'
    );
  }

  // Detect STEP unit (default mm in mechanical CAD)
  let unitScaleToMm = 1;
  let detectedUnit: CadUnit = 'mm';
  let productName = fileName.replace(/\.(step|stp)$/i, '');

  for (const ent of entities.values()) {
    if (ent.type === 'SI_UNIT') {
      const upper = ent.rawArgs.toUpperCase();
      if (upper.includes('.MILLI.') && upper.includes('.METRE.')) {
        unitScaleToMm = 1;
        detectedUnit = 'mm';
      } else if (upper.includes('.CENTI.') && upper.includes('.METRE.')) {
        unitScaleToMm = 10;
        detectedUnit = 'mm';
      } else if (!upper.includes('.MILLI.') && upper.includes('.METRE.')) {
        unitScaleToMm = 1000;
        detectedUnit = 'mm';
      }
    } else if (ent.type === 'CONVERSION_BASED_UNIT') {
      if (ent.rawArgs.toUpperCase().includes('INCH')) {
        unitScaleToMm = 25.4;
        detectedUnit = 'mm';
      }
    } else if (ent.type === 'PRODUCT') {
      const args = splitTopLevelArgs(ent.rawArgs);
      if (args[0]) {
        const cleanName = args[0].replace(/^'|'$/g, '').trim();
        if (cleanName) productName = cleanName;
      }
    }
  }

  // Extract 3D Cartesian points
  const points = new Map<number, Point3D>();
  for (const ent of entities.values()) {
    if (ent.type === 'CARTESIAN_POINT') {
      const args = splitTopLevelArgs(ent.rawArgs);
      const coords = parseTupleNumbers(args[1] || args[0] || '');
      if (coords.length >= 2) {
        points.set(ent.id, {
          x: (coords[0] || 0) * unitScaleToMm,
          y: (coords[1] || 0) * unitScaleToMm,
          z: (coords[2] || 0) * unitScaleToMm,
        });
      }
    }
  }

  // Extract Directions
  const directions = new Map<number, Point3D>();
  for (const ent of entities.values()) {
    if (ent.type === 'DIRECTION') {
      const args = splitTopLevelArgs(ent.rawArgs);
      const coords = parseTupleNumbers(args[1] || args[0] || '');
      if (coords.length >= 2) {
        directions.set(ent.id, {
          x: coords[0] || 0,
          y: coords[1] || 0,
          z: coords[2] || 0,
        });
      }
    }
  }

  // Extract Vertex Points
  const vertexPoints = new Map<number, Point3D>();
  for (const ent of entities.values()) {
    if (ent.type === 'VERTEX_POINT') {
      const args = splitTopLevelArgs(ent.rawArgs);
      const ptId = parseRef(args[1]);
      if (ptId !== null && points.has(ptId)) {
        vertexPoints.set(ent.id, points.get(ptId)!);
      }
    }
  }

  // Extract Axis2Placement3D
  const axes = new Map<number, Axis2Placement3D>();
  for (const ent of entities.values()) {
    if (ent.type === 'AXIS2_PLACEMENT_3D') {
      const args = splitTopLevelArgs(ent.rawArgs);
      const originId = parseRef(args[1]);
      const zId = parseRef(args[2]);
      const xId = parseRef(args[3]);
      const origin = (originId !== null && points.get(originId)) || { x: 0, y: 0, z: 0 };
      const zDir = (zId !== null && directions.get(zId)) || { x: 0, y: 0, z: 1 };
      const xDir = (xId !== null && directions.get(xId)) || { x: 1, y: 0, z: 0 };
      axes.set(ent.id, { origin, zDir, xDir });
    }
  }

  const edges3D: Array<{ p1: Point3D; p2: Point3D }> = [];
  const circles3D: Array<{ center: Point3D; normal: Point3D; radius: number }> = [];

  for (const ent of entities.values()) {
    if (ent.type === 'EDGE_CURVE') {
      const args = splitTopLevelArgs(ent.rawArgs);
      const v1Id = parseRef(args[1]);
      const v2Id = parseRef(args[2]);
      const geoId = parseRef(args[3]);
      const p1 = v1Id !== null ? vertexPoints.get(v1Id) : undefined;
      const p2 = v2Id !== null ? vertexPoints.get(v2Id) : undefined;
      const geo = geoId !== null ? entities.get(geoId) : undefined;

      if (geo?.type === 'CIRCLE') {
        const cArgs = splitTopLevelArgs(geo.rawArgs);
        const axId = parseRef(cArgs[1]);
        const radius = parseFloat(cArgs[2] || '0') * unitScaleToMm;
        const ax = axId !== null ? axes.get(axId) : undefined;
        if (ax && radius > 0.05) {
          circles3D.push({ center: ax.origin, normal: ax.zDir, radius });
        }
      } else if (p1 && p2) {
        edges3D.push({ p1, p2 });
      }
    } else if (ent.type === 'POLYLINE') {
      const args = splitTopLevelArgs(ent.rawArgs);
      const ptIds = parseRefList(args[1]);
      for (let i = 0; i < ptIds.length - 1; i++) {
        const a = points.get(ptIds[i]);
        const b = points.get(ptIds[i + 1]);
        if (a && b) edges3D.push({ p1: a, p2: b });
      }
    } else if (ent.type === 'CIRCLE') {
      // Standalone circle not only referenced by EDGE_CURVE
      const cArgs = splitTopLevelArgs(ent.rawArgs);
      const axId = parseRef(cArgs[1]);
      const radius = parseFloat(cArgs[2] || '0') * unitScaleToMm;
      const ax = axId !== null ? axes.get(axId) : undefined;
      if (ax && radius > 0.05) {
        circles3D.push({ center: ax.origin, normal: ax.zDir, radius });
      }
    }
  }

  // Fallback if STEP uses LINE + TRIMMED_CURVE or only Cartesian points
  if (edges3D.length === 0 && circles3D.length === 0 && points.size > 1) {
    const allPts = Array.from(points.values());
    for (let i = 0; i < allPts.length - 1; i++) {
      edges3D.push({ p1: allPts[i], p2: allPts[i + 1] });
    }
  }

  // Compute real 3D bounding box
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  const includePt = (p: Point3D) => {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  };

  for (const e of edges3D) {
    includePt(e.p1);
    includePt(e.p2);
  }
  for (const c of circles3D) {
    includePt({ x: c.center.x - c.radius, y: c.center.y - c.radius, z: c.center.z });
    includePt({ x: c.center.x + c.radius, y: c.center.y + c.radius, z: c.center.z });
  }

  if (!Number.isFinite(minX)) {
    throw new Error('Tidak ditemukan geometri 3D (CARTESIAN_POINT / EDGE_CURVE / CIRCLE) dalam file STEP.');
  }

  const width = Math.max(1, Number((maxX - minX).toFixed(2)));
  const depth = Math.max(1, Number((maxY - minY).toFixed(2)));
  const height = Math.max(1, Number((maxZ - minZ).toFixed(2)));

  // Normalize coordinates so Top view starts near (0, 0)
  const norm = (p: Point3D): Point3D => ({
    x: Number((p.x - minX).toFixed(2)),
    y: Number((p.y - minY).toFixed(2)),
    z: Number((p.z - minZ).toFixed(2)),
  });

  const topEdges = dedupeEdges(
    edges3D.map((e) => {
      const a = norm(e.p1);
      const b = norm(e.p2);
      return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
    })
  );

  const frontEdges = dedupeEdges(
    edges3D.map((e) => {
      const a = norm(e.p1);
      const b = norm(e.p2);
      return { x1: a.x, y1: a.z, x2: b.x, y2: b.z };
    })
  );

  const sideEdges = dedupeEdges(
    edges3D.map((e) => {
      const a = norm(e.p1);
      const b = norm(e.p2);
      return { x1: a.y, y1: a.z, x2: b.y, y2: b.z };
    })
  );

  const layers: CadLayer[] = [
    { id: 'layer-shell', name: 'STEP Outer Shell', visible: true, locked: false, color: '#1F2937' },
    { id: 'layer-features', name: 'Holes & Bosses', visible: true, locked: false, color: '#B08B57' },
    { id: 'layer-dims', name: 'Dimensions', visible: true, locked: false, color: '#4B5563' },
  ];

  const cadEntities: CadEntity[] = [];
  let idx = 1;

  const pushViewEdges = (
    edges: Array<{ x1: number; y1: number; x2: number; y2: number }>,
    view: 'top' | 'front' | 'side',
    prefix: string
  ) => {
    for (const e of edges.slice(0, 600)) {
      cadEntities.push({
        id: `step-${view}-edge-${idx++}`,
        layerId: 'layer-shell',
        view,
        type: 'polyline',
        name: `${prefix} Edge ${idx}`,
        x: Math.min(e.x1, e.x2),
        y: Math.min(e.y1, e.y2),
        width: Math.max(0.5, Math.abs(e.x2 - e.x1)),
        height: Math.max(0.5, Math.abs(e.y2 - e.y1)),
        rotation: 0,
        points: [
          { x: e.x1, y: e.y1 },
          { x: e.x2, y: e.y2 },
        ],
        thickness: 0.8,
        strokeColor: '#1F2937',
        metadata: { category: `STEP ${view.toUpperCase()} Projection`, notes: `Source: ${productName}` },
      });
    }
  };

  pushViewEdges(topEdges, 'top', 'Top');
  pushViewEdges(frontEdges, 'front', 'Front');
  pushViewEdges(sideEdges, 'side', 'Side');

  // Deduplicate and project circular holes/bosses
  const seenCircles = new Set<string>();
  for (const c of circles3D) {
    const nc = norm(c.center);
    const nz = Math.abs(c.normal.z);
    const ny = Math.abs(c.normal.y);
    const nx = Math.abs(c.normal.x);
    let view: 'top' | 'front' | 'side' = 'top';
    let cx = nc.x;
    let cy = nc.y;
    if (ny >= nz && ny >= nx) {
      view = 'front';
      cx = nc.x;
      cy = nc.z;
    } else if (nx >= nz && nx >= ny) {
      view = 'side';
      cx = nc.y;
      cy = nc.z;
    }

    const key = `${view}:${cx.toFixed(1)},${cy.toFixed(1)},${c.radius.toFixed(1)}`;
    if (seenCircles.has(key)) continue;
    seenCircles.add(key);

    cadEntities.push({
      id: `step-circle-${idx++}`,
      layerId: 'layer-features',
      view,
      type: 'circle',
      name: `Bore Ø${(c.radius * 2).toFixed(1)} mm`,
      x: Number((cx - c.radius).toFixed(2)),
      y: Number((cy - c.radius).toFixed(2)),
      width: Number((c.radius * 2).toFixed(2)),
      height: Number((c.radius * 2).toFixed(2)),
      rotation: 0,
      radius: Number(c.radius.toFixed(2)),
      strokeColor: '#B08B57',
      fillColor: 'rgba(232, 213, 183, 0.2)',
      metadata: {
        category: 'Circular Bore / Standoff',
        tolerance: '±0.10 mm',
      },
    });
  }

  // Overall bounding dimension lines
  cadEntities.push(
    {
      id: `step-dim-top-w`,
      layerId: 'layer-dims',
      view: 'top',
      type: 'dimension',
      name: `Overall Width`,
      x: 0,
      y: -14,
      width,
      height: 10,
      rotation: 0,
      points: [
        { x: 0, y: -12 },
        { x: width, y: -12 },
      ],
      text: `${width.toFixed(2)} ${detectedUnit}`,
      strokeColor: '#B08B57',
    },
    {
      id: `step-dim-top-d`,
      layerId: 'layer-dims',
      view: 'top',
      type: 'dimension',
      name: `Overall Depth`,
      x: -14,
      y: 0,
      width: 10,
      height: depth,
      rotation: 0,
      points: [
        { x: -12, y: 0 },
        { x: -12, y: depth },
      ],
      text: `${depth.toFixed(2)} ${detectedUnit}`,
      strokeColor: '#B08B57',
    },
    {
      id: `step-dim-front-h`,
      layerId: 'layer-dims',
      view: 'front',
      type: 'dimension',
      name: `Overall Height`,
      x: -14,
      y: 0,
      width: 10,
      height,
      rotation: 0,
      points: [
        { x: -12, y: 0 },
        { x: -12, y: height },
      ],
      text: `${height.toFixed(2)} ${detectedUnit}`,
      strokeColor: '#B08B57',
    }
  );

  const document: CadDocument = {
    domain: 'enclosure',
    unit: detectedUnit,
    gridSize: 10,
    activeView: 'all',
    overallDims: {
      width,
      depth,
      height,
      wallThickness: 2.0,
      tolerance: '±0.10 mm',
      material: 'Aluminum 6061-T6 / ABS',
    },
    layers,
    entities: cadEntities,
    pendingQuestions: [
      {
        id: 'step-q-wall',
        question: 'Konfirmasi ketebalan dinding (wall thickness) casing untuk toleransi manufaktur?',
        fieldKey: 'wallThickness',
        inputType: 'number',
        unit: detectedUnit,
        suggestedValue: '2.0',
        answered: false,
      },
      {
        id: 'step-q-material',
        question: 'Material produksi utama yang diinginkan untuk casing ini?',
        fieldKey: 'material',
        inputType: 'select',
        options: ['Aluminum 6061-T6 (CNC)', 'ABS Injection Mold', 'PETG / SLA Resin', 'Sheet Metal SPCC'],
        suggestedValue: 'Aluminum 6061-T6 (CNC)',
        answered: false,
      },
    ],
  };

  const summary = `Parsed STEP "${productName}": ${width} × ${depth} × ${height} ${detectedUnit} (${topEdges.length} projected edges, ${seenCircles.size} circular bores).`;
  return { document, summary };
}
