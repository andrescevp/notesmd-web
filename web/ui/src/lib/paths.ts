/**
 * Vault-relative path helpers. Every path crossing the API is slash
 * separated and must stay inside the vault root; escaped paths return null
 * so callers can refuse them instead of guessing.
 */

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function stripFragment(value: string): string {
  const index = value.indexOf("#");
  return index === -1 ? value : value.slice(0, index);
}

export function dirname(path: string): string {
  const index = path.lastIndexOf("/");
  return index === -1 ? "" : path.slice(0, index);
}

/** Last segment of a slash-separated path, ignoring a trailing slash. */
export function basename(path: string): string {
  const trimmed = path.endsWith("/") ? path.slice(0, -1) : path;
  const index = trimmed.lastIndexOf("/");
  return index === -1 ? trimmed : trimmed.slice(index + 1);
}

/** Lowercased extension of the last path segment, ignoring fragments. */
export function fileExtension(path: string): string {
  const last = stripFragment(path).split("/").pop() ?? "";
  const index = last.lastIndexOf(".");
  return index <= 0 ? "" : last.slice(index + 1).toLowerCase();
}

/**
 * Joins `target` onto the vault folder `baseDir` and normalises `.`, `..`
 * and repeated separators. A leading slash makes the target vault-absolute.
 * Returns null when the result would leave the vault.
 */
export function joinVaultPath(baseDir: string, target: string): string | null {
  const raw = decode(stripFragment(target)).trim().replaceAll("\\", "/");
  if (!raw) {
    return null;
  }

  const segments: string[] = [];
  const absolute = raw.startsWith("/");
  if (!absolute && baseDir) {
    segments.push(...baseDir.split("/").filter(Boolean));
  }

  for (const segment of raw.split("/")) {
    if (segment === "" || segment === ".") {
      continue;
    }
    if (segment === "..") {
      if (segments.length === 0) {
        return null;
      }
      segments.pop();
      continue;
    }
    segments.push(segment);
  }

  return segments.length > 0 ? segments.join("/") : null;
}

export function resolveRelativePath(notePath: string, target: string): string | null {
  return joinVaultPath(dirname(notePath), target);
}

export function isExternalHttpUrl(url: string): boolean {
  return /^(?:https?:)?\/\//i.test(url);
}

export function isAbsoluteUrl(url: string): boolean {
  return /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url);
}

export function hasFileExtension(path: string): boolean {
  const last = stripFragment(path).split("/").pop() ?? "";
  return /^[^.]+\.[A-Za-z0-9]{1,8}$/.test(last);
}
