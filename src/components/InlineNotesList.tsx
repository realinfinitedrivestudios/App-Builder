import { useState } from 'react';
import { Pencil, Pin, Plus, StickyNote, Trash2 } from 'lucide-react';
import { useAppBuilderStore } from '../store/useAppBuilderStore';
import type { Note, NoteColorTag, NoteScope } from '../types/schema';

export const NOTE_COLOR_META: Record<
  NoteColorTag,
  { dot: string; border: string; label: string }
> = {
  amber: {
    dot: 'bg-amber-500',
    border: 'border-l-amber-500',
    label: 'Amber',
  },
  sky: {
    dot: 'bg-sky-500',
    border: 'border-l-sky-500',
    label: 'Sky',
  },
  emerald: {
    dot: 'bg-emerald-500',
    border: 'border-l-emerald-500',
    label: 'Emerald',
  },
  rose: {
    dot: 'bg-rose-500',
    border: 'border-l-rose-500',
    label: 'Rose',
  },
};

interface InlineNotesListProps {
  scope: NoteScope;
  targetId?: string;
  notes: Note[];
  /** Optional subtitle/placeholder for quick capture */
  placeholder?: string;
  /** Optional helper label for empty state */
  emptyMessage?: string;
  /** Compact density for inside floor cards and bookmark cards */
  compact?: boolean;
  /** Optional target context labels by note.id (e.g. when displaying building + floor notes together) */
  contextLabelByNoteId?: Map<string, string>;
}

export function InlineNotesList({
  scope,
  targetId,
  notes,
  placeholder = 'Add a note, link, or reminder...',
  emptyMessage = 'No notes attached yet.',
  compact = false,
  contextLabelByNoteId,
}: InlineNotesListProps) {
  const createNote = useAppBuilderStore((s) => s.createNote);
  const updateNote = useAppBuilderStore((s) => s.updateNote);
  const togglePinNote = useAppBuilderStore((s) => s.togglePinNote);
  const deleteNote = useAppBuilderStore((s) => s.deleteNote);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [colorTag, setColorTag] = useState<NoteColorTag>('amber');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editColor, setEditColor] = useState<NoteColorTag>('amber');

  const sortedNotes = [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await createNote({
      title: title.trim(),
      content: content.trim(),
      scope,
      targetId,
      colorTag,
    });
    setTitle('');
    setContent('');
  };

  const startEdit = (note: Note) => {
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

  return (
    <div className={compact ? 'space-y-2' : 'space-y-3'}>
      {/* Inline Quick Capture Form */}
      <form
        onSubmit={(e) => void handleCreate(e)}
        className={`rounded-xl border border-stone-900/12 bg-white dark:border-white/12 dark:bg-[#14171E] ${
          compact ? 'space-y-1.5 p-2' : 'space-y-2 p-3'
        }`}
      >
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Note title..."
          aria-label={`New ${scope} note title`}
          className={`w-full rounded-lg border border-stone-900/12 bg-[#FAF8F4] px-2.5 text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/12 dark:bg-[#1B1F28] dark:text-[#F2F0EB] ${
            compact ? 'py-1.5 text-xs' : 'py-2 text-xs sm:text-sm'
          }`}
        />
        <textarea
          rows={compact ? 2 : 2}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={placeholder}
          aria-label={`New ${scope} note content`}
          className="w-full resize-none rounded-lg border border-stone-900/12 bg-[#FAF8F4] px-2.5 py-1.5 text-xs text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/12 dark:bg-[#1B1F28] dark:text-[#F2F0EB]"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(['amber', 'sky', 'emerald', 'rose'] as NoteColorTag[]).map(
              (tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setColorTag(tag)}
                  aria-label={`Select ${tag} note color`}
                  aria-pressed={colorTag === tag}
                  className={`h-5 w-5 rounded-full border-2 transition-transform ${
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
            type="submit"
            disabled={!title.trim()}
            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#1C1B18] px-2.5 text-[11px] font-semibold text-[#F4F1EA] transition-colors hover:bg-stone-800 disabled:opacity-40 dark:bg-[#F2F0EB] dark:text-[#161920]"
          >
            <Plus className="h-3 w-3" />
            <span>Add Note</span>
          </button>
        </div>
      </form>

      {/* Notes List */}
      {sortedNotes.length === 0 ? (
        <div className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-900/15 py-4 text-xs text-stone-500 dark:border-white/15 dark:text-stone-400">
          <StickyNote className="h-3.5 w-3.5 opacity-60" />
          <span>{emptyMessage}</span>
        </div>
      ) : (
        <div className="space-y-2">
          {sortedNotes.map((note) => {
            const isEditing = editingId === note.id;
            const contextLabel = contextLabelByNoteId?.get(note.id);
            const colorMeta = NOTE_COLOR_META[note.colorTag];

            return (
              <div
                key={note.id}
                className={`rounded-xl border border-stone-900/10 border-l-[3px] bg-white dark:border-white/10 dark:bg-[#14171E] ${
                  colorMeta.border
                } ${compact ? 'p-2.5' : 'p-3'}`}
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => void handleSaveEdit(e, note.id)}
                    className="space-y-1.5"
                  >
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      aria-label="Edit note title"
                      className="w-full rounded-lg border border-stone-900/15 bg-[#FAF8F4] px-2.5 py-1.5 text-xs font-semibold text-[#1C1B18] focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB]"
                    />
                    <textarea
                      rows={2}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      aria-label="Edit note content"
                      className="w-full resize-none rounded-lg border border-stone-900/15 bg-[#FAF8F4] px-2.5 py-1.5 text-xs text-[#1C1B18] focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#1B1F28] dark:text-[#F2F0EB]"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {(
                          ['amber', 'sky', 'emerald', 'rose'] as NoteColorTag[]
                        ).map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => setEditColor(tag)}
                            aria-label={`Change note color to ${tag}`}
                            className={`h-4 w-4 rounded-full border-2 ${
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
                          className="rounded-md px-2 py-1 text-[11px] font-medium text-stone-500 hover:bg-stone-900/5 dark:text-stone-400"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="rounded-md bg-[#1C1B18] px-2.5 py-1 text-[11px] font-semibold text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[#1C1B18] dark:text-[#F2F0EB]">
                          {note.title}
                        </div>
                        {(contextLabel || note.pinned) && (
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px] text-stone-500 dark:text-stone-400">
                            {contextLabel && (
                              <span className="rounded bg-stone-900/[0.06] px-1.5 py-0.5 font-medium dark:bg-white/[0.08]">
                                {contextLabel}
                              </span>
                            )}
                            {note.pinned && (
                              <span className="font-semibold text-amber-700 dark:text-amber-400">
                                Pinned
                              </span>
                            )}
                          </div>
                        )}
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
                          title={note.pinned ? 'Unpin' : 'Pin to top'}
                          className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
                            note.pinned
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                              : 'text-stone-400 hover:bg-stone-900/5 dark:hover:bg-white/10'
                          }`}
                        >
                          <Pin className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(note)}
                          aria-label={`Edit ${note.title}`}
                          title="Edit note"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-900/5 hover:text-[#1C1B18] dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteNote(note.id)}
                          aria-label={`Delete ${note.title}`}
                          title="Delete note"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    {note.content && (
                      <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-stone-600 dark:text-stone-300">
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
  );
}
