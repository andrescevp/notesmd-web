package httpapi

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

func TestSPAIndexAndFallback(t *testing.T) {
	handler := newFixtureServer(t, &fakeRunner{})
	for _, target := range []string{"/", "/vaults/fixture/some/route"} {
		rec := doRequest(t, handler, "GET", target, nil)
		if rec.Code != http.StatusOK {
			t.Fatalf("%s status = %d", target, rec.Code)
		}
		if !strings.Contains(rec.Body.String(), "app") {
			t.Fatalf("%s body = %q", target, rec.Body.String())
		}
		if got := rec.Header().Get("Content-Type"); !strings.HasPrefix(got, "text/html") {
			t.Errorf("%s content type = %q", target, got)
		}
		if got := rec.Header().Get("Cache-Control"); got != "no-cache" {
			t.Errorf("%s cache control = %q", target, got)
		}
	}
}

func TestSPAAsset(t *testing.T) {
	rec := doRequest(t, newFixtureServer(t, &fakeRunner{}), "GET", "/assets/app.js", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), "console.log") {
		t.Fatalf("body = %q", rec.Body.String())
	}
	if got := rec.Header().Get("Content-Type"); !strings.Contains(got, "javascript") {
		t.Fatalf("content type = %q", got)
	}
	if got := rec.Header().Get("Cache-Control"); got != "public, max-age=31536000, immutable" {
		t.Fatalf("cache control = %q", got)
	}
}

func TestSPAHeadAndMethod(t *testing.T) {
	handler := newFixtureServer(t, &fakeRunner{})
	rec := doRequest(t, handler, "HEAD", "/", nil)
	if rec.Code != http.StatusOK || rec.Body.Len() != 0 {
		t.Fatalf("HEAD status = %d body = %q", rec.Code, rec.Body.String())
	}

	rec = doRequest(t, handler, "POST", "/", nil)
	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("POST status = %d, want 405", rec.Code)
	}
	if allow := rec.Header().Get("Allow"); allow != "GET, HEAD" {
		t.Fatalf("Allow = %q", allow)
	}
}

func TestSPAMissingBundle(t *testing.T) {
	for name, dist := range map[string]fstest.MapFS{
		"empty dist": {},
		"no index":   {"ui/dist/assets/app.js": &fstest.MapFile{Data: []byte("x")}},
	} {
		handler := newTestServer(t, &fakeRunner{}, func(o *Options) { o.Dist = dist })
		rec := doRequest(t, handler, "GET", "/", nil)
		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("%s status = %d, want 503", name, rec.Code)
		}
		if !strings.Contains(rec.Body.String(), "UI bundle") {
			t.Fatalf("%s body = %q", name, rec.Body.String())
		}
		if got := rec.Header().Get("Content-Type"); !strings.HasPrefix(got, "text/html") {
			t.Fatalf("%s content type = %q", name, got)
		}
	}
}

func TestSPANilDist(t *testing.T) {
	handler := newTestServer(t, &fakeRunner{}, func(o *Options) { o.Dist = nil })
	rec := doRequest(t, handler, "GET", "/", nil)
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want 503", rec.Code)
	}
}

func TestSPARejectsTraversal(t *testing.T) {
	rec := doRequest(t, newFixtureServer(t, &fakeRunner{}), "GET", "/../index.html", nil)
	switch rec.Code {
	case http.StatusOK, http.StatusMovedPermanently, http.StatusTemporaryRedirect:
	default:
		t.Fatalf("status = %d, want 200 or a redirect", rec.Code)
	}
	if location := rec.Header().Get("Location"); strings.Contains(location, "..") {
		t.Fatalf("redirect location escapes: %q", location)
	}
}

func TestNewRequiresDependencies(t *testing.T) {
	if _, err := New(Options{}); err == nil {
		t.Fatal("New accepted a nil CLI runner")
	}
	if _, err := New(Options{CLI: &fakeRunner{}}); err == nil {
		t.Fatal("New accepted a nil vault service")
	}
}

func TestSecurityHeadersOnSPA(t *testing.T) {
	rec := doRequest(t, newFixtureServer(t, &fakeRunner{}), "GET", "/", nil)
	if got := rec.Header().Get("X-Frame-Options"); got != "DENY" {
		t.Fatalf("X-Frame-Options = %q", got)
	}
	if got := rec.Header().Get("X-Content-Type-Options"); got != "nosniff" {
		t.Fatalf("X-Content-Type-Options = %q", got)
	}
}

func TestSPAUnknownMethodOnAsset(t *testing.T) {
	req := httptest.NewRequest("DELETE", "/assets/app.js", nil)
	req.Host = "127.0.0.1:8787"
	rec := performRequest(t, newFixtureServer(t, &fakeRunner{}), req)
	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("status = %d, want 405", rec.Code)
	}
}
