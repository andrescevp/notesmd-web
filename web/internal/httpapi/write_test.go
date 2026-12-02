package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func newWriteServer(t *testing.T, runner *fakeRunner) http.Handler {
	t.Helper()
	return newTestServer(t, runner, func(o *Options) { o.WriteEnabled = true })
}

func createBody(t *testing.T, name, content, mode string) string {
	t.Helper()
	payload := map[string]string{"name": name, "content": content}
	if mode != "" {
		payload["mode"] = mode
	}
	data, err := json.Marshal(payload)
	if err != nil {
		t.Fatalf("marshal create body: %v", err)
	}
	return string(data)
}

func TestWriteDisabled(t *testing.T) {
	runner := &fakeRunner{}
	handler := newFixtureServer(t, runner)
	assertErrorCode(t, doJSONRequest(t, handler, "POST", "/api/vaults/fixture/notes", createBody(t, "Note", "x", "")), http.StatusForbidden, "writes_disabled")
	assertErrorCode(t, doJSONRequest(t, handler, "POST", "/api/vaults/fixture/daily", `{"content":"x"}`), http.StatusForbidden, "writes_disabled")
	if len(runner.createCalls) != 0 || len(runner.dailyCalls) != 0 {
		t.Fatal("CLI was called in read-only mode")
	}
}

func TestCreate(t *testing.T) {
	runner := &fakeRunner{}
	rec := doJSONRequest(t, newWriteServer(t, runner), "POST", "/api/vaults/fixture/notes", createBody(t, "Folder/Note", "# Note", ""))
	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	body := decodeBody[createResponse](t, rec)
	if !body.OK || body.Vault != "fixture" || body.Name != "Folder/Note" {
		t.Fatalf("unexpected response: %+v", body)
	}
	if len(runner.createCalls) != 1 {
		t.Fatalf("create calls = %d, want 1", len(runner.createCalls))
	}
	call := runner.createCalls[0]
	if call.Vault != "fixture" || call.Name != "Folder/Note" || call.Content != "# Note" || call.Mode != "" && call.Mode != "error" {
		t.Fatalf("unexpected CLI call: %+v", call)
	}
}

func TestCreateModes(t *testing.T) {
	for _, mode := range []string{"error", "append", "overwrite"} {
		runner := &fakeRunner{}
		rec := doJSONRequest(t, newWriteServer(t, runner), "POST", "/api/vaults/fixture/notes", createBody(t, "Note", "x", mode))
		if rec.Code != http.StatusCreated {
			t.Fatalf("mode %q status = %d: %s", mode, rec.Code, rec.Body.String())
		}
		if len(runner.createCalls) != 1 || runner.createCalls[0].Mode != mode {
			t.Fatalf("mode %q call = %+v", mode, runner.createCalls)
		}
	}

	rec := doJSONRequest(t, newWriteServer(t, &fakeRunner{}), "POST", "/api/vaults/fixture/notes", createBody(t, "Note", "x", "bogus"))
	assertErrorCode(t, rec, http.StatusBadRequest, "invalid_mode")
}

func TestCreateNameValidation(t *testing.T) {
	handler := newWriteServer(t, &fakeRunner{})
	invalid := []string{
		"", "..", "../x", "a/../b", "/abs/path", `a\b`, "Folder/", "a//b",
		"bad\x01name", strings.Repeat("a", 201),
	}
	for _, name := range invalid {
		rec := doJSONRequest(t, handler, "POST", "/api/vaults/fixture/notes", createBody(t, name, "x", ""))
		assertErrorCode(t, rec, http.StatusBadRequest, "invalid_name")
	}

	longUnicode := strings.Repeat("é", 200)
	rec := doJSONRequest(t, newWriteServer(t, &fakeRunner{}), "POST", "/api/vaults/fixture/notes", createBody(t, longUnicode, "x", ""))
	if rec.Code != http.StatusCreated {
		t.Fatalf("200-rune name status = %d: %s", rec.Code, rec.Body.String())
	}
}

func TestCreateContentCap(t *testing.T) {
	handler := newWriteServer(t, &fakeRunner{})
	rec := doJSONRequest(t, handler, "POST", "/api/vaults/fixture/notes", createBody(t, "Note", strings.Repeat("a", maxContentBytes), ""))
	if rec.Code != http.StatusCreated {
		t.Fatalf("exact cap status = %d: %s", rec.Code, rec.Body.String())
	}

	rec = doJSONRequest(t, handler, "POST", "/api/vaults/fixture/notes", createBody(t, "Note", strings.Repeat("a", maxContentBytes+1), ""))
	assertErrorCode(t, rec, http.StatusRequestEntityTooLarge, "too_large")

	rec = doJSONRequest(t, handler, "POST", "/api/vaults/fixture/notes", createBody(t, "Note", strings.Repeat("a", maxRequestBody+1), ""))
	assertErrorCode(t, rec, http.StatusRequestEntityTooLarge, "too_large")
}

func TestCreateMetadataCap(t *testing.T) {
	handler := newWriteServer(t, &fakeRunner{})
	body := createBody(t, "Note", "x", strings.Repeat("m", maxMetadataBytes))
	assertErrorCode(t, doJSONRequest(t, handler, "POST", "/api/vaults/fixture/notes", body), http.StatusBadRequest, "invalid_body")
}

func TestCreateBodyValidation(t *testing.T) {
	handler := newWriteServer(t, &fakeRunner{})
	for _, body := range []string{"", "not json", "[]", `{"name":"Note"} {}`, `{"name":"Note","content":5}`} {
		rec := doJSONRequest(t, handler, "POST", "/api/vaults/fixture/notes", body)
		assertErrorCode(t, rec, http.StatusBadRequest, "invalid_body")
	}
}

func TestCreateGuards(t *testing.T) {
	handler := newWriteServer(t, &fakeRunner{})

	req := httptest.NewRequest("POST", "/api/vaults/fixture/notes", strings.NewReader(createBody(t, "Note", "x", "")))
	req.Host = "127.0.0.1:8787"
	req.Header.Set("X-NotesMD-Web", "1")
	assertErrorCode(t, performRequest(t, handler, req), http.StatusBadRequest, "invalid_content_type")

	req = httptest.NewRequest("POST", "/api/vaults/fixture/notes", strings.NewReader(createBody(t, "Note", "x", "")))
	req.Host = "127.0.0.1:8787"
	req.Header.Set("Content-Type", "text/plain")
	req.Header.Set("X-NotesMD-Web", "1")
	assertErrorCode(t, performRequest(t, handler, req), http.StatusBadRequest, "invalid_content_type")

	req = httptest.NewRequest("POST", "/api/vaults/fixture/notes", strings.NewReader(createBody(t, "Note", "x", "")))
	req.Host = "127.0.0.1:8787"
	req.Header.Set("Content-Type", "application/json")
	assertErrorCode(t, performRequest(t, handler, req), http.StatusForbidden, "blocked_request")

	req = httptest.NewRequest("POST", "/api/vaults/fixture/notes", strings.NewReader(createBody(t, "Note", "x", "")))
	req.Host = "127.0.0.1:8787"
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-NotesMD-Web", "1")
	req.Header.Set("Origin", "https://evil.example")
	assertErrorCode(t, performRequest(t, handler, req), http.StatusForbidden, "blocked_request")
}

func TestCreateLoopbackOrigins(t *testing.T) {
	for _, origin := range []string{
		"http://localhost:5173",
		"http://127.0.0.1:4000",
		"http://[::1]:5173",
		"https://127.0.0.1:8787",
	} {
		runner := &fakeRunner{}
		req := httptest.NewRequest("POST", "/api/vaults/fixture/notes", strings.NewReader(createBody(t, "Note", "x", "")))
		req.Host = "127.0.0.1:8787"
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("X-NotesMD-Web", "1")
		req.Header.Set("Origin", origin)
		rec := performRequest(t, newWriteServer(t, runner), req)
		if rec.Code != http.StatusCreated {
			t.Fatalf("origin %q status = %d: %s", origin, rec.Code, rec.Body.String())
		}
	}

	req := httptest.NewRequest("POST", "/api/vaults/fixture/notes", strings.NewReader(createBody(t, "Note", "x", "")))
	req.Host = "127.0.0.1:8787"
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-NotesMD-Web", "1")
	req.Header.Set("Origin", "http://127.0.0.1.evil.example")
	assertErrorCode(t, performRequest(t, newWriteServer(t, &fakeRunner{}), req), http.StatusForbidden, "blocked_request")
}

func TestCreateUnknownVault(t *testing.T) {
	runner := &fakeRunner{}
	rec := doJSONRequest(t, newWriteServer(t, runner), "POST", "/api/vaults/unknown/notes", createBody(t, "Note", "x", ""))
	assertErrorCode(t, rec, http.StatusNotFound, "not_found")
	if len(runner.createCalls) != 0 {
		t.Fatal("CLI called for an unknown vault")
	}
}

func TestCreateCLIError(t *testing.T) {
	runner := &fakeRunner{createErr: errors.New("boom")}
	rec := doJSONRequest(t, newWriteServer(t, runner), "POST", "/api/vaults/fixture/notes", createBody(t, "Note", "x", ""))
	assertErrorCode(t, rec, http.StatusInternalServerError, "cli_error")
}

func TestDaily(t *testing.T) {
	runner := &fakeRunner{}
	rec := doJSONRequest(t, newWriteServer(t, runner), "POST", "/api/vaults/fixture/daily", `{"content":"log line"}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	body := decodeBody[dailyResponse](t, rec)
	if !body.OK || body.Vault != "fixture" {
		t.Fatalf("unexpected response: %+v", body)
	}
	if len(runner.dailyCalls) != 1 || runner.dailyCalls[0] != (dailyCall{Vault: "fixture", Content: "log line"}) {
		t.Fatalf("unexpected CLI calls: %+v", runner.dailyCalls)
	}
}

func TestDailyValidation(t *testing.T) {
	handler := newWriteServer(t, &fakeRunner{})
	rec := doJSONRequest(t, handler, "POST", "/api/vaults/fixture/daily", `{"content":"`+strings.Repeat("a", maxContentBytes+1)+`"}`)
	assertErrorCode(t, rec, http.StatusRequestEntityTooLarge, "too_large")
	assertErrorCode(t, doJSONRequest(t, handler, "POST", "/api/vaults/fixture/daily", `not json`), http.StatusBadRequest, "invalid_body")
	assertErrorCode(t, doJSONRequest(t, handler, "POST", "/api/vaults/unknown/daily", `{}`), http.StatusNotFound, "not_found")

	runner := &fakeRunner{dailyErr: errors.New("boom")}
	assertErrorCode(t, doJSONRequest(t, newWriteServer(t, runner), "POST", "/api/vaults/fixture/daily", `{}`), http.StatusInternalServerError, "cli_error")
}
