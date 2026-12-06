import {
  isCommercialSafeLicense,
  type LicenseTier,
  type ResourceCategory,
} from '../types/schema';

export interface FederatedSearchResult {
  id: string;
  title: string;
  url: string;
  source: string;
  category: ResourceCategory;
  licenseTier: LicenseTier;
  licenseName: string;
  licenseUrl?: string;
  attributionText?: string;
  thumbnailUrl?: string;
  subtitle?: string;
  origin: 'live' | 'atlas';
}

export interface FederatedSearchOptions {
  category: ResourceCategory;
  query: string;
  showNoCredit: boolean;
  showCreditReq: boolean;
}

export interface FederatedSearchResponse {
  results: FederatedSearchResult[];
  fromCache: boolean;
  sourcesQueried: string[];
  /** Footers required by Section 3.2 API attribution terms */
  requiredFooters: { label: string; url: string }[];
  notice?: string;
}

export interface CacheAdapter {
  get: <T>(key: string) => Promise<T | null>;
  set: <T>(key: string, value: T, ttlMs: number) => Promise<void>;
}

export const THIRTY_MIN_MS = 30 * 60 * 1000;
export const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

// In-memory L1 cache layered ahead of IndexedDB L2 cache
const memoryCache = new Map<string, { value: unknown; expiresAt: number }>();

const ICONIFY_GREEN_PREFIXES = [
  'lucide',
  'ph',
  'tabler',
  'heroicons',
  'iconoir',
  'feather',
  'ri',
  'material-symbols',
] as const;

const ICONIFY_PREFIX_META: Record<
  string,
  {
    source: string;
    licenseTier: LicenseTier;
    licenseName: string;
    licenseUrl: string;
    pageUrl: (name: string) => string;
  }
> = {
  lucide: {
    source: 'Lucide (Iconify)',
    licenseTier: 'no-credit',
    licenseName: 'ISC',
    licenseUrl: 'https://lucide.dev/license',
    pageUrl: (name) => `https://lucide.dev/icons/${encodeURIComponent(name)}`,
  },
  ph: {
    source: 'Phosphor (Iconify)',
    licenseTier: 'no-credit',
    licenseName: 'MIT',
    licenseUrl: 'https://github.com/phosphor-icons/core/blob/main/LICENSE',
    pageUrl: (name) => `https://icon-sets.iconify.design/ph/${encodeURIComponent(name)}/`,
  },
  tabler: {
    source: 'Tabler (Iconify)',
    licenseTier: 'no-credit',
    licenseName: 'MIT',
    licenseUrl: 'https://github.com/tabler/tabler-icons/blob/main/LICENSE',
    pageUrl: (name) => `https://tabler.io/icons/icon/${encodeURIComponent(name)}`,
  },
  heroicons: {
    source: 'Heroicons (Iconify)',
    licenseTier: 'no-credit',
    licenseName: 'MIT',
    licenseUrl: 'https://github.com/tailwindlabs/heroicons/blob/master/LICENSE',
    pageUrl: (name) => `https://icon-sets.iconify.design/heroicons/${encodeURIComponent(name)}/`,
  },
  iconoir: {
    source: 'Iconoir (Iconify)',
    licenseTier: 'no-credit',
    licenseName: 'MIT',
    licenseUrl: 'https://github.com/iconoir-icons/iconoir/blob/main/LICENSE',
    pageUrl: (name) => `https://icon-sets.iconify.design/iconoir/${encodeURIComponent(name)}/`,
  },
  feather: {
    source: 'Feather (Iconify)',
    licenseTier: 'no-credit',
    licenseName: 'MIT',
    licenseUrl: 'https://github.com/feathericons/feather/blob/main/LICENSE',
    pageUrl: (name) => `https://icon-sets.iconify.design/feather/${encodeURIComponent(name)}/`,
  },
  ri: {
    source: 'Remix Icon (Iconify)',
    licenseTier: 'no-credit',
    licenseName: 'Apache 2.0',
    licenseUrl: 'https://github.com/Remix-Design/RemixIcon/blob/master/License',
    pageUrl: (name) => `https://icon-sets.iconify.design/ri/${encodeURIComponent(name)}/`,
  },
  'material-symbols': {
    source: 'Material Symbols (Iconify)',
    licenseTier: 'no-credit',
    licenseName: 'Apache 2.0',
    licenseUrl: 'https://github.com/google/material-design-icons/blob/master/LICENSE',
    pageUrl: (name) => `https://icon-sets.iconify.design/material-symbols/${encodeURIComponent(name)}/`,
  },
  'game-icons': {
    source: 'Game-icons.net (Iconify)',
    licenseTier: 'credit-req',
    licenseName: 'CC-BY 3.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
    pageUrl: (name) => `https://icon-sets.iconify.design/game-icons/${encodeURIComponent(name)}/`,
  },
};

// ============================================================================
// PURE PARSERS & STRICT COMMERCIAL LICENSE FILTERS (UNIT-TESTED)
// ============================================================================

/**
 * Section 3.2 — Iconify strict `prefixes=` whitelist builder.
 * Appends `game-icons` ONLY when Credit Needed (Amber) is ON.
 */
export function buildIconifyPrefixes(
  showNoCredit: boolean,
  showCreditReq: boolean,
): string[] {
  const list: string[] = [];
  if (showNoCredit) {
    list.push(...ICONIFY_GREEN_PREFIXES);
  }
  if (showCreditReq) {
    list.push('game-icons');
  }
  return list;
}

export function parseIconifyResponse(
  data: { icons?: string[] },
  showNoCredit: boolean,
  showCreditReq: boolean,
): FederatedSearchResult[] {
  const icons = Array.isArray(data.icons) ? data.icons : [];
  const results: FederatedSearchResult[] = [];

  for (const fullId of icons) {
    const sep = fullId.indexOf(':');
    if (sep <= 0) continue;
    const prefix = fullId.slice(0, sep);
    const name = fullId.slice(sep + 1);
    const meta = ICONIFY_PREFIX_META[prefix];
    if (!meta) continue; // Strict whitelist enforcement
    if (meta.licenseTier === 'no-credit' && !showNoCredit) continue;
    if (meta.licenseTier === 'credit-req' && !showCreditReq) continue;

    const cleanTitle = name.replace(/[-_]+/g, ' ');
    results.push({
      id: `live-iconify-${fullId}`,
      title: cleanTitle,
      url: meta.pageUrl(name),
      source: meta.source,
      category: 'icons',
      licenseTier: meta.licenseTier,
      licenseName: meta.licenseName,
      licenseUrl: meta.licenseUrl,
      attributionText:
        meta.licenseTier === 'credit-req'
          ? `"${cleanTitle}" icon by Game-icons.net (CC-BY 3.0)`
          : undefined,
      thumbnailUrl: `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg`,
      subtitle: `${prefix}:${name}`,
      origin: 'live',
    });
  }

  return results;
}

export interface FontsourceEntry {
  id: string;
  family: string;
  category?: string;
  weights?: number[];
  subsets?: string[];
  variable?: boolean;
}

/**
 * Section 3.2 — Filter cached Fontsource catalog locally (SIL OFL / Apache-2.0 -> Green).
 */
export function filterFontsourceCatalog(
  catalog: FontsourceEntry[],
  query: string,
  limit = 24,
): FederatedSearchResult[] {
  const q = query.trim().toLowerCase();
  const matched = catalog.filter((font) => {
    if (!q) return true;
    return (
      font.family.toLowerCase().includes(q) ||
      font.id.toLowerCase().includes(q) ||
      (font.category ?? '').toLowerCase().includes(q)
    );
  });

  return matched.slice(0, limit).map((font) => ({
    id: `live-fontsource-${font.id}`,
    title: font.family,
    url: `https://fontsource.org/fonts/${encodeURIComponent(font.id)}`,
    source: 'Fontsource',
    category: 'fonts',
    licenseTier: 'no-credit',
    licenseName: 'SIL OFL / Apache-2.0',
    licenseUrl: `https://fontsource.org/fonts/${encodeURIComponent(font.id)}`,
    subtitle: [
      font.category ? font.category : 'typeface',
      font.variable ? 'Variable' : `${font.weights?.length ?? 1} weights`,
    ].join(' · '),
    origin: 'live',
  }));
}

export interface OpenverseRawItem {
  id: string;
  title?: string;
  url?: string;
  foreign_landing_url?: string;
  creator?: string;
  license?: string;
  license_version?: string;
  license_url?: string;
  thumbnail?: string;
  source?: string;
}

/**
 * Section 3.2 — Openverse strict commercial license mapper:
 * Maps `cc0`/`pdm` -> Green; `by` -> Amber; HARD DROPS `by-sa`, `nc`, `nd`, etc.
 */
export function parseOpenverseResults(
  items: OpenverseRawItem[],
  kind: 'image' | 'audio',
  showNoCredit: boolean,
  showCreditReq: boolean,
): FederatedSearchResult[] {
  const results: FederatedSearchResult[] = [];

  for (const item of items) {
    const rawLic = (item.license ?? '').trim().toLowerCase();
    let licenseTier: LicenseTier | null = null;
    let licenseName = '';

    if (rawLic === 'cc0' || rawLic === 'pdm') {
      licenseTier = 'no-credit';
      licenseName = rawLic === 'pdm' ? 'Public Domain' : 'CC0 1.0';
    } else if (rawLic === 'by') {
      licenseTier = 'credit-req';
      licenseName = item.license_version
        ? `CC-BY ${item.license_version}`
        : 'CC-BY 4.0';
    } else {
      // Drop by-sa, by-nc, by-nd, by-nc-sa, by-nc-nd, sampling+, unknown
      continue;
    }

    if (licenseTier === 'no-credit' && !showNoCredit) continue;
    if (licenseTier === 'credit-req' && !showCreditReq) continue;

    const landingUrl = item.foreign_landing_url || item.url;
    if (!landingUrl) continue;

    const cleanTitle = (item.title || 'Untitled Asset').trim();
    const creator = item.creator?.trim() || 'Creator';
    const licenseUrl =
      item.license_url ||
      (licenseTier === 'no-credit'
        ? 'https://creativecommons.org/publicdomain/zero/1.0/'
        : 'https://creativecommons.org/licenses/by/4.0/');

    results.push({
      id: `live-openverse-${kind}-${item.id}`,
      title: cleanTitle,
      url: landingUrl,
      source: item.source ? `Openverse · ${item.source}` : 'Openverse',
      category: kind === 'image' ? 'art-motion' : 'audio',
      licenseTier,
      licenseName,
      licenseUrl,
      attributionText:
        licenseTier === 'credit-req'
          ? `"${cleanTitle}" by ${creator} (${licenseName}) via Openverse`
          : undefined,
      thumbnailUrl: item.thumbnail,
      subtitle: creator !== 'Creator' ? `by ${creator}` : undefined,
      origin: 'live',
    });
  }

  return results;
}

export interface PolyHavenAssetMeta {
  name?: string;
  type?: number; // 0 = HDRI, 1 = Texture, 2 = Model
  categories?: string[];
  tags?: string[];
}

/**
 * Section 3.2 — Filter cached Poly Haven catalog locally (100% CC0 -> Green).
 */
export function filterPolyHavenCatalog(
  assetsObj: Record<string, PolyHavenAssetMeta>,
  query: string,
  limit = 16,
): FederatedSearchResult[] {
  const q = query.trim().toLowerCase();
  const typeLabel = (t?: number) =>
    t === 2 ? '3D Model' : t === 1 ? 'PBR Texture' : 'HDRI';

  const matched: FederatedSearchResult[] = [];
  for (const [id, meta] of Object.entries(assetsObj)) {
    const name = meta.name || id.replace(/_/g, ' ');
    const hay = [
      id,
      name,
      ...(meta.categories ?? []),
      ...(meta.tags ?? []),
    ]
      .join(' ')
      .toLowerCase();

    if (q && !hay.includes(q)) continue;

    matched.push({
      id: `live-polyhaven-${id}`,
      title: name,
      url: `https://polyhaven.com/a/${encodeURIComponent(id)}`,
      source: 'Poly Haven',
      category: '2d-3d',
      licenseTier: 'no-credit',
      licenseName: 'CC0 1.0',
      licenseUrl: 'https://polyhaven.com/license',
      thumbnailUrl: `https://cdn.polyhaven.com/asset_img/thumbs/${encodeURIComponent(id)}.png?width=256`,
      subtitle: `${typeLabel(meta.type)}${meta.categories?.[0] ? ` · ${meta.categories[0]}` : ''}`,
      origin: 'live',
    });

    if (matched.length >= limit) break;
  }

  return matched;
}

export interface AmbientCgRawAsset {
  assetId: string;
  displayName?: string;
  displayCategory?: string;
  shortLink?: string;
  previewImage?: Record<string, string>;
}

/**
 * Section 3.2 — Parse ambientCG v3 response (`api/v3/assets`, 100% CC0 -> Green).
 */
export function parseAmbientCgResponse(data: {
  foundAssets?: AmbientCgRawAsset[];
}): FederatedSearchResult[] {
  const items = Array.isArray(data.foundAssets) ? data.foundAssets : [];
  return items.slice(0, 12).map((item) => {
    const thumb =
      item.previewImage?.['256-PNG'] ||
      item.previewImage?.['128-PNG'] ||
      item.previewImage?.['256-JPG-242424'];
    return {
      id: `live-ambientcg-${item.assetId}`,
      title: item.displayName || item.assetId,
      url: item.shortLink || `https://ambientcg.com/view?id=${encodeURIComponent(item.assetId)}`,
      source: 'ambientCG',
      category: '2d-3d',
      licenseTier: 'no-credit',
      licenseName: 'CC0 1.0',
      licenseUrl: 'https://docs.ambientcg.com/license/',
      thumbnailUrl: thumb,
      subtitle: item.displayCategory || 'PBR Material',
      origin: 'live',
    };
  });
}

export interface IcosaRawAsset {
  url?: string;
  name?: string;
  displayName?: string;
  authorName?: string;
  license?: string;
  thumbnail?: { url?: string };
}

/**
 * Section 3.2 — Parse Icosa Gallery response (CC-BY -> Amber; blocks any NC/ND).
 */
export function parseIcosaResponse(data: {
  assets?: IcosaRawAsset[];
}): FederatedSearchResult[] {
  const items = Array.isArray(data.assets) ? data.assets : [];
  const results: FederatedSearchResult[] = [];

  for (const item of items.slice(0, 10)) {
    const lic = (item.license || 'CREATIVE_COMMONS_BY').toUpperCase();
    if (lic.includes('NC') || lic.includes('ND') || !isCommercialSafeLicense(lic)) {
      continue;
    }
    const isCc0 = lic.includes('CC0') || lic.includes('PUBLIC_DOMAIN');
    const title = item.displayName || item.name || '3D Asset';
    const author = item.authorName || 'Icosa Creator';
    const assetSlug = item.name?.replace(/^assets\//, '') || encodeURIComponent(title);
    const landingUrl = item.url || `https://icosa.gallery/view/${assetSlug}`;

    results.push({
      id: `live-icosa-${assetSlug}`,
      title,
      url: landingUrl,
      source: 'Icosa Gallery',
      category: '2d-3d',
      licenseTier: isCc0 ? 'no-credit' : 'credit-req',
      licenseName: isCc0 ? 'CC0 1.0' : 'CC-BY 3.0',
      licenseUrl: isCc0
        ? 'https://creativecommons.org/publicdomain/zero/1.0/'
        : 'https://creativecommons.org/licenses/by/3.0/',
      attributionText: isCc0
        ? undefined
        : `"${title}" by ${author} via Icosa Gallery (CC-BY 3.0)`,
      thumbnailUrl: item.thumbnail?.url,
      subtitle: `3D Model · ${author}`,
      origin: 'live',
    });
  }

  return results;
}

export interface SketchfabRawItem {
  uid: string;
  name?: string;
  viewerUrl?: string;
  user?: { displayName?: string; username?: string };
  license?: { slug?: string; label?: string; url?: string } | null;
  thumbnails?: { images?: { url: string; width: number }[] };
}

/**
 * Section 3.2 — Sketchfab Public v3 strict client-side license filter:
 * Accepts ONLY `license.slug === 'cc0'` (Green) or `'by'` (Amber).
 * Drops ALL other licenses (`by-sa`, `by-nc`, `by-nd`, `by-nc-sa`, `standard`, etc.).
 */
export function parseSketchfabResponse(
  data: { results?: SketchfabRawItem[] },
  showNoCredit: boolean,
  showCreditReq: boolean,
): FederatedSearchResult[] {
  const items = Array.isArray(data.results) ? data.results : [];
  const results: FederatedSearchResult[] = [];

  for (const item of items) {
    const slug = (item.license?.slug ?? '').trim().toLowerCase();
    let licenseTier: LicenseTier | null = null;
    let licenseName = '';

    if (slug === 'cc0') {
      licenseTier = 'no-credit';
      licenseName = 'CC0 1.0';
    } else if (slug === 'by') {
      licenseTier = 'credit-req';
      licenseName = 'CC-BY 4.0';
    } else {
      continue;
    }

    if (licenseTier === 'no-credit' && !showNoCredit) continue;
    if (licenseTier === 'credit-req' && !showCreditReq) continue;
    if (!item.viewerUrl) continue;

    const title = (item.name || 'Sketchfab Model').trim();
    const author =
      item.user?.displayName || item.user?.username || 'Sketchfab Creator';
    const thumb = item.thumbnails?.images?.find(
      (img) => img.width >= 200 && img.width <= 720,
    )?.url ?? item.thumbnails?.images?.[0]?.url;

    results.push({
      id: `live-sketchfab-${item.uid}`,
      title,
      url: item.viewerUrl,
      source: 'Sketchfab',
      category: '2d-3d',
      licenseTier,
      licenseName,
      licenseUrl:
        item.license?.url ||
        (licenseTier === 'no-credit'
          ? 'https://creativecommons.org/publicdomain/zero/1.0/'
          : 'https://creativecommons.org/licenses/by/4.0/'),
      attributionText:
        licenseTier === 'credit-req'
          ? `"${title}" by ${author} (${licenseName}) via Sketchfab`
          : undefined,
      thumbnailUrl: thumb,
      subtitle: `3D Model · ${author}`,
      origin: 'live',
    });
  }

  return results.slice(0, 14);
}

// ============================================================================
// CACHE LAYER HELPERS & LIVE FETCH EXECUTOR (EXPLICIT SUBMIT ONLY)
// ============================================================================

async function readCache<T>(
  key: string,
  adapter?: CacheAdapter,
): Promise<T | null> {
  const mem = memoryCache.get(key);
  if (mem && mem.expiresAt > Date.now()) {
    return mem.value as T;
  }
  if (adapter) {
    const persisted = await adapter.get<T>(key);
    if (persisted !== null) {
      memoryCache.set(key, { value: persisted, expiresAt: Date.now() + THIRTY_MIN_MS });
      return persisted;
    }
  }
  return null;
}

async function writeCache<T>(
  key: string,
  value: T,
  ttlMs: number,
  adapter?: CacheAdapter,
): Promise<void> {
  memoryCache.set(key, { value, expiresAt: Date.now() + ttlMs });
  if (adapter) {
    await adapter.set(key, value, ttlMs);
  }
}

async function fetchJsonWithTimeout<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = 7500,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Executes Live Keyless Federated APIs for the chosen category.
 * MUST be invoked ONLY on explicit Submit / Enter (Section 3).
 */
export async function executeFederatedLiveSearch(
  options: FederatedSearchOptions,
  cacheAdapter?: CacheAdapter,
): Promise<FederatedSearchResponse> {
  const { category, showNoCredit, showCreditReq } = options;
  const query = options.query.trim();

  if (!showNoCredit && !showCreditReq) {
    return {
      results: [],
      fromCache: false,
      sourcesQueried: [],
      requiredFooters: [],
      notice: 'Enable at least one commercial license filter.',
    };
  }

  // Categories 1, 2, 8 are Offline Atlas + Deep Links only
  if (
    category === 'blueprint' ||
    category === 'theme' ||
    category === 'data-launch'
  ) {
    return {
      results: [],
      fromCache: false,
      sourcesQueried: [],
      requiredFooters: [],
    };
  }

  const cacheKey = `fed:${category}:${query.toLowerCase()}:${showNoCredit ? 1 : 0}:${showCreditReq ? 1 : 0}`;
  const cached = await readCache<FederatedSearchResponse>(cacheKey, cacheAdapter);
  if (cached) {
    return { ...cached, fromCache: true };
  }

  const requiredFooters: { label: string; url: string }[] = [];
  const sourcesQueried: string[] = [];
  let results: FederatedSearchResult[] = [];
  let notice: string | undefined;

  // -------------------------------------------------------------------------
  // CATEGORY 3: FONTS & TYPE — Fontsource (fetch ONCE, 7-day IndexedDB cache)
  // -------------------------------------------------------------------------
  if (category === 'fonts') {
    if (!showNoCredit) {
      return {
        results: [],
        fromCache: false,
        sourcesQueried: ['Fontsource'],
        requiredFooters: [],
        notice: 'Fontsource fonts are No Credit Needed (SIL OFL / Apache-2.0).',
      };
    }

    sourcesQueried.push('Fontsource');
    const catalogKey = 'catalog:fontsource_v1';
    let catalog = await readCache<FontsourceEntry[]>(catalogKey, cacheAdapter);
    const catalogWasCached = catalog !== null;

    if (!catalog) {
      try {
        catalog = await fetchJsonWithTimeout<FontsourceEntry[]>(
          'https://api.fontsource.org/v1/fonts',
        );
        await writeCache(catalogKey, catalog, SEVEN_DAYS_MS, cacheAdapter);
      } catch {
        return {
          results: [],
          fromCache: false,
          sourcesQueried,
          requiredFooters,
          notice: 'Offline or Fontsource unreachable. Showing Offline Atlas & Deep Links.',
        };
      }
    }

    results = filterFontsourceCatalog(catalog, query, 24);
    const resp: FederatedSearchResponse = {
      results,
      fromCache: catalogWasCached,
      sourcesQueried,
      requiredFooters,
    };
    await writeCache(cacheKey, resp, THIRTY_MIN_MS, cacheAdapter);
    return resp;
  }

  // -------------------------------------------------------------------------
  // CATEGORY 4: ICONS & VECTORS — Iconify (strict prefixes= whitelist)
  // -------------------------------------------------------------------------
  if (category === 'icons') {
    const prefixes = buildIconifyPrefixes(showNoCredit, showCreditReq);
    if (!query) {
      return {
        results: [],
        fromCache: false,
        sourcesQueried: ['Iconify'],
        requiredFooters,
        notice: 'Enter a keyword and press Search for live Iconify SVG vectors.',
      };
    }

    sourcesQueried.push('Iconify');
    try {
      const url = `https://api.iconify.design/search?query=${encodeURIComponent(
        query,
      )}&limit=48&prefixes=${encodeURIComponent(prefixes.join(','))}`;
      const data = await fetchJsonWithTimeout<{ icons?: string[] }>(url);
      results = parseIconifyResponse(data, showNoCredit, showCreditReq);
    } catch {
      notice = 'Offline or Iconify unreachable. Showing Offline Atlas & Deep Links.';
    }

    const resp: FederatedSearchResponse = {
      results,
      fromCache: false,
      sourcesQueried,
      requiredFooters,
      notice,
    };
    if (results.length > 0) {
      await writeCache(cacheKey, resp, THIRTY_MIN_MS, cacheAdapter);
    }
    return resp;
  }

  // -------------------------------------------------------------------------
  // CATEGORY 5: ART, STOCK & MOTION — Openverse Images (page_size=20, commercial)
  // -------------------------------------------------------------------------
  if (category === 'art-motion') {
    requiredFooters.push({
      label: 'Powered by Openverse',
      url: 'https://openverse.org/',
    });
    if (!query) {
      return {
        results: [],
        fromCache: false,
        sourcesQueried: ['Openverse'],
        requiredFooters,
        notice: 'Enter a keyword and press Search for commercial Openverse images.',
      };
    }

    sourcesQueried.push('Openverse Images');
    try {
      const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
        query,
      )}&license_type=commercial&page_size=20`;
      const data = await fetchJsonWithTimeout<{ results?: OpenverseRawItem[] }>(
        url,
      );
      results = parseOpenverseResults(
        data.results ?? [],
        'image',
        showNoCredit,
        showCreditReq,
      );
    } catch {
      notice = 'Offline or Openverse unreachable. Showing Offline Atlas & Deep Links.';
    }

    const resp: FederatedSearchResponse = {
      results,
      fromCache: false,
      sourcesQueried,
      requiredFooters,
      notice,
    };
    if (results.length > 0) {
      await writeCache(cacheKey, resp, THIRTY_MIN_MS, cacheAdapter);
    }
    return resp;
  }

  // -------------------------------------------------------------------------
  // CATEGORY 6: 2D, 3D & PBR — Poly Haven + ambientCG v3 + Icosa + Sketchfab v3
  // -------------------------------------------------------------------------
  if (category === '2d-3d') {
    requiredFooters.push({
      label: 'Powered by Poly Haven',
      url: 'https://polyhaven.com/',
    });

    const jobs: Promise<FederatedSearchResult[]>[] = [];

    // 1) Poly Haven (100% CC0 -> Green; cache locally 7 days; NO User-Agent; referrerPolicy: 'origin')
    if (showNoCredit) {
      sourcesQueried.push('Poly Haven');
      jobs.push(
        (async () => {
          const phKey = 'catalog:polyhaven_v1';
          let phCatalog = await readCache<Record<string, PolyHavenAssetMeta>>(
            phKey,
            cacheAdapter,
          );
          if (!phCatalog) {
            phCatalog = await fetchJsonWithTimeout<
              Record<string, PolyHavenAssetMeta>
            >('https://api.polyhaven.com/assets', {
              referrerPolicy: 'origin',
            });
            await writeCache(phKey, phCatalog, SEVEN_DAYS_MS, cacheAdapter);
          }
          return filterPolyHavenCatalog(phCatalog, query, 14);
        })().catch(() => []),
      );
    }

    // 2) ambientCG v3 (100% CC0 -> Green; silent fallback if CORS blocks on Web)
    if (showNoCredit && query) {
      sourcesQueried.push('ambientCG');
      jobs.push(
        fetchJsonWithTimeout<{ foundAssets?: AmbientCgRawAsset[] }>(
          `https://ambientcg.com/api/v3/assets?q=${encodeURIComponent(query)}&limit=20`,
        )
          .then((d) => parseAmbientCgResponse(d))
          .catch(() => []),
      );
    }

    // 3) Icosa Gallery (CC-BY -> Amber)
    if (showCreditReq && query) {
      sourcesQueried.push('Icosa Gallery');
      jobs.push(
        fetchJsonWithTimeout<{ assets?: IcosaRawAsset[] }>(
          `https://api.icosa.gallery/v1/assets?keywords=${encodeURIComponent(query)}`,
        )
          .then((d) => parseIcosaResponse(d))
          .catch(() => []),
      );
    }

    // 4) Sketchfab Public v3 (strict client-side cc0/by filter, external viewerUrl)
    if (query) {
      sourcesQueried.push('Sketchfab');
      jobs.push(
        fetchJsonWithTimeout<{ results?: SketchfabRawItem[] }>(
          `https://api.sketchfab.com/v3/search?type=models&q=${encodeURIComponent(
            query,
          )}&downloadable=true`,
        )
          .then((d) => parseSketchfabResponse(d, showNoCredit, showCreditReq))
          .catch(() => []),
      );
    }

    const settled = await Promise.all(jobs);
    results = settled.flat();

    if (results.length === 0 && query) {
      notice =
        'No live 3D/PBR matches or offline. Use the Offline Atlas & Deep Links below.';
    }

    const resp: FederatedSearchResponse = {
      results,
      fromCache: false,
      sourcesQueried,
      requiredFooters,
      notice,
    };
    if (results.length > 0) {
      await writeCache(cacheKey, resp, THIRTY_MIN_MS, cacheAdapter);
    }
    return resp;
  }

  // -------------------------------------------------------------------------
  // CATEGORY 7: MUSIC & SFX — Openverse Audio (page_size=20, commercial)
  // -------------------------------------------------------------------------
  if (category === 'audio') {
    requiredFooters.push({
      label: 'Powered by Openverse',
      url: 'https://openverse.org/',
    });
    if (!query) {
      return {
        results: [],
        fromCache: false,
        sourcesQueried: ['Openverse Audio'],
        requiredFooters,
        notice: 'Enter a keyword and press Search for commercial Openverse audio.',
      };
    }

    sourcesQueried.push('Openverse Audio');
    try {
      const url = `https://api.openverse.org/v1/audio/?q=${encodeURIComponent(
        query,
      )}&license_type=commercial&page_size=20`;
      const data = await fetchJsonWithTimeout<{ results?: OpenverseRawItem[] }>(
        url,
      );
      results = parseOpenverseResults(
        data.results ?? [],
        'audio',
        showNoCredit,
        showCreditReq,
      );
    } catch {
      notice = 'Offline or Openverse unreachable. Showing Offline Atlas & Deep Links.';
    }

    const resp: FederatedSearchResponse = {
      results,
      fromCache: false,
      sourcesQueried,
      requiredFooters,
      notice,
    };
    if (results.length > 0) {
      await writeCache(cacheKey, resp, THIRTY_MIN_MS, cacheAdapter);
    }
    return resp;
  }

  return {
    results: [],
    fromCache: false,
    sourcesQueried: [],
    requiredFooters: [],
  };
}
