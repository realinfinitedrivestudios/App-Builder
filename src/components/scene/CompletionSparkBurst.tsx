import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { generateParticleBurstVectors } from '../../utils/building3dMath';

interface CompletionSparkBurstProps {
  burstKey: number;
  accentColor: string;
  radius: number;
  yOffset: number;
}

const BURST_DURATION = 0.72;
const SPARK_GEO = new THREE.OctahedronGeometry(1, 0);

export function CompletionSparkBurst({
  burstKey,
  accentColor,
  radius,
  yOffset,
}: CompletionSparkBurstProps) {
  const { invalidate } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const progressRef = useRef<number>(1);
  const vectors = useMemo(() => generateParticleBurstVectors(12), []);

  const sparkMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(accentColor),
        emissive: new THREE.Color(accentColor),
        emissiveIntensity: 0.8,
        roughness: 0.25,
        metalness: 0.4,
        transparent: true,
        opacity: 0,
      }),
    [accentColor],
  );

  useEffect(() => {
    return () => {
      sparkMaterial.dispose();
    };
  }, [sparkMaterial]);

  useEffect(() => {
    if (burstKey <= 0) return;
    progressRef.current = 0;
    invalidate();
  }, [burstKey, invalidate]);

  useFrame((_, delta) => {
    if (progressRef.current >= 1 || !groupRef.current) return;

    const dt = Math.min(delta, 0.05);
    progressRef.current = Math.min(1, progressRef.current + dt / BURST_DURATION);
    const t = progressRef.current;
    const easeOut = 1 - Math.pow(1 - t, 3);
    const fade = 1 - Math.pow(t, 2);

    sparkMaterial.opacity = fade;
    const children = groupRef.current.children;

    for (let i = 0; i < children.length; i += 1) {
      const mesh = children[i] as THREE.Mesh;
      const v = vectors[i];
      if (!v) continue;

      const radialDist = radius * 0.52 + easeOut * v.speed * 1.15;
      const liftY = easeOut * v.dy * 1.15 - t * t * 0.55;
      mesh.position.set(v.dx * radialDist, liftY, v.dz * radialDist);
      mesh.rotation.set(t * v.spin, t * v.spin * 0.7, 0);
      const s = v.size * (1 - t * 0.65);
      mesh.scale.setScalar(Math.max(0.001, s));
      mesh.visible = t < 0.98;
    }

    if (progressRef.current < 1) {
      invalidate();
    } else {
      sparkMaterial.opacity = 0;
    }
  });

  if (burstKey <= 0) return null;

  return (
    <group ref={groupRef} position={[0, yOffset, 0]} name="completion-spark-burst">
      {vectors.map((_, idx) => (
        <mesh
          key={idx}
          geometry={SPARK_GEO}
          material={sparkMaterial}
          visible={false}
        />
      ))}
    </group>
  );
}
