// Package vault resolves registry vaults and serves path-confined reads plus
// confined atomic note updates. It never creates files.
package vault

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"

	"github.com/andrescevp/notesmd-web/web/internal/cli"
)

const (
	// MaxTreeEntries bounds one directory listing.
	MaxTreeEntries = 500
	// MaxNoteBytes bounds a note read and a note update.
	MaxNoteBytes = 2 << 20
)

// Sentinel errors the HTTP layer maps to status codes.
var (
	ErrInvalidPath   = errors.New("invalid path")
	ErrVaultNotFound = errors.New("vault not found")
	ErrNotFound      = errors.New("not found")
	ErrTooLarge      = errors.New("file too large")
	ErrRegistry      = errors.New("vault registry unavailable")
)

// Registry is the vault name source: the notesmd-cli registry adapter.
type Registry interface {
	ListVaults(ctx context.Context) ([]cli.Vault, error)
}

// Vault is a resolved registry entry.
type Vault struct {
	Name string
	Root string
}

// Service resolves vaults and serves path-confined reads and note updates.
type Service struct {
	registry Registry
}

// New builds a service over the given registry.
func New(registry Registry) *Service { return &Service{registry: registry} }

// Resolve returns the vault with the exact registry name, with its root made
// absolute and symlinks evaluated.
func (s *Service) Resolve(ctx context.Context, name string) (Vault, error) {
	if s.registry == nil {
		return Vault{}, errors.New("vault registry is not configured")
	}
	if name == "" {
		return Vault{}, fmt.Errorf("%w: empty name", ErrVaultNotFound)
	}
	entries, err := s.registry.ListVaults(ctx)
	if err != nil {
		return Vault{}, fmt.Errorf("%w: %w", ErrRegistry, err)
	}
	for _, entry := range entries {
		if entry.Name != name {
			continue
		}
		abs, err := filepath.Abs(entry.Path)
		if err != nil {
			return Vault{}, fmt.Errorf("vault %q path: %w", name, err)
		}
		root, err := filepath.EvalSymlinks(abs)
		if err != nil {
			return Vault{}, fmt.Errorf("resolve vault %q root: %w", name, err)
		}
		info, err := os.Stat(root)
		if err != nil {
			return Vault{}, fmt.Errorf("stat vault %q root: %w", name, err)
		}
		if !info.IsDir() {
			return Vault{}, fmt.Errorf("vault %q root is not a directory", name)
		}
		return Vault{Name: name, Root: root}, nil
	}
	return Vault{}, fmt.Errorf("%w: %q", ErrVaultNotFound, name)
}
