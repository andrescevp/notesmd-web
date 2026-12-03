import { describe, expect, it } from "vitest";

import { mediaKindFromPath } from "./media";

describe("mediaKindFromPath", () => {
  it("detects images", () => {
    expect(mediaKindFromPath("assets/chart.png")).toBe("image");
    expect(mediaKindFromPath("photo.JPEG")).toBe("image");
    expect(mediaKindFromPath("diagram.svg#fragment")).toBe("image");
  });

  it("detects video", () => {
    expect(mediaKindFromPath("clips/demo.mp4")).toBe("video");
    expect(mediaKindFromPath("screen.webm")).toBe("video");
    expect(mediaKindFromPath("take.mov")).toBe("video");
  });

  it("detects audio", () => {
    expect(mediaKindFromPath("audio/song.mp3")).toBe("audio");
    expect(mediaKindFromPath("voice.ogg")).toBe("audio");
    expect(mediaKindFromPath("sample.FLAC")).toBe("audio");
  });

  it("returns null for non-media files and extensionless names", () => {
    expect(mediaKindFromPath("docs/report.pdf")).toBeNull();
    expect(mediaKindFromPath("Note.md")).toBeNull();
    expect(mediaKindFromPath("Projects/Alpha")).toBeNull();
    expect(mediaKindFromPath("")).toBeNull();
  });
});
