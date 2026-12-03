import type * as THREE from "three";
import { describe, expect, it, vi } from "vitest";

const NODE = { folder: "Projects", tags: [] };

function canvasContext() {
  return {
    createRadialGradient: () => ({ addColorStop: vi.fn() }),
    fillRect: vi.fn(),
  } as unknown as CanvasRenderingContext2D;
}

function stubCanvas(result: CanvasRenderingContext2D | null) {
  const getContext = vi.fn(() => result);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    getContext as unknown as typeof HTMLCanvasElement.prototype.getContext,
  );
  return getContext;
}

/** Each test starts from a clean module so the shared canvas cache is empty. */
async function loadModule() {
  vi.resetModules();
  return import("../lib/neuron-sprite");
}

function mapOf(sprite: THREE.Sprite): THREE.Texture | null {
  return (sprite.material as THREE.SpriteMaterial).map;
}

describe("neuron sprites", () => {
  it("builds the glow canvas once and gives every sprite its own texture", async () => {
    const getContext = stubCanvas(canvasContext());
    const { createNeuronSprite } = await loadModule();

    const first = createNeuronSprite(NODE, 2, { dimmed: false, highlighted: false });
    const second = createNeuronSprite(NODE, 2, { dimmed: false, highlighted: false });

    expect(mapOf(first)).not.toBeNull();
    expect(mapOf(second)).not.toBe(mapOf(first));
    expect(mapOf(first)?.isTexture).toBe(true);
    expect(getContext).toHaveBeenCalledTimes(1);
  });

  it("survives the engine disposing a node texture on a rebuild", async () => {
    const getContext = stubCanvas(canvasContext());
    const { createNeuronSprite } = await loadModule();

    // three-forcegraph deallocates custom node objects and disposes material.map.
    const first = createNeuronSprite(NODE, 2, { dimmed: false, highlighted: false });
    const firstMaterial = first.material as THREE.SpriteMaterial;
    firstMaterial.map?.dispose();
    firstMaterial.dispose();

    const rebuilt = createNeuronSprite(NODE, 2, { dimmed: false, highlighted: false });

    expect(mapOf(rebuilt)).not.toBeNull();
    expect(mapOf(rebuilt)).not.toBe(firstMaterial.map);
    expect(mapOf(rebuilt)?.isTexture).toBe(true);
    // The shared canvas is reused, so a search keystroke does not repaint it.
    expect(getContext).toHaveBeenCalledTimes(1);
  });

  it("renders a flat sprite when the canvas cannot paint", async () => {
    stubCanvas(null);
    const { createNeuronSprite } = await loadModule();

    const sprite = createNeuronSprite(NODE, 2, { dimmed: false, highlighted: false });

    expect(sprite.isSprite).toBe(true);
    expect(mapOf(sprite)).toBeNull();
    expect((sprite.material as THREE.SpriteMaterial).opacity).toBe(0.8);
  });
});
