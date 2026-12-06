import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Compass,
  ExternalLink,
  Layers,
  Loader2,
  Paperclip,
  Scale,
  Search,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CATEGORY_DEEP_LINKS,
  buildDeepLinkUrl,
} from '../data/deepLinks';
import {
  CATEGORY_META_MAP,
  RESOURCE_ATLAS,
  RESOURCE_CATEGORIES,
} from '../data/resourceAtlas';
import {
  executeFederatedLiveSearch,
  type FederatedSearchResponse,
  type FederatedSearchResult,
} from '../services/federatedSearch';
import {
  dexieApiCacheAdapter,
  useAppBuilderStore,
  type BookmarkResultInput,
} from '../store/useAppBuilderStore';
import type { ResourceCategory } from '../types/schema';
import { filterAtlasResources } from '../utils/buildingLogic';
import {
  LIVE_API_CATEGORIES,
  sanitizeExternalUrl,
} from '../utils/openExternalUrl';

interface FederatedSearchPanelProps {
  initialCategory: ResourceCategory | 'all';
  onConsumeInitialCategory: () => void;
  onClose: () => void;
}

const CATEGORY_PLACEHOLDERS: Record<ResourceCategory, string> = {
  blueprint: 'Search wireframe, flowchart, UX tools...',
  theme: 'Search palettes, glass UI, contrast tools...',
  fonts: 'Search Fontsource fonts (e.g. Inter, Mono)...',
  icons: 'Search Iconify SVG icons (e.g. sword, home)...',
  'art-motion': 'Search Openverse commercial photos & art...',
  '2d-3d': 'Search Poly Haven, ambientCG, Sketchfab...',
  audio: 'Search Openverse audio, SFX, loops...',
  'data-launch': 'Search free APIs, Squoosh, launch tools...',
};

export function FederatedSearchPanel({
  initialCategory,
  onConsumeInitialCategory,
  onClose,
}: FederatedSearchPanelProps) {
  const buildings = useAppBuilderStore((s) => s.buildings);
  const bookmarks = useAppBuilderStore((s) => s.bookmarks);
  const selectedBuildingId = useAppBuilderStore((s) => s.selectedBuildingId);
  const selectedModuleId = useAppBuilderStore((s) => s.selectedModuleId);
  const searchTargetModule = useAppBuilderStore((s) => s.searchTargetModule);
  const setSearchTargetModule = useAppBuilderStore(
    (s) => s.setSearchTargetModule,
  );
  const saveBookmarkFromResult = useAppBuilderStore(
    (s) => s.saveBookmarkFromResult,
  );
  const attachResultToModule = useAppBuilderStore(
    (s) => s.attachResultToModule,
  );

  // Unified search bar per category (8 categories from Section 3.2)
  const [category, setCategory] = useState<ResourceCategory>(
    initialCategory === 'all' ? 'icons' : initialCategory,
  );
  const [query, setQuery] = useState('');
  const [showNoCredit, setShowNoCredit] = useState(true);
  const [showCreditReq, setShowCreditReq] = useState(true);

  // Explicit-submit live API state
  const [isSearchingLive, setIsSearchingLive] = useState(false);
  const [liveResponse, setLiveResponse] =
    useState<FederatedSearchResponse | null>(null);
  const [hasSubmittedLive, setHasSubmittedLive] = useState(false);

  // Consume initial category triggered by "Find Assets" on a building floor
  useEffect(() => {
    if (initialCategory !== 'all') {
      setCategory(initialCategory);
      setLiveResponse(null);
      setHasSubmittedLive(false);
      onConsumeInitialCategory();
    }
  }, [initialCategory, onConsumeInitialCategory]);

  // Resolve target building + floor for the "Attach" button on every result card
  const resolvedTarget = useMemo(() => {
    if (searchTargetModule) {
      const b = buildings.find((item) => item.id === searchTargetModule.buildingId);
      const m = b?.modules.find((mod) => mod.id === searchTargetModule.moduleId);
      if (b && m) return { building: b, module: m };
    }
    const fallbackBuilding =
      buildings.find((item) => item.id === selectedBuildingId) ?? buildings[0];
    if (!fallbackBuilding) return null;
    const fallbackModule =
      fallbackBuilding.modules.find((mod) => mod.id === selectedModuleId) ??
      fallbackBuilding.modules.find((mod) => mod.category === category) ??
      fallbackBuilding.modules[0];
    if (!fallbackModule) return null;
    return { building: fallbackBuilding, module: fallbackModule };
  }, [
    buildings,
    searchTargetModule,
    selectedBuildingId,
    selectedModuleId,
    category,
  ]);

  const supportsLiveApi = LIVE_API_CATEGORIES.has(category);
  const deepLinks = CATEGORY_DEEP_LINKS[category];

  // Layer 2: Instant Offline Atlas Search (100% offline, filters live as you type)
  const offlineAtlasResults = useMemo<FederatedSearchResult[]>(() => {
    const filtered = filterAtlasResources(RESOURCE_ATLAS, {
      query,
      category,
      showNoCredit,
      showCreditReq,
    });
    return filtered.map((item) => ({
      id: item.id,
      title: item.name,
      url: item.url,
      source: 'Offline Atlas',
      category: item.category,
      licenseTier: item.licenseTier,
      licenseName: item.licenseName,
      licenseUrl: item.licenseUrl,
      attributionText:
        item.licenseTier === 'credit-req'
          ? `${item.name} (${item.licenseName}) — ${item.url}`
          : undefined,
      subtitle: item.hint,
      origin: 'atlas',
    }));
  }, [query, category, showNoCredit, showCreditReq]);

  // Filter live results client-side immediately if user toggles license pills after searching
  const filteredLiveResults = useMemo(() => {
    if (!liveResponse) return [];
    return liveResponse.results.filter((item) => {
      if (item.licenseTier === 'no-credit' && !showNoCredit) return false;
      if (item.licenseTier === 'credit-req' && !showCreditReq) return false;
      return true;
    });
  }, [liveResponse, showNoCredit, showCreditReq]);

  // Map saved bookmarks & attached URLs on the active target floor for button states
  const bookmarkedUrls = useMemo(
    () => new Set(bookmarks.map((b) => b.url)),
    [bookmarks],
  );

  const attachedUrlsOnTarget = useMemo(() => {
    const set = new Set<string>();
    if (!resolvedTarget) return set;
    const idSet = new Set(resolvedTarget.module.attachedBookmarkIds);
    for (const bm of bookmarks) {
      if (idSet.has(bm.id)) set.add(bm.url);
    }
    return set;
  }, [resolvedTarget, bookmarks]);

  const handleCategorySwitch = (nextCat: ResourceCategory) => {
    setCategory(nextCat);
    setLiveResponse(null);
    setHasSubmittedLive(false);
  };

  // Layer 1: Fire Live Keyless APIs ONLY on explicit Submit / Enter
  const handleSubmitLiveSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportsLiveApi) return;

    setIsSearchingLive(true);
    setHasSubmittedLive(true);
    try {
      const resp = await executeFederatedLiveSearch(
        {
          category,
          query,
          showNoCredit,
          showCreditReq,
        },
        dexieApiCacheAdapter,
      );
      setLiveResponse(resp);
    } finally {
      setIsSearchingLive(false);
    }
  };

  const toBookmarkInput = (item: FederatedSearchResult): BookmarkResultInput => ({
    title: item.title,
    url: item.url,
    source: item.source,
    category: item.category,
    licenseTier: item.licenseTier,
    licenseName: item.licenseName,
    licenseUrl: item.licenseUrl,
    attributionText: item.attributionText,
    thumbnailUrl: item.thumbnailUrl,
  });

  // Required API attribution footers for current category (Section 3.2)
  const requiredFooters = useMemo(() => {
    if (liveResponse?.requiredFooters.length) {
      return liveResponse.requiredFooters;
    }
    if (category === 'art-motion' || category === 'audio') {
      return [{ label: 'Powered by Openverse', url: 'https://openverse.org/' }];
    }
    if (category === '2d-3d') {
      return [{ label: 'Powered by Poly Haven', url: 'https://polyhaven.com/' }];
    }
    return [];
  }, [category, liveResponse]);

  const catMeta = CATEGORY_META_MAP[category];

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-stone-900/10 px-5 py-4 dark:border-white/10">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
            Federated Asset Search
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {catMeta.label} · Commercial-safe only
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Resource Search"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-900/[0.06] dark:text-stone-400 dark:hover:bg-white/[0.08]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* 8 Category Selector Tabs */}
      <div className="border-b border-stone-900/10 px-5 py-2.5 dark:border-white/10">
        <div
          role="tablist"
          aria-label="Asset categories"
          className="flex gap-1.5 overflow-x-auto pb-0.5"
        >
          {RESOURCE_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            const hasLive = LIVE_API_CATEGORIES.has(cat.id);
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleCategorySwitch(cat.id)}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1C1B18] text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]'
                    : 'bg-stone-900/[0.05] text-stone-600 hover:bg-stone-900/10 dark:bg-white/[0.06] dark:text-stone-300 dark:hover:bg-white/[0.12]'
                }`}
              >
                <span>{cat.shortLabel}</span>
                {hasLive && (
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? 'bg-amber-400 dark:bg-amber-600' : 'bg-emerald-500'
                    }`}
                    title="Includes Live Keyless API"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Category Search Bar + Dual Color-Coded License Filter Toggles */}
      <div className="space-y-3 border-b border-stone-900/10 px-5 py-3.5 dark:border-white/10">
        <form
          onSubmit={(e) => void handleSubmitLiveSearch(e)}
          className="flex items-center gap-2"
        >
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={CATEGORY_PLACEHOLDERS[category]}
              aria-label={`Search ${catMeta.label}`}
              className="w-full rounded-xl border border-stone-900/15 bg-white py-2.5 pl-9 pr-3 text-sm text-[#1C1B18] placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-white/15 dark:bg-[#14171E] dark:text-[#F2F0EB]"
            />
          </div>
          {supportsLiveApi && (
            <button
              type="submit"
              disabled={isSearchingLive}
              aria-label="Search live APIs"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#1C1B18] px-3.5 text-xs font-semibold text-[#F4F1EA] transition-colors hover:bg-stone-800 disabled:opacity-60 whitespace-nowrap dark:bg-[#F2F0EB] dark:text-[#161920] dark:hover:bg-white"
            >
              {isSearchingLive ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>Search Live</span>
            </button>
          )}
        </form>

        {/* Mandatory Dual Color-Coded License Filter Toggles (Section 3.1) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNoCredit((v) => !v)}
              aria-pressed={showNoCredit}
              className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                showNoCredit
                  ? 'border-emerald-600/40 bg-emerald-600/12 text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                  : 'border-stone-900/12 bg-transparent text-stone-500 dark:border-white/12 dark:text-stone-400'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full bg-[#16A34A]"
                aria-hidden="true"
              />
              <span>No Credit Needed</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCreditReq((v) => !v)}
              aria-pressed={showCreditReq}
              className={`inline-flex min-h-[36px] items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap ${
                showCreditReq
                  ? 'border-amber-600/40 bg-amber-600/12 text-amber-800 dark:border-amber-400/40 dark:bg-amber-500/15 dark:text-amber-300'
                  : 'border-stone-900/12 bg-transparent text-stone-500 dark:border-white/12 dark:text-stone-400'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full bg-[#D97706]"
                aria-hidden="true"
              />
              <span>Credit Needed</span>
            </button>
          </div>

          <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
            NC/ND blocked
          </span>
        </div>

        {/* Active Floor Target Picker for 1-Tap Attach */}
        {resolvedTarget && (
          <div className="flex items-center gap-2 rounded-xl border border-stone-900/10 bg-stone-900/[0.03] px-2.5 py-1.5 text-xs dark:border-white/10 dark:bg-white/[0.04]">
            <Layers className="h-3.5 w-3.5 shrink-0 text-stone-500" />
            <span className="shrink-0 font-medium text-stone-600 dark:text-stone-400">
              Attach to:
            </span>
            <select
              aria-label="Target floor for attaching assets"
              value={`${resolvedTarget.building.id}::${resolvedTarget.module.id}`}
              onChange={(e) => {
                const [bId, mId] = e.target.value.split('::');
                if (bId && mId) {
                  setSearchTargetModule({ buildingId: bId, moduleId: mId });
                }
              }}
              className="min-w-0 flex-1 truncate rounded-md bg-transparent py-0.5 text-xs font-semibold text-[#1C1B18] focus:outline-none dark:text-[#F2F0EB]"
            >
              {buildings.map((b) => (
                <optgroup key={b.id} label={b.name}>
                  {[...b.modules]
                    .sort((a, c) => a.floorIndex - c.floorIndex)
                    .map((mod) => (
                      <option
                        key={mod.id}
                        value={`${b.id}::${mod.id}`}
                        className="bg-white text-[#1C1B18] dark:bg-[#1E222B] dark:text-[#F2F0EB]"
                      >
                        {b.name} · F{mod.floorIndex + 1} {mod.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Scrollable Body: Layer 3 Deep Links -> Layer 1 Live API Results -> Layer 2 Offline Atlas */}
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        {/* Layer 3: Pre-Filled Deep-Link Redirect Chips */}
        <section aria-label="External site search chips">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
            <span className="inline-flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5" />
              <span>Quick Site Redirects</span>
            </span>
            {query.trim() && (
              <span className="font-mono normal-case text-amber-700 dark:text-amber-400">
                q=&quot;{query.trim()}&quot;
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {deepLinks
              .filter(
                (chip) =>
                  (chip.licenseTier === 'no-credit' && showNoCredit) ||
                  (chip.licenseTier === 'credit-req' && showCreditReq),
              )
              .map((chip) => (
                <a
                  key={chip.id}
                  href={sanitizeExternalUrl(buildDeepLinkUrl(chip, query))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-stone-900/12 bg-white px-2.5 py-1 text-xs font-medium text-[#1C1B18] transition-colors hover:border-stone-900/30 hover:bg-stone-900/[0.04] dark:border-white/12 dark:bg-[#14171E] dark:text-[#F2F0EB] dark:hover:border-white/30 dark:hover:bg-white/[0.06]"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      chip.licenseTier === 'no-credit'
                        ? 'bg-[#16A34A]'
                        : 'bg-[#D97706]'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{chip.label}</span>
                  <ExternalLink className="h-3 w-3 text-stone-400" />
                </a>
              ))}
          </div>
        </section>

        {/* Layer 1: Live Keyless API Results (Explicit Submit Only) */}
        {supportsLiveApi && (
          <section aria-label="Live federated API results">
            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
              <span>Live API Results</span>
              {liveResponse && (
                <span className="font-mono normal-case tabular-nums">
                  {filteredLiveResults.length} found
                  {liveResponse.fromCache ? ' · Cached' : ''}
                </span>
              )}
            </div>

            {isSearchingLive ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-stone-900/10 bg-white/70 py-6 text-xs text-stone-600 dark:border-white/10 dark:bg-[#14171E] dark:text-stone-300">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Querying commercial-free APIs…</span>
              </div>
            ) : !hasSubmittedLive ? (
              <div className="rounded-xl border border-dashed border-stone-900/15 px-4 py-3 text-xs text-stone-500 dark:border-white/15 dark:text-stone-400">
                Press <strong className="font-semibold">Enter</strong> or click{' '}
                <strong className="font-semibold">Search Live</strong> to query
                free keyless APIs (cached 30 min).
              </div>
            ) : (
              <>
                {liveResponse?.notice && (
                  <div className="mb-2 flex items-center gap-2 rounded-xl border border-amber-600/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:border-amber-400/25 dark:text-amber-200">
                    <WifiOff className="h-3.5 w-3.5 shrink-0" />
                    <span>{liveResponse.notice}</span>
                  </div>
                )}

                {filteredLiveResults.length > 0 ? (
                  <div className="space-y-2">
                    {filteredLiveResults.map((item) => (
                      <ResultCard
                        key={item.id}
                        item={item}
                        isSaved={bookmarkedUrls.has(item.url)}
                        isAttached={attachedUrlsOnTarget.has(item.url)}
                        canAttach={Boolean(resolvedTarget)}
                        onBookmark={() =>
                          void saveBookmarkFromResult(toBookmarkInput(item))
                        }
                        onAttach={() => {
                          if (!resolvedTarget) return;
                          void attachResultToModule(
                            resolvedTarget.building.id,
                            resolvedTarget.module.id,
                            toBookmarkInput(item),
                          );
                        }}
                      />
                    ))}
                  </div>
                ) : !liveResponse?.notice ? (
                  <p className="rounded-xl border border-dashed border-stone-900/15 p-4 text-center text-xs text-stone-500 dark:border-white/15 dark:text-stone-400">
                    No matching live results for the active license filters.
                  </p>
                ) : null}
              </>
            )}
          </section>
        )}

        {/* Layer 2: Instant Offline Atlas Results */}
        <section aria-label="Offline Resource Atlas results">
          <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
            <span>Offline Resource Atlas</span>
            <span className="font-mono normal-case tabular-nums">
              {offlineAtlasResults.length} verified
            </span>
          </div>

          {offlineAtlasResults.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-900/15 p-5 text-center text-xs text-stone-500 dark:border-white/15 dark:text-stone-400">
              No offline atlas matches. Try another keyword or enable both
              license toggles.
            </div>
          ) : (
            <div className="space-y-2">
              {offlineAtlasResults.map((item) => (
                <ResultCard
                  key={item.id}
                  item={item}
                  isSaved={bookmarkedUrls.has(item.url)}
                  isAttached={attachedUrlsOnTarget.has(item.url)}
                  canAttach={Boolean(resolvedTarget)}
                  onBookmark={() =>
                    void saveBookmarkFromResult(toBookmarkInput(item))
                  }
                  onAttach={() => {
                    if (!resolvedTarget) return;
                    void attachResultToModule(
                      resolvedTarget.building.id,
                      resolvedTarget.module.id,
                      toBookmarkInput(item),
                    );
                  }}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Required API Attribution Footers (Section 3.2) */}
      {requiredFooters.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-900/10 bg-stone-900/[0.025] px-5 py-2.5 text-[11px] text-stone-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-stone-400">
          <div className="flex flex-wrap items-center gap-3">
            {requiredFooters.map((footer) => (
              <a
                key={footer.label}
                href={sanitizeExternalUrl(footer.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-stone-700 underline-offset-2 hover:underline dark:text-stone-300"
              >
                <span>{footer.label}</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            ))}
          </div>
          <span>Zero NC / ND / Editorial</span>
        </div>
      )}
    </>
  );
}

// ============================================================================
// UNIFIED RESULT CARD (Section 3.3: Open, Bookmark, Attach)
// ============================================================================

function ResultCard({
  item,
  isSaved,
  isAttached,
  canAttach,
  onBookmark,
  onAttach,
}: {
  item: FederatedSearchResult;
  isSaved: boolean;
  isAttached: boolean;
  canAttach: boolean;
  onBookmark: () => void;
  onAttach: () => void;
}) {
  const safeUrl = sanitizeExternalUrl(item.url);
  const safeLicenseUrl = item.licenseUrl
    ? sanitizeExternalUrl(item.licenseUrl)
    : null;

  return (
    <div className="rounded-xl border border-stone-900/10 bg-white p-3 transition-colors dark:border-white/10 dark:bg-[#14171E]">
      <div className="flex items-start gap-2.5">
        {item.thumbnailUrl && (
          <img
            src={sanitizeExternalUrl(item.thumbnailUrl)}
            alt=""
            loading="lazy"
            className="h-11 w-11 shrink-0 rounded-lg border border-stone-900/10 bg-stone-100 object-contain p-1 dark:border-white/10 dark:bg-white/10"
          />
        )}

        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-[#1C1B18] dark:text-[#F2F0EB]">
            {item.title}
          </div>

          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
            <span>{item.source}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-semibold">
              <span
                className={`h-2 w-2 rounded-full ${
                  item.licenseTier === 'no-credit'
                    ? 'bg-[#16A34A]'
                    : 'bg-[#D97706]'
                }`}
                aria-hidden="true"
              />
              <span
                className={
                  item.licenseTier === 'no-credit'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }
              >
                {item.licenseTier === 'no-credit' ? 'No Credit' : 'Credit Req.'}{' '}
                ({item.licenseName})
              </span>
            </span>
            {safeLicenseUrl && safeLicenseUrl !== '#' && (
              <a
                href={safeLicenseUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`License details for ${item.title}`}
                className="inline-flex items-center gap-0.5 text-stone-500 underline underline-offset-2 hover:text-[#1C1B18] dark:text-stone-400 dark:hover:text-white"
              >
                <Scale className="h-3 w-3" />
                <span>License</span>
              </a>
            )}
          </div>

          {item.subtitle && (
            <p className="mt-1 line-clamp-2 text-xs text-stone-600 dark:text-stone-400">
              {item.subtitle}
            </p>
          )}
        </div>
      </div>

      {/* 3 Tactile Result Card Actions (Section 3.3): Open, Bookmark, Attach */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-stone-900/8 pt-2 dark:border-white/8">
        <a
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${item.title}`}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-900/12 px-2.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-900/[0.05] dark:border-white/12 dark:text-stone-200 dark:hover:bg-white/[0.08]"
        >
          <span>Open</span>
          <ExternalLink className="h-3 w-3" />
        </a>

        <button
          type="button"
          onClick={onBookmark}
          aria-label={
            isSaved ? `${item.title} bookmarked` : `Bookmark ${item.title}`
          }
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
            isSaved
              ? 'border-emerald-600/30 bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/30 dark:text-emerald-300'
              : 'border-stone-900/12 text-stone-700 hover:bg-stone-900/[0.05] dark:border-white/12 dark:text-stone-200 dark:hover:bg-white/[0.08]'
          }`}
        >
          {isSaved ? (
            <BookmarkCheck className="h-3.5 w-3.5" />
          ) : (
            <Bookmark className="h-3.5 w-3.5" />
          )}
          <span>{isSaved ? 'Saved' : 'Bookmark'}</span>
        </button>

        <button
          type="button"
          onClick={onAttach}
          disabled={!canAttach}
          aria-label={
            isAttached
              ? `${item.title} attached to floor`
              : `Attach ${item.title} to floor`
          }
          className={`ml-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors disabled:opacity-40 ${
            isAttached
              ? 'bg-emerald-600 text-white'
              : 'bg-[#1C1B18] text-[#F4F1EA] hover:bg-stone-800 dark:bg-[#F2F0EB] dark:text-[#161920] dark:hover:bg-white'
          }`}
        >
          {isAttached ? (
            <>
              <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
              <span>Attached</span>
            </>
          ) : (
            <>
              <Paperclip className="h-3.5 w-3.5" />
              <span>Attach</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
