import { describe, expect, it } from "vitest";
import {
  GRAPH_MODE_STORAGE_KEY,
  isGraphMode,
  readGraphMode,
  resolveGraphMode,
  writeGraphMode,
} from "../lib/graph-mode";

const BROKEN_STORAGE = {
  getItem: () => {
    throw new Error("storage blocked");
  },
  setItem: () => {
    throw new Error("storage blocked");
  },
};

describe("graph mode preference", () => {
  it("defaults to 3D when WebGL is supported and 2D otherwise", () => {
    expect(resolveGraphMode(null, true)).toBe("3d");
    expect(resolveGraphMode(null, false)).toBe("2d");
  });

  it("honours a stored 2D choice even when 3D is available", () => {
    expect(resolveGraphMode("2d", true)).toBe("2d");
  });

  it("never forces 3D on a client without WebGL", () => {
    expect(resolveGraphMode("3d", false)).toBe("2d");
  });

  it("reads only valid modes from storage", () => {
    localStorage.setItem(GRAPH_MODE_STORAGE_KEY, "2d");
    expect(readGraphMode()).toBe("2d");

    localStorage.setItem(GRAPH_MODE_STORAGE_KEY, "3d");
    expect(readGraphMode()).toBe("3d");

    localStorage.setItem(GRAPH_MODE_STORAGE_KEY, "auto");
    expect(readGraphMode()).toBeNull();
  });

  it("survives storage that throws", () => {
    expect(readGraphMode(BROKEN_STORAGE)).toBeNull();
    expect(() => writeGraphMode("2d", BROKEN_STORAGE)).not.toThrow();
  });

  it("persists the chosen mode", () => {
    writeGraphMode("2d");
    expect(localStorage.getItem(GRAPH_MODE_STORAGE_KEY)).toBe("2d");

    writeGraphMode("3d");
    expect(localStorage.getItem(GRAPH_MODE_STORAGE_KEY)).toBe("3d");
  });

  it("narrows unknown values", () => {
    expect(isGraphMode("2d")).toBe(true);
    expect(isGraphMode("3d")).toBe(true);
    expect(isGraphMode("auto")).toBe(false);
    expect(isGraphMode(null)).toBe(false);
  });
});
