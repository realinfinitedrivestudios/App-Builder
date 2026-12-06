import { useEffect, useMemo, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import type { ProjectBuilding } from '../../types/schema';
import {
  computeFloorPositions,
  isTapNotDrag,
} from '../../utils/building3dMath';
import { calculateBuildingProgress } from '../../utils/buildingLogic';
import {
  playTactileClick,
  unlockAudioOnFirstGesture,
} from '../../utils/soundSynth';
import { ProceduralModuleMesh } from './ProceduralModuleMesh';

const LONG_PRESS_MS = 500;

interface Building3DGroupProps {
  building: ProjectBuilding;
  worldPosition: [number, number, number];
  isFocusedBuilding: boolean;
  isAnyBuildingFocused: boolean;
  isExternallyHovered: boolean;
  selectedModuleId: string | null;
  explodedFloors: boolean;
  isDarkTheme: boolean;
  isSoftwareGl: boolean;
  moduleNoteIds: Set<string>;
  onSelectBuilding: (buildingId: string) => void;
  onSelectModule: (moduleId: string) => void;
  onOpenRadialMenu: (target: {
    buildingId: string;
    moduleId: string;
    x: number;
    y: number;
  }) => void;
}

// Shared radial contact shadow texture for grounded diorama feel
const CONTACT_SHADOW_TEXTURE = (() => {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.12,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(18, 16, 14, 0.45)');
  grad.addColorStop(0.6, 'rgba(18, 16, 14, 0.18)');
  grad.addColorStop(1, 'rgba(18, 16, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
})();

export function Building3DGroup({
  building,
  worldPosition,
  isFocusedBuilding,
  isAnyBuildingFocused,
  isExternallyHovered,
  selectedModuleId,
  explodedFloors,
  isDarkTheme,
  isSoftwareGl,
  moduleNoteIds,
  onSelectBuilding,
  onSelectModule,
  onOpenRadialMenu,
}: Building3DGroupProps) {
  const { invalidate } = useThree();
  const [hoveredBuilding, setHoveredBuilding] = useState(false);
  const [hoveredModuleId, setHoveredModuleId] = useState<string | null>(null);

  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef(false);

  const isDimmed = isAnyBuildingFocused && !isFocusedBuilding;
  const isInteractive = !isDimmed;

  const stackLayout = useMemo(
    () =>
      computeFloorPositions(
        building.modules,
        isFocusedBuilding && explodedFloors,
      ),
    [building.modules, isFocusedBuilding, explodedFloors],
  );

  const floorPlacementMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of stackLayout.floors) {
      map.set(f.id, f.baseY);
    }
    return map;
  }, [stackLayout]);

  const progress = useMemo(
    () => calculateBuildingProgress(building),
    [building],
  );

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearLongPress();
    };
  }, []);

  useEffect(() => {
    if (isDimmed) {
      setHoveredBuilding(false);
      setHoveredModuleId(null);
      clearLongPress();
    }
  }, [isDimmed]);

  const handleModulePointerDown = (
    e: ThreeEvent<PointerEvent>,
    moduleId: string,
  ) => {
    if (!isInteractive) return;
    e.stopPropagation();
    unlockAudioOnFirstGesture();

    const cx = e.nativeEvent.clientX;
    const cy = e.nativeEvent.clientY;
    pointerStartRef.current = { x: cx, y: cy };
    longPressTriggeredRef.current = false;
    clearLongPress();

    // Level 2: Press & Hold (500ms) opens Radial Quick-Action Menu
    if (isFocusedBuilding) {
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTriggeredRef.current = true;
        onOpenRadialMenu({
          buildingId: building.id,
          moduleId,
          x: cx,
          y: cy,
        });
      }, LONG_PRESS_MS);
    }
  };

  const handleModulePointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!pointerStartRef.current) return;
    const movedTooFar = !isTapNotDrag(
      pointerStartRef.current.x,
      pointerStartRef.current.y,
      e.nativeEvent.clientX,
      e.nativeEvent.clientY,
    );
    if (movedTooFar) {
      clearLongPress();
    }
  };

  const handleModulePointerUp = (
    e: ThreeEvent<PointerEvent>,
    moduleId: string,
  ) => {
    if (!isInteractive) return;
    e.stopPropagation();
    clearLongPress();

    const start = pointerStartRef.current;
    pointerStartRef.current = null;

    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }

    if (!start) return;
    const isTap = isTapNotDrag(
      start.x,
      start.y,
      e.nativeEvent.clientX,
      e.nativeEvent.clientY,
    );
    if (!isTap) return;

    playTactileClick();
    if (!isFocusedBuilding) {
      // Level 1 tap -> Fly into Level 2 Expanded Building Focus
      onSelectBuilding(building.id);
    } else {
      // Level 2 tap -> Focus specific floor in Inspector Drawer
      onSelectModule(moduleId);
    }
  };

  const showHoverPill =
    !isAnyBuildingFocused && (hoveredBuilding || isExternallyHovered);

  return (
    <group position={worldPosition} name={`building-${building.id}`}>
      {/* Soft radial contact shadow plane beneath building */}
      {CONTACT_SHADOW_TEXTURE && (
        <mesh
          position={[0, 0.015, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={1}
        >
          <circleGeometry args={[2.35, 32]} />
          <meshBasicMaterial
            map={CONTACT_SHADOW_TEXTURE}
            transparent
            opacity={isDimmed ? 0.12 : isDarkTheme ? 0.65 : 0.45}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Subtle architectural plot plinth border on campus table */}
      <mesh
        position={[0, 0.018, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow={!isSoftwareGl}
      >
        <ringGeometry args={[1.95, 2.02, 4]} />
        <meshStandardMaterial
          color={
            isFocusedBuilding || hoveredBuilding || isExternallyHovered
              ? building.accentColor
              : isDarkTheme
                ? '#3B4252'
                : '#CBC3B5'
          }
          roughness={0.8}
          transparent
          opacity={isDimmed ? 0.15 : 0.72}
          polygonOffset
          polygonOffsetFactor={-1}
          polygonOffsetUnits={-1}
        />
      </mesh>

      {/* Stacked Architectural Modules (Bottom -> Top) */}
      {building.modules.map((mod) => {
        const targetBaseY = floorPlacementMap.get(mod.id) ?? 0;
        const isModSelected = isFocusedBuilding && selectedModuleId === mod.id;
        const isModHovered =
          isInteractive &&
          (isFocusedBuilding
            ? hoveredModuleId === mod.id
            : hoveredBuilding || isExternallyHovered);

        return (
          <group
            key={mod.id}
            onPointerOver={(e) => {
              if (!isInteractive) return;
              e.stopPropagation();
              setHoveredBuilding(true);
              if (isFocusedBuilding) setHoveredModuleId(mod.id);
              document.body.style.cursor = 'pointer';
              invalidate();
            }}
            onPointerOut={(e) => {
              if (!isInteractive) return;
              e.stopPropagation();
              setHoveredBuilding(false);
              setHoveredModuleId((prev) => (prev === mod.id ? null : prev));
              clearLongPress();
              document.body.style.cursor = 'default';
              invalidate();
            }}
            onPointerDown={(e) => handleModulePointerDown(e, mod.id)}
            onPointerMove={handleModulePointerMove}
            onPointerUp={(e) => handleModulePointerUp(e, mod.id)}
          >
            <ProceduralModuleMesh
              module={mod}
              accentColor={building.accentColor}
              targetBaseY={targetBaseY}
              dimmed={isDimmed}
              isSelected={isModSelected}
              isHovered={isModHovered}
              hasNotes={moduleNoteIds.has(mod.id)}
              isDarkTheme={isDarkTheme}
              isSoftwareGl={isSoftwareGl}
            />
          </group>
        );
      })}

      {/* Level 1 Strict Anti-Clutter Floating Pill: Visible ONLY on Hover/Focus */}
      {showHoverPill && (
        <Html
          position={[0, stackLayout.totalHeight + 0.75, 0]}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: 'none' }}
        >
          <div className="w-44 rounded-xl border border-stone-900/15 bg-[#FAF8F4]/95 px-3 py-2 shadow-lg dark:border-white/15 dark:bg-[#1E222B]/95">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs font-semibold text-[#1C1B18] dark:text-[#F2F0EB]">
                {building.name}
              </span>
              <span className="shrink-0 font-mono text-[11px] font-medium tabular-nums text-stone-500 dark:text-stone-400">
                {progress.completed}/{progress.total}
              </span>
            </div>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-stone-900/12 dark:bg-white/12">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${progress.percent}%`,
                  backgroundColor: building.accentColor,
                }}
              />
            </div>
          </div>
        </Html>
      )}
    </group>
  );
}
