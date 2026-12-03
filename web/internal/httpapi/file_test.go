package httpapi

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func writeRootFile(t *testing.T, root, rel, content string) string {
	t.Helper()
	full := filepath.Join(root, filepath.FromSlash(rel))
	if err := os.MkdirAll(filepath.Dir(full), 0o700); err != nil {
		t.Fatalf("mkdir for %q: %v", rel, err)
	}
	if err := os.WriteFile(full, []byte(content), 0o600); err != nil {
		t.Fatalf("write %q: %v", rel, err)
	}
	return full
}

func newStreamServer(t *testing.T, root string) http.Handler {
	t.Helper()
	return newServerForRoot(t, &fakeRunner{}, root, nil)
}

func TestTreeFileEntry(t *testing.T) {
	root := t.TempDir()
	writeRootFile(t, root, "docs/report.pdf", "%PDF")
	rec := doRequest(t, newStreamServer(t, root), "GET", "/api/vaults/fixture/tree?path=docs", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	body := decodeBody[treeResponse](t, rec)
	if len(body.Entries) != 1 {
		t.Fatalf("entries = %+v", body.Entries)
	}
	entry := body.Entries[0]
	if entry.Type != "file" || entry.Path != "docs/report.pdf" || entry.Size == nil || *entry.Size != 4 || entry.Modified == nil {
		t.Fatalf("unexpected file entry: %+v", entry)
	}
}

func TestFileStreamHeaders(t *testing.T) {
	root := t.TempDir()
	body := "%PDF-1.4 stream body"
	writeRootFile(t, root, "docs/report.pdf", body)

	rec := doRequest(t, newStreamServer(t, root), "GET", "/api/vaults/fixture/file?path=docs/report.pdf", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	if rec.Body.String() != body {
		t.Fatalf("body = %q", rec.Body.String())
	}
	want := map[string]string{
		"Content-Type":           "application/pdf",
		"Content-Disposition":    `inline; filename="report.pdf"`,
		"Cache-Control":          "private, max-age=60",
		"X-Content-Type-Options": "nosniff",
	}
	for header, value := range want {
		if got := rec.Header().Get(header); got != value {
			t.Errorf("%s = %q, want %q", header, got, value)
		}
	}
	if got := rec.Header().Get("X-Frame-Options"); got != "" {
		t.Errorf("X-Frame-Options = %q, want removed", got)
	}
}

func TestFileKeepsFrameDenyOnOtherResponses(t *testing.T) {
	handler := newFixtureServer(t, &fakeRunner{})
	rec := doRequest(t, handler, "GET", "/api/health", nil)
	if got := rec.Header().Get("X-Frame-Options"); got != "DENY" {
		t.Fatalf("X-Frame-Options = %q, want DENY", got)
	}

	rec = doRequest(t, handler, "GET", "/api/vaults/fixture/file?path=missing.pdf", nil)
	assertErrorCode(t, rec, http.StatusNotFound, "not_found")
	if got := rec.Header().Get("X-Frame-Options"); got != "DENY" {
		t.Fatalf("failed file request X-Frame-Options = %q, want DENY", got)
	}
}

func TestFileRangeAndHead(t *testing.T) {
	root := t.TempDir()
	body := "0123456789abcdef"
	writeRootFile(t, root, "clip.bin", body)
	handler := newStreamServer(t, root)

	req := httptest.NewRequest("GET", "/api/vaults/fixture/file?path=clip.bin", nil)
	req.Host = "127.0.0.1:8787"
	req.Header.Set("Range", "bytes=4-7")
	rec := performRequest(t, handler, req)
	if rec.Code != http.StatusPartialContent {
		t.Fatalf("range status = %d: %s", rec.Code, rec.Body.String())
	}
	if rec.Body.String() != "4567" {
		t.Fatalf("range body = %q", rec.Body.String())
	}
	if got := rec.Header().Get("Content-Range"); got != "bytes 4-7/16" {
		t.Fatalf("Content-Range = %q", got)
	}

	req = httptest.NewRequest("HEAD", "/api/vaults/fixture/file?path=clip.bin", nil)
	req.Host = "127.0.0.1:8787"
	rec = performRequest(t, handler, req)
	if rec.Code != http.StatusOK || rec.Body.Len() != 0 {
		t.Fatalf("head status = %d body = %q", rec.Code, rec.Body.String())
	}
	if got := rec.Header().Get("Content-Length"); got != "16" {
		t.Fatalf("Content-Length = %q, want 16", got)
	}

	req = httptest.NewRequest("GET", "/api/vaults/fixture/file?path=clip.bin", nil)
	req.Host = "127.0.0.1:8787"
	req.Header.Set("Range", "bytes=99-")
	if rec := performRequest(t, handler, req); rec.Code != http.StatusRequestedRangeNotSatisfiable {
		t.Fatalf("unsatisfiable range status = %d", rec.Code)
	}
}

func TestFileSandboxCSP(t *testing.T) {
	root := t.TempDir()
	writeRootFile(t, root, "page.html", "<html><body>hi</body></html>")
	writeRootFile(t, root, "page.xhtml", `<html xmlns="http://www.w3.org/1999/xhtml"><body>hi</body></html>`)
	writeRootFile(t, root, "feed.xml", `<feed><title>x</title></feed>`)
	writeRootFile(t, root, "pic.svg", `<svg xmlns="http://www.w3.org/2000/svg"/>`)
	writeRootFile(t, root, "notes.txt", "plain text")
	writeRootFile(t, root, "blob.bin", "binary")
	handler := newStreamServer(t, root)

	cases := []struct {
		path        string
		contentType string
		csp         bool
	}{
		{"page.html", "text/html", true},
		{"page.xhtml", "application/xhtml+xml", true},
		{"feed.xml", "text/xml", true},
		{"pic.svg", "image/svg+xml", true},
		{"notes.txt", "text/plain", false},
		{"blob.bin", "application/octet-stream", false},
	}
	for _, tc := range cases {
		rec := doRequest(t, handler, "GET", "/api/vaults/fixture/file?path="+tc.path, nil)
		if rec.Code != http.StatusOK {
			t.Fatalf("%s status = %d", tc.path, rec.Code)
		}
		if got := rec.Header().Get("Content-Type"); !strings.HasPrefix(got, tc.contentType) {
			t.Errorf("%s Content-Type = %q, want %q", tc.path, got, tc.contentType)
		}
		csp := rec.Header().Get("Content-Security-Policy")
		if tc.csp && csp != "sandbox" {
			t.Errorf("%s CSP = %q, want sandbox", tc.path, csp)
		}
		if !tc.csp && csp != "" {
			t.Errorf("%s CSP = %q, want none", tc.path, csp)
		}
	}
}

func TestFileErrors(t *testing.T) {
	root := t.TempDir()
	writeRootFile(t, root, "Note.md", "# note")
	writeRootFile(t, root, "docs/report.pdf", "pdf")
	writeRootFile(t, root, ".secret.txt", "hidden")
	if err := os.MkdirAll(filepath.Join(root, "empty"), 0o700); err != nil {
		t.Fatal(err)
	}
	handler := newStreamServer(t, root)

	invalid := []string{
		"/api/vaults/fixture/file",
		"/api/vaults/fixture/file?path=",
		"/api/vaults/fixture/file?path=..%2F..%2Fsecret.txt",
		"/api/vaults/fixture/file?path=%2Fetc%2Fhostname",
	}
	for _, target := range invalid {
		assertErrorCode(t, doRequest(t, handler, "GET", target, nil), http.StatusBadRequest, "invalid_path")
	}

	missing := []string{
		"/api/vaults/fixture/file?path=missing.pdf",
		"/api/vaults/fixture/file?path=docs",
		"/api/vaults/fixture/file?path=empty",
		"/api/vaults/fixture/file?path=.secret.txt",
	}
	for _, target := range missing {
		assertErrorCode(t, doRequest(t, handler, "GET", target, nil), http.StatusNotFound, "not_found")
	}
	assertErrorCode(t, doRequest(t, handler, "GET", "/api/vaults/nope/file?path=Note.md", nil), http.StatusNotFound, "not_found")
}

func TestFileRefusesSymlink(t *testing.T) {
	root := t.TempDir()
	outside := filepath.Join(t.TempDir(), "secret.txt")
	if err := os.WriteFile(outside, []byte("secret"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, filepath.Join(root, "link.txt")); err != nil {
		t.Skipf("symlink unsupported: %v", err)
	}
	rec := doRequest(t, newStreamServer(t, root), "GET", "/api/vaults/fixture/file?path=link.txt", nil)
	assertErrorCode(t, rec, http.StatusNotFound, "not_found")
}

func TestInlineDispositionSanitizes(t *testing.T) {
	got := inlineDisposition("ev\"il\\na\rme\n.txt")
	if want := `inline; filename="ev_il_name.txt"`; got != want {
		t.Fatalf("inlineDisposition = %q, want %q", got, want)
	}
}
