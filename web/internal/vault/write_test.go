package vault

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestWriteNote(t *testing.T) {
	root := t.TempDir()
	target := mustWriteFile(t, root, "Folder/Note.md", "old content\n")
	if err := os.Chmod(target, 0o640); err != nil {
		t.Fatal(err)
	}
	content := "---\ntitle: Keep\n---\n\nWindows C:\\new\\table and literal \\n stays.\n"

	note, err := newRootService(root).WriteNote(context.Background(), "v", "Folder/Note.md", content)
	if err != nil {
		t.Fatalf("WriteNote: %v", err)
	}
	if note.Vault != "v" || note.Path != "Folder/Note.md" || note.Name != "Note.md" {
		t.Fatalf("unexpected note: %+v", note)
	}
	if note.Content != content || note.Size != int64(len(content)) || note.Modified.IsZero() {
		t.Fatalf("unexpected metadata: size=%d modified=%v", note.Size, note.Modified)
	}

	data, err := os.ReadFile(target)
	if err != nil {
		t.Fatalf("read after write: %v", err)
	}
	if string(data) != content {
		t.Fatalf("content = %q, want byte-for-byte %q", data, content)
	}
	info, err := os.Stat(target)
	if err != nil {
		t.Fatal(err)
	}
	if info.Mode().Perm() != 0o640 {
		t.Fatalf("mode = %o, want 640", info.Mode().Perm())
	}

	entries, err := os.ReadDir(filepath.Join(root, "Folder"))
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 1 || entries[0].Name() != "Note.md" {
		t.Fatalf("directory contains leftovers: %v", entries)
	}
}

func TestWriteNoteErrors(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, root, "Note.md", "# note\n")
	mustWriteFile(t, root, "docs/report.pdf", "pdf")
	mustWriteFile(t, root, ".hidden.md", "# hidden\n")
	mustWriteFile(t, root, ".hidden/Inner.md", "# inner\n")
	svc := newRootService(root)

	notFound := map[string]string{
		"missing.md":    "Missing.md",
		"directory":     "docs",
		"pdf":           "docs/report.pdf",
		"dotfile":       ".hidden.md",
		"dot directory": ".hidden/Inner.md",
	}
	for label, rel := range notFound {
		if _, err := svc.WriteNote(context.Background(), "v", rel, "x"); !errors.Is(err, ErrNotFound) {
			t.Errorf("%s: error = %v, want ErrNotFound", label, err)
		}
	}
	for _, rel := range []string{"", "..", "../outside.md", "/etc/passwd.md"} {
		if _, err := svc.WriteNote(context.Background(), "v", rel, "x"); !errors.Is(err, ErrInvalidPath) {
			t.Errorf("WriteNote(%q) error = %v, want ErrInvalidPath", rel, err)
		}
	}
	if _, err := svc.WriteNote(context.Background(), "nope", "Note.md", "x"); !errors.Is(err, ErrVaultNotFound) {
		t.Fatalf("unknown vault error = %v, want ErrVaultNotFound", err)
	}
}

func TestWriteNoteRefusesSymlinks(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, root, "Note.md", "# note\n")
	outside := filepath.Join(t.TempDir(), "secret.md")
	if err := os.WriteFile(outside, []byte("secret"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, filepath.Join(root, "link.md")); err != nil {
		t.Skipf("symlink unsupported: %v", err)
	}
	outsideDir := t.TempDir()
	if err := os.WriteFile(filepath.Join(outsideDir, "secret.md"), []byte("secret"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outsideDir, filepath.Join(root, "escape")); err != nil {
		t.Fatal(err)
	}

	svc := newRootService(root)
	if _, err := svc.WriteNote(context.Background(), "v", "link.md", "x"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("symlink error = %v, want ErrNotFound", err)
	}
	if _, err := svc.WriteNote(context.Background(), "v", "escape/secret.md", "x"); !errors.Is(err, ErrInvalidPath) {
		t.Fatalf("symlinked parent error = %v, want ErrInvalidPath", err)
	}
	if data, err := os.ReadFile(outside); err != nil || string(data) != "secret" {
		t.Fatalf("symlink target changed: %q, %v", data, err)
	}
}

func TestWriteNoteCap(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, root, "Note.md", "# note\n")
	svc := newRootService(root)

	limit := strings.Repeat("a", MaxNoteBytes)
	note, err := svc.WriteNote(context.Background(), "v", "Note.md", limit)
	if err != nil {
		t.Fatalf("exact limit rejected: %v", err)
	}
	if note.Size != MaxNoteBytes {
		t.Fatalf("size = %d, want %d", note.Size, MaxNoteBytes)
	}
	if _, err := svc.WriteNote(context.Background(), "v", "Note.md", limit+"a"); !errors.Is(err, ErrTooLarge) {
		t.Fatalf("oversized error = %v, want ErrTooLarge", err)
	}
}

// TestWriteNoteLongName pins the temp-file name budget: the temporary name must
// not embed the note basename, otherwise names near NAME_MAX cannot be saved.
func TestWriteNoteLongName(t *testing.T) {
	root := t.TempDir()
	name := strings.Repeat("n", 240) + ".md"
	target := mustWriteFile(t, root, name, "old\n")

	note, err := newRootService(root).WriteNote(context.Background(), "v", name, "new\n")
	if err != nil {
		t.Fatalf("WriteNote(%d-byte name): %v", len(name), err)
	}
	if note.Name != name || note.Size != int64(len("new\n")) {
		t.Fatalf("unexpected note: %+v", note)
	}
	data, err := os.ReadFile(target)
	if err != nil || string(data) != "new\n" {
		t.Fatalf("content = %q, %v", data, err)
	}
	entries, err := os.ReadDir(root)
	if err != nil {
		t.Fatal(err)
	}
	if len(entries) != 1 || entries[0].Name() != name {
		t.Fatalf("directory contains leftovers: %v", entries)
	}
}
