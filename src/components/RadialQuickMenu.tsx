import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Copy,
  Search,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { useAppBuilderStore } from '../store/useAppBuilderStore';
import type { ResourceCategory } from '../types/schema';

interface RadialQuickMenuProps {
  onSearchCategory: (category: ResourceCategory) => void;
}

const MENU_RADIUS = 104;

export function RadialQuickMenu({ onSearchCategory }: RadialQuickMenuProps) {
  const radialMenu = useAppBuilderStore((s) => s.radialMenu);
  const closeRadialMenu = useAppBuilderStore((s) => s.closeRadialMenu);
  const buildings = useAppBuilderStore((s) => s.buildings);
  const toggleModuleCompleted = useAppBuilderStore(
    (s) => s.toggleModuleCompleted,
  );
  const duplicateFloorInBuilding = useAppBuilderStore(
    (s) => s.duplicateFloorInBuilding,
  );
  const removeFloorFromBuilding = useAppBuilderStore(
    (s) => s.removeFloorFromBuilding,
  );
  const setSearchTargetModule = useAppBuilderStore(
    (s) => s.setSearchTargetModule,
  );
  const createNote = useAppBuilderStore((s) => s.createNote);

  const [quickNoteMode, setQuickNoteMode] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');

  useEffect(() => {
    setQuickNoteMode(false);
    setNoteTitle('');
    setNoteContent('');
  }, [radialMenu?.moduleId]);

  useEffect(() => {
    if (!radialMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRadialMenu();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [radialMenu, closeRadialMenu]);

  if (!radialMenu) return null;

  const building = buildings.find((b) => b.id === radialMenu.buildingId);
  const mod = building?.modules.find((m) => m.id === radialMenu.moduleId);
  if (!building || !mod) return null;

  // Clamp center position inside viewport bounds so radial buttons never clip
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const cx = Math.max(170, Math.min(vw - 170, radialMenu.x));
  const cy = Math.max(170, Math.min(vh - 170, radialMenu.y));

  const canDelete = building.modules.length > 1;

  const actions = [
    {
      id: 'done',
      label: mod.completed ? 'Mark Undo' : 'Mark Done',
      icon: mod.completed ? Circle : CheckCircle2,
      angleDeg: -90,
      tone: 'default' as const,
      disabled: false,
      onClick: () => {
        void toggleModuleCompleted(building.id, mod.id);
        closeRadialMenu();
      },
    },
    {
      id: 'note',
      label: 'Add Note',
      icon: StickyNote,
      angleDeg: -18,
      tone: 'default' as const,
      disabled: false,
      onClick: () => {
        setNoteTitle(`${mod.name} note`);
        setQuickNoteMode(true);
      },
    },
    {
      id: 'assets',
      label: 'Find Assets',
      icon: Search,
      angleDeg: 54,
      tone: 'default' as const,
      disabled: false,
      onClick: () => {
        setSearchTargetModule({
          buildingId: building.id,
          moduleId: mod.id,
        });
        onSearchCategory(mod.category);
        closeRadialMenu();
      },
    },
    {
      id: 'duplicate',
      label: 'Duplicate',
      icon: Copy,
      angleDeg: 126,
      tone: 'default' as const,
      disabled: false,
      onClick: () => {
        void duplicateFloorInBuilding(building.id, mod.id);
        closeRadialMenu();
      },
    },
    {
      id: 'delete',
      label: 'Delete',
      icon: Trash2,
      angleDeg: 198,
      tone: 'danger' as const,
      disabled: !canDelete,
      onClick: () => {
        if (!canDelete) return;
        void removeFloorFromBuilding(building.id, mod.id);
        closeRadialMenu();
      },
    },
  ];

  const handleSaveQuickNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    await createNote({
      title: noteTitle.trim(),
      content: noteContent.trim(),
      scope: 'module',
      targetId: mod.id,
      colorTag: 'amber',
    });
    closeRadialMenu();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/20"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeRadialMenu();
      }}
    >
      {quickNoteMode ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Add note to ${mod.name}`}
          style={{ left: cx, top: cy }}
          className="fixed w-72 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-stone-900/15 bg-[#FAF8F4] p-4 shadow-2xl dark:border-white/15 dark:bg-[#1E222B]"
        >
          <div className="flex items-center justify-between">
            <span className="truncate text-xs font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
              Note on {mod.name}
            </span>
            <button
              type="button"
              onClick={closeRadialMenu}
              aria-label="Close floor note dialog"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-900/5 dark:text-stone-400"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <form
            onSubmit={(e) => void handleSaveQuickNote(e)}
            className="mt-2.5 space-y-2"
          >
            <input
              type="text"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Title"
              aria-label="Floor note title"
              autoFocus
              className="w-full rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-xs text-[#1C1B18] focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB]"
            />
            <textarea
              rows={2}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Details or asset link..."
              aria-label="Floor note content"
              className="w-full resize-none rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-xs text-[#1C1B18] focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB]"
            />
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={closeRadialMenu}
                className="min-h-[36px] rounded-lg px-3 text-xs font-medium text-stone-600 dark:text-stone-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[36px] rounded-lg bg-[#1C1B18] px-3.5 text-xs font-semibold text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]"
              >
                Pin Note
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div
          role="menu"
          aria-label={`Quick actions for ${mod.name}`}
          style={{ left: cx, top: cy }}
          className="fixed -translate-x-1/2 -translate-y-1/2"
        >
          {/* Central Hub Badge */}
          <button
            type="button"
            onClick={closeRadialMenu}
            aria-label="Close radial quick menu"
            className="flex h-14 w-14 flex-col items-center justify-center rounded-full border border-stone-900/15 bg-[#FAF8F4] text-[#1C1B18] shadow-xl transition-transform hover:scale-105 dark:border-white/15 dark:bg-[#1E222B] dark:text-[#F2F0EB]"
          >
            <X className="h-4 w-4" />
            <span className="mt-0.5 max-w-[44px] truncate text-[9px] font-semibold">
              F{mod.floorIndex + 1}
            </span>
          </button>

          {/* 5 Radial Quick-Action Petals */}
          {actions.map((action) => {
            const Icon = action.icon;
            const rad = (action.angleDeg * Math.PI) / 180;
            const tx = Math.cos(rad) * MENU_RADIUS;
            const ty = Math.sin(rad) * MENU_RADIUS;

            return (
              <button
                key={action.id}
                type="button"
                role="menuitem"
                disabled={action.disabled}
                onClick={action.onClick}
                style={{
                  transform: `translate(calc(-50% + ${tx.toFixed(1)}px), calc(-50% + ${ty.toFixed(1)}px))`,
                }}
                className={`absolute left-1/2 top-1/2 inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold shadow-lg transition-transform hover:scale-105 whitespace-nowrap disabled:opacity-40 ${
                  action.tone === 'danger'
                    ? 'border-rose-500/30 bg-[#FAF8F4] text-rose-700 hover:bg-rose-50 dark:bg-[#1E222B] dark:text-rose-400 dark:hover:bg-rose-950/60'
                    : 'border-stone-900/15 bg-[#FAF8F4] text-[#1C1B18] hover:bg-white dark:border-white/15 dark:bg-[#1E222B] dark:text-[#F2F0EB] dark:hover:bg-[#272C38]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{action.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
