import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { glowTexture } from "./glow";

/**
 * The agent model (public/models/agent-core.glb) idling in place. While
 * the agent is offline it turns slowly, desaturated, with no kernel pulse —
 * the visual state matches the real one.
 */
function Model({ online }: { online: boolean }) {
  const gltf = useLoader(GLTFLoader, "/models/agent-core.glb");
  const model = useMemo(() => {
    const clone = gltf.scene.clone(true);
    if (!online) {
      clone.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          mat.emissiveIntensity = mat.emissiveIntensity * 0.25;
          mat.color.lerp(new THREE.Color("#6d7080"), 0.6);
          mesh.material = mat;
        }
      });
    }
    return clone;
  }, [gltf, online]);
  const group = useRef<THREE.Group>(null);
  const rings = useMemo(() => ["ring-a", "ring-b", "ring-c"].map((n) => model.getObjectByName(n)).filter(Boolean) as THREE.Object3D[], [model]);

  useFrame((state, delta) => {
    const speed = online ? 1 : 0.25;
    rings.forEach((r, i) => (r.rotation.z += delta * (0.4 + i * 0.2) * speed * (i % 2 ? -1 : 1)));
    if (group.current) {
      group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, state.pointer.x * 0.6, 3, delta);
      group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, -state.pointer.y * 0.3, 3, delta);
      group.current.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.06;
    }
  });

  return (
    <group ref={group}>
      <primitive object={model} />
      <sprite scale={[3.2, 3.2, 1]}>
        <spriteMaterial map={glowTexture()} color={online ? "#c8ff2e" : "#8d909b"} transparent opacity={online ? 0.35 : 0.14} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
    </group>
  );
}

export default function AgentCoreScene({ online }: { online: boolean }) {
  return (
    <Canvas dpr={[1, 2]} camera={{ position: [0, 0.4, 4.2], fov: 40 }} gl={{ antialias: true, alpha: true, powerPreference: "low-power" }} aria-hidden="true">
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 5]} intensity={1.3} />
      <pointLight position={[-3, -1, 2]} intensity={4} color="#8aa8ff" />
      <Suspense fallback={null}>
        <Model online={online} />
      </Suspense>
    </Canvas>
  );
}
