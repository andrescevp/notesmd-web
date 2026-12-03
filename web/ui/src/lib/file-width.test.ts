import { describe, expect, it } from "vitest";

import {
  DEFAULT_FILE_WIDTH,
  FILE_WIDTH_KEY,
  fileWidthClass,
  readFileWidth,
  writeFileWidth,
} from "./file-width";

describe("file width preference", () => {
  it("defaults to wide when nothing is stored", () => {
    expect(DEFAULT_FILE_WIDTH).toBe("wide");
    expect(readFileWidth()).toBe("wide");
  });

  it("persists a selected width under the stable key", () => {
    writeFileWidth("narrow");

    expect(window.localStorage.getItem(FILE_WIDTH_KEY)).toBe("narrow");
    expect(readFileWidth()).toBe("narrow");
  });

  it("ignores stored values that are not supported", () => {
    window.localStorage.setItem(FILE_WIDTH_KEY, "gigantic");

    expect(readFileWidth()).toBe("wide");
  });

  it("survives a storage that throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };

    expect(readFileWidth(broken)).toBe("wide");
    expect(() => writeFileWidth("full", broken)).not.toThrow();
  });

  it("maps each width to a max-width class", () => {
    expect(fileWidthClass("narrow")).toBe("max-w-3xl");
    expect(fileWidthClass("wide")).toBe("max-w-5xl");
    expect(fileWidthClass("full")).toBe("max-w-none");
  });
});
