import { mediaKindFromPath } from "./media";
import { fileExtension } from "./paths";

/** How the file viewer renders a raw vault file. */
export type FileKind =
  | "image"
  | "video"
  | "audio"
  | "pdf"
  | "html"
  | "document"
  | "document-legacy"
  | "spreadsheet"
  | "spreadsheet-legacy"
  | "csv"
  | "text"
  | "other";

/**
 * Client-side converters read the whole file into memory; previews above this
 * size fall back to a download card.
 */
export const MAX_CONVERT_BYTES = 50 * 1024 * 1024;

const DOCUMENT_EXTENSIONS = new Set(["docx"]);
const DOCUMENT_LEGACY_EXTENSIONS = new Set(["doc"]);
const SPREADSHEET_EXTENSIONS = new Set(["xlsx"]);
const SPREADSHEET_LEGACY_EXTENSIONS = new Set(["xls"]);
const CSV_EXTENSIONS = new Set(["csv", "tsv"]);
const TEXT_EXTENSIONS = new Set(["txt", "log", "json", "yaml", "yml"]);

export function fileKindFromPath(path: string): FileKind {
  const media = mediaKindFromPath(path);
  if (media) {
    return media;
  }
  const extension = fileExtension(path);
  if (extension === "pdf") {
    return "pdf";
  }
  if (extension === "html" || extension === "htm") {
    return "html";
  }
  if (DOCUMENT_EXTENSIONS.has(extension)) {
    return "document";
  }
  if (DOCUMENT_LEGACY_EXTENSIONS.has(extension)) {
    return "document-legacy";
  }
  if (SPREADSHEET_EXTENSIONS.has(extension)) {
    return "spreadsheet";
  }
  if (SPREADSHEET_LEGACY_EXTENSIONS.has(extension)) {
    return "spreadsheet-legacy";
  }
  if (CSV_EXTENSIONS.has(extension)) {
    return "csv";
  }
  if (TEXT_EXTENSIONS.has(extension)) {
    return "text";
  }
  return "other";
}
