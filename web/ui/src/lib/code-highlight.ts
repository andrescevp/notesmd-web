import type { HLJSApi, LanguageFn } from "highlight.js";

type LanguageLoader = () => Promise<{ default: LanguageFn }>;

/**
 * Only the grammars this viewer can actually use are listed, and each one is
 * fetched on demand. Keeping the map explicit means the bundle never pulls in
 * the full highlight.js language pack.
 */
const LANGUAGE_LOADERS: Readonly<Record<string, LanguageLoader>> = {
  json: () => import("highlight.js/lib/languages/json"),
  yaml: () => import("highlight.js/lib/languages/yaml"),
  xml: () => import("highlight.js/lib/languages/xml"),
  javascript: () => import("highlight.js/lib/languages/javascript"),
  typescript: () => import("highlight.js/lib/languages/typescript"),
  go: () => import("highlight.js/lib/languages/go"),
  python: () => import("highlight.js/lib/languages/python"),
  bash: () => import("highlight.js/lib/languages/bash"),
  css: () => import("highlight.js/lib/languages/css"),
  markdown: () => import("highlight.js/lib/languages/markdown"),
  sql: () => import("highlight.js/lib/languages/sql"),
  rust: () => import("highlight.js/lib/languages/rust"),
  java: () => import("highlight.js/lib/languages/java"),
  c: () => import("highlight.js/lib/languages/c"),
  cpp: () => import("highlight.js/lib/languages/cpp"),
  php: () => import("highlight.js/lib/languages/php"),
  ruby: () => import("highlight.js/lib/languages/ruby"),
  ini: () => import("highlight.js/lib/languages/ini"),
  dockerfile: () => import("highlight.js/lib/languages/dockerfile"),
  diff: () => import("highlight.js/lib/languages/diff"),
};

let corePromise: Promise<HLJSApi> | null = null;
const registered = new Set<string>();

function loadCore(): Promise<HLJSApi> {
  corePromise ??= import("highlight.js/lib/core").then((module) => module.default);
  return corePromise;
}

/**
 * Highlights `code` with the requested grammar. Returns the escaped HTML from
 * highlight.js, or null when the language is unsupported so callers can render
 * the source as plain text. highlight.js escapes the input before emitting
 * token spans, so the result is safe to inject.
 */
export async function highlightCode(code: string, language: string): Promise<string | null> {
  if (!Object.hasOwn(LANGUAGE_LOADERS, language)) {
    return null;
  }
  const loader = LANGUAGE_LOADERS[language];

  const [hljs, module] = await Promise.all([loadCore(), loader()]);
  if (!registered.has(language)) {
    hljs.registerLanguage(language, module.default);
    registered.add(language);
  }
  return hljs.highlight(code, { language }).value;
}
