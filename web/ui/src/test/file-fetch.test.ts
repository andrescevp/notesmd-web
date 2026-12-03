import { describe, expect, it } from "vitest";
import { FileTooLargeError, fetchFileBytes, fetchFileMeta, fetchFileText } from "../api/client";
import { MAX_CONVERT_BYTES } from "../lib/file-kind";
import { errorResponse, installFetch } from "./fixtures";

const OVER_LIMIT = MAX_CONVERT_BYTES + 1;

function sizedResponse(body: BodyInit | null, size: number, contentType = "text/plain"): Response {
  return new Response(body, {
    status: 200,
    headers: { "Content-Type": contentType, "Content-Length": String(size) },
  });
}

describe("raw file fetch helpers", () => {
  it("rejects text files whose Content-Length exceeds the conversion cap", async () => {
    const calls = installFetch(() => sizedResponse("x", OVER_LIMIT));

    await expect(fetchFileText("notes", "logs/huge.log")).rejects.toBeInstanceOf(FileTooLargeError);
    expect(calls).toHaveLength(1);
  });

  it("rejects byte reads whose Content-Length exceeds the conversion cap", async () => {
    installFetch(() => sizedResponse(new Uint8Array([1]), OVER_LIMIT));

    await expect(fetchFileBytes("notes", "reports/huge.docx")).rejects.toBeInstanceOf(
      FileTooLargeError,
    );
  });

  it("reads files within the cap", async () => {
    installFetch(() => sizedResponse("hello", 5));

    await expect(fetchFileText("notes", "logs/small.log")).resolves.toBe("hello");
  });

  it("reads size and modified from a HEAD response", async () => {
    const calls = installFetch(({ method }) => {
      expect(method).toBe("HEAD");
      return sizedResponse(null, 4096, "application/pdf");
    });

    await expect(fetchFileMeta("notes", "reports/report.pdf")).resolves.toEqual({
      size: 4096,
    });
    expect(calls).toHaveLength(1);
  });

  it("converts Last-Modified to an ISO timestamp", async () => {
    installFetch(
      () =>
        new Response(null, {
          status: 200,
          headers: {
            "Content-Length": "12",
            "Last-Modified": "Wed, 02 Dec 2026 18:00:00 GMT",
          },
        }),
    );

    await expect(fetchFileMeta("notes", "reports/report.pdf")).resolves.toEqual({
      size: 12,
      modified: "2026-12-02T18:00:00.000Z",
    });
  });

  it("surfaces HEAD errors", async () => {
    installFetch(() => errorResponse(404, "not_found", "file is missing"));

    await expect(fetchFileMeta("notes", "reports/missing.pdf")).rejects.toThrow("file is missing");
  });
});
