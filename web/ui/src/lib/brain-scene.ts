import * as THREE from "three";

/**
 * Procedural "radiography" brain shell for the 3D graph: two additive wireframe
 * hemispheres, a cerebellum lobe and a faint inner point cloud. Everything is
 * deterministic (fixed seed) so the shell looks identical on every reload and
 * can be asserted in tests. The shell only decorates the scene; the neurons and
 * synapses come from the force graph.
 */

const CYAN = 0x22d3ee;
const TEAL = 0x2dd4bf;
const POINT_SEED = 0x5eed;
/** Base shell radius in graph units; the canvas may scale the group to fit. */
export const BRAIN_RADIUS = 120;

export interface BrainSceneOptions {
  /** Shell radius in graph units; the force layout is centred on the origin. */
  radius?: number;
  /** Number of interior tissue points. */
  points?: number;
}

/** Small, fast, seedable PRNG so the cloud is identical across calls. */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function xrayMaterial(color: number, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    wireframe: true,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

function addHemispheres(group: THREE.Group, radius: number): void {
  // Split on the sagittal plane and squash slightly so it reads as a skull.
  for (const phiStart of [0, Math.PI]) {
    const geometry = new THREE.SphereGeometry(radius, 24, 18, phiStart, Math.PI);
    const hemisphere = new THREE.Mesh(geometry, xrayMaterial(CYAN, 0.09));
    hemisphere.scale.set(0.82, 1, 0.95);
    group.add(hemisphere);
  }
}

function addCerebellum(group: THREE.Group, radius: number): void {
  const geometry = new THREE.SphereGeometry(radius * 0.34, 16, 12);
  const cerebellum = new THREE.Mesh(geometry, xrayMaterial(TEAL, 0.12));
  cerebellum.position.set(0, -radius * 0.52, -radius * 0.42);
  cerebellum.scale.set(1.25, 0.6, 0.8);
  group.add(cerebellum);
}

function addInnerCloud(group: THREE.Group, radius: number, count: number): void {
  const random = mulberry32(POINT_SEED);
  const positions = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) {
    const theta = random() * Math.PI * 2;
    const cosPhi = random() * 2 - 1;
    const sinPhi = Math.sqrt(1 - cosPhi * cosPhi);
    const distance = radius * (0.35 + 0.55 * Math.cbrt(random()));
    positions[index * 3] = Math.cos(theta) * sinPhi * distance * 0.82;
    positions[index * 3 + 1] = cosPhi * distance;
    positions[index * 3 + 2] = Math.sin(theta) * sinPhi * distance * 0.95;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: CYAN,
    size: radius * 0.012,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  group.add(new THREE.Points(geometry, material));
}

export function createBrainScene(options: BrainSceneOptions = {}): THREE.Group {
  const radius = options.radius ?? BRAIN_RADIUS;
  const points = options.points ?? 900;
  const group = new THREE.Group();
  group.name = "brain-shell";
  addHemispheres(group, radius);
  addCerebellum(group, radius);
  addInnerCloud(group, radius, points);
  return group;
}

/** Releases the shell's geometries and materials; the scene owns nothing else. */
export function disposeBrainScene(root: THREE.Object3D): void {
  root.traverse((object) => {
    const holder = object as THREE.Mesh;
    holder.geometry?.dispose();
    const material = holder.material;
    if (!material) {
      return;
    }
    if (Array.isArray(material)) {
      for (const entry of material) {
        entry.dispose();
      }
      return;
    }
    material.dispose();
  });
}
