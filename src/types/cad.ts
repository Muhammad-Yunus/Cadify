export type ProjectDomain = 'floorplan' | 'enclosure';
export type CadUnit = 'mm' | 'cm' | 'm' | 'in';
export type ProjectionView = 'top' | 'front' | 'side' | 'all';
export type EntityView = 'top' | 'front' | 'side';

export type CadEntityType =
  | 'wall'
  | 'rect'
  | 'circle'
  | 'polyline'
  | 'door'
  | 'window'
  | 'component'
  | 'cutout'
  | 'boss'
  | 'dimension'
  | 'text'
  | 'zone';

export interface CadPoint {
  x: number;
  y: number;
}

export interface CadLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  color: string;
}

export interface CadEntityMetadata {
  brand?: string;
  category?: string;
  material?: string;
  tolerance?: string;
  partNumber?: string;
  notes?: string;
}

export interface CadEntity {
  id: string;
  layerId: string;
  view: EntityView;
  type: CadEntityType;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  flipX?: boolean;
  flipY?: boolean;
  points?: CadPoint[];
  radius?: number;
  thickness?: number;
  extrusionHeight?: number;
  strokeColor?: string;
  fillColor?: string;
  textureId?: string;
  componentKey?: string;
  text?: string;
  subtext?: string;
  metadata?: CadEntityMetadata;
}

export interface AiQuestion {
  id: string;
  question: string;
  fieldKey: string;
  inputType: 'number' | 'select' | 'text';
  unit?: string;
  options?: string[];
  suggestedValue?: string;
  answer?: string;
  answered: boolean;
}

export interface ToolActionSummary {
  tool: string;
  summary: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  toolActions?: ToolActionSummary[];
  questions?: AiQuestion[];
  attachmentFileId?: number;
  attachmentName?: string;
}

export interface OverallDims {
  width: number;
  depth: number;
  height: number;
  wallThickness: number;
  tolerance: string;
  material: string;
}

export interface CadDocument {
  domain: ProjectDomain;
  unit: CadUnit;
  gridSize: number;
  activeView: ProjectionView;
  overallDims: OverallDims;
  layers: CadLayer[];
  entities: CadEntity[];
  pendingQuestions: AiQuestion[];
}

export interface CadProjectRecord {
  id: number;
  userId: number;
  name: string;
  domain: ProjectDomain;
  unit: CadUnit;
  document: CadDocument;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectFileRecord {
  id: number;
  projectId: number;
  userId: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  fileKind: 'source_cad' | 'source_image' | 'export_cad' | 'export_image';
  storageBackend: 'rustfs' | 'local-object-store';
  objectKey: string;
  bucket: string;
  createdAt: string;
}

export interface ProjectSnapshotRecord {
  id: number;
  projectId: number;
  label: string;
  document: CadDocument;
  createdAt: string;
}
