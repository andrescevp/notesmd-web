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

export type TreeEntryType = "dir" | "note" | "file";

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

export interface ResolveResponse {
  path: string;
  name: string;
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

export interface UpdateNoteInput {
  path: string;
  content: string;
}

export interface UpdateNoteResponse {
  ok: boolean;
  vault: string;
  path: string;
}

export interface GraphNode {
  id: string;
  path: string;
  name: string;
  title: string;
  folder: string;
  tags: string[];
  size: number;
  modified: string;
}

export interface GraphLink {
  source: string;
  target: string;
  type: string;
}

export interface GraphResponse {
  vault: string;
  nodes: GraphNode[];
  links: GraphLink[];
  truncated: boolean;
}

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}
