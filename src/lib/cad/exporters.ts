import type { CadDocument, CadEntity, CadPoint } from '../../types/cad.ts';

function getBoundingBox(entities: CadEntity[]) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const e of entities) {
    if (e.points && e.points.length > 0) {
      for (const p of e.points) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
    } else {
      if (e.x < minX) minX = e.x;
      if (e.x + e.width > maxX) maxX = e.x + e.width;
      if (e.y < minY) minY = e.y;
      if (e.y + e.height > maxY) maxY = e.y + e.height;
    }
  }
  if (!Number.isFinite(minX)) return { minX: 0, maxX: 100, minY: 0, maxY: 100 };
  return { minX, maxX, minY, maxY };
}

function getEntityRectCorners(e: CadEntity): CadPoint[] {
  const cx = e.x + e.width / 2;
  const cy = e.y + e.height / 2;
  const rad = ((e.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const raw: CadPoint[] = [
    { x: e.x, y: e.y },
    { x: e.x + e.width, y: e.y },
    { x: e.x + e.width, y: e.y + e.height },
    { x: e.x, y: e.y + e.height },
  ];
  return raw.map((p) => {
    const dx = p.x - cx;
    const dy = p.y - cy;
    return {
      x: cx + dx * cos - dy * sin,
      y: cy + dx * sin + dy * cos,
    };
  });
}

export function exportToDxf(doc: CadDocument, projectName: string): string {
  const viewFilter = doc.activeView === 'all' ? 'top' : doc.activeView;
  const entities = doc.entities.filter((e) => e.view === viewFilter || doc.activeView === 'all');
  const bbox = getBoundingBox(entities);

  const insUnits = doc.unit === 'in' ? 1 : doc.unit === 'cm' ? 5 : doc.unit === 'm' ? 6 : 4;
  const flipY = (y: number) => Number((bbox.maxY - y).toFixed(4));

  const out: string[] = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$ACADVER', '1', 'AC1015',
    '9', '$INSUNITS', '70', String(insUnits),
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'TABLES',
    '0', 'TABLE', '2', 'LAYER', '70', String(doc.layers.length),
  ];

  for (const layer of doc.layers) {
    const aci = layer.color.toLowerCase().includes('b08b57') ? '40' : '7';
    out.push('0', 'LAYER', '2', layer.name.replace(/\s+/g, '_'), '70', '0', '62', aci, '6', 'CONTINUOUS');
  }

  out.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');

  const layerNameById = new Map(doc.layers.map((l) => [l.id, l.name.replace(/\s+/g, '_')]));

  for (const e of entities) {
    const layer = layerNameById.get(e.layerId) || '0';
    if (e.type === 'circle' || e.type === 'boss') {
      const r = e.radius || Math.min(e.width, e.height) / 2;
      const cx = e.x + e.width / 2;
      const cy = flipY(e.y + e.height / 2);
      out.push('0', 'CIRCLE', '8', layer, '10', cx.toFixed(4), '20', cy.toFixed(4), '30', '0.0', '40', r.toFixed(4));
    } else if ((e.type === 'polyline' || e.type === 'wall' || e.type === 'dimension') && e.points && e.points.length >= 2) {
      out.push('0', 'LWPOLYLINE', '8', layer, '90', String(e.points.length), '70', '0');
      for (const p of e.points) {
        out.push('10', p.x.toFixed(4), '20', flipY(p.y).toFixed(4));
      }
      if (e.type === 'dimension' && e.text) {
        const midX = (e.points[0].x + e.points[e.points.length - 1].x) / 2;
        const midY = flipY((e.points[0].y + e.points[e.points.length - 1].y) / 2);
        out.push('0', 'TEXT', '8', layer, '10', midX.toFixed(4), '20', midY.toFixed(4), '40', '4.0', '1', e.text);
      }
    } else if (e.type === 'text') {
      out.push(
        '0', 'TEXT', '8', layer,
        '10', e.x.toFixed(4), '20', flipY(e.y).toFixed(4),
        '40', '6.0',
        '1', `${e.text || e.name}${e.subtext ? ' ' + e.subtext : ''}`
      );
    } else if (e.type === 'door') {
      const hingeX = e.x;
      const hingeY = flipY(e.y);
      const r = Math.max(e.width, e.height);
      out.push('0', 'LINE', '8', layer, '10', hingeX.toFixed(4), '20', hingeY.toFixed(4), '11', hingeX.toFixed(4), '21', (hingeY + r).toFixed(4));
      out.push('0', 'ARC', '8', layer, '10', hingeX.toFixed(4), '20', hingeY.toFixed(4), '40', r.toFixed(4), '50', '0', '51', '90');
    } else {
      const corners = getEntityRectCorners(e);
      out.push('0', 'LWPOLYLINE', '8', layer, '90', '4', '70', '1');
      for (const c of corners) {
        out.push('10', c.x.toFixed(4), '20', flipY(c.y).toFixed(4));
      }
    }
  }

  out.push('0', 'ENDSEC', '0', 'EOF');
  void projectName;
  return out.join('\n');
}

export function exportToStep(doc: CadDocument, projectName: string): string {
  const safeName = projectName.replace(/'/g, '');
  const now = new Date().toISOString().split('.')[0];
  const unitFactor = doc.unit === 'cm' ? 10 : doc.unit === 'm' ? 1000 : doc.unit === 'in' ? 25.4 : 1;
  const defaultZ = (doc.overallDims.height || 30) * unitFactor;

  let nextId = 10;
  const lines: string[] = [];
  const entity = (def: string): number => {
    const id = nextId++;
    lines.push(`#${id}=${def};`);
    return id;
  };

  const curveIds: number[] = [];
  const zDir = entity(`DIRECTION('',(0.,0.,1.))`);
  const xDir = entity(`DIRECTION('',(1.,0.,0.))`);

  const addLine3D = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1e-4) return;
    const p1 = entity(`CARTESIAN_POINT('',(${x1.toFixed(3)},${y1.toFixed(3)},${z1.toFixed(3)}))`);
    const p2 = entity(`CARTESIAN_POINT('',(${x2.toFixed(3)},${y2.toFixed(3)},${z2.toFixed(3)}))`);
    const dir = entity(`DIRECTION('',(${(dx / len).toFixed(6)},${(dy / len).toFixed(6)},${(dz / len).toFixed(6)}))`);
    const vec = entity(`VECTOR('',#${dir},${len.toFixed(3)})`);
    const line = entity(`LINE('',#${p1},#${vec})`);
    const v1 = entity(`VERTEX_POINT('',#${p1})`);
    const v2 = entity(`VERTEX_POINT('',#${p2})`);
    const edge = entity(`EDGE_CURVE('',#${v1},#${v2},#${line},.T.)`);
    curveIds.push(edge);
  };

  const topEntities = doc.entities.filter((e) => e.view === 'top');

  for (const e of topEntities) {
    if (e.type === 'dimension' || e.type === 'text') continue;
    const h = (e.extrusionHeight || (e.type === 'wall' ? doc.overallDims.height : 12)) * unitFactor;

    if (e.type === 'circle' || e.type === 'boss') {
      const r = (e.radius || Math.min(e.width, e.height) / 2) * unitFactor;
      const cx = (e.x + e.width / 2) * unitFactor;
      const cy = (e.y + e.height / 2) * unitFactor;
      for (const z of [0, h]) {
        const pt = entity(`CARTESIAN_POINT('',(${cx.toFixed(3)},${cy.toFixed(3)},${z.toFixed(3)}))`);
        const ax = entity(`AXIS2_PLACEMENT_3D('',#${pt},#${zDir},#${xDir})`);
        const circ = entity(`CIRCLE('',#${ax},${r.toFixed(3)})`);
        curveIds.push(circ);
      }
    } else if (e.points && e.points.length >= 2) {
      for (let i = 0; i < e.points.length - 1; i++) {
        const a = e.points[i];
        const b = e.points[i + 1];
        addLine3D(a.x * unitFactor, a.y * unitFactor, 0, b.x * unitFactor, b.y * unitFactor, 0);
        addLine3D(a.x * unitFactor, a.y * unitFactor, h, b.x * unitFactor, b.y * unitFactor, h);
        addLine3D(a.x * unitFactor, a.y * unitFactor, 0, a.x * unitFactor, a.y * unitFactor, h);
      }
      const last = e.points[e.points.length - 1];
      addLine3D(last.x * unitFactor, last.y * unitFactor, 0, last.x * unitFactor, last.y * unitFactor, h);
    } else {
      const corners = getEntityRectCorners(e).map((c) => ({ x: c.x * unitFactor, y: c.y * unitFactor }));
      for (let i = 0; i < 4; i++) {
        const a = corners[i];
        const b = corners[(i + 1) % 4];
        addLine3D(a.x, a.y, 0, b.x, b.y, 0);
        addLine3D(a.x, a.y, h, b.x, b.y, h);
        addLine3D(a.x, a.y, 0, a.x, a.y, h);
      }
    }
  }

  // Fallback outer bounding shell if empty
  if (curveIds.length === 0) {
    const w = doc.overallDims.width * unitFactor;
    const d = doc.overallDims.depth * unitFactor;
    addLine3D(0, 0, 0, w, 0, 0);
    addLine3D(w, 0, 0, w, d, 0);
    addLine3D(w, d, 0, 0, d, 0);
    addLine3D(0, d, 0, 0, 0, 0);
    addLine3D(0, 0, defaultZ, w, 0, defaultZ);
  }

  const unitEnt = entity(`(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))`);
  const angleEnt = entity(`(NAMED_UNIT(*)SI_UNIT($,.RADIAN.))`);
  const solidAngleEnt = entity(`(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.))`);
  const ctxEnt = entity(
    `GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#${unitEnt}))GLOBAL_UNIT_ASSIGNED_CONTEXT((#${unitEnt},#${angleEnt},#${solidAngleEnt}))REPRESENTATION_CONTEXT('Context3D','3D Context')`
  );
  const originPt = entity(`CARTESIAN_POINT('',(0.,0.,0.))`);
  const rootAx = entity(`AXIS2_PLACEMENT_3D('',#${originPt},#${zDir},#${xDir})`);
  const curveSet = entity(`GEOMETRIC_CURVE_SET('${safeName}',(${curveIds.map((id) => `#${id}`).join(',')}))`);
  const shapeRep = entity(`GEOMETRICALLY_BOUNDED_WIREFRAME_SHAPE_REPRESENTATION('${safeName}',(#${rootAx},#${curveSet}),#${ctxEnt})`);
  const appCtx = entity(`APPLICATION_CONTEXT('automotive_design')`);
  const appProto = entity(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,#${appCtx})`);
  const prodCtx = entity(`PRODUCT_CONTEXT('',#${appCtx},'mechanical')`);
  const prod = entity(`PRODUCT('${safeName}','${safeName}','',(#${prodCtx}))`);
  const pdf = entity(`PRODUCT_DEFINITION_FORMATION('','',#${prod})`);
  const pdCtx = entity(`PRODUCT_DEFINITION_CONTEXT('part definition',#${appCtx},'design')`);
  const pd = entity(`PRODUCT_DEFINITION('design','',#${pdf},#${pdCtx})`);
  const pds = entity(`PRODUCT_DEFINITION_SHAPE('','',#${pd})`);
  entity(`SHAPE_DEFINITION_REPRESENTATION(#${pds},#${shapeRep})`);
  void appProto;

  return [
    'ISO-10303-21;',
    'HEADER;',
    `FILE_DESCRIPTION(('Cadify CAD Export - ${safeName}'),'2;1');`,
    `FILE_NAME('${safeName}.step','${now}',('Cadify CAD'),('Cadify'),'Cadify STEP Generator','Cadify 2D/3D CAD','');`,
    `FILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));`,
    'ENDSEC;',
    'DATA;',
    ...lines,
    'ENDSEC;',
    'END-ISO-10303-21;',
  ].join('\n');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportToSvg(
  doc: CadDocument,
  projectName: string,
  options?: { blueprint?: boolean }
): string {
  const blueprint = options?.blueprint ?? false;
  const activeEntities = doc.entities.filter(
    (e) => doc.activeView === 'all' || e.view === doc.activeView
  );
  const bbox = getBoundingBox(activeEntities);
  const pad = Math.max(40, Math.max(bbox.maxX - bbox.minX, bbox.maxY - bbox.minY) * 0.14);
  const minX = bbox.minX - pad;
  const minY = bbox.minY - pad;
  const vbW = Math.max(120, bbox.maxX - bbox.minX + pad * 2);
  const vbH = Math.max(120, bbox.maxY - bbox.minY + pad * 2 + 28);

  const bg = blueprint ? '#0F2942' : '#FFFFFF';
  const strokeMain = blueprint ? '#E2F1FF' : '#1F2937';
  const strokeAccent = blueprint ? '#67E8F9' : '#B08B57';
  const gridStroke = blueprint ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
  const textColor = blueprint ? '#E2F1FF' : '#18181B';
  const subColor = blueprint ? '#93C5FD' : '#71717A';

  const parts: string[] = [];
  for (const e of activeEntities) {
    if (e.type === 'circle' || e.type === 'boss') {
      const r = e.radius || Math.min(e.width, e.height) / 2;
      const cx = e.x + e.width / 2;
      const cy = e.y + e.height / 2;
      parts.push(
        `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="${blueprint ? 'rgba(103,232,249,0.08)' : 'rgba(59,143,126,0.08)'}" stroke="${strokeAccent}" stroke-width="1.2" />`
      );
    } else if (e.type === 'wall') {
      const pts = e.points || [{ x: e.x, y: e.y }, { x: e.x + e.width, y: e.y + e.height }];
      const d = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');
      parts.push(
        `<path d="${d}" fill="none" stroke="${strokeMain}" stroke-width="${Math.max(2, e.thickness || 8)}" stroke-linecap="square" />`
      );
    } else if (e.type === 'polyline' && e.points && e.points.length >= 2) {
      const d = e.points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');
      parts.push(
        `<path d="${d}" fill="none" stroke="${strokeMain}" stroke-width="1.4" />`
      );
    } else if (e.type === 'dimension' && e.points && e.points.length >= 2) {
      const a = e.points[0];
      const b = e.points[e.points.length - 1];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      parts.push(
        `<line x1="${a.x.toFixed(2)}" y1="${a.y.toFixed(2)}" x2="${b.x.toFixed(2)}" y2="${b.y.toFixed(2)}" stroke="${strokeAccent}" stroke-width="1" stroke-dasharray="3 2" />`
      );
      if (e.text) {
        parts.push(
          `<text x="${mx.toFixed(2)}" y="${(my - 3).toFixed(2)}" fill="${strokeAccent}" font-family="JetBrains Mono, monospace" font-size="8" text-anchor="middle">${escapeXml(e.text)}</text>`
        );
      }
    } else if (e.type === 'text') {
      parts.push(
        `<text x="${e.x.toFixed(2)}" y="${e.y.toFixed(2)}" fill="${textColor}" font-family="Plus Jakarta Sans, sans-serif" font-size="10" font-weight="600">${escapeXml(e.text || e.name)}</text>`
      );
      if (e.subtext) {
        parts.push(
          `<text x="${e.x.toFixed(2)}" y="${(e.y + 12).toFixed(2)}" fill="${subColor}" font-family="Plus Jakarta Sans, sans-serif" font-size="8">${escapeXml(e.subtext)}</text>`
        );
      }
    } else if (e.type === 'door') {
      const r = Math.max(e.width, e.height);
      parts.push(
        `<g transform="translate(${e.x.toFixed(2)},${e.y.toFixed(2)}) rotate(${e.rotation || 0})">
          <line x1="0" y1="0" x2="${r}" y2="0" stroke="${strokeMain}" stroke-width="1.4" />
          <path d="M ${r} 0 A ${r} ${r} 0 0 1 0 ${r}" fill="none" stroke="${strokeMain}" stroke-width="0.9" />
        </g>`
      );
    } else {
      const cx = e.x + e.width / 2;
      const cy = e.y + e.height / 2;
      const fill = e.type === 'cutout'
        ? (blueprint ? 'rgba(103,232,249,0.14)' : 'rgba(59,143,126,0.10)')
        : 'none';
      parts.push(
        `<g transform="rotate(${e.rotation || 0} ${cx.toFixed(2)} ${cy.toFixed(2)})">
          <rect x="${e.x.toFixed(2)}" y="${e.y.toFixed(2)}" width="${e.width.toFixed(2)}" height="${e.height.toFixed(2)}" rx="${e.radius || 0}" fill="${fill}" stroke="${e.type === 'cutout' ? strokeAccent : strokeMain}" stroke-width="1.2" />
        </g>`
      );
    }
  }

  const titleY = minY + vbH - 12;
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX.toFixed(2)} ${minY.toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}" width="1600" height="1100">
  <defs>
    <pattern id="cad-grid" width="${doc.gridSize}" height="${doc.gridSize}" patternUnits="userSpaceOnUse">
      <path d="M ${doc.gridSize} 0 L 0 0 0 ${doc.gridSize}" fill="none" stroke="${gridStroke}" stroke-width="0.6"/>
    </pattern>
  </defs>
  <rect x="${minX.toFixed(2)}" y="${minY.toFixed(2)}" width="${vbW.toFixed(2)}" height="${vbH.toFixed(2)}" fill="${bg}" />
  <rect x="${minX.toFixed(2)}" y="${minY.toFixed(2)}" width="${vbW.toFixed(2)}" height="${vbH.toFixed(2)}" fill="url(#cad-grid)" />
  ${parts.join('\n  ')}
  <text x="${(minX + 14).toFixed(2)}" y="${titleY.toFixed(2)}" fill="${subColor}" font-family="JetBrains Mono, monospace" font-size="8">
    ${escapeXml(projectName)} · ${doc.domain.toUpperCase()} · ${doc.overallDims.width}×${doc.overallDims.depth}×${doc.overallDims.height} ${doc.unit} · ${escapeXml(doc.overallDims.material)}
  </text>
</svg>`;
}
