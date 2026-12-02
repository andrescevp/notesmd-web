package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"testing/fstest"

	"github.com/andrescevp/notesmd-web/web/internal/cli"
	"github.com/andrescevp/notesmd-web/web/internal/vault"
)

type testRegistry struct {
	vaults []cli.Vault
	err    error
}

func (r testRegistry) ListVaults(context.Context) ([]cli.Vault, error) {
	if r.err != nil {
		return nil, r.err
	}
	return r.vaults, nil
}

type searchCall struct {
	Vault    string
	Query    string
	Page     int
	PageSize int
}

type createCall struct {
	Vault   string
	Name    string
	Content string
	Mode    string
}

type dailyCall struct {
	Vault   string
	Content string
}

type fakeRunner struct {
	version     string
	versionErr  error
	vaults      []cli.Vault
	vaultsErr   error
	defaultPath string
	defaultErr  error
	searchPage  cli.SearchPage
	searchErr   error
	createErr   error
	dailyErr    error

	listCalls   int
	searchCalls []searchCall
	createCalls []createCall
	dailyCalls  []dailyCall
}

func (f *fakeRunner) Version(context.Context) (string, error) {
	return f.version, f.versionErr
}

func (f *fakeRunner) ListVaults(context.Context) ([]cli.Vault, error) {
	f.listCalls++
	return f.vaults, f.vaultsErr
}

func (f *fakeRunner) DefaultVaultPath(context.Context) (string, error) {
	return f.defaultPath, f.defaultErr
}

func (f *fakeRunner) SearchContent(_ context.Context, name, query string, page, pageSize int) (cli.SearchPage, error) {
	f.searchCalls = append(f.searchCalls, searchCall{Vault: name, Query: query, Page: page, PageSize: pageSize})
	return f.searchPage, f.searchErr
}

func (f *fakeRunner) Create(_ context.Context, name, note, content, mode string) error {
	f.createCalls = append(f.createCalls, createCall{Vault: name, Name: note, Content: content, Mode: mode})
	return f.createErr
}

func (f *fakeRunner) Daily(_ context.Context, name, content string) error {
	f.dailyCalls = append(f.dailyCalls, dailyCall{Vault: name, Content: content})
	return f.dailyErr
}

func fixtureVaults() []cli.Vault {
	return []cli.Vault{{Name: "fixture", Path: filepath.Join("..", "..", "testdata", "vault")}}
}

func cliVaultsFixture() []cli.Vault {
	return []cli.Vault{
		{Name: "notes", Path: "/home/user/notes"},
		{Name: "work", Path: "/home/user/work"},
	}
}

func testDist() fs.FS {
	return fstest.MapFS{
		"ui/dist/index.html": &fstest.MapFile{Data: []byte("<!doctype html><html><body>app</body></html>")},
		"ui/dist/assets/app.js": &fstest.MapFile{
			Data: []byte("console.log('app');"),
		},
	}
}

type optionsMutator func(*Options)

func newTestServer(t *testing.T, runner cli.Runner, mutate optionsMutator) http.Handler {
	t.Helper()
	opts := Options{
		Version:      "test-1",
		CLIPath:      "notesmd-cli",
		BindHost:     "127.0.0.1",
		CLI:          runner,
		Vaults:       vault.New(testRegistry{vaults: fixtureVaults()}),
		Dist:         testDist(),
		WriteEnabled: false,
	}
	if mutate != nil {
		mutate(&opts)
	}
	handler, err := New(opts)
	if err != nil {
		t.Fatalf("New: %v", err)
	}
	return handler
}

func newFixtureServer(t *testing.T, runner *fakeRunner) http.Handler {
	t.Helper()
	return newTestServer(t, runner, nil)
}

func newServerForRoot(t *testing.T, runner *fakeRunner, root string, mutate optionsMutator) http.Handler {
	t.Helper()
	return newTestServer(t, runner, func(o *Options) {
		o.Vaults = vault.New(testRegistry{vaults: []cli.Vault{{Name: "fixture", Path: root}}})
		if mutate != nil {
			mutate(o)
		}
	})
}

func performRequest(t *testing.T, handler http.Handler, req *http.Request) *httptest.ResponseRecorder {
	t.Helper()
	if req.Host == "" || req.Host == "example.com" {
		req.Host = "127.0.0.1:8787"
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func doRequest(t *testing.T, handler http.Handler, method, target string, body io.Reader) *httptest.ResponseRecorder {
	t.Helper()
	return performRequest(t, handler, httptest.NewRequest(method, target, body))
}

func doJSONRequest(t *testing.T, handler http.Handler, method, target, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, target, bytes.NewBufferString(body))
	req.Host = "127.0.0.1:8787"
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-NotesMD-Web", "1")
	return performRequest(t, handler, req)
}

func decodeBody[T any](t *testing.T, rec *httptest.ResponseRecorder) T {
	t.Helper()
	var value T
	if err := json.Unmarshal(rec.Body.Bytes(), &value); err != nil {
		t.Fatalf("decode response %q: %v", rec.Body.String(), err)
	}
	return value
}

func assertErrorCode(t *testing.T, rec *httptest.ResponseRecorder, status int, code string) {
	t.Helper()
	if rec.Code != status {
		t.Fatalf("status = %d, want %d (body %s)", rec.Code, status, rec.Body.String())
	}
	env := decodeBody[errorEnvelope](t, rec)
	if env.Error.Code != code {
		t.Fatalf("error code = %q, want %q (body %s)", env.Error.Code, code, rec.Body.String())
	}
	if env.Error.Message == "" {
		t.Fatal("error message is empty")
	}
}
