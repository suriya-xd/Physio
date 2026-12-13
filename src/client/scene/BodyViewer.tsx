import { Component, Suspense, useMemo, useRef, type ReactNode } from "react";
import { Canvas, type ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls, useGLTF, useProgress } from "@react-three/drei";
import { Box3, Vector3 } from "three";
import {
  TARGETS,
  TARGET_IDS,
  type TargetId,
  type Vec3,
} from "../../shared/targets";
import type { BodyType, Side } from "../../shared/types";
import { classifyPoint, normalizeTransform } from "./geometry";

const DRAG_THRESHOLD_PX = 5;

export interface PickEvent {
  point: Vec3;
  hit: { targetId: TargetId; side: Side } | null;
}

interface Props {
  bodyType: BodyType;
  marker: Vec3 | null;
  onPick(p: PickEvent): void;
  debugAnchors?: boolean;
}

function Model({
  bodyType,
  onPick,
}: {
  bodyType: BodyType;
  onPick(p: PickEvent): void;
}) {
  const { scene } = useGLTF(`/models/${bodyType}.glb`);
  const down = useRef<{ x: number; y: number } | null>(null);

  // Box is computed once per loaded model, on an untouched clone.
  const { object, scale, offset } = useMemo(() => {
    const object = scene.clone(true);
    const box = new Box3().setFromObject(object);
    const t = normalizeTransform({
      min: box.min.toArray() as Vec3,
      max: box.max.toArray() as Vec3,
    });
    return { object, ...t };
  }, [scene]);

  function handleUp(e: ThreeEvent<PointerEvent>) {
    const start = down.current;
    down.current = null;
    if (!start) return;
    if (
      Math.hypot(e.clientX - start.x, e.clientY - start.y) > DRAG_THRESHOLD_PX
    )
      return; // orbit drag
    e.stopPropagation();
    // The group sits at the world origin with only scale/offset applied, so a
    // world point is already in the normalised 1.8-tall body space.
    const point = e.point.toArray() as Vec3;
    onPick({ point, hit: classifyPoint(point, bodyType) });
  }

  return (
    <group scale={scale} position={offset}>
      <primitive
        object={object}
        onPointerDown={(e: ThreeEvent<PointerEvent>) => {
          down.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={handleUp}
      />
    </group>
  );
}

function DebugAnchors({ bodyType }: { bodyType: BodyType }) {
  return (
    <>
      {TARGET_IDS.flatMap((id) => {
        const def = TARGETS[id];
        const anchors =
          bodyType === "female" && def.femaleAnchors
            ? def.femaleAnchors
            : def.anchors;
        return anchors.flatMap((a, i) => {
          const sides: Vec3[] = def.sided ? [a, [-a[0], a[1], a[2]]] : [a];
          return sides.map((p, j) => (
            <mesh key={`${id}-${i}-${j}`} position={p}>
              <sphereGeometry args={[0.015, 8, 8]} />
              <meshBasicMaterial color="orange" />
              {j === 0 && (
                <Html
                  distanceFactor={4}
                  style={{
                    fontSize: 10,
                    pointerEvents: "none",
                    whiteSpace: "nowrap",
                  }}
                >
                  {def.label}
                </Html>
              )}
            </mesh>
          ));
        });
      })}
    </>
  );
}

// Shown outside the Canvas: a drei <Html> Suspense fallback inside it throws on unmount under React 19.
function ModelLoading() {
  const { active } = useProgress();
  return active ? (
    <p className="viewer-loading" role="status">
      Loading body model…
    </p>
  ) : null;
}

class ModelErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed) {
      return (
        <p role="alert">
          Couldn't load the 3D model. You can still pick a muscle from the list.
        </p>
      );
    }
    return this.props.children;
  }
}

export function BodyViewer({ bodyType, marker, onPick, debugAnchors }: Props) {
  return (
    <ModelErrorBoundary key={bodyType}>
      <Canvas camera={{ position: [0, 1.1, 3], fov: 35 }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[2, 4, 3]} intensity={1.2} />
        <Suspense fallback={null}>
          <Model bodyType={bodyType} onPick={onPick} />
        </Suspense>
        {marker && (
          <mesh position={marker}>
            <sphereGeometry args={[0.02, 16, 16]} />
            <meshBasicMaterial color="red" />
          </mesh>
        )}
        {debugAnchors && <DebugAnchors bodyType={bodyType} />}
        <OrbitControls
          target={new Vector3(0, 0.95, 0)}
          minDistance={1.2}
          maxDistance={5}
          enablePan={false}
        />
      </Canvas>
      <ModelLoading />
    </ModelErrorBoundary>
  );
}
