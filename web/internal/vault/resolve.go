package vault

import (
	"context"
	"fmt"
	"io/fs"
	"os"
	"path"
	"strings"
)

// LinkTarget is the canonical note a wiki target points at.
type LinkTarget struct {
	Path string
	Name string
}

// ResolveTarget maps a wiki-style target (path or basename, optional #heading)
// to an existing note: exact path first, then the shortest case-insensitive
// basename match. Missing targets report ErrNotFound.
func (s *Service) ResolveTarget(ctx context.Context, vaultName, raw string) (LinkTarget, error) {
	target := cleanWikiTarget(raw)
	if target == "" {
		return LinkTarget{}, fmt.Errorf("%w: empty target", ErrInvalidPath)
	}
	clean, err := cleanRelative(target)
	if err != nil || clean == "" {
		return LinkTarget{}, fmt.Errorf("%w: %s", ErrNotFound, raw)
	}
	v, err := s.Resolve(ctx, vaultName)
	if err != nil {
		return LinkTarget{}, err
	}
	// Exact vault paths answer with a single stat; the SPA calls this endpoint
	// once per wiki link, so the vault walk is reserved for basename targets.
	if link, ok := exactTarget(v, clean); ok {
		return link, nil
	}

	paths := make([]string, 0, 64)
	err = walkNotes(ctx, v.Root, func(rel, _ string, _ fs.DirEntry) error {
		paths = append(paths, rel)
		return nil
	})
	if err != nil {
		return LinkTarget{}, fmt.Errorf("scan vault notes: %w", err)
	}
	resolved, ok := newNoteIndex(paths).resolve(clean)
	if !ok {
		return LinkTarget{}, fmt.Errorf("%w: %s", ErrNotFound, raw)
	}
	return LinkTarget{Path: resolved, Name: path.Base(resolved)}, nil
}

// exactTarget resolves a target that names an existing vault-relative note.
func exactTarget(v Vault, clean string) (LinkTarget, bool) {
	candidate := clean
	if !strings.HasSuffix(candidate, ".md") {
		candidate += ".md"
	}
	if hiddenPath(candidate) {
		return LinkTarget{}, false
	}
	real, err := v.locate(candidate)
	if err != nil {
		return LinkTarget{}, false
	}
	info, err := os.Stat(real)
	if err != nil || !info.Mode().IsRegular() {
		return LinkTarget{}, false
	}
	return LinkTarget{Path: candidate, Name: path.Base(candidate)}, true
}
