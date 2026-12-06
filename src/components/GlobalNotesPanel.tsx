import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAppBuilderStore } from '../store/useAppBuilderStore';
import type { Note, NoteColorTag, NoteScope } from '../types/schema';
import { NOTE_COLOR_META } from './InlineNotesList';

interface GlobalNotesPanelProps {
  onClose: () => void;
}

export function GlobalNotesPanel({ onClose }: GlobalNotesPanelProps) {
  const notes = useAppBuilderStore((s) => s.notes);
  const buildings = useAppBuilderStore((s) => s.buildings);
  const bookmarks = useAppBuilderStore((s) => s.bookmarks);
  const createNote = useAppBuilderStore((s) => s.createNote);
  const updateNote = useAppBuilderStore((s) => s.updateNote);
  const togglePinNote = useAppBuilderStore((s) => s.togglePinNote);
  const deleteNote = useAppBuilderStore((s) => s.deleteNote);
  const selectBuilding = useAppBuilderStore((s) => s.selectBuilding);
  const selectModule = useAppBuilderStore((s) => s.selectModule);
  const setActiveDrawer = useAppBuilderStore((s) => s.setActiveDrawer);

  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState<NoteScope | 'all'>('all');

  // Quick capture state
  const [draftScope, setDraftScope] = useState<NoteScope>('global');
  const [draftTargetId, setDraftTargetId] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [colorTag, setColorTag] = useState<NoteColorTag>('amber');

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editColor, setEditColor] = useState<NoteColorTag>('amber');

  // Resolve target labels & navigation metadata for every building, module, bookmark
  const targetLookup = useMemo(() => {
    const map = new Map<
      string,
      {
        label: string;
        buildingId?: string;
        moduleId?: string;
        bookmarkId?: string;
      }
    >();
    for (const b of buildings) {
      map.set(`building:${b.id}`, { label: b.name, buildingId: b.id });
      for (const m of b.modules) {
        map.set(`module:${m.id}`, {
          label: `${b.name} · F${m.floorIndex + 1} ${m.name}`,
          buildingId: b.id,
          moduleId: m.id,
        });
      }
    }
    for (const bm of bookmarks) {
      map.set(`bookmark:${bm.id}`, { label: bm.title, bookmarkId: bm.id });
    }
    return map;
  }, [buildings, bookmarks]);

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

  const scopeCounts = useMemo(() => {
    const counts: Record<NoteScope | 'all', number> = {
      all: notes.length,
      global: 0,
      building: 0,
      module: 0,
      bookmark: 0,
    };
    for (const n of notes) {
      counts[n.scope] += 1;
    }
    return counts;
  }, [notes]);

  const sortedNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = notes.filter((n) => {
      if (scopeFilter !== 'all' && n.scope !== scopeFilter) return false;
      if (!q) return true;
      const targetInfo = n.targetId
        ? targetLookup.get(`${n.scope}:${n.targetId}`)
        : undefined;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.scope.toLowerCase().includes(q) ||
        (targetInfo?.label.toLowerCase().includes(q) ?? false)
      );
    });
    return [...filtered].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
  }, [notes, scopeFilter, searchQuery, targetLookup]);

  const handleDraftScopeChange = (next: NoteScope) => {
    setDraftScope(next);
    if (next === 'global') setDraftTargetId('');
    else if (next === 'building') setDraftTargetId(buildings[0]?.id ?? '');
    else if (next === 'module') setDraftTargetId(moduleOptions[0]?.id ?? '');
    else if (next === 'bookmark') setDraftTargetId(bookmarks[0]?.id ?? '');
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await createNote({
      title: title.trim(),
      content: content.trim(),
      scope: draftScope,
      targetId: draftScope === 'global' ? undefined : draftTargetId || undefined,
      colorTag,
    });
    setTitle('');
    setContent('');
  };

  const handleStartEdit = (note: Note) => {
    setEditingId(note.id);
    setEditTitle(note.title);
    setEditContent(note.content);
    setEditColor(note.colorTag);
  };

  const handleSaveEdit = async (e: React.FormEvent, noteId: string) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    await updateNote(noteId, {
      title: editTitle.trim(),
      content: editContent.trim(),
      colorTag: editColor,
    });
    setEditingId(null);
  };

  const handleJumpToTarget = (note: Note) => {
    if (!note.targetId) return;
    const info = targetLookup.get(`${note.scope}:${note.targetId}`);
    if (!info) return;
    if (info.buildingId) {
      selectBuilding(info.buildingId);
      if (info.moduleId) selectModule(info.moduleId);
      onClose();
    } else if (info.bookmarkId) {
      setActiveDrawer('bookmarks');
    }
  };

  return (
    <>
      <div className="flex items-center justify-between border-b border-stone-900/10 px-5 py-4 dark:border-white/10">
        <div>
          <h2 className="text-base font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
            All Notes
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Search across global, building, floor, and bookmark notes.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Notes"
          className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-900/[0.06] dark:text-stone-400 dark:hover:bg-white/[0.08]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Instant Search Bar */}
      <div className="border-b border-stone-900/10 px-5 py-3 dark:border-white/10">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes, floors, buildings, or links..."
            aria-label="Search all notes"
            className="w-full rounded-xl border border-stone-900/15 bg-white py-2 pl-9 pr-3 text-xs text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB] sm:text-sm"
          />
        </div>
      </div>

      {/* Quick Capture Form */}
      <form
        onSubmit={(e) => void handleAddNote(e)}
        className="space-y-2 border-b border-stone-900/10 px-5 py-3.5 dark:border-white/10"
      >
        <div className="flex items-center gap-2">
          <select
            value={draftScope}
            onChange={(e) => handleDraftScopeChange(e.target.value as NoteScope)}
            aria-label="Note scope"
            className="rounded-lg border border-stone-900/15 bg-white px-2.5 py-1.5 text-xs font-medium text-[#1C1B18] dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB]"
          >
            <option value="global">Global</option>
            {buildings.length > 0 && <option value="building">Building</option>}
            {moduleOptions.length > 0 && <option value="module">Floor</option>}
            {bookmarks.length > 0 && <option value="bookmark">Bookmark</option>}
          </select>

          {draftScope !== 'global' && (
            <select
              value={draftTargetId}
              onChange={(e) => setDraftTargetId(e.target.value)}
              aria-label="Note target"
              className="min-w-0 flex-1 rounded-lg border border-stone-900/15 bg-white px-2.5 py-1.5 text-xs text-[#1C1B18] dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB]"
            >
              {draftScope === 'building' &&
                buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              {draftScope === 'module' &&
                moduleOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              {draftScope === 'bookmark' &&
                bookmarks.map((bm) => (
                  <option key={bm.id} value={bm.id}>
                    {bm.title}
                  </option>
                ))}
            </select>
          )}
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Note title"
          aria-label="Note title"
          className="w-full rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-sm text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB]"
        />
        <textarea
          rows={2}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Capture an idea, link, or reminder..."
          aria-label="Note content"
          className="w-full resize-none rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-xs text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB]"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(['amber', 'sky', 'emerald', 'rose'] as NoteColorTag[]).map(
              (tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setColorTag(tag)}
                  aria-label={`Tag color ${tag}`}
                  aria-pressed={colorTag === tag}
                  className={`h-6 w-6 rounded-full border-2 transition-transform ${
                    NOTE_COLOR_META[tag].dot
                  } ${
                    colorTag === tag
                      ? 'scale-110 border-[#1C1B18] dark:border-white'
                      : 'border-transparent'
                  }`}
                />
              ),
            )}
          </div>
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#1C1B18] px-3.5 text-xs font-semibold text-[#F4F1EA] hover:bg-stone-800 disabled:opacity-40 dark:bg-[#F2F0EB] dark:text-[#161920]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Save Note</span>
          </button>
        </div>
      </form>

      {/* Scope Filter Pills */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-stone-900/10 px-5 py-2.5 dark:border-white/10">
        {(['all', 'global', 'building', 'module', 'bookmark'] as const).map(
          (sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => setScopeFilter(sc)}
              aria-pressed={scopeFilter === sc}
              className={`inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                scopeFilter === sc
                  ? 'bg-[#1C1B18] text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]'
                  : 'text-stone-600 hover:bg-stone-900/[0.05] dark:text-stone-400 dark:hover:bg-white/[0.06]'
              }`}
            >
              <span>{sc === 'module' ? 'Floor' : sc}</span>
              <span className="font-mono text-[10px] opacity-75">
                {scopeCounts[sc]}
              </span>
            </button>
          ),
        )}
      </div>

      {/* Notes List */}
      <div className="flex-1 overflow-y-auto px-5 py-3">
        {sortedNotes.length === 0 ? (
          <p className="py-8 text-center text-xs text-stone-500 dark:text-stone-400">
            {searchQuery.trim()
              ? 'No notes match your search.'
              : 'No notes yet in this scope.'}
          </p>
        ) : (
          <div className="space-y-2.5">
            {sortedNotes.map((note) => {
              const targetInfo = note.targetId
                ? targetLookup.get(`${note.scope}:${note.targetId}`)
                : undefined;
              const isEditing = editingId === note.id;
              const colorMeta = NOTE_COLOR_META[note.colorTag];

              return (
                <div
                  key={note.id}
                  className={`rounded-xl border border-stone-900/10 border-l-[3px] bg-white p-3.5 dark:border-white/10 dark:bg-[#14171E] ${colorMeta.border}`}
                >
                  {isEditing ? (
                    <form
                      onSubmit={(e) => void handleSaveEdit(e, note.id)}
                      className="space-y-2"
                    >
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        aria-label="Edit note title"
                        className="w-full rounded-lg border border-stone-900/15 bg-[#FAF8F4] px-2.5 py-1.5 text-sm font-semibold text-[#1C1B18] focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB]"
                      />
                      <textarea
                        rows={3}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        aria-label="Edit note content"
                        className="w-full resize-none rounded-lg border border-stone-900/15 bg-[#FAF8F4] px-2.5 py-1.5 text-xs text-[#1C1B18] focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB]"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          {(
                            [
                              'amber',
                              'sky',
                              'emerald',
                              'rose',
                            ] as NoteColorTag[]
                          ).map((tag) => (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => setEditColor(tag)}
                              aria-label={`Change note color to ${tag}`}
                              className={`h-5 w-5 rounded-full border-2 ${
                                NOTE_COLOR_META[tag].dot
                              } ${
                                editColor === tag
                                  ? 'border-[#1C1B18] dark:border-white'
                                  : 'border-transparent opacity-60'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg px-2.5 py-1 text-xs font-medium text-stone-500 hover:bg-stone-900/5 dark:text-stone-400"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="rounded-lg bg-[#1C1B18] px-3 py-1 text-xs font-semibold text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#1C1B18] dark:text-[#F2F0EB]">
                            {note.title}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
                            <span className="capitalize">
                              {note.scope === 'module' ? 'Floor' : note.scope}
                            </span>
                            {note.pinned && (
                              <span className="font-semibold text-amber-700 dark:text-amber-400">
                                · Pinned
                              </span>
                            )}
                            {targetInfo && (
                              <button
                                type="button"
                                onClick={() => handleJumpToTarget(note)}
                                className="inline-flex items-center gap-0.5 rounded bg-stone-900/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-stone-700 hover:bg-stone-900/12 dark:bg-white/[0.08] dark:text-stone-200 dark:hover:bg-white/[0.15]"
                              >
                                <span className="max-w-[180px] truncate">
                                  {targetInfo.label}
                                </span>
                                <ArrowUpRight className="h-2.5 w-2.5 shrink-0" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => void togglePinNote(note.id)}
                            aria-label={
                              note.pinned
                                ? `Unpin ${note.title}`
                                : `Pin ${note.title}`
                            }
                            className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                              note.pinned
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                : 'text-stone-400 hover:bg-stone-900/5 dark:hover:bg-white/10'
                            }`}
                          >
                            <Pin className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(note)}
                            aria-label={`Edit ${note.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-900/5 hover:text-[#1C1B18] dark:hover:bg-white/10 dark:hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteNote(note.id)}
                            aria-label={`Delete ${note.title}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-rose-500/10 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      {note.content && (
                        <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-stone-600 dark:text-stone-300">
                          {note.content}
                        </p>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
