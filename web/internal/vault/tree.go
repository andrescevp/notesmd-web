package vault

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"sort"
	"strings"
	"time"
)

// EntryType distinguishes direct children in a tree listing.
type EntryType string

const (
	// EntryDir is a directory.
	EntryDir EntryType = "dir"
	// EntryNote is a Markdown note.
	EntryNote EntryType = "note"
	// EntryFile is any other regular, non-hidden file.
	EntryFile EntryType = "file"
)

// Entry is one direct child of a directory.
type Entry struct {
	Name     string
	Path     string
	Type     EntryType
	Size     int64
	Modified time.Time
}

// Tree is a bounded directory listing.
type Tree struct {
	Path      string
	Entries   []Entry
	Truncated bool
}

// Tree lists directories, .md notes and other regular files directly under rel.
// Dotfiles, symlinks and special files are skipped. Directories sort first, then
// names case-insensitively; the result is capped at MaxTreeEntries.
func (s *Service) Tree(ctx context.Context, vaultName, rel string) (Tree, error) {
	v, err := s.Resolve(ctx, vaultName)
	if err != nil {
		return Tree{}, err
	}
	dir, err := v.locate(rel)
	if err != nil {
		return Tree{}, err
	}
	info, err := os.Stat(dir)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			return Tree{}, fmt.Errorf("%w: %s", ErrNotFound, rel)
		}
		return Tree{}, fmt.Errorf("stat %q: %w", rel, err)
	}
	if !info.IsDir() {
		return Tree{}, fmt.Errorf("%w: %s is not a directory", ErrNotFound, rel)
	}
	children, err := os.ReadDir(dir)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			return Tree{}, fmt.Errorf("%w: %s", ErrNotFound, rel)
		}
		return Tree{}, fmt.Errorf("read directory %q: %w", rel, err)
	}

	clean, err := cleanRelative(rel)
	if err != nil {
		return Tree{}, err
	}
	entries := make([]Entry, 0, len(children))
	for _, child := range children {
		name := child.Name()
		if strings.HasPrefix(name, ".") || child.Type()&os.ModeSymlink != 0 {
			continue
		}
		entryPath := path.Join(clean, name)
		if child.IsDir() {
			entries = append(entries, Entry{Name: name, Path: entryPath, Type: EntryDir})
			continue
		}
		childInfo, err := child.Info()
		if err != nil || !childInfo.Mode().IsRegular() {
			continue
		}
		entryType := EntryFile
		if path.Ext(name) == ".md" {
			entryType = EntryNote
		}
		entries = append(entries, Entry{
			Name:     name,
			Path:     entryPath,
			Type:     entryType,
			Size:     childInfo.Size(),
			Modified: childInfo.ModTime(),
		})
	}
	sortTreeEntries(entries)

	truncated := len(entries) > MaxTreeEntries
	if truncated {
		entries = entries[:MaxTreeEntries]
	}
	return Tree{Path: clean, Entries: entries, Truncated: truncated}, nil
}

func sortTreeEntries(entries []Entry) {
	sort.SliceStable(entries, func(i, j int) bool {
		left, right := entries[i], entries[j]
		if left.Type != right.Type {
			return left.Type == EntryDir
		}
		lowerLeft, lowerRight := strings.ToLower(left.Name), strings.ToLower(right.Name)
		if lowerLeft != lowerRight {
			return lowerLeft < lowerRight
		}
		return left.Name < right.Name
	})
}
