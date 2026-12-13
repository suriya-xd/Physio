import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls, useGLTF, useProgress } from "@react-three/drei";
import { Box3, Spherical, Vector3, type Mesh } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  TARGETS,
  TARGET_IDS,
  type TargetId,
  type Vec3,
} from "../../shared/targets";
import type { BodyType, Side } from "../../shared/types";
import { classifyPoint, facingAngle, normalizeTransform } from "./geometry";

const DRAG_THRESHOLD_PX = 5;

export interface PickEvent {
  point: Vec3;
  hit: { targetId: TargetId; side: Side } | null;
}

type Focus = { targetId: TargetId; side: Side };

interface Props {
  bodyType: BodyType;
  marker: Vec3 | null;
  /** The selected muscle: the camera turns to face it and a marker settles on it. */
  focus?: Focus | null;
  onPick(p: PickEvent): void;
  debugAnchors?: boolean;
}

function Model({
  bodyType,
  onPick,
  onReady,
}: {
  bodyType: BodyType;
  onPick(p: PickEvent): void;
  onReady(b: BodyType): void;
}) {
  const { scene } = useGLTF(`/models/${bodyType}.glb`);
  const down = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => onReady(bodyType), [bodyType, onReady]);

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

// Pulls the camera back in narrow viewers so the whole body, arms included, fits the width.
const BODY_HALF_WIDTH = 0.72;
const BASE_DISTANCE = 3;
const ORBIT_TARGET: Vec3 = [0, 0.95, 0];
function CameraFit() {
  const { camera, size } = useThree();
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  useEffect(() => {
    if (!("fov" in camera)) return;
    const halfV = (camera.fov * Math.PI) / 360;
    const fitWidth = BODY_HALF_WIDTH / (Math.tan(halfV) * (size.width / size.height));
    const target = controls?.target ?? new Vector3(...ORBIT_TARGET);
    const offset = camera.position.clone().sub(target);
    offset.setLength(Math.max(BASE_DISTANCE, fitWidth)); // keep the viewing direction, change only the distance
    camera.position.copy(target).add(offset);
    camera.updateProjectionMatrix();
    controls?.update();
  }, [camera, controls, size.width, size.height]);
  return null;
}

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/** Where the selected muscle sits on the model, in normalised body space. */
export function focusPoint(focus: Focus, bodyType: BodyType): Vector3 {
  const def = TARGETS[focus.targetId];
  const anchors = bodyType === "female" && def.femaleAnchors ? def.femaleAnchors : def.anchors;
  const mean = anchors
    .reduce((acc, a) => acc.add(new Vector3(...a)), new Vector3())
    .divideScalar(anchors.length);
  if (focus.side === "right") mean.x = -mean.x;
  if (focus.side === "both") mean.x = 0;
  return mean;
}

const GLIDE_SECONDS = 0.9;
const GLIDE_MIN_TURN = 0.9; // radians: a muscle already in view is not chased

/** Turns the camera round the body to face the selected muscle, easing out, unless it already faces it. */
function CameraRig({ focus, bodyType }: { focus: Focus | null; bodyType: BodyType }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const glide = useRef<{ fromTheta: number; toTheta: number; t: number } | null>(null);
  const key = focus ? `${focus.targetId}:${focus.side}:${bodyType}` : null;

  useEffect(() => {
    if (!controls) return;
    const stop = () => {
      glide.current = null; // the user took over
    };
    controls.addEventListener("start", stop);
    return () => controls.removeEventListener("start", stop);
  }, [controls]);

  useEffect(() => {
    if (!controls || !focus) return;
    const sph = new Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const wanted = facingAngle(focus);
    const turn = Math.atan2(Math.sin(wanted - sph.theta), Math.cos(wanted - sph.theta));
    if (Math.abs(turn) < GLIDE_MIN_TURN) return;
    glide.current = { fromTheta: sph.theta, toTheta: sph.theta + turn, t: 0 };
    if (prefersReducedMotion()) glide.current.t = 1 - 1e-6; // jump there on the next frame
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, controls]);

  useFrame((_, dt) => {
    const g = glide.current;
    if (!g || !controls) return;
    g.t = Math.min(1, g.t + dt / GLIDE_SECONDS);
    const e = 1 - Math.pow(1 - g.t, 3); // ease-out, no overshoot
    const sph = new Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    sph.theta = g.fromTheta + (g.toTheta - g.fromTheta) * e;
    camera.position.setFromSpherical(sph).add(controls.target);
    controls.update();
    if (g.t >= 1) glide.current = null;
  });
  return null;
}

/** The selected spot: a small dot with a soft halo that grows in over 400 ms. */
function FocusMarker({ position }: { position: Vec3 }) {
  const group = useRef<Mesh>(null);
  const t = useRef(prefersReducedMotion() ? 1 : 0);
  useFrame((_, dt) => {
    if (!group.current || t.current >= 1) return;
    t.current = Math.min(1, t.current + dt / 0.4);
    const e = 1 - Math.pow(1 - t.current, 3);
    group.current.scale.setScalar(0.3 + 0.7 * e);
  });
  return (
    <mesh ref={group} position={position} scale={t.current >= 1 ? 1 : 0.3}>
      <sphereGeometry args={[0.016, 24, 24]} />
      <meshBasicMaterial color="#3f6e55" />
      <mesh>
        <sphereGeometry args={[0.034, 24, 24]} />
        <meshBasicMaterial color="#3f6e55" transparent opacity={0.22} depthWrite={false} />
      </mesh>
    </mesh>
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

export function BodyViewer({ bodyType, marker, focus = null, onPick, debugAnchors }: Props) {
  const [readyFor, setReadyFor] = useState<BodyType | null>(null);
  const shown = marker ?? (focus ? (focusPoint(focus, bodyType).toArray() as Vec3) : null);
  return (
    <ModelErrorBoundary key={bodyType}>
      <div className={`viewer-stage${readyFor === bodyType ? " is-ready" : ""}`}>
        <Canvas camera={{ position: [0, 1.1, 3], fov: 35 }}>
          <CameraFit />
          <CameraRig focus={focus} bodyType={bodyType} />
          <hemisphereLight args={["#ffffff", "#ddd7cb", 1.05]} />
          <directionalLight position={[2, 4, 3]} intensity={1.0} color="#fff8ef" />
          <directionalLight position={[-3, 2, -3]} intensity={0.45} color="#f1f5ef" />
          <Suspense fallback={null}>
            <Model bodyType={bodyType} onPick={onPick} onReady={setReadyFor} />
          </Suspense>
          {shown && <FocusMarker key={shown.join(",")} position={shown} />}
          {debugAnchors && <DebugAnchors bodyType={bodyType} />}
          <OrbitControls
            makeDefault
            target={ORBIT_TARGET}
            enableDamping
            dampingFactor={0.08}
            rotateSpeed={0.7}
            minDistance={1.2}
            maxDistance={7}
            enablePan={false}
          />
        </Canvas>
      </div>
      <ModelLoading />
    </ModelErrorBoundary>
  );
}
