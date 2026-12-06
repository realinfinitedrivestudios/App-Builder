import { useEffect, useMemo, useRef, useState } from 'react';
import { Edges } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CATEGORY_META_MAP } from '../../data/resourceAtlas';
import type { BuildingModule } from '../../types/schema';
import { FLOOR_METRICS } from '../../utils/building3dMath';
import { CompletionSparkBurst } from './CompletionSparkBurst';
import { GlbModuleOverride } from './GlbModuleOverride';

interface ProceduralModuleMeshProps {
  module: BuildingModule;
  accentColor: string;
  targetBaseY: number;
  dimmed: boolean;
  isSelected: boolean;
  isHovered: boolean;
  hasNotes: boolean;
  isDarkTheme: boolean;
  isSoftwareGl: boolean;
}

// Shared static extruded beveled plinth geometry for foundation
const FOUNDATION_BEVEL_GEO = (() => {
  const w = 2.66;
  const d = 2.66;
  const r = 0.14;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2 + r, -d / 2);
  shape.lineTo(w / 2 - r, -d / 2);
  shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + r);
  shape.lineTo(w / 2, d / 2 - r);
  shape.quadraticCurveTo(w / 2, d / 2, w / 2 - r, d / 2);
  shape.lineTo(-w / 2 + r, d / 2);
  shape.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - r);
  shape.lineTo(-w / 2, -d / 2 + r);
  shape.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + r, -d / 2);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.05, 0);
  return geo;
})();

export function ProceduralModuleMesh({
  module,
  accentColor,
  targetBaseY,
  dimmed,
  isSelected,
  isHovered,
  hasNotes,
  isDarkTheme,
  isSoftwareGl,
}: ProceduralModuleMeshProps) {
  const { invalidate } = useThree();
  const rootRef = useRef<THREE.Group>(null);
  const animGroupRef = useRef<THREE.Group>(null);
  const prevCompletedRef = useRef<boolean>(module.completed);
  const springTimeRef = useRef<number>(1);
  const currentYRef = useRef<number>(targetBaseY);
  const [burstKey, setBurstKey] = useState(0);

  const metric = FLOOR_METRICS[module.architectureStyle];
  const categoryColor = CATEGORY_META_MAP[module.category]?.color ?? accentColor;

  // Detect Incomplete -> Completed transition for spring drop-in + 12-particle burst
  useEffect(() => {
    if (!prevCompletedRef.current && module.completed) {
      springTimeRef.current = 0;
      setBurstKey((k) => k + 1);
      invalidate();
    }
    prevCompletedRef.current = module.completed;
  }, [module.completed, invalidate]);

  // Trigger demand re-render whenever layout target Y or appearance changes
  useEffect(() => {
    invalidate();
  }, [targetBaseY, dimmed, isSelected, isHovered, isDarkTheme, module.completed, invalidate]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    let needsMoreFrames = false;

    // 1. Smoothly damp floor Y (for Explode Floors & reorder transitions)
    if (rootRef.current) {
      if (isSoftwareGl) {
        currentYRef.current = targetBaseY;
        rootRef.current.position.y = targetBaseY;
      } else {
        const diff = Math.abs(currentYRef.current - targetBaseY);
        if (diff > 0.002) {
          currentYRef.current = THREE.MathUtils.damp(
            currentYRef.current,
            targetBaseY,
            10,
            dt,
          );
          rootRef.current.position.y = currentYRef.current;
          needsMoreFrames = true;
        } else if (diff > 0) {
          currentYRef.current = targetBaseY;
          rootRef.current.position.y = targetBaseY;
        }
      }
    }

    // 2. Spring scale-pop & drop-in on Silhouette -> Solid transition
    if (animGroupRef.current && springTimeRef.current < 1) {
      springTimeRef.current = Math.min(1, springTimeRef.current + dt / 0.48);
      const t = springTimeRef.current;
      // Underdamped spring curve
      const overshoot = Math.exp(-5.5 * t) * Math.sin(t * Math.PI * 2.5);
      const scaleXZ = 1 + overshoot * 0.14;
      const scaleY = 1 - overshoot * 0.1;
      const dropY = Math.pow(1 - t, 3) * 0.32;

      animGroupRef.current.scale.set(scaleXZ, scaleY, scaleXZ);
      animGroupRef.current.position.y = dropY;
      if (springTimeRef.current < 1) {
        needsMoreFrames = true;
      } else {
        animGroupRef.current.scale.set(1, 1, 1);
        animGroupRef.current.position.y = 0;
      }
    }

    if (needsMoreFrames) {
      invalidate();
    }
  });

  // Calibrated warm diorama palette & materials
  const colors = useMemo(() => {
    const accent = new THREE.Color(accentColor);
    const cat = new THREE.Color(categoryColor);
    const blendedPrimary = accent.clone().lerp(cat, 0.28);

    const warmStone = isDarkTheme ? '#5A5854' : '#7B746A';
    const warmPlaster = isDarkTheme ? '#CFCBC2' : '#F3EEE3';
    const slateTrim = isDarkTheme ? '#2C323E' : '#3E3A36';
    const metallicSteel = isDarkTheme ? '#94A3B8' : '#78716C';
    const glassTint = isDarkTheme ? '#7DD3FC' : '#5EA8C4';
    const blueprintFill = isDarkTheme ? '#7DD3FC' : '#3B6E8C';
    const edgeColor =
      isSelected || isHovered
        ? '#F59E0B'
        : isDarkTheme
          ? '#67B8DE'
          : '#3B6E8C';

    return {
      primary: `#${blendedPrimary.getHexString()}`,
      accent: accentColor,
      warmStone,
      warmPlaster,
      slateTrim,
      metallicSteel,
      glassTint,
      blueprintFill,
      edgeColor,
    };
  }, [accentColor, categoryColor, isDarkTheme, isSelected, isHovered]);

  const isSolid = module.completed;
  const castShadow = isSolid && !dimmed && !isSoftwareGl;
  const receiveShadow = isSolid && !dimmed && !isSoftwareGl;

  // Shared material helper props for Silhouette vs Solid vs Dimmed states
  const getMatProps = (
    solidColor: string,
    roughness: number,
    metalness = 0.08,
    extra?: { emissive?: string; emissiveIntensity?: number },
  ) => {
    if (!isSolid) {
      return {
        color: colors.blueprintFill,
        roughness: 0.7,
        metalness: 0.05,
        transparent: true,
        opacity: dimmed ? 0.06 : isSelected ? 0.34 : isHovered ? 0.28 : 0.22,
        depthWrite: false,
      };
    }

    const emissiveHex =
      isSelected && !dimmed
        ? colors.accent
        : extra?.emissive
          ? extra.emissive
          : '#000000';
    const emissiveIntensity =
      isSelected && !dimmed
        ? 0.2
        : isHovered && !dimmed
          ? 0.1
          : (extra?.emissiveIntensity ?? 0);

    return {
      color: solidColor,
      roughness,
      metalness,
      emissive: emissiveHex,
      emissiveIntensity,
      transparent: dimmed,
      opacity: dimmed ? 0.18 : 1,
      depthWrite: !dimmed,
    };
  };

  const renderEdges = (threshold = 18) =>
    !isSolid || isSelected ? (
      <Edges
        scale={1.003}
        threshold={threshold}
        color={colors.edgeColor}
        opacity={dimmed ? 0.16 : isSelected ? 1 : 0.78}
        transparent
      />
    ) : null;

  // Render composite 3-12 part procedural geometry by architectureStyle
  const proceduralGeometry = (() => {
    switch (module.architectureStyle) {
      case 'foundation':
        return (
          <group name="module-foundation">
            {/* 1. Primary beveled stone plinth */}
            <mesh
              geometry={FOUNDATION_BEVEL_GEO}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <meshStandardMaterial {...getMatProps(colors.warmStone, 0.88, 0.05)} />
              {renderEdges(20)}
            </mesh>
            {/* 2. Stepped recessed drafting trim band */}
            <mesh
              position={[0, 0.43, 0]}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <boxGeometry args={[2.52, 0.07, 2.52]} />
              <meshStandardMaterial {...getMatProps(colors.slateTrim, 0.55, 0.22)} />
            </mesh>
            {/* 3. Upper concrete cap deck */}
            <mesh
              position={[0, 0.49, 0]}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <boxGeometry args={[2.38, 0.05, 2.38]} />
              <meshStandardMaterial {...getMatProps(colors.warmPlaster, 0.82, 0.04)} />
            </mesh>
            {/* 4-7. Four metallic corner anchor bollards */}
            {[
              [-1.18, -1.18],
              [1.18, -1.18],
              [-1.18, 1.18],
              [1.18, 1.18],
            ].map(([cx, cz], idx) => (
              <mesh
                key={idx}
                position={[cx, 0.48, cz]}
                castShadow={castShadow}
              >
                <cylinderGeometry args={[0.06, 0.075, 0.12, 8]} />
                <meshStandardMaterial
                  {...getMatProps(colors.metallicSteel, 0.28, 0.72)}
                />
              </mesh>
            ))}
          </group>
        );

      case 'glass-floor':
        return (
          <group name="module-glass-floor">
            {/* 1. Bottom architectural floor slab */}
            <mesh
              position={[0, 0.05, 0]}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <boxGeometry args={[2.32, 0.1, 2.32]} />
              <meshStandardMaterial {...getMatProps(colors.warmPlaster, 0.8, 0.05)} />
              {renderEdges()}
            </mesh>
            {/* 2. Recessed glazing window bay core */}
            <mesh
              position={[0, 0.31, 0]}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <boxGeometry args={[2.06, 0.42, 2.06]} />
              <meshStandardMaterial
                {...getMatProps(colors.glassTint, 0.14, 0.28)}
                transparent={true}
                opacity={!isSolid ? (dimmed ? 0.06 : 0.22) : dimmed ? 0.15 : 0.78}
              />
              {renderEdges()}
            </mesh>
            {/* 3. Interior warm core accent */}
            {isSolid && !dimmed && (
              <mesh position={[0, 0.31, 0]}>
                <boxGeometry args={[1.52, 0.34, 1.52]} />
                <meshStandardMaterial
                  color={colors.primary}
                  roughness={0.65}
                  metalness={0.05}
                />
              </mesh>
            )}
            {/* 4. Top cornice slab */}
            <mesh
              position={[0, 0.57, 0]}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <boxGeometry args={[2.36, 0.1, 2.36]} />
              <meshStandardMaterial {...getMatProps(colors.warmPlaster, 0.78, 0.05)} />
              {renderEdges()}
            </mesh>
            {/* 5-8. Four structural corner columns */}
            {[
              [-1.08, -1.08],
              [1.08, -1.08],
              [-1.08, 1.08],
              [1.08, 1.08],
            ].map(([cx, cz], idx) => (
              <mesh
                key={idx}
                position={[cx, 0.31, cz]}
                castShadow={castShadow}
              >
                <boxGeometry args={[0.16, 0.44, 0.16]} />
                <meshStandardMaterial
                  {...getMatProps(colors.primary, 0.52, 0.15)}
                />
              </mesh>
            ))}
            {/* 9-12. Center window mullions on all 4 sides */}
            {[
              [0, 1.05, 0.07, 0.06],
              [0, -1.05, 0.07, 0.06],
              [1.05, 0, 0.06, 0.07],
              [-1.05, 0, 0.06, 0.07],
            ].map(([mx, mz, mw, md], idx) => (
              <mesh key={idx} position={[mx, 0.31, mz]}>
                <boxGeometry args={[mw, 0.42, md]} />
                <meshStandardMaterial
                  {...getMatProps(colors.slateTrim, 0.35, 0.55)}
                />
              </mesh>
            ))}
          </group>
        );

      case 'studio-room':
        return (
          <group name="module-studio-room">
            {/* 1. Primary paneled studio body */}
            <mesh
              position={[0, 0.31, 0]}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <boxGeometry args={[2.16, 0.62, 2.16]} />
              <meshStandardMaterial {...getMatProps(colors.primary, 0.72, 0.06)} />
              {renderEdges()}
            </mesh>
            {/* 2. Roof trim frame */}
            <mesh
              position={[0, 0.64, 0]}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <boxGeometry args={[2.22, 0.06, 2.22]} />
              <meshStandardMaterial {...getMatProps(colors.warmPlaster, 0.8, 0.05)} />
            </mesh>
            {/* 3. Raised skylight frame on top */}
            <mesh
              position={[-0.25, 0.71, -0.18]}
              castShadow={castShadow}
            >
              <boxGeometry args={[1.15, 0.1, 0.92]} />
              <meshStandardMaterial {...getMatProps(colors.slateTrim, 0.4, 0.45)} />
            </mesh>
            {/* 4. Skylight glazing pane */}
            <mesh position={[-0.25, 0.765, -0.18]}>
              <boxGeometry args={[0.98, 0.02, 0.76]} />
              <meshStandardMaterial
                {...getMatProps(colors.glassTint, 0.12, 0.3, {
                  emissive: colors.glassTint,
                  emissiveIntensity: isSolid && !dimmed ? 0.12 : 0,
                })}
              />
            </mesh>
            {/* 5. Front architectural studio window */}
            <mesh position={[0, 0.33, 1.09]}>
              <boxGeometry args={[1.24, 0.32, 0.04]} />
              <meshStandardMaterial {...getMatProps(colors.glassTint, 0.14, 0.3)} />
            </mesh>
            {/* 6. Cantilevered side awning over studio window */}
            <mesh
              position={[0, 0.52, 1.24]}
              rotation={[0.28, 0, 0]}
              castShadow={castShadow}
            >
              <boxGeometry args={[1.44, 0.05, 0.36]} />
              <meshStandardMaterial {...getMatProps(colors.warmPlaster, 0.9, 0.02)} />
            </mesh>
            {/* 7-8. Side decorative louver panels */}
            {[-0.35, 0.35].map((lz, idx) => (
              <mesh key={idx} position={[1.09, 0.32, lz]}>
                <boxGeometry args={[0.04, 0.36, 0.42]} />
                <meshStandardMaterial {...getMatProps(colors.slateTrim, 0.42, 0.4)} />
              </mesh>
            ))}
          </group>
        );

      case 'data-tower':
        return (
          <group name="module-data-tower">
            {/* 1. Primary octagonal server cylinder */}
            <mesh
              position={[0, 0.36, 0]}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <cylinderGeometry args={[0.88, 0.92, 0.72, 8]} />
              <meshStandardMaterial {...getMatProps(colors.slateTrim, 0.48, 0.35)} />
              {renderEdges(22)}
            </mesh>
            {/* 2-4. Three brushed metallic horizontal data rings */}
            {[0.16, 0.36, 0.56].map((ry, idx) => (
              <mesh
                key={idx}
                position={[0, ry, 0]}
                castShadow={castShadow}
              >
                <cylinderGeometry args={[0.96, 0.96, 0.06, 8]} />
                <meshStandardMaterial
                  {...getMatProps(colors.metallicSteel, 0.22, 0.78)}
                />
              </mesh>
            ))}
            {/* 5. Glowing accent status band */}
            <mesh position={[0, 0.46, 0]}>
              <cylinderGeometry args={[0.91, 0.91, 0.045, 8]} />
              <meshStandardMaterial
                {...getMatProps(colors.accent, 0.25, 0.2, {
                  emissive: colors.accent,
                  emissiveIntensity: isSolid && !dimmed ? 0.45 : 0,
                })}
              />
            </mesh>
            {/* 6. Top octagonal cooling cap */}
            <mesh
              position={[0, 0.74, 0]}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <cylinderGeometry args={[0.72, 0.84, 0.06, 8]} />
              <meshStandardMaterial {...getMatProps(colors.warmPlaster, 0.75, 0.1)} />
            </mesh>
          </group>
        );

      case 'spire':
        return (
          <group name="module-spire">
            {/* 1. Stepped octagonal base collar */}
            <mesh
              position={[0, 0.09, 0]}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <cylinderGeometry args={[0.72, 0.82, 0.18, 8]} />
              <meshStandardMaterial {...getMatProps(colors.slateTrim, 0.45, 0.4)} />
              {renderEdges(20)}
            </mesh>
            {/* 2. Tapered communications relay mast */}
            <mesh position={[0, 0.5, 0]} castShadow={castShadow}>
              <cylinderGeometry args={[0.075, 0.22, 0.68, 8]} />
              <meshStandardMaterial
                {...getMatProps(colors.metallicSteel, 0.24, 0.76)}
              />
              {renderEdges(24)}
            </mesh>
            {/* 3-6. Four structural buttress struts grounding any upper tier */}
            {[
              [-0.56, -0.56],
              [0.56, -0.56],
              [-0.56, 0.56],
              [0.56, 0.56],
            ].map(([sx, sz], idx) => (
              <mesh
                key={idx}
                position={[sx, 0.52, sz]}
                castShadow={castShadow}
              >
                <cylinderGeometry args={[0.045, 0.06, 0.78, 8]} />
                <meshStandardMaterial
                  {...getMatProps(colors.metallicSteel, 0.28, 0.72)}
                />
              </mesh>
            ))}
            {/* 7-8. Two concentric radial relay rings */}
            {[0.38, 0.64].map((ry, idx) => (
              <mesh
                key={idx}
                position={[0, ry, 0]}
                rotation={[Math.PI / 2, 0, 0]}
              >
                <torusGeometry args={[idx === 0 ? 0.44 : 0.3, 0.028, 8, 20]} />
                <meshStandardMaterial
                  {...getMatProps(colors.primary, 0.32, 0.55)}
                />
              </mesh>
            ))}
            {/* 9. Upper structural ring collar */}
            <mesh position={[0, 0.91, 0]} castShadow={castShadow}>
              <cylinderGeometry args={[0.74, 0.68, 0.08, 8]} />
              <meshStandardMaterial {...getMatProps(colors.warmPlaster, 0.78, 0.08)} />
              {renderEdges(20)}
            </mesh>
            {/* 10. Apex glowing beacon sphere */}
            <mesh position={[0, 0.86, 0]}>
              <sphereGeometry args={[0.11, 14, 14]} />
              <meshStandardMaterial
                {...getMatProps(colors.accent, 0.18, 0.1, {
                  emissive: colors.accent,
                  emissiveIntensity: isSolid && !dimmed ? 0.85 : 0,
                })}
              />
            </mesh>
          </group>
        );

      case 'rooftop':
        return (
          <group name="module-rooftop">
            {/* 1. Main launch terrace slab */}
            <mesh
              position={[0, 0.12, 0]}
              castShadow={castShadow}
              receiveShadow={receiveShadow}
            >
              <boxGeometry args={[2.04, 0.24, 2.04]} />
              <meshStandardMaterial {...getMatProps(colors.warmStone, 0.82, 0.08)} />
              {renderEdges()}
            </mesh>
            {/* 2-5. Raised perimeter parapet walls */}
            {[
              [0, 0.29, 0.97, 2.04, 0.1, 0.1],
              [0, 0.29, -0.97, 2.04, 0.1, 0.1],
              [0.97, 0.29, 0, 0.1, 0.1, 1.84],
              [-0.97, 0.29, 0, 0.1, 0.1, 1.84],
            ].map(([px, py, pz, pw, ph, pd], idx) => (
              <mesh
                key={idx}
                position={[px, py, pz]}
                castShadow={castShadow}
              >
                <boxGeometry args={[pw, ph, pd]} />
                <meshStandardMaterial {...getMatProps(colors.warmPlaster, 0.84, 0.05)} />
              </mesh>
            ))}
            {/* 6. Helipad / launchpad landing ring (polygonOffset prevents Z-fighting) */}
            <mesh position={[0.16, 0.26, 0.12]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.42, 0.54, 24]} />
              <meshStandardMaterial
                {...getMatProps(colors.accent, 0.45, 0.15, {
                  emissive: colors.accent,
                  emissiveIntensity: isSolid && !dimmed ? 0.25 : 0,
                })}
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-1}
              />
            </mesh>
            {/* 7. Compact roof penthouse */}
            <mesh
              position={[-0.56, 0.34, -0.52]}
              castShadow={castShadow}
            >
              <boxGeometry args={[0.56, 0.22, 0.56]} />
              <meshStandardMaterial {...getMatProps(colors.slateTrim, 0.52, 0.3)} />
            </mesh>
            {/* 8-11. Four corner launch beacons */}
            {[
              [-0.94, -0.94],
              [0.94, -0.94],
              [-0.94, 0.94],
              [0.94, 0.94],
            ].map(([bx, bz], idx) => (
              <mesh key={idx} position={[bx, 0.39, bz]}>
                <sphereGeometry args={[0.05, 10, 10]} />
                <meshStandardMaterial
                  {...getMatProps(colors.accent, 0.2, 0.2, {
                    emissive: colors.accent,
                    emissiveIntensity: isSolid && !dimmed ? 0.75 : 0,
                  })}
                />
              </mesh>
            ))}
          </group>
        );
    }
  })();

  const renderedModel = module.customModelUrl ? (
    <GlbModuleOverride
      url={module.customModelUrl}
      targetWidth={metric.width}
      targetHeight={metric.height}
      targetDepth={metric.depth}
      completed={isSolid}
      dimmed={dimmed}
      blueprintColor={colors.blueprintFill}
      fallback={proceduralGeometry}
    />
  ) : (
    proceduralGeometry
  );

  return (
    <group ref={rootRef} position={[0, targetBaseY, 0]}>
      <group ref={animGroupRef}>
        {renderedModel}

        {/* 3D Stylized Sticky-Note Indicator when floor has 1+ attached notes */}
        {hasNotes && !dimmed && (
          <group
            position={[
              metric.width * 0.5 + 0.05,
              metric.height * 0.55,
              metric.depth * 0.32,
            ]}
            rotation={[0, 0.35, -0.08]}
            name="module-note-indicator"
          >
            <mesh castShadow={!isSoftwareGl}>
              <boxGeometry args={[0.04, 0.22, 0.22]} />
              <meshStandardMaterial
                color="#FBBF24"
                roughness={0.55}
                metalness={0.05}
                emissive="#D97706"
                emissiveIntensity={0.22}
              />
            </mesh>
          </group>
        )}
      </group>

      {/* 12-Particle Geometric Spark Burst on Incomplete -> Completed */}
      <CompletionSparkBurst
        burstKey={burstKey}
        accentColor={colors.accent}
        radius={metric.width * 0.55}
        yOffset={metric.height * 0.5}
      />
    </group>
  );
}
