import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  ChevronDown,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Layers,
  Lock,
  PaintBucket,
  Search,
  Sparkles,
  Table,
  Unlock,
} from 'lucide-react';
import { CadifyLogoMark } from './AuthScreen.tsx';
import {
  CAD_ELEMENT_CATALOG,
  CatalogElementDef,
  ElementWireframeSvg,
} from './CadElementGlyphs.tsx';
import type { CadDocument, CadUnit, ProjectDomain, ProjectFileRecord } from '../types/cad.ts';

export type LeftTab = 'layers' | 'elements' | 'materials' | 'ai_import' | 'schedule';

interface LeftSidebarProps {
  document: CadDocument;
  activeTab: LeftTab;
  selectedId: string | null;
  files: ProjectFileRecord[];
  importingCad: boolean;
  projectingImage: boolean;
  onTabChange: (tab: LeftTab) => void;
  onSelectEntity: (id: string) => void;
  onToggleLayerVisible: (layerId: string) => void;
  onToggleLayerLocked: (layerId: string) => void;
  onAddCatalogElement: (item: CatalogElementDef) => void;
  onApplyMaterial: (textureId: string, materialLabel: string) => void;
  onUpdateOverallDims: (patch: Partial<CadDocument['overallDims']> & { unit?: CadUnit; domain?: ProjectDomain }) => void;
  onUploadCadFile: (file: File) => Promise<void>;
  onUploadImageProjection: (params: {
    file: File;
    domain: ProjectDomain;
    unit: CadUnit;
    knownWidth?: string;
    knownDepth?: string;
    knownHeight?: string;
    wallThickness?: string;
    notes?: string;
  }) => Promise<void>;
  onDownloadFile: (fileId: number, fileName: string) => void;
}

const MATERIALS = [
  {
    id: 'fabric',
    name: 'Fabric Texture',
    subtitle: 'Woven Indigo Textile',
    previewImg: '/src/assets/images/texture_fabric_weave_1796732724587.jpg',
    domain: 'floorplan',
  },
  {
    id: 'aluminum',
    name: 'Brushed Aluminum',
    subtitle: 'Anodized Al 6061-T6',
    previewImg: '/src/assets/images/texture_brushed_aluminum_1796732729002.jpg',
    domain: 'enclosure',
  },
  {
    id: 'abs_matte',
    name: 'Matte Black ABS',
    subtitle: 'Injection Molded UL94-V0',
    previewCss: 'linear-gradient(135deg, #27272A 0%, #3F3F46 100%)',
    domain: 'enclosure',
  },
  {
    id: 'fr4_pcb',
    name: 'FR4 Solder Mask',
    subtitle: '1.6 mm Copper Clad',
    previewCss: 'linear-gradient(135deg, #D9C098 0%, #E8D5B7 100%)',
    domain: 'enclosure',
  },
];

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  document,
  activeTab,
  selectedId,
  files,
  importingCad,
  projectingImage,
  onTabChange,
  onSelectEntity,
  onToggleLayerVisible,
  onToggleLayerLocked,
  onAddCatalogElement,
  onApplyMaterial,
  onUpdateOverallDims,
  onUploadCadFile,
  onUploadImageProjection,
  onDownloadFile,
}) => {
  const [subMode, setSubMode] = useState<'element' | 'resources'>('element');
  const [searchQuery, setSearchQuery] = useState('');
  const [elementsExpanded, setElementsExpanded] = useState(true);

  // AI Image Projection Form State
  const cadFileRef = useRef<HTMLInputElement | null>(null);
  const imgFileRef = useRef<HTMLInputElement | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [projDomain, setProjDomain] = useState<ProjectDomain>(document.domain);
  const [projUnit, setProjUnit] = useState<CadUnit>(document.unit);
  const [knownWidth, setKnownWidth] = useState('');
  const [knownDepth, setKnownDepth] = useState('');
  const [knownHeight, setKnownHeight] = useState('');
  const [wallThickness, setWallThickness] = useState('');
  const [notes, setNotes] = useState('');

  const domainCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CAD_ELEMENT_CATALOG.filter((item) => {
      const domainMatch = q ? true : item.domain === document.domain;
      const textMatch =
        !q ||
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return domainMatch && textMatch;
    });
  }, [document.domain, searchQuery]);

  const handleImageSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedImage) return;
    await onUploadImageProjection({
      file: selectedImage,
      domain: projDomain,
      unit: projUnit,
      knownWidth,
      knownDepth,
      knownHeight,
      wallThickness,
      notes,
    });
    setSelectedImage(null);
  };

  return (
    <aside className="absolute top-3 left-3 bottom-3 w-[272px] bg-white rounded-[16px] shadow-[0_2px_16px_rgba(0,0,0,0.05)] border border-black/[0.04] flex flex-col z-20 overflow-hidden">
      {/* Brand Header */}
      <div className="px-4 pt-3.5 pb-3 flex items-center gap-2.5 shrink-0">
        <CadifyLogoMark size={30} />
        <span className="text-[16px] font-bold text-[#18181B] tracking-[-0.02em]">
          Cadify
        </span>
      </div>

      {/* 5-Icon Navigation Bar */}
      <div className="grid grid-cols-5 border-b border-[#ECEEF2] px-2 shrink-0">
        {(
          [
            { id: 'layers', icon: Layers, title: 'Layers & Entities' },
            { id: 'elements', icon: Box, title: 'Elements & Resources' },
            { id: 'materials', icon: PaintBucket, title: 'Materials & Textures' },
            { id: 'ai_import', icon: FileText, title: 'STEP / DXF & AI Image Projection' },
            { id: 'schedule', icon: Table, title: 'Dimensions & Schedule' },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              title={tab.title}
              onClick={() => onTabChange(tab.id)}
              className={`h-10 flex items-center justify-center relative transition-colors cursor-pointer ${
                active ? 'text-[#18181B]' : 'text-[#71717A] hover:text-[#18181B]'
              }`}
            >
              <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} />
              {active && (
                <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#C4A273] rounded-full" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto flex flex-col">
        {activeTab === 'elements' && (
          <>
            {/* Segmented Control */}
            <div className="mx-3.5 mt-3 bg-[#F3F4F6] p-1 rounded-full grid grid-cols-2 shrink-0">
              <button
                type="button"
                onClick={() => setSubMode('element')}
                className={`py-1.5 text-[12px] font-medium rounded-full transition-colors cursor-pointer ${
                  subMode === 'element'
                    ? 'bg-white text-[#18181B] shadow-sm'
                    : 'text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                Element
              </button>
              <button
                type="button"
                onClick={() => setSubMode('resources')}
                className={`py-1.5 text-[12px] font-medium rounded-full transition-colors cursor-pointer ${
                  subMode === 'resources'
                    ? 'bg-white text-[#18181B] shadow-sm'
                    : 'text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                Resources
              </button>
            </div>

            {subMode === 'element' ? (
              <>
                {/* Search Input */}
                <div className="mx-3.5 mt-2.5 relative shrink-0">
                  <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search element"
                    className="w-full h-9 pl-9 pr-3 rounded-[10px] border border-[#E5E7EB] bg-white text-[12.5px] text-[#18181B] placeholder-[#71717A] outline-none focus:border-[#B08B57]"
                  />
                </div>

                {/* Collapsible Header */}
                <button
                  type="button"
                  onClick={() => setElementsExpanded((v) => !v)}
                  className="px-3.5 pt-3.5 pb-2 flex items-center justify-between text-left shrink-0 cursor-pointer"
                >
                  <span className="text-[12.5px] font-semibold text-[#18181B]">
                    All Element{' '}
                    <span className="font-normal text-[#71717A]">
                      ({domainCatalog.length})
                    </span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#18181B] transition-transform ${
                      elementsExpanded ? '' : '-rotate-90'
                    }`}
                  />
                </button>

                {elementsExpanded && (
                  <div className="px-3.5 pb-4 grid grid-cols-2 gap-2.5">
                    {domainCatalog.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => onAddCatalogElement(item)}
                        className="group text-left cursor-pointer"
                      >
                        <div className="aspect-[1.48/1] rounded-[10px] border border-[#ECEEF2] bg-white group-hover:border-[#B08B57] transition-colors flex items-center justify-center p-2">
                          <ElementWireframeSvg
                            elementKey={item.key}
                            className="w-11 h-11"
                          />
                        </div>
                        <div className="mt-1.5 text-[11.5px] font-medium text-[#27272A] truncate">
                          {item.label}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="p-3.5 space-y-3">
                <div className="border border-[#ECEEF2] rounded-[12px] p-3 space-y-2">
                  <div className="text-[12px] font-semibold text-[#18181B]">
                    Import CAD / Sketch
                  </div>
                  <p className="text-[11px] text-[#71717A]">
                    Upload .STEP, .DXF, .SVG or convert a hand sketch / product photo via AI.
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => cadFileRef.current?.click()}
                      disabled={importingCad}
                      className="h-8 px-2.5 rounded-[8px] border border-[#E5E7EB] hover:border-[#B08B57] text-[11.5px] font-medium text-[#18181B] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileUp className="w-3.5 h-3.5 text-[#B08B57]" />
                      <span>{importingCad ? 'Parsing...' : '.STEP/.DXF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTabChange('ai_import')}
                      className="h-8 px-2.5 rounded-[8px] bg-[#F7EFE2] hover:bg-[#EFE2CE] text-[#8C6A3B] text-[11.5px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>AI Vision</span>
                    </button>
                  </div>
                </div>

                <div>
                  <div className="text-[12px] font-semibold text-[#18181B] mb-2">
                    RustFS Project Vault ({files.length})
                  </div>
                  {files.length === 0 ? (
                    <p className="text-[11.5px] text-[#71717A]">
                      Uploaded CAD files, reference photos, and exports appear here.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {files.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => onDownloadFile(f.id, f.fileName)}
                          className="w-full text-left px-2.5 py-2 rounded-[8px] border border-[#ECEEF2] hover:border-[#B08B57] transition-colors flex items-center justify-between cursor-pointer"
                        >
                          <div className="min-w-0 pr-2">
                            <div className="text-[11.5px] font-medium text-[#18181B] truncate">
                              {f.fileName}
                            </div>
                            <div className="text-[10.5px] text-[#71717A] tabular-nums">
                              {(f.sizeBytes / 1024).toFixed(1)} KB · {f.storageBackend}
                            </div>
                          </div>
                          <span className="text-[10.5px] font-medium text-[#8C6A3B] shrink-0">
                            Get
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'layers' && (
          <div className="p-3.5 space-y-4">
            <div>
              <div className="text-[12px] font-semibold text-[#18181B] mb-2">
                Workspace Domain
              </div>
              <div className="grid grid-cols-2 bg-[#F3F4F6] p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => onUpdateOverallDims({ domain: 'floorplan', unit: 'cm' })}
                  className={`py-1 text-[11.5px] font-medium rounded-full cursor-pointer ${
                    document.domain === 'floorplan'
                      ? 'bg-white text-[#18181B] shadow-sm'
                      : 'text-[#71717A]'
                  }`}
                >
                  Floorplan
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateOverallDims({ domain: 'enclosure', unit: 'mm' })}
                  className={`py-1 text-[11.5px] font-medium rounded-full cursor-pointer ${
                    document.domain === 'enclosure'
                      ? 'bg-white text-[#18181B] shadow-sm'
                      : 'text-[#71717A]'
                  }`}
                >
                  Enclosure
                </button>
              </div>
            </div>

            <div>
              <div className="text-[12px] font-semibold text-[#18181B] mb-2">
                CAD Layers ({document.layers.length})
              </div>
              <div className="space-y-1.5">
                {document.layers.map((layer) => (
                  <div
                    key={layer.id}
                    className="flex items-center justify-between px-2.5 py-2 rounded-[8px] border border-[#ECEEF2] bg-white"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: layer.color }}
                      />
                      <span className="text-[12px] font-medium text-[#18181B] truncate">
                        {layer.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleLayerVisible(layer.id)}
                        className="p-1 text-[#71717A] hover:text-[#18181B] cursor-pointer"
                        title="Toggle visibility"
                      >
                        {layer.visible ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleLayerLocked(layer.id)}
                        className="p-1 text-[#71717A] hover:text-[#18181B] cursor-pointer"
                        title="Toggle lock"
                      >
                        {layer.locked ? (
                          <Lock className="w-3.5 h-3.5 text-[#B08B57]" />
                        ) : (
                          <Unlock className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-[12px] font-semibold text-[#18181B] mb-2">
                Entities ({document.entities.length})
              </div>
              <div className="space-y-1 max-h-[260px] overflow-y-auto">
                {document.entities.map((ent) => (
                  <button
                    key={ent.id}
                    type="button"
                    onClick={() => onSelectEntity(ent.id)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-[8px] text-[11.5px] flex items-center justify-between cursor-pointer ${
                      ent.id === selectedId
                        ? 'bg-[#F7EFE2] text-[#8C6A3B] font-medium'
                        : 'hover:bg-[#F3F4F6] text-[#27272A]'
                    }`}
                  >
                    <span className="truncate pr-2">{ent.name}</span>
                    <span className="text-[10px] text-[#71717A] uppercase shrink-0">
                      {ent.view}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'materials' && (
          <div className="p-3.5 space-y-3">
            <div className="text-[12.5px] font-semibold text-[#18181B]">
              Materials &amp; Surface Finishes
            </div>
            <p className="text-[11px] text-[#71717A]">
              {selectedId
                ? 'Click a material to apply it to the selected CAD element.'
                : 'Select an element on the canvas or apply as project default material.'}
            </p>
            <div className="space-y-2">
              {MATERIALS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onApplyMaterial(m.id, m.name)}
                  className="w-full p-2 rounded-[10px] border border-[#ECEEF2] hover:border-[#B08B57] flex items-center gap-3 text-left transition-colors cursor-pointer"
                >
                  {m.previewImg ? (
                    <img
                      src={m.previewImg}
                      alt={m.name}
                      referrerPolicy="no-referrer"
                      className="w-11 h-8 rounded-[6px] object-cover shrink-0 border border-black/5"
                    />
                  ) : (
                    <div
                      className="w-11 h-8 rounded-[6px] shrink-0 border border-black/5"
                      style={{ background: m.previewCss }}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-[12px] font-medium text-[#18181B] truncate">
                      {m.name}
                    </div>
                    <div className="text-[10.5px] text-[#71717A] truncate">
                      {m.subtitle}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'ai_import' && (
          <div className="p-3.5 space-y-4">
            {/* Existing CAD Importer */}
            <div className="border border-[#ECEEF2] rounded-[12px] p-3 space-y-2">
              <div className="text-[12.5px] font-semibold text-[#18181B]">
                01. Import Existing CAD File
              </div>
              <p className="text-[11px] text-[#71717A]">
                Parse real ISO 10303-21 <span className="font-mono-cad">.step</span>, AutoCAD{' '}
                <span className="font-mono-cad">.dxf</span>, or{' '}
                <span className="font-mono-cad">.svg</span> into 2D orthographic drawings.
              </p>
              <button
                type="button"
                onClick={() => cadFileRef.current?.click()}
                disabled={importingCad}
                className="w-full h-9 rounded-[9px] border border-[#E5E7EB] hover:border-[#B08B57] bg-white text-[12px] font-medium text-[#18181B] flex items-center justify-center gap-2 cursor-pointer"
              >
                <FileUp className="w-4 h-4 text-[#B08B57]" />
                <span>{importingCad ? 'Parsing Geometry...' : 'Upload .STEP / .DXF / .SVG'}</span>
              </button>
            </div>

            {/* AI Sketch/Photo Projection */}
            <form
              onSubmit={handleImageSubmit}
              className="border border-[#ECEEF2] rounded-[12px] p-3 space-y-2.5"
            >
              <div className="text-[12.5px] font-semibold text-[#18181B]">
                02. AI Projection from Sketch / Photo
              </div>
              <p className="text-[11px] text-[#71717A]">
                Upload a hand-drawn sketch or product photo. Input known dimensions for precision calibration.
              </p>

              <div className="grid grid-cols-2 bg-[#F3F4F6] p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => {
                    setProjDomain('floorplan');
                    setProjUnit('cm');
                  }}
                  className={`py-1 text-[11px] font-medium rounded-full cursor-pointer ${
                    projDomain === 'floorplan'
                      ? 'bg-white text-[#18181B] shadow-sm'
                      : 'text-[#71717A]'
                  }`}
                >
                  Floorplan
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProjDomain('enclosure');
                    setProjUnit('mm');
                  }}
                  className={`py-1 text-[11px] font-medium rounded-full cursor-pointer ${
                    projDomain === 'enclosure'
                      ? 'bg-white text-[#18181B] shadow-sm'
                      : 'text-[#71717A]'
                  }`}
                >
                  Enclosure
                </button>
              </div>

              <button
                type="button"
                onClick={() => imgFileRef.current?.click()}
                className="w-full py-2.5 px-3 rounded-[9px] border border-dashed border-[#D1D5DB] hover:border-[#B08B57] text-[11.5px] text-[#52525B] text-center cursor-pointer truncate"
              >
                {selectedImage ? selectedImage.name : 'Choose sketch or product photo (.png, .jpg)'}
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[10px] text-[#71717A] mb-0.5">
                    Width ({projUnit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={knownWidth}
                    onChange={(e) => setKnownWidth(e.target.value)}
                    placeholder={projDomain === 'floorplan' ? '800' : '120'}
                    className="w-full h-8 px-2 bg-[#F3F4F6] rounded-[7px] text-[11.5px] font-mono-cad outline-none focus:ring-1 focus:ring-[#B08B57]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#71717A] mb-0.5">
                    Depth ({projUnit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={knownDepth}
                    onChange={(e) => setKnownDepth(e.target.value)}
                    placeholder={projDomain === 'floorplan' ? '600' : '80'}
                    className="w-full h-8 px-2 bg-[#F3F4F6] rounded-[7px] text-[11.5px] font-mono-cad outline-none focus:ring-1 focus:ring-[#B08B57]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#71717A] mb-0.5">
                    Height ({projUnit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={knownHeight}
                    onChange={(e) => setKnownHeight(e.target.value)}
                    placeholder={projDomain === 'floorplan' ? '280' : '35'}
                    className="w-full h-8 px-2 bg-[#F3F4F6] rounded-[7px] text-[11.5px] font-mono-cad outline-none focus:ring-1 focus:ring-[#B08B57]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#71717A] mb-0.5">
                    Wall Gauge ({projUnit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={wallThickness}
                    onChange={(e) => setWallThickness(e.target.value)}
                    placeholder={projDomain === 'floorplan' ? '12' : '2.5'}
                    className="w-full h-8 px-2 bg-[#F3F4F6] rounded-[7px] text-[11.5px] font-mono-cad outline-none focus:ring-1 focus:ring-[#B08B57]"
                  />
                </div>
              </div>

              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Additional specs (e.g. USB-C left edge, M3 standoffs, 2 bedrooms)..."
                className="w-full p-2 bg-[#F3F4F6] rounded-[8px] text-[11.5px] text-[#18181B] placeholder-[#9CA3AF] outline-none focus:ring-1 focus:ring-[#B08B57] resize-none"
              />

              <button
                type="submit"
                disabled={!selectedImage || projectingImage}
                className="w-full h-9 rounded-[9px] bg-[#E8D5B7] hover:bg-[#DEC39B] disabled:opacity-50 text-[#2A2118] text-[12px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {projectingImage ? 'Projecting 2D CAD...' : 'Project to 2D Drawing'}
                </span>
              </button>
            </form>
          </div>
        )}

        {activeTab === 'schedule' && (
          <div className="p-3.5 space-y-4">
            <div>
              <div className="text-[12.5px] font-semibold text-[#18181B] mb-2">
                Global Dimensions &amp; Calibration
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] text-[#71717A] mb-0.5">
                    Width ({document.unit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={document.overallDims.width}
                    onChange={(e) =>
                      onUpdateOverallDims({ width: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full h-8 px-2 bg-[#F3F4F6] rounded-[8px] text-[12px] font-mono-cad outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] text-[#71717A] mb-0.5">
                    Depth ({document.unit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={document.overallDims.depth}
                    onChange={(e) =>
                      onUpdateOverallDims({ depth: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full h-8 px-2 bg-[#F3F4F6] rounded-[8px] text-[12px] font-mono-cad outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] text-[#71717A] mb-0.5">
                    Height ({document.unit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={document.overallDims.height}
                    onChange={(e) =>
                      onUpdateOverallDims({ height: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full h-8 px-2 bg-[#F3F4F6] rounded-[8px] text-[12px] font-mono-cad outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] text-[#71717A] mb-0.5">
                    Wall ({document.unit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={document.overallDims.wallThickness}
                    onChange={(e) =>
                      onUpdateOverallDims({ wallThickness: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full h-8 px-2 bg-[#F3F4F6] rounded-[8px] text-[12px] font-mono-cad outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="text-[12.5px] font-semibold text-[#18181B] mb-2">
                Dimension &amp; BOM Schedule
              </div>
              <div className="border border-[#ECEEF2] rounded-[10px] overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#ECEEF2] text-[10px] text-[#71717A]">
                      <th className="py-1.5 px-2 font-medium">Part / Item</th>
                      <th className="py-1.5 px-2 font-medium text-right">
                        W×H ({document.unit})
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {document.entities.slice(0, 30).map((e) => (
                      <tr
                        key={e.id}
                        onClick={() => onSelectEntity(e.id)}
                        className={`border-b border-[#ECEEF2] last:border-b-0 text-[11px] cursor-pointer ${
                          e.id === selectedId ? 'bg-[#F7EFE2]' : 'hover:bg-[#F9FAFB]'
                        }`}
                      >
                        <td className="py-1.5 px-2 text-[#18181B] truncate max-w-[120px]">
                          {e.name}
                        </td>
                        <td className="py-1.5 px-2 text-right font-mono-cad text-[#52525B]">
                          {e.width.toFixed(1)}×{e.height.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Hidden File Inputs */}
      <input
        ref={cadFileRef}
        type="file"
        accept=".step,.stp,.dxf,.svg"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onUploadCadFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={imgFileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setSelectedImage(f);
          e.target.value = '';
        }}
      />
    </aside>
  );
};
