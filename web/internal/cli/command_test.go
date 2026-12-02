package cli

import (
	"reflect"
	"testing"
)

func TestBuildSearchArgs(t *testing.T) {
	got := buildSearchArgs("notes", "needle", 2, 50)
	want := []string{
		"search-content",
		"--vault", "notes",
		"--no-interactive",
		"--format", "json",
		"--page", "2",
		"--page-size", "50",
		"--", "needle",
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("args = %#v, want %#v", got, want)
	}
}

func TestBuildSearchArgsProtectsDashQuery(t *testing.T) {
	got := buildSearchArgs("notes", "-foo", 1, 25)
	want := []string{
		"search-content",
		"--vault", "notes",
		"--no-interactive",
		"--format", "json",
		"--page", "1",
		"--page-size", "25",
		"--", "-foo",
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("args = %#v, want %#v", got, want)
	}
}

func TestBuildCreateArgs(t *testing.T) {
	cases := []struct {
		mode string
		want []string
	}{
		{"", []string{"create", "--vault", "notes", "--content", "hello", "--", "Folder/Note"}},
		{ModeError, []string{"create", "--vault", "notes", "--content", "hello", "--", "Folder/Note"}},
		{ModeAppend, []string{"create", "--vault", "notes", "--content", "hello", "--append", "--", "Folder/Note"}},
		{ModeOverwrite, []string{"create", "--vault", "notes", "--content", "hello", "--overwrite", "--", "Folder/Note"}},
	}
	for _, tc := range cases {
		got, err := buildCreateArgs("notes", "Folder/Note", "hello", tc.mode)
		if err != nil {
			t.Fatalf("mode %q: %v", tc.mode, err)
		}
		if !reflect.DeepEqual(got, tc.want) {
			t.Errorf("mode %q args = %#v, want %#v", tc.mode, got, tc.want)
		}
	}

	if _, err := buildCreateArgs("notes", "x", "", "bogus"); err == nil {
		t.Fatal("invalid mode accepted")
	}
}

func TestBuildDailyArgsAndEnv(t *testing.T) {
	got := buildDailyArgs("notes", "log line")
	want := []string{"daily", "--vault", "notes", "--editor", "--content", "log line"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("args = %#v, want %#v", got, want)
	}
	if env := dailyEnv(); !reflect.DeepEqual(env, []string{"EDITOR=/bin/true"}) {
		t.Fatalf("env = %#v", env)
	}
}

func TestNormalizeSearch(t *testing.T) {
	cases := []struct{ page, size, wantPage, wantSize int }{
		{0, 0, 1, 25},
		{2, 10, 2, 10},
		{5, 500, 5, 100},
		{-1, -5, 1, 25},
	}
	for _, tc := range cases {
		page, size := normalizeSearch(tc.page, tc.size)
		if page != tc.wantPage || size != tc.wantSize {
			t.Errorf("normalizeSearch(%d,%d) = %d,%d; want %d,%d", tc.page, tc.size, page, size, tc.wantPage, tc.wantSize)
		}
	}
}

func TestParseVaults(t *testing.T) {
	vaults, err := parseVaults([]byte(`[{"name":"notes","path":"/home/u/notes"},{"name":"work","path":"/home/u/work"}]`))
	if err != nil {
		t.Fatalf("parseVaults: %v", err)
	}
	if len(vaults) != 2 || vaults[0].Name != "notes" || vaults[1].Path != "/home/u/work" {
		t.Fatalf("unexpected vaults: %#v", vaults)
	}

	empty, err := parseVaults([]byte("No vaults registered. Use add-vault to register one.\n"))
	if err != nil || len(empty) != 0 {
		t.Fatalf("empty registry: %#v, %v", empty, err)
	}

	if _, err := parseVaults([]byte(`[{"name":"a","path":"/a"},{"name":"a","path":"/b"}]`)); err == nil {
		t.Fatal("duplicate vault names accepted")
	}
	if _, err := parseVaults([]byte(`not json`)); err == nil {
		t.Fatal("invalid json accepted")
	}
	if _, err := parseVaults([]byte(`[{"name":"","path":"/a"}]`)); err == nil {
		t.Fatal("empty vault name accepted")
	}
}

func TestParseSearchPage(t *testing.T) {
	raw := []byte(`{"page":2,"page_size":5,"total_results":9,"returned_results":5,"has_more":true,"results":[{"file":"A.md","line":4,"content":"needle","match_type":"content"}]}`)
	page, err := parseSearchPage(raw)
	if err != nil {
		t.Fatalf("parseSearchPage: %v", err)
	}
	if page.Page != 2 || page.PageSize != 5 || page.TotalResults != 9 || !page.HasMore {
		t.Fatalf("unexpected page: %#v", page)
	}
	if len(page.Results) != 1 || page.Results[0].MatchType != "content" || page.Results[0].Line != 4 {
		t.Fatalf("unexpected results: %#v", page.Results)
	}

	empty, err := parseSearchPage([]byte(`{"page":1,"page_size":25,"total_results":0,"has_more":false,"results":null}`))
	if err != nil || empty.Results == nil || len(empty.Results) != 0 {
		t.Fatalf("null results must map to empty slice: %#v, %v", empty, err)
	}
	if _, err := parseSearchPage([]byte(`oops`)); err == nil {
		t.Fatal("invalid json accepted")
	}
}

func TestParseVersion(t *testing.T) {
	for raw, want := range map[string]string{
		"notesmd-cli version v0.3.9\n": "v0.3.9",
		"v1.2.3":                       "v1.2.3",
	} {
		got, err := parseVersion([]byte(raw))
		if err != nil || got != want {
			t.Errorf("parseVersion(%q) = %q, %v; want %q", raw, got, err, want)
		}
	}
	for _, raw := range []string{"", "notesmd-cli\n", "No default vault set."} {
		if _, err := parseVersion([]byte(raw)); err == nil {
			t.Errorf("parseVersion(%q) accepted", raw)
		}
	}
}

func TestParseDefaultPath(t *testing.T) {
	got, err := parseDefaultPath([]byte("/home/u/notes\n"))
	if err != nil || got != "/home/u/notes" {
		t.Fatalf("parseDefaultPath = %q, %v", got, err)
	}
	for _, raw := range []string{"", "No default vault set. Use set-default-vault to set one.\n", "relative/path"} {
		if _, err := parseDefaultPath([]byte(raw)); err == nil {
			t.Errorf("parseDefaultPath(%q) accepted", raw)
		}
	}
}
