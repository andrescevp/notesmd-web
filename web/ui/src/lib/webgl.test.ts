import { beforeEach, describe, expect, it, vi } from "vitest";
import { supportsWebGL } from "../lib/webgl";

type Contexts = Record<string, unknown>;

/** Replaces canvas.getContext with a fake that only knows the given contexts. */
function stubContexts(contexts: Contexts) {
  const getContext = vi.fn((type: string) => contexts[type] ?? null);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    getContext as unknown as typeof HTMLCanvasElement.prototype.getContext,
  );
  return getContext;
}

beforeEach(() => {
  // jsdom ships no WebGL constructors; the probe short-circuits without them.
  vi.stubGlobal("WebGLRenderingContext", class WebGLRenderingContextStub {});
});

describe("supportsWebGL", () => {
  it("reports no support when the browser has no WebGL constructor", () => {
    vi.stubGlobal("WebGLRenderingContext", undefined);
    const getContext = stubContexts({ webgl2: {} });

    expect(supportsWebGL()).toBe(false);
    expect(getContext).not.toHaveBeenCalled();
  });

  it("accepts a WebGL2 context first", () => {
    const getContext = stubContexts({ webgl2: {} });

    expect(supportsWebGL()).toBe(true);
    expect(getContext).toHaveBeenCalledWith("webgl2");
  });

  it("falls back to WebGL1 when WebGL2 is unavailable", () => {
    stubContexts({ webgl: {} });

    expect(supportsWebGL()).toBe(true);
  });

  it("accepts the legacy experimental context", () => {
    stubContexts({ "experimental-webgl": {} });

    expect(supportsWebGL()).toBe(true);
  });

  it("reports no support when every context is missing", () => {
    stubContexts({});

    expect(supportsWebGL()).toBe(false);
  });

  it("reports no support when the browser throws instead of answering", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => {
      throw new Error("WebGL is disabled");
    });

    expect(supportsWebGL()).toBe(false);
  });

  it("releases the probe context so visits cannot exhaust the GPU budget", () => {
    const loseContext = vi.fn();
    const getExtension = vi.fn(() => ({ loseContext }));
    stubContexts({ webgl2: { getExtension } });

    expect(supportsWebGL()).toBe(true);
    expect(getExtension).toHaveBeenCalledWith("WEBGL_lose_context");
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it("still reports support when the release extension is missing", () => {
    stubContexts({ webgl: { getExtension: () => null } });

    expect(supportsWebGL()).toBe(true);
  });

  it("still reports support when releasing the context throws", () => {
    stubContexts({
      webgl: {
        getExtension: () => {
          throw new Error("extension unavailable");
        },
      },
    });

    expect(supportsWebGL()).toBe(true);
  });
});
