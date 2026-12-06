import type {
  ArchitectureStyle,
  BuildingModule,
  ProjectBuilding,
} from '../types/schema';

export const CAMPUS_SPACING = 5.4;
export const EXPLODE_OFFSET_PER_FLOOR = 0.55;
export const TAP_DRIFT_THRESHOLD_PX = 8;

export interface FloorGeometryMetrics {
  width: number;
  depth: number;
  height: number;
}

export const FLOOR_METRICS: Record<ArchitectureStyle, FloorGeometryMetrics> = {
  foundation: { width: 2.8, depth: 2.8, height: 0.52 },
  'glass-floor': { width: 2.32, depth: 2.32, height: 0.62 },
  'studio-room': { width: 2.18, depth: 2.18, height: 0.68 },
  'data-tower': { width: 1.78, depth: 1.78, height: 0.72 },
  spire: { width: 1.15, depth: 1.15, height: 0.96 },
  rooftop: { width: 2.04, depth: 2.04, height: 0.44 },
};

export interface FloorPlacement {
  id: string;
  floorIndex: number;
  baseY: number;
  centerY: number;
  height: number;
  width: number;
  depth: number;
}

export interface BuildingStackLayout {
  floors: FloorPlacement[];
  totalHeight: number;
}

/**
 * Computes stacked bottom-to-top Y placements for every module in a building.
 * Adds +0.55 units vertical separation per floor when `exploded` is true.
 */
export function computeFloorPositions(
  modules: BuildingModule[],
  exploded: boolean,
): BuildingStackLayout {
  const ordered = [...modules].sort((a, b) => a.floorIndex - b.floorIndex);
  const floors: FloorPlacement[] = [];
  let cursorY = 0;

  for (let i = 0; i < ordered.length; i += 1) {
    const mod = ordered[i];
    const metric = FLOOR_METRICS[mod.architectureStyle];
    const explodeGap = exploded && i > 0 ? EXPLODE_OFFSET_PER_FLOOR : 0;
    const microSeparation = i > 0 ? 0.02 : 0;
    const baseY = cursorY + explodeGap + microSeparation;
    const centerY = baseY + metric.height * 0.5;

    floors.push({
      id: mod.id,
      floorIndex: mod.floorIndex,
      baseY,
      centerY,
      height: metric.height,
      width: metric.width,
      depth: metric.depth,
    });

    cursorY = baseY + metric.height;
  }

  return {
    floors,
    totalHeight: cursorY,
  };
}

/**
 * Maps a building's `[gridX, gridZ]` onto a centered world coordinate `[x, 0, z]`
 * so the campus is always balanced around the origin `[0, 0, 0]`.
 */
export function getCampusWorldPosition(
  gridPosition: [number, number],
  allBuildings: ProjectBuilding[],
): [number, number, number] {
  if (allBuildings.length === 0) return [0, 0, 0];

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (const b of allBuildings) {
    if (b.gridPosition[0] < minX) minX = b.gridPosition[0];
    if (b.gridPosition[0] > maxX) maxX = b.gridPosition[0];
    if (b.gridPosition[1] < minZ) minZ = b.gridPosition[1];
    if (b.gridPosition[1] > maxZ) maxZ = b.gridPosition[1];
  }

  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  return [
    (gridPosition[0] - centerX) * CAMPUS_SPACING,
    0,
    (gridPosition[1] - centerZ) * CAMPUS_SPACING,
  ];
}

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

/**
 * Calculates ideal low-FOV (32 deg) isometric camera position and look target
 * for Level 1 (Campus Overview) and Level 2 (Expanded Building Focus).
 */
export function computeCameraPreset(
  buildings: ProjectBuilding[],
  selectedBuildingId: string | null,
  exploded: boolean,
  isDesktopWide = true,
): CameraPreset {
  if (selectedBuildingId) {
    const selected = buildings.find((b) => b.id === selectedBuildingId);
    if (selected) {
      const [wx, , wz] = getCampusWorldPosition(selected.gridPosition, buildings);
      const layout = computeFloorPositions(selected.modules, exploded);
      const midY = Math.max(2.0, layout.totalHeight * 0.49);
      const dist = Math.max(
        13.2,
        layout.totalHeight * 2.45 + (exploded ? 2.6 : 1.4),
      );
      // Offset look target slightly right on wide desktop so the building sits cleanly
      // in the left-center open viewport beside the right Inspector Drawer.
      const xShift = isDesktopWide ? 1.55 : 0;
      const targetX = wx + xShift;
      const targetZ = wz - xShift * 0.72;

      return {
        position: [
          targetX + dist * 0.66,
          midY + dist * 0.46,
          targetZ + dist * 0.66,
        ],
        target: [targetX, midY, targetZ],
      };
    }
  }

  // Level 1 Overview: compute campus bounding span
  let maxHeight = 5.0;
  let spanX = 0;
  let spanZ = 0;

  if (buildings.length > 0) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const b of buildings) {
      const [wx, , wz] = getCampusWorldPosition(b.gridPosition, buildings);
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wz < minZ) minZ = wz;
      if (wz > maxZ) maxZ = wz;
      const h = computeFloorPositions(b.modules, false).totalHeight;
      if (h > maxHeight) maxHeight = h;
    }
    spanX = maxX - minX;
    spanZ = maxZ - minZ;
  }

  const radius = Math.max(
    7.2,
    Math.hypot(spanX, spanZ) * 0.62 + maxHeight * 0.74,
  );
  const dist = radius * 2.55;

  return {
    position: [dist * 0.68, dist * 0.54 + 1.6, dist * 0.68],
    target: [0, Math.min(3.1, maxHeight * 0.45), 0],
  };
}

/**
 * Touch vs. Drag Disambiguation (Section 2.2):
 * Movement < 8px = tap; movement >= 8px = camera drag/orbit.
 */
export function isTapNotDrag(
  startX: number,
  startY: number,
  endX: number,
  endY: number,
  thresholdPx = TAP_DRIFT_THRESHOLD_PX,
): boolean {
  const dx = endX - startX;
  const dy = endY - startY;
  return Math.hypot(dx, dy) < thresholdPx;
}

export interface NormalizedTransform {
  scale: number;
  offset: [number, number, number];
}

/**
 * Pure Box3 normalization math for drop-in .glb overrides:
 * Centers X/Z to 0, aligns bottom Y to 0, and scales uniformly to fit floor bounds.
 */
export function computeNormalizedGlbTransform(
  min: [number, number, number],
  max: [number, number, number],
  targetWidth: number,
  targetHeight: number,
  targetDepth: number,
): NormalizedTransform {
  const sizeX = Math.max(1e-4, max[0] - min[0]);
  const sizeY = Math.max(1e-4, max[1] - min[1]);
  const sizeZ = Math.max(1e-4, max[2] - min[2]);

  const scale = Math.min(
    targetWidth / sizeX,
    targetHeight / sizeY,
    targetDepth / sizeZ,
  );

  const centerX = (min[0] + max[0]) * 0.5;
  const centerZ = (min[2] + max[2]) * 0.5;

  return {
    scale,
    offset: [-centerX * scale, -min[1] * scale, -centerZ * scale],
  };
}

export interface ParticleVector {
  dx: number;
  dy: number;
  dz: number;
  speed: number;
  spin: number;
  size: number;
}

/**
 * Generates deterministic 12-particle geometric spark burst vectors
 * evenly distributed around a floor tier.
 */
export function generateParticleBurstVectors(count = 12): ParticleVector[] {
  const vectors: ParticleVector[] = [];
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + (i % 2 === 0 ? 0.14 : -0.1);
    const lift = 0.45 + (i % 3) * 0.25;
    vectors.push({
      dx: Math.cos(angle),
      dy: lift,
      dz: Math.sin(angle),
      speed: 1.55 + (i % 4) * 0.28,
      spin: (i % 2 === 0 ? 1 : -1) * (4.5 + (i % 3) * 1.4),
      size: 0.1 + (i % 3) * 0.025,
    });
  }
  return vectors;
}
