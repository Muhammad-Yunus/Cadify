import React, { useState } from 'react';
import { FolderPlus, Trash2, X } from 'lucide-react';
import type { CadProjectRecord, ProjectDomain } from '../types/cad.ts';

interface ProjectModalProps {
  projects: CadProjectRecord[];
  activeProjectId: number;
  onSelectProject: (id: number) => void;
  onCreateProject: (params: {
    name: string;
    domain: ProjectDomain;
    template: 'blank' | 'starter';
  }) => Promise<void>;
  onDeleteProject: (id: number) => Promise<void>;
  onClose: () => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  projects,
  activeProjectId,
  onSelectProject,
  onCreateProject,
  onDeleteProject,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [domain, setDomain] = useState<ProjectDomain>('enclosure');
  const [template, setTemplate] = useState<'starter' | 'blank'>('starter');
  const [creating, setCreating] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setCreating(true);
    try {
      await onCreateProject({ name: name.trim(), domain, template });
      setName('');
      onClose();
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/25 flex items-center justify-center p-4">
      <div className="w-full max-w-[480px] bg-white rounded-[16px] shadow-xl border border-[#ECEEF2] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ECEEF2] flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[#18181B]">
              CAD Projects
            </h2>
            <p className="text-[11.5px] text-[#71717A]">
              Switch workspace or create a new floorplan / electronics enclosure.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-[8px] hover:bg-[#F3F4F6] flex items-center justify-center text-[#52525B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Existing Projects */}
          <div className="space-y-1.5 max-h-[190px] overflow-y-auto">
            {projects.map((p) => (
              <div
                key={p.id}
                className={`px-3 py-2.5 rounded-[10px] border flex items-center justify-between ${
                  p.id === activeProjectId
                    ? 'border-[#B08B57] bg-[#F7EFE2]/60'
                    : 'border-[#ECEEF2] hover:bg-[#F9FAFB]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectProject(p.id);
                    onClose();
                  }}
                  className="flex-1 text-left cursor-pointer min-w-0"
                >
                  <div className="text-[13px] font-medium text-[#18181B] truncate">
                    {p.name}
                  </div>
                  <div className="text-[11px] text-[#71717A]">
                    {p.domain === 'floorplan' ? 'Architectural Floorplan' : 'Electronics Enclosure'} · {p.unit}
                  </div>
                </button>
                {projects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => void onDeleteProject(p.id)}
                    title="Delete project"
                    className="p-1.5 text-[#9CA3AF] hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Create New Project */}
          <form
            onSubmit={handleCreate}
            className="pt-4 border-t border-[#ECEEF2] space-y-3"
          >
            <div className="text-[12.5px] font-semibold text-[#18181B]">
              Create New CAD Project
            </div>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Studio Apartment or ESP32 CNC Case"
              className="w-full h-9 px-3 rounded-[9px] bg-[#F3F4F6] text-[12.5px] text-[#18181B] placeholder-[#9CA3AF] outline-none focus:ring-1 focus:ring-[#B08B57]"
            />

            <div className="grid grid-cols-2 gap-2">
              <div className="grid grid-cols-2 bg-[#F3F4F6] p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => setDomain('floorplan')}
                  className={`py-1 text-[11px] font-medium rounded-full cursor-pointer ${
                    domain === 'floorplan' ? 'bg-white text-[#18181B] shadow-sm' : 'text-[#71717A]'
                  }`}
                >
                  Floorplan
                </button>
                <button
                  type="button"
                  onClick={() => setDomain('enclosure')}
                  className={`py-1 text-[11px] font-medium rounded-full cursor-pointer ${
                    domain === 'enclosure' ? 'bg-white text-[#18181B] shadow-sm' : 'text-[#71717A]'
                  }`}
                >
                  Enclosure
                </button>
              </div>

              <div className="grid grid-cols-2 bg-[#F3F4F6] p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => setTemplate('starter')}
                  className={`py-1 text-[11px] font-medium rounded-full cursor-pointer ${
                    template === 'starter' ? 'bg-white text-[#18181B] shadow-sm' : 'text-[#71717A]'
                  }`}
                >
                  Starter
                </button>
                <button
                  type="button"
                  onClick={() => setTemplate('blank')}
                  className={`py-1 text-[11px] font-medium rounded-full cursor-pointer ${
                    template === 'blank' ? 'bg-white text-[#18181B] shadow-sm' : 'text-[#71717A]'
                  }`}
                >
                  Blank
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={creating || !name.trim()}
              className="w-full h-9 rounded-[9px] bg-[#E8D5B7] hover:bg-[#DEC39B] disabled:opacity-50 text-[#2A2118] text-[12.5px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
              <span>{creating ? 'Creating...' : 'Create Project'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
