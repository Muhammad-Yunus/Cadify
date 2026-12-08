import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box,
  ChevronDown,
  Maximize2,
  MousePointer2,
  Redo2,
  Ruler,
  Scan,
  Spline,
  Type as TypeIcon,
  Undo2,
} from 'lucide-react';
import { AuthScreen, AuthUser } from './components/AuthScreen.tsx';
import { CadCanvas, CadTool } from './components/CadCanvas.tsx';
import type { CatalogElementDef } from './components/CadElementGlyphs.tsx';
import { ExportModal } from './components/ExportModal.tsx';
import { LeftSidebar, LeftTab } from './components/LeftSidebar.tsx';
import { ProjectModal } from './components/ProjectModal.tsx';
import { RightPanel, RightPanelMode } from './components/RightPanel.tsx';
import type {
  CadDocument,
  CadEntity,
  CadProjectRecord,
  CadUnit,
  ChatMessage,
  ProjectDomain,
  ProjectFileRecord,
  ProjectSnapshotRecord,
  ProjectionView,
} from './types/cad.ts';

export default function App() {
  const [authChecking, setAuthChecking] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);

  const [projects, setProjects] = useState<CadProjectRecord[]>([]);
  const [activeProject, setActiveProject] = useState<CadProjectRecord | null>(null);
  const [files, setFiles] = useState<ProjectFileRecord[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [snapshots, setSnapshots] = useState<ProjectSnapshotRecord[]>([]);

  const [selectedId, setSelectedId] = useState<string | null>('el-carpet');
  const [activeTool, setActiveTool] = useState<CadTool>('select');
  const [leftTab, setLeftTab] = useState<LeftTab>('elements');
  const [rightMode, setRightMode] = useState<RightPanelMode>('inspector');

  const [zoom, setZoom] = useState(1.1);
  const [pan, setPan] = useState({ x: 380, y: 110 });
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [scaleMenuOpen, setScaleMenuOpen] = useState(false);

  const [showExportModal, setShowExportModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);

  const [importingCad, setImportingCad] = useState(false);
  const [projectingImage, setProjectingImage] = useState(false);
  const [sendingChat, setSendingChat] = useState(false);
  const [applyingQna, setApplyingQna] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);

  const [undoStack, setUndoStack] = useState<CadDocument[]>([]);
  const [redoStack, setRedoStack] = useState<CadDocument[]>([]);
  const saveTimerRef = useRef<number | null>(null);

  const apiFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers || {});
      if (authToken) {
        headers.set('Authorization', `Bearer ${authToken}`);
      }
      if (!headers.has('X-Requested-With')) {
        headers.set('X-Requested-With', 'XMLHttpRequest');
      }
      return fetch(url, { ...init, headers });
    },
    [authToken]
  );

  const fitCanvasToDocument = useCallback((doc: CadDocument) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const usableW = Math.max(320, vw - 590);
    const usableH = Math.max(300, vh - 120);

    const w = doc.activeView === 'all' ? (doc.overallDims.width || 120) * 2.3 : doc.overallDims.width || 660;
    const d = doc.activeView === 'all' ? (doc.overallDims.depth || 80) * 2.1 : doc.overallDims.depth || 600;
    const nextZoom = Math.min(4.5, Math.max(0.45, Math.min(usableW / (w * 1.18), usableH / (d * 1.18))));

    setZoom(Number(nextZoom.toFixed(2)));
    setPan({
      x: Math.round(290 + (usableW - w * nextZoom) / 2),
      y: Math.round(58 + (usableH - d * nextZoom) / 2),
    });
  }, []);

  const loadProjectDetail = useCallback(
    async (projectId: number) => {
      const res = await apiFetch(`/api/projects/${projectId}`);
      if (!res.ok) return;
      const data = await res.json();
      setActiveProject(data.project);
      setFiles(data.files || []);
      setMessages(
        (data.messages || []).map((m: Record<string, unknown>) => ({
          id: String(m.id),
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content: String(m.content || ''),
          timestamp: String(m.createdAt || ''),
          ...(m.metadata as object),
        }))
      );
      setSnapshots(data.snapshots || []);
      setUndoStack([]);
      setRedoStack([]);
      const doc = data.project.document as CadDocument;
      const defaultSel = doc.entities.find((e) => e.id === 'el-carpet')?.id || null;
      setSelectedId(defaultSel);
      fitCanvasToDocument(doc);
    },
    [apiFetch, fitCanvasToDocument]
  );

  const loadWorkspace = useCallback(
    async (tokenOverride?: string) => {
      const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
      if (tokenOverride || authToken) {
        headers.Authorization = `Bearer ${tokenOverride || authToken}`;
      }
      const res = await fetch('/api/projects', { headers });
      if (!res.ok) return;
      const data = await res.json();
      const list = (data.projects || []) as CadProjectRecord[];
      setProjects(list);
      if (list.length > 0) {
        const home = list.find((p) => p.name === 'My Home') || list[0];
        const detailRes = await fetch(`/api/projects/${home.id}`, { headers });
        if (detailRes.ok) {
          const detail = await detailRes.json();
          setActiveProject(detail.project);
          setFiles(detail.files || []);
          setMessages(
            (detail.messages || []).map((m: Record<string, unknown>) => ({
              id: String(m.id),
              role: m.role === 'assistant' ? 'assistant' : 'user',
              content: String(m.content || ''),
              timestamp: String(m.createdAt || ''),
              ...(m.metadata as object),
            }))
          );
          setSnapshots(detail.snapshots || []);
          const doc = detail.project.document as CadDocument;
          setSelectedId(doc.entities.find((e) => e.id === 'el-carpet')?.id || null);
          fitCanvasToDocument(doc);
        }
      }
    },
    [authToken, fitCanvasToDocument]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/auth/me');
        if (res.ok && active) {
          const data = await res.json();
          setUser(data.user);
          await loadWorkspace();
        }
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadWorkspace]);

  const persistDocument = useCallback(
    (projectId: number, doc: CadDocument) => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(async () => {
        try {
          await apiFetch(`/api/projects/${projectId}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ document: doc }),
          });
        } catch (err) {
          console.error('Auto-save failed:', err);
        }
      }, 450);
    },
    [apiFetch]
  );

  const mutateDocument = useCallback(
    (updater: (doc: CadDocument) => CadDocument, pushUndo = true) => {
      setActiveProject((prev) => {
        if (!prev) return prev;
        if (pushUndo) {
          setUndoStack((s) => [...s.slice(-24), prev.document]);
          setRedoStack([]);
        }
        const nextDoc = updater(prev.document);
        persistDocument(prev.id, nextDoc);
        return { ...prev, document: nextDoc };
      });
    },
    [persistDocument]
  );

  const handleUndo = () => {
    if (!activeProject || undoStack.length === 0) return;
    const prevDoc = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s, activeProject.document]);
    setActiveProject({ ...activeProject, document: prevDoc });
    persistDocument(activeProject.id, prevDoc);
  };

  const handleRedo = () => {
    if (!activeProject || redoStack.length === 0) return;
    const nextDoc = redoStack[redoStack.length - 1];
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s, activeProject.document]);
    setActiveProject({ ...activeProject, document: nextDoc });
    persistDocument(activeProject.id, nextDoc);
  };

  const handleUpdateEntity = useCallback(
    (id: string, patch: Partial<CadEntity>, commitHistory = false) => {
      mutateDocument(
        (doc) => ({
          ...doc,
          entities: doc.entities.map((e) => (e.id === id ? { ...e, ...patch } : e)),
        }),
        commitHistory
      );
    },
    [mutateDocument]
  );

  const handleAddEntity = useCallback(
    (entity: CadEntity) => {
      mutateDocument(
        (doc) => ({
          ...doc,
          entities: [...doc.entities, entity],
        }),
        true
      );
      setSelectedId(entity.id);
    },
    [mutateDocument]
  );

  const handleAddCatalogElement = (item: CatalogElementDef) => {
    if (!activeProject) return;
    const doc = activeProject.document;
    const cx = Math.max(10, Math.round((doc.overallDims.width || 200) / 2 - item.defaultWidth / 2));
    const cy = Math.max(10, Math.round((doc.overallDims.depth || 200) / 2 - item.defaultHeight / 2));
    const newEnt: CadEntity = {
      id: `el-${item.key}-${Date.now()}`,
      layerId: doc.layers[doc.layers.length - 1]?.id || 'layer-furniture',
      view: doc.activeView === 'front' || doc.activeView === 'side' ? doc.activeView : 'top',
      type: item.type,
      componentKey: item.key,
      name: item.label,
      x: cx,
      y: cy,
      width: item.defaultWidth,
      height: item.defaultHeight,
      rotation: 0,
      radius: item.type === 'boss' ? item.defaultWidth / 2 : undefined,
      metadata: item.metadata,
    };
    handleAddEntity(newEnt);
  };

  const handleDeleteEntity = (id: string) => {
    mutateDocument(
      (doc) => ({
        ...doc,
        entities: doc.entities.filter((e) => e.id !== id),
      }),
      true
    );
    if (selectedId === id) setSelectedId(null);
  };

  const handleAlignEntity = (
    mode: 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom'
  ) => {
    if (!activeProject || !selectedId) return;
    const doc = activeProject.document;
    const ent = doc.entities.find((e) => e.id === selectedId);
    if (!ent) return;
    const w = doc.overallDims.width || 600;
    const d = doc.overallDims.depth || 600;

    let x = ent.x;
    let y = ent.y;
    if (mode === 'left') x = 0;
    else if (mode === 'centerX') x = Number(((w - ent.width) / 2).toFixed(2));
    else if (mode === 'right') x = Number((w - ent.width).toFixed(2));
    else if (mode === 'top') y = 0;
    else if (mode === 'centerY') y = Number(((d - ent.height) / 2).toFixed(2));
    else if (mode === 'bottom') y = Number((d - ent.height).toFixed(2));

    handleUpdateEntity(ent.id, { x, y }, true);
  };

  const handleUploadCadFile = async (file: File) => {
    if (!activeProject) return;
    setToastError(null);
    setImportingCad(true);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await apiFetch(`/api/projects/${activeProject.id}/import-cad`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setToastError(data.error || 'Failed to parse CAD file');
        return;
      }
      setActiveProject(data.project);
      setFiles((prev) => [data.file, ...prev]);
      if (data.message) {
        setMessages((prev) => [
          ...prev,
          {
            id: String(data.message.id),
            role: 'assistant',
            content: data.message.content,
            timestamp: data.message.createdAt,
            ...(data.message.metadata || {}),
          },
        ]);
      }
      setSelectedId(null);
      fitCanvasToDocument(data.project.document);
      if ((data.project.document as CadDocument).pendingQuestions.length > 0) {
        setRightMode('chat');
      }
    } catch {
      setToastError('Failed to import CAD file.');
    } finally {
      setImportingCad(false);
    }
  };

  const handleUploadImageProjection = async (params: {
    file: File;
    domain: ProjectDomain;
    unit: CadUnit;
    knownWidth?: string;
    knownDepth?: string;
    knownHeight?: string;
    wallThickness?: string;
    notes?: string;
  }) => {
    if (!activeProject) return;
    setToastError(null);
    setProjectingImage(true);
    try {
      const form = new FormData();
      form.append('image', params.file);
      form.append('domain', params.domain);
      form.append('unit', params.unit);
      if (params.knownWidth) form.append('knownWidth', params.knownWidth);
      if (params.knownDepth) form.append('knownDepth', params.knownDepth);
      if (params.knownHeight) form.append('knownHeight', params.knownHeight);
      if (params.wallThickness) form.append('wallThickness', params.wallThickness);
      if (params.notes) form.append('notes', params.notes);

      const res = await apiFetch(`/api/projects/${activeProject.id}/ai-project-image`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setToastError(data.error || 'AI projection failed');
        return;
      }
      setActiveProject(data.project);
      setFiles((prev) => [data.file, ...prev]);
      await loadProjectDetail(activeProject.id);
      setRightMode('chat');
    } catch {
      setToastError('Failed to project image into 2D CAD.');
    } finally {
      setProjectingImage(false);
    }
  };

  const handleSendChat = async (text: string, imageFile?: File) => {
    if (!activeProject) return;
    setToastError(null);
    setSendingChat(true);
    try {
      const form = new FormData();
      form.append('message', text);
      if (imageFile) form.append('image', imageFile);

      const res = await apiFetch(`/api/projects/${activeProject.id}/chat`, {
        method: 'POST',
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setToastError(data.error || 'AI agent failed');
        return;
      }
      setActiveProject(data.project);
      setMessages((prev) => [
        ...prev,
        {
          id: String(data.userMessage.id),
          role: 'user',
          content: data.userMessage.content,
          timestamp: data.userMessage.createdAt,
          ...(data.userMessage.metadata || {}),
        },
        {
          id: String(data.assistantMessage.id),
          role: 'assistant',
          content: data.assistantMessage.content,
          timestamp: data.assistantMessage.createdAt,
          ...(data.assistantMessage.metadata || {}),
        },
      ]);
    } catch {
      setToastError('AI agent request failed.');
    } finally {
      setSendingChat(false);
    }
  };

  const handleSubmitQnaAnswers = async (answers: Record<string, string>) => {
    if (!activeProject) return;
    setToastError(null);
    setApplyingQna(true);
    try {
      const res = await apiFetch(`/api/projects/${activeProject.id}/qna-answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToastError(data.error || 'Failed to apply Q&A');
        return;
      }
      setActiveProject(data.project);
      setMessages((prev) => [
        ...prev,
        {
          id: String(data.assistantMessage.id),
          role: 'assistant',
          content: data.assistantMessage.content,
          timestamp: data.assistantMessage.createdAt,
          ...(data.assistantMessage.metadata || {}),
        },
      ]);
    } catch {
      setToastError('Failed to apply Q&A answers.');
    } finally {
      setApplyingQna(false);
    }
  };

  const handleDownloadFile = async (fileId: number, fileName: string) => {
    try {
      const res = await apiFetch(`/api/files/${fileId}/download`);
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = window.document.createElement('a');
      a.href = url;
      a.download = fileName;
      window.document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setToastError('File download failed');
    }
  };

  if (authChecking) {
    return (
      <div className="h-screen w-screen bg-[#F5F5F6] flex items-center justify-center text-[13px] text-[#71717A]">
        Loading Cadify CAD Workspace...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={(u, token) => {
          setUser(u);
          setAuthToken(token);
          void loadWorkspace(token);
        }}
      />
    );
  }

  if (!activeProject) {
    return (
      <div className="h-screen w-screen bg-[#F5F5F6] flex items-center justify-center text-[13px] text-[#71717A]">
        Initializing project workspace...
      </div>
    );
  }

  const doc = activeProject.document;
  const selectedEntity = doc.entities.find((e) => e.id === selectedId) || null;

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#F5F5F6] relative select-none">
      {/* Full-bleed Interactive 2D CAD Canvas */}
      <CadCanvas
        document={doc}
        selectedId={selectedId}
        activeTool={activeTool}
        zoom={zoom}
        pan={pan}
        snapToGrid={snapToGrid}
        onZoomChange={setZoom}
        onPanChange={setPan}
        onSelectEntity={setSelectedId}
        onUpdateEntity={handleUpdateEntity}
        onAddEntity={handleAddEntity}
        onToolComplete={() => setActiveTool('select')}
      />

      {/* Left Floating Sidebar */}
      <LeftSidebar
        document={doc}
        activeTab={leftTab}
        selectedId={selectedId}
        files={files}
        importingCad={importingCad}
        projectingImage={projectingImage}
        onTabChange={setLeftTab}
        onSelectEntity={(id) => {
          setSelectedId(id);
          setRightMode('inspector');
        }}
        onToggleLayerVisible={(layerId) =>
          mutateDocument((d) => ({
            ...d,
            layers: d.layers.map((l) =>
              l.id === layerId ? { ...l, visible: !l.visible } : l
            ),
          }))
        }
        onToggleLayerLocked={(layerId) =>
          mutateDocument((d) => ({
            ...d,
            layers: d.layers.map((l) =>
              l.id === layerId ? { ...l, locked: !l.locked } : l
            ),
          }))
        }
        onAddCatalogElement={handleAddCatalogElement}
        onApplyMaterial={(textureId, materialLabel) => {
          if (selectedEntity) {
            handleUpdateEntity(
              selectedEntity.id,
              {
                textureId,
                metadata: { ...selectedEntity.metadata, material: materialLabel },
              },
              true
            );
          } else {
            mutateDocument(
              (d) => ({
                ...d,
                overallDims: { ...d.overallDims, material: materialLabel },
              }),
              true
            );
          }
        }}
        onUpdateOverallDims={(patch) => {
          mutateDocument(
            (d) => ({
              ...d,
              domain: patch.domain || d.domain,
              unit: patch.unit || d.unit,
              overallDims: { ...d.overallDims, ...patch },
            }),
            true
          );
        }}
        onUploadCadFile={handleUploadCadFile}
        onUploadImageProjection={handleUploadImageProjection}
        onDownloadFile={handleDownloadFile}
      />

      {/* Top-Left Project Breadcrumb (exact match to Reference Image 2) */}
      <div className="absolute top-4 left-[300px] z-20 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setShowProjectModal(true)}
          className="flex items-center gap-1.5 text-[13px] hover:opacity-80 transition-opacity cursor-pointer"
        >
          <span className="text-[#8E929B]">Project</span>
          <span className="text-[#C4C7CE]">/</span>
          <span className="text-[#18181B] font-medium">{activeProject.name}</span>
          <ChevronDown className="w-3.5 h-3.5 text-[#52525B]" />
        </button>

        {doc.domain === 'enclosure' && (
          <div className="bg-white/95 rounded-[10px] border border-black/[0.04] shadow-sm p-0.5 flex items-center gap-0.5">
            {(['all', 'top', 'front', 'side'] as ProjectionView[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() =>
                  mutateDocument((d) => ({ ...d, activeView: v }), false)
                }
                className={`px-2 py-1 rounded-[7px] text-[11px] font-medium capitalize cursor-pointer ${
                  doc.activeView === v
                    ? 'bg-[#F7EFE2] text-[#8C6A3B]'
                    : 'text-[#71717A] hover:text-[#18181B]'
                }`}
              >
                {v === 'all' ? 'All Views' : v}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Top-Right Undo/Redo + Scale Capsule (exact match to Reference Image 2) */}
      <div className="absolute top-3 right-[300px] z-20">
        <div className="bg-white rounded-[12px] shadow-[0_2px_12px_rgba(0,0,0,0.05)] border border-black/[0.04] px-2 py-1.5 flex items-center gap-1">
          <button
            type="button"
            title="Undo"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            className="w-7 h-7 rounded-[7px] hover:bg-[#F3F4F6] disabled:opacity-35 flex items-center justify-center text-[#18181B] cursor-pointer"
          >
            <Undo2 className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            title="Redo"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            className="w-7 h-7 rounded-[7px] hover:bg-[#F3F4F6] disabled:opacity-35 flex items-center justify-center text-[#18181B] cursor-pointer"
          >
            <Redo2 className="w-4 h-4" strokeWidth={1.75} />
          </button>

          <div className="w-px h-4 bg-[#E5E7EB] mx-1" />

          <button
            type="button"
            onClick={() => setScaleMenuOpen((v) => !v)}
            className="h-7 px-2 rounded-[7px] hover:bg-[#F3F4F6] flex items-center gap-1.5 text-[12.5px] font-medium text-[#18181B] font-mono-cad cursor-pointer"
          >
            <Scan className="w-3.5 h-3.5 text-[#18181B]" strokeWidth={1.75} />
            <span>
              {doc.overallDims.width.toFixed(2)} {doc.unit}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#52525B]" />
          </button>
        </div>

        {scaleMenuOpen && (
          <div className="mt-1.5 w-[210px] ml-auto bg-white rounded-[12px] shadow-lg border border-[#ECEEF2] p-2.5 space-y-2 text-[12px]">
            <div className="flex items-center justify-between">
              <span className="text-[#71717A]">Unit</span>
              <div className="flex items-center gap-1">
                {(['mm', 'cm', 'm', 'in'] as CadUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => mutateDocument((d) => ({ ...d, unit: u }), true)}
                    className={`px-1.5 py-0.5 rounded text-[11px] font-mono-cad cursor-pointer ${
                      doc.unit === u
                        ? 'bg-[#E8D5B7] text-[#2A2118] font-semibold'
                        : 'bg-[#F3F4F6] text-[#52525B]'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#71717A]">Zoom</span>
              <span className="font-mono-cad text-[#18181B]">
                {Math.round(zoom * 100)}%
              </span>
            </div>
            <label className="flex items-center justify-between cursor-pointer">
              <span className="text-[#71717A]">Snap to Grid</span>
              <input
                type="checkbox"
                checked={snapToGrid}
                onChange={(e) => setSnapToGrid(e.target.checked)}
                className="accent-[#B08B57]"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                fitCanvasToDocument(doc);
                setScaleMenuOpen(false);
              }}
              className="w-full h-7 rounded-[7px] bg-[#F3F4F6] hover:bg-[#F7EFE2] hover:text-[#8C6A3B] font-medium cursor-pointer"
            >
              Fit Drawing to Screen
            </button>
          </div>
        )}
      </div>

      {/* Bottom Floating 6-Tool Toolbar (exact match to Reference Image 1 & 2) */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 bg-white rounded-[14px] shadow-[0_4px_20px_rgba(0,0,0,0.07)] border border-black/[0.04] px-1.5 py-1.5 flex items-center gap-0.5">
        {(
          [
            { id: 'select', icon: MousePointer2, hasDrop: false, title: 'Select & Move' },
            { id: 'box', icon: Box, hasDrop: true, title: 'Draw Room / Enclosure Cutout' },
            { id: 'polyline', icon: Spline, hasDrop: true, title: 'Draw Wall / Profile Line' },
            { id: 'text', icon: TypeIcon, hasDrop: true, title: 'Add Room / Part Callout' },
            { id: 'dimension', icon: Maximize2, hasDrop: true, title: 'Place Dimension Line' },
            { id: 'ruler', icon: Ruler, hasDrop: false, title: 'Measure Distance' },
          ] as const
        ).map((tool) => {
          const Icon = tool.icon;
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              title={tool.title}
              onClick={() => setActiveTool(tool.id)}
              className={`h-9 px-2.5 rounded-[10px] flex items-center gap-1 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#F7EFE2] text-[#8C6A3B]'
                  : 'text-[#27272A] hover:bg-[#F3F4F6]'
              }`}
            >
              <Icon className="w-[17px] h-[17px]" strokeWidth={1.75} />
              {tool.hasDrop && (
                <ChevronDown className="w-3 h-3 text-[#71717A]" strokeWidth={1.75} />
              )}
            </button>
          );
        })}
      </div>

      {/* Right Floating Inspector & AI Copilot Sidebar */}
      <RightPanel
        user={user}
        mode={rightMode}
        document={doc}
        selectedEntity={selectedEntity}
        messages={messages}
        snapshots={snapshots}
        sendingChat={sendingChat}
        applyingQna={applyingQna}
        onModeChange={setRightMode}
        onOpenShareModal={() => setShowExportModal(true)}
        onUpdateEntity={handleUpdateEntity}
        onDeleteEntity={handleDeleteEntity}
        onAlignEntity={handleAlignEntity}
        onUpdateOverallDims={(patch) =>
          mutateDocument(
            (d) => ({
              ...d,
              overallDims: { ...d.overallDims, ...patch },
            }),
            true
          )
        }
        onSendChat={handleSendChat}
        onSubmitQnaAnswers={handleSubmitQnaAnswers}
        onCreateSnapshot={async () => {
          const res = await apiFetch(`/api/projects/${activeProject.id}/snapshots`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              label: `Manual Save (${doc.entities.length} entities)`,
              document: doc,
            }),
          });
          if (res.ok) {
            const data = await res.json();
            setSnapshots((prev) => [data.snapshot, ...prev]);
          }
        }}
        onRestoreSnapshot={async (snapshotId) => {
          const res = await apiFetch(
            `/api/projects/${activeProject.id}/snapshots/${snapshotId}/restore`,
            { method: 'POST' }
          );
          if (res.ok) {
            const data = await res.json();
            setActiveProject(data.project);
            setSelectedId(null);
            fitCanvasToDocument(data.project.document);
          }
        }}
        onLogout={async () => {
          await apiFetch('/api/auth/logout', { method: 'POST' });
          setUser(null);
          setAuthToken(null);
          setActiveProject(null);
          setProjects([]);
        }}
      />

      {/* Non-intrusive error toast */}
      {toastError && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 bg-red-600 text-white text-[12px] px-4 py-2 rounded-[10px] shadow-lg flex items-center gap-3">
          <span>{toastError}</span>
          <button
            type="button"
            onClick={() => setToastError(null)}
            className="font-bold cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Export Modal */}
      {showExportModal && (
        <ExportModal
          projectId={activeProject.id}
          projectName={activeProject.name}
          document={doc}
          files={files}
          authToken={authToken}
          onClose={() => setShowExportModal(false)}
          onExportSuccess={(file) => setFiles((prev) => [file, ...prev])}
          onDownloadFile={handleDownloadFile}
        />
      )}

      {/* Project Switcher & Create Modal */}
      {showProjectModal && (
        <ProjectModal
          projects={projects}
          activeProjectId={activeProject.id}
          onSelectProject={(id) => void loadProjectDetail(id)}
          onCreateProject={async (params) => {
            const res = await apiFetch('/api/projects', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(params),
            });
            if (res.ok) {
              const data = await res.json();
              setProjects((prev) => [data.project, ...prev]);
              await loadProjectDetail(data.project.id);
            }
          }}
          onDeleteProject={async (id) => {
            const res = await apiFetch(`/api/projects/${id}`, { method: 'DELETE' });
            if (res.ok) {
              const remaining = projects.filter((p) => p.id !== id);
              setProjects(remaining);
              if (activeProject.id === id && remaining.length > 0) {
                await loadProjectDetail(remaining[0].id);
              }
            }
          }}
          onClose={() => setShowProjectModal(false)}
        />
      )}
    </div>
  );
}
