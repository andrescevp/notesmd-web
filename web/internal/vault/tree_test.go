package vault

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/andrescevp/notesmd-web/web/internal/cli"
)

func TestTreeRoot(t *testing.T) {
	svc := newFixtureService(t)
	tree, err := svc.Tree(context.Background(), "fixture", "")
	if err != nil {
		t.Fatalf("Tree: %v", err)
	}
	if tree.Truncated {
		t.Fatal("Truncated = true")
	}
	var names []string
	for _, e := range tree.Entries {
		names = append(names, e.Name)
		if e.Type == EntryDir && (e.Size != 0 || !e.Modified.IsZero()) {
			t.Errorf("dir %q carries note metadata: %+v", e.Name, e)
		}
		if e.Type == EntryNote && (e.Size <= 0 || e.Modified.IsZero()) {
			t.Errorf("note %q lacks metadata: %+v", e.Name, e)
		}
	}
	want := []string{"Projects", "Templates", "Inbox.md"}
	if strings.Join(names, ",") != strings.Join(want, ",") {
		t.Fatalf("entries = %v, want %v", names, want)
	}
	if tree.Entries[2].Path != "Inbox.md" || tree.Entries[2].Type != EntryNote {
		t.Fatalf("unexpected note entry: %+v", tree.Entries[2])
	}
}

func TestTreeNested(t *testing.T) {
	svc := newFixtureService(t)
	tree, err := svc.Tree(context.Background(), "fixture", "Projects")
	if err != nil {
		t.Fatalf("Tree: %v", err)
	}
	if len(tree.Entries) != 2 || tree.Entries[0].Path != "Projects/Alpha.md" || tree.Entries[1].Path != "Projects/Beta.md" {
		t.Fatalf("unexpected entries: %+v", tree.Entries)
	}
}

func TestTreeFileEntries(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, root, "docs/report.pdf", "%PDF-1.4")
	mustWriteFile(t, root, "docs/photo.png", "png")
	mustWriteFile(t, root, "docs/Note.md", "# note")
	mustWriteFile(t, root, "docs/.hidden.pdf", "hidden")

	svc := newRootService(root)
	tree, err := svc.Tree(context.Background(), "v", "docs")
	if err != nil {
		t.Fatalf("Tree: %v", err)
	}
	var got []string
	for _, entry := range tree.Entries {
		got = append(got, string(entry.Type)+"="+entry.Name)
	}
	want := []string{"note=Note.md", "file=photo.png", "file=report.pdf"}
	if strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("entries = %v, want %v", got, want)
	}
	for _, entry := range tree.Entries[1:] {
		if entry.Size <= 0 || entry.Modified.IsZero() {
			t.Errorf("file %q lacks metadata: %+v", entry.Name, entry)
		}
	}
}

func TestTreeErrors(t *testing.T) {
	svc := newFixtureService(t)
	if _, err := svc.Tree(context.Background(), "fixture", "missing"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("missing dir error = %v, want ErrNotFound", err)
	}
	if _, err := svc.Tree(context.Background(), "fixture", "Inbox.md"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("file as dir error = %v, want ErrNotFound", err)
	}
	if _, err := svc.Tree(context.Background(), "fixture", "../"); !errors.Is(err, ErrInvalidPath) {
		t.Fatalf("traversal error = %v, want ErrInvalidPath", err)
	}
	if _, err := svc.Tree(context.Background(), "nope", ""); !errors.Is(err, ErrVaultNotFound) {
		t.Fatalf("unknown vault error = %v, want ErrVaultNotFound", err)
	}
}

func TestTreeSortingFilteringAndSymlinks(t *testing.T) {
	root := t.TempDir()
	write := func(name string) {
		t.Helper()
		if err := os.WriteFile(filepath.Join(root, name), []byte("# note\n"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	mkdir := func(name string) {
		t.Helper()
		if err := os.Mkdir(filepath.Join(root, name), 0o700); err != nil {
			t.Fatal(err)
		}
	}
	write("b.md")
	write("A.md")
	write("notes.txt")
	write(".hidden.md")
	mkdir("zdir")
	mkdir("Cdir")
	outside := filepath.Join(t.TempDir(), "outside.md")
	if err := os.WriteFile(outside, []byte("secret"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outside, filepath.Join(root, "Link.md")); err != nil {
		t.Skipf("symlink unsupported: %v", err)
	}
	outsideDir := t.TempDir()
	if err := os.WriteFile(filepath.Join(outsideDir, "secret.md"), []byte("secret"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outsideDir, filepath.Join(root, "escape")); err != nil {
		t.Fatal(err)
	}

	svc := New(fakeRegistry{vaults: []cli.Vault{{Name: "v", Path: root}}})
	tree, err := svc.Tree(context.Background(), "v", "")
	if err != nil {
		t.Fatalf("Tree: %v", err)
	}
	var names []string
	for _, e := range tree.Entries {
		names = append(names, e.Name)
	}
	want := []string{"Cdir", "zdir", "A.md", "b.md", "notes.txt"}
	if strings.Join(names, ",") != strings.Join(want, ",") {
		t.Fatalf("entries = %v, want %v", names, want)
	}
	file := tree.Entries[len(tree.Entries)-1]
	if file.Type != EntryFile || file.Path != "notes.txt" || file.Size != int64(len("# note\n")) || file.Modified.IsZero() {
		t.Fatalf("unexpected file entry: %+v", file)
	}

	if _, err := svc.Tree(context.Background(), "v", "escape"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("symlinked dir error = %v, want ErrNotFound", err)
	}
	if _, err := svc.ReadNote(context.Background(), "v", "escape/secret.md"); !errors.Is(err, ErrInvalidPath) {
		t.Fatalf("symlinked parent escape error = %v, want ErrInvalidPath", err)
	}
	if _, err := svc.ReadNote(context.Background(), "v", "Link.md"); !errors.Is(err, ErrNotFound) {
		t.Fatalf("symlink note error = %v, want ErrNotFound", err)
	}
}

func TestTreeCap(t *testing.T) {
	root := t.TempDir()
	for i := 0; i < MaxTreeEntries+3; i++ {
		name := filepath.Join(root, "note-"+strings.Repeat("0", 4)+string(rune('a'+i%26))+string(rune('a'+i/26))+".md")
		if err := os.WriteFile(name, []byte("x"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	svc := New(fakeRegistry{vaults: []cli.Vault{{Name: "v", Path: root}}})
	tree, err := svc.Tree(context.Background(), "v", "")
	if err != nil {
		t.Fatalf("Tree: %v", err)
	}
	if !tree.Truncated {
		t.Fatal("Truncated = false, want true")
	}
	if len(tree.Entries) != MaxTreeEntries {
		t.Fatalf("len(entries) = %d, want %d", len(tree.Entries), MaxTreeEntries)
	}
}
