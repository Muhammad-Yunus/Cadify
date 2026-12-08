import { FunctionDeclaration, GoogleGenAI, Schema, Type } from '@google/genai';
import type {
  AiQuestion,
  CadDocument,
  CadEntity,
  CadUnit,
  ProjectDomain,
  ToolActionSummary,
} from '../types/cad.ts';

function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getGeminiClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isOpenAiFallbackConfigured(): boolean {
  return Boolean(process.env.AI_BASE_URL?.trim() && process.env.AI_SECRET?.trim());
}

function resolveOpenAiEndpoint(baseUrl: string): string {
  const normalized = baseUrl.trim().replace(/\/+$/, '');
  if (normalized.endsWith('/chat/completions')) {
    return normalized;
  }
  return `${normalized}/chat/completions`;
}

function getOpenAiConfig() {
  const baseUrl = process.env.AI_BASE_URL?.trim() || '';
  const apiKey = process.env.AI_SECRET?.trim() || '';
  const model = process.env.AI_MODEL?.trim() || 'gpt-4o';
  if (!baseUrl || !apiKey) {
    throw new Error('OpenAI-compatible fallback (AI_BASE_URL, AI_SECRET, AI_MODEL) is not configured.');
  }
  return {
    endpoint: resolveOpenAiEndpoint(baseUrl),
    apiKey,
    model,
  };
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  return JSON.parse(candidate) as Record<string, unknown>;
}

function convertGeminiSchemaToJsonSchema(schema?: Schema): Record<string, unknown> {
  if (!schema) {
    return { type: 'object', properties: {} };
  }

  const typeMap: Record<string, string> = {
    OBJECT: 'object',
    ARRAY: 'array',
    STRING: 'string',
    NUMBER: 'number',
    INTEGER: 'integer',
    BOOLEAN: 'boolean',
    NULL: 'null',
  };

  const out: Record<string, unknown> = {};
  if (schema.type) {
    out.type = typeMap[String(schema.type).toUpperCase()] || String(schema.type).toLowerCase();
  }
  if (schema.description) {
    out.description = schema.description;
  }
  if (schema.properties) {
    const props: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(schema.properties)) {
      props[k] = convertGeminiSchemaToJsonSchema(v);
    }
    out.properties = props;
  }
  if (schema.items) {
    out.items = convertGeminiSchemaToJsonSchema(schema.items);
  }
  if (Array.isArray(schema.required) && schema.required.length > 0) {
    out.required = schema.required;
  }
  return out;
}

interface OpenAiToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string;
  };
}

interface OpenAiChatResponse {
  choices?: Array<{
    message?: {
      role?: string;
      content?: string | null;
      tool_calls?: OpenAiToolCall[];
    };
  }>;
  error?: {
    message?: string;
  };
}

async function callOpenAiChatCompletions(payload: Record<string, unknown>): Promise<OpenAiChatResponse> {
  const { endpoint, apiKey, model } = getOpenAiConfig();
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      ...payload,
    }),
    signal: AbortSignal.timeout(60000),
  });

  const text = await res.text();
  let json: OpenAiChatResponse = {};
  try {
    json = JSON.parse(text) as OpenAiChatResponse;
  } catch {
    throw new Error(`OpenAI-compatible endpoint returned non-JSON (${res.status}): ${text.slice(0, 240)}`);
  }

  if (!res.ok) {
    throw new Error(json.error?.message || `OpenAI-compatible HTTP ${res.status}: ${text.slice(0, 240)}`);
  }

  return json;
}

type ParsedProjectionPayload = {
  summary?: string;
  overallWidth?: number;
  overallDepth?: number;
  overallHeight?: number;
  wallThickness?: number;
  material?: string;
  tolerance?: string;
  entities?: Array<Partial<CadEntity>>;
  questions?: Array<{
    question: string;
    fieldKey: string;
    inputType: 'number' | 'select' | 'text';
    unit?: string;
    suggestedValue?: string;
    options?: string[];
  }>;
};

export async function projectImageTo2DCad(params: {
  imageBuffer: Buffer;
  mimeType: string;
  domain: ProjectDomain;
  unit?: CadUnit;
  knownWidth?: number;
  knownDepth?: number;
  knownHeight?: number;
  wallThickness?: number;
  userNotes?: string;
}): Promise<{
  document: CadDocument;
  summary: string;
  questions: AiQuestion[];
}> {
  const unit: CadUnit = params.unit || (params.domain === 'floorplan' ? 'cm' : 'mm');

  const dimContext = [
    params.knownWidth ? `Known overall width: ${params.knownWidth} ${unit}` : '',
    params.knownDepth ? `Known overall depth/length: ${params.knownDepth} ${unit}` : '',
    params.knownHeight ? `Known height: ${params.knownHeight} ${unit}` : '',
    params.wallThickness ? `Known wall thickness: ${params.wallThickness} ${unit}` : '',
    params.userNotes ? `User specification notes: ${params.userNotes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const systemInstruction = `You are Cadify CAD Engine, a senior architectural & mechanical CAD drafting engineer.
Analyze the provided hand-drawn sketch or product photograph and project it into an accurate, clean, editable 2D CAD drawing in ${unit}.

DOMAIN RULES:
- If domain is "floorplan":
  - Use origin (0, 0) at top-left, coordinates in ${unit} (typically cm, e.g., 800x600).
  - Create exterior and interior walls as type "wall" with points [{x,y},{x,y}] and realistic thickness (e.g., 12-16 cm).
  - Detect doors ("door", with width ~80-90 cm and rotation 0/90/180/270), windows ("window"), and room labels ("text" with text like "LIVING ROOM" and subtext like "18.5 sq m").
  - Place matching furniture/fixture components using componentKey from: office_chair, bar_stool, dining_chair, wing_chair, sink_cornered, sink_rounded, toilet, shower, bathtub_cornered, bathtub_rounded, desk, bed, dining_table, carpet, cupboard, fridge, stove, sofa.
  - Add overall boundary dimension lines ("dimension").
- If domain is "enclosure":
  - Project the product/casing into orthographic 2D CAD views ("top", "front", "side") in ${unit} (typically mm).
  - "top" view: outer shell rect, inner cavity rect (offset by wallThickness), PCB outline (componentKey "pcb_outline"), corner standoffs/screw bosses ("boss" with radius), display cutouts (componentKey "oled_bezel"), cooling vents (componentKey "fan_grille").
  - "front" view: faceplate rect (width x height), port cutouts (componentKey "usb_c", "rj45", "hdmi", "dc_jack", "tactile_switch") positioned accurately along X and Z(y).
  - "side" view: side profile rect (depth x height) and side slots/cutouts (componentKey "heatsink").
  - Include overall dimension lines ("dimension") on each view.
- ALWAYS generate 2 to 4 concise, high-value clarification questions (Q&A) in "questions" for dimensions or tolerances that cannot be measured with 100% certainty from the photo/sketch (e.g., exact overall width, wall thickness, port spacing, mounting hole diameter, door width).
- All coordinates must be clean positive numbers starting near (0, 0) with zero overlapping junk.`;

  const userPrompt = `Project this ${params.domain === 'floorplan' ? 'floorplan sketch/image' : 'electronics product/enclosure sketch or photo'} into a precise 2D CAD drawing in ${unit}.\n${dimContext || 'Estimate realistic engineering proportions and ask Q&A questions for exact dimensions.'}`;

  let parsed: ParsedProjectionPayload | null = null;
  let geminiError: Error | null = null;

  if (isGeminiConfigured()) {
    try {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: params.mimeType,
                data: params.imageBuffer.toString('base64'),
              },
            },
            {
              text: userPrompt,
            },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              overallWidth: { type: Type.NUMBER },
              overallDepth: { type: Type.NUMBER },
              overallHeight: { type: Type.NUMBER },
              wallThickness: { type: Type.NUMBER },
              material: { type: Type.STRING },
              tolerance: { type: Type.STRING },
              entities: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    view: { type: Type.STRING, description: 'top, front, or side' },
                    type: {
                      type: Type.STRING,
                      description: 'wall, rect, circle, polyline, door, window, component, cutout, boss, dimension, text',
                    },
                    name: { type: Type.STRING },
                    x: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                    width: { type: Type.NUMBER },
                    height: { type: Type.NUMBER },
                    rotation: { type: Type.NUMBER },
                    radius: { type: Type.NUMBER },
                    thickness: { type: Type.NUMBER },
                    componentKey: { type: Type.STRING },
                    text: { type: Type.STRING },
                    subtext: { type: Type.STRING },
                    points: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          x: { type: Type.NUMBER },
                          y: { type: Type.NUMBER },
                        },
                      },
                    },
                  },
                  required: ['view', 'type', 'name', 'x', 'y', 'width', 'height'],
                },
              },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    fieldKey: { type: Type.STRING },
                    inputType: { type: Type.STRING, description: 'number, select, or text' },
                    unit: { type: Type.STRING },
                    suggestedValue: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['question', 'fieldKey', 'inputType'],
                },
              },
            },
            required: ['summary', 'overallWidth', 'overallDepth', 'overallHeight', 'wallThickness', 'entities', 'questions'],
          },
        },
      });
      parsed = JSON.parse(response.text || '{}') as ParsedProjectionPayload;
    } catch (err) {
      geminiError = err instanceof Error ? err : new Error(String(err));
      console.warn('[Cadify AI] Gemini vision projection unavailable, checking OpenAI-compatible fallback:', geminiError.message);
    }
  } else {
    geminiError = new Error('GEMINI_API_KEY is not configured.');
  }

  if (!parsed) {
    if (!isOpenAiFallbackConfigured()) {
      throw geminiError || new Error('No AI provider configured (GEMINI_API_KEY or AI_BASE_URL/AI_SECRET).');
    }

    const dataUrl = `data:${params.mimeType};base64,${params.imageBuffer.toString('base64')}`;
    const jsonContract = `Return ONLY a valid JSON object matching this exact schema (no markdown, no extra prose):
{
  "summary": string,
  "overallWidth": number,
  "overallDepth": number,
  "overallHeight": number,
  "wallThickness": number,
  "material": string,
  "tolerance": string,
  "entities": [
    {
      "view": "top" | "front" | "side",
      "type": "wall" | "rect" | "circle" | "polyline" | "door" | "window" | "component" | "cutout" | "boss" | "dimension" | "text",
      "name": string,
      "x": number,
      "y": number,
      "width": number,
      "height": number,
      "rotation": number,
      "radius": number,
      "thickness": number,
      "componentKey": string,
      "text": string,
      "subtext": string,
      "points": [{"x": number, "y": number}]
    }
  ],
  "questions": [
    {
      "question": string,
      "fieldKey": string,
      "inputType": "number" | "select" | "text",
      "unit": string,
      "suggestedValue": string,
      "options": [string]
    }
  ]
}`;

    const messages = [
      { role: 'system', content: `${systemInstruction}\n\n${jsonContract}` },
      {
        role: 'user',
        content: [
          { type: 'text', text: userPrompt },
          { type: 'image_url', image_url: { url: dataUrl } },
        ],
      },
    ];

    let oaiRes: OpenAiChatResponse;
    try {
      oaiRes = await callOpenAiChatCompletions({
        messages,
        response_format: { type: 'json_object' },
      });
    } catch {
      // Retry without response_format for providers that do not support json_object mode
      oaiRes = await callOpenAiChatCompletions({ messages });
    }

    const content = oaiRes.choices?.[0]?.message?.content || '{}';
    parsed = extractJsonObject(content) as ParsedProjectionPayload;
  }

  const layers =
    params.domain === 'floorplan'
      ? [
          { id: 'layer-walls', name: 'Walls', visible: true, locked: false, color: '#374151' },
          { id: 'layer-doors', name: 'Doors & Windows', visible: true, locked: false, color: '#1F2937' },
          { id: 'layer-furniture', name: 'Elements & Furniture', visible: true, locked: false, color: '#4B5563' },
          { id: 'layer-labels', name: 'Room Labels', visible: true, locked: false, color: '#18181B' },
          { id: 'layer-dims', name: 'Dimensions', visible: true, locked: false, color: '#B08B57' },
        ]
      : [
          { id: 'layer-shell', name: 'Outer Shell', visible: true, locked: false, color: '#1F2937' },
          { id: 'layer-pcb', name: 'PCB & Standoffs', visible: true, locked: false, color: '#B08B57' },
          { id: 'layer-cutouts', name: 'I/O Cutouts & Vents', visible: true, locked: false, color: '#8C6A3B' },
          { id: 'layer-dims', name: 'Engineering Dimensions', visible: true, locked: false, color: '#4B5563' },
        ];

  const pickLayer = (type: string): string => {
    if (params.domain === 'floorplan') {
      if (type === 'wall') return 'layer-walls';
      if (type === 'door' || type === 'window') return 'layer-doors';
      if (type === 'text') return 'layer-labels';
      if (type === 'dimension') return 'layer-dims';
      return 'layer-furniture';
    }
    if (type === 'dimension') return 'layer-dims';
    if (type === 'cutout' || type === 'circle') return 'layer-cutouts';
    if (type === 'boss') return 'layer-pcb';
    return 'layer-shell';
  };

  const entities: CadEntity[] = (parsed.entities || []).map((e, i) => ({
    id: `ai-ent-${Date.now()}-${i}`,
    layerId: pickLayer(e.type || 'rect'),
    view: e.view === 'front' || e.view === 'side' ? e.view : 'top',
    type: (e.type as CadEntity['type']) || 'rect',
    name: e.name || `Entity ${i + 1}`,
    x: Number(e.x ?? 0),
    y: Number(e.y ?? 0),
    width: Math.max(1, Number(e.width ?? 10)),
    height: Math.max(1, Number(e.height ?? 10)),
    rotation: Number(e.rotation ?? 0),
    radius: e.radius,
    thickness: e.thickness,
    componentKey: e.componentKey,
    text: e.text,
    subtext: e.subtext,
    points: e.points,
    extrusionHeight: params.knownHeight || parsed.overallHeight || (params.domain === 'floorplan' ? 280 : 35),
  }));

  const questions: AiQuestion[] = (parsed.questions || []).map((q, i) => ({
    id: `qa-${Date.now()}-${i}`,
    question: q.question,
    fieldKey: q.fieldKey,
    inputType: q.inputType === 'select' || q.inputType === 'number' ? q.inputType : 'text',
    unit: q.unit || unit,
    options: q.options,
    suggestedValue: q.suggestedValue,
    answered: false,
  }));

  const overallWidth = params.knownWidth || parsed.overallWidth || (params.domain === 'floorplan' ? 800 : 120);
  const overallDepth = params.knownDepth || parsed.overallDepth || (params.domain === 'floorplan' ? 600 : 80);
  const overallHeight = params.knownHeight || parsed.overallHeight || (params.domain === 'floorplan' ? 280 : 35);
  const wallThickness = params.wallThickness || parsed.wallThickness || (params.domain === 'floorplan' ? 12 : 2.5);

  const document: CadDocument = {
    domain: params.domain,
    unit,
    gridSize: params.domain === 'floorplan' ? 20 : 10,
    activeView: params.domain === 'enclosure' ? 'all' : 'top',
    overallDims: {
      width: overallWidth,
      depth: overallDepth,
      height: overallHeight,
      wallThickness,
      tolerance: parsed.tolerance || (params.domain === 'floorplan' ? '±1.0 cm' : '±0.10 mm'),
      material: parsed.material || (params.domain === 'floorplan' ? 'Masonry & Timber' : 'Aluminum 6061-T6'),
    },
    layers,
    entities,
    pendingQuestions: questions,
  };

  return {
    document,
    summary: parsed.summary || `Generated ${entities.length} 2D CAD entities from visual input.`,
    questions,
  };
}

const CAD_TOOLS: FunctionDeclaration[] = [
  {
    name: 'set_overall_dimensions',
    description:
      'Update the overall dimensions, wall thickness, material, or tolerance of the CAD project, optionally scaling existing entities proportionally.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        width: { type: Type.NUMBER },
        depth: { type: Type.NUMBER },
        height: { type: Type.NUMBER },
        wallThickness: { type: Type.NUMBER },
        material: { type: Type.STRING },
        tolerance: { type: Type.STRING },
        scaleExistingGeometry: {
          type: Type.BOOLEAN,
          description: 'Set true to proportionally rescale existing coordinates to match the new overall width/depth.',
        },
      },
    },
  },
  {
    name: 'add_cad_entities',
    description:
      'Add one or more new 2D CAD entities (walls, doors, windows, furniture, enclosure cutouts, PCB standoffs, circles, dimension lines, or labels) to the drawing.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        entities: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              view: { type: Type.STRING, description: 'top, front, or side' },
              type: { type: Type.STRING },
              name: { type: Type.STRING },
              x: { type: Type.NUMBER },
              y: { type: Type.NUMBER },
              width: { type: Type.NUMBER },
              height: { type: Type.NUMBER },
              rotation: { type: Type.NUMBER },
              radius: { type: Type.NUMBER },
              thickness: { type: Type.NUMBER },
              componentKey: { type: Type.STRING },
              text: { type: Type.STRING },
              subtext: { type: Type.STRING },
              points: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    x: { type: Type.NUMBER },
                    y: { type: Type.NUMBER },
                  },
                },
              },
            },
            required: ['type', 'name', 'x', 'y', 'width', 'height'],
          },
        },
      },
      required: ['entities'],
    },
  },
  {
    name: 'update_cad_entity',
    description: 'Modify position, dimensions, rotation, or text of an existing CAD entity by id or partial name match.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetIdOrName: { type: Type.STRING },
        x: { type: Type.NUMBER },
        y: { type: Type.NUMBER },
        width: { type: Type.NUMBER },
        height: { type: Type.NUMBER },
        rotation: { type: Type.NUMBER },
        text: { type: Type.STRING },
        subtext: { type: Type.STRING },
      },
      required: ['targetIdOrName'],
    },
  },
  {
    name: 'delete_cad_entity',
    description: 'Remove an existing CAD entity by id or name.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        targetIdOrName: { type: Type.STRING },
      },
      required: ['targetIdOrName'],
    },
  },
  {
    name: 'ask_clarification_questions',
    description:
      'Post structured Q&A inputs to gather missing exact dimensions, wall thicknesses, tolerances, or component specifications from the user.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        questions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              question: { type: Type.STRING },
              fieldKey: { type: Type.STRING },
              inputType: { type: Type.STRING, description: 'number, select, or text' },
              unit: { type: Type.STRING },
              suggestedValue: { type: Type.STRING },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['question', 'fieldKey', 'inputType'],
          },
        },
      },
      required: ['questions'],
    },
  },
];

function cloneDoc(doc: CadDocument): CadDocument {
  return JSON.parse(JSON.stringify(doc)) as CadDocument;
}

function createToolExecutor(
  doc: CadDocument,
  toolActions: ToolActionSummary[],
  generatedQuestions: AiQuestion[]
) {
  return (name: string, args: Record<string, unknown>): Record<string, unknown> => {
    if (name === 'set_overall_dimensions') {
      const oldW = doc.overallDims.width || 1;
      const oldD = doc.overallDims.depth || 1;
      const newW = typeof args.width === 'number' && args.width > 0 ? args.width : oldW;
      const newD = typeof args.depth === 'number' && args.depth > 0 ? args.depth : oldD;

      if (args.scaleExistingGeometry && (newW !== oldW || newD !== oldD)) {
        const sx = newW / oldW;
        const sy = newD / oldD;
        doc.entities = doc.entities.map((ent) => ({
          ...ent,
          x: Number((ent.x * sx).toFixed(2)),
          y: Number((ent.y * sy).toFixed(2)),
          width: Number((ent.width * sx).toFixed(2)),
          height: Number((ent.height * sy).toFixed(2)),
          points: ent.points?.map((p) => ({
            x: Number((p.x * sx).toFixed(2)),
            y: Number((p.y * sy).toFixed(2)),
          })),
        }));
      }

      doc.overallDims = {
        width: newW,
        depth: newD,
        height: typeof args.height === 'number' && args.height > 0 ? args.height : doc.overallDims.height,
        wallThickness:
          typeof args.wallThickness === 'number' && args.wallThickness > 0
            ? args.wallThickness
            : doc.overallDims.wallThickness,
        material: typeof args.material === 'string' ? args.material : doc.overallDims.material,
        tolerance: typeof args.tolerance === 'string' ? args.tolerance : doc.overallDims.tolerance,
      };
      const summary = `Updated dims to ${doc.overallDims.width}×${doc.overallDims.depth}×${doc.overallDims.height} ${doc.unit}`;
      toolActions.push({ tool: name, summary });
      return { ok: true, overallDims: doc.overallDims };
    }

    if (name === 'add_cad_entities') {
      const incoming = Array.isArray(args.entities) ? (args.entities as Array<Partial<CadEntity>>) : [];
      const defaultLayer = doc.layers[0]?.id || 'layer-shell';
      const added: string[] = [];
      for (let i = 0; i < incoming.length; i++) {
        const e = incoming[i];
        const newEnt: CadEntity = {
          id: `agent-ent-${Date.now()}-${i}`,
          layerId: defaultLayer,
          view: e.view === 'front' || e.view === 'side' ? e.view : 'top',
          type: (e.type as CadEntity['type']) || 'rect',
          name: e.name || `Added Element ${i + 1}`,
          x: Number(e.x ?? 0),
          y: Number(e.y ?? 0),
          width: Math.max(0.5, Number(e.width ?? 10)),
          height: Math.max(0.5, Number(e.height ?? 10)),
          rotation: Number(e.rotation ?? 0),
          radius: e.radius,
          thickness: e.thickness,
          componentKey: e.componentKey,
          text: e.text,
          subtext: e.subtext,
          points: e.points,
        };
        doc.entities.push(newEnt);
        added.push(newEnt.name);
      }
      const summary = `Added ${added.length} entity(ies): ${added.slice(0, 3).join(', ')}`;
      toolActions.push({ tool: name, summary });
      return { ok: true, count: added.length };
    }

    if (name === 'update_cad_entity') {
      const q = String(args.targetIdOrName || '').toLowerCase();
      const target = doc.entities.find(
        (e) => e.id.toLowerCase() === q || e.name.toLowerCase().includes(q)
      );
      if (!target) return { ok: false, error: 'Entity not found' };
      if (typeof args.x === 'number') target.x = args.x;
      if (typeof args.y === 'number') target.y = args.y;
      if (typeof args.width === 'number') target.width = Math.max(0.5, args.width);
      if (typeof args.height === 'number') target.height = Math.max(0.5, args.height);
      if (typeof args.rotation === 'number') target.rotation = args.rotation;
      if (typeof args.text === 'string') target.text = args.text;
      if (typeof args.subtext === 'string') target.subtext = args.subtext;
      toolActions.push({ tool: name, summary: `Updated "${target.name}"` });
      return { ok: true, updated: target.id };
    }

    if (name === 'delete_cad_entity') {
      const q = String(args.targetIdOrName || '').toLowerCase();
      const before = doc.entities.length;
      doc.entities = doc.entities.filter(
        (e) => !(e.id.toLowerCase() === q || e.name.toLowerCase().includes(q))
      );
      const removed = before - doc.entities.length;
      toolActions.push({ tool: name, summary: `Removed ${removed} entity(ies)` });
      return { ok: true, removed };
    }

    if (name === 'ask_clarification_questions') {
      const qs = Array.isArray(args.questions) ? args.questions : [];
      for (let i = 0; i < qs.length; i++) {
        const raw = qs[i] as Record<string, unknown>;
        const q: AiQuestion = {
          id: `qa-${Date.now()}-${i}`,
          question: String(raw.question || ''),
          fieldKey: String(raw.fieldKey || `field_${i}`),
          inputType:
            raw.inputType === 'number' || raw.inputType === 'select' ? raw.inputType : 'text',
          unit: typeof raw.unit === 'string' ? raw.unit : doc.unit,
          suggestedValue: typeof raw.suggestedValue === 'string' ? raw.suggestedValue : undefined,
          options: Array.isArray(raw.options) ? (raw.options as string[]) : undefined,
          answered: false,
        };
        generatedQuestions.push(q);
      }
      doc.pendingQuestions = [...doc.pendingQuestions.filter((p) => !p.answered), ...generatedQuestions];
      toolActions.push({
        tool: name,
        summary: `Created ${generatedQuestions.length} dimension Q&A prompt(s)`,
      });
      return { ok: true, count: generatedQuestions.length };
    }

    return { ok: false, error: 'Unknown tool' };
  };
}

export async function runCadAgenticChat(params: {
  projectName: string;
  document: CadDocument;
  userMessage: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  imageAttachment?: { buffer: Buffer; mimeType: string };
}): Promise<{
  reply: string;
  updatedDocument: CadDocument;
  toolActions: ToolActionSummary[];
  questions: AiQuestion[];
}> {
  const compactEntities = params.document.entities.slice(0, 80).map((e) => ({
    id: e.id,
    view: e.view,
    type: e.type,
    name: e.name,
    x: e.x,
    y: e.y,
    w: e.width,
    h: e.height,
    rot: e.rotation,
    key: e.componentKey,
  }));

  const systemInstruction = `You are Cadify CAD Copilot, an agentic 2D CAD drafting assistant for architectural floorplans and electronics enclosures.
Project: "${params.projectName}" | Domain: ${params.document.domain} | Unit: ${params.document.unit} | Active View: ${params.document.activeView}
Overall Dimensions: ${params.document.overallDims.width} × ${params.document.overallDims.depth} × ${params.document.overallDims.height} ${params.document.unit} (wall thickness: ${params.document.overallDims.wallThickness} ${params.document.unit}, material: ${params.document.overallDims.material}, tolerance: ${params.document.overallDims.tolerance})
Current Entities (${params.document.entities.length} total): ${JSON.stringify(compactEntities)}

RULES:
- When the user asks to create, add, resize, move, calibrate, or modify CAD geometry (or uploads an image to convert/refine), ALWAYS invoke the provided CAD tools (add_cad_entities, update_cad_entity, set_overall_dimensions, delete_cad_entity, ask_clarification_questions) so the live 2D CAD drawing updates immediately.
- If dimensions are ambiguous or incomplete, call ask_clarification_questions with specific engineering/architectural Q&A inputs.
- Respond concisely in the same language the user used (Indonesian or English), summarizing exact measurements and changes applied.`;

  let geminiError: Error | null = null;

  if (isGeminiConfigured()) {
    const doc = cloneDoc(params.document);
    const toolActions: ToolActionSummary[] = [];
    const generatedQuestions: AiQuestion[] = [];
    const executeToolCall = createToolExecutor(doc, toolActions, generatedQuestions);

    try {
      const ai = getGeminiClient();
      const contents: Array<{ role: 'user' | 'model'; parts: Array<Record<string, unknown>> }> = [];
      for (const h of params.history.slice(-8)) {
        contents.push({
          role: h.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: h.content }],
        });
      }

      const userParts: Array<Record<string, unknown>> = [];
      if (params.imageAttachment) {
        userParts.push({
          inlineData: {
            mimeType: params.imageAttachment.mimeType,
            data: params.imageAttachment.buffer.toString('base64'),
          },
        });
      }
      userParts.push({ text: params.userMessage });
      contents.push({ role: 'user', parts: userParts });

      let currentResponse = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: contents as never,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: CAD_TOOLS }],
        },
      });

      for (let turn = 0; turn < 3; turn++) {
        const calls = currentResponse.functionCalls;
        if (!calls || calls.length === 0) break;

        const modelContent = currentResponse.candidates?.[0]?.content;
        if (modelContent) {
          contents.push(modelContent as never);
        }

        const fnResponseParts = calls.map((call) => {
          const result = executeToolCall(
            call.name || '',
            (call.args as Record<string, unknown>) || {}
          );
          return {
            functionResponse: {
              id: call.id,
              name: call.name,
              response: result,
            },
          };
        });

        contents.push({
          role: 'user',
          parts: fnResponseParts as never,
        });

        currentResponse = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: contents as never,
          config: {
            systemInstruction,
            tools: [{ functionDeclarations: CAD_TOOLS }],
          },
        });
      }

      return {
        reply: currentResponse.text || 'Perubahan CAD telah diterapkan pada kanvas.',
        updatedDocument: doc,
        toolActions,
        questions: generatedQuestions,
      };
    } catch (err) {
      geminiError = err instanceof Error ? err : new Error(String(err));
      console.warn('[Cadify AI] Gemini chat unavailable, checking OpenAI-compatible fallback:', geminiError.message);
    }
  } else {
    geminiError = new Error('GEMINI_API_KEY is not configured.');
  }

  if (!isOpenAiFallbackConfigured()) {
    throw geminiError || new Error('No AI provider configured (GEMINI_API_KEY or AI_BASE_URL/AI_SECRET).');
  }

  // OpenAI-compatible fallback execution
  const doc = cloneDoc(params.document);
  const toolActions: ToolActionSummary[] = [];
  const generatedQuestions: AiQuestion[] = [];
  const executeToolCall = createToolExecutor(doc, toolActions, generatedQuestions);

  const openAiTools = CAD_TOOLS.map((fn) => ({
    type: 'function',
    function: {
      name: fn.name,
      description: fn.description,
      parameters: convertGeminiSchemaToJsonSchema(fn.parameters),
    },
  }));

  const messages: Array<Record<string, unknown>> = [
    { role: 'system', content: systemInstruction },
    ...params.history.slice(-8).map((h) => ({
      role: h.role === 'assistant' ? 'assistant' : 'user',
      content: h.content,
    })),
  ];

  if (params.imageAttachment) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: params.userMessage },
        {
          type: 'image_url',
          image_url: {
            url: `data:${params.imageAttachment.mimeType};base64,${params.imageAttachment.buffer.toString('base64')}`,
          },
        },
      ],
    });
  } else {
    messages.push({ role: 'user', content: params.userMessage });
  }

  let currentResponse = await callOpenAiChatCompletions({
    messages,
    tools: openAiTools,
    tool_choice: 'auto',
  });

  for (let turn = 0; turn < 3; turn++) {
    const msg = currentResponse.choices?.[0]?.message;
    const toolCalls = msg?.tool_calls;
    if (!toolCalls || toolCalls.length === 0) break;

    messages.push({
      role: 'assistant',
      content: msg.content ?? null,
      tool_calls: toolCalls,
    });

    for (const tc of toolCalls) {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.function.arguments || '{}') as Record<string, unknown>;
      } catch {
        args = {};
      }
      const result = executeToolCall(tc.function.name, args);
      messages.push({
        role: 'tool',
        tool_call_id: tc.id,
        content: JSON.stringify(result),
      });
    }

    currentResponse = await callOpenAiChatCompletions({
      messages,
      tools: openAiTools,
      tool_choice: 'auto',
    });
  }

  const finalText = currentResponse.choices?.[0]?.message?.content;
  return {
    reply: finalText || 'Perubahan CAD telah diterapkan pada kanvas.',
    updatedDocument: doc,
    toolActions,
    questions: generatedQuestions,
  };
}
