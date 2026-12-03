export const FILE_WIDTH_KEY = "notesmd-file-width";

export const FILE_WIDTHS = ["narrow", "wide", "full"] as const;

export type FileWidth = (typeof FILE_WIDTHS)[number];

export const DEFAULT_FILE_WIDTH: FileWidth = "wide";

const WIDTH_CLASSES: Readonly<Record<FileWidth, string>> = {
  narrow: "max-w-3xl",
  wide: "max-w-5xl",
  full: "max-w-none",
};

export interface WidthStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function isFileWidth(value: unknown): value is FileWidth {
  return typeof value === "string" && (FILE_WIDTHS as readonly string[]).includes(value);
}

/**
 * The width preference is cosmetic and must never break a preview, so a
 * blocked or unavailable localStorage falls back to the default.
 */
export function readFileWidth(storage: WidthStorage = window.localStorage): FileWidth {
  try {
    const stored = storage.getItem(FILE_WIDTH_KEY);
    return isFileWidth(stored) ? stored : DEFAULT_FILE_WIDTH;
  } catch {
    return DEFAULT_FILE_WIDTH;
  }
}

export function writeFileWidth(
  width: FileWidth,
  storage: WidthStorage = window.localStorage,
): void {
  try {
    storage.setItem(FILE_WIDTH_KEY, width);
  } catch {
    // Persistence is best effort; the in-memory selection still applies.
  }
}

export function fileWidthClass(width: FileWidth): string {
  return WIDTH_CLASSES[width];
}
