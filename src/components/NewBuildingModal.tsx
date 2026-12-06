import { useEffect, useState } from 'react';
import { Check, Layers, X } from 'lucide-react';
import {
  BUILDING_ACCENT_SWATCHES,
  GENRE_TEMPLATES,
  GENRE_TEMPLATE_MAP,
} from '../data/resourceAtlas';
import { useAppBuilderStore } from '../store/useAppBuilderStore';
import {
  CreateBuildingInputSchema,
  type BuildingGenre,
  type TargetPlatform,
} from '../types/schema';

const PLATFORM_OPTIONS: { value: TargetPlatform; label: string }[] = [
  { value: 'web', label: 'Web' },
  { value: 'android', label: 'Android' },
  { value: 'both', label: 'Both' },
];

export function NewBuildingModal() {
  const isOpen = useAppBuilderStore((s) => s.isNewBuildingModalOpen);
  const setOpen = useAppBuilderStore((s) => s.setNewBuildingModalOpen);
  const createBuilding = useAppBuilderStore((s) => s.createBuilding);
  const selectBuilding = useAppBuilderStore((s) => s.selectBuilding);

  const [name, setName] = useState('');
  const [concept, setConcept] = useState('');
  const [platform, setPlatform] = useState<TargetPlatform>('both');
  const [genre, setGenre] = useState<BuildingGenre>('game');
  const [accentColor, setAccentColor] = useState<string>(
    GENRE_TEMPLATE_MAP.game.defaultAccent,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, setOpen]);

  if (!isOpen) return null;

  const activeTemplate = GENRE_TEMPLATE_MAP[genre];

  const handleSelectGenre = (nextGenre: BuildingGenre) => {
    setGenre(nextGenre);
    setAccentColor(GENRE_TEMPLATE_MAP[nextGenre].defaultAccent);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = CreateBuildingInputSchema.safeParse({
      name,
      concept,
      genre,
      platform,
      accentColor,
    });

    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ?? 'Check building details.',
      );
      return;
    }

    setErrorMessage(null);
    const created = await createBuilding(parsed.data);
    setName('');
    setConcept('');
    setGenre('game');
    setPlatform('both');
    setAccentColor(GENRE_TEMPLATE_MAP.game.defaultAccent);
    selectBuilding(created.id);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-building-title"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-stone-900/12 bg-[#FAF8F4] shadow-2xl dark:border-white/12 dark:bg-[#1C2029]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-stone-900/10 px-6 py-4 dark:border-white/10">
          <div>
            <h2
              id="new-building-title"
              className="text-lg font-bold text-[#1C1B18] dark:text-[#F2F0EB]"
            >
              New Building
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Spawn a tailored floor stack from a genre template.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close new building modal"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-500 transition-colors hover:bg-stone-900/[0.06] hover:text-[#1C1B18] dark:text-stone-400 dark:hover:bg-white/[0.08] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-1 flex-col overflow-y-auto"
          noValidate
        >
          <div className="grid gap-6 p-6 md:grid-cols-[1.2fr_1fr]">
            {/* Left Column: Inputs & Genre Picker */}
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="building-name-input"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  App Name
                </label>
                <input
                  id="building-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="e.g. Canvas Forge"
                  autoFocus
                  className="mt-1.5 w-full rounded-xl border border-stone-900/15 bg-white px-3.5 py-2.5 text-sm text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB]"
                />
                {errorMessage && (
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                  >
                    {errorMessage}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="building-concept-input"
                  className="block text-xs font-semibold text-stone-700 dark:text-stone-300"
                >
                  Core Concept
                </label>
                <textarea
                  id="building-concept-input"
                  rows={2}
                  value={concept}
                  onChange={(e) => setConcept(e.target.value)}
                  placeholder="One-line summary of what this app does."
                  className="mt-1.5 w-full resize-none rounded-xl border border-stone-900/15 bg-white px-3.5 py-2 text-sm text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB]"
                />
              </div>

              {/* Target Platform + Accent Swatch Row */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="min-w-[196px] flex-1">
                  <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Target Platform
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Target Platform"
                    className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl border border-stone-900/10 bg-stone-900/[0.04] p-1 dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    {PLATFORM_OPTIONS.map((opt) => {
                      const active = platform === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setPlatform(opt.value)}
                          className={`min-h-[36px] rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-white text-[#1C1B18] shadow-xs dark:bg-[#2A303D] dark:text-[#F2F0EB]'
                              : 'text-stone-600 hover:text-[#1C1B18] dark:text-stone-400 dark:hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="shrink-0">
                  <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                    Accent Color
                  </span>
                  <div className="mt-2 flex items-center gap-2">
                    {BUILDING_ACCENT_SWATCHES.map((swatch) => {
                      const selected = accentColor === swatch.hex;
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          onClick={() => setAccentColor(swatch.hex)}
                          aria-label={`Select ${swatch.name} accent`}
                          aria-pressed={selected}
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 ${
                            selected
                              ? 'ring-2 ring-stone-900 ring-offset-2 ring-offset-[#FAF8F4] dark:ring-white dark:ring-offset-[#1C2029]'
                              : ''
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        >
                          {selected && (
                            <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Genre Templates */}
              <div>
                <span className="block text-xs font-semibold text-stone-700 dark:text-stone-300">
                  App Genre
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {GENRE_TEMPLATES.map((tpl) => {
                    const selected = genre === tpl.genre;
                    return (
                      <button
                        key={tpl.genre}
                        type="button"
                        onClick={() => handleSelectGenre(tpl.genre)}
                        aria-pressed={selected}
                        className={`flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition-colors ${
                          selected
                            ? 'border-[#1C1B18] bg-[#1C1B18]/[0.05] dark:border-[#F2F0EB] dark:bg-white/[0.08]'
                            : 'border-stone-900/10 bg-white hover:border-stone-900/25 dark:border-white/10 dark:bg-[#14171E] dark:hover:border-white/25'
                        }`}
                      >
                        <span className="text-xs font-semibold text-[#1C1B18] dark:text-[#F2F0EB]">
                          {tpl.label}
                        </span>
                        <span className="mt-0.5 font-mono text-[11px] tabular-nums text-stone-500 dark:text-stone-400">
                          {tpl.floors.length}{' '}
                          {tpl.floors.length === 1 ? 'floor' : 'floors'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Column: Starting Floor Preview */}
            <div className="flex flex-col rounded-xl border border-stone-900/10 bg-white/75 p-4 dark:border-white/10 dark:bg-[#14171E]/80">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1C1B18] dark:text-[#F2F0EB]">
                  <Layers className="h-3.5 w-3.5 text-stone-500" />
                  <span>Starting Floors</span>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-stone-500 dark:text-stone-400">
                  {activeTemplate.floors.length} tiers
                </span>
              </div>
              <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
                {activeTemplate.hint}
              </p>

              <ol className="mt-3 flex-1 space-y-1.5">
                {[...activeTemplate.floors]
                  .map((floor, idx) => ({ floor, idx }))
                  .reverse()
                  .map(({ floor, idx }) => (
                    <li
                      key={`${activeTemplate.genre}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-stone-900/15 px-2.5 py-1.5 text-xs dark:border-white/15"
                    >
                      <span className="truncate font-medium text-[#1C1B18] dark:text-[#F2F0EB]">
                        {floor.name}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-stone-500 dark:text-stone-400">
                        F{idx + 1} · {floor.architectureStyle}
                      </span>
                    </li>
                  ))}
              </ol>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="flex items-center justify-end gap-2.5 border-t border-stone-900/10 px-6 py-4 dark:border-white/10">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="min-h-[44px] rounded-xl px-4 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-900/[0.06] dark:text-stone-300 dark:hover:bg-white/[0.08]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[#1C1B18] px-5 text-sm font-semibold text-[#F4F1EA] transition-colors hover:bg-stone-800 dark:bg-[#F2F0EB] dark:text-[#161920] dark:hover:bg-white"
            >
              Create Building
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
