import { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { dotTexture, glowTexture } from "./glow";
import { SCENE } from "./palette";
import { MATCH_COLOR, UniverseStar } from "./universeLayout";

export interface JobUniverseSceneProps {
  stars: UniverseStar[];
  onHover: (star: UniverseStar | null) => void;
  onSelect: (id: string) => void;
  compact: boolean;
}

function Star({ star, hovered, onHover, onSelect }: { star: UniverseStar; hovered: boolean; onHover: (s: UniverseStar | null) => void; onSelect: (id: string) => void }) {
  const ref = useRef<THREE.Group>(null);
  const color = star.match ? MATCH_COLOR[star.match] : SCENE.paper;
  useFrame((_, delta) => {
    if (ref.current) ref.current.scale.setScalar(THREE.MathUtils.damp(ref.current.scale.x, hovered ? 1.9 : 1, 10, delta));
  });
  return (
    <group
      ref={ref}
      position={[star.x, star.y, star.z]}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
        onHover(star);
      }}
      onPointerOut={() => {
        document.body.style.cursor = "";
        onHover(null);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(star.id);
      }}
    >
      <mesh>
        <sphereGeometry args={[star.size * 0.55, 16, 16]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <sprite scale={[star.size * 7, star.size * 7, 1]}>
        <spriteMaterial map={glowTexture()} color={color} transparent opacity={star.match ? 0.75 : 0.45} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      <mesh visible={false}>
        <sphereGeometry args={[0.38, 8, 8]} />
      </mesh>
    </group>
  );
}

/** Faint spiral dust so the real stars read as part of a larger field. */
function Dust({ count }: { count: number }) {
  const geometry = useMemo(() => {
    let s = 11;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const arm = i % 3;
      const radius = 0.8 + Math.pow(r(), 0.8) * 8;
      const angle = arm * ((Math.PI * 2) / 3) + radius * 0.55 + (r() - 0.5) * 0.9;
      pos.set([Math.cos(angle) * radius, (r() - 0.5) * 0.5, Math.sin(angle) * radius], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, [count]);
  return (
    <points geometry={geometry}>
      <pointsMaterial map={dotTexture()} alphaTest={0.05} color={SCENE.paper} size={0.03} sizeAttenuation transparent opacity={0.4} depthWrite={false} />
    </points>
  );
}

function Galaxy({ stars, onHover, onSelect }: Omit<JobUniverseSceneProps, "compact">) {
  const group = useRef<THREE.Group>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  useFrame((state, delta) => {
    if (group.current && !hoveredId) group.current.rotation.y += delta * 0.035;
    const cam = state.camera;
    cam.position.x = THREE.MathUtils.damp(cam.position.x, state.pointer.x * 1.4, 3, delta);
    cam.position.y = THREE.MathUtils.damp(cam.position.y, 6.4 + state.pointer.y * 0.9, 3, delta);
    cam.lookAt(0, -0.3, 0);
  });
  return (
    <group ref={group}>
      <mesh>
        <sphereGeometry args={[0.22, 24, 24]} />
        <meshBasicMaterial color={SCENE.paper} />
      </mesh>
      <sprite scale={[2.2, 2.2, 1]}>
        <spriteMaterial map={glowTexture()} color={SCENE.paper} transparent opacity={0.45} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
      {stars.map((s) => (
        <Star
          key={s.id}
          star={s}
          hovered={hoveredId === s.id}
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

export default function JobUniverseScene({ stars, onHover, onSelect, compact }: JobUniverseSceneProps) {
  return (
    <Canvas
      dpr={[1, compact ? 1.5 : 2]}
      camera={{ position: [0, 6.4, compact ? 13 : 10.5], fov: 40, near: 0.1, far: 100 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      onPointerMissed={() => onHover(null)}
      aria-hidden="true"
    >
      <Galaxy stars={stars} onHover={onHover} onSelect={onSelect} />
      <Dust count={compact ? 500 : 1300} />
    </Canvas>
  );
}
