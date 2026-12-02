package cli

import (
	"context"
	"os/exec"
	"path/filepath"
	"testing"
	"time"
)

// TestExecRunnerIntegration exercises the real binary in read-only mode. It
// skips when notesmd-cli is not installed, so the unit suite stays hermetic.
func TestExecRunnerIntegration(t *testing.T) {
	path, err := exec.LookPath("notesmd-cli")
	if err != nil {
		t.Skip("notesmd-cli not installed")
	}

	runner := NewExecRunner(path)
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()

	version, err := runner.Version(ctx)
	if err != nil {
		t.Fatalf("Version: %v", err)
	}
	if version == "" {
		t.Fatal("Version returned an empty string")
	}

	vaults, err := runner.ListVaults(ctx)
	if err != nil {
		t.Fatalf("ListVaults: %v", err)
	}
	for _, v := range vaults {
		if v.Name == "" || v.Path == "" {
			t.Fatalf("incomplete vault: %#v", v)
		}
	}

	// No default vault is a normal state; when one exists it must be absolute.
	if defaultPath, err := runner.DefaultVaultPath(ctx); err == nil && !filepath.IsAbs(defaultPath) {
		t.Fatalf("default vault path %q is not absolute", defaultPath)
	}
}
