import { useEffect, useMemo, useRef, useState } from 'react';
import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Plus } from 'lucide-react';
import { useAppBuilderStore } from '../../store/useAppBuilderStore';
import {
  computeCameraPreset,
  getCampusWorldPosition,
} from '../../utils/building3dMath';
import { calculateBuildingProgress } from '../../utils/buildingLogic';
import { Building3DGroup } from './Building3DGroup';
import { detectSoftwareGl } from './glDetect';

// Pre-allocated scratch vectors outside render loop (zero GC in useFrame)
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function StudioEnvironment() {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  }, [gl, scene]);

  return null;
}

function DraftingTableGround({
  isDarkTheme,
  isSoftwareGl,
}: {
  isDarkTheme: boolean;
  isSoftwareGl: boolean;
}) {
  const { gl, invalidate } = useThree();

  const gridTexture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = isDarkTheme ? '#161920' : '#F4F1EA';
    ctx.fillRect(0, 0, size, size);

    // Fine drafting subdivisions (4x4 per tile)
    ctx.strokeStyle = isDarkTheme
      ? 'rgba(242, 240, 235, 0.085)'
      : 'rgba(28, 27, 24, 0.095)';
    ctx.lineWidth = 1;
    const step = size / 4;
    for (let i = 1; i < 4; i += 1) {
      const p = i * step + 0.5;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }

    // Major architectural grid line on tile edges
    ctx.strokeStyle = isDarkTheme
      ? 'rgba(242, 240, 235, 0.17)'
      : 'rgba(28, 27, 24, 0.19)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, size - 1.5, size - 1.5);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(22, 22);
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
    return tex;
  }, [isDarkTheme, gl]);

  useEffect(() => {
    invalidate();
    return () => {
      gridTexture?.dispose();
    };
  }, [gridTexture, invalidate]);

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0]}
      receiveShadow={!isSoftwareGl}
      name="drafting-table-surface"
    >
      <planeGeometry args={[120, 120]} />
      <meshStandardMaterial
        map={gridTexture ?? undefined}
        color={gridTexture ? '#ffffff' : isDarkTheme ? '#161920' : '#F4F1EA'}
        roughness={0.94}
        metalness={0.0}
      />
    </mesh>
  );
}

function CameraRig({
  preset,
  isSoftwareGl,
}: {
  preset: {
    position: [number, number, number];
    target: [number, number, number];
  };
  isSoftwareGl: boolean;
}) {
  const { camera, invalidate } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const transitioningRef = useRef(true);
  const initializedRef = useRef(false);

  useEffect(() => {
    _targetPos.set(preset.position[0], preset.position[1], preset.position[2]);
    _targetLook.set(preset.target[0], preset.target[1], preset.target[2]);

    if (!initializedRef.current || isSoftwareGl) {
      initializedRef.current = true;
      camera.position.copy(_targetPos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(_targetLook);
        controlsRef.current.update();
      } else {
        camera.lookAt(_targetLook);
      }
      transitioningRef.current = false;
      invalidate();
      return;
    }

    transitioningRef.current = true;
    invalidate();
  }, [
    preset.position[0],
    preset.position[1],
    preset.position[2],
    preset.target[0],
    preset.target[1],
    preset.target[2],
    camera,
    invalidate,
    isSoftwareGl,
  ]);

  useFrame((_, delta) => {
    if (!transitioningRef.current || !controlsRef.current) return;
    const dt = Math.min(delta, 0.05);

    camera.position.x = THREE.MathUtils.damp(
      camera.position.x,
      _targetPos.x,
      6.5,
      dt,
    );
    camera.position.y = THREE.MathUtils.damp(
      camera.position.y,
      _targetPos.y,
      6.5,
      dt,
    );
    camera.position.z = THREE.MathUtils.damp(
      camera.position.z,
      _targetPos.z,
      6.5,
      dt,
    );

    const tgt = controlsRef.current.target;
    tgt.x = THREE.MathUtils.damp(tgt.x, _targetLook.x, 6.5, dt);
    tgt.y = THREE.MathUtils.damp(tgt.y, _targetLook.y, 6.5, dt);
    tgt.z = THREE.MathUtils.damp(tgt.z, _targetLook.z, 6.5, dt);

    controlsRef.current.update();

    const posErr = camera.position.distanceTo(_targetPos);
    const lookErr = tgt.distanceTo(_targetLook);

    if (posErr < 0.025 && lookErr < 0.025) {
      camera.position.copy(_targetPos);
      tgt.copy(_targetLook);
      controlsRef.current.update();
      transitioningRef.current = false;
    } else {
      invalidate();
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      enablePan={true}
      enableRotate={true}
      enableZoom={true}
      minDistance={6}
      maxDistance={56}
      minPolarAngle={0.22}
      maxPolarAngle={Math.PI / 2.25}
      onStart={() => {
        transitioningRef.current = false;
      }}
      onChange={() => {
        invalidate();
      }}
    />
  );
}

function SceneThemeSync({ isDarkTheme }: { isDarkTheme: boolean }) {
  const { scene, invalidate } = useThree();

  useEffect(() => {
    const bgHex = isDarkTheme ? '#161920' : '#F4F1EA';
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 34, 82);
    invalidate();
  }, [isDarkTheme, scene, invalidate]);

  return null;
}

export function BuildingSpaceCanvas() {
  const buildings = useAppBuilderStore((s) => s.buildings);
  const notes = useAppBuilderStore((s) => s.notes);
  const hydrated = useAppBuilderStore((s) => s.hydrated);
  const theme = useAppBuilderStore((s) => s.theme);
  const selectedBuildingId = useAppBuilderStore((s) => s.selectedBuildingId);
  const selectedModuleId = useAppBuilderStore((s) => s.selectedModuleId);
  const explodedFloors = useAppBuilderStore((s) => s.explodedFloors);
  const selectBuilding = useAppBuilderStore((s) => s.selectBuilding);
  const selectModule = useAppBuilderStore((s) => s.selectModule);
  const openRadialMenu = useAppBuilderStore((s) => s.openRadialMenu);
  const closeRadialMenu = useAppBuilderStore((s) => s.closeRadialMenu);
  const setNewBuildingModalOpen = useAppBuilderStore(
    (s) => s.setNewBuildingModalOpen,
  );

  const [contextLost, setContextLost] = useState(false);
  const [focusedAccessibleBuildingId, setFocusedAccessibleBuildingId] =
    useState<string | null>(null);
  const [isDesktopWide, setIsDesktopWide] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );

  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const isDarkTheme = theme === 'dark';

  useEffect(() => {
    const onResize = () => setIsDesktopWide(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const moduleNoteIds = useMemo(() => {
    const set = new Set<string>();
    for (const n of notes) {
      if (n.scope === 'module' && n.targetId) {
        set.add(n.targetId);
      }
    }
    return set;
  }, [notes]);

  const cameraPreset = useMemo(
    () =>
      computeCameraPreset(
        buildings,
        selectedBuildingId,
        explodedFloors,
        isDesktopWide,
      ),
    [buildings, selectedBuildingId, explodedFloors, isDesktopWide],
  );

  const lodLevel = selectedBuildingId ? '2' : '1';

  return (
    <main
      className="relative h-full w-full overflow-hidden bg-[#F4F1EA] dark:bg-[#161920]"
      data-testid="building-space-3d-canvas"
      data-lod-level={lodLevel}
      data-exploded={explodedFloors ? 'true' : 'false'}
      data-building-count={buildings.length}
    >
      {/* Screen-reader & keyboard navigation layer (zero visual clutter on Level 1) */}
      {hydrated && buildings.length > 0 && (
        <div
          className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:left-4 focus-within:top-20 focus-within:z-40 focus-within:flex focus-within:gap-2"
          aria-label="Campus buildings keyboard navigation"
        >
          {buildings.map((b) => {
            const p = calculateBuildingProgress(b);
            return (
              <button
                key={b.id}
                type="button"
                onFocus={() => setFocusedAccessibleBuildingId(b.id)}
                onBlur={() => setFocusedAccessibleBuildingId(null)}
                onClick={() => selectBuilding(b.id)}
                className="rounded-xl border border-stone-900/20 bg-white px-3 py-2 text-xs font-semibold text-[#1C1B18] shadow-md dark:border-white/20 dark:bg-[#1E222B] dark:text-[#F2F0EB]"
              >
                Inspect {b.name}, {p.completed} of {p.total} floors complete
              </button>
            );
          })}
        </div>
      )}

      {!hydrated ? (
        <div className="flex h-full w-full items-center justify-center text-sm font-medium text-stone-500 dark:text-stone-400">
          Loading Building Space…
        </div>
      ) : contextLost ? (
        <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
          <div className="max-w-sm rounded-2xl border border-stone-900/12 bg-white/95 p-6 shadow-md dark:border-white/12 dark:bg-[#1E222B]/95">
            <h1 className="text-base font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
              3D Viewport Paused
            </h1>
            <p className="mt-1.5 text-xs text-stone-600 dark:text-stone-400">
              WebGL context was temporarily lost. Reload or tap retry to restore
              the isometric studio.
            </p>
            <button
              type="button"
              onClick={() => setContextLost(false)}
              className="mt-4 min-h-[44px] rounded-xl bg-[#1C1B18] px-4 text-xs font-semibold text-[#F4F1EA] dark:bg-[#F2F0EB] dark:text-[#161920]"
            >
              Restore 3D View
            </button>
          </div>
        </div>
      ) : (
        <div className="h-full w-full">
          <Canvas
            dpr={isSoftwareGl ? 1 : [1, 2]}
            frameloop="demand"
            shadows={!isSoftwareGl}
            camera={{
              fov: 32,
              near: 0.5,
              far: 160,
              position: cameraPreset.position,
            }}
            gl={{
              antialias: !isSoftwareGl,
              powerPreference: 'high-performance',
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.08,
            }}
            onCreated={({ gl }) => {
              gl.outputColorSpace = THREE.SRGBColorSpace;
              const canvas = gl.domElement;
              canvas.addEventListener('webglcontextlost', (e) => {
                e.preventDefault();
                setContextLost(true);
              });
              canvas.addEventListener('webglcontextrestored', () => {
                setContextLost(false);
              });
            }}
            onPointerMissed={() => {
              closeRadialMenu();
            }}
          >
            <SceneThemeSync isDarkTheme={isDarkTheme} />
            <StudioEnvironment />

            {/* Soft 3-point warm isometric diorama lighting rig */}
            <hemisphereLight
              args={[
                isDarkTheme ? '#B8D4F2' : '#DCEEFF',
                isDarkTheme ? '#2C2722' : '#D5C7B2',
                isDarkTheme ? 0.72 : 0.85,
              ]}
            />
            <directionalLight
              position={[11, 18, 10]}
              intensity={isDarkTheme ? 1.65 : 1.85}
              color="#FFF5E4"
              castShadow={!isSoftwareGl}
              shadow-mapSize={[1024, 1024]}
              shadow-bias={-0.0005}
              shadow-normalBias={0.02}
              shadow-camera-near={2}
              shadow-camera-far={48}
              shadow-camera-left={-16}
              shadow-camera-right={16}
              shadow-camera-top={16}
              shadow-camera-bottom={-16}
            />
            <directionalLight
              position={[-10, 9, -9]}
              intensity={isDarkTheme ? 0.55 : 0.42}
              color="#C7DDF5"
            />

            <DraftingTableGround
              isDarkTheme={isDarkTheme}
              isSoftwareGl={isSoftwareGl}
            />

            {buildings.map((building) => {
              const worldPos = getCampusWorldPosition(
                building.gridPosition,
                buildings,
              );
              return (
                <Building3DGroup
                  key={building.id}
                  building={building}
                  worldPosition={worldPos}
                  isFocusedBuilding={selectedBuildingId === building.id}
                  isAnyBuildingFocused={selectedBuildingId !== null}
                  isExternallyHovered={
                    focusedAccessibleBuildingId === building.id
                  }
                  selectedModuleId={selectedModuleId}
                  explodedFloors={explodedFloors}
                  isDarkTheme={isDarkTheme}
                  isSoftwareGl={isSoftwareGl}
                  moduleNoteIds={moduleNoteIds}
                  onSelectBuilding={selectBuilding}
                  onSelectModule={selectModule}
                  onOpenRadialMenu={openRadialMenu}
                />
              );
            })}

            <CameraRig preset={cameraPreset} isSoftwareGl={isSoftwareGl} />
          </Canvas>
        </div>
      )}

      {/* Empty Campus Overlay */}
      {hydrated && buildings.length === 0 && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
          <div className="pointer-events-auto flex max-w-sm flex-col items-center rounded-2xl border border-stone-900/12 bg-[#FAF8F4]/95 p-8 text-center shadow-lg dark:border-white/12 dark:bg-[#1E222B]/95">
            <h1 className="text-lg font-bold text-[#1C1B18] dark:text-[#F2F0EB]">
              Empty Building Space
            </h1>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-400">
              Spawn your first 3D app building from a genre template.
            </p>
            <button
              type="button"
              onClick={() => setNewBuildingModalOpen(true)}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1C1B18] px-4 py-2 text-sm font-semibold text-[#F4F1EA] hover:bg-stone-800 dark:bg-[#F2F0EB] dark:text-[#161920]"
            >
              <Plus className="h-4 w-4" />
              <span>New Building</span>
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
