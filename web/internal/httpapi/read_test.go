package httpapi

import (
	"errors"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/andrescevp/notesmd-web/web/internal/cli"
	"github.com/andrescevp/notesmd-web/web/internal/vault"
)

func TestTreeRoot(t *testing.T) {
	runner := &fakeRunner{}
	rec := doRequest(t, newFixtureServer(t, runner), "GET", "/api/vaults/fixture/tree", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	body := decodeBody[treeResponse](t, rec)
	if body.Vault != "fixture" || body.Path != "" || body.Truncated {
		t.Fatalf("unexpected envelope: %+v", body)
	}
	names := make([]string, 0, len(body.Entries))
	for _, entry := range body.Entries {
		names = append(names, entry.Name)
	}
	want := []string{"Projects", "Templates", "Inbox.md"}
	if strings.Join(names, ",") != strings.Join(want, ",") {
		t.Fatalf("entries = %v, want %v", names, want)
	}
	note := body.Entries[len(body.Entries)-1]
	if note.Type != "note" || note.Size == nil || *note.Size <= 0 || note.Modified == nil {
		t.Fatalf("note entry lacks metadata: %+v", note)
	}
	if _, err := time.Parse(time.RFC3339, *note.Modified); err != nil {
		t.Fatalf("modified %q is not RFC3339: %v", *note.Modified, err)
	}
	if !strings.HasSuffix(*note.Modified, "Z") {
		t.Fatalf("modified %q is not UTC", *note.Modified)
	}
}

func TestTreeNested(t *testing.T) {
	rec := doRequest(t, newFixtureServer(t, &fakeRunner{}), "GET", "/api/vaults/fixture/tree?path=Projects", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	body := decodeBody[treeResponse](t, rec)
	if len(body.Entries) != 2 || body.Entries[0].Path != "Projects/Alpha.md" {
		t.Fatalf("unexpected entries: %+v", body.Entries)
	}
}

func TestTreeErrors(t *testing.T) {
	handler := newFixtureServer(t, &fakeRunner{})
	assertErrorCode(t, doRequest(t, handler, "GET", "/api/vaults/fixture/tree?path=..%2F..%2Fetc", nil), http.StatusBadRequest, "invalid_path")
	assertErrorCode(t, doRequest(t, handler, "GET", "/api/vaults/fixture/tree?path=missing", nil), http.StatusNotFound, "not_found")
	assertErrorCode(t, doRequest(t, handler, "GET", "/api/vaults/unknown/tree", nil), http.StatusNotFound, "not_found")
}

func TestNote(t *testing.T) {
	rec := doRequest(t, newFixtureServer(t, &fakeRunner{}), "GET", "/api/vaults/fixture/note?path=Projects/Alpha.md", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	body := decodeBody[noteResponse](t, rec)
	if body.Vault != "fixture" || body.Path != "Projects/Alpha.md" || body.Name != "Alpha.md" {
		t.Fatalf("unexpected note: %+v", body)
	}
	if !strings.Contains(body.Content, "unique needle") || body.Size != int64(len(body.Content)) {
		t.Fatalf("unexpected content/size: %d", body.Size)
	}
	if !strings.HasSuffix(body.Modified, "Z") {
		t.Fatalf("modified = %q", body.Modified)
	}
}

func TestNoteErrors(t *testing.T) {
	handler := newFixtureServer(t, &fakeRunner{})
	assertErrorCode(t, doRequest(t, handler, "GET", "/api/vaults/fixture/note?path=..%2F..%2Fsecret.md", nil), http.StatusBadRequest, "invalid_path")
	assertErrorCode(t, doRequest(t, handler, "GET", "/api/vaults/fixture/note?path=Inbox.txt", nil), http.StatusBadRequest, "invalid_path")
	assertErrorCode(t, doRequest(t, handler, "GET", "/api/vaults/fixture/note?path=missing.md", nil), http.StatusNotFound, "not_found")
	assertErrorCode(t, doRequest(t, handler, "GET", "/api/vaults/fixture/note", nil), http.StatusBadRequest, "invalid_path")
}

func TestNoteTooLarge(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "Big.md"), make([]byte, vault.MaxNoteBytes+1), 0o600); err != nil {
		t.Fatal(err)
	}
	handler := newServerForRoot(t, &fakeRunner{}, root, nil)
	rec := doRequest(t, handler, "GET", "/api/vaults/fixture/note?path=Big.md", nil)
	assertErrorCode(t, rec, http.StatusRequestEntityTooLarge, "too_large")
}

func TestSearch(t *testing.T) {
	runner := &fakeRunner{searchPage: cli.SearchPage{
		Page: 2, PageSize: 5, TotalResults: 9, HasMore: true,
		Results: []cli.SearchMatch{{File: "Projects/Alpha.md", Line: 4, Content: "needle", MatchType: "content"}},
	}}
	rec := doRequest(t, newFixtureServer(t, runner), "GET", "/api/vaults/fixture/search?q=needle&page=2&pageSize=5", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	body := decodeBody[searchResponse](t, rec)
	if body.Query != "needle" || body.Page != 2 || body.PageSize != 5 || body.Total != 9 || !body.HasMore {
		t.Fatalf("unexpected body: %+v", body)
	}
	if len(body.Results) != 1 || body.Results[0].MatchType != "content" {
		t.Fatalf("unexpected results: %+v", body.Results)
	}
	if len(runner.searchCalls) != 1 {
		t.Fatalf("search calls = %d, want 1", len(runner.searchCalls))
	}
	call := runner.searchCalls[0]
	if call.Vault != "fixture" || call.Query != "needle" || call.Page != 2 || call.PageSize != 5 {
		t.Fatalf("unexpected CLI call: %+v", call)
	}
}

func TestSearchDefaultsAndCap(t *testing.T) {
	runner := &fakeRunner{searchPage: cli.SearchPage{Results: []cli.SearchMatch{}}}
	handler := newFixtureServer(t, runner)
	doRequest(t, handler, "GET", "/api/vaults/fixture/search?q=term", nil)
	doRequest(t, handler, "GET", "/api/vaults/fixture/search?q=term&pageSize=500", nil)
	if len(runner.searchCalls) != 2 {
		t.Fatalf("search calls = %d, want 2", len(runner.searchCalls))
	}
	if runner.searchCalls[0].Page != 1 || runner.searchCalls[0].PageSize != 25 {
		t.Fatalf("defaults = %+v", runner.searchCalls[0])
	}
	if runner.searchCalls[1].PageSize != 100 {
		t.Fatalf("capped page size = %d, want 100", runner.searchCalls[1].PageSize)
	}
}

func TestSearchErrors(t *testing.T) {
	handler := newFixtureServer(t, &fakeRunner{})
	for _, target := range []string{
		"/api/vaults/fixture/search?q=",
		"/api/vaults/fixture/search?q=%20%20",
		"/api/vaults/fixture/search?q=term&page=0",
		"/api/vaults/fixture/search?q=term&page=abc",
		"/api/vaults/fixture/search?q=term&pageSize=0",
		"/api/vaults/fixture/search?q=term&pageSize=-1",
	} {
		assertErrorCode(t, doRequest(t, handler, "GET", target, nil), http.StatusBadRequest, "invalid_query")
	}
	assertErrorCode(t, doRequest(t, handler, "GET", "/api/vaults/nope/search?q=term", nil), http.StatusNotFound, "not_found")
}

func TestTreeRegistryError(t *testing.T) {
	handler := newTestServer(t, &fakeRunner{}, func(o *Options) {
		o.Vaults = vault.New(testRegistry{err: errors.New("registry down")})
	})
	assertErrorCode(t, doRequest(t, handler, "GET", "/api/vaults/fixture/tree", nil), http.StatusInternalServerError, "cli_error")
}

func TestSearchDashQuery(t *testing.T) {
	runner := &fakeRunner{searchPage: cli.SearchPage{Results: []cli.SearchMatch{}}}
	rec := doRequest(t, newFixtureServer(t, runner), "GET", "/api/vaults/fixture/search?q=-foo", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	if len(runner.searchCalls) != 1 || runner.searchCalls[0].Query != "-foo" {
		t.Fatalf("unexpected CLI calls: %+v", runner.searchCalls)
	}
}

func TestSearchCLIError(t *testing.T) {
	runner := &fakeRunner{searchErr: errors.New("boom")}
	rec := doRequest(t, newFixtureServer(t, runner), "GET", "/api/vaults/fixture/search?q=term", nil)
	assertErrorCode(t, rec, http.StatusInternalServerError, "cli_error")
}

func TestSearchEmptyResultsAreAnArray(t *testing.T) {
	runner := &fakeRunner{searchPage: cli.SearchPage{Results: nil}}
	rec := doRequest(t, newFixtureServer(t, runner), "GET", "/api/vaults/fixture/search?q=term", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d", rec.Code)
	}
	body := decodeBody[searchResponse](t, rec)
	if body.Results == nil {
		t.Fatal("results must be [] not null")
	}
}

func TestTreeSortingStableInAPI(t *testing.T) {
	body := decodeBody[treeResponse](t, doRequest(t, newFixtureServer(t, &fakeRunner{}), "GET", "/api/vaults/fixture/tree", nil))
	types := make([]string, 0, len(body.Entries))
	for _, entry := range body.Entries {
		types = append(types, entry.Type+"="+entry.Name)
	}
	if types[0] != "dir=Projects" || types[len(types)-1] != "note=Inbox.md" {
		t.Fatalf("unexpected order: %v", types)
	}
}
