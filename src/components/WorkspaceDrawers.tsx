import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Map as MapIcon,
  Upload,
  X,
} from 'lucide-react';
import {
  downloadExportFile,
  formatIsoDate,
  generateBlueprintMarkdown,
  generateBlueprintPdfBytes,
  generateRoadmapMarkdown,
  generateRoadmapPdfBytes,
  slugifyFilename,
} from '../services/exportEngine';
import { useAppBuilderStore } from '../store/useAppBuilderStore';
import type { ResourceCategory } from '../types/schema';
import { countChecklistVerified } from '../utils/buildingLogic';
import { AccountSyncPanel } from './AccountSyncPanel';
import { FederatedSearchPanel } from './FederatedSearchPanel';
import { GlobalNotesPanel } from './GlobalNotesPanel';
import { LicenseGateCard } from './LicenseGateCard';

interface WorkspaceDrawersProps {
  initialSearchCategory: ResourceCategory | 'all';
  onClearInitialCategory: () => void;
}

export function WorkspaceDrawers({
  initialSearchCategory,
  onClearInitialCategory,
}: WorkspaceDrawersProps) {
  const activeDrawer = useAppBuilderStore((s) => s.activeDrawer);
  const setActiveDrawer = useAppBuilderStore((s) => s.setActiveDrawer);

  // Close drawer on Escape
  useEffect(() => {
    if (activeDrawer === 'none') return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDrawer('none');
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeDrawer, setActiveDrawer]);

  if (activeDrawer === 'none') return null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-stone-950/30"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) setActiveDrawer('none');
      }}
    >
      <aside
        aria-label={`${activeDrawer} panel`}
        className={`flex h-full w-full flex-col border-l border-stone-900/12 bg-[#FAF8F4] shadow-2xl dark:border-white/12 dark:bg-[#1B1F28] ${
          activeDrawer === 'search' ? 'max-w-[520px]' : 'max-w-[460px]'
        }`}
      >
        {activeDrawer === 'search' && (
          <FederatedSearchPanel
            initialCategory={initialSearchCategory}
            onConsumeInitialCategory={onClearInitialCategory}
            onClose={() => setActiveDrawer('none')}
          />
        )}
        {activeDrawer === 'notes' && (
          <GlobalNotesPanel onClose={() => setActiveDrawer('none')} />
        )}
        {activeDrawer === 'bookmarks' && (
          <BookmarksPanel onClose={() => setActiveDrawer('none')} />
        )}
        {activeDrawer === 'account' && (
          <AccountSyncPanel onClose={() => setActiveDrawer('none')} />
        )}
        {activeDrawer === 'backup' && (
          <BackupPanel onClose={() => setActiveDrawer('none')} />
        )}
      </aside>
    </div>
  );
}

// ============================================================================
// SAVED BOOKMARKS + 5-POINT LICENSE GATE + INLINE BOOKMARK NOTES PANEL
// ============================================================================

function BookmarksPanel({ onClose }: { onClose: () => void }) {
  const bookmarks = useAppBuilderStore((s) => s.bookmarks);
  const removeBookmark = useAppBuilderStore((s) => s.removeBookmark);
  const [gateFilter, setGateFilter] = useState<'all' | 'verified' | 'pending'>(
    'all',
  );

  const verifiedTotal = useMemo(
    () =>
      bookmarks.filter((bm) => countChecklistVerified(bm.checklist) === 5)
        .length,
    [bookmarks],
  );

  const visibleBookmarks = useMemo(() => {
    if (gateFilter === 'all') return bookmarks;
    return bookmarks.filter((bm) => {
      const passed = countChecklistVerified(bm.checklist) === 5;
      return gateFilter === 'verified' ? passed : !passed;
    });
  }, [bookmarks, gateFilter]);

  return (
    <>
      <div className="flex items-center justify-between border-b border-stone-900/10 px-5 py-4 dark:border-white/10">
        <div>
          <h2 className="text-base font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
            Bookmarks &amp; License Gate
          </h2>
          <p className="font-mono text-xs tabular-nums text-stone-500 dark:text-stone-400">
            Verified {verifiedTotal} / {bookmarks.length} Commercial-Safe
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Bookmarks"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-900/[0.06] dark:text-stone-400 dark:hover:bg-white/[0.08]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* License Gate Status Filter */}
      <div className="flex gap-1.5 border-b border-stone-900/10 px-5 py-2.5 dark:border-white/10">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'verified', label: 'Commercial-Safe' },
            { id: 'pending', label: 'Needs Checks' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setGateFilter(tab.id)}
            aria-pressed={gateFilter === tab.id}
            className={`min-h-[34px] rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              gateFilter === tab.id
                ? 'bg-[#1C1B18] text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]'
                : 'text-stone-600 hover:bg-stone-900/[0.05] dark:text-stone-400 dark:hover:bg-white/[0.06]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-4">
        {visibleBookmarks.length === 0 ? (
          <p className="py-8 text-center text-xs text-stone-500 dark:text-stone-400">
            {bookmarks.length === 0
              ? 'No saved bookmarks yet. Bookmark or attach assets from Federated Search.'
              : 'No bookmarks match this License Gate filter.'}
          </p>
        ) : (
          <div className="space-y-3">
            {visibleBookmarks.map((bm) => (
              <LicenseGateCard
                key={bm.id}
                bookmark={bm}
                onDelete={() => void removeBookmark(bm.id)}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}

// ============================================================================
// OFFLINE EXPORTS (PDF + MARKDOWN) & WORKSPACE JSON BACKUP PANEL (SECTION 5)
// ============================================================================

function BackupPanel({ onClose }: { onClose: () => void }) {
  const buildings = useAppBuilderStore((s) => s.buildings);
  const bookmarks = useAppBuilderStore((s) => s.bookmarks);
  const notes = useAppBuilderStore((s) => s.notes);
  const selectedBuildingId = useAppBuilderStore((s) => s.selectedBuildingId);
  const buildBackupPayload = useAppBuilderStore((s) => s.buildBackupPayload);
  const importBackupJson = useAppBuilderStore((s) => s.importBackupJson);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [exportBuildingId, setExportBuildingId] = useState<string>(
    selectedBuildingId ?? buildings[0]?.id ?? '',
  );
  const [status, setStatus] = useState<{
    kind: 'idle' | 'success' | 'error';
    message: string;
  }>({ kind: 'idle', message: '' });

  const targetBuilding =
    buildings.find((b) => b.id === exportBuildingId) ?? buildings[0] ?? null;

  const handleExportJson = () => {
    const payload = buildBackupPayload();
    const filename = `app-builder-backup-${formatIsoDate()}.json`;
    downloadExportFile(
      JSON.stringify(payload, null, 2),
      filename,
      'application/json',
    );
    setStatus({
      kind: 'success',
      message: `Exported ${payload.buildings.length} buildings, ${payload.bookmarks.length} bookmarks, ${payload.notes.length} notes.`,
    });
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = await importBackupJson(text);
    if (res.ok) {
      setStatus({
        kind: 'success',
        message: `Restored ${res.counts.buildings} buildings, ${res.counts.bookmarks} bookmarks, ${res.counts.notes} notes.`,
      });
    } else {
      setStatus({ kind: 'error', message: res.error });
    }
    e.target.value = '';
  };

  const handleBuildingDocExport = (
    kind: 'blueprint' | 'roadmap',
    format: 'pdf' | 'md',
  ) => {
    if (!targetBuilding) return;
    const slug = slugifyFilename(targetBuilding.name);
    const dateStamp = formatIsoDate();

    if (kind === 'blueprint' && format === 'pdf') {
      const bytes = generateBlueprintPdfBytes(targetBuilding, bookmarks, notes);
      downloadExportFile(
        bytes,
        `${slug}-blueprint-${dateStamp}.pdf`,
        'application/pdf',
      );
      setStatus({
        kind: 'success',
        message: `Exported Complete Blueprint PDF for ${targetBuilding.name}.`,
      });
    } else if (kind === 'blueprint' && format === 'md') {
      const md = generateBlueprintMarkdown(targetBuilding, bookmarks, notes);
      downloadExportFile(
        md,
        `${slug}-blueprint-${dateStamp}.md`,
        'text/markdown;charset=utf-8',
      );
      setStatus({
        kind: 'success',
        message: `Exported Complete Blueprint Markdown for ${targetBuilding.name}.`,
      });
    } else if (kind === 'roadmap' && format === 'pdf') {
      const bytes = generateRoadmapPdfBytes(targetBuilding, bookmarks, notes);
      downloadExportFile(
        bytes,
        `${slug}-roadmap-${dateStamp}.pdf`,
        'application/pdf',
      );
      setStatus({
        kind: 'success',
        message: `Exported App Roadmap PDF for ${targetBuilding.name}.`,
      });
    } else {
      const md = generateRoadmapMarkdown(targetBuilding, bookmarks, notes);
      downloadExportFile(
        md,
        `${slug}-roadmap-${dateStamp}.md`,
        'text/markdown;charset=utf-8',
      );
      setStatus({
        kind: 'success',
        message: `Exported App Roadmap Markdown for ${targetBuilding.name}.`,
      });
    }
  };

  return (
    <>
      <div className="flex items-center justify-between border-b border-stone-900/10 px-5 py-4 dark:border-white/10">
        <div>
          <h2 className="text-base font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
            Offline Exports &amp; Backup
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            100% offline PDF, Markdown, and Zod-validated JSON backups.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Backup"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-900/[0.06] dark:text-stone-400 dark:hover:bg-white/[0.08]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-5">
        {/* Dual Offline Building Document Exports (Section 5.1 & 5.2) */}
        {targetBuilding && (
          <div className="space-y-3 rounded-xl border border-stone-900/12 bg-white p-4 dark:border-white/12 dark:bg-[#14171E]">
            <div>
              <label
                htmlFor="export-building-select"
                className="block text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400"
              >
                Building Document Exports
              </label>
              <select
                id="export-building-select"
                value={targetBuilding.id}
                onChange={(e) => setExportBuildingId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-stone-900/15 bg-[#FAF8F4] px-3 py-2 text-xs font-semibold text-[#1C1B18] focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB]"
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 border-t border-stone-900/10 pt-3 dark:border-white/10">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1B18] dark:text-[#F2F0EB]">
                <FileText className="h-3.5 w-3.5" />
                <span>Complete App Blueprint + _LICENSES</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleBuildingDocExport('blueprint', 'pdf')}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#1C1B18] px-3 text-xs font-semibold text-[#F4F1EA] hover:bg-stone-800 dark:bg-[#F2F0EB] dark:text-[#161920]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Blueprint .pdf</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBuildingDocExport('blueprint', 'md')}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-stone-900/15 bg-[#FAF8F4] px-3 text-xs font-semibold text-[#1C1B18] hover:bg-stone-900/[0.05] dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Blueprint .md</span>
                </button>
              </div>
            </div>

            <div className="space-y-2 border-t border-stone-900/10 pt-3 dark:border-white/10">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1B18] dark:text-[#F2F0EB]">
                <MapIcon className="h-3.5 w-3.5 text-amber-600" />
                <span>App Roadmap (Done vs. To-Do + Atlas Links)</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleBuildingDocExport('roadmap', 'pdf')}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Roadmap .pdf</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBuildingDocExport('roadmap', 'md')}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-stone-900/15 bg-[#FAF8F4] px-3 text-xs font-semibold text-[#1C1B18] hover:bg-stone-900/[0.05] dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB]"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Roadmap .md</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Full Workspace JSON Backup & Restore (Section 5.3) */}
        <div className="space-y-3 rounded-xl border border-stone-900/12 bg-white p-4 dark:border-white/12 dark:bg-[#14171E]">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wide text-stone-500 dark:text-stone-400">
              Full Workspace Backup (.json)
            </h3>
            <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
              Transfer or restore all Buildings, Bookmarks, and Notes offline.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportJson}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1C1B18] px-4 text-xs font-semibold text-[#F4F1EA] transition-colors hover:bg-stone-800 dark:bg-[#F2F0EB] dark:text-[#161920] dark:hover:bg-white"
          >
            <Download className="h-4 w-4" />
            <span>Export Backup (.json)</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFileSelected(e)}
            className="hidden"
            aria-label="Choose JSON backup file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-stone-900/15 bg-[#FAF8F4] px-4 text-xs font-semibold text-[#1C1B18] transition-colors hover:bg-stone-900/[0.04] dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB] dark:hover:bg-white/[0.06]"
          >
            <Upload className="h-4 w-4" />
            <span>Import Backup (.json)</span>
          </button>
        </div>

        {status.kind !== 'idle' && (
          <div
            role="status"
            className={`rounded-xl px-3.5 py-2.5 text-xs font-medium ${
              status.kind === 'success'
                ? 'bg-emerald-600/12 text-emerald-800 dark:text-emerald-300'
                : 'bg-rose-600/12 text-rose-700 dark:text-rose-300'
            }`}
          >
            {status.message}
          </div>
        )}
      </div>
    </>
  );
}
