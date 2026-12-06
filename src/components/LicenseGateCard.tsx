import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Scale,
  ShieldCheck,
  StickyNote,
  Trash2,
  Unlink,
} from 'lucide-react';
import { FORMAT_OPTIMIZATION_HINTS } from '../data/deepLinks';
import { useAppBuilderStore } from '../store/useAppBuilderStore';
import type { AssetChecklist, SavedBookmark } from '../types/schema';
import { countChecklistVerified } from '../utils/buildingLogic';
import { sanitizeExternalUrl } from '../utils/openExternalUrl';
import { InlineNotesList } from './InlineNotesList';

interface LicenseGateCardProps {
  bookmark: SavedBookmark;
  /** Compact collapsible layout for inside Component Inspector floor cards */
  compact?: boolean;
  /** Optional detach handler (used inside BuildingInspector) */
  onDetach?: () => void;
  /** Optional permanent bookmark removal handler (used inside BookmarksPanel) */
  onDelete?: () => void;
}

const LICENSE_GATE_ITEMS: {
  key: keyof AssetChecklist;
  label: string;
}[] = [
  { key: 'licenseVerified', label: 'Commercial license verified' },
  { key: 'attributionLogged', label: 'Attribution logged (if Credit Needed)' },
  { key: 'noRawResale', label: 'Embedded only, no standalone resale' },
  { key: 'proofSaved', label: 'License URL proof saved' },
  { key: 'formatOptimized', label: 'Format & size optimized' },
];

export function LicenseGateCard({
  bookmark,
  compact = false,
  onDetach,
  onDelete,
}: LicenseGateCardProps) {
  const toggleBookmarkChecklist = useAppBuilderStore(
    (s) => s.toggleBookmarkChecklist,
  );
  const updateBookmarkAttribution = useAppBuilderStore(
    (s) => s.updateBookmarkAttribution,
  );
  const allNotes = useAppBuilderStore((s) => s.notes);

  const [expanded, setExpanded] = useState(!compact);
  const [showNotes, setShowNotes] = useState(false);
  const [editingAttr, setEditingAttr] = useState(false);
  const [attrDraft, setAttrDraft] = useState(bookmark.attributionText ?? '');

  const bookmarkNotes = useMemo(
    () =>
      allNotes.filter(
        (n) => n.scope === 'bookmark' && n.targetId === bookmark.id,
      ),
    [allNotes, bookmark.id],
  );

  const verifiedCount = countChecklistVerified(bookmark.checklist);
  const isCommercialSafe = verifiedCount === 5;
  const safeUrl = sanitizeExternalUrl(bookmark.url);
  const safeLicenseUrl = bookmark.licenseUrl
    ? sanitizeExternalUrl(bookmark.licenseUrl)
    : null;
  const formatHint = FORMAT_OPTIMIZATION_HINTS[bookmark.category];

  const handleSaveAttribution = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateBookmarkAttribution(bookmark.id, attrDraft);
    setEditingAttr(false);
  };

  return (
    <div
      data-testid={`license-gate-card-${bookmark.id}`}
      className={`rounded-xl border transition-colors ${
        isCommercialSafe
          ? 'border-emerald-600/30 bg-emerald-500/[0.04] dark:border-emerald-400/25 dark:bg-emerald-500/[0.06]'
          : 'border-stone-900/12 bg-white dark:border-white/12 dark:bg-[#14171E]'
      } ${compact ? 'p-2.5' : 'p-3.5'}`}
    >
      {/* Top Row: Preview + Title + License Status + Actions */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          {bookmark.thumbnailUrl && (
            <img
              src={sanitizeExternalUrl(bookmark.thumbnailUrl)}
              alt=""
              loading="lazy"
              className="mt-0.5 h-9 w-9 shrink-0 rounded-lg border border-stone-900/10 bg-stone-100 object-contain p-0.5 dark:border-white/10 dark:bg-white/10"
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="truncate text-xs font-semibold text-[#1C1B18] dark:text-[#F2F0EB] sm:text-sm">
                {bookmark.title}
              </span>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                  isCommercialSafe
                    ? 'bg-emerald-600/15 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'bg-stone-900/[0.06] text-stone-600 dark:bg-white/[0.08] dark:text-stone-300'
                }`}
              >
                {isCommercialSafe ? (
                  <>
                    <ShieldCheck className="h-3 w-3" />
                    <span>Commercial-Safe</span>
                  </>
                ) : (
                  <span>{verifiedCount}/5 Gate</span>
                )}
              </span>
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
              <span className="truncate">{bookmark.source}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-semibold">
                <span
                  className={`h-2 w-2 rounded-full ${
                    bookmark.licenseTier === 'no-credit'
                      ? 'bg-[#16A34A]'
                      : 'bg-[#D97706]'
                  }`}
                  aria-hidden="true"
                />
                <span
                  className={
                    bookmark.licenseTier === 'no-credit'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }
                >
                  {bookmark.licenseName}
                </span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <a
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${bookmark.title}`}
            title="Open asset page"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-900/[0.06] hover:text-[#1C1B18] dark:text-stone-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          {safeLicenseUrl && safeLicenseUrl !== '#' && (
            <a
              href={safeLicenseUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`View license for ${bookmark.title}`}
              title="License proof URL"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-900/[0.06] hover:text-[#1C1B18] dark:text-stone-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
            >
              <Scale className="h-3.5 w-3.5" />
            </a>
          )}

          <button
            type="button"
            onClick={() => setShowNotes((v) => !v)}
            aria-expanded={showNotes}
            aria-label={`Notes for ${bookmark.title}`}
            title="Bookmark notes"
            className={`relative flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
              showNotes || bookmarkNotes.length > 0
                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                : 'text-stone-500 hover:bg-stone-900/[0.06] hover:text-[#1C1B18] dark:text-stone-400 dark:hover:bg-white/[0.08] dark:hover:text-white'
            }`}
          >
            <StickyNote className="h-3.5 w-3.5" />
            {bookmarkNotes.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-amber-600 px-0.5 font-mono text-[9px] font-bold text-white">
                {bookmarkNotes.length}
              </span>
            )}
          </button>

          {compact && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              aria-label={
                expanded
                  ? `Hide license gate for ${bookmark.title}`
                  : `Show license gate for ${bookmark.title}`
              }
              title="License Gate Checklist"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 transition-colors hover:bg-stone-900/[0.06] dark:text-stone-400 dark:hover:bg-white/[0.08]"
            >
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          )}

          {onDetach && (
            <button
              type="button"
              onClick={onDetach}
              aria-label={`Detach ${bookmark.title}`}
              title="Detach from floor"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
            >
              <Unlink className="h-3.5 w-3.5" />
            </button>
          )}

          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label={`Remove ${bookmark.title}`}
              title="Remove bookmark"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Attribution Credit Box (Mandatory visibility for Credit Needed assets) */}
      {(bookmark.licenseTier === 'credit-req' || bookmark.attributionText) && (
        <div className="mt-2 rounded-lg border border-amber-600/20 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-950 dark:border-amber-400/20 dark:text-amber-200">
          {editingAttr ? (
            <form
              onSubmit={(e) => void handleSaveAttribution(e)}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={attrDraft}
                onChange={(e) => setAttrDraft(e.target.value)}
                placeholder="Author + source credit string"
                aria-label={`Attribution credit for ${bookmark.title}`}
                className="min-w-0 flex-1 rounded bg-white px-2 py-1 text-[11px] text-[#1C1B18] focus:outline-none dark:bg-[#14171E] dark:text-[#F2F0EB]"
              />
              <button
                type="submit"
                className="rounded bg-[#1C1B18] px-2 py-1 text-[10px] font-semibold text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]"
              >
                Save
              </button>
            </form>
          ) : (
            <div className="flex items-start justify-between gap-2">
              <span className="leading-snug">
                <strong className="font-semibold">Credit:</strong>{' '}
                {bookmark.attributionText || 'Log exact author attribution'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setAttrDraft(bookmark.attributionText ?? '');
                  setEditingAttr(true);
                }}
                className="shrink-0 text-[10px] font-semibold underline underline-offset-2 opacity-80 hover:opacity-100"
              >
                Edit
              </button>
            </div>
          )}
        </div>
      )}

      {/* 5-Point Commercial License Gate Checklist (Section 7) */}
      {expanded && (
        <div className="mt-2.5 space-y-1 border-t border-stone-900/10 pt-2 dark:border-white/10">
          {LICENSE_GATE_ITEMS.map((item) => {
            const checked = bookmark.checklist[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => void toggleBookmarkChecklist(bookmark.id, item.key)}
                aria-pressed={checked}
                className="flex w-full items-start gap-2 rounded-md py-0.5 text-left text-[11px] text-stone-700 transition-colors hover:text-[#1C1B18] dark:text-stone-300 dark:hover:text-white"
              >
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                    checked
                      ? 'border-emerald-600 bg-emerald-600 text-white'
                      : 'border-stone-400/70 dark:border-stone-600'
                  }`}
                >
                  {checked && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                </span>
                <span className="leading-snug">
                  <span>{item.label}</span>
                  {item.key === 'formatOptimized' && (
                    <span className="block text-[10px] text-stone-500 dark:text-stone-400">
                      {formatHint}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Inline Bookmark Notes (Section 4) */}
      {showNotes && (
        <div className="mt-2.5 border-t border-stone-900/10 pt-2.5 dark:border-white/10">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
            Resource Notes ({bookmarkNotes.length})
          </div>
          <InlineNotesList
            scope="bookmark"
            targetId={bookmark.id}
            notes={bookmarkNotes}
            compact
            placeholder="Record usage notes, asset path, or credit details..."
            emptyMessage="No notes on this bookmark yet."
          />
        </div>
      )}
    </div>
  );
}
