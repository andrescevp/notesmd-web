package httpapi

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestHealth(t *testing.T) {
	runner := &fakeRunner{version: "v0.3.9"}
	rec := doRequest(t, newFixtureServer(t, runner), "GET", "/api/health", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	body := decodeBody[healthResponse](t, rec)
	if body.Status != "ok" || body.Version != "test-1" || body.WriteEnabled {
		t.Fatalf("unexpected health: %+v", body)
	}
	if body.CLI.Path != "notesmd-cli" || body.CLI.Version != "v0.3.9" {
		t.Fatalf("unexpected cli info: %+v", body.CLI)
	}
}

func TestHealthCLIVersionIsBestEffort(t *testing.T) {
	runner := &fakeRunner{versionErr: errors.New("missing binary")}
	rec := doRequest(t, newFixtureServer(t, runner), "GET", "/api/health", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	body := decodeBody[healthResponse](t, rec)
	if body.CLI.Version != "" {
		t.Fatalf("CLI version = %q, want empty", body.CLI.Version)
	}
}

func TestVaults(t *testing.T) {
	runner := &fakeRunner{
		vaults:      cliVaultsFixture(),
		defaultPath: "/home/user/work",
	}
	rec := doRequest(t, newFixtureServer(t, runner), "GET", "/api/vaults", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	body := decodeBody[vaultsResponse](t, rec)
	if len(body.Vaults) != 2 || body.Default != "work" {
		t.Fatalf("unexpected body: %+v", body)
	}
	if body.Vaults[0].IsDefault || !body.Vaults[1].IsDefault {
		t.Fatalf("default flags: %+v", body.Vaults)
	}
}

func TestVaultsDefaultIsBestEffort(t *testing.T) {
	runner := &fakeRunner{
		vaults:     cliVaultsFixture(),
		defaultErr: errors.New("no default vault set"),
	}
	rec := doRequest(t, newFixtureServer(t, runner), "GET", "/api/vaults", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	if body := decodeBody[vaultsResponse](t, rec); body.Default != "" {
		t.Fatalf("Default = %q, want empty", body.Default)
	}
}

func TestVaultsCLIError(t *testing.T) {
	runner := &fakeRunner{vaultsErr: errors.New("registry broken")}
	rec := doRequest(t, newFixtureServer(t, runner), "GET", "/api/vaults", nil)
	assertErrorCode(t, rec, http.StatusInternalServerError, "cli_error")
}

func TestHostGuard(t *testing.T) {
	runner := &fakeRunner{version: "v1"}
	handler := newFixtureServer(t, runner)

	rec := performRequest(t, handler, httptest.NewRequest("GET", "/api/health", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("loopback host status = %d", rec.Code)
	}

	for _, host := range []string{"localhost:8787", "[::1]:8787"} {
		req := httptest.NewRequest("GET", "/api/health", nil)
		req.Host = host
		if rec := performRequest(t, handler, req); rec.Code != http.StatusOK {
			t.Errorf("host %q status = %d", host, rec.Code)
		}
	}

	req := httptest.NewRequest("GET", "/api/health", nil)
	req.Host = "evil.example:8787"
	assertErrorCode(t, performRequest(t, handler, req), http.StatusForbidden, "blocked_host")

	custom := newTestServer(t, runner, func(o *Options) { o.BindHost = "192.168.1.10" })
	req = httptest.NewRequest("GET", "/api/health", nil)
	req.Host = "192.168.1.10:8787"
	if rec := performRequest(t, custom, req); rec.Code != http.StatusOK {
		t.Fatalf("configured host status = %d", rec.Code)
	}
}

func TestSecurityHeaders(t *testing.T) {
	handler := newFixtureServer(t, &fakeRunner{version: "v1"})
	rec := doRequest(t, handler, "GET", "/api/health", nil)
	want := map[string]string{
		"X-Content-Type-Options": "nosniff",
		"X-Frame-Options":        "DENY",
		"Referrer-Policy":        "no-referrer",
		"Content-Type":           "application/json; charset=utf-8",
	}
	for header, value := range want {
		if got := rec.Header().Get(header); got != value {
			t.Errorf("%s = %q, want %q", header, got, value)
		}
	}
}

func TestUnknownAPIPathIsJSON404(t *testing.T) {
	rec := doRequest(t, newFixtureServer(t, &fakeRunner{}), "GET", "/api/nope", nil)
	assertErrorCode(t, rec, http.StatusNotFound, "not_found")
}

func TestRecoverPanics(t *testing.T) {
	rec := httptest.NewRecorder()
	recoverPanics(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("boom")
	})).ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("status = %d, want 500", rec.Code)
	}
}
