import {
  GENRE_TEMPLATE_MAP,
  RESOURCE_ATLAS,
} from '../data/resourceAtlas';
import {
  CreateBuildingInputSchema,
  createDefaultChecklist,
  type AssetChecklist,
  type AtlasResource,
  type BuildingModule,
  type CreateBuildingInput,
  type LicenseTier,
  type Note,
  type ProjectBuilding,
  type ResourceCategory,
  type SavedBookmark,
} from '../types/schema';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

/**
 * Computes the next open architectural campus grid coordinate `[x, z]`
 * arranged in clean rows of 3 buildings.
 */
export function getNextGridPosition(existing: ProjectBuilding[]): [number, number] {
  const occupied = new Set(
    existing.map((b) => `${b.gridPosition[0]},${b.gridPosition[1]}`),
  );
  for (let row = 0; row < 20; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const key = `${col},${row}`;
      if (!occupied.has(key)) {
        return [col, row];
      }
    }
  }
  return [existing.length % 3, Math.floor(existing.length / 3)];
}

export function createBuildingFromTemplate(
  rawInput: CreateBuildingInput,
  existingBuildings: ProjectBuilding[],
  now = Date.now(),
): ProjectBuilding {
  const parsed = CreateBuildingInputSchema.parse(rawInput);
  const template = GENRE_TEMPLATE_MAP[parsed.genre];
  const buildingId = makeId('bld');

  const modules: BuildingModule[] = template.floors.map((floor, index) => ({
    id: `${buildingId}_fl_${index}`,
    name: floor.name,
    category: floor.category,
    floorIndex: index,
    completed: false,
    architectureStyle: floor.architectureStyle,
    attachedBookmarkIds: [],
    tasks: floor.defaultTasks.map((label, taskIdx) => ({
      id: `${buildingId}_fl_${index}_t_${taskIdx}`,
      label,
      done: false,
    })),
  }));

  return {
    id: buildingId,
    name: parsed.name,
    concept: parsed.concept,
    genre: parsed.genre,
    platform: parsed.platform,
    gridPosition: getNextGridPosition(existingBuildings),
    accentColor: parsed.accentColor,
    modules,
    createdAt: now,
    updatedAt: now,
  };
}

export interface BuildingProgress {
  completed: number;
  total: number;
  percent: number;
}

export function calculateBuildingProgress(building: ProjectBuilding): BuildingProgress {
  const total = building.modules.length;
  if (total === 0) {
    return { completed: 0, total: 0, percent: 0 };
  }
  const completed = building.modules.filter((m) => m.completed).length;
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

export function countChecklistVerified(checklist: AssetChecklist): number {
  let count = 0;
  if (checklist.licenseVerified) count += 1;
  if (checklist.attributionLogged) count += 1;
  if (checklist.noRawResale) count += 1;
  if (checklist.proofSaved) count += 1;
  if (checklist.formatOptimized) count += 1;
  return count;
}

export interface AtlasFilterOptions {
  query: string;
  category: ResourceCategory | 'all';
  showNoCredit: boolean;
  showCreditReq: boolean;
}

export function filterAtlasResources(
  resources: AtlasResource[],
  options: AtlasFilterOptions,
): AtlasResource[] {
  const normalizedQuery = options.query.trim().toLowerCase();

  return resources.filter((item) => {
    if (options.category !== 'all' && item.category !== options.category) {
      return false;
    }
    if (item.licenseTier === 'no-credit' && !options.showNoCredit) {
      return false;
    }
    if (item.licenseTier === 'credit-req' && !options.showCreditReq) {
      return false;
    }
    if (!normalizedQuery) return true;

    const haystack = [
      item.name,
      item.hint,
      item.licenseName,
      item.category,
      ...item.tags,
    ]
      .join(' ')
      .toLowerCase();

    return normalizedQuery
      .split(/\s+/)
      .every((term) => haystack.includes(term));
  });
}

export function getLicenseTierLabel(tier: LicenseTier): string {
  return tier === 'no-credit' ? 'No Credit' : 'Credit Needed';
}

/**
 * Deterministic starter seed data for first launch:
 * 2 ProjectBuildings (1 Game, 1 Utility) with mixed completed/incomplete floors,
 * plus 2 commercial-free bookmarks and 2 helpful workspace notes.
 */
export function createStarterSeedData(): {
  buildings: ProjectBuilding[];
  bookmarks: SavedBookmark[];
  notes: Note[];
} {
  const baseTime = 1765000000000;

  const gameTpl = GENRE_TEMPLATE_MAP.game;
  const utilityTpl = GENRE_TEMPLATE_MAP.utility;

  const bmKenneyId = 'bm_seed_kenney';
  const bmLucideId = 'bm_seed_lucide';
  const bmGameIconsId = 'bm_seed_gameicons';

  const bookmarks: SavedBookmark[] = [
    {
      id: bmKenneyId,
      title: 'Kenney.nl — Isometric Starter Kit',
      url: 'https://kenney.nl/assets',
      source: 'Kenney.nl',
      category: '2d-3d',
      licenseTier: 'no-credit',
      licenseName: 'CC0',
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      checklist: {
        licenseVerified: true,
        attributionLogged: true,
        noRawResale: true,
        proofSaved: true,
        formatOptimized: true,
      },
      savedAt: baseTime - 3600_000,
    },
    {
      id: bmLucideId,
      title: 'Lucide Icons — Core UI Set',
      url: 'https://lucide.dev',
      source: 'Lucide',
      category: 'icons',
      licenseTier: 'no-credit',
      licenseName: 'ISC',
      licenseUrl: 'https://lucide.dev/license',
      checklist: {
        licenseVerified: true,
        attributionLogged: true,
        noRawResale: true,
        proofSaved: true,
        formatOptimized: true,
      },
      savedAt: baseTime - 2400_000,
    },
    {
      id: bmGameIconsId,
      title: 'Game-icons.net — Tactical Ability Badges',
      url: 'https://game-icons.net',
      source: 'Game-icons.net',
      category: 'icons',
      licenseTier: 'credit-req',
      licenseName: 'CC-BY 3.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/3.0/',
      attributionText: 'Icons by Lorc & Delapouite via game-icons.net (CC-BY 3.0)',
      checklist: {
        licenseVerified: true,
        attributionLogged: true,
        noRawResale: true,
        proofSaved: false,
        formatOptimized: false,
      },
      savedAt: baseTime - 1200_000,
    },
  ];

  const gameBuildingId = 'bld_seed_skybound';
  const gameBuilding: ProjectBuilding = {
    id: gameBuildingId,
    name: 'Skybound Tactics',
    concept: 'Turn-based isometric airship skirmisher built for offline play.',
    genre: 'game',
    platform: 'both',
    gridPosition: [0, 0],
    accentColor: '#D97706',
    modules: gameTpl.floors.map((floor, idx) => {
      const completed = idx < 4;
      return {
        id: `${gameBuildingId}_fl_${idx}`,
        name: floor.name,
        category: floor.category,
        floorIndex: idx,
        completed,
        architectureStyle: floor.architectureStyle,
        attachedBookmarkIds:
          idx === 3 ? [bmKenneyId] : idx === 1 ? [bmGameIconsId] : [],
        tasks: floor.defaultTasks.map((label, tIdx) => ({
          id: `${gameBuildingId}_fl_${idx}_t_${tIdx}`,
          label,
          done: completed || (idx === 4 && tIdx === 0),
        })),
      };
    }),
    createdAt: baseTime - 86_400_000,
    updatedAt: baseTime - 1800_000,
  };

  const utilityBuildingId = 'bld_seed_fieldnotes';
  const utilityBuilding: ProjectBuilding = {
    id: utilityBuildingId,
    name: 'Field Notes Sync',
    concept: 'Offline-first site inspection logbook with local JSON backups.',
    genre: 'utility',
    platform: 'web',
    gridPosition: [1, 0],
    accentColor: '#0D9488',
    modules: utilityTpl.floors.map((floor, idx) => {
      const completed = idx < 3;
      return {
        id: `${utilityBuildingId}_fl_${idx}`,
        name: floor.name,
        category: floor.category,
        floorIndex: idx,
        completed,
        architectureStyle: floor.architectureStyle,
        attachedBookmarkIds: idx === 3 ? [bmLucideId] : [],
        tasks: floor.defaultTasks.map((label, tIdx) => ({
          id: `${utilityBuildingId}_fl_${idx}_t_${tIdx}`,
          label,
          done: completed,
        })),
      };
    }),
    createdAt: baseTime - 43_200_000,
    updatedAt: baseTime - 900_000,
  };

  const notes: Note[] = [
    {
      id: 'note_seed_1',
      scope: 'building',
      targetId: gameBuildingId,
      title: 'Audio Format Reminder',
      content: 'Export all combat SFX as MP3 under 50 KB. Avoid .ogg for iOS Safari.',
      colorTag: 'amber',
      pinned: true,
      updatedAt: baseTime - 1500_000,
    },
    {
      id: 'note_seed_2',
      scope: 'global',
      title: 'Commercial License Rule',
      content: 'Stick to CC0, MIT, ISC, and OFL first. Log every CC-BY credit before launch.',
      colorTag: 'emerald',
      pinned: false,
      updatedAt: baseTime - 3000_000,
    },
  ];

  return {
    buildings: [gameBuilding, utilityBuilding],
    bookmarks,
    notes,
  };
}

export function buildBookmarkFromAtlas(resource: AtlasResource): SavedBookmark {
  return {
    id: makeId('bm'),
    title: resource.name,
    url: resource.url,
    source: resource.name,
    category: resource.category,
    licenseTier: resource.licenseTier,
    licenseName: resource.licenseName,
    licenseUrl: resource.licenseUrl,
    attributionText:
      resource.licenseTier === 'credit-req'
        ? `${resource.name} (${resource.licenseName}) — ${resource.url}`
        : undefined,
    checklist: createDefaultChecklist(resource.licenseTier),
    savedAt: Date.now(),
  };
}

export function getAtlasCount(): number {
  return RESOURCE_ATLAS.length;
}
