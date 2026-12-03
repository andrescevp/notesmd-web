package vault

import (
	"context"
	"errors"
	"strings"
	"testing"
)

func TestResolveTarget(t *testing.T) {
	svc := newFixtureService(t)
	cases := map[string]LinkTarget{
		"Projects/Alpha":             {Path: "Projects/Alpha.md", Name: "Alpha.md"},
		"Projects/Alpha.md":          {Path: "Projects/Alpha.md", Name: "Alpha.md"},
		"Alpha#Acceptance":           {Path: "Projects/Alpha.md", Name: "Alpha.md"},
		"inbox":                      {Path: "Inbox.md", Name: "Inbox.md"},
		"Templates/Daily":            {Path: "Templates/Daily.md", Name: "Daily.md"},
		"  Projects/Beta.md  ":       {Path: "Projects/Beta.md", Name: "Beta.md"},
		"Projects/Alpha#heading#two": {Path: "Projects/Alpha.md", Name: "Alpha.md"},
	}
	for name, want := range cases {
		got, err := svc.ResolveTarget(context.Background(), "fixture", name)
		if err != nil {
			t.Errorf("ResolveTarget(%q): %v", name, err)
			continue
		}
		if got != want {
			t.Errorf("ResolveTarget(%q) = %+v, want %+v", name, got, want)
		}
	}
}

func TestResolveTargetShortestBasenameWins(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, root, "Beta.md", "# beta\n")
	mustWriteFile(t, root, "archive/Beta.md", "# archived beta\n")
	mustWriteFile(t, root, "archive/2025/Beta.md", "# older beta\n")
	svc := newRootService(root)

	got, err := svc.ResolveTarget(context.Background(), "v", "Beta")
	if err != nil {
		t.Fatalf("ResolveTarget: %v", err)
	}
	if got.Path != "Beta.md" || got.Name != "Beta.md" {
		t.Fatalf("resolved = %+v, want Beta.md", got)
	}
}

func TestResolveTargetErrors(t *testing.T) {
	svc := newFixtureService(t)
	for _, name := range []string{"", "   ", "#heading"} {
		if _, err := svc.ResolveTarget(context.Background(), "fixture", name); !errors.Is(err, ErrInvalidPath) {
			t.Errorf("ResolveTarget(%q) error = %v, want ErrInvalidPath", name, err)
		}
	}
	// Parent segments and unknown names are unresolved targets: the HTTP layer
	// answers 404 for both, and the sentinel is pinned here.
	for _, name := range []string{"Missing", "Projects/Missing", "../Inbox"} {
		if _, err := svc.ResolveTarget(context.Background(), "fixture", name); !errors.Is(err, ErrNotFound) {
			t.Errorf("ResolveTarget(%q) error = %v, want ErrNotFound", name, err)
		}
	}
	if _, err := svc.ResolveTarget(context.Background(), "nope", "Inbox"); !errors.Is(err, ErrVaultNotFound) {
		t.Fatalf("unknown vault error = %v, want ErrVaultNotFound", err)
	}
}

// TestResolveTargetExactSkipsWalk uses a cancelled context as a probe: an exact
// path must resolve without walking the vault, while the basename fallback still
// walks and therefore reports the cancellation.
func TestResolveTargetExactSkipsWalk(t *testing.T) {
	svc := newFixtureService(t)
	ctx, cancel := context.WithCancel(context.Background())
	cancel()

	got, err := svc.ResolveTarget(ctx, "fixture", "Projects/Alpha")
	if err != nil {
		t.Fatalf("exact resolve: %v", err)
	}
	if got.Path != "Projects/Alpha.md" || got.Name != "Alpha.md" {
		t.Fatalf("resolved = %+v", got)
	}
	if _, err := svc.ResolveTarget(ctx, "fixture", "Alpha"); !errors.Is(err, context.Canceled) {
		t.Fatalf("basename resolve error = %v, want context.Canceled", err)
	}
}

func TestResolveTargetCaseInsensitiveBasename(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, root, "Mixed Case.md", "# mixed\n")
	svc := newRootService(root)
	got, err := svc.ResolveTarget(context.Background(), "v", "mixed case")
	if err != nil {
		t.Fatalf("ResolveTarget: %v", err)
	}
	if !strings.EqualFold(got.Path, "Mixed Case.md") {
		t.Fatalf("resolved = %+v", got)
	}
}
