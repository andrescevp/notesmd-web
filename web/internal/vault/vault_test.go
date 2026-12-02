package vault

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"

	"github.com/andrescevp/notesmd-web/web/internal/cli"
)

type fakeRegistry struct {
	vaults []cli.Vault
	err    error
}

func (f fakeRegistry) ListVaults(context.Context) ([]cli.Vault, error) {
	if f.err != nil {
		return nil, f.err
	}
	return f.vaults, nil
}

func fixtureRoot(t *testing.T) string {
	t.Helper()
	root := filepath.Join("..", "..", "testdata", "vault")
	info, err := os.Stat(root)
	if err != nil || !info.IsDir() {
		t.Fatalf("fixture vault missing at %s: %v", root, err)
	}
	return root
}

func newFixtureService(t *testing.T) *Service {
	t.Helper()
	return New(fakeRegistry{vaults: []cli.Vault{{Name: "fixture", Path: fixtureRoot(t)}}})
}

func TestResolve(t *testing.T) {
	root := fixtureRoot(t)
	svc := newFixtureService(t)

	v, err := svc.Resolve(context.Background(), "fixture")
	if err != nil {
		t.Fatalf("Resolve: %v", err)
	}
	absRoot, err := filepath.Abs(root)
	if err != nil {
		t.Fatal(err)
	}
	resolved, err := filepath.EvalSymlinks(absRoot)
	if err != nil {
		t.Fatal(err)
	}
	if v.Root != resolved {
		t.Fatalf("Root = %q, want %q", v.Root, resolved)
	}

	if _, err := svc.Resolve(context.Background(), "FIXTURE"); !errors.Is(err, ErrVaultNotFound) {
		t.Fatalf("case-insensitive match error = %v, want ErrVaultNotFound", err)
	}
	if _, err := svc.Resolve(context.Background(), ""); !errors.Is(err, ErrVaultNotFound) {
		t.Fatalf("empty name error = %v, want ErrVaultNotFound", err)
	}
	if _, err := svc.Resolve(context.Background(), "nope"); !errors.Is(err, ErrVaultNotFound) {
		t.Fatalf("unknown vault error = %v, want ErrVaultNotFound", err)
	}
	if _, err := New(fakeRegistry{err: errors.New("boom")}).Resolve(context.Background(), "fixture"); !errors.Is(err, ErrRegistry) {
		t.Fatalf("registry error = %v, want ErrRegistry", err)
	}
}

func TestResolveSymlinkedRoot(t *testing.T) {
	realDir := t.TempDir()
	alias := filepath.Join(t.TempDir(), "alias")
	if err := os.Symlink(realDir, alias); err != nil {
		t.Skipf("symlink unsupported: %v", err)
	}
	svc := New(fakeRegistry{vaults: []cli.Vault{{Name: "alias", Path: alias}}})
	v, err := svc.Resolve(context.Background(), "alias")
	if err != nil {
		t.Fatalf("Resolve: %v", err)
	}
	if v.Root != realDir {
		t.Fatalf("Root = %q, want resolved %q", v.Root, realDir)
	}
}

func TestResolveMissingRoot(t *testing.T) {
	svc := New(fakeRegistry{vaults: []cli.Vault{{Name: "gone", Path: filepath.Join(t.TempDir(), "missing")}}})
	if _, err := svc.Resolve(context.Background(), "gone"); err == nil {
		t.Fatal("missing vault root accepted")
	}
}
