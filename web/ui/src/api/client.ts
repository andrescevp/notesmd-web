import { MAX_CONVERT_BYTES } from "../lib/file-kind";
import type {
  ApiErrorBody,
  CreateNoteInput,
  CreateNoteResponse,
  DailyNoteResponse,
  GraphResponse,
  HealthResponse,
  NoteResponse,
  ResolveResponse,
  SearchResponse,
  TreeResponse,
  UpdateNoteResponse,
  VaultsResponse,
} from "./types";

const SEARCH_PAGE_SIZE = 25;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function readError(response: Response): Promise<ApiError> {
  let code = "request_failed";
  let message = `Request failed with status ${response.status}.`;
  try {
    const body = (await response.json()) as ApiErrorBody;
    if (body.error?.code) {
      code = body.error.code;
    }
    if (body.error?.message) {
      message = body.error.message;
    }
  } catch {
    // Non-JSON error body: keep the status-based message.
  }
  return new ApiError(response.status, code, message);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) {
    throw await readError(response);
  }
  return (await response.json()) as T;
}

function vaultPath(vault: string): string {
  return `/api/vaults/${encodeURIComponent(vault)}`;
}

function withQuery(path: string, params: URLSearchParams): string {
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

const WRITE_HEADERS = {
  "Content-Type": "application/json",
  "X-NotesMD-Web": "1",
} as const;

export function fetchHealth(): Promise<HealthResponse> {
  return request<HealthResponse>("/api/health");
}

export function fetchVaults(): Promise<VaultsResponse> {
  return request<VaultsResponse>("/api/vaults");
}

export function fetchTree(vault: string, path: string): Promise<TreeResponse> {
  const params = new URLSearchParams();
  if (path) {
    params.set("path", path);
  }
  return request<TreeResponse>(withQuery(`${vaultPath(vault)}/tree`, params));
}

export function fetchNote(vault: string, path: string): Promise<NoteResponse> {
  const params = new URLSearchParams({ path });
  return request<NoteResponse>(withQuery(`${vaultPath(vault)}/note`, params));
}

export function resolveNote(vault: string, name: string): Promise<ResolveResponse> {
  const params = new URLSearchParams({ name });
  return request<ResolveResponse>(withQuery(`${vaultPath(vault)}/resolve`, params));
}

/** Full link graph of a vault. The API returns stable note paths as node ids. */
export function fetchGraph(vault: string): Promise<GraphResponse> {
  return request<GraphResponse>(`${vaultPath(vault)}/graph`);
}

/** Streams any vault file through the raw file endpoint. */
export function fileUrl(vault: string, path: string): string {
  const params = new URLSearchParams({ path });
  return `${vaultPath(vault)}/file?${params.toString()}`;
}

export function fetchSearch(vault: string, query: string, page: number): Promise<SearchResponse> {
  const params = new URLSearchParams({
    q: query,
    page: String(page),
    pageSize: String(SEARCH_PAGE_SIZE),
  });
  return request<SearchResponse>(withQuery(`${vaultPath(vault)}/search`, params));
}

export function createNote(vault: string, input: CreateNoteInput): Promise<CreateNoteResponse> {
  return request<CreateNoteResponse>(`${vaultPath(vault)}/notes`, {
    method: "POST",
    headers: WRITE_HEADERS,
    body: JSON.stringify(input),
  });
}

export function createDailyNote(vault: string): Promise<DailyNoteResponse> {
  return request<DailyNoteResponse>(`${vaultPath(vault)}/daily`, {
    method: "POST",
    headers: WRITE_HEADERS,
    body: JSON.stringify({ content: "" }),
  });
}

/**
 * Replaces a note's raw content. The API writes the bytes directly, so the
 * editor must send the full content including frontmatter.
 */
export function updateNote(
  vault: string,
  path: string,
  content: string,
): Promise<UpdateNoteResponse> {
  return request<UpdateNoteResponse>(`${vaultPath(vault)}/note`, {
    method: "PUT",
    headers: WRITE_HEADERS,
    body: JSON.stringify({ path, content }),
  });
}

/**
 * A client-side preview tried to read more than `MAX_CONVERT_BYTES`. The raw
 * endpoint always streams the whole body, so the size must be refused before
 * `.text()`/`.arrayBuffer()` is called.
 */
export class FileTooLargeError extends Error {
  constructor() {
    super("This file is larger than 50 MiB and cannot be previewed. Download it instead.");
    this.name = "FileTooLargeError";
  }
}

function contentLength(response: Response): number | null {
  const raw = response.headers.get("Content-Length");
  if (raw === null || raw.trim() === "") {
    return null;
  }
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function isoDate(value: string | null): string | undefined {
  if (!value) {
    return undefined;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

async function openFileResponse(vault: string, path: string): Promise<Response> {
  const response = await fetch(fileUrl(vault, path));
  if (!response.ok) {
    throw await readError(response);
  }
  const size = contentLength(response);
  if (size !== null && size > MAX_CONVERT_BYTES) {
    await response.body?.cancel();
    throw new FileTooLargeError();
  }
  return response;
}

export interface FileMeta {
  size?: number;
  modified?: string;
}

/**
 * Reads only the headers of a raw file. Files opened from markdown links do
 * not carry tree metadata, so the viewer HEADs the endpoint to learn the size
 * (for the conversion guard) and the modification time.
 */
export async function fetchFileMeta(vault: string, path: string): Promise<FileMeta> {
  const response = await fetch(fileUrl(vault, path), { method: "HEAD" });
  if (!response.ok) {
    throw await readError(response);
  }
  const size = contentLength(response);
  const modified = isoDate(response.headers.get("Last-Modified"));
  return {
    ...(size === null ? {} : { size }),
    ...(modified === undefined ? {} : { modified }),
  };
}

/** Reads a raw vault file as text (text previews, CSV parsing). */
export async function fetchFileText(vault: string, path: string): Promise<string> {
  const response = await openFileResponse(vault, path);
  return response.text();
}

/** Reads a raw vault file into memory (DOCX/XLSX conversion). */
export async function fetchFileBytes(vault: string, path: string): Promise<ArrayBuffer> {
  const response = await openFileResponse(vault, path);
  return response.arrayBuffer();
}
