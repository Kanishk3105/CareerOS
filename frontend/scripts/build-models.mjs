// Generates the GLB models used by the 3D scenes, so every binary asset in
// public/models has reproducible source. Run: npm run models
//
// agent-core.glb — the CareerOS AI agent: a faceted core around a glowing
// kernel, circled by three tilted orbit rings carrying sensor nodes. Parts
// are named ("kernel", "ring-a", "sensor-0", …) so scenes can animate them.
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// GLTFExporter reads its output Blob through FileReader, which Node lacks.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = buf;
      this.onloadend?.();
    });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((buf) => {
      this.result = `data:${blob.type || "application/octet-stream"};base64,${Buffer.from(buf).toString("base64")}`;
      this.onloadend?.();
    });
  }
};

const PAPER = 0xeeeae2;
const SIGNAL = 0xc8ff2e;
const ORBIT = 0x8aa8ff;

function agentCore() {
  const root = new THREE.Group();
  root.name = "agent-core";

  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.62, 1),
    new THREE.MeshStandardMaterial({ name: "shell", color: PAPER, metalness: 0.35, roughness: 0.32, flatShading: true, transparent: true, opacity: 0.9 })
  );
  shell.name = "shell";
  root.add(shell);

  const kernel = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.24, 2),
    new THREE.MeshStandardMaterial({ name: "kernel", color: SIGNAL, emissive: SIGNAL, emissiveIntensity: 1.6, roughness: 0.4 })
  );
  kernel.name = "kernel";
  root.add(kernel);

  const tilts = [
    [Math.PI / 2, 0, 0],
    [Math.PI / 2.6, Math.PI / 3, 0],
    [Math.PI / 1.7, -Math.PI / 4, Math.PI / 6],
  ];
  const ringMaterial = new THREE.MeshStandardMaterial({ name: "ring", color: ORBIT, emissive: ORBIT, emissiveIntensity: 0.35, metalness: 0.6, roughness: 0.3 });
  const sensorMaterial = new THREE.MeshStandardMaterial({ name: "sensor", color: PAPER, emissive: PAPER, emissiveIntensity: 0.5, flatShading: true });
  let sensor = 0;
  tilts.forEach((rotation, i) => {
    const ring = new THREE.Group();
    ring.name = `ring-${"abc"[i]}`;
    ring.rotation.set(...rotation);
    const radius = 0.95 + i * 0.22;
    const torus = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.012, 5, 96), ringMaterial);
    torus.name = `ring-${"abc"[i]}-band`;
    ring.add(torus);
    for (let k = 0; k < 2; k++) {
      const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), sensorMaterial);
      const a = (k / 2) * Math.PI * 2 + i;
      node.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
      node.name = `sensor-${sensor++}`;
      ring.add(node);
    }
    root.add(ring);
  });

  return root;
}

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "models");
mkdirSync(out, { recursive: true });

const exporter = new GLTFExporter();
const scene = new THREE.Scene();
scene.add(agentCore());
const glb = await exporter.parseAsync(scene, { binary: true });
writeFileSync(join(out, "agent-core.glb"), Buffer.from(glb));
console.log(`agent-core.glb: ${(glb.byteLength / 1024).toFixed(1)} KB`);
