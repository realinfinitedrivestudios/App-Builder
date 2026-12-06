import { useEffect, useMemo, useState } from 'react';
import { Pin, Plus, StickyNote, X } from 'lucide-react';
import { useAppBuilderStore } from '../store/useAppBuilderStore';
import type { NoteColorTag, NoteScope } from '../types/schema';
import { NOTE_COLOR_META } from './InlineNotesList';

/**
 * Persistent Floating "+ Note" Quick-Capture Button & Modal (Section 4).
 * Accessible from any screen (Level 1 Building Space Overview & Level 2 Building Focus).
 */
export function FloatingQuickNote() {
  const isOpen = useAppBuilderStore((s) => s.isQuickNoteOpen);
  const preset = useAppBuilderStore((s) => s.quickNotePreset);
  const openQuickNote = useAppBuilderStore((s) => s.openQuickNote);
  const closeQuickNote = useAppBuilderStore((s) => s.closeQuickNote);

  const buildings = useAppBuilderStore((s) => s.buildings);
  const bookmarks = useAppBuilderStore((s) => s.bookmarks);
  const selectedBuildingId = useAppBuilderStore((s) => s.selectedBuildingId);
  const selectedModuleId = useAppBuilderStore((s) => s.selectedModuleId);
  const createNote = useAppBuilderStore((s) => s.createNote);

  const [scope, setScope] = useState<NoteScope>('global');
  const [targetId, setTargetId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [colorTag, setColorTag] = useState<NoteColorTag>('amber');
  const [pinned, setPinned] = useState(false);

  // Flatten all modules for target selection
  const moduleOptions = useMemo(
    () =>
      buildings.flatMap((b) =>
        [...b.modules]
          .sort((a, c) => a.floorIndex - c.floorIndex)
          .map((m) => ({
            id: m.id,
            label: `${b.name} · F${m.floorIndex + 1} ${m.name}`,
          })),
      ),
    [buildings],
  );

  // Pre-fill smart scope whenever modal opens
  useEffect(() => {
    if (!isOpen) return;

    if (preset) {
      setScope(preset.scope);
      setTargetId(preset.targetId ?? '');
    } else if (selectedBuildingId && selectedModuleId) {
      setScope('module');
      setTargetId(selectedModuleId);
    } else if (selectedBuildingId) {
      setScope('building');
      setTargetId(selectedBuildingId);
    } else {
      setScope('global');
      setTargetId('');
    }
    setTitle('');
    setContent('');
    setColorTag('amber');
    setPinned(false);
  }, [isOpen, preset, selectedBuildingId, selectedModuleId]);

  // Keep valid targetId when user switches scope
  const handleScopeChange = (nextScope: NoteScope) => {
    setScope(nextScope);
    if (nextScope === 'global') {
      setTargetId('');
    } else if (nextScope === 'building') {
      setTargetId(selectedBuildingId ?? buildings[0]?.id ?? '');
    } else if (nextScope === 'module') {
      setTargetId(selectedModuleId ?? moduleOptions[0]?.id ?? '');
    } else if (nextScope === 'bookmark') {
      setTargetId(bookmarks[0]?.id ?? '');
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeQuickNote();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, closeQuickNote]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await createNote({
      title: title.trim(),
      content: content.trim(),
      scope,
      targetId: scope === 'global' ? undefined : targetId || undefined,
      colorTag,
      pinned,
    });
    closeQuickNote();
  };

  return (
    <>
      {/* Persistent Floating + Note Button (positioned above bottom dock on mobile, bottom-left on desktop) */}
      <div className="pointer-events-none fixed bottom-20 left-3 z-30 pb-[env(safe-area-inset-bottom)] sm:bottom-5 sm:left-5">
        <button
          type="button"
          onClick={() => openQuickNote()}
          aria-label="Quick capture note"
          className="pointer-events-auto inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-amber-600/30 bg-[#FAF8F4]/95 px-3.5 py-2 text-sm font-semibold text-[#1C1B18] shadow-[0_10px_28px_rgba(28,27,24,0.14)] transition-transform hover:bg-amber-50 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 whitespace-nowrap dark:border-amber-400/30 dark:bg-[#1E222B]/95 dark:text-[#F2F0EB] dark:shadow-[0_10px_28px_rgba(0,0,0,0.45)] dark:hover:bg-[#262B36]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-400">
            <StickyNote className="h-3.5 w-3.5" strokeWidth={2.2} />
          </span>
          <span>+ Note</span>
        </button>
      </div>

      {/* Quick Capture Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeQuickNote();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick Capture Note"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-stone-900/15 bg-[#FAF8F4] shadow-2xl dark:border-white/15 dark:bg-[#1E222B]"
          >
            <div className="flex items-center justify-between border-b border-stone-900/10 px-5 py-4 dark:border-white/10">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400">
                  <StickyNote className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
                    Quick Note
                  </h2>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                    Attach anywhere — saved instantly offline
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeQuickNote}
                aria-label="Close quick note"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-900/[0.06] dark:text-stone-400 dark:hover:bg-white/[0.08]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="space-y-3.5 p-5"
            >
              {/* Scope Selector Pills */}
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
                  Attach To
                </span>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'global', label: 'Global' },
                      { id: 'building', label: 'Building' },
                      { id: 'module', label: 'Floor' },
                      { id: 'bookmark', label: 'Bookmark' },
                    ] as const
                  ).map((item) => {
                    const disabled =
                      (item.id === 'building' && buildings.length === 0) ||
                      (item.id === 'module' && moduleOptions.length === 0) ||
                      (item.id === 'bookmark' && bookmarks.length === 0);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleScopeChange(item.id)}
                        aria-pressed={scope === item.id}
                        className={`min-h-[36px] rounded-xl text-xs font-semibold transition-colors disabled:opacity-40 ${
                          scope === item.id
                            ? 'bg-[#1C1B18] text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]'
                            : 'border border-stone-900/12 bg-white text-stone-700 hover:bg-stone-900/[0.04] dark:border-white/12 dark:bg-[#14171E] dark:text-stone-300'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Target Dropdown when scoped */}
              {scope !== 'global' && (
                <div>
                  <label
                    htmlFor="quick-note-target"
                    className="block text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400"
                  >
                    Target {scope === 'module' ? 'Floor' : scope}
                  </label>
                  <select
                    id="quick-note-target"
                    value={targetId}
                    onChange={(e) => setTargetId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-xs font-medium text-[#1C1B18] focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB]"
                  >
                    {scope === 'building' &&
                      buildings.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    {scope === 'module' &&
                      moduleOptions.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    {scope === 'bookmark' &&
                      bookmarks.map((bm) => (
                        <option key={bm.id} value={bm.id}>
                          {bm.title}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {/* Title & Content */}
              <div className="space-y-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Note title..."
                  aria-label="Quick note title"
                  autoFocus
                  required
                  className="w-full rounded-xl border border-stone-900/15 bg-white px-3.5 py-2.5 text-sm font-medium text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB]"
                />
                <textarea
                  rows={3}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write an idea, spec decision, asset URL, or next step..."
                  aria-label="Quick note content"
                  className="w-full resize-none rounded-xl border border-stone-900/15 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB]"
                />
              </div>

              {/* Color Tag + Pin + Save */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    {(['amber', 'sky', 'emerald', 'rose'] as NoteColorTag[]).map(
                      (tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setColorTag(tag)}
                          aria-label={`Quick note color ${tag}`}
                          aria-pressed={colorTag === tag}
                          className={`h-6 w-6 rounded-full border-2 transition-transform ${
                            NOTE_COLOR_META[tag].dot
                          } ${
                            colorTag === tag
                              ? 'scale-110 border-[#1C1B18] dark:border-white'
                              : 'border-transparent opacity-75 hover:opacity-100'
                          }`}
                        />
                      ),
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPinned((p) => !p)}
                    aria-pressed={pinned}
                    aria-label="Pin note to top"
                    className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                      pinned
                        ? 'border-amber-600/40 bg-amber-500/15 text-amber-800 dark:border-amber-400/40 dark:text-amber-300'
                        : 'border-stone-900/12 text-stone-600 hover:bg-stone-900/[0.04] dark:border-white/12 dark:text-stone-300'
                    }`}
                  >
                    <Pin className="h-3 w-3" />
                    <span>Pin</span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={!title.trim()}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#1C1B18] px-4 text-xs font-semibold text-[#F4F1EA] transition-colors hover:bg-stone-800 disabled:opacity-40 dark:bg-[#F2F0EB] dark:text-[#161920] dark:hover:bg-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Save Note</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
