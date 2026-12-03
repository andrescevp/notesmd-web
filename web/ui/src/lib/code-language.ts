import { basename, fileExtension } from "./paths";

/** Language identifier understood by the lazy highlight.js loader. */
export type CodeLanguage = string;

const PLAINTEXT: CodeLanguage = "plaintext";

/**
 * Extension to highlight.js language. HTML is highlighted as XML because the
 * source is markup, not a runnable document; TOML/INI share the ini grammar.
 */
const LANGUAGE_BY_EXTENSION: Readonly<Record<string, CodeLanguage>> = {
  json: "json",
  jsonc: "json",
  json5: "json",
  yaml: "yaml",
  yml: "yaml",
  xml: "xml",
  html: "xml",
  htm: "xml",
  toml: "ini",
  ini: "ini",
  cfg: "ini",
  conf: "ini",
  properties: "ini",
  env: "ini",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "javascript",
  ts: "typescript",
  mts: "typescript",
  cts: "typescript",
  tsx: "typescript",
  go: "go",
  py: "python",
  sh: "bash",
  bash: "bash",
  zsh: "bash",
  css: "css",
  scss: "css",
  less: "css",
  md: "markdown",
  markdown: "markdown",
  sql: "sql",
  rs: "rust",
  java: "java",
  c: "c",
  h: "c",
  cc: "cpp",
  cpp: "cpp",
  cxx: "cpp",
  hpp: "cpp",
  hxx: "cpp",
  php: "php",
  rb: "ruby",
  diff: "diff",
  patch: "diff",
  txt: PLAINTEXT,
  log: PLAINTEXT,
  text: PLAINTEXT,
};

/** Markdown files are notes, not raw source, so they stay out of FileView. */
const NOTE_EXTENSIONS = new Set(["md", "markdown"]);

const LANGUAGE_LABELS: Readonly<Record<string, string>> = {
  json: "JSON",
  yaml: "YAML",
  xml: "XML",
  javascript: "JavaScript",
  typescript: "TypeScript",
  go: "Go",
  python: "Python",
  bash: "Bash",
  css: "CSS",
  markdown: "Markdown",
  sql: "SQL",
  rust: "Rust",
  java: "Java",
  c: "C",
  cpp: "C++",
  php: "PHP",
  ruby: "Ruby",
  ini: "INI",
  dockerfile: "Dockerfile",
  diff: "Diff",
  [PLAINTEXT]: "Plain text",
};

function isDockerfile(path: string): boolean {
  const name = basename(path).toLowerCase();
  return name === "dockerfile" || name.endsWith(".dockerfile");
}

function isEnvFile(path: string): boolean {
  const name = basename(path).toLowerCase();
  return name === ".env" || name.startsWith(".env.");
}

/** Highlight language for a vault path; unknown extensions are plaintext. */
export function languageFromPath(path: string): CodeLanguage {
  if (isDockerfile(path)) {
    return "dockerfile";
  }
  if (isEnvFile(path)) {
    return "ini";
  }
  return LANGUAGE_BY_EXTENSION[fileExtension(path)] ?? PLAINTEXT;
}

/** Whether FileView should open this path in the syntax-highlighted viewer. */
export function isCodePath(path: string): boolean {
  if (isDockerfile(path) || isEnvFile(path)) {
    return true;
  }
  const extension = fileExtension(path);
  if (!extension || NOTE_EXTENSIONS.has(extension)) {
    return false;
  }
  return Object.hasOwn(LANGUAGE_BY_EXTENSION, extension);
}

/** Human label for the language badge; unknown languages read as plaintext. */
export function languageLabel(language: CodeLanguage): string {
  return LANGUAGE_LABELS[language] ?? "Plain text";
}
