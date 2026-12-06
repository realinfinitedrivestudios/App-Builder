import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Box,
  Check,
  CheckCircle2,
  Circle,
  Download,
  FileText,
  GripVertical,
  Map as MapIcon,
  MoreVertical,
  Paperclip,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import {
  CATEGORY_META_MAP,
  GENRE_TEMPLATE_MAP,
  RESOURCE_CATEGORIES,
} from '../data/resourceAtlas';
import {
  compileBlueprintData,
  compileRoadmapData,
  downloadExportFile,
  formatIsoDate,
  generateBlueprintMarkdown,
  generateBlueprintPdfBytes,
  generateRoadmapMarkdown,
  generateRoadmapPdfBytes,
  slugifyFilename,
} from '../services/exportEngine';
import { useAppBuilderStore } from '../store/useAppBuilderStore';
import type {
  ArchitectureStyle,
  ProjectBuilding,
  ResourceCategory,
} from '../types/schema';
import { calculateBuildingProgress } from '../utils/buildingLogic';
import { InlineNotesList } from './InlineNotesList';
import { LicenseGateCard } from './LicenseGateCard';

interface BuildingInspectorProps {
  building: ProjectBuilding;
  onSearchCategory: (category: ResourceCategory) => void;
}

const STYLE_OPTIONS: { value: ArchitectureStyle; label: string }[] = [
  { value: 'foundation', label: 'Foundation' },
  { value: 'glass-floor', label: 'Glass Floor' },
  { value: 'studio-room', label: 'Studio Room' },
  { value: 'data-tower', label: 'Data Tower' },
  { value: 'spire', label: 'Spire' },
  { value: 'rooftop', label: 'Rooftop' },
];

export function BuildingInspector({
  building,
  onSearchCategory,
}: BuildingInspectorProps) {
  const selectBuilding = useAppBuilderStore((s) => s.selectBuilding);
  const selectedModuleId = useAppBuilderStore((s) => s.selectedModuleId);
  const selectModule = useAppBuilderStore((s) => s.selectModule);
  const toggleModuleCompleted = useAppBuilderStore(
    (s) => s.toggleModuleCompleted,
  );
  const toggleModuleTask = useAppBuilderStore((s) => s.toggleModuleTask);
  const addFloorToBuilding = useAppBuilderStore((s) => s.addFloorToBuilding);
  const reorderFloorsInBuilding = useAppBuilderStore(
    (s) => s.reorderFloorsInBuilding,
  );
  const updateModuleCustomModelUrl = useAppBuilderStore(
    (s) => s.updateModuleCustomModelUrl,
  );
  const openRadialMenu = useAppBuilderStore((s) => s.openRadialMenu);
  const setSearchTargetModule = useAppBuilderStore(
    (s) => s.setSearchTargetModule,
  );
  const detachBookmarkFromModule = useAppBuilderStore(
    (s) => s.detachBookmarkFromModule,
  );
  const deleteBuilding = useAppBuilderStore((s) => s.deleteBuilding);
  const bookmarks = useAppBuilderStore((s) => s.bookmarks);
  const notes = useAppBuilderStore((s) => s.notes);

  const [inspectorTab, setInspectorTab] = useState<'floors' | 'notes' | 'export'>(
    'floors',
  );
  const [expandedFloorNotesId, setExpandedFloorNotesId] = useState<string | null>(
    null,
  );
  const [exportStatus, setExportStatus] = useState<string>('');
  const [addingFloor, setAddingFloor] = useState(false);
  const [floorName, setFloorName] = useState('');
  const [floorCategory, setFloorCategory] =
    useState<ResourceCategory>('blueprint');
  const [floorStyle, setFloorStyle] =
    useState<ArchitectureStyle>('glass-floor');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draggedFloorId, setDraggedFloorId] = useState<string | null>(null);
  const [editingGlbId, setEditingGlbId] = useState<string | null>(null);
  const [glbDraftUrl, setGlbDraftUrl] = useState('');

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    setExportStatus('');
  }, [building.id]);

  useEffect(() => {
    if (!selectedModuleId) return;
    const node = cardRefs.current[selectedModuleId];
    if (node) {
      node.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [selectedModuleId]);

  const progress = calculateBuildingProgress(building);
  const genreInfo = GENRE_TEMPLATE_MAP[building.genre];

  const moduleNotesByModId = useMemo(() => {
    const map = new Map<string, typeof notes>();
    for (const n of notes) {
      if (n.scope === 'module' && n.targetId) {
        const list = map.get(n.targetId) ?? [];
        list.push(n);
        map.set(n.targetId, list);
      }
    }
    return map;
  }, [notes]);

  const buildingScopedAndFloorNotes = useMemo(() => {
    const modLookup = new Map(building.modules.map((m) => [m.id, m]));
    const matched = notes.filter(
      (n) =>
        (n.scope === 'building' && n.targetId === building.id) ||
        (n.scope === 'module' && n.targetId && modLookup.has(n.targetId)),
    );
    const contextMap = new Map<string, string>();
    for (const n of matched) {
      if (n.scope === 'building') {
        contextMap.set(n.id, 'Building');
      } else if (n.scope === 'module' && n.targetId) {
        const mod = modLookup.get(n.targetId);
        if (mod) contextMap.set(n.id, `F${mod.floorIndex + 1} ${mod.name}`);
      }
    }
    return { matched, contextMap };
  }, [notes, building]);

  const blueprintSummary = useMemo(
    () => compileBlueprintData(building, bookmarks, notes),
    [building, bookmarks, notes],
  );
  const roadmapSummary = useMemo(
    () => compileRoadmapData(building, bookmarks, notes),
    [building, bookmarks, notes],
  );

  const handleRunExport = (
    kind: 'blueprint' | 'roadmap',
    format: 'pdf' | 'md',
  ) => {
    const slug = slugifyFilename(building.name);
    const dateStamp = formatIsoDate();
    if (kind === 'blueprint' && format === 'pdf') {
      const bytes = generateBlueprintPdfBytes(building, bookmarks, notes);
      downloadExportFile(
        bytes,
        `${slug}-blueprint-${dateStamp}.pdf`,
        'application/pdf',
      );
      setExportStatus(`Downloaded ${slug}-blueprint-${dateStamp}.pdf`);
    } else if (kind === 'blueprint' && format === 'md') {
      const md = generateBlueprintMarkdown(building, bookmarks, notes);
      downloadExportFile(
        md,
        `${slug}-blueprint-${dateStamp}.md`,
        'text/markdown;charset=utf-8',
      );
      setExportStatus(`Downloaded ${slug}-blueprint-${dateStamp}.md`);
    } else if (kind === 'roadmap' && format === 'pdf') {
      const bytes = generateRoadmapPdfBytes(building, bookmarks, notes);
      downloadExportFile(
        bytes,
        `${slug}-roadmap-${dateStamp}.pdf`,
        'application/pdf',
      );
      setExportStatus(`Downloaded ${slug}-roadmap-${dateStamp}.pdf`);
    } else {
      const md = generateRoadmapMarkdown(building, bookmarks, notes);
      downloadExportFile(
        md,
        `${slug}-roadmap-${dateStamp}.md`,
        'text/markdown;charset=utf-8',
      );
      setExportStatus(`Downloaded ${slug}-roadmap-${dateStamp}.md`);
    }
  };

  const bookmarkMap = useMemo(
    () => new Map(bookmarks.map((bm) => [bm.id, bm])),
    [bookmarks],
  );

  // Descending order for architectural elevation (top floor at top of list)
  const orderedDescending = useMemo(
    () => [...building.modules].sort((a, b) => b.floorIndex - a.floorIndex),
    [building.modules],
  );

  // Move floor up/down in architectural elevation (direction: +1 = higher floorIndex, -1 = lower)
  const handleStepReorder = (moduleId: string, direction: 1 | -1) => {
    const ascending = [...building.modules].sort(
      (a, b) => a.floorIndex - b.floorIndex,
    );
    const idx = ascending.findIndex((m) => m.id === moduleId);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= ascending.length) return;
    void reorderFloorsInBuilding(building.id, idx, swapIdx);
  };

  const handleDropReorder = (targetModuleId: string) => {
    if (!draggedFloorId || draggedFloorId === targetModuleId) {
      setDraggedFloorId(null);
      return;
    }
    const ascending = [...building.modules].sort(
      (a, b) => a.floorIndex - b.floorIndex,
    );
    const fromIdx = ascending.findIndex((m) => m.id === draggedFloorId);
    const toIdx = ascending.findIndex((m) => m.id === targetModuleId);
    if (fromIdx >= 0 && toIdx >= 0) {
      void reorderFloorsInBuilding(building.id, fromIdx, toIdx);
    }
    setDraggedFloorId(null);
  };

  const handleAddFloor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!floorName.trim()) return;
    await addFloorToBuilding(building.id, {
      name: floorName.trim(),
      category: floorCategory,
      architectureStyle: floorStyle,
    });
    setFloorName('');
    setAddingFloor(false);
  };

  const handleOpenGlbEditor = (modId: string, currentUrl?: string) => {
    if (editingGlbId === modId) {
      setEditingGlbId(null);
      return;
    }
    setEditingGlbId(modId);
    setGlbDraftUrl(currentUrl ?? '');
  };

  const handleSaveGlbUrl = async (e: React.FormEvent, modId: string) => {
    e.preventDefault();
    await updateModuleCustomModelUrl(
      building.id,
      modId,
      glbDraftUrl.trim() || undefined,
    );
    setEditingGlbId(null);
  };

  return (
    <aside
      aria-label={`${building.name} inspector`}
      className="fixed right-3 top-20 bottom-20 z-20 flex w-[calc(100vw-1.5rem)] max-w-[400px] flex-col overflow-hidden rounded-2xl border border-stone-900/12 bg-[#FAF8F4]/96 shadow-[0_20px_50px_rgba(28,27,24,0.16)] dark:border-white/12 dark:bg-[#1E222B]/96 dark:shadow-[0_20px_50px_rgba(0,0,0,0.48)] sm:right-5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-stone-900/10 px-5 py-4 dark:border-white/10">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
            <span>{genreInfo.shortLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{building.platform}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {progress.completed}/{progress.total} floors
            </span>
          </div>
          <h2 className="mt-1 truncate text-lg font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
            {building.name}
          </h2>
          {building.concept && (
            <p className="mt-1 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
              {building.concept}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => selectBuilding(null)}
          aria-label="Close inspector"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-900/[0.06] hover:text-[#1C1B18] dark:text-stone-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Progress Strip */}
      <div className="border-b border-stone-900/10 px-5 py-3 dark:border-white/10">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-stone-700 dark:text-stone-300">
            Build progress
          </span>
          <span className="font-mono font-semibold tabular-nums text-[#1C1B18] dark:text-[#F2F0EB]">
            {progress.percent}%
          </span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-900/10 dark:bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progress.percent}%`,
              backgroundColor: building.accentColor,
            }}
          />
        </div>
      </div>

      {/* Inspector Mode Tabs: Floors | Notes | Export */}
      <div
        role="tablist"
        aria-label="Building inspector tabs"
        className="grid grid-cols-3 gap-1 border-b border-stone-900/10 px-4 py-2 dark:border-white/10"
      >
        {(
          [
            { id: 'floors', label: `Floors (${building.modules.length})` },
            {
              id: 'notes',
              label: `Notes (${buildingScopedAndFloorNotes.matched.length})`,
            },
            { id: 'export', label: 'Export' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={inspectorTab === tab.id}
            onClick={() => setInspectorTab(tab.id)}
            className={`min-h-[34px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              inspectorTab === tab.id
                ? 'bg-[#1C1B18] text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]'
                : 'text-stone-600 hover:bg-stone-900/[0.06] dark:text-stone-300 dark:hover:bg-white/[0.08]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Body */}
      {inspectorTab === 'floors' && (
        <div className="flex-1 overflow-y-auto px-4 py-3">
          <div className="space-y-2">
            {orderedDescending.map((mod, descIdx) => {
              const cat = CATEGORY_META_MAP[mod.category];
              const isSelected = selectedModuleId === mod.id;
              const modNotes = moduleNotesByModId.get(mod.id) ?? [];
              const noteCount = modNotes.length;
              const isNotesExpanded = expandedFloorNotesId === mod.id;
              const isTop = descIdx === 0;
              const isBottom = descIdx === orderedDescending.length - 1;

            return (
              <div
                key={mod.id}
                ref={(el) => {
                  cardRefs.current[mod.id] = el;
                }}
                draggable
                onDragStart={() => setDraggedFloorId(mod.id)}
                onDragOver={(e) => {
                  e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropReorder(mod.id);
                }}
                onDragEnd={() => setDraggedFloorId(null)}
                onClick={() => selectModule(mod.id)}
                className={`rounded-xl border p-3 transition-colors ${
                  isSelected
                    ? 'border-amber-600/60 bg-amber-500/[0.06] ring-1 ring-amber-600/30 dark:border-amber-400/60 dark:bg-amber-400/[0.08]'
                    : mod.completed
                      ? 'border-stone-900/12 bg-stone-900/[0.025] dark:border-white/12 dark:bg-white/[0.04]'
                      : 'border-dashed border-stone-900/15 bg-transparent dark:border-white/15'
                } ${draggedFloorId === mod.id ? 'opacity-50' : ''}`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span
                      className="hidden cursor-grab text-stone-400 sm:inline-flex"
                      title="Drag to reorder floor"
                      aria-hidden="true"
                    >
                      <GripVertical className="h-3.5 w-3.5" />
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleModuleCompleted(building.id, mod.id);
                      }}
                      aria-label={`Toggle ${mod.name} completion`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-stone-900/[0.05] dark:hover:bg-white/[0.06]"
                    >
                      {mod.completed ? (
                        <CheckCircle2
                          className="h-5 w-5"
                          style={{ color: building.accentColor }}
                        />
                      ) : (
                        <Circle className="h-5 w-5 text-stone-400 dark:text-stone-500" />
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-[#1C1B18] dark:text-[#F2F0EB]">
                          {mod.name}
                        </span>
                        {noteCount > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedFloorNotesId((prev) =>
                                prev === mod.id ? null : mod.id,
                              );
                            }}
                            title={`${noteCount} attached note${noteCount === 1 ? '' : 's'} — click to view`}
                            className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800 hover:bg-amber-500/25 dark:text-amber-300"
                          >
                            <StickyNote className="h-2.5 w-2.5" />
                            {noteCount}
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 truncate text-[11px] whitespace-nowrap text-stone-500 dark:text-stone-400">
                        <span className="font-mono tabular-nums">
                          F{mod.floorIndex + 1}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{cat.shortLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{mod.completed ? 'Solid' : 'Silhouette'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStepReorder(mod.id, 1);
                      }}
                      disabled={isTop}
                      aria-label={`Move ${mod.name} up`}
                      title="Move floor up"
                      className="flex h-7 w-6 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-900/[0.06] hover:text-[#1C1B18] disabled:opacity-25 dark:hover:bg-white/[0.08] dark:hover:text-white"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStepReorder(mod.id, -1);
                      }}
                      disabled={isBottom}
                      aria-label={`Move ${mod.name} down`}
                      title="Move floor down"
                      className="flex h-7 w-6 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-900/[0.06] hover:text-[#1C1B18] disabled:opacity-25 dark:hover:bg-white/[0.08] dark:hover:text-white"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenGlbEditor(mod.id, mod.customModelUrl);
                      }}
                      aria-label={`Custom 3D model for ${mod.name}`}
                      title="Custom .glb model override"
                      className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                        mod.customModelUrl || editingGlbId === mod.id
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'text-stone-400 hover:bg-stone-900/[0.06] hover:text-[#1C1B18] dark:hover:bg-white/[0.08] dark:hover:text-white'
                      }`}
                    >
                      <Box className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedFloorNotesId((prev) =>
                          prev === mod.id ? null : mod.id,
                        );
                      }}
                      aria-expanded={isNotesExpanded}
                      aria-label={`Notes for ${mod.name}`}
                      title="Inline floor notes"
                      className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                        isNotesExpanded || noteCount > 0
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'text-stone-400 hover:bg-stone-900/[0.06] hover:text-[#1C1B18] dark:hover:bg-white/[0.08] dark:hover:text-white'
                      }`}
                    >
                      <StickyNote className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSearchTargetModule({
                          buildingId: building.id,
                          moduleId: mod.id,
                        });
                        onSearchCategory(mod.category);
                      }}
                      aria-label={`Find assets for ${mod.name}`}
                      title="Find & attach assets"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-900/[0.06] hover:text-[#1C1B18] dark:text-stone-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
                    >
                      <Search className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const rect = e.currentTarget.getBoundingClientRect();
                        openRadialMenu({
                          buildingId: building.id,
                          moduleId: mod.id,
                          x: rect.left - 80,
                          y: rect.top + rect.height / 2,
                        });
                      }}
                      aria-label={`Quick actions for ${mod.name}`}
                      title="Quick actions"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-900/[0.06] hover:text-[#1C1B18] dark:text-stone-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
                    >
                      <MoreVertical className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Optional .glb Custom Model Override Slot */}
                {editingGlbId === mod.id && (
                  <form
                    onSubmit={(e) => void handleSaveGlbUrl(e, mod.id)}
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-stone-900/12 bg-white p-1.5 dark:border-white/12 dark:bg-[#14171E]"
                  >
                    <input
                      type="url"
                      value={glbDraftUrl}
                      onChange={(e) => setGlbDraftUrl(e.target.value)}
                      placeholder="/models/custom.glb or https://..."
                      aria-label="Custom GLB URL"
                      className="min-w-0 flex-1 bg-transparent px-2 py-1 text-xs text-[#1C1B18] placeholder:text-stone-400 focus:outline-none dark:text-[#F2F0EB]"
                    />
                    <button
                      type="submit"
                      className="rounded-md bg-[#1C1B18] px-2.5 py-1 text-[11px] font-semibold text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]"
                    >
                      Set
                    </button>
                  </form>
                )}

                {/* Compact Sub-tasks */}
                {mod.tasks.length > 0 && (
                  <div className="mt-2 space-y-1 pl-9">
                    {mod.tasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void toggleModuleTask(building.id, mod.id, task.id);
                        }}
                        className="flex w-full items-center gap-2 py-0.5 text-left text-xs text-stone-600 transition-colors hover:text-[#1C1B18] dark:text-stone-400 dark:hover:text-stone-200"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            task.done
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-stone-400/60 dark:border-stone-600'
                          }`}
                        >
                          {task.done && (
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          )}
                        </span>
                        <span
                          className={
                            task.done
                              ? 'line-through text-stone-400 dark:text-stone-500'
                              : ''
                          }
                        >
                          {task.label}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Attached Commercial-Safe Resources + 5-Point License Gate (Section 7) */}
                {mod.attachedBookmarkIds.length > 0 && (
                  <div
                    className="mt-2.5 space-y-2 border-t border-stone-900/10 pt-2.5 dark:border-white/10"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold text-stone-600 dark:text-stone-300">
                      <span className="inline-flex items-center gap-1">
                        <Paperclip className="h-3 w-3" />
                        <span>
                          Attached Assets ({mod.attachedBookmarkIds.length})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchTargetModule({
                            buildingId: building.id,
                            moduleId: mod.id,
                          });
                          onSearchCategory(mod.category);
                        }}
                        className="text-[11px] font-semibold text-amber-700 hover:underline dark:text-amber-400"
                      >
                        + Attach
                      </button>
                    </div>
                    {mod.attachedBookmarkIds.map((bmId) => {
                      const bm = bookmarkMap.get(bmId);
                      if (!bm) return null;
                      return (
                        <LicenseGateCard
                          key={bm.id}
                          bookmark={bm}
                          compact
                          onDetach={() =>
                            void detachBookmarkFromModule(
                              building.id,
                              mod.id,
                              bm.id,
                            )
                          }
                        />
                      );
                    })}
                  </div>
                )}

                {/* Inline Floor/Module Notes Drawer (Section 4) */}
                {isNotesExpanded && (
                  <div
                    className="mt-2.5 border-t border-stone-900/10 pt-2.5 dark:border-white/10"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                      <span className="inline-flex items-center gap-1">
                        <StickyNote className="h-3 w-3" />
                        <span>Floor Notes ({noteCount})</span>
                      </span>
                      <span className="text-[10px] font-normal text-stone-500 dark:text-stone-400">
                        Shows 3D badge on floor
                      </span>
                    </div>
                    <InlineNotesList
                      scope="module"
                      targetId={mod.id}
                      notes={modNotes}
                      compact
                      placeholder={`Drop a note for ${mod.name}...`}
                      emptyMessage="No notes on this floor yet."
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Inline Add Floor Form */}
        {addingFloor ? (
          <form
            onSubmit={(e) => void handleAddFloor(e)}
            className="mt-3 space-y-2.5 rounded-xl border border-stone-900/15 bg-stone-900/[0.03] p-3 dark:border-white/15 dark:bg-white/[0.04]"
          >
            <input
              type="text"
              value={floorName}
              onChange={(e) => setFloorName(e.target.value)}
              placeholder="Floor name (e.g. Leaderboards)"
              aria-label="New floor name"
              autoFocus
              className="w-full rounded-lg border border-stone-900/15 bg-white px-3 py-2 text-sm text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#161920] dark:text-[#F2F0EB]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={floorCategory}
                onChange={(e) =>
                  setFloorCategory(e.target.value as ResourceCategory)
                }
                aria-label="Floor category"
                className="rounded-lg border border-stone-900/15 bg-white px-2.5 py-2 text-xs text-[#1C1B18] dark:border-white/15 dark:bg-[#161920] dark:text-[#F2F0EB]"
              >
                {RESOURCE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.shortLabel}
                  </option>
                ))}
              </select>
              <select
                value={floorStyle}
                onChange={(e) =>
                  setFloorStyle(e.target.value as ArchitectureStyle)
                }
                aria-label="Floor architecture style"
                className="rounded-lg border border-stone-900/15 bg-white px-2.5 py-2 text-xs text-[#1C1B18] dark:border-white/15 dark:bg-[#161920] dark:text-[#F2F0EB]"
              >
                {STYLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddingFloor(false)}
                className="min-h-[36px] rounded-lg px-3 text-xs font-medium text-stone-600 hover:bg-stone-900/5 dark:text-stone-300 dark:hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[36px] rounded-lg bg-[#1C1B18] px-3 text-xs font-semibold text-[#F4F1EA] hover:bg-stone-800 dark:bg-[#F2F0EB] dark:text-[#161920]"
              >
                Add Floor
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAddingFloor(true)}
            className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-900/20 text-xs font-semibold text-stone-700 transition-colors hover:border-stone-900/40 hover:bg-stone-900/[0.03] dark:border-white/20 dark:text-stone-300 dark:hover:border-white/40 dark:hover:bg-white/[0.04]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Floor</span>
          </button>
        )}
        </div>
      )}

      {/* Building Notes Tab (Section 4) */}
      {inspectorTab === 'notes' && (
        <div className="flex-1 overflow-y-auto px-4 py-3">
          <InlineNotesList
            scope="building"
            targetId={building.id}
            notes={buildingScopedAndFloorNotes.matched}
            contextLabelByNoteId={buildingScopedAndFloorNotes.contextMap}
            placeholder={`Architecture decision, link, or reminder for ${building.name}...`}
            emptyMessage={`No notes on ${building.name} yet.`}
          />
        </div>
      )}

      {/* Offline Dual Export Tab (Section 5: PDF + Markdown) */}
      {inspectorTab === 'export' && (
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
          {/* Export 1: Complete App Blueprint */}
          <div className="rounded-xl border border-stone-900/12 bg-white p-3.5 dark:border-white/12 dark:bg-[#14171E]">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1C1B18] text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]">
                <FileText className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
                  Complete App Blueprint
                </h3>
                <p className="mt-0.5 text-[11px] leading-snug text-stone-500 dark:text-stone-400">
                  Architecture tree, clickable resource directory, auto-compiled{' '}
                  <code className="font-mono">_LICENSES</code> credits table,
                  License Gate summary, and notes.
                </p>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[10px] text-stone-600 dark:text-stone-300">
              <span className="rounded bg-stone-900/[0.06] px-1.5 py-0.5 dark:bg-white/[0.08]">
                {blueprintSummary.orderedFloors.length} floors
              </span>
              <span className="rounded bg-stone-900/[0.06] px-1.5 py-0.5 dark:bg-white/[0.08]">
                {blueprintSummary.floorResources.length} links
              </span>
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-800 dark:text-amber-300">
                {blueprintSummary.creditRequiredEntries.length} credit req.
              </span>
              <span className="rounded bg-emerald-600/12 px-1.5 py-0.5 text-emerald-800 dark:text-emerald-300">
                Gate {blueprintSummary.licenseGateSummary.verifiedCount}/
                {blueprintSummary.licenseGateSummary.totalCount}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleRunExport('blueprint', 'pdf')}
                aria-label="Export Complete App Blueprint PDF"
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#1C1B18] px-3 text-xs font-semibold text-[#F4F1EA] transition-colors hover:bg-stone-800 dark:bg-[#F2F0EB] dark:text-[#161920] dark:hover:bg-white"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Blueprint .pdf</span>
              </button>
              <button
                type="button"
                onClick={() => handleRunExport('blueprint', 'md')}
                aria-label="Export Complete App Blueprint Markdown"
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-stone-900/15 bg-[#FAF8F4] px-3 text-xs font-semibold text-[#1C1B18] transition-colors hover:bg-stone-900/[0.05] dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB] dark:hover:bg-white/[0.08]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Blueprint .md</span>
              </button>
            </div>
          </div>

          {/* Export 2: App Roadmap with Resource Links */}
          <div className="rounded-xl border border-stone-900/12 bg-white p-3.5 dark:border-white/12 dark:bg-[#14171E]">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-600 text-white">
                <MapIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h3 className="text-xs font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
                  App Roadmap &amp; Atlas Links
                </h3>
                <p className="mt-0.5 text-[11px] leading-snug text-stone-500 dark:text-stone-400">
                  Split into Completed &amp; Saved vs. Remaining To-Do with
                  recommended commercial-safe Atlas links for incomplete floors.
                </p>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[10px] text-stone-600 dark:text-stone-300">
              <span className="rounded bg-emerald-600/12 px-1.5 py-0.5 text-emerald-800 dark:text-emerald-300">
                {roadmapSummary.completedFloors.length} solid done
              </span>
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-800 dark:text-amber-300">
                {roadmapSummary.remainingFloors.length} remaining
              </span>
              <span className="rounded bg-stone-900/[0.06] px-1.5 py-0.5 dark:bg-white/[0.08]">
                {roadmapSummary.openNextStepNotes.length} next-step notes
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleRunExport('roadmap', 'pdf')}
                aria-label="Export App Roadmap PDF"
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Roadmap .pdf</span>
              </button>
              <button
                type="button"
                onClick={() => handleRunExport('roadmap', 'md')}
                aria-label="Export App Roadmap Markdown"
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-stone-900/15 bg-[#FAF8F4] px-3 text-xs font-semibold text-[#1C1B18] transition-colors hover:bg-stone-900/[0.05] dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB] dark:hover:bg-white/[0.08]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Roadmap .md</span>
              </button>
            </div>
          </div>

          {exportStatus && (
            <div
              role="status"
              className="rounded-xl bg-emerald-600/12 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-300"
            >
              {exportStatus}
            </div>
          )}
        </div>
      )}

      {/* Footer Danger Action */}
      <div className="flex items-center justify-between border-t border-stone-900/10 px-5 py-3 dark:border-white/10">
        {confirmDelete ? (
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-xs font-medium text-rose-600 dark:text-rose-400">
              Delete this building?
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="min-h-[34px] rounded-lg px-2.5 text-xs font-medium text-stone-600 hover:bg-stone-900/5 dark:text-stone-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void deleteBuilding(building.id)}
                className="min-h-[34px] rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Confirm
              </button>
            </div>
          </div>
        ) : (
          <>
            <span className="font-mono text-[11px] tabular-nums text-stone-500 dark:text-stone-400">
              Plot [{building.gridPosition[0]}, {building.gridPosition[1]}]
            </span>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-stone-500 transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:text-stone-400 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </button>
          </>
        )}
      </div>
    </aside>
  );
}
