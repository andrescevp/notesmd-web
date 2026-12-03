/**
 * Feature probe for the 3D graph. The 3D canvas needs a real WebGL context;
 * headless browsers, old clients and locked-down settings may answer null or
 * throw, in which case the graph must fall back to the 2D canvas.
 */
const CONTEXTS = ["webgl2", "webgl", "experimental-webgl"] as const;

/**
 * Best-effort release of the probe context: browsers cap live WebGL contexts,
 * so a graph visit that probes must not leave one behind. Missing or throwing
 * extensions are harmless — the discarded canvas takes the context with it.
 */
function releaseContext(context: RenderingContext): void {
  try {
    const extension = (context as WebGLRenderingContext).getExtension?.("WEBGL_lose_context");
    extension?.loseContext();
  } catch {
    // The context is garbage-collected with the canvas; nothing else to do.
  }
}

export function supportsWebGL(): boolean {
  // jsdom and text-only browsers expose no WebGL constructors at all; probing
  // their canvas would only log "not implemented" noise.
  if (typeof document === "undefined" || typeof WebGLRenderingContext === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    for (const name of CONTEXTS) {
      const context = canvas.getContext(name);
      if (context) {
        releaseContext(context);
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}
