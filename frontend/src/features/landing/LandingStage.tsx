import { MutableRefObject, Suspense, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { ORBIT_RINGS } from "../../components/three/orbitLayout";
import { SCENE } from "../../components/three/palette";
import { dotTexture, glowTexture } from "../../components/three/glow";

/**
 * The landing page's scroll-driven stage (DESIGN.md §4): one continuous
 * scene whose state is a pure function of `chapter` — a float running
 * through the journey (see chapters.ts):
 *
 *   0 career · 1 education · 2 experience · 3 skills · 4 projects ·
 *   5 memory · 6 job universe · 7 matching · 8 agent · 9 applications ·
 *   10 interviews · 11 analytics · 12 future · 13 closing
 *
 * Scroll writes the float to a ref; the render loop reads it, so no React
 * renders happen while scrolling. Illustrative data only — the landing is
 * public and never shows anyone's records.
 */

export interface StageProps {
  chapter: MutableRefObject<number>;
  compact: boolean;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 1 inside [start, end], easing in/out over `ramp` either side. */
const within = (c: number, start: number, end: number, ramp = 0.45) => smooth(start - ramp, start, c) * (1 - smooth(end, end + ramp, c));

type Vec = [number, number, number];
const CAMERA_KEYS: Array<{ pos: Vec; look: Vec }> = [
  { pos: [0, 2.6, 14], look: [0, 0, 0] }, // 0 career
  { pos: [3.4, 1.3, 6.6], look: [0, 0, 0] }, // 1 education — lateral pan with the horizontal track
  { pos: [1.2, 1.8, 5.4], look: [0, 0, 0] }, // 2 experience
  { pos: [-1.6, 1.1, 5.0], look: [0, 0, 0] }, // 3 skills
  { pos: [-3.6, 2.1, 6.2], look: [0, 0, 0] }, // 4 projects
  { pos: [-3.0, 2.6, 8.6], look: [0, 0, 0] }, // 5 memory
  { pos: [0, 17, 36], look: [0, 0, -6] }, // 6 job universe — the big zoom out
  { pos: [4.6, 2.2, 10.5], look: [2.2, 0, 0] }, // 7 matching
  { pos: [5.6, 1.6, 7.0], look: [3.0, 0.5, -0.4] }, // 8 agent
  { pos: [0, 9.6, 9.8], look: [0, 0, 0] }, // 9 applications
  { pos: [1.8, 2.6, 4.6], look: [0, 0, 0] }, // 10 interviews — dive to the inner rings
  { pos: [0, 4.6, 12.5], look: [0, 1.3, 2.6] }, // 11 analytics
  { pos: [0, 6, 24], look: [0, 2, -24] }, // 12 future — toward the horizon
  { pos: [0, 3.4, 15], look: [0, 0, 0] }, // 13 closing
];

function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function ringPoints(radius: number, segments = 160): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

function Camera({ chapter, compact }: StageProps) {
  const look = useRef(new THREE.Vector3());
  const target = useRef(new THREE.Vector3());
  const lookTarget = useRef(new THREE.Vector3());
  // Phones get the same shots from further back: text stacks under the scene rather than beside it.
  const distance = compact ? 1.45 : 1;
  useFrame((state, delta) => {
    const c = THREE.MathUtils.clamp(chapter.current, 0, CAMERA_KEYS.length - 1);
    const i = Math.min(Math.floor(c), CAMERA_KEYS.length - 2);
    const t = smooth(0, 1, c - i);
    const a = CAMERA_KEYS[i]!;
    const b = CAMERA_KEYS[i + 1]!;
    lookTarget.current.set(
      THREE.MathUtils.lerp(a.look[0], b.look[0], t),
      THREE.MathUtils.lerp(a.look[1], b.look[1], t),
      THREE.MathUtils.lerp(a.look[2], b.look[2], t)
    );
    target.current
      .set(THREE.MathUtils.lerp(a.pos[0], b.pos[0], t), THREE.MathUtils.lerp(a.pos[1], b.pos[1], t), THREE.MathUtils.lerp(a.pos[2], b.pos[2], t))
      .sub(lookTarget.current)
      .multiplyScalar(distance)
      .add(lookTarget.current);
    // Cursor parallax: the camera leans toward the pointer.
    target.current.x += state.pointer.x * 0.7;
    target.current.y += state.pointer.y * 0.45;
    // Damped follow, so even a scroll jump reads as a camera move, not a cut.
    const k = 1 - Math.exp(-3.2 * delta);
    state.camera.position.lerp(target.current, k);
    look.current.lerp(lookTarget.current, k);
    state.camera.lookAt(look.current);
  });
  return null;
}

/** Keeps the subject beside the text: right of it on wide screens, above it on phones. */
function FrameOffset({ compact }: { compact: boolean }) {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (compact) cam.setViewOffset(size.width, size.height, 0, size.height * 0.3, size.width, size.height);
    else cam.setViewOffset(size.width, size.height, -size.width * 0.17, 0, size.width, size.height);
    cam.updateProjectionMatrix();
    return () => {
      cam.clearViewOffset();
      cam.updateProjectionMatrix();
    };
  }, [camera, size, compact]);
  return null;
}

function Glow({ scale, color, opacity }: { scale: number; color: string; opacity: number }) {
  return (
    <sprite scale={[scale, scale, 1]}>
      <spriteMaterial map={glowTexture()} color={color} transparent opacity={opacity} blending={THREE.AdditiveBlending} depthWrite={false} />
    </sprite>
  );
}

/** "You" — the core every layer orbits. Brightest while your record is being assembled. */
function Core({ chapter }: { chapter: MutableRefObject<number> }) {
  const halo = useRef<THREE.Sprite>(null);
  const mat = useRef<THREE.SpriteMaterial>(null);
  useFrame(({ clock }) => {
    const c = chapter.current;
    const record = within(c, 0.8, 4.6);
    const future = within(c, 12, 12.8);
    if (halo.current) halo.current.scale.setScalar(3 + record * 2 + Math.sin(clock.elapsedTime * 1.3) * 0.15);
    if (mat.current) mat.current.opacity = (0.5 + record * 0.35) * (1 - future * 0.5);
  });
  return (
    <group>
      <mesh>
        <sphereGeometry args={[0.36, 40, 40]} />
        <meshBasicMaterial color={SCENE.paper} />
      </mesh>
      <sprite ref={halo} scale={[3, 3, 1]}>
        <spriteMaterial ref={mat} map={glowTexture()} color={SCENE.paper} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} />
      </sprite>
    </group>
  );
}

const SKILLS = 9;
function skillPosition(i: number, time: number, out: THREE.Vector3): THREE.Vector3 {
  const r = 1.95 + (i % 3) * 0.22;
  const a = (i / SKILLS) * Math.PI * 2 + time * (0.3 + (i % 4) * 0.05);
  const tilt = ((i % 5) - 2) * 0.16;
  return out.set(Math.cos(a) * r, Math.sin(a) * r * tilt, Math.sin(a) * r);
}

/**
 * The career record assembling around the core, one layer per chapter:
 * education (inner ring), experience (a dated arc drawn as a line),
 * skills (orbiting nodes) and projects (satellites of skills).
 */
function CareerRecord({ chapter, skillRefs }: { chapter: MutableRefObject<number>; skillRefs: MutableRefObject<THREE.Vector3[]> }) {
  const education = useRef<THREE.Group>(null);
  const experience = useRef<THREE.Group>(null);
  const skillMeshes = useRef<Array<THREE.Mesh | null>>([]);
  const projectMeshes = useRef<Array<THREE.Mesh | null>>([]);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  const arc = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 64; i++) {
      const a = -Math.PI * 0.9 + (i / 64) * Math.PI * 1.5;
      const r = 1.45 + i * 0.002;
      pts.push(new THREE.Vector3(Math.cos(a) * r, (i / 64 - 0.5) * 0.6, Math.sin(a) * r));
    }
    return pts;
  }, []);
  const arcGeometry = useMemo(() => new THREE.BufferGeometry().setFromPoints(arc), [arc]);
  const educationRing = useMemo(() => ringPoints(0.95, 96), []);
  const arcLine = useMemo(() => {
    const line = new THREE.Line(arcGeometry, new THREE.LineBasicMaterial({ color: SCENE.paper, transparent: true, opacity: 0.55, depthWrite: false }));
    return line;
  }, [arcGeometry]);

  useFrame(({ clock }, delta) => {
    const c = chapter.current;
    const t = clock.elapsedTime;
    // Each layer arrives in its chapter and stays as part of "you" until the universe zoom.
    const keep = 1 - smooth(5.6, 6.2, c) * 0.65;
    const edu = smooth(0.55, 1.15, c) * keep;
    const exp = smooth(1.55, 2.15, c) * keep;
    const sk = smooth(2.55, 3.15, c) * (1 - smooth(8.8, 9.4, c));
    const proj = smooth(3.55, 4.15, c) * keep;

    if (education.current) {
      education.current.scale.setScalar(Math.max(0.001, edu));
      education.current.rotation.y += delta * 0.25;
    }
    if (experience.current) experience.current.scale.setScalar(Math.max(0.001, exp));
    // The experience timeline draws itself in as its chapter arrives.
    arcGeometry.setDrawRange(0, Math.floor(65 * clamp01((c - 1.5) / 0.8)));
    arcLine.visible = exp > 0.01;

    for (let i = 0; i < SKILLS; i++) {
      const p = skillPosition(i, t * 0.5, skillRefs.current[i] ?? (skillRefs.current[i] = new THREE.Vector3()));
      const m = skillMeshes.current[i];
      if (m) {
        m.position.copy(p);
        m.scale.setScalar(Math.max(0.001, sk));
      }
      const pm = projectMeshes.current[i];
      if (pm) {
        const a = t * 1.4 + i;
        pm.position.copy(tmp.copy(p).add(new THREE.Vector3(Math.cos(a) * 0.26, Math.sin(a * 0.7) * 0.12, Math.sin(a) * 0.26)));
        pm.scale.setScalar(Math.max(0.001, i % 2 === 0 ? proj : 0.001));
      }
    }
  });

  return (
    <group>
      <group ref={education} rotation={[0.35, 0, 0.15]}>
        <lineLoop geometry={educationRing}>
          <lineBasicMaterial color={SCENE.orbit} transparent opacity={0.45} depthWrite={false} />
        </lineLoop>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[Math.cos((i / 5) * Math.PI * 2) * 0.95, 0, Math.sin((i / 5) * Math.PI * 2) * 0.95]}>
            <sphereGeometry args={[0.06, 14, 14]} />
            <meshBasicMaterial color={SCENE.orbit} />
          </mesh>
        ))}
      </group>
      <group ref={experience}>
        <primitive object={arcLine} />
        {[0, 13, 26, 39, 52, 64].map((k) => (
          <mesh key={k} position={arc[k]!}>
            <boxGeometry args={[0.09, 0.09, 0.09]} />
            <meshBasicMaterial color={SCENE.paper} />
          </mesh>
        ))}
      </group>
      {Array.from({ length: SKILLS }, (_, i) => (
        <mesh key={`s${i}`} ref={(m) => void (skillMeshes.current[i] = m)}>
          <sphereGeometry args={[0.075, 16, 16]} />
          <meshBasicMaterial color={i < 5 ? SCENE.signal : SCENE.orbit} />
        </mesh>
      ))}
      {Array.from({ length: SKILLS }, (_, i) => (
        <mesh key={`p${i}`} ref={(m) => void (projectMeshes.current[i] = m)}>
          <octahedronGeometry args={[0.045, 0]} />
          <meshBasicMaterial color={SCENE.paper} />
        </mesh>
      ))}
    </group>
  );
}

/** Scattered facts gather into a shell around the core, then scatter into the universe. */
function MemoryField({ chapter, count }: { chapter: MutableRefObject<number>; count: number }) {
  const { scatter, shell, geometry } = useMemo(() => {
    const r = seeded(42);
    const scatter = new Float32Array(count * 3);
    const shell = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = r() * Math.PI * 2;
      const phi = Math.acos(2 * r() - 1);
      const far = 7 + r() * 18;
      scatter.set([far * Math.sin(phi) * Math.cos(theta), far * Math.cos(phi) * 0.6, far * Math.sin(phi) * Math.sin(theta)], i * 3);
      const near = 3.0 + (r() - 0.5) * 0.4;
      shell.set([near * Math.sin(phi) * Math.cos(theta), near * Math.cos(phi), near * Math.sin(phi) * Math.sin(theta)], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(scatter.slice(), 3));
    return { scatter, shell, geometry };
  }, [count]);
  const material = useRef<THREE.PointsMaterial>(null);
  const points = useRef<THREE.Points>(null);
  const last = useRef(-1);

  useFrame((_, delta) => {
    const c = chapter.current;
    const gather = smooth(4.5, 5.2, c) * (1 - smooth(5.6, 6.3, c));
    if (Math.abs(gather - last.current) > 0.0005) {
      last.current = gather;
      const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < arr.length; i++) arr[i] = scatter[i]! + (shell[i]! - scatter[i]!) * gather;
      pos.needsUpdate = true;
    }
    if (material.current) material.current.opacity = (0.28 + gather * 0.5) * (1 - within(c, 6, 7.4) * 0.6);
    if (points.current) points.current.rotation.y += delta * (0.015 + gather * 0.05);
  });

  return (
    <points ref={points} geometry={geometry}>
      <pointsMaterial map={dotTexture()} alphaTest={0.05} ref={material} color={SCENE.paper} size={0.045} sizeAttenuation transparent opacity={0.3} depthWrite={false} />
    </points>
  );
}

/** The job universe: a spiral field of roles, with brighter "job stars" to match against. */
function Universe({ chapter, count }: { chapter: MutableRefObject<number>; count: number }) {
  const group = useRef<THREE.Group>(null);
  const dustMat = useRef<THREE.PointsMaterial>(null);
  const starMats = useRef<Array<THREE.SpriteMaterial | null>>([]);
  const { geometry, stars } = useMemo(() => {
    const r = seeded(7);
    const pos = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [new THREE.Color(SCENE.paper), new THREE.Color(SCENE.orbit), new THREE.Color(SCENE.signal)];
    for (let i = 0; i < count; i++) {
      const arm = i % 3;
      const radius = 7 + Math.pow(r(), 0.7) * 34;
      const angle = arm * ((Math.PI * 2) / 3) + radius * 0.16 + (r() - 0.5) * 0.9;
      pos.set([Math.cos(angle) * radius, (r() - 0.5) * (2.2 - radius * 0.03), Math.sin(angle) * radius - 6], i * 3);
      const col = palette[r() < 0.72 ? 0 : r() < 0.8 ? 2 : 1]!;
      colors.set([col.r, col.g, col.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const stars = Array.from({ length: 22 }, (_, i) => {
      const radius = 9 + r() * 20;
      const angle = r() * Math.PI * 2;
      return { pos: [Math.cos(angle) * radius, (r() - 0.5) * 1.2, Math.sin(angle) * radius - 6] as Vec, color: i % 5 === 0 ? SCENE.signal : SCENE.paper };
    });
    return { geometry: g, stars };
  }, [count]);

  useFrame((_, delta) => {
    const c = chapter.current;
    const show = within(c, 5.9, 7.6, 0.5);
    if (dustMat.current) dustMat.current.opacity = show * 0.75;
    starMats.current.forEach((m) => {
      if (m) m.opacity = show;
    });
    if (group.current) {
      group.current.visible = show > 0.005;
      group.current.rotation.y += delta * 0.01;
    }
  });

  return (
    <group ref={group}>
      <points geometry={geometry}>
        <pointsMaterial map={dotTexture()} alphaTest={0.05} ref={dustMat} size={0.11} sizeAttenuation vertexColors transparent opacity={0} depthWrite={false} />
      </points>
      {stars.map((s, i) => (
        <sprite key={i} position={s.pos} scale={[1.0, 1.0, 1]}>
          <spriteMaterial
            ref={(m) => void (starMats.current[i] = m)}
            map={glowTexture()}
            color={s.color}
            transparent
            opacity={0}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      ))}
    </group>
  );
}

/** One role leaves the universe and comes close; lines show matched (signal) and missing (flare) requirements. */
function Match({ chapter, skillRefs }: { chapter: MutableRefObject<number>; skillRefs: MutableRefObject<THREE.Vector3[]> }) {
  const body = useRef<THREE.Group>(null);
  const gaps = useRef<THREE.Group>(null);
  const anchor = useMemo(() => new THREE.Vector3(), []);
  const from = useMemo(() => new THREE.Vector3(16, 1, -18), []);
  const to = useMemo(() => new THREE.Vector3(4.2, 0.2, 0.4), []);
  const missing = useMemo(() => [new THREE.Vector3(2.6, -1.8, -1.6), new THREE.Vector3(3.6, 2.0, -1.2)], []);
  const lines = useMemo(() => {
    const make = (color: string) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3));
      // depthWrite off: a fading line must not punch dark holes through the glow behind it.
      const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false }));
      line.visible = false;
      return line;
    };
    return [0, 1, 2, 3, 4].map(() => make(SCENE.signal)).concat([make(SCENE.flare), make(SCENE.flare)]);
  }, []);

  useFrame(() => {
    const c = chapter.current;
    const arrive = smooth(6.5, 7.15, c);
    const present = within(c, 6.95, 7.75, 0.35) * arrive * arrive;
    anchor.lerpVectors(from, to, arrive);
    if (body.current) {
      body.current.position.copy(anchor);
      body.current.scale.setScalar(Math.max(0.001, within(c, 6.4, 7.8, 0.4)));
    }
    if (gaps.current) {
      gaps.current.visible = present > 0.01;
      gaps.current.scale.setScalar(Math.max(0.001, present));
    }
    lines.forEach((line, i) => {
      const end = i < 5 ? skillRefs.current[i] : missing[i - 5];
      if (!end) return;
      const attr = line.geometry.getAttribute("position") as THREE.BufferAttribute;
      attr.setXYZ(0, anchor.x, anchor.y, anchor.z);
      attr.setXYZ(1, end.x, end.y, end.z);
      attr.needsUpdate = true;
      line.visible = present > 0.01;
      (line.material as THREE.LineBasicMaterial).opacity = present * (i < 5 ? 0.8 : 0.6);
    });
  });

  return (
    <group>
      <group ref={body}>
        <mesh>
          <sphereGeometry args={[0.4, 32, 32]} />
          <meshBasicMaterial color={SCENE.signal} />
        </mesh>
        <Glow scale={3.2} color={SCENE.signal} opacity={0.5} />
      </group>
      <group ref={gaps}>
        {missing.map((p, i) => (
          <mesh key={i} position={p}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshBasicMaterial color={SCENE.flare} />
          </mesh>
        ))}
      </group>
      {lines.map((line, i) => (
        <primitive key={i} object={line} />
      ))}
    </group>
  );
}

/** The AI agent: an authored GLB model (scripts/build-models.mjs), lit, turning, scanning. */
function Agent({ chapter }: { chapter: MutableRefObject<number> }) {
  const gltf = useLoader(GLTFLoader, "/models/agent-core.glb");
  const model = useMemo(() => gltf.scene.clone(true), [gltf]);
  const group = useRef<THREE.Group>(null);
  const pulse = useRef<THREE.LineLoop>(null);
  const pulseMat = useRef<THREE.LineBasicMaterial>(null);
  const pulseRing = useMemo(() => ringPoints(0.9, 96), []);
  const parts = useMemo(
    () => ({
      kernel: model.getObjectByName("kernel") as THREE.Mesh | undefined,
      rings: ["ring-a", "ring-b", "ring-c"].map((n) => model.getObjectByName(n)).filter(Boolean) as THREE.Object3D[],
      shell: model.getObjectByName("shell"),
    }),
    [model]
  );

  useFrame(({ clock }, delta) => {
    const c = chapter.current;
    const show = within(c, 7.75, 8.9, 0.4);
    const t = clock.elapsedTime;
    if (group.current) {
      group.current.visible = show > 0.005;
      group.current.scale.setScalar(Math.max(0.001, show) * 1.1);
      group.current.position.y = 0.6 + Math.sin(t * 0.9) * 0.08;
    }
    parts.rings.forEach((ring, i) => (ring.rotation.z += delta * (0.4 + i * 0.25) * (i % 2 ? -1 : 1)));
    if (parts.shell) parts.shell.rotation.y += delta * 0.3;
    if (parts.kernel) parts.kernel.scale.setScalar(1 + Math.sin(t * 3) * 0.12);
    // Scanning pulse: a ring that expands and fades, on repeat.
    const phase = (t * 0.6) % 1;
    if (pulse.current) pulse.current.scale.setScalar(1 + phase * 2.4);
    if (pulseMat.current) pulseMat.current.opacity = (1 - phase) * 0.6 * show;
  });

  return (
    <group ref={group} position={[3.0, 0.6, -0.4]}>
      <primitive object={model} />
      <lineLoop ref={pulse} geometry={pulseRing} rotation={[0.2, 0, 0]}>
        <lineBasicMaterial ref={pulseMat} color={SCENE.signal} transparent opacity={0} depthWrite={false} />
      </lineLoop>
      <pointLight color={SCENE.signal} intensity={6} distance={5} />
    </group>
  );
}

/** Pipeline rings and illustrative applications; the interview ring lights up when the camera dives in. */
function Pipeline({ chapter }: { chapter: MutableRefObject<number> }) {
  const group = useRef<THREE.Group>(null);
  const ringMats = useRef<Array<THREE.LineBasicMaterial | null>>([]);
  const bodyGroup = useRef<THREE.Group>(null);
  const interviewGlows = useRef<Array<THREE.SpriteMaterial | null>>([]);
  const rings = useMemo(() => ORBIT_RINGS.map((ring) => ringPoints(ring.radius)), []);
  const bodies = useMemo(() => {
    const r = seeded(9);
    const colors = [SCENE.paper, SCENE.orbit, SCENE.orbit, SCENE.signal, SCENE.signal];
    return Array.from({ length: 22 }, (_, i) => {
      const ringIndex = Math.min(4, Math.floor(r() * 5.4));
      const radius = ORBIT_RINGS[ringIndex]!.radius;
      const a = r() * Math.PI * 2;
      return {
        pos: [Math.cos(a) * radius, (r() - 0.5) * 0.3, Math.sin(a) * radius] as Vec,
        color: i === 3 ? SCENE.flare : colors[ringIndex]!,
        size: 0.1 + r() * 0.1,
        interviewing: ringIndex === 3,
      };
    });
  }, []);

  useFrame(({ clock }, delta) => {
    const c = chapter.current;
    const hero = 1 - smooth(0.25, 0.85, c);
    const show = Math.max(within(c, 9, 11.4, 0.5), hero * 0.6);
    const interviews = within(c, 10, 10.9, 0.4);
    const analytics = within(c, 11, 12, 0.4);
    ringMats.current.forEach((m, i) => {
      if (!m) return;
      const isInterviewRing = i === 3;
      m.opacity = show * (0.12 + i * 0.05) * (1 - analytics * 0.6) + (isInterviewRing ? interviews * 0.6 : 0);
      m.color.set(isInterviewRing && interviews > 0.1 ? SCENE.signal : SCENE.paper);
    });
    interviewGlows.current.forEach((m) => {
      if (m) m.opacity = interviews * (0.55 + Math.sin(clock.elapsedTime * 3) * 0.2);
    });
    if (bodyGroup.current) bodyGroup.current.scale.setScalar(Math.max(0.001, show));
    if (group.current) {
      group.current.visible = show > 0.005 || interviews > 0.005;
      group.current.rotation.y += delta * 0.05 * (1 - interviews * 0.8);
    }
  });

  return (
    <group ref={group}>
      {rings.map((geometry, i) => (
        <lineLoop key={i} geometry={geometry}>
          <lineBasicMaterial ref={(m) => void (ringMats.current[i] = m)} color={SCENE.paper} transparent opacity={0} depthWrite={false} />
        </lineLoop>
      ))}
      <group ref={bodyGroup}>
        {bodies.map((b, i) => (
          <group key={i} position={b.pos}>
            <mesh>
              <sphereGeometry args={[b.size, 16, 16]} />
              <meshBasicMaterial color={b.color} />
            </mesh>
            {b.interviewing && (
              <sprite scale={[b.size * 10, b.size * 10, 1]}>
                <spriteMaterial
                  ref={(m) => void (interviewGlows.current[i] = m)}
                  map={glowTexture()}
                  color={SCENE.signal}
                  transparent
                  opacity={0}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </sprite>
            )}
          </group>
        ))}
      </group>
    </group>
  );
}

/** A funnel sculpture: one column per stage, heights falling as applications progress. */
function Analytics({ chapter }: { chapter: MutableRefObject<number> }) {
  const bars = useRef<Array<THREE.Mesh | null>>([]);
  const heights = [3.2, 2.5, 1.7, 1.1, 0.6];
  const colors = [SCENE.paper, SCENE.orbit, SCENE.orbit, SCENE.signal, SCENE.signal];
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    const c = chapter.current;
    const grow = within(c, 11, 11.85, 0.45);
    if (group.current) group.current.visible = grow > 0.005;
    bars.current.forEach((bar, i) => {
      if (!bar) return;
      const h = Math.max(0.001, heights[i]! * smooth(i * 0.08, 0.6 + i * 0.08, grow));
      bar.scale.y = h;
      bar.position.y = h / 2;
    });
  });
  return (
    <group ref={group} position={[0, 0, 2.8]}>
      {heights.map((_, i) => (
        <mesh key={i} ref={(m) => void (bars.current[i] = m)} position={[-2.4 + i * 1.2, 0, 0]}>
          <boxGeometry args={[0.55, 1, 0.55]} />
          <meshStandardMaterial color={colors[i]} emissive={colors[i]} emissiveIntensity={0.35} roughness={0.5} metalness={0.2} transparent opacity={0.92} />
        </mesh>
      ))}
    </group>
  );
}

/** The future: a path drawn out from the core toward a distant, faint new orbit. */
function Future({ chapter }: { chapter: MutableRefObject<number> }) {
  const { geometry, count } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(2, 1.5, -6),
      new THREE.Vector3(-3, 3, -14),
      new THREE.Vector3(1, 4, -24),
      new THREE.Vector3(0, 3, -36),
    ]);
    const pts = curve.getPoints(200);
    return { geometry: new THREE.BufferGeometry().setFromPoints(pts), count: pts.length };
  }, []);
  const line = useMemo(() => new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: SCENE.signal, transparent: true, opacity: 0.85, depthWrite: false })), [geometry]);
  const horizon = useRef<THREE.LineBasicMaterial>(null);
  const horizonRing = useMemo(() => ringPoints(7, 180), []);
  const group = useRef<THREE.Group>(null);
  useFrame(() => {
    const c = chapter.current;
    const draw = smooth(11.6, 12.5, c) * (1 - smooth(13.2, 13.8, c));
    geometry.setDrawRange(0, Math.floor(count * draw));
    line.visible = draw > 0.01;
    if (horizon.current) horizon.current.opacity = smooth(12.2, 12.7, c) * 0.5 * (1 - smooth(13.2, 13.8, c));
    if (group.current) group.current.visible = draw > 0.005;
  });
  return (
    <group ref={group}>
      <primitive object={line} />
      <lineLoop geometry={horizonRing} position={[0, 3, -36]} rotation={[0.25, 0, 0]}>
        <lineBasicMaterial ref={horizon} color={SCENE.paper} transparent opacity={0} depthWrite={false} />
      </lineLoop>
      <group position={[0, 3, -36]}>
        <Glow scale={9} color={SCENE.signal} opacity={0.35} />
      </group>
    </group>
  );
}

/** Deep background: fixed distant stars for parallax against everything else. */
function Backdrop({ count }: { count: number }) {
  const geometry = useMemo(() => {
    const r = seeded(99);
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const radius = 70 + r() * 40;
      const theta = r() * Math.PI * 2;
      const phi = Math.acos(2 * r() - 1);
      pos.set([radius * Math.sin(phi) * Math.cos(theta), radius * Math.cos(phi), radius * Math.sin(phi) * Math.sin(theta)], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, [count]);
  return (
    <points geometry={geometry}>
      <pointsMaterial map={dotTexture()} alphaTest={0.05} color={SCENE.paper} size={0.25} sizeAttenuation transparent opacity={0.4} depthWrite={false} />
    </points>
  );
}

function Scene({ chapter, compact }: StageProps) {
  const skillRefs = useRef<THREE.Vector3[]>([]);
  return (
    <>
      <ambientLight intensity={0.55} />
      <directionalLight position={[6, 8, 6]} intensity={1.4} />
      <Camera chapter={chapter} compact={compact} />
      <FrameOffset compact={compact} />
      <Backdrop count={compact ? 400 : 900} />
      <Core chapter={chapter} />
      <CareerRecord chapter={chapter} skillRefs={skillRefs} />
      <MemoryField chapter={chapter} count={compact ? 700 : 1600} />
      <Universe chapter={chapter} count={compact ? 1400 : 3200} />
      <Match chapter={chapter} skillRefs={skillRefs} />
      <Suspense fallback={null}>
        <Agent chapter={chapter} />
      </Suspense>
      <Pipeline chapter={chapter} />
      <Analytics chapter={chapter} />
      <Future chapter={chapter} />
    </>
  );
}

export default function LandingStage({ chapter, compact }: StageProps) {
  return (
    <Canvas
      dpr={[1, compact ? 1.5 : 2]}
      camera={{ position: CAMERA_KEYS[0]!.pos, fov: 42, near: 0.1, far: 220 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden="true"
    >
      <Scene chapter={chapter} compact={compact} />
    </Canvas>
  );
}
