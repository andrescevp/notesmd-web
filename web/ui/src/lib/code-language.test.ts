import { describe, expect, it } from "vitest";

import { isCodePath, languageFromPath, languageLabel } from "./code-language";

describe("languageFromPath", () => {
  it("maps data and configuration formats", () => {
    expect(languageFromPath("notes/data.json")).toBe("json");
    expect(languageFromPath("config/settings.yaml")).toBe("yaml");
    expect(languageFromPath("config/settings.yml")).toBe("yaml");
    expect(languageFromPath("feeds/index.xml")).toBe("xml");
    expect(languageFromPath("config/app.toml")).toBe("ini");
    expect(languageFromPath("config/app.ini")).toBe("ini");
    expect(languageFromPath("config/app.cfg")).toBe("ini");
  });

  it("maps source code extensions", () => {
    expect(languageFromPath("src/app.ts")).toBe("typescript");
    expect(languageFromPath("src/app.tsx")).toBe("typescript");
    expect(languageFromPath("src/app.js")).toBe("javascript");
    expect(languageFromPath("cmd/server.go")).toBe("go");
    expect(languageFromPath("scripts/tool.py")).toBe("python");
    expect(languageFromPath("scripts/run.sh")).toBe("bash");
    expect(languageFromPath("src/styles.css")).toBe("css");
    expect(languageFromPath("src/query.sql")).toBe("sql");
    expect(languageFromPath("src/lib.rs")).toBe("rust");
    expect(languageFromPath("src/Main.java")).toBe("java");
    expect(languageFromPath("src/engine.c")).toBe("c");
    expect(languageFromPath("src/engine.cpp")).toBe("cpp");
    expect(languageFromPath("src/index.php")).toBe("php");
    expect(languageFromPath("src/task.rb")).toBe("ruby");
    expect(languageFromPath("changes/fix.diff")).toBe("diff");
  });

  it("maps HTML source to XML and recognises Dockerfiles", () => {
    expect(languageFromPath("exports/page.html")).toBe("xml");
    expect(languageFromPath("exports/page.htm")).toBe("xml");
    expect(languageFromPath("Dockerfile")).toBe("dockerfile");
    expect(languageFromPath("docker/app.dockerfile")).toBe("dockerfile");
    expect(languageFromPath("config/.env")).toBe("ini");
  });

  it("falls back to plaintext for unknown files", () => {
    expect(languageFromPath("notes/readme.unknownext")).toBe("plaintext");
    expect(languageFromPath("Makefile")).toBe("plaintext");
    expect(languageFromPath("Projects/Archive")).toBe("plaintext");
  });
});

describe("isCodePath", () => {
  it("routes code, data and configuration files to the code preview", () => {
    expect(isCodePath("notes/data.json")).toBe(true);
    expect(isCodePath("config/settings.yaml")).toBe(true);
    expect(isCodePath("src/app.ts")).toBe(true);
    expect(isCodePath("Dockerfile")).toBe(true);
    expect(isCodePath("config/.env")).toBe(true);
  });

  it("leaves notes and binary assets out of the code preview", () => {
    expect(isCodePath("Note.md")).toBe(false);
    expect(isCodePath("assets/chart.png")).toBe(false);
    expect(isCodePath("reports/budget.xlsx")).toBe(false);
  });
});

describe("languageLabel", () => {
  it("returns display names for supported languages", () => {
    expect(languageLabel("json")).toBe("JSON");
    expect(languageLabel("yaml")).toBe("YAML");
    expect(languageLabel("xml")).toBe("XML");
    expect(languageLabel("typescript")).toBe("TypeScript");
    expect(languageLabel("cpp")).toBe("C++");
    expect(languageLabel("plaintext")).toBe("Plain text");
  });

  it("falls back to plaintext for an unknown language", () => {
    expect(languageLabel("cobol")).toBe("Plain text");
  });
});
