import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import {
  NoteSchema,
  ProjectBuildingSchema,
  SavedBookmarkSchema,
  type Note,
  type ProjectBuilding,
  type SavedBookmark,
} from '../types/schema';

export interface FirebaseEnvConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

/**
 * Single-document packed Building payload stored at:
 *   users/{uid}/buildings/{buildingId}
 * Saves 90%+ Spark reads by packing building + modules[] + scoped building/module notes[] in 1 doc.
 */
export interface PackedBuildingDocument {
  building: ProjectBuilding;
  notes: Note[];
  updatedAt: number;
}

/**
 * Single-document packed Workspace Library payload stored at:
 *   users/{uid}/workspace/library
 * Packs all bookmarks[] + global/bookmark notes[] into 1 single document.
 */
export interface PackedLibraryDocument {
  bookmarks: SavedBookmark[];
  globalNotes: Note[];
  updatedAt: number;
}

export interface WorkspaceSnapshot {
  buildings: ProjectBuilding[];
  bookmarks: SavedBookmark[];
  notes: Note[];
}

export function getFirebaseConfigFromEnv(
  envSource?: Record<string, string | undefined>,
): FirebaseEnvConfig | null {
  const env =
    envSource ??
    ((typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: Record<string, string | undefined> })
        .env) ||
      {});

  const apiKey = (env.VITE_FIREBASE_API_KEY ?? '').trim();
  const projectId = (env.VITE_FIREBASE_PROJECT_ID ?? '').trim();
  const authDomain = (env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim();
  const storageBucket = (env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim();
  const messagingSenderId = (env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim();
  const appId = (env.VITE_FIREBASE_APP_ID ?? '').trim();

  if (!apiKey || !projectId) {
    return null;
  }

  return {
    apiKey,
    authDomain: authDomain || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: storageBucket || `${projectId}.appspot.com`,
    messagingSenderId,
    appId,
  };
}

export function isFirebaseConfigured(
  envSource?: Record<string, string | undefined>,
): boolean {
  return getFirebaseConfigFromEnv(envSource) !== null;
}

/**
 * Pack 1 building + its building-scoped and module-scoped notes into 1 Firestore document.
 */
export function packBuildingDocument(
  building: ProjectBuilding,
  allNotes: Note[],
  now = Date.now(),
): PackedBuildingDocument {
  const moduleIds = new Set(building.modules.map((m) => m.id));
  const scopedNotes = allNotes.filter((n) => {
    if (n.scope === 'building' && n.targetId === building.id) return true;
    if (n.scope === 'module' && n.targetId && moduleIds.has(n.targetId)) {
      return true;
    }
    return false;
  });

  return {
    building,
    notes: scopedNotes,
    updatedAt: Math.max(building.updatedAt, now),
  };
}

/**
 * Pack all bookmarks + global/bookmark-scoped notes into 1 Firestore document.
 */
export function packLibraryDocument(
  bookmarks: SavedBookmark[],
  allNotes: Note[],
  now = Date.now(),
): PackedLibraryDocument {
  const globalAndBookmarkNotes = allNotes.filter(
    (n) => n.scope === 'global' || n.scope === 'bookmark',
  );

  return {
    bookmarks,
    globalNotes: globalAndBookmarkNotes,
    updatedAt: now,
  };
}

/**
 * Merge remote single-document payloads with local IndexedDB state (latest updatedAt/savedAt wins)
 * and validate every record against locked Zod schemas.
 */
export function unpackAndMergeWorkspace(
  remoteBuildings: unknown[],
  remoteLibrary: unknown | null,
  localState: WorkspaceSnapshot,
): WorkspaceSnapshot {
  const buildingMap = new Map<string, ProjectBuilding>();
  for (const b of localState.buildings) {
    buildingMap.set(b.id, b);
  }

  const noteMap = new Map<string, Note>();
  for (const n of localState.notes) {
    noteMap.set(n.id, n);
  }

  const bookmarkMap = new Map<string, SavedBookmark>();
  for (const bm of localState.bookmarks) {
    bookmarkMap.set(bm.id, bm);
  }

  const mergeNote = (raw: unknown) => {
    const parsed = NoteSchema.safeParse(raw);
    if (!parsed.success) return;
    const prev = noteMap.get(parsed.data.id);
    if (!prev || parsed.data.updatedAt >= prev.updatedAt) {
      noteMap.set(parsed.data.id, parsed.data);
    }
  };

  for (const rawDoc of remoteBuildings) {
    if (!rawDoc || typeof rawDoc !== 'object') continue;
    const candidate = rawDoc as Partial<PackedBuildingDocument>;
    const parsedBuilding = ProjectBuildingSchema.safeParse(candidate.building);
    if (parsedBuilding.success) {
      const prev = buildingMap.get(parsedBuilding.data.id);
      if (!prev || parsedBuilding.data.updatedAt >= prev.updatedAt) {
        buildingMap.set(parsedBuilding.data.id, parsedBuilding.data);
      }
    }
    if (Array.isArray(candidate.notes)) {
      for (const n of candidate.notes) {
        mergeNote(n);
      }
    }
  }

  if (remoteLibrary && typeof remoteLibrary === 'object') {
    const lib = remoteLibrary as Partial<PackedLibraryDocument>;
    if (Array.isArray(lib.bookmarks)) {
      for (const rawBm of lib.bookmarks) {
        const parsedBm = SavedBookmarkSchema.safeParse(rawBm);
        if (!parsedBm.success) continue;
        const prev = bookmarkMap.get(parsedBm.data.id);
        if (!prev || parsedBm.data.savedAt >= prev.savedAt) {
          bookmarkMap.set(parsedBm.data.id, parsedBm.data);
        }
      }
    }
    if (Array.isArray(lib.globalNotes)) {
      for (const n of lib.globalNotes) {
        mergeNote(n);
      }
    }
  }

  return {
    buildings: [...buildingMap.values()].sort(
      (a, b) => a.createdAt - b.createdAt,
    ),
    bookmarks: [...bookmarkMap.values()].sort((a, b) => b.savedAt - a.savedAt),
    notes: [...noteMap.values()].sort((a, b) => b.updatedAt - a.updatedAt),
  };
}

// ============================================================================
// LAZY MODULAR FIREBASE RUNTIME (ZERO CALLS WHEN ENV KEYS ARE BLANK)
// ============================================================================

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;

function ensureFirebaseClients(): { app: FirebaseApp; auth: Auth; db: Firestore } | null {
  const config = getFirebaseConfigFromEnv();
  if (!config) return null;

  if (!cachedApp) {
    const existingApps = getApps();
    cachedApp = existingApps.length > 0 ? existingApps[0] : initializeApp(config);
  }

  if (!cachedAuth) {
    cachedAuth = getAuth(cachedApp);
  }

  if (!cachedDb) {
    try {
      // Section 6: Modern modular offline cache init (never deprecated enableIndexedDbPersistence)
      cachedDb = initializeFirestore(cachedApp, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      cachedDb = getFirestore(cachedApp);
    }
  }

  return { app: cachedApp, auth: cachedAuth, db: cachedDb };
}

export function subscribeFirebaseAuth(
  onUserChange: (user: { uid: string; email: string } | null) => void,
): () => void {
  const clients = ensureFirebaseClients();
  if (!clients) {
    onUserChange(null);
    return () => {};
  }

  return onAuthStateChanged(clients.auth, (user: User | null) => {
    if (user) {
      onUserChange({ uid: user.uid, email: user.email ?? 'Account' });
    } else {
      onUserChange(null);
    }
  });
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
): Promise<{ uid: string; email: string }> {
  const clients = ensureFirebaseClients();
  if (!clients) {
    throw new Error('Firebase Spark keys are not configured.');
  }
  const cred = await signInWithEmailAndPassword(
    clients.auth,
    email.trim(),
    password,
  );
  return { uid: cred.user.uid, email: cred.user.email ?? email.trim() };
}

export async function registerWithEmailPassword(
  email: string,
  password: string,
): Promise<{ uid: string; email: string }> {
  const clients = ensureFirebaseClients();
  if (!clients) {
    throw new Error('Firebase Spark keys are not configured.');
  }
  const cred = await createUserWithEmailAndPassword(
    clients.auth,
    email.trim(),
    password,
  );
  return { uid: cred.user.uid, email: cred.user.email ?? email.trim() };
}

export async function signOutFirebaseAccount(): Promise<void> {
  const clients = ensureFirebaseClients();
  if (!clients) return;
  await signOut(clients.auth);
}

/**
 * Bidirectional single-document packed Spark sync:
 *  - Pulls users/{uid}/buildings/* and users/{uid}/workspace/library
 *  - Merges safely with local IndexedDB state
 *  - Pushes packed single documents back to Firestore
 */
export async function syncWorkspaceWithFirebase(
  uid: string,
  localState: WorkspaceSnapshot,
): Promise<{
  merged: WorkspaceSnapshot;
  docsWritten: number;
}> {
  const clients = ensureFirebaseClients();
  if (!clients) {
    throw new Error('Firebase Spark keys are not configured.');
  }

  const buildingsColRef = collection(clients.db, 'users', uid, 'buildings');
  const libraryDocRef = doc(clients.db, 'users', uid, 'workspace', 'library');

  const [buildingsSnap, librarySnap] = await Promise.all([
    getDocs(buildingsColRef),
    getDoc(libraryDocRef),
  ]);

  const remoteBuildingDocs = buildingsSnap.docs.map((d) => d.data());
  const remoteLibraryDoc = librarySnap.exists() ? librarySnap.data() : null;

  const merged = unpackAndMergeWorkspace(
    remoteBuildingDocs,
    remoteLibraryDoc,
    localState,
  );

  const now = Date.now();
  const writes: Promise<void>[] = [];

  for (const b of merged.buildings) {
    const packed = packBuildingDocument(b, merged.notes, now);
    writes.push(
      setDoc(doc(clients.db, 'users', uid, 'buildings', b.id), packed, {
        merge: true,
      }),
    );
  }

  const packedLibrary = packLibraryDocument(merged.bookmarks, merged.notes, now);
  writes.push(setDoc(libraryDocRef, packedLibrary, { merge: true }));

  await Promise.all(writes);

  return {
    merged,
    docsWritten: writes.length,
  };
}
