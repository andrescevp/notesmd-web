export interface HealthResponse {
  status: string;
  version: string;
  writeEnabled: boolean;
  cli?: {
    path: string;
    version: string;
  };
}

export interface Vault {
  name: string;
  path: string;
  isDefault?: boolean;
}

export interface VaultsResponse {
  vaults: Vault[];
  default: string;
}

export type TreeEntryType = "dir" | "note";

export interface TreeEntry {
  name: string;
  path: string;
  type: TreeEntryType;
  size?: number;
  modified?: string;
}

export interface TreeResponse {
  vault: string;
  path: string;
  entries: TreeEntry[];
  truncated: boolean;
}

export interface NoteResponse {
  vault: string;
  path: string;
  name: string;
  content: string;
  size: number;
  modified: string;
}

export interface SearchResult {
  file: string;
  line: number;
  content: string;
  matchType: string;
}

export interface SearchResponse {
  vault: string;
  query: string;
  page: number;
  pageSize: number;
  total: number;
  hasMore: boolean;
  results: SearchResult[];
}

export type CreateMode = "error" | "append" | "overwrite";

export interface CreateNoteInput {
  name: string;
  content: string;
  mode: CreateMode;
}

export interface CreateNoteResponse {
  ok: boolean;
  vault: string;
  name: string;
}

export interface DailyNoteResponse {
  ok: boolean;
  vault: string;
}

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}
