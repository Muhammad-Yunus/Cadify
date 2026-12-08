import React, { useRef, useState } from 'react';
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ChevronDown,
  Clock,
  FlipHorizontal2,
  FlipVertical2,
  ImagePlus,
  LogOut,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  RotateCw,
  Send,
  Trash2,
} from 'lucide-react';
import type { AuthUser } from './AuthScreen.tsx';
import { ElementWireframeSvg } from './CadElementGlyphs.tsx';
import type {
  AiQuestion,
  CadDocument,
  CadEntity,
  ChatMessage,
  ProjectSnapshotRecord,
} from '../types/cad.ts';

export type RightPanelMode = 'inspector' | 'chat' | 'history';

interface RightPanelProps {
  user: AuthUser;
  mode: RightPanelMode;
  document: CadDocument;
  selectedEntity: CadEntity | null;
  messages: ChatMessage[];
  snapshots: ProjectSnapshotRecord[];
  sendingChat: boolean;
  applyingQna: boolean;
  onModeChange: (mode: RightPanelMode) => void;
  onOpenShareModal: () => void;
  onUpdateEntity: (id: string, patch: Partial<CadEntity>, commitHistory?: boolean) => void;
  onDeleteEntity: (id: string) => void;
  onAlignEntity: (mode: 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom') => void;
  onUpdateOverallDims: (patch: Partial<CadDocument['overallDims']>) => void;
  onSendChat: (text: string, imageFile?: File) => Promise<void>;
  onSubmitQnaAnswers: (answers: Record<string, string>) => Promise<void>;
  onCreateSnapshot: () => Promise<void>;
  onRestoreSnapshot: (snapshotId: number) => Promise<void>;
  onLogout: () => void;
}

const DEFAULT_AVATAR = '/src/assets/images/avatar_architect_user_1796732723935.jpg';

export const RightPanel: React.FC<RightPanelProps> = ({
  user,
  mode,
  document,
  selectedEntity,
  messages,
  snapshots,
  sendingChat,
  applyingQna,
  onModeChange,
  onOpenShareModal,
  onUpdateEntity,
  onDeleteEntity,
  onAlignEntity,
  onUpdateOverallDims,
  onSendChat,
  onSubmitQnaAnswers,
  onCreateSnapshot,
  onRestoreSnapshot,
  onLogout,
}) => {
  const [modifyOpen, setModifyOpen] = useState(true);
  const [styleOpen, setStyleOpen] = useState(true);
  const [metaOpen, setMetaOpen] = useState(true);
  const [accountOpen, setAccountOpen] = useState(false);

  const [chatText, setChatText] = useState('');
  const [chatImage, setChatImage] = useState<File | null>(null);
  const chatImgRef = useRef<HTMLInputElement | null>(null);

  const [qnaDrafts, setQnaDrafts] = useState<Record<string, string>>({});

  const pendingQuestions: AiQuestion[] = document.pendingQuestions.filter((q) => !q.answered);

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() && !chatImage) return;
    const msg = chatText.trim();
    const img = chatImage || undefined;
    setChatText('');
    setChatImage(null);
    await onSendChat(msg, img);
  };

  const handleApplyQna = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, string> = {};
    for (const q of pendingQuestions) {
      const val = qnaDrafts[q.id] ?? q.suggestedValue ?? '';
      if (val.trim()) payload[q.id] = val.trim();
    }
    if (Object.keys(payload).length === 0) return;
    await onSubmitQnaAnswers(payload);
    setQnaDrafts({});
  };

  return (
    <aside className="absolute top-3 right-3 bottom-3 w-[276px] bg-white rounded-[16px] shadow-[0_2px_16px_rgba(0,0,0,0.05)] border border-black/[0.04] flex flex-col z-20 overflow-hidden">
      {/* Top Action Header (exact match to Reference Image 2 & 3) */}
      <div className="px-4 py-3 border-b border-[#ECEEF2] flex items-center justify-between shrink-0 relative">
        <button
          type="button"
          onClick={() => setAccountOpen((v) => !v)}
          className="w-8 h-8 rounded-full overflow-hidden ring-1 ring-black/10 cursor-pointer shrink-0"
          title={user.email}
        >
          <img
            src={user.avatarUrl || DEFAULT_AVATAR}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </button>

        {accountOpen && (
          <div className="absolute top-13 left-3 right-3 bg-white rounded-[12px] shadow-lg border border-[#ECEEF2] p-3 z-40">
            <div className="text-[12.5px] font-semibold text-[#18181B] truncate">
              {user.name}
            </div>
            <div className="text-[11px] text-[#71717A] truncate mb-2.5">
              {user.email}
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="w-full h-8 rounded-[8px] bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[12px] font-medium text-[#18181B] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            type="button"
            title="AI CAD Copilot & Q&A"
            onClick={() => onModeChange(mode === 'chat' ? 'inspector' : 'chat')}
            className={`w-8 h-8 rounded-[8px] flex items-center justify-center relative transition-colors cursor-pointer ${
              mode === 'chat'
                ? 'bg-[#F7EFE2] text-[#8C6A3B]'
                : 'text-[#52525B] hover:bg-[#F3F4F6]'
            }`}
          >
            <MessageSquare className="w-[17px] h-[17px]" strokeWidth={1.75} />
            {pendingQuestions.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#E8D5B7] text-[#2A2118] text-[9px] font-semibold flex items-center justify-center tabular-nums">
                {pendingQuestions.length}
              </span>
            )}
          </button>

          <button
            type="button"
            title="Revision History"
            onClick={() => onModeChange(mode === 'history' ? 'inspector' : 'history')}
            className={`w-8 h-8 rounded-[8px] flex items-center justify-center transition-colors cursor-pointer ${
              mode === 'history'
                ? 'bg-[#F7EFE2] text-[#8C6A3B]'
                : 'text-[#52525B] hover:bg-[#F3F4F6]'
            }`}
          >
            <Clock className="w-[17px] h-[17px]" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={onOpenShareModal}
            className="h-8 px-3.5 rounded-[8px] bg-[#E8D5B7] hover:bg-[#DEC39B] text-[#2A2118] text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Share
          </button>
        </div>
      </div>

      {/* INSPECTOR VIEW (Exact match to Image 3) */}
      {mode === 'inspector' && (
        <div className="flex-1 overflow-y-auto divide-y divide-[#ECEEF2]">
          {/* MODIFY SECTION */}
          <div className="p-4">
            <button
              type="button"
              onClick={() => setModifyOpen((v) => !v)}
              className="w-full flex items-center justify-between text-left cursor-pointer"
            >
              <span className="text-[13px] font-semibold text-[#18181B]">Modify</span>
              <ChevronDown
                className={`w-4 h-4 text-[#18181B] transition-transform ${
                  modifyOpen ? '' : '-rotate-90'
                }`}
              />
            </button>

            {modifyOpen && (
              <div className="mt-3 space-y-2.5">
                {/* 6-Icon Alignment Bar */}
                <div className="bg-[#F3F4F6] rounded-[10px] p-1 grid grid-cols-6 gap-0.5">
                  {(
                    [
                      { k: 'left', icon: AlignStartVertical, title: 'Align Left' },
                      { k: 'centerX', icon: AlignCenterVertical, title: 'Align Center X' },
                      { k: 'right', icon: AlignEndVertical, title: 'Align Right' },
                      { k: 'top', icon: AlignStartHorizontal, title: 'Align Top' },
                      { k: 'centerY', icon: AlignCenterHorizontal, title: 'Align Center Y' },
                      { k: 'bottom', icon: AlignEndHorizontal, title: 'Align Bottom' },
                    ] as const
                  ).map((a) => {
                    const Icon = a.icon;
                    return (
                      <button
                        key={a.k}
                        type="button"
                        title={a.title}
                        onClick={() => onAlignEntity(a.k)}
                        className="h-7 rounded-[7px] hover:bg-white text-[#52525B] hover:text-[#18181B] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      </button>
                    );
                  })}
                </div>

                {selectedEntity ? (
                  <>
                    {/* Position X / Y */}
                    <div className="grid grid-cols-[62px_1fr_1fr] items-center gap-2">
                      <span className="text-[12px] text-[#71717A]">Position</span>
                      <div className="h-8 bg-[#F3F4F6] rounded-[8px] px-2 flex items-center gap-1.5">
                        <span className="text-[11px] text-[#9CA3AF]">X</span>
                        <input
                          type="number"
                          step="0.5"
                          value={Number(selectedEntity.x.toFixed(1))}
                          onChange={(e) =>
                            onUpdateEntity(
                              selectedEntity.id,
                              { x: parseFloat(e.target.value) || 0 },
                              true
                            )
                          }
                          className="w-full bg-transparent text-[12px] font-medium text-[#18181B] font-mono-cad outline-none"
                        />
                      </div>
                      <div className="h-8 bg-[#F3F4F6] rounded-[8px] px-2 flex items-center gap-1.5">
                        <span className="text-[11px] text-[#9CA3AF]">Y</span>
                        <input
                          type="number"
                          step="0.5"
                          value={Number(selectedEntity.y.toFixed(1))}
                          onChange={(e) =>
                            onUpdateEntity(
                              selectedEntity.id,
                              { y: parseFloat(e.target.value) || 0 },
                              true
                            )
                          }
                          className="w-full bg-transparent text-[12px] font-medium text-[#18181B] font-mono-cad outline-none"
                        />
                      </div>
                    </div>

                    {/* Size W / H */}
                    <div className="grid grid-cols-[62px_1fr_1fr] items-center gap-2">
                      <span className="text-[12px] text-[#71717A]">Size</span>
                      <div className="h-8 bg-[#F3F4F6] rounded-[8px] px-2 flex items-center gap-1.5">
                        <span className="text-[11px] text-[#9CA3AF]">W</span>
                        <input
                          type="number"
                          step="0.5"
                          value={Number(selectedEntity.width.toFixed(1))}
                          onChange={(e) =>
                            onUpdateEntity(
                              selectedEntity.id,
                              { width: Math.max(0.5, parseFloat(e.target.value) || 1) },
                              true
                            )
                          }
                          className="w-full bg-transparent text-[12px] font-medium text-[#18181B] font-mono-cad outline-none"
                        />
                      </div>
                      <div className="h-8 bg-[#F3F4F6] rounded-[8px] px-2 flex items-center gap-1.5">
                        <span className="text-[11px] text-[#9CA3AF]">H</span>
                        <input
                          type="number"
                          step="0.5"
                          value={Number(selectedEntity.height.toFixed(1))}
                          onChange={(e) =>
                            onUpdateEntity(
                              selectedEntity.id,
                              { height: Math.max(0.5, parseFloat(e.target.value) || 1) },
                              true
                            )
                          }
                          className="w-full bg-transparent text-[12px] font-medium text-[#18181B] font-mono-cad outline-none"
                        />
                      </div>
                    </div>

                    {/* Rotation + Flip */}
                    <div className="grid grid-cols-[62px_1fr_1fr] items-center gap-2">
                      <span className="text-[12px] text-[#71717A]">Rotation</span>
                      <div className="h-8 bg-[#F3F4F6] rounded-[8px] px-2 flex items-center gap-1.5">
                        <RotateCw className="w-3.5 h-3.5 text-[#52525B] shrink-0" />
                        <input
                          type="number"
                          step="15"
                          value={selectedEntity.rotation || 0}
                          onChange={(e) =>
                            onUpdateEntity(
                              selectedEntity.id,
                              { rotation: parseFloat(e.target.value) || 0 },
                              true
                            )
                          }
                          className="w-full bg-transparent text-[12px] font-medium text-[#18181B] font-mono-cad outline-none"
                        />
                        <span className="text-[11px] text-[#9CA3AF]">°</span>
                      </div>
                      <div className="h-8 bg-[#F3F4F6] rounded-[8px] grid grid-cols-2 p-0.5">
                        <button
                          type="button"
                          title="Flip Horizontal"
                          onClick={() =>
                            onUpdateEntity(
                              selectedEntity.id,
                              { flipX: !selectedEntity.flipX },
                              true
                            )
                          }
                          className={`rounded-[6px] flex items-center justify-center cursor-pointer ${
                            selectedEntity.flipX ? 'bg-white text-[#18181B] shadow-sm' : 'text-[#52525B]'
                          }`}
                        >
                          <FlipHorizontal2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Flip Vertical"
                          onClick={() =>
                            onUpdateEntity(
                              selectedEntity.id,
                              { flipY: !selectedEntity.flipY },
                              true
                            )
                          }
                          className={`rounded-[6px] flex items-center justify-center cursor-pointer ${
                            selectedEntity.flipY ? 'bg-white text-[#18181B] shadow-sm' : 'text-[#52525B]'
                          }`}
                        >
                          <FlipVertical2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  /* Overall Project Bounds when no element is selected */
                  <>
                    <div className="grid grid-cols-[62px_1fr_1fr] items-center gap-2">
                      <span className="text-[12px] text-[#71717A]">Envelope</span>
                      <div className="h-8 bg-[#F3F4F6] rounded-[8px] px-2 flex items-center gap-1.5">
                        <span className="text-[11px] text-[#9CA3AF]">W</span>
                        <input
                          type="number"
                          step="1"
                          value={document.overallDims.width}
                          onChange={(e) =>
                            onUpdateOverallDims({
                              width: Math.max(1, parseFloat(e.target.value) || 1),
                            })
                          }
                          className="w-full bg-transparent text-[12px] font-medium text-[#18181B] font-mono-cad outline-none"
                        />
                      </div>
                      <div className="h-8 bg-[#F3F4F6] rounded-[8px] px-2 flex items-center gap-1.5">
                        <span className="text-[11px] text-[#9CA3AF]">D</span>
                        <input
                          type="number"
                          step="1"
                          value={document.overallDims.depth}
                          onChange={(e) =>
                            onUpdateOverallDims({
                              depth: Math.max(1, parseFloat(e.target.value) || 1),
                            })
                          }
                          className="w-full bg-transparent text-[12px] font-medium text-[#18181B] font-mono-cad outline-none"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-[62px_1fr_1fr] items-center gap-2">
                      <span className="text-[12px] text-[#71717A]">Gauge</span>
                      <div className="h-8 bg-[#F3F4F6] rounded-[8px] px-2 flex items-center gap-1.5">
                        <span className="text-[11px] text-[#9CA3AF]">H</span>
                        <input
                          type="number"
                          step="1"
                          value={document.overallDims.height}
                          onChange={(e) =>
                            onUpdateOverallDims({
                              height: Math.max(1, parseFloat(e.target.value) || 1),
                            })
                          }
                          className="w-full bg-transparent text-[12px] font-medium text-[#18181B] font-mono-cad outline-none"
                        />
                      </div>
                      <div className="h-8 bg-[#F3F4F6] rounded-[8px] px-2 flex items-center gap-1.5">
                        <span className="text-[11px] text-[#9CA3AF]">T</span>
                        <input
                          type="number"
                          step="0.5"
                          value={document.overallDims.wallThickness}
                          onChange={(e) =>
                            onUpdateOverallDims({
                              wallThickness: Math.max(0.2, parseFloat(e.target.value) || 1),
                            })
                          }
                          className="w-full bg-transparent text-[12px] font-medium text-[#18181B] font-mono-cad outline-none"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* STYLE SECTION */}
          <div className="p-4">
            <button
              type="button"
              onClick={() => setStyleOpen((v) => !v)}
              className="w-full flex items-center justify-between text-left cursor-pointer"
            >
              <span className="text-[13px] font-semibold text-[#18181B]">Style</span>
              <ChevronDown
                className={`w-4 h-4 text-[#18181B] transition-transform ${
                  styleOpen ? '' : '-rotate-90'
                }`}
              />
            </button>

            {styleOpen && (
              <div className="mt-3 space-y-3">
                {/* Element Card */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[12px] font-medium text-[#18181B]">Element</span>
                    {selectedEntity ? (
                      <button
                        type="button"
                        onClick={() => onDeleteEntity(selectedEntity.id)}
                        title="Delete Element"
                        className="text-[#9CA3AF] hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <MoreHorizontal className="w-4 h-4 text-[#52525B]" />
                    )}
                  </div>
                  <div className="border border-[#ECEEF2] rounded-[10px] p-2 flex items-center gap-2.5">
                    <div className="w-11 h-9 rounded-[7px] border border-[#ECEEF2] bg-[#FAFAFB] flex items-center justify-center shrink-0">
                      <ElementWireframeSvg
                        elementKey={selectedEntity?.componentKey || 'carpet'}
                        className="w-7 h-7"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium text-[#18181B] truncate">
                        {selectedEntity ? selectedEntity.name : document.domain === 'floorplan' ? 'Floorplan Sheet' : 'Enclosure Assembly'}
                      </div>
                      <div className="text-[11px] text-[#71717A] font-mono-cad">
                        {selectedEntity
                          ? `${Math.round(selectedEntity.width)} × ${Math.round(selectedEntity.height)} ${document.unit}`
                          : `${document.overallDims.width} × ${document.overallDims.depth} ${document.unit}`}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Shape / Texture Swatches (exact match to Reference Image 2 & 3) */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[12px] font-medium text-[#18181B]">Shape</span>
                    <div className="flex items-center gap-1.5 text-[#52525B]">
                      <Pencil className="w-3.5 h-3.5" />
                      <MoreHorizontal className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() =>
                        selectedEntity &&
                        onUpdateEntity(selectedEntity.id, { textureId: 'fabric' }, true)
                      }
                      className="w-full border border-[#ECEEF2] hover:border-[#B08B57] rounded-[10px] p-2 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                    >
                      <img
                        src={
                          document.domain === 'enclosure'
                            ? '/src/assets/images/texture_brushed_aluminum_1796732729002.jpg'
                            : '/src/assets/images/texture_fabric_weave_1796732724587.jpg'
                        }
                        alt="Surface texture"
                        referrerPolicy="no-referrer"
                        className="w-12 h-8 rounded-[6px] object-cover shrink-0 border border-black/5"
                      />
                      <div className="min-w-0">
                        <div className="text-[12px] font-medium text-[#18181B] truncate">
                          {document.domain === 'enclosure' ? 'Brushed Aluminum' : 'Fabric Texture'}
                        </div>
                        <div className="text-[11px] text-[#71717A]">Image</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        selectedEntity &&
                        onUpdateEntity(selectedEntity.id, { textureId: undefined }, true)
                      }
                      className="w-full border border-[#ECEEF2] hover:border-[#B08B57] rounded-[10px] p-2 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                    >
                      <div
                        className="w-12 h-8 rounded-[6px] shrink-0 border border-black/5"
                        style={{
                          background:
                            document.domain === 'enclosure'
                              ? 'repeating-linear-gradient(90deg, #E2E8F0, #E2E8F0 4px, #CBD5E1 4px, #CBD5E1 8px)'
                              : 'repeating-linear-gradient(180deg, #93C5FD 0px, #93C5FD 5px, #FCA5A5 5px, #FCA5A5 9px, #FDE68A 9px, #FDE68A 12px)',
                        }}
                      />
                      <div className="min-w-0">
                        <div className="text-[12px] font-medium text-[#18181B] truncate">
                          {document.domain === 'enclosure' ? 'CNC Mill Finish' : 'Fringe Texture'}
                        </div>
                        <div className="text-[11px] text-[#71717A]">Image</div>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* METADATA SECTION */}
          <div className="p-4">
            <button
              type="button"
              onClick={() => setMetaOpen((v) => !v)}
              className="w-full flex items-center justify-between text-left cursor-pointer"
            >
              <span className="text-[13px] font-semibold text-[#18181B]">Metadata</span>
              <ChevronDown
                className={`w-4 h-4 text-[#18181B] transition-transform ${
                  metaOpen ? '' : '-rotate-90'
                }`}
              />
            </button>

            {metaOpen && (
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[12px] font-medium text-[#18181B]">Properties</span>
                  <MoreHorizontal className="w-4 h-4 text-[#52525B]" />
                </div>

                {selectedEntity ? (
                  <>
                    <div className="grid grid-cols-[66px_1fr] items-center gap-2">
                      <span className="text-[12px] text-[#71717A]">Brand</span>
                      <input
                        type="text"
                        value={selectedEntity.metadata?.brand || ''}
                        placeholder="Specify brand"
                        onChange={(e) =>
                          onUpdateEntity(
                            selectedEntity.id,
                            {
                              metadata: {
                                ...selectedEntity.metadata,
                                brand: e.target.value,
                              },
                            },
                            true
                          )
                        }
                        className="h-8 bg-[#F3F4F6] rounded-[8px] px-2.5 text-[12px] font-medium text-[#18181B] outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-[66px_1fr] items-center gap-2">
                      <span className="text-[12px] text-[#71717A]">Category</span>
                      <input
                        type="text"
                        value={selectedEntity.metadata?.category || ''}
                        placeholder="Category"
                        onChange={(e) =>
                          onUpdateEntity(
                            selectedEntity.id,
                            {
                              metadata: {
                                ...selectedEntity.metadata,
                                category: e.target.value,
                              },
                            },
                            true
                          )
                        }
                        className="h-8 bg-[#F3F4F6] rounded-[8px] px-2.5 text-[12px] font-medium text-[#18181B] outline-none"
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid grid-cols-[66px_1fr] items-center gap-2">
                      <span className="text-[12px] text-[#71717A]">Material</span>
                      <input
                        type="text"
                        value={document.overallDims.material}
                        onChange={(e) => onUpdateOverallDims({ material: e.target.value })}
                        className="h-8 bg-[#F3F4F6] rounded-[8px] px-2.5 text-[12px] font-medium text-[#18181B] outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-[66px_1fr] items-center gap-2">
                      <span className="text-[12px] text-[#71717A]">Tolerance</span>
                      <input
                        type="text"
                        value={document.overallDims.tolerance}
                        onChange={(e) => onUpdateOverallDims({ tolerance: e.target.value })}
                        className="h-8 bg-[#F3F4F6] rounded-[8px] px-2.5 text-[12px] font-medium text-[#18181B] font-mono-cad outline-none"
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* AI AGENTIC COPILOT & Q&A VIEW */}
      {mode === 'chat' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#ECEEF2] flex items-center justify-between shrink-0">
            <div>
              <div className="text-[12.5px] font-semibold text-[#18181B]">
                CAD AI Copilot
              </div>
              <div className="text-[10.5px] text-[#71717A]">
                Agentic drawing &amp; Q&amp;A calibration
              </div>
            </div>
            <button
              type="button"
              onClick={() => onModeChange('inspector')}
              className="text-[11px] font-medium text-[#8C6A3B] hover:underline cursor-pointer"
            >
              Inspector
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* Pinned Pending AI Q&A Form */}
            {pendingQuestions.length > 0 && (
              <form
                onSubmit={handleApplyQna}
                className="rounded-[12px] border border-[#D4BA92] bg-[#F7EFE2]/60 p-3 space-y-2.5"
              >
                <div className="text-[11.5px] font-semibold text-[#18181B]">
                  Dimension Clarification ({pendingQuestions.length})
                </div>
                {pendingQuestions.map((q) => (
                  <div key={q.id} className="space-y-1">
                    <label className="block text-[11px] text-[#27272A] leading-snug">
                      {q.question}
                    </label>
                    {q.inputType === 'select' && q.options && q.options.length > 0 ? (
                      <select
                        value={qnaDrafts[q.id] ?? q.suggestedValue ?? q.options[0]}
                        onChange={(e) =>
                          setQnaDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                        className="w-full h-8 px-2 rounded-[7px] bg-white border border-[#D1D5DB] text-[11.5px] outline-none"
                      >
                        {q.options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <input
                          type={q.inputType === 'number' ? 'number' : 'text'}
                          step="any"
                          value={qnaDrafts[q.id] ?? q.suggestedValue ?? ''}
                          onChange={(e) =>
                            setQnaDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          placeholder={q.suggestedValue || 'Enter value'}
                          className="flex-1 h-8 px-2 rounded-[7px] bg-white border border-[#D1D5DB] text-[11.5px] font-mono-cad outline-none focus:border-[#B08B57]"
                        />
                        {q.unit && (
                          <span className="text-[11px] text-[#71717A] font-mono-cad shrink-0">
                            {q.unit}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
                <button
                  type="submit"
                  disabled={applyingQna}
                  className="w-full h-8 rounded-[8px] bg-[#E8D5B7] hover:bg-[#DEC39B] disabled:opacity-50 text-[#2A2118] text-[11.5px] font-semibold cursor-pointer"
                >
                  {applyingQna ? 'Calibrating CAD...' : 'Apply Q&A to Drawing'}
                </button>
              </form>
            )}

            {/* Chat Messages */}
            {messages.length === 0 ? (
              <div className="text-[11.5px] text-[#71717A] bg-[#F9FAFB] border border-[#ECEEF2] rounded-[10px] p-3 leading-relaxed">
                Ask Cadify Copilot to add walls, resize rooms, generate an electronics enclosure from a sketch/photo, place USB-C/RJ45 cutouts, or calibrate dimensions.
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-[10px] p-2.5 text-[11.5px] leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#F3F4F6] text-[#18181B] ml-4'
                      : 'bg-white border border-[#ECEEF2] text-[#27272A] mr-2'
                  }`}
                >
                  {m.attachmentName && (
                    <div className="text-[10.5px] font-medium text-[#8C6A3B] mb-1">
                      Attached: {m.attachmentName}
                    </div>
                  )}
                  <div className="whitespace-pre-wrap">{m.content}</div>
                  {m.toolActions && m.toolActions.length > 0 && (
                    <div className="mt-2 pt-1.5 border-t border-[#ECEEF2] space-y-0.5">
                      {m.toolActions.map((t, idx) => (
                        <div
                          key={idx}
                          className="text-[10.5px] font-mono-cad text-[#8C6A3B]"
                        >
                          · {t.summary}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          {/* Chat Composer */}
          <form
            onSubmit={handleChatSubmit}
            className="p-3 border-t border-[#ECEEF2] space-y-2 shrink-0"
          >
            {chatImage && (
              <div className="flex items-center justify-between px-2.5 py-1 bg-[#F7EFE2] rounded-[7px] text-[11px] text-[#8C6A3B]">
                <span className="truncate">{chatImage.name}</span>
                <button
                  type="button"
                  onClick={() => setChatImage(null)}
                  className="ml-2 font-semibold cursor-pointer"
                >
                  ×
                </button>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                title="Attach sketch or product photo"
                onClick={() => chatImgRef.current?.click()}
                className="w-8 h-8 rounded-[8px] bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#52525B] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
              </button>
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Describe edit or upload sketch..."
                className="flex-1 h-8 px-2.5 rounded-[8px] bg-[#F3F4F6] text-[12px] text-[#18181B] placeholder-[#9CA3AF] outline-none focus:ring-1 focus:ring-[#B08B57]"
              />
              <button
                type="submit"
                disabled={sendingChat || (!chatText.trim() && !chatImage)}
                className="w-8 h-8 rounded-[8px] bg-[#E8D5B7] hover:bg-[#DEC39B] disabled:opacity-50 text-[#2A2118] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              ref={chatImgRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setChatImage(f);
                e.target.value = '';
              }}
            />
          </form>
        </div>
      )}

      {/* SNAPSHOT HISTORY VIEW */}
      {mode === 'history' && (
        <div className="flex-1 flex flex-col overflow-hidden p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-[#18181B]">
              Revision History
            </span>
            <button
              type="button"
              onClick={onCreateSnapshot}
              className="px-2.5 py-1 rounded-[7px] bg-[#E8D5B7] hover:bg-[#DEC39B] text-[#2A2118] text-[11px] font-semibold cursor-pointer"
            >
              Save Snapshot
            </button>
          </div>
          <div className="flex-1 overflow-y-auto space-y-2">
            {snapshots.length === 0 ? (
              <p className="text-[11.5px] text-[#71717A]">
                Snapshots are saved automatically on STEP/DXF imports, AI projections, or manually above.
              </p>
            ) : (
              snapshots.map((s) => (
                <div
                  key={s.id}
                  className="p-2.5 rounded-[10px] border border-[#ECEEF2] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[12px] font-medium text-[#18181B] truncate">
                      {s.label}
                    </div>
                    <div className="text-[10.5px] text-[#71717A]">
                      {new Date(s.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRestoreSnapshot(s.id)}
                    className="px-2 py-1 rounded-[6px] bg-[#F3F4F6] hover:bg-[#F7EFE2] hover:text-[#8C6A3B] text-[11px] font-medium cursor-pointer shrink-0"
                  >
                    Restore
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
