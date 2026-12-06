import test from 'node:test';
import assert from 'node:assert/strict';
import { createStarterSeedData } from './buildingLogic';
import {
  CAMPUS_SPACING,
  EXPLODE_OFFSET_PER_FLOOR,
  computeCameraPreset,
  computeFloorPositions,
  computeNormalizedGlbTransform,
  generateParticleBurstVectors,
  getCampusWorldPosition,
  isTapNotDrag,
} from './building3dMath';

test('computeFloorPositions stacks floors monotonically and separates by +0.55 when exploded', () => {
  const { buildings } = createStarterSeedData();
  const gameBuilding = buildings[0];

  const stacked = computeFloorPositions(gameBuilding.modules, false);
  const exploded = computeFloorPositions(gameBuilding.modules, true);

  assert.equal(stacked.floors.length, 9);
  assert.equal(exploded.floors.length, 9);
  assert.equal(stacked.floors[0].baseY, 0);
  assert.equal(exploded.floors[0].baseY, 0);

  // Check exact +0.55 delta per floor gap (8 gaps for 9 floors)
  const expectedDelta = (gameBuilding.modules.length - 1) * EXPLODE_OFFSET_PER_FLOOR;
  assert.ok(
    Math.abs(exploded.totalHeight - stacked.totalHeight - expectedDelta) < 1e-6,
    `Expected exploded height delta ${expectedDelta}, got ${exploded.totalHeight - stacked.totalHeight}`,
  );

  for (let i = 1; i < stacked.floors.length; i += 1) {
    assert.ok(stacked.floors[i].baseY > stacked.floors[i - 1].baseY);
    assert.ok(exploded.floors[i].baseY > stacked.floors[i].baseY);
  }
});

test('getCampusWorldPosition centers 2 starter buildings symmetrically around origin', () => {
  const { buildings } = createStarterSeedData();
  const posA = getCampusWorldPosition(buildings[0].gridPosition, buildings);
  const posB = getCampusWorldPosition(buildings[1].gridPosition, buildings);

  assert.equal(posA[0], -CAMPUS_SPACING * 0.5);
  assert.equal(posB[0], CAMPUS_SPACING * 0.5);
  assert.equal(posA[2], 0);
  assert.equal(posB[2], 0);
});

test('isTapNotDrag enforces strict 8px drag vs tap disambiguation', () => {
  assert.equal(isTapNotDrag(100, 100, 100, 100), true);
  assert.equal(isTapNotDrag(100, 100, 105, 105), true); // ~7.07px < 8px
  assert.equal(isTapNotDrag(100, 100, 108, 100), false); // 8px = drag
  assert.equal(isTapNotDrag(100, 100, 120, 115), false);
});

test('computeCameraPreset returns distinct overview and focused Level 2 targets', () => {
  const { buildings } = createStarterSeedData();
  const overview = computeCameraPreset(buildings, null, false, true);
  const focused = computeCameraPreset(buildings, buildings[0].id, false, true);
  const focusedExploded = computeCameraPreset(buildings, buildings[0].id, true, true);

  assert.ok(overview.position[1] > 4);
  assert.notDeepEqual(focused.target, overview.target);
  assert.ok(focusedExploded.position[1] > focused.position[1]);
});

test('computeNormalizedGlbTransform auto-centers X/Z, rests bottom on Y=0, and fits target bounds', () => {
  const result = computeNormalizedGlbTransform(
    [2, 4, -6],
    [10, 8, -2],
    2.0,
    1.0,
    2.0,
  );
  // Raw size is [8, 4, 4]; scales are [2/8=0.25, 1/4=0.25, 2/4=0.5] -> uniform 0.25
  assert.equal(result.scale, 0.25);
  // Center X = 6 -> offset X = -6 * 0.25 = -1.5
  assert.equal(result.offset[0], -1.5);
  // Min Y = 4 -> offset Y = -4 * 0.25 = -1.0
  assert.equal(result.offset[1], -1.0);
  // Center Z = -4 -> offset Z = -(-4) * 0.25 = +1.0
  assert.equal(result.offset[2], 1.0);
});

test('generateParticleBurstVectors creates 12 outward spark particles', () => {
  const particles = generateParticleBurstVectors(12);
  assert.equal(particles.length, 12);
  for (const p of particles) {
    const radial = Math.hypot(p.dx, p.dz);
    assert.ok(Math.abs(radial - 1) < 1e-6);
    assert.ok(p.dy > 0);
    assert.ok(p.speed > 0);
  }
});
