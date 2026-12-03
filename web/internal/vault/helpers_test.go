package vault

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/andrescevp/notesmd-web/web/internal/cli"
)

// mustWriteFile writes rel under root, creating parent directories.
func mustWriteFile(t *testing.T, root, rel, content string) string {
	t.Helper()
	full := filepath.Join(root, filepath.FromSlash(rel))
	if err := os.MkdirAll(filepath.Dir(full), 0o700); err != nil {
		t.Fatalf("mkdir for %q: %v", rel, err)
	}
	if err := os.WriteFile(full, []byte(content), 0o600); err != nil {
		t.Fatalf("write %q: %v", rel, err)
	}
	return full
}

// newRootService builds a vault service over an arbitrary root directory.
func newRootService(root string) *Service {
	return New(fakeRegistry{vaults: []cli.Vault{{Name: "v", Path: root}}})
}
