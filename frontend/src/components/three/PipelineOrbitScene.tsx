import { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ORBIT_RINGS, OrbitBody } from "./orbitLayout";
import { bodyColor, SCENE } from "./palette";
import { dotTexture, glowTexture } from "./glow";

export interface PipelineOrbitSceneProps {
  bodies: OrbitBody[];
  onHover: (body: OrbitBody | null) => void;
  onSelect: (id: string) => void;
  compact: boolean;
}

function ringGeometry(radius: number, segments = 160): THREE.BufferGeometry {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return new THREE.BufferGeometry().setFromPoints(points);
}

function Rings() {
  const geometries = useMemo(() => ORBIT_RINGS.map((r) => ringGeometry(r.radius)), []);
  return (
    <group>
      {geometries.map((geometry, i) => (
        <lineLoop key={i} geometry={geometry}>
          <lineBasicMaterial color={SCENE.paper} transparent opacity={0.1 + i * 0.035} />
        </lineLoop>
      ))}
    </group>
  );
}

function Core() {
  const halo = useRef<THREE.Sprite>(null);
  useFrame(({ clock }) => {
    if (halo.current) halo.current.scale.setScalar(2.6 + Math.sin(clock.elapsedTime * 1.4) * 0.15);
  });
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.32, 32, 32]} />
        <meshBasicMaterial color={SCENE.paper} />
      </mesh>
      <sprite ref={halo} scale={[2.6, 2.6, 1]}>
        <spriteMaterial map={glowTexture()} color={SCENE.paper} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
    </group>
  );
}

function Dust({ count }: { count: number }) {
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    // Deterministic pseudo-random so the backdrop doesn't reshuffle on remount.
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      const r = 7 + rand() * 14;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions.set([r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) * 0.6, r * Math.sin(phi) * Math.sin(theta)], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return g;
  }, [count]);
  return (
    <points geometry={geometry}>
      <pointsMaterial map={dotTexture()} alphaTest={0.05} color={SCENE.paper} size={0.035} sizeAttenuation transparent opacity={0.45} depthWrite={false} />
    </points>
  );
}

function Body({
  body,
  hovered,
  onHover,
  onSelect,
}: {
  body: OrbitBody;
  hovered: boolean;
  onHover: (b: OrbitBody | null) => void;
  onSelect: (id: string) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const color = bodyColor(body.status, body.overdue);
  useFrame((_, delta) => {
    const g = ref.current;
    if (!g) return;
    const target = hovered ? 1.8 : 1;
    g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, target, 10, delta));
  });
  return (
    <group
      ref={ref}
      position={[body.x, body.y, body.z]}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
        onHover(body);
      }}
      onPointerOut={() => {
        document.body.style.cursor = "";
        onHover(null);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(body.id);
      }}
    >
      <mesh>
        <sphereGeometry args={[body.size, 24, 24]} />
        <meshBasicMaterial color={color} transparent={body.faded} opacity={body.faded ? 0.55 : 1} />
      </mesh>
      {(body.overdue || hovered) && (
        <sprite scale={[body.size * 9, body.size * 9, 1]}>
          <spriteMaterial map={glowTexture()} color={color} transparent opacity={0.7} blending={THREE.AdditiveBlending} depthWrite={false} />
        </sprite>
      )}
      {/* Generous invisible hit area: small bodies stay easy to point at. */}
      <mesh visible={false}>
        <sphereGeometry args={[Math.max(body.size * 2.2, 0.32), 8, 8]} />
      </mesh>
    </group>
  );
}

function System({ bodies, onHover, onSelect }: Omit<PipelineOrbitSceneProps, "compact">) {
  const group = useRef<THREE.Group>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const paused = hoveredId !== null;

  useFrame((state, delta) => {
    // Orbit slowly; hold still while the user points at a body so it doesn't slide away.
    if (group.current && !paused) group.current.rotation.y += delta * 0.045;
    // Pointer parallax: the camera leans toward the pointer.
    const cam = state.camera;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, state.pointer.x * 1.2, 3, delta);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, CAMERA_Y + state.pointer.y * 0.8, 3, delta);
    cam.lookAt(0, -0.35, 0);
  });

  return (
    <group ref={group}>
      <Rings />
      <Core />
      {bodies.map((b) => (
        <Body
          key={b.id}
          body={b}
          hovered={hoveredId === b.id}
          onHover={(h) => {
            setHoveredId(h?.id ?? null);
            onHover(h);
          }}
          onSelect={onSelect}
        />
      ))}
    </group>
  );
}

// Far enough back that the outer (planned) ring and ended "debris" stay in frame.
const CAMERA_Y = 7.4;

export default function PipelineOrbitScene({ bodies, onHover, onSelect, compact }: PipelineOrbitSceneProps) {
  return (
    <Canvas
      dpr={[1, compact ? 1.5 : 2]}
      camera={{ position: [0, CAMERA_Y, compact ? 13.5 : 11.2], fov: 38, near: 0.1, far: 100 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      onPointerMissed={() => onHover(null)}
      aria-hidden="true"
    >
      <System bodies={bodies} onHover={onHover} onSelect={onSelect} />
      <Dust count={compact ? 250 : 700} />
    </Canvas>
  );
}
