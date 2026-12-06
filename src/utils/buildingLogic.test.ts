import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GENRE_TEMPLATES,
  RESOURCE_ATLAS,
  RESOURCE_CATEGORIES,
} from '../data/resourceAtlas';
import {
  isCommercialSafeLicense,
  NoteSchema,
  ProjectBuildingSchema,
  SavedBookmarkSchema,
  WorkspaceBackupSchema,
} from '../types/schema';
import {
  calculateBuildingProgress,
  createBuildingFromTemplate,
  createStarterSeedData,
  filterAtlasResources,
  getNextGridPosition,
} from './buildingLogic';

test('Resource Atlas covers all 8 categories and contains zero prohibited NC/ND/Editorial entries', () => {
  const categoryIds = new Set(RESOURCE_CATEGORIES.map((c) => c.id));
  assert.equal(categoryIds.size, 8);

  const presentCategories = new Set(RESOURCE_ATLAS.map((r) => r.category));
  for (const catId of categoryIds) {
    assert.ok(presentCategories.has(catId), `Missing atlas entries for category: ${catId}`);
  }

  const bannedNames = [
    'shadertoy',
    'bbc sound effects',
    'open-meteo',
    'vercel hobby',
    'dafont',
    'freepbr',
    'mixkit music',
  ];

  for (const entry of RESOURCE_ATLAS) {
    assert.equal(
      isCommercialSafeLicense(entry.licenseName),
      true,
      `Prohibited license detected on ${entry.name}: ${entry.licenseName}`,
    );
    const lowerName = entry.name.toLowerCase();
    for (const banned of bannedNames) {
      assert.equal(
        lowerName.includes(banned),
        false,
        `Banned non-commercial tool found in atlas: ${entry.name}`,
      );
    }
  }
});

test('isCommercialSafeLicense blocks NC, ND, Editorial, and Personal Use Only', () => {
  assert.equal(isCommercialSafeLicense('CC0'), true);
  assert.equal(isCommercialSafeLicense('MIT'), true);
  assert.equal(isCommercialSafeLicense('CC-BY 4.0'), true);
  assert.equal(isCommercialSafeLicense('CC-BY-NC 4.0'), false);
  assert.equal(isCommercialSafeLicense('CC-BY-ND 3.0'), false);
  assert.equal(isCommercialSafeLicense('Editorial Use Only'), false);
  assert.equal(isCommercialSafeLicense('Personal Use Only'), false);
});

test('6 dynamic Genre Templates match Section 2.4 exact floor structures', () => {
  assert.equal(GENRE_TEMPLATES.length, 6);
  const byGenre = Object.fromEntries(GENRE_TEMPLATES.map((t) => [t.genre, t]));

  assert.equal(byGenre.game.floors.length, 9);
  assert.equal(byGenre.game.floors[0].architectureStyle, 'foundation');
  assert.equal(byGenre.game.floors[8].architectureStyle, 'rooftop');

  assert.equal(byGenre.utility.floors.length, 8);
  assert.equal(byGenre.utility.floors[6].architectureStyle, 'spire');

  assert.equal(byGenre.social.floors.length, 8);
  assert.equal(byGenre.ecommerce.floors.length, 8);
  assert.equal(byGenre.creative.floors.length, 8);
  assert.equal(byGenre.custom.floors.length, 1);
});

test('Starter seed data passes Zod validation with 1 Game and 1 Utility building having mixed floors', () => {
  const seed = createStarterSeedData();
  assert.equal(seed.buildings.length, 2);
  assert.equal(seed.buildings[0].genre, 'game');
  assert.equal(seed.buildings[1].genre, 'utility');

  for (const building of seed.buildings) {
    ProjectBuildingSchema.parse(building);
    const progress = calculateBuildingProgress(building);
    assert.ok(progress.completed > 0, `${building.name} should have completed floors`);
    assert.ok(progress.completed < progress.total, `${building.name} should have incomplete floors`);
  }

  for (const bm of seed.bookmarks) {
    SavedBookmarkSchema.parse(bm);
  }
  for (const note of seed.notes) {
    NoteSchema.parse(note);
  }

  WorkspaceBackupSchema.parse({
    version: 1,
    exportedAt: Date.now(),
    ...seed,
  });
});

test('createBuildingFromTemplate validates input and places new buildings on open grid slots', () => {
  const seed = createStarterSeedData();
  const created = createBuildingFromTemplate(
    {
      name: 'Canvas Forge',
      concept: 'Vector illustration studio for touch devices.',
      genre: 'creative',
      platform: 'both',
      accentColor: '#7E22CE',
    },
    seed.buildings,
  );

  ProjectBuildingSchema.parse(created);
  assert.equal(created.modules.length, 8);
  assert.deepEqual(created.gridPosition, [2, 0]);
  assert.equal(calculateBuildingProgress(created).percent, 0);

  const nextPos = getNextGridPosition([...seed.buildings, created]);
  assert.deepEqual(nextPos, [0, 1]);

  assert.throws(() =>
    createBuildingFromTemplate(
      {
        name: '   ',
        concept: 'Empty name should reject',
        genre: 'custom',
        platform: 'web',
        accentColor: '#15803D',
      },
      seed.buildings,
    ),
  );
});

test('filterAtlasResources respects license tier toggles and search query', () => {
  const creditOnly = filterAtlasResources(RESOURCE_ATLAS, {
    query: '',
    category: 'all',
    showNoCredit: false,
    showCreditReq: true,
  });
  assert.ok(creditOnly.length > 0);
  assert.ok(creditOnly.every((r) => r.licenseTier === 'credit-req'));

  const kenneyResults = filterAtlasResources(RESOURCE_ATLAS, {
    query: 'kenney',
    category: 'all',
    showNoCredit: true,
    showCreditReq: true,
  });
  assert.ok(kenneyResults.length >= 2);
  assert.ok(kenneyResults.some((r) => r.name === 'Kenney.nl'));
});
