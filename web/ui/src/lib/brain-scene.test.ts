import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { createBrainScene, disposeBrainScene } from "../lib/brain-scene";

function meshes(group: THREE.Group): THREE.Mesh[] {
  return group.children.filter((child): child is THREE.Mesh => (child as THREE.Mesh).isMesh);
}

function cloud(group: THREE.Group): THREE.Points {
  const points = group.children.find(
    (child): child is THREE.Points => (child as THREE.Points).isPoints,
  );
  if (!points) {
    throw new Error("brain scene has no point cloud");
  }
  return points;
}

function positions(group: THREE.Group): Float32Array {
  const attribute = cloud(group).geometry.getAttribute("position");
  return Float32Array.from(attribute.array as ArrayLike<number>);
}

describe("createBrainScene", () => {
  it("builds two wireframe hemispheres, a cerebellum and an inner cloud", () => {
    const scene = createBrainScene();

    expect(scene.isGroup).toBe(true);
    expect(scene.name).toBe("brain-shell");

    const shells = meshes(scene);
    expect(shells).toHaveLength(3);
    const hemispheres = shells.filter(
      (mesh) => (mesh.geometry as THREE.SphereGeometry).parameters.phiLength === Math.PI,
    );
    expect(hemispheres).toHaveLength(2);

    for (const hemisphere of hemispheres) {
      const material = hemisphere.material as THREE.MeshBasicMaterial;
      expect(material.wireframe).toBe(true);
      expect(material.transparent).toBe(true);
      expect(material.blending).toBe(THREE.AdditiveBlending);
      expect(material.opacity).toBeLessThan(0.2);
    }

    const cerebellum = shells.find((mesh) => !hemispheres.includes(mesh));
    expect(cerebellum?.position.y).toBeLessThan(0);
    expect(cerebellum?.position.z).toBeLessThan(0);

    expect(cloud(scene).geometry.getAttribute("position").count).toBeGreaterThan(100);
  });

  it("keeps the x-ray palette additive and translucent", () => {
    const scene = createBrainScene();
    const hemisphere = meshes(scene)[0];
    const cerebellum = meshes(scene).find(
      (mesh) => (mesh.geometry as THREE.SphereGeometry).parameters.phiLength !== Math.PI,
    ) as THREE.Mesh;

    expect((hemisphere.material as THREE.MeshBasicMaterial).color.getHex()).toBe(0x22d3ee);
    expect((cerebellum.material as THREE.MeshBasicMaterial).color.getHex()).toBe(0x2dd4bf);

    const material = cloud(scene).material as THREE.PointsMaterial;
    expect(material.transparent).toBe(true);
    expect(material.blending).toBe(THREE.AdditiveBlending);
    expect(material.opacity).toBeLessThan(0.6);
  });

  it("is deterministic across calls", () => {
    const first = createBrainScene();
    const second = createBrainScene();

    expect(positions(first)).toEqual(positions(second));
    expect(positions(first).length).toBeGreaterThan(0);
  });

  it("keeps the cloud inside the shell radius", () => {
    const scene = createBrainScene({ radius: 50, points: 200 });
    const values = positions(scene);

    for (let index = 0; index < values.length; index += 3) {
      const distance = Math.hypot(values[index], values[index + 1], values[index + 2]);
      expect(distance).toBeLessThanOrEqual(50);
    }
  });

  it("disposes every geometry and material", () => {
    const scene = createBrainScene();
    const disposals: Array<ReturnType<typeof vi.fn>> = [];

    scene.traverse((object) => {
      const geometry = (object as THREE.Mesh).geometry;
      if (geometry) {
        disposals.push(vi.spyOn(geometry, "dispose"));
      }
      const material = (object as THREE.Mesh).material;
      if (material && !Array.isArray(material)) {
        disposals.push(vi.spyOn(material, "dispose"));
      }
    });

    expect(disposals.length).toBeGreaterThan(0);
    disposeBrainScene(scene);

    for (const dispose of disposals) {
      expect(dispose).toHaveBeenCalled();
    }
  });
});
