import type {
  ApiErrorBody,
  CreateNoteInput,
  CreateNoteResponse,
  DailyNoteResponse,
  HealthResponse,
  NoteResponse,
  SearchResponse,
  TreeResponse,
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
