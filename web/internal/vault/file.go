package vault

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"strings"
	"time"
)

// File is a confined, streamable file inside a vault. The caller owns Reader
// and must close it.
type File struct {
	Vault    string
	Path     string
	Name     string
	Size     int64
	Modified time.Time
	Reader   *os.File
}

// OpenFile opens any regular, non-hidden file inside the vault for streaming.
// The path is confined exactly like note reads and symlinks are refused. A file
// below a dot directory is treated as not found because dot entries are not part
// of the visible vault.
func (s *Service) OpenFile(ctx context.Context, vaultName, rel string) (File, error) {
	clean, err := cleanRelative(rel)
	if err != nil {
		return File{}, err
	}
	if clean == "" {
		return File{}, fmt.Errorf("%w: empty file path", ErrInvalidPath)
	}
	if hiddenPath(clean) {
		return File{}, fmt.Errorf("%w: %s", ErrNotFound, clean)
	}
	v, err := s.Resolve(ctx, vaultName)
	if err != nil {
		return File{}, err
	}
	real, err := v.locate(clean)
	if err != nil {
		return File{}, err
	}
	// Stat before open: open(2) on a FIFO with no writer blocks forever, and a
	// request context cannot interrupt it.
	info, err := os.Stat(real)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			return File{}, fmt.Errorf("%w: %s", ErrNotFound, clean)
		}
		return File{}, fmt.Errorf("stat file %q: %w", clean, err)
	}
	if !info.Mode().IsRegular() {
		return File{}, fmt.Errorf("%w: %s is not a regular file", ErrNotFound, clean)
	}
	file, err := os.Open(real)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			return File{}, fmt.Errorf("%w: %s", ErrNotFound, clean)
		}
		return File{}, fmt.Errorf("open file %q: %w", clean, err)
	}
	opened, err := file.Stat()
	if err != nil {
		_ = file.Close()
		return File{}, fmt.Errorf("stat file %q: %w", clean, err)
	}
	if !opened.Mode().IsRegular() {
		// Defence in depth: the path was swapped between Stat and Open.
		_ = file.Close()
		return File{}, fmt.Errorf("%w: %s is not a regular file", ErrNotFound, clean)
	}
	return File{
		Vault:    vaultName,
		Path:     clean,
		Name:     path.Base(clean),
		Size:     opened.Size(),
		Modified: opened.ModTime(),
		Reader:   file,
	}, nil
}

// hiddenPath reports whether any segment starts with a dot.
func hiddenPath(clean string) bool {
	for _, segment := range strings.Split(clean, "/") {
		if strings.HasPrefix(segment, ".") {
			return true
		}
	}
	return false
}
