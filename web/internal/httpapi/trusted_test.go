package httpapi

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

const trustedPublicOrigin = "https://notes.example:8092"

func trustedServer(t *testing.T) http.Handler {
	t.Helper()
	return newTestServer(t, &fakeRunner{}, func(o *Options) {
		o.WriteEnabled = true
		o.TrustedOrigins = []string{trustedPublicOrigin}
	})
}

func TestTrustedHostAllowed(t *testing.T) {
	handler := trustedServer(t)

	req := httptest.NewRequest("GET", "/api/health", nil)
	req.Host = "notes.example:8092"
	if rec := performRequest(t, handler, req); rec.Code != http.StatusOK {
		t.Fatalf("trusted host status = %d: %s", rec.Code, rec.Body.String())
	}

	req = httptest.NewRequest("GET", "/api/health", nil)
	req.Host = "evil.example:8092"
	assertErrorCode(t, performRequest(t, handler, req), http.StatusForbidden, "blocked_host")
}

func TestTrustedOriginAllowedForWrites(t *testing.T) {
	handler := trustedServer(t)
	body := createBody(t, "Note", "x", "")

	req := httptest.NewRequest("POST", "/api/vaults/fixture/notes", strings.NewReader(body))
	req.Host = "notes.example:8092"
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-NotesMD-Web", "1")
	req.Header.Set("Origin", trustedPublicOrigin)
	if rec := performRequest(t, handler, req); rec.Code != http.StatusCreated {
		t.Fatalf("trusted origin status = %d: %s", rec.Code, rec.Body.String())
	}

	for _, origin := range []string{
		"http://notes.example:8092",
		"https://notes.example:8093",
		"https://notes.example.evil.example:8092",
	} {
		req = httptest.NewRequest("POST", "/api/vaults/fixture/notes", strings.NewReader(body))
		req.Host = "notes.example:8092"
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-NotesMD-Web", "1")
		req.Header.Set("Origin", origin)
		assertErrorCode(t, performRequest(t, handler, req), http.StatusForbidden, "blocked_request")
	}
}

func TestNormalizeTrustedOrigin(t *testing.T) {
	for _, raw := range []string{
		"ftp://example.com",
		"https://example.com/path",
		"https://example.com?q=1",
		"https://",
		"example.com",
		"https://user:pass@example.com",
	} {
		if _, _, err := normalizeOrigin(raw); err == nil {
			t.Errorf("normalizeOrigin(%q) = nil error, want error", raw)
		}
	}

	origin, host, err := normalizeOrigin("HTTPS://Notes.Example:8092/")
	if err != nil {
		t.Fatalf("normalizeOrigin: %v", err)
	}
	if origin != "https://notes.example:8092" || host != "notes.example" {
		t.Fatalf("origin = %q host = %q", origin, host)
	}
}
