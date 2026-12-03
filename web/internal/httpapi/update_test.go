package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/andrescevp/notesmd-web/web/internal/vault"
)

func newUpdateServer(t *testing.T, root string) http.Handler {
	t.Helper()
	return newServerForRoot(t, &fakeRunner{}, root, func(o *Options) { o.WriteEnabled = true })
}

func updateBody(t *testing.T, path, content string) string {
	t.Helper()
	data, err := json.Marshal(map[string]string{"path": path, "content": content})
	if err != nil {
		t.Fatalf("marshal update body: %v", err)
	}
	return string(data)
}

func TestUpdateNote(t *testing.T) {
	root := t.TempDir()
	target := writeRootFile(t, root, "Projects/Alpha.md", "# Alpha\n")
	rec := doJSONRequest(t, newUpdateServer(t, root), "PUT", "/api/vaults/fixture/note", updateBody(t, "Projects/Alpha.md", "# Edited\nbody\n"))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	body := decodeBody[updateResponse](t, rec)
	if !body.OK || body.Vault != "fixture" || body.Path != "Projects/Alpha.md" {
		t.Fatalf("unexpected response: %+v", body)
	}
	data, err := os.ReadFile(target)
	if err != nil {
		t.Fatal(err)
	}
	if string(data) != "# Edited\nbody\n" {
		t.Fatalf("content = %q", data)
	}
}

func TestUpdateNotePreservesBackslashSequences(t *testing.T) {
	root := t.TempDir()
	target := writeRootFile(t, root, "Note.md", "old\n")
	const content = `---
title: Keep
---

Windows path C:\new\table
Regex \d+\w and \s*
Escapes \n \t \\ \" \' stay literal
`
	rec := doJSONRequest(t, newUpdateServer(t, root), "PUT", "/api/vaults/fixture/note", updateBody(t, "Note.md", content))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	data, err := os.ReadFile(target)
	if err != nil {
		t.Fatal(err)
	}
	if string(data) != content {
		t.Fatalf("content = %q, want byte-for-byte %q", data, content)
	}
}

func TestUpdateNoteAtomicWrite(t *testing.T) {
	root := t.TempDir()
	target := writeRootFile(t, root, "Note.md", "# note\n")
	if err := os.Chmod(target, 0o640); err != nil {
		t.Fatal(err)
	}
	rec := doJSONRequest(t, newUpdateServer(t, root), "PUT", "/api/vaults/fixture/note", updateBody(t, "Note.md", "# replaced\n"))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	entries, err := os.ReadDir(root)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 1 || entries[0].Name() != "Note.md" {
		t.Fatalf("directory contains write leftovers: %v", entries)
	}
	info, err := os.Stat(target)
	if err != nil {
		t.Fatal(err)
	}
	if info.Mode().Perm() != 0o640 {
		t.Fatalf("mode = %o, want 640", info.Mode().Perm())
	}
	data, err := os.ReadFile(target)
	if err != nil {
		t.Fatal(err)
	}
	if string(data) != "# replaced\n" {
		t.Fatalf("content = %q", data)
	}
}

func TestUpdateNoteWritesDisabled(t *testing.T) {
	root := t.TempDir()
	target := writeRootFile(t, root, "Note.md", "# note\n")
	rec := doJSONRequest(t, newServerForRoot(t, &fakeRunner{}, root, nil), "PUT", "/api/vaults/fixture/note", updateBody(t, "Note.md", "x"))
	assertErrorCode(t, rec, http.StatusForbidden, "writes_disabled")
	data, err := os.ReadFile(target)
	if err != nil || string(data) != "# note\n" {
		t.Fatalf("note changed in read-only mode: %q, %v", data, err)
	}
}

func TestUpdateNoteGuards(t *testing.T) {
	root := t.TempDir()
	writeRootFile(t, root, "Note.md", "# note\n")
	handler := newUpdateServer(t, root)

	req := httptest.NewRequest("PUT", "/api/vaults/fixture/note", strings.NewReader(updateBody(t, "Note.md", "x")))
	req.Host = "127.0.0.1:8787"
	req.Header.Set("X-NotesMD-Web", "1")
	assertErrorCode(t, performRequest(t, handler, req), http.StatusBadRequest, "invalid_content_type")

	req = httptest.NewRequest("PUT", "/api/vaults/fixture/note", strings.NewReader(updateBody(t, "Note.md", "x")))
	req.Host = "127.0.0.1:8787"
	req.Header.Set("Content-Type", "application/json")
	assertErrorCode(t, performRequest(t, handler, req), http.StatusForbidden, "blocked_request")

	req = httptest.NewRequest("PUT", "/api/vaults/fixture/note", strings.NewReader(updateBody(t, "Note.md", "x")))
	req.Host = "127.0.0.1:8787"
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-NotesMD-Web", "1")
	req.Header.Set("Origin", "https://evil.example")
	assertErrorCode(t, performRequest(t, handler, req), http.StatusForbidden, "blocked_request")
}

func TestUpdateNoteInvalidPath(t *testing.T) {
	root := t.TempDir()
	writeRootFile(t, root, "Note.md", "# note\n")
	handler := newUpdateServer(t, root)

	for _, path := range []string{"", "..", "../x.md", "/etc/passwd.md", "a\x01.md"} {
		rec := doJSONRequest(t, handler, "PUT", "/api/vaults/fixture/note", updateBody(t, path, "x"))
		assertErrorCode(t, rec, http.StatusBadRequest, "invalid_path")
	}
}

func TestUpdateNoteMissing(t *testing.T) {
	root := t.TempDir()
	writeRootFile(t, root, "Note.md", "# note\n")
	writeRootFile(t, root, "docs/report.pdf", "pdf")
	writeRootFile(t, root, ".hidden.md", "# hidden\n")
	writeRootFile(t, root, ".hidden/Inner.md", "# inner\n")
	handler := newUpdateServer(t, root)

	for _, path := range []string{"Missing.md", "docs/report.pdf", "docs", ".hidden.md", ".hidden/Inner.md"} {
		rec := doJSONRequest(t, handler, "PUT", "/api/vaults/fixture/note", updateBody(t, path, "x"))
		assertErrorCode(t, rec, http.StatusNotFound, "not_found")
	}
	if _, err := os.Stat(filepath.Join(root, "Missing.md")); !os.IsNotExist(err) {
		t.Fatal("Missing.md was created by a rejected update")
	}
	for path, want := range map[string]string{
		"docs/report.pdf":  "pdf",
		".hidden.md":       "# hidden\n",
		".hidden/Inner.md": "# inner\n",
	} {
		data, err := os.ReadFile(filepath.Join(root, path))
		if err != nil || string(data) != want {
			t.Fatalf("%s changed by a rejected update: %q, %v", path, data, err)
		}
	}
	assertErrorCode(t, doJSONRequest(t, handler, "PUT", "/api/vaults/nope/note", updateBody(t, "Note.md", "x")), http.StatusNotFound, "not_found")
}

func TestUpdateNoteCaps(t *testing.T) {
	root := t.TempDir()
	writeRootFile(t, root, "Note.md", "# note\n")
	handler := newUpdateServer(t, root)

	// 96 KiB is no longer the edit cap; create/daily keep it.
	rec := doJSONRequest(t, handler, "PUT", "/api/vaults/fixture/note", updateBody(t, "Note.md", strings.Repeat("a", maxContentBytes)))
	if rec.Code != http.StatusOK {
		t.Fatalf("96 KiB status = %d: %s", rec.Code, rec.Body.String())
	}
	// Exactly 2 MiB is accepted.
	rec = doJSONRequest(t, handler, "PUT", "/api/vaults/fixture/note", updateBody(t, "Note.md", strings.Repeat("a", vault.MaxNoteBytes)))
	if rec.Code != http.StatusOK {
		t.Fatalf("2 MiB status = %d: %s", rec.Code, rec.Body.String())
	}
	// One byte over 2 MiB is rejected.
	rec = doJSONRequest(t, handler, "PUT", "/api/vaults/fixture/note", updateBody(t, "Note.md", strings.Repeat("a", vault.MaxNoteBytes+1)))
	assertErrorCode(t, rec, http.StatusRequestEntityTooLarge, "too_large")
	// A body over 4 MiB is rejected while decoding.
	rec = doJSONRequest(t, handler, "PUT", "/api/vaults/fixture/note", updateBody(t, "Note.md", strings.Repeat("a", maxUpdateRequestBody+1)))
	assertErrorCode(t, rec, http.StatusRequestEntityTooLarge, "too_large")
}

func TestUpdateNoteBodyValidation(t *testing.T) {
	root := t.TempDir()
	writeRootFile(t, root, "Note.md", "# note\n")
	handler := newUpdateServer(t, root)

	for _, body := range []string{"", "not json", "[]", `{"path":"Note.md"} {}`, `{"path":"Note.md","content":5}`} {
		rec := doJSONRequest(t, handler, "PUT", "/api/vaults/fixture/note", body)
		assertErrorCode(t, rec, http.StatusBadRequest, "invalid_body")
	}
}

func TestUpdateNoteWriteFailure(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("root ignores directory permissions")
	}
	root := t.TempDir()
	writeRootFile(t, root, "Note.md", "# note\n")
	if err := os.Chmod(root, 0o500); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chmod(root, 0o700) })

	rec := doJSONRequest(t, newUpdateServer(t, root), "PUT", "/api/vaults/fixture/note", updateBody(t, "Note.md", "x"))
	assertErrorCode(t, rec, http.StatusInternalServerError, "internal_error")
}
