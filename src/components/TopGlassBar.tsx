import {
  ArrowLeft,
  Bookmark,
  Layers,
  Search,
  StickyNote,
  UnfoldVertical,
  User,
} from 'lucide-react';
import {
  useAppBuilderStore,
  type ActiveDrawer,
} from '../store/useAppBuilderStore';

export function TopGlassBar() {
  const activeDrawer = useAppBuilderStore((s) => s.activeDrawer);
  const setActiveDrawer = useAppBuilderStore((s) => s.setActiveDrawer);
  const selectedBuildingId = useAppBuilderStore((s) => s.selectedBuildingId);
  const buildings = useAppBuilderStore((s) => s.buildings);
  const selectBuilding = useAppBuilderStore((s) => s.selectBuilding);
  const explodedFloors = useAppBuilderStore((s) => s.explodedFloors);
  const toggleExplodedFloors = useAppBuilderStore(
    (s) => s.toggleExplodedFloors,
  );
  const notesCount = useAppBuilderStore((s) => s.notes.length);
  const bookmarksCount = useAppBuilderStore((s) => s.bookmarks.length);

  const selectedBuilding = buildings.find((b) => b.id === selectedBuildingId);

  const navActions: {
    id: ActiveDrawer;
    label: string;
    icon: typeof Search;
    count?: number;
  }[] = [
    { id: 'search', label: 'Search Atlas', icon: Search },
    { id: 'notes', label: 'Notes', icon: StickyNote, count: notesCount },
    {
      id: 'bookmarks',
      label: 'Bookmarks',
      icon: Bookmark,
      count: bookmarksCount,
    },
    { id: 'account', label: 'Account', icon: User },
  ];

  return (
    <header
      className="fixed inset-x-0 top-0 z-30 pointer-events-none pt-[env(safe-area-inset-top)]"
      aria-label="Workspace header"
    >
      <div className="mx-auto max-w-[1440px] px-3 pt-3 sm:px-5 sm:pt-4">
        <div className="pointer-events-auto flex items-center justify-between gap-2 rounded-2xl border border-stone-900/10 bg-[#FAF8F4]/95 px-2.5 py-1.5 shadow-[0_8px_30px_rgba(28,27,24,0.08)] dark:border-white/10 dark:bg-[#1E222B]/95 dark:shadow-[0_8px_30px_rgba(0,0,0,0.4)] sm:gap-3 sm:px-4">
          {/* Left: Brand & Mode Pill OR Level 2 Controls */}
          <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
            {selectedBuilding ? (
              <>
                <button
                  type="button"
                  onClick={() => selectBuilding(null)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-stone-900/12 bg-stone-900/[0.04] px-2.5 py-1 text-xs font-semibold text-[#1C1B18] transition-colors hover:bg-stone-900/[0.09] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 whitespace-nowrap dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F2F0EB] dark:hover:bg-white/[0.12] sm:px-3"
                >
                  <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                  <span className="sm:hidden">Space</span>
                  <span className="hidden sm:inline">Building Space</span>
                </button>

                <button
                  type="button"
                  onClick={toggleExplodedFloors}
                  aria-pressed={explodedFloors}
                  aria-label="Explode Floors"
                  title={explodedFloors ? 'Collapse Floors' : 'Explode Floors'}
                  className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 whitespace-nowrap sm:px-3 ${
                    explodedFloors
                      ? 'border-amber-600/40 bg-amber-500/15 text-amber-900 dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-200'
                      : 'border-stone-900/12 bg-stone-900/[0.04] text-[#1C1B18] hover:bg-stone-900/[0.09] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#F2F0EB] dark:hover:bg-white/[0.12]'
                  }`}
                >
                  <UnfoldVertical className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">Explode Floors</span>
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1C1B18] text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]"
                    aria-hidden="true"
                  >
                    <Layers className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                  <span className="font-[var(--font-display)] text-sm font-bold tracking-tight text-[#1C1B18] whitespace-nowrap dark:text-[#F2F0EB] sm:text-base">
                    App Builder
                  </span>
                </div>

                <span
                  className="hidden h-4 w-px bg-stone-900/12 dark:bg-white/15 sm:inline-block"
                  aria-hidden="true"
                />

                <span
                  className="hidden items-center rounded-full border border-stone-900/10 bg-stone-900/[0.04] px-3 py-1 text-xs font-medium text-stone-700 whitespace-nowrap dark:border-white/10 dark:bg-white/[0.06] dark:text-stone-300 sm:inline-flex"
                  data-testid="mode-pill"
                >
                  Building Space
                </span>
              </>
            )}
          </div>

          {/* Right: Utility Icon Buttons (min 44x44 touch targets) */}
          <nav
            className="flex items-center gap-0.5 shrink-0 sm:gap-1"
            aria-label="Workspace tools"
          >
            {navActions.map((item) => {
              const Icon = item.icon;
              const isActive = activeDrawer === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveDrawer(item.id)}
                  aria-label={item.label}
                  aria-pressed={isActive}
                  title={item.label}
                  className={`relative flex h-11 w-11 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 ${
                    isActive
                      ? 'bg-[#1C1B18] text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]'
                      : 'text-stone-700 hover:bg-stone-900/[0.06] hover:text-[#1C1B18] dark:text-stone-300 dark:hover:bg-white/[0.08] dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
                  {typeof item.count === 'number' && item.count > 0 && (
                    <span
                      className={`absolute top-1.5 right-1.5 min-w-[16px] rounded-full px-1 text-center font-mono text-[10px] font-semibold leading-4 tabular-nums ${
                        isActive
                          ? 'bg-amber-500 text-stone-950'
                          : 'bg-stone-900/10 text-stone-700 dark:bg-white/15 dark:text-stone-200'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
