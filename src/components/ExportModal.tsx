import React, { useState } from 'react';
import { Download, FileCode2, FileImage, X } from 'lucide-react';
import { exportToSvg } from '../lib/cad/exporters.ts';
import type { CadDocument, ProjectFileRecord } from '../types/cad.ts';

interface ExportModalProps {
  projectId: number;
  projectName: string;
  document: CadDocument;
  files: ProjectFileRecord[];
  authToken: string | null;
  onClose: () => void;
  onExportSuccess: (file: ProjectFileRecord) => void;
  onDownloadFile: (fileId: number, fileName: string) => void;
}

async function rasterizeSvgToPngDataUrl(svgString: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = window.document.createElement('canvas');
      canvas.width = 1600;
      canvas.height = 1100;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas 2D context unavailable'));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to render SVG to PNG'));
    };
    img.src = url;
  });
}

export const ExportModal: React.FC<ExportModalProps> = ({
  projectId,
  projectName,
  document,
  files,
  authToken,
  onClose,
  onExportSuccess,
  onDownloadFile,
}) => {
  const [exporting, setExporting] = useState<string | null>(null);
  const [blueprintStyle, setBlueprintStyle] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExport = async (format: 'dxf' | 'step' | 'svg' | 'png') => {
    setError(null);
    setExporting(format);
    try {
      let pngDataUrl: string | undefined;
      if (format === 'png') {
        const svgStr = exportToSvg(document, projectName, { blueprint: blueprintStyle });
        pngDataUrl = await rasterizeSvgToPngDataUrl(svgStr);
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (authToken) headers.Authorization = `Bearer ${authToken}`;

      const res = await fetch(`/api/projects/${projectId}/export`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          format,
          blueprint: blueprintStyle,
          document,
          pngDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Export failed');
        return;
      }

      onExportSuccess(data.file);
      onDownloadFile(data.file.id, data.file.fileName);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Export error');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/25 flex items-center justify-center p-4">
      <div className="w-full max-w-[480px] bg-white rounded-[16px] shadow-xl border border-[#ECEEF2] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ECEEF2] flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[#18181B]">
              Export CAD &amp; Technical Image
            </h2>
            <p className="text-[11.5px] text-[#71717A]">
              All generated files are archived to RustFS and ready for download.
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

        <div className="p-5 space-y-4">
          {/* Standard CAD Formats */}
          <div>
            <div className="text-[12px] font-semibold text-[#18181B] mb-2">
              Standard CAD Exchange Formats
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport('dxf')}
                className="p-3 rounded-[12px] border border-[#ECEEF2] hover:border-[#B08B57] text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[13px] font-semibold text-[#18181B]">
                    AutoCAD DXF
                  </span>
                  <FileCode2 className="w-4 h-4 text-[#B08B57]" />
                </div>
                <p className="text-[11px] text-[#71717A]">
                  {exporting === 'dxf' ? 'Generating DXF...' : '2D layers, polylines & dimensions'}
                </p>
              </button>

              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport('step')}
                className="p-3 rounded-[12px] border border-[#ECEEF2] hover:border-[#B08B57] text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[13px] font-semibold text-[#18181B]">
                    ISO STEP (.step)
                  </span>
                  <FileCode2 className="w-4 h-4 text-[#B08B57]" />
                </div>
                <p className="text-[11px] text-[#71717A]">
                  {exporting === 'step' ? 'Generating STEP...' : 'AP214 geometry for Fusion/FreeCAD'}
                </p>
              </button>
            </div>
          </div>

          {/* Image / Drawing Formats */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-semibold text-[#18181B]">
                Vector &amp; Raster Drawing Export
              </span>
              <label className="flex items-center gap-1.5 text-[11.5px] text-[#52525B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={blueprintStyle}
                  onChange={(e) => setBlueprintStyle(e.target.checked)}
                  className="accent-[#B08B57]"
                />
                <span>Blueprint Theme</span>
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport('svg')}
                className="p-3 rounded-[12px] border border-[#ECEEF2] hover:border-[#B08B57] text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[13px] font-semibold text-[#18181B]">
                    Vector SVG
                  </span>
                  <FileImage className="w-4 h-4 text-[#B08B57]" />
                </div>
                <p className="text-[11px] text-[#71717A]">
                  {exporting === 'svg' ? 'Exporting SVG...' : 'Scalable crisp vector sheet'}
                </p>
              </button>

              <button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => handleExport('png')}
                className="p-3 rounded-[12px] border border-[#ECEEF2] hover:border-[#B08B57] text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[13px] font-semibold text-[#18181B]">
                    High-Res PNG
                  </span>
                  <FileImage className="w-4 h-4 text-[#B08B57]" />
                </div>
                <p className="text-[11px] text-[#71717A]">
                  {exporting === 'png' ? 'Rendering PNG...' : '1600×1100 technical image'}
                </p>
              </button>
            </div>
          </div>

          {error && (
            <div className="text-[12px] text-red-700 bg-red-50 border border-red-200 rounded-[8px] px-3 py-2">
              {error}
            </div>
          )}

          {/* RustFS Archived Exports */}
          <div>
            <div className="text-[12px] font-semibold text-[#18181B] mb-2">
              RustFS File History ({files.length})
            </div>
            <div className="max-h-[140px] overflow-y-auto space-y-1.5">
              {files.map((f) => (
                <div
                  key={f.id}
                  className="px-3 py-2 rounded-[8px] border border-[#ECEEF2] flex items-center justify-between text-[11.5px]"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-medium text-[#18181B] truncate">{f.fileName}</div>
                    <div className="text-[10.5px] text-[#71717A] tabular-nums">
                      {(f.sizeBytes / 1024).toFixed(1)} KB · {f.storageBackend}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDownloadFile(f.id, f.fileName)}
                    className="px-2.5 py-1 rounded-[6px] bg-[#F3F4F6] hover:bg-[#F7EFE2] hover:text-[#8C6A3B] font-medium flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
