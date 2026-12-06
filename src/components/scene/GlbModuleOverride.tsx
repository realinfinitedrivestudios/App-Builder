import { Component, Suspense, useMemo, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { computeNormalizedGlbTransform } from '../../utils/building3dMath';

interface GlbInnerProps {
  url: string;
  targetWidth: number;
  targetHeight: number;
  targetDepth: number;
  completed: boolean;
  dimmed: boolean;
  blueprintColor: string;
}

function GlbLoadedMesh({
  url,
  targetWidth,
  targetHeight,
  targetDepth,
  completed,
  dimmed,
  blueprintColor,
}: GlbInnerProps) {
  const gltf = useGLTF(url);

  const { clonedScene, transform } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const norm = computeNormalizedGlbTransform(
      [box.min.x, box.min.y, box.min.z],
      [box.max.x, box.max.y, box.max.z],
      targetWidth * 0.92,
      targetHeight * 0.96,
      targetDepth * 0.92,
    );

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = completed && !dimmed;
        mesh.receiveShadow = completed && !dimmed;

        if (!completed) {
          mesh.material = new THREE.MeshStandardMaterial({
            color: blueprintColor,
            transparent: true,
            opacity: dimmed ? 0.08 : 0.24,
            wireframe: true,
            depthWrite: false,
          });
        } else if (dimmed && mesh.material) {
          const mat = Array.isArray(mesh.material)
            ? mesh.material[0].clone()
            : mesh.material.clone();
          mat.transparent = true;
          mat.opacity = 0.18;
          mesh.material = mat;
        }
      }
    });

    return { clonedScene: clone, transform: norm };
  }, [
    gltf.scene,
    targetWidth,
    targetHeight,
    targetDepth,
    completed,
    dimmed,
    blueprintColor,
  ]);

  return (
    <primitive
      object={clonedScene}
      position={transform.offset}
      scale={[transform.scale, transform.scale, transform.scale]}
    />
  );
}

class GlbErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function GlbModuleOverride(
  props: GlbInnerProps & { fallback: ReactNode },
) {
  return (
    <GlbErrorBoundary fallback={props.fallback}>
      <Suspense fallback={props.fallback}>
        <GlbLoadedMesh {...props} />
      </Suspense>
    </GlbErrorBoundary>
  );
}
