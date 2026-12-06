import Dexie, { type Table } from 'dexie';
import { create } from 'zustand';
import {
  NoteSchema,
  ProjectBuildingSchema,
  SavedBookmarkSchema,
  WorkspaceBackupSchema,
  type ArchitectureStyle,
  type AssetChecklist,
  type AtlasResource,
  type CreateBuildingInput,
  type Note,
  type NoteColorTag,
  type NoteScope,
  type ProjectBuilding,
  type ResourceCategory,
  type SavedBookmark,
  type WorkspaceBackup,
} from '../types/schema';
import {
  buildBookmarkFromAtlas,
  createBuildingFromTemplate,
  createStarterSeedData,
  makeId,
} from '../utils/buildingLogic';
import {
  playCompletionChime,
  playTactileClick,
  triggerLightHaptic,
} from '../utils/soundSynth';

export type ThemeMode = 'light' | 'dark';
export type ActiveDrawer =
  | 'none'
  | 'search'
  | 'notes'
  | 'bookmarks'
  | 'account'
  | 'backup';

interface MetaRecord {
  key: string;
  value: string;
}

interface ApiCacheRecord {
  key: string;
  value: string;
  expiresAt: number;
}

class AppBuilderDatabase extends Dexie {
  buildings!: Table<ProjectBuilding, string>;
  bookmarks!: Table<SavedBookmark, string>;
  notes!: Table<Note, string>;
  meta!: Table<MetaRecord, string>;
  apiCache!: Table<ApiCacheRecord, string>;

  constructor() {
    super('AppBuilderOfflineDB');
    this.version(1).stores({
      buildings: 'id, genre, updatedAt',
      bookmarks: 'id, category, licenseTier, savedAt',
      notes: 'id, scope, targetId, pinned, updatedAt',
      meta: 'key',
    });
    this.version(2).stores({
      buildings: 'id, genre, createdAt, updatedAt',
      bookmarks: 'id, category, licenseTier, savedAt',
      notes: 'id, scope, targetId, pinned, updatedAt',
      meta: 'key',
    });
    this.version(3).stores({
      buildings: 'id, genre, createdAt, updatedAt',
      bookmarks: 'id, category, licenseTier, savedAt',
      notes: 'id, scope, targetId, pinned, updatedAt',
      meta: 'key',
      apiCache: 'key, expiresAt',
    });
  }
}

export const db = new AppBuilderDatabase();

/**
 * IndexedDB cache adapter for Federated Search (30-min query cache & 7-day catalog cache).
 */
export const dexieApiCacheAdapter = {
  async get<T>(key: string): Promise<T | null> {
    try {
      const record = await db.apiCache.get(key);
      if (!record) return null;
      if (record.expiresAt <= Date.now()) {
        await db.apiCache.delete(key);
        return null;
      }
      return JSON.parse(record.value) as T;
    } catch {
      return null;
    }
  },
  async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    try {
      await db.apiCache.put({
        key,
        value: JSON.stringify(value),
        expiresAt: Date.now() + ttlMs,
      });
    } catch {
      // Ignore IndexedDB quota errors silently
    }
  },
};

function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export interface RadialMenuTarget {
  buildingId: string;
  moduleId: string;
  x: number;
  y: number;
}

export interface BookmarkResultInput {
  title: string;
  url: string;
  source: string;
  category: ResourceCategory;
  licenseTier: SavedBookmark['licenseTier'];
  licenseName: string;
  licenseUrl?: string;
  attributionText?: string;
  thumbnailUrl?: string;
}

export interface SearchTargetModule {
  buildingId: string;
  moduleId: string;
}

export interface AppBuilderState {
  hydrated: boolean;
  theme: ThemeMode;
  buildings: ProjectBuilding[];
  bookmarks: SavedBookmark[];
  notes: Note[];
  selectedBuildingId: string | null;
  selectedModuleId: string | null;
  explodedFloors: boolean;
  radialMenu: RadialMenuTarget | null;
  searchTargetModule: SearchTargetModule | null;
  activeDrawer: ActiveDrawer;
  isNewBuildingModalOpen: boolean;
  isQuickNoteOpen: boolean;
  quickNotePreset: { scope: NoteScope; targetId?: string } | null;

  hydrate: () => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
  setActiveDrawer: (drawer: ActiveDrawer) => void;
  setNewBuildingModalOpen: (open: boolean) => void;
  openQuickNote: (preset?: { scope: NoteScope; targetId?: string }) => void;
  closeQuickNote: () => void;
  selectBuilding: (buildingId: string | null) => void;
  selectModule: (moduleId: string | null) => void;
  setSearchTargetModule: (target: SearchTargetModule | null) => void;
  toggleExplodedFloors: () => void;
  setExplodedFloors: (exploded: boolean) => void;
  openRadialMenu: (target: RadialMenuTarget) => void;
  closeRadialMenu: () => void;

  createBuilding: (input: CreateBuildingInput) => Promise<ProjectBuilding>;
  deleteBuilding: (buildingId: string) => Promise<void>;
  toggleModuleCompleted: (buildingId: string, moduleId: string) => Promise<void>;
  toggleModuleTask: (
    buildingId: string,
    moduleId: string,
    taskId: string,
  ) => Promise<void>;
  addFloorToBuilding: (
    buildingId: string,
    floor: {
      name: string;
      category: ResourceCategory;
      architectureStyle: ArchitectureStyle;
    },
  ) => Promise<void>;
  duplicateFloorInBuilding: (
    buildingId: string,
    moduleId: string,
  ) => Promise<void>;
  reorderFloorsInBuilding: (
    buildingId: string,
    fromFloorIndex: number,
    toFloorIndex: number,
  ) => Promise<void>;
  updateModuleCustomModelUrl: (
    buildingId: string,
    moduleId: string,
    customModelUrl?: string,
  ) => Promise<void>;
  removeFloorFromBuilding: (buildingId: string, moduleId: string) => Promise<void>;

  bookmarkAtlasResource: (resource: AtlasResource) => Promise<SavedBookmark>;
  saveBookmarkFromResult: (input: BookmarkResultInput) => Promise<SavedBookmark>;
  removeBookmark: (bookmarkId: string) => Promise<void>;
  toggleBookmarkChecklist: (
    bookmarkId: string,
    key: keyof AssetChecklist,
  ) => Promise<void>;
  updateBookmarkAttribution: (
    bookmarkId: string,
    attributionText: string,
    licenseUrl?: string,
  ) => Promise<void>;
  attachBookmarkToModule: (
    buildingId: string,
    moduleId: string,
    bookmarkId: string,
  ) => Promise<void>;
  attachResultToModule: (
    buildingId: string,
    moduleId: string,
    input: BookmarkResultInput,
  ) => Promise<SavedBookmark>;
  detachBookmarkFromModule: (
    buildingId: string,
    moduleId: string,
    bookmarkId: string,
  ) => Promise<void>;

  createNote: (input: {
    title: string;
    content: string;
    scope: NoteScope;
    targetId?: string;
    colorTag: NoteColorTag;
    pinned?: boolean;
  }) => Promise<Note>;
  updateNote: (
    noteId: string,
    patch: {
      title?: string;
      content?: string;
      colorTag?: NoteColorTag;
      scope?: NoteScope;
      targetId?: string;
    },
  ) => Promise<void>;
  togglePinNote: (noteId: string) => Promise<void>;
  deleteNote: (noteId: string) => Promise<void>;

  replaceWorkspaceState: (payload: {
    buildings: ProjectBuilding[];
    bookmarks: SavedBookmark[];
    notes: Note[];
  }) => Promise<void>;

  buildBackupPayload: () => WorkspaceBackup;
  importBackupJson: (
    rawText: string,
  ) => Promise<{ ok: true; counts: { buildings: number; bookmarks: number; notes: number } } | { ok: false; error: string }>;
}

export const useAppBuilderStore = create<AppBuilderState>((set, get) => ({
  hydrated: false,
  theme: 'light',
  buildings: [],
  bookmarks: [],
  notes: [],
  selectedBuildingId: null,
  selectedModuleId: null,
  explodedFloors: false,
  radialMenu: null,
  searchTargetModule: null,
  activeDrawer: 'none',
  isNewBuildingModalOpen: false,
  isQuickNoteOpen: false,
  quickNotePreset: null,

  hydrate: async () => {
    if (get().hydrated) return;

    try {
      const seededFlag = await db.meta.get('seeded_v1');
      if (!seededFlag) {
        const seed = createStarterSeedData();
        await db.transaction('rw', db.buildings, db.bookmarks, db.notes, db.meta, async () => {
          await db.buildings.bulkPut(seed.buildings);
          await db.bookmarks.bulkPut(seed.bookmarks);
          await db.notes.bulkPut(seed.notes);
          await db.meta.put({ key: 'seeded_v1', value: 'true' });
        });
      }

      const [buildings, bookmarks, notes, savedTheme] = await Promise.all([
        db.buildings.orderBy('createdAt').toArray(),
        db.bookmarks.orderBy('savedAt').reverse().toArray(),
        db.notes.orderBy('updatedAt').reverse().toArray(),
        db.meta.get('theme'),
      ]);

      const theme: ThemeMode = savedTheme?.value === 'dark' ? 'dark' : 'light';
      applyThemeToDocument(theme);

      set({
        hydrated: true,
        theme,
        buildings,
        bookmarks,
        notes,
      });
    } catch {
      // Fallback gracefully in environments where IndexedDB is blocked
      const seed = createStarterSeedData();
      applyThemeToDocument('light');
      set({
        hydrated: true,
        theme: 'light',
        buildings: seed.buildings,
        bookmarks: seed.bookmarks,
        notes: seed.notes,
      });
    }
  },

  setTheme: async (theme) => {
    applyThemeToDocument(theme);
    set({ theme });
    try {
      await db.meta.put({ key: 'theme', value: theme });
    } catch {
      // Ignore storage failures in restricted contexts
    }
  },

  toggleTheme: async () => {
    const next: ThemeMode = get().theme === 'light' ? 'dark' : 'light';
    await get().setTheme(next);
  },

  setActiveDrawer: (drawer) => {
    set((state) => ({
      activeDrawer: state.activeDrawer === drawer ? 'none' : drawer,
    }));
  },

  setNewBuildingModalOpen: (open) => {
    set({ isNewBuildingModalOpen: open });
  },

  openQuickNote: (preset) => {
    set({
      isQuickNoteOpen: true,
      quickNotePreset: preset ?? null,
    });
  },

  closeQuickNote: () => {
    set({
      isQuickNoteOpen: false,
      quickNotePreset: null,
    });
  },

  selectBuilding: (buildingId) => {
    set({
      selectedBuildingId: buildingId,
      selectedModuleId: null,
      explodedFloors: buildingId ? get().explodedFloors : false,
      radialMenu: null,
    });
  },

  selectModule: (moduleId) => {
    set({ selectedModuleId: moduleId });
  },

  setSearchTargetModule: (target) => {
    set({ searchTargetModule: target });
  },

  toggleExplodedFloors: () => {
    playTactileClick();
    set((state) => ({ explodedFloors: !state.explodedFloors }));
  },

  setExplodedFloors: (exploded) => {
    set({ explodedFloors: exploded });
  },

  openRadialMenu: (target) => {
    triggerLightHaptic();
    set({ radialMenu: target, selectedModuleId: target.moduleId });
  },

  closeRadialMenu: () => {
    set({ radialMenu: null });
  },

  createBuilding: async (input) => {
    const building = createBuildingFromTemplate(input, get().buildings);
    const validated = ProjectBuildingSchema.parse(building);
    set((state) => ({
      buildings: [...state.buildings, validated],
      isNewBuildingModalOpen: false,
    }));
    try {
      await db.buildings.put(validated);
    } catch {
      // Keep in-memory state if IndexedDB fails
    }
    return validated;
  },

  deleteBuilding: async (buildingId) => {
    set((state) => ({
      buildings: state.buildings.filter((b) => b.id !== buildingId),
      selectedBuildingId:
        state.selectedBuildingId === buildingId ? null : state.selectedBuildingId,
      selectedModuleId:
        state.selectedBuildingId === buildingId ? null : state.selectedModuleId,
    }));
    try {
      await db.buildings.delete(buildingId);
    } catch {
      // Ignore storage error
    }
  },

  toggleModuleCompleted: async (buildingId, moduleId) => {
    const existing = get().buildings.find((b) => b.id === buildingId);
    if (!existing) return;

    const targetMod = existing.modules.find((m) => m.id === moduleId);
    const becomingCompleted = targetMod ? !targetMod.completed : false;

    const updated: ProjectBuilding = {
      ...existing,
      updatedAt: Date.now(),
      modules: existing.modules.map((mod) =>
        mod.id === moduleId ? { ...mod, completed: !mod.completed } : mod,
      ),
    };

    if (becomingCompleted) {
      playCompletionChime();
      triggerLightHaptic();
    } else {
      playTactileClick();
    }

    set((state) => ({
      buildings: state.buildings.map((b) => (b.id === buildingId ? updated : b)),
    }));
    try {
      await db.buildings.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  toggleModuleTask: async (buildingId, moduleId, taskId) => {
    const existing = get().buildings.find((b) => b.id === buildingId);
    if (!existing) return;

    const updated: ProjectBuilding = {
      ...existing,
      updatedAt: Date.now(),
      modules: existing.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        return {
          ...mod,
          tasks: mod.tasks.map((t) =>
            t.id === taskId ? { ...t, done: !t.done } : t,
          ),
        };
      }),
    };

    set((state) => ({
      buildings: state.buildings.map((b) => (b.id === buildingId ? updated : b)),
    }));
    try {
      await db.buildings.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  addFloorToBuilding: async (buildingId, floor) => {
    const existing = get().buildings.find((b) => b.id === buildingId);
    if (!existing) return;
    const cleanName = floor.name.trim();
    if (!cleanName) return;

    const nextIndex = existing.modules.length;
    const newModule = {
      id: makeId('fl'),
      name: cleanName,
      category: floor.category,
      floorIndex: nextIndex,
      completed: false,
      architectureStyle: floor.architectureStyle,
      attachedBookmarkIds: [],
      tasks: [
        {
          id: makeId('tsk'),
          label: `Define ${cleanName} requirements`,
          done: false,
        },
      ],
    };

    const updated: ProjectBuilding = {
      ...existing,
      updatedAt: Date.now(),
      modules: [...existing.modules, newModule],
    };

    set((state) => ({
      buildings: state.buildings.map((b) => (b.id === buildingId ? updated : b)),
    }));
    try {
      await db.buildings.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  duplicateFloorInBuilding: async (buildingId, moduleId) => {
    const existing = get().buildings.find((b) => b.id === buildingId);
    if (!existing) return;

    const ordered = [...existing.modules].sort(
      (a, b) => a.floorIndex - b.floorIndex,
    );
    const idx = ordered.findIndex((m) => m.id === moduleId);
    if (idx === -1) return;

    const source = ordered[idx];
    const clone = {
      ...source,
      id: makeId('fl'),
      name: `${source.name} Copy`,
      completed: false,
      tasks: source.tasks.map((t) => ({
        ...t,
        id: makeId('tsk'),
        done: false,
      })),
    };

    const nextModules = [
      ...ordered.slice(0, idx + 1),
      clone,
      ...ordered.slice(idx + 1),
    ].map((m, i) => ({ ...m, floorIndex: i }));

    const updated: ProjectBuilding = {
      ...existing,
      updatedAt: Date.now(),
      modules: nextModules,
    };

    playTactileClick();
    set((state) => ({
      buildings: state.buildings.map((b) => (b.id === buildingId ? updated : b)),
      selectedModuleId: clone.id,
    }));
    try {
      await db.buildings.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  reorderFloorsInBuilding: async (buildingId, fromFloorIndex, toFloorIndex) => {
    const existing = get().buildings.find((b) => b.id === buildingId);
    if (!existing || fromFloorIndex === toFloorIndex) return;

    const ordered = [...existing.modules].sort(
      (a, b) => a.floorIndex - b.floorIndex,
    );
    if (
      fromFloorIndex < 0 ||
      fromFloorIndex >= ordered.length ||
      toFloorIndex < 0 ||
      toFloorIndex >= ordered.length
    ) {
      return;
    }

    const [moved] = ordered.splice(fromFloorIndex, 1);
    ordered.splice(toFloorIndex, 0, moved);
    const reindexed = ordered.map((m, idx) => ({ ...m, floorIndex: idx }));

    const updated: ProjectBuilding = {
      ...existing,
      updatedAt: Date.now(),
      modules: reindexed,
    };

    playTactileClick();
    set((state) => ({
      buildings: state.buildings.map((b) => (b.id === buildingId ? updated : b)),
    }));
    try {
      await db.buildings.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  updateModuleCustomModelUrl: async (buildingId, moduleId, customModelUrl) => {
    const existing = get().buildings.find((b) => b.id === buildingId);
    if (!existing) return;

    const trimmed = customModelUrl?.trim() || undefined;
    const updated: ProjectBuilding = {
      ...existing,
      updatedAt: Date.now(),
      modules: existing.modules.map((mod) =>
        mod.id === moduleId ? { ...mod, customModelUrl: trimmed } : mod,
      ),
    };

    set((state) => ({
      buildings: state.buildings.map((b) => (b.id === buildingId ? updated : b)),
    }));
    try {
      await db.buildings.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  removeFloorFromBuilding: async (buildingId, moduleId) => {
    const existing = get().buildings.find((b) => b.id === buildingId);
    if (!existing || existing.modules.length <= 1) return;

    const remaining = existing.modules
      .filter((m) => m.id !== moduleId)
      .map((m, idx) => ({ ...m, floorIndex: idx }));

    const updated: ProjectBuilding = {
      ...existing,
      updatedAt: Date.now(),
      modules: remaining,
    };

    set((state) => ({
      buildings: state.buildings.map((b) => (b.id === buildingId ? updated : b)),
      selectedModuleId:
        state.selectedModuleId === moduleId ? null : state.selectedModuleId,
      radialMenu:
        state.radialMenu?.moduleId === moduleId ? null : state.radialMenu,
    }));
    try {
      await db.buildings.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  bookmarkAtlasResource: async (resource) => {
    const already = get().bookmarks.find((b) => b.url === resource.url);
    if (already) return already;

    const bookmark = SavedBookmarkSchema.parse(buildBookmarkFromAtlas(resource));
    set((state) => ({
      bookmarks: [bookmark, ...state.bookmarks],
    }));
    try {
      await db.bookmarks.put(bookmark);
    } catch {
      // Ignore storage error
    }
    return bookmark;
  },

  saveBookmarkFromResult: async (input) => {
    const already = get().bookmarks.find((b) => b.url === input.url);
    if (already) return already;

    const bookmark = SavedBookmarkSchema.parse({
      id: makeId('bm'),
      title: input.title.trim(),
      url: input.url,
      source: input.source,
      category: input.category,
      licenseTier: input.licenseTier,
      licenseName: input.licenseName,
      licenseUrl: input.licenseUrl || input.url,
      attributionText:
        input.attributionText ??
        (input.licenseTier === 'credit-req'
          ? `${input.title.trim()} via ${input.source} (${input.licenseName})`
          : undefined),
      thumbnailUrl: input.thumbnailUrl,
      checklist: {
        licenseVerified: true,
        attributionLogged: input.licenseTier === 'no-credit',
        noRawResale: false,
        proofSaved: Boolean(input.licenseUrl || input.url),
        formatOptimized: false,
      },
      savedAt: Date.now(),
    });

    playTactileClick();
    set((state) => ({
      bookmarks: [bookmark, ...state.bookmarks],
    }));
    try {
      await db.bookmarks.put(bookmark);
    } catch {
      // Ignore storage error
    }
    return bookmark;
  },

  removeBookmark: async (bookmarkId) => {
    // Also clean up references from any building modules
    const affectedBuildings: ProjectBuilding[] = [];
    const nextBuildings = get().buildings.map((b) => {
      let changed = false;
      const nextModules = b.modules.map((m) => {
        if (!m.attachedBookmarkIds.includes(bookmarkId)) return m;
        changed = true;
        return {
          ...m,
          attachedBookmarkIds: m.attachedBookmarkIds.filter(
            (id) => id !== bookmarkId,
          ),
        };
      });
      if (!changed) return b;
      const updated = { ...b, updatedAt: Date.now(), modules: nextModules };
      affectedBuildings.push(updated);
      return updated;
    });

    set((state) => ({
      bookmarks: state.bookmarks.filter((b) => b.id !== bookmarkId),
      buildings: nextBuildings,
    }));
    try {
      await db.bookmarks.delete(bookmarkId);
      if (affectedBuildings.length > 0) {
        await db.buildings.bulkPut(affectedBuildings);
      }
    } catch {
      // Ignore storage error
    }
  },

  toggleBookmarkChecklist: async (bookmarkId, key) => {
    const existing = get().bookmarks.find((b) => b.id === bookmarkId);
    if (!existing) return;

    const updated: SavedBookmark = {
      ...existing,
      checklist: {
        ...existing.checklist,
        [key]: !existing.checklist[key],
      },
    };

    playTactileClick();
    set((state) => ({
      bookmarks: state.bookmarks.map((b) => (b.id === bookmarkId ? updated : b)),
    }));
    try {
      await db.bookmarks.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  updateBookmarkAttribution: async (bookmarkId, attributionText, licenseUrl) => {
    const existing = get().bookmarks.find((b) => b.id === bookmarkId);
    if (!existing) return;

    const trimmedAttr = attributionText.trim();
    const updated: SavedBookmark = {
      ...existing,
      attributionText: trimmedAttr || undefined,
      licenseUrl: licenseUrl?.trim() || existing.licenseUrl,
      checklist: {
        ...existing.checklist,
        attributionLogged:
          existing.licenseTier === 'no-credit'
            ? existing.checklist.attributionLogged
            : Boolean(trimmedAttr),
      },
    };

    set((state) => ({
      bookmarks: state.bookmarks.map((b) => (b.id === bookmarkId ? updated : b)),
    }));
    try {
      await db.bookmarks.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  attachBookmarkToModule: async (buildingId, moduleId, bookmarkId) => {
    const existing = get().buildings.find((b) => b.id === buildingId);
    if (!existing) return;

    const updated: ProjectBuilding = {
      ...existing,
      updatedAt: Date.now(),
      modules: existing.modules.map((mod) => {
        if (mod.id !== moduleId) return mod;
        if (mod.attachedBookmarkIds.includes(bookmarkId)) return mod;
        return {
          ...mod,
          attachedBookmarkIds: [...mod.attachedBookmarkIds, bookmarkId],
        };
      }),
    };

    set((state) => ({
      buildings: state.buildings.map((b) => (b.id === buildingId ? updated : b)),
    }));
    try {
      await db.buildings.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  attachResultToModule: async (buildingId, moduleId, input) => {
    const bookmark = await get().saveBookmarkFromResult(input);
    await get().attachBookmarkToModule(buildingId, moduleId, bookmark.id);
    triggerLightHaptic();
    return bookmark;
  },

  detachBookmarkFromModule: async (buildingId, moduleId, bookmarkId) => {
    const existing = get().buildings.find((b) => b.id === buildingId);
    if (!existing) return;

    const updated: ProjectBuilding = {
      ...existing,
      updatedAt: Date.now(),
      modules: existing.modules.map((mod) =>
        mod.id === moduleId
          ? {
              ...mod,
              attachedBookmarkIds: mod.attachedBookmarkIds.filter(
                (id) => id !== bookmarkId,
              ),
            }
          : mod,
      ),
    };

    playTactileClick();
    set((state) => ({
      buildings: state.buildings.map((b) => (b.id === buildingId ? updated : b)),
    }));
    try {
      await db.buildings.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  createNote: async (input) => {
    const note = NoteSchema.parse({
      id: makeId('note'),
      scope: input.scope,
      targetId: input.scope === 'global' ? undefined : input.targetId || undefined,
      title: input.title.trim(),
      content: input.content.trim(),
      colorTag: input.colorTag,
      pinned: Boolean(input.pinned),
      updatedAt: Date.now(),
    });

    playTactileClick();
    set((state) => ({
      notes: [note, ...state.notes],
    }));
    try {
      await db.notes.put(note);
    } catch {
      // Ignore storage error
    }
    return note;
  },

  updateNote: async (noteId, patch) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;

    const nextScope = patch.scope ?? existing.scope;
    const nextTitle =
      patch.title !== undefined ? patch.title.trim() || existing.title : existing.title;
    const nextContent =
      patch.content !== undefined ? patch.content.trim() : existing.content;
    const updated = NoteSchema.parse({
      ...existing,
      scope: nextScope,
      targetId:
        nextScope === 'global'
          ? undefined
          : patch.targetId !== undefined
            ? patch.targetId || undefined
            : existing.targetId,
      title: nextTitle,
      content: nextContent,
      colorTag: patch.colorTag ?? existing.colorTag,
      updatedAt: Date.now(),
    });

    set((state) => ({
      notes: state.notes.map((n) => (n.id === noteId ? updated : n)),
    }));
    try {
      await db.notes.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  togglePinNote: async (noteId) => {
    const existing = get().notes.find((n) => n.id === noteId);
    if (!existing) return;
    const updated: Note = {
      ...existing,
      pinned: !existing.pinned,
      updatedAt: Date.now(),
    };
    set((state) => ({
      notes: state.notes.map((n) => (n.id === noteId ? updated : n)),
    }));
    try {
      await db.notes.put(updated);
    } catch {
      // Ignore storage error
    }
  },

  deleteNote: async (noteId) => {
    set((state) => ({
      notes: state.notes.filter((n) => n.id !== noteId),
    }));
    try {
      await db.notes.delete(noteId);
    } catch {
      // Ignore storage error
    }
  },

  replaceWorkspaceState: async (payload) => {
    try {
      await db.transaction('rw', db.buildings, db.bookmarks, db.notes, async () => {
        await db.buildings.clear();
        await db.bookmarks.clear();
        await db.notes.clear();
        if (payload.buildings.length) await db.buildings.bulkPut(payload.buildings);
        if (payload.bookmarks.length) await db.bookmarks.bulkPut(payload.bookmarks);
        if (payload.notes.length) await db.notes.bulkPut(payload.notes);
      });
    } catch {
      // Fallback to in-memory state if IndexedDB is restricted
    }

    set((state) => {
      const stillHasSelected = payload.buildings.some(
        (b) => b.id === state.selectedBuildingId,
      );
      return {
        buildings: payload.buildings,
        bookmarks: payload.bookmarks,
        notes: payload.notes,
        selectedBuildingId: stillHasSelected ? state.selectedBuildingId : null,
        selectedModuleId: stillHasSelected ? state.selectedModuleId : null,
      };
    });
  },

  buildBackupPayload: () => {
    const state = get();
    return WorkspaceBackupSchema.parse({
      version: 1,
      exportedAt: Date.now(),
      buildings: state.buildings,
      bookmarks: state.bookmarks,
      notes: state.notes,
    });
  },

  importBackupJson: async (rawText) => {
    try {
      const parsedJson = JSON.parse(rawText);
      const result = WorkspaceBackupSchema.safeParse(parsedJson);
      if (!result.success) {
        return {
          ok: false,
          error: 'Backup file failed schema validation.',
        };
      }

      const payload = result.data;
      try {
        await db.transaction('rw', db.buildings, db.bookmarks, db.notes, async () => {
          await db.buildings.clear();
          await db.bookmarks.clear();
          await db.notes.clear();
          if (payload.buildings.length) await db.buildings.bulkPut(payload.buildings);
          if (payload.bookmarks.length) await db.bookmarks.bulkPut(payload.bookmarks);
          if (payload.notes.length) await db.notes.bulkPut(payload.notes);
        });
      } catch {
        // Fallback to in-memory update
      }

      set({
        buildings: payload.buildings,
        bookmarks: payload.bookmarks,
        notes: payload.notes,
        selectedBuildingId: null,
        selectedModuleId: null,
      });

      return {
        ok: true,
        counts: {
          buildings: payload.buildings.length,
          bookmarks: payload.bookmarks.length,
          notes: payload.notes.length,
        },
      };
    } catch {
      return {
        ok: false,
        error: 'Invalid JSON file format.',
      };
    }
  },
}));
