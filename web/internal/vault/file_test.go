package vault

import (
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"testing"
)

func TestOpenFileStreamsRegularFile(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, root, "docs/report.pdf", "%PDF-1.4 body")
	svc := newRootService(root)

	file, err := svc.OpenFile(context.Background(), "v", "docs/report.pdf")
	if err != nil {
		t.Fatalf("OpenFile: %v", err)
	}
	defer file.Reader.Close() //nolint:errcheck // read-only close
	if file.Vault != "v" || file.Path != "docs/report.pdf" || file.Name != "report.pdf" {
		t.Fatalf("unexpected file: %+v", file)
	}
	if file.Size != int64(len("%PDF-1.4 body")) || file.Modified.IsZero() {
		t.Fatalf("size/modified = %d/%v", file.Size, file.Modified)
	}
	data, err := io.ReadAll(file.Reader)
	if err != nil {
		t.Fatalf("read: %v", err)
	}
	if string(data) != "%PDF-1.4 body" {
		t.Fatalf("content = %q", data)
	}
}

func TestOpenFileRejectsInvalidPaths(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, root, "Note.md", "# note")
	mustWriteFile(t, root, "docs/report.pdf", "pdf")
	mustWriteFile(t, root, ".secret.txt", "x")
	mustWriteFile(t, root, ".obsidian/app.json", "{}")
	svc := newRootService(root)

	cases := map[string]error{
		"":                   ErrInvalidPath,
		"../outside.txt":     ErrInvalidPath,
		"/etc/hostname":      ErrInvalidPath,
		"docs":               ErrNotFound,
		"missing.pdf":        ErrNotFound,
		".secret.txt":        ErrNotFound,
		".obsidian/app.json": ErrNotFound,
	}
	for rel, want := range cases {
		file, err := svc.OpenFile(context.Background(), "v", rel)
		if !errors.Is(err, want) {
			if file.Reader != nil {
				file.Reader.Close() //nolint:errcheck // read-only close
			}
			t.Errorf("OpenFile(%q) error = %v, want %v", rel, err, want)
		}
	}
	if _, err := svc.OpenFile(context.Background(), "nope", "Note.md"); !errors.Is(err, ErrVaultNotFound) {
		t.Fatalf("unknown vault error = %v, want ErrVaultNotFound", err)
	}
}

func TestOpenFileRefusesSymlinks(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, root, "Note.md", "# note")
	outside := filepath.Join(t.TempDir(), "secret.txt")
	if err := os.WriteFile(outside, []byte("secret"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, filepath.Join(root, "link.txt")); err != nil {
		t.Skipf("symlink unsupported: %v", err)
	}
	outsideDir := t.TempDir()
	if err := os.WriteFile(filepath.Join(outsideDir, "secret.txt"), []byte("secret"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outsideDir, filepath.Join(root, "escape")); err != nil {
		t.Fatal(err)
	}

	svc := newRootService(root)
	if _, err := svc.OpenFile(context.Background(), "v", "link.txt"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("symlink error = %v, want ErrNotFound", err)
	}
	if _, err := svc.OpenFile(context.Background(), "v", "escape/secret.txt"); !errors.Is(err, ErrInvalidPath) {
		t.Fatalf("symlinked parent error = %v, want ErrInvalidPath", err)
	}
}
