package cli

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestRunCapsOutput(t *testing.T) {
	cat, err := exec.LookPath("cat")
	if err != nil {
		t.Skip("cat not available")
	}
	big := filepath.Join(t.TempDir(), "big.txt")
	if err := os.WriteFile(big, []byte(strings.Repeat("x", 4096)), 0o600); err != nil {
		t.Fatal(err)
	}
	runner := &ExecRunner{Bin: cat, MaxOutput: 100, Timeout: 5 * time.Second}
	out, err := runner.run(context.Background(), nil, big)
	if err != nil {
		t.Fatalf("run: %v", err)
	}
	if len(out) != 100 {
		t.Fatalf("len(out) = %d, want 100", len(out))
	}
}

func TestRunTimeout(t *testing.T) {
	sleep, err := exec.LookPath("sleep")
	if err != nil {
		t.Skip("sleep not available")
	}
	runner := &ExecRunner{Bin: sleep, Timeout: 50 * time.Millisecond}
	start := time.Now()
	_, err = runner.run(context.Background(), nil, "5")
	if err == nil {
		t.Fatal("expected timeout error")
	}
	if !strings.Contains(err.Error(), "timed out") {
		t.Fatalf("error = %q, want timeout", err)
	}
	if elapsed := time.Since(start); elapsed > 2*time.Second {
		t.Fatalf("timeout took %s", elapsed)
	}
}

func TestRunAppliesEnvAndReportsStderr(t *testing.T) {
	if _, err := exec.LookPath("sh"); err != nil {
		t.Skip("sh not available")
	}
	dir := t.TempDir()
	outFile := filepath.Join(dir, "editor.txt")
	script := filepath.Join(dir, "fake-cli")
	body := "#!/bin/sh\nprintf '%s' \"$EDITOR\" > " + outFile + "\nexit 3\n"
	if err := os.WriteFile(script, []byte(body), 0o700); err != nil {
		t.Fatal(err)
	}

	runner := &ExecRunner{Bin: script, Timeout: 5 * time.Second}
	_, err := runner.run(context.Background(), dailyEnv(), "daily")
	if err == nil || !strings.Contains(err.Error(), "exit status 3") {
		t.Fatalf("error = %v, want exit status 3", err)
	}
	data, readErr := os.ReadFile(outFile)
	if readErr != nil {
		t.Fatalf("read editor env: %v", readErr)
	}
	if string(data) != "/bin/true" {
		t.Fatalf("EDITOR = %q, want /bin/true", data)
	}
}

func TestCommandErrorDoesNotLeakArgs(t *testing.T) {
	err := &CommandError{Subcommand: "create", Stderr: "boom", Err: exec.ErrNotFound}
	msg := err.Error()
	if !strings.Contains(msg, "create") || !strings.Contains(msg, "boom") {
		t.Fatalf("error message = %q", msg)
	}
	if strings.Contains(msg, "secret content") {
		t.Fatal("error message leaked arguments")
	}
}
