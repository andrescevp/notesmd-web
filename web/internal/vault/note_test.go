package vault

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/andrescevp/notesmd-web/web/internal/cli"
)

func TestReadNote(t *testing.T) {
	svc := newFixtureService(t)
	note, err := svc.ReadNote(context.Background(), "fixture", "Projects/Alpha.md")
	if err != nil {
		t.Fatalf("ReadNote: %v", err)
	}
	if note.Name != "Alpha.md" || note.Path != "Projects/Alpha.md" || note.Vault != "fixture" {
		t.Fatalf("unexpected note: %+v", note)
	}
	if !strings.Contains(note.Content, "unique needle") || note.Size != int64(len(note.Content)) {
		t.Fatalf("unexpected content/size: size=%d len=%d", note.Size, len(note.Content))
	}
	if note.Modified.IsZero() {
		t.Fatal("missing modification time")
	}
}

func TestReadNoteErrors(t *testing.T) {
	svc := newFixtureService(t)
	cases := map[string]error{
		"missing.md":     ErrNotFound,
		"Projects":       ErrInvalidPath,
		"Inbox.txt":      ErrInvalidPath,
		"":               ErrInvalidPath,
		"../Inbox.md":    ErrInvalidPath,
		"/etc/passwd.md": ErrInvalidPath,
	}
	for rel, want := range cases {
		if _, err := svc.ReadNote(context.Background(), "fixture", rel); !errors.Is(err, want) {
			t.Errorf("ReadNote(%q) error = %v, want %v", rel, err, want)
		}
	}
}

func TestReadNoteTooLarge(t *testing.T) {
	root := t.TempDir()
	big := filepath.Join(root, "Big.md")
	if err := os.WriteFile(big, make([]byte, MaxNoteBytes+1), 0o600); err != nil {
		t.Fatal(err)
	}
	svc := New(fakeRegistry{vaults: []cli.Vault{{Name: "v", Path: root}}})
	if _, err := svc.ReadNote(context.Background(), "v", "Big.md"); !errors.Is(err, ErrTooLarge) {
		t.Fatalf("error = %v, want ErrTooLarge", err)
	}

	limit := filepath.Join(root, "Limit.md")
	if err := os.WriteFile(limit, []byte(strings.Repeat("a", MaxNoteBytes)), 0o600); err != nil {
		t.Fatal(err)
	}
	note, err := svc.ReadNote(context.Background(), "v", "Limit.md")
	if err != nil {
		t.Fatalf("exact limit rejected: %v", err)
	}
	if note.Size != MaxNoteBytes {
		t.Fatalf("Size = %d, want %d", note.Size, MaxNoteBytes)
	}
}

func TestModifiedUsesFileTime(t *testing.T) {
	root := t.TempDir()
	file := filepath.Join(root, "Note.md")
	if err := os.WriteFile(file, []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}
	stamp := time.Date(2026, 12, 2, 18, 0, 0, 0, time.UTC)
	if err := os.Chtimes(file, stamp, stamp); err != nil {
		t.Fatal(err)
	}
	svc := New(fakeRegistry{vaults: []cli.Vault{{Name: "v", Path: root}}})
	note, err := svc.ReadNote(context.Background(), "v", "Note.md")
	if err != nil {
		t.Fatal(err)
	}
	if !note.Modified.Equal(stamp) {
		t.Fatalf("Modified = %s, want %s", note.Modified, stamp)
	}
}
