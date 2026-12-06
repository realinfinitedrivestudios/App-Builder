import { HardDriveDownload, Moon, Plus, Sun } from 'lucide-react';
import { useAppBuilderStore } from '../store/useAppBuilderStore';

export function BottomActionDock() {
  const theme = useAppBuilderStore((s) => s.theme);
  const toggleTheme = useAppBuilderStore((s) => s.toggleTheme);
  const setNewBuildingModalOpen = useAppBuilderStore(
    (s) => s.setNewBuildingModalOpen,
  );
  const activeDrawer = useAppBuilderStore((s) => s.activeDrawer);
  const setActiveDrawer = useAppBuilderStore((s) => s.setActiveDrawer);

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 pointer-events-none pb-[env(safe-area-inset-bottom)]"
      role="region"
      aria-label="Primary actions"
    >
      <div className="flex justify-center px-3 pb-4 sm:pb-5">
        <div className="pointer-events-auto inline-flex items-center gap-1.5 rounded-2xl border border-stone-900/12 bg-[#FAF8F4]/95 p-1.5 shadow-[0_12px_36px_rgba(28,27,24,0.14)] dark:border-white/12 dark:bg-[#1E222B]/95 dark:shadow-[0_12px_36px_rgba(0,0,0,0.45)]">
          <button
            type="button"
            onClick={() => setNewBuildingModalOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1C1B18] px-4 py-2 text-sm font-semibold text-[#F4F1EA] transition-transform hover:bg-stone-800 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 whitespace-nowrap dark:bg-[#F2F0EB] dark:text-[#161920] dark:hover:bg-white"
          >
            <Plus className="h-4 w-4 shrink-0" strokeWidth={2.5} />
            <span>New Building</span>
          </button>

          <span
            className="h-6 w-px bg-stone-900/10 dark:bg-white/10"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={() => setActiveDrawer('backup')}
            aria-label="Backup workspace"
            aria-pressed={activeDrawer === 'backup'}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 whitespace-nowrap ${
              activeDrawer === 'backup'
                ? 'bg-stone-900/10 text-[#1C1B18] dark:bg-white/15 dark:text-white'
                : 'text-stone-700 hover:bg-stone-900/[0.06] hover:text-[#1C1B18] dark:text-stone-300 dark:hover:bg-white/[0.08] dark:hover:text-white'
            }`}
          >
            <HardDriveDownload className="h-4 w-4 shrink-0" strokeWidth={2} />
            <span>Backup</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleTheme()}
            aria-label={
              theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'
            }
            title={theme === 'light' ? 'Dark studio' : 'Warm paper'}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-stone-700 transition-colors hover:bg-stone-900/[0.06] hover:text-[#1C1B18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 dark:text-stone-300 dark:hover:bg-white/[0.08] dark:hover:text-white"
          >
            {theme === 'light' ? (
              <Moon className="h-[18px] w-[18px]" strokeWidth={2} />
            ) : (
              <Sun className="h-[18px] w-[18px]" strokeWidth={2} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
