import assert from 'node:assert/strict';
import test from 'node:test';
import type { Note } from '../types/schema';
import { createStarterSeedData } from '../utils/buildingLogic';
import {
  getFirebaseConfigFromEnv,
  isFirebaseConfigured,
  packBuildingDocument,
  packLibraryDocument,
  unpackAndMergeWorkspace,
} from './firebaseSync';

test('isFirebaseConfigured returns false when VITE_FIREBASE keys are blank and true when set', () => {
  assert.equal(isFirebaseConfigured({}), false);
  assert.equal(
    isFirebaseConfigured({
      VITE_FIREBASE_API_KEY: '   ',
      VITE_FIREBASE_PROJECT_ID: '',
    }),
    false,
  );
  assert.equal(
    isFirebaseConfigured({
      VITE_FIREBASE_API_KEY: 'test-key-123',
      VITE_FIREBASE_PROJECT_ID: 'my-app-builder',
    }),
    true,
  );

  const cfg = getFirebaseConfigFromEnv({
    VITE_FIREBASE_API_KEY: 'test-key-123',
    VITE_FIREBASE_PROJECT_ID: 'my-app-builder',
  });
  assert.equal(cfg?.authDomain, 'my-app-builder.firebaseapp.com');
});

test('packBuildingDocument and packLibraryDocument enforce single-document packing boundaries', () => {
  const seed = createStarterSeedData();
  const b0 = seed.buildings[0];
  const b1 = seed.buildings[1];

  const extraNotes: Note[] = [
    ...seed.notes,
    {
      id: 'note-b0-only',
      scope: 'building',
      targetId: b0.id,
      title: 'B0 Spec',
      content: 'Airship deck layout',
      colorTag: 'sky',
      pinned: true,
      updatedAt: 5000,
    },
    {
      id: 'note-b1-only',
      scope: 'building',
      targetId: b1.id,
      title: 'B1 Spec',
      content: 'Receipt OCR',
      colorTag: 'emerald',
      pinned: false,
      updatedAt: 5000,
    },
    {
      id: 'note-bm-only',
      scope: 'bookmark',
      targetId: seed.bookmarks[0].id,
      title: 'Bookmark Usage',
      content: 'Use 24px stroke',
      colorTag: 'rose',
      pinned: false,
      updatedAt: 5000,
    },
  ];

  const packedB0 = packBuildingDocument(b0, extraNotes, 9000);
  assert.equal(packedB0.building.id, b0.id);
  assert.ok(packedB0.notes.some((n) => n.id === 'note-b0-only'));
  assert.ok(!packedB0.notes.some((n) => n.id === 'note-b1-only'));
  assert.ok(!packedB0.notes.some((n) => n.scope === 'global'));
  assert.ok(!packedB0.notes.some((n) => n.scope === 'bookmark'));

  const packedLib = packLibraryDocument(seed.bookmarks, extraNotes, 9000);
  assert.equal(packedLib.bookmarks.length, seed.bookmarks.length);
  assert.ok(packedLib.globalNotes.some((n) => n.scope === 'global'));
  assert.ok(packedLib.globalNotes.some((n) => n.id === 'note-bm-only'));
  assert.ok(!packedLib.globalNotes.some((n) => n.id === 'note-b0-only'));
});

test('unpackAndMergeWorkspace merges remote single docs and prefers newer updatedAt', () => {
  const seed = createStarterSeedData();
  const b0 = seed.buildings[0];
  const newerBuilding = {
    ...b0,
    name: 'Skybound Tactics Cloud Edition',
    updatedAt: b0.updatedAt + 50_000,
  };

  const remoteBuildingDoc = packBuildingDocument(
    newerBuilding,
    [
      {
        id: 'note-remote-new',
        scope: 'building',
        targetId: b0.id,
        title: 'Cloud Note',
        content: 'Synced from mobile',
        colorTag: 'amber',
        pinned: true,
        updatedAt: Date.now() + 50_000,
      },
    ],
    Date.now() + 50_000,
  );

  const remoteLibDoc = packLibraryDocument(seed.bookmarks, seed.notes, Date.now());

  const merged = unpackAndMergeWorkspace(
    [remoteBuildingDoc],
    remoteLibDoc,
    {
      buildings: seed.buildings,
      bookmarks: seed.bookmarks,
      notes: seed.notes,
    },
  );

  const updatedB0 = merged.buildings.find((b) => b.id === b0.id);
  assert.equal(updatedB0?.name, 'Skybound Tactics Cloud Edition');
  assert.ok(merged.notes.some((n) => n.id === 'note-remote-new'));
});
