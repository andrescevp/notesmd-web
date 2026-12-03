import * as THREE from "three";
import type { GraphNode } from "../api/types";
import { nodeColor, nodeRadius } from "./graph-paint";

/**
 * Glowing neuron sprite for the 3D graph.
 *
 * The radial-gradient canvas is painted once per page, but every sprite gets
 * its own `CanvasTexture`: `three-forcegraph` disposes a custom node object's
 * `material.map` whenever it rebuilds nodes (a search keystroke changes the
 * mapper), so a shared texture would be left disposed and re-uploaded as a
 * stale cache. Per-sprite textures are owned (and disposed) by their sprite.
 * At 64px they stay small: the sparse path caps at 600 nodes (~10 MB of GPU).
 */

const GLOW_SIZE = 64;

let glowCanvas: HTMLCanvasElement | null | undefined;

function buildGlowCanvas(): HTMLCanvasElement | null {
  if (typeof document === "undefined") {
    return null;
  }
  try {
    const canvas = document.createElement("canvas");
    canvas.width = GLOW_SIZE;
    canvas.height = GLOW_SIZE;
    const context = canvas.getContext("2d");
    if (!context) {
      return null;
    }
    const half = GLOW_SIZE / 2;
    const gradient = context.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, "rgba(255, 255, 255, 1)");
    gradient.addColorStop(0.2, "rgba(214, 252, 255, 0.9)");
    gradient.addColorStop(0.45, "rgba(34, 211, 238, 0.32)");
    gradient.addColorStop(1, "rgba(34, 211, 238, 0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
    return canvas;
  } catch {
    // A locked-down canvas must not break the graph; sprites render flat.
    return null;
  }
}

/** The shared glow bitmap; null when the canvas cannot paint one. */
export function getGlowCanvas(): HTMLCanvasElement | null {
  glowCanvas ??= buildGlowCanvas();
  return glowCanvas;
}

export interface NeuronSpriteOptions {
  /** Search did not match this note: keep it visible but muted. */
  dimmed: boolean;
  /** Search matched: full opacity and a wider halo. */
  highlighted: boolean;
}

export function createNeuronSprite(
  node: Pick<GraphNode, "folder" | "tags">,
  degree: number,
  options: NeuronSpriteOptions,
): THREE.Sprite {
  const canvas = getGlowCanvas();
  const material = new THREE.SpriteMaterial({
    map: canvas ? new THREE.CanvasTexture(canvas) : null,
    color: nodeColor(node),
    transparent: true,
    opacity: options.dimmed ? 0.18 : options.highlighted ? 1 : 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(nodeRadius(degree) * (options.highlighted ? 5.2 : 4.2));
  return sprite;
}
