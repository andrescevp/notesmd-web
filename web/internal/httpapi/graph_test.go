package httpapi

import (
	"errors"
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/andrescevp/notesmd-web/web/internal/vault"
)

func TestGraph(t *testing.T) {
	rec := doRequest(t, newFixtureServer(t, &fakeRunner{}), "GET", "/api/vaults/fixture/graph", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	body := decodeBody[graphResponse](t, rec)
	if body.Vault != "fixture" || body.Truncated {
		t.Fatalf("unexpected envelope: %+v", body)
	}
	var ids []string
	for _, node := range body.Nodes {
		ids = append(ids, node.ID)
		if node.Path != node.ID || node.Name == "" || node.Title == "" || node.Tags == nil || node.Size <= 0 {
			t.Errorf("incomplete node: %+v", node)
		}
		if _, err := time.Parse(time.RFC3339, node.Modified); err != nil {
			t.Errorf("node %q modified %q: %v", node.ID, node.Modified, err)
		}
	}
	want := []string{"Inbox.md", "Projects/Alpha.md", "Projects/Beta.md", "Templates/Daily.md"}
	if strings.Join(ids, ",") != strings.Join(want, ",") {
		t.Fatalf("nodes = %v, want %v", ids, want)
	}
	inbox := body.Nodes[0]
	if inbox.Title != "Inbox" || inbox.Folder != "" || strings.Join(inbox.Tags, ",") != "inbox,demo" {
		t.Fatalf("unexpected Inbox node: %+v", inbox)
	}
	if body.Nodes[1].Folder != "Projects" || body.Nodes[1].Title != "Alpha" {
		t.Fatalf("unexpected Alpha node: %+v", body.Nodes[1])
	}

	var edges []string
	for _, link := range body.Links {
		edges = append(edges, link.Type+"="+link.Source+"->"+link.Target)
	}
	wantEdges := []string{
		"wiki=Inbox.md->Projects/Alpha.md",
		"wiki=Inbox.md->Projects/Beta.md",
		"wiki=Projects/Beta.md->Inbox.md",
	}
	if strings.Join(edges, ",") != strings.Join(wantEdges, ",") {
		t.Fatalf("links = %v, want %v", edges, wantEdges)
	}
}

func TestGraphErrors(t *testing.T) {
	assertErrorCode(t, doRequest(t, newFixtureServer(t, &fakeRunner{}), "GET", "/api/vaults/nope/graph", nil), http.StatusNotFound, "not_found")

	handler := newTestServer(t, &fakeRunner{}, func(o *Options) {
		o.Vaults = vault.New(testRegistry{err: errors.New("registry down")})
	})
	assertErrorCode(t, doRequest(t, handler, "GET", "/api/vaults/fixture/graph", nil), http.StatusInternalServerError, "cli_error")
}

func TestResolve(t *testing.T) {
	handler := newFixtureServer(t, &fakeRunner{})
	cases := map[string]resolveResponse{
		"Projects/Alpha":     {Path: "Projects/Alpha.md", Name: "Alpha.md"},
		"Projects/Alpha.md":  {Path: "Projects/Alpha.md", Name: "Alpha.md"},
		"alpha":              {Path: "Projects/Alpha.md", Name: "Alpha.md"},
		"Alpha%23Acceptance": {Path: "Projects/Alpha.md", Name: "Alpha.md"},
		"Inbox":              {Path: "Inbox.md", Name: "Inbox.md"},
	}
	for name, want := range cases {
		rec := doRequest(t, handler, "GET", "/api/vaults/fixture/resolve?name="+name, nil)
		if rec.Code != http.StatusOK {
			t.Fatalf("%s status = %d: %s", name, rec.Code, rec.Body.String())
		}
		if got := decodeBody[resolveResponse](t, rec); got != want {
			t.Fatalf("%s resolved = %+v, want %+v", name, got, want)
		}
	}
}

func TestResolveErrors(t *testing.T) {
	handler := newFixtureServer(t, &fakeRunner{})
	for _, target := range []string{"/api/vaults/fixture/resolve", "/api/vaults/fixture/resolve?name=", "/api/vaults/fixture/resolve?name=%20%20"} {
		assertErrorCode(t, doRequest(t, handler, "GET", target, nil), http.StatusBadRequest, "invalid_query")
	}
	for _, target := range []string{
		"/api/vaults/fixture/resolve?name=Missing",
		"/api/vaults/fixture/resolve?name=..%2F..%2Fetc",
	} {
		assertErrorCode(t, doRequest(t, handler, "GET", target, nil), http.StatusNotFound, "not_found")
	}
	assertErrorCode(t, doRequest(t, handler, "GET", "/api/vaults/nope/resolve?name=Inbox", nil), http.StatusNotFound, "not_found")
}
