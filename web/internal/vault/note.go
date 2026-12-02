package vault

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path"
	"time"
)

// Note is a confined Markdown read.
type Note struct {
	Vault    string
	Path     string
	Name     string
	Content  string
	Size     int64
	Modified time.Time
}

// ReadNote reads a .md regular file inside the vault. Dotfiles are not special
// here, but symlinks are refused and files above MaxNoteBytes are rejected.
func (s *Service) ReadNote(ctx context.Context, vaultName, rel string) (Note, error) {
	clean, err := cleanRelative(rel)
	if err != nil {
		return Note{}, err
	}
	if clean == "" || path.Ext(clean) != ".md" {
		return Note{}, fmt.Errorf("%w: note path must end in .md", ErrInvalidPath)
	}

	v, err := s.Resolve(ctx, vaultName)
	if err != nil {
		return Note{}, err
	}
	real, err := v.locate(clean)
	if err != nil {
		return Note{}, err
	}
	info, err := os.Stat(real)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			return Note{}, fmt.Errorf("%w: %s", ErrNotFound, clean)
		}
		return Note{}, fmt.Errorf("stat note %q: %w", clean, err)
	}
	if !info.Mode().IsRegular() {
		return Note{}, fmt.Errorf("%w: %s is not a regular file", ErrNotFound, clean)
	}
	if info.Size() > MaxNoteBytes {
		return Note{}, fmt.Errorf("%w: %s", ErrTooLarge, clean)
	}

	file, err := os.Open(real)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			return Note{}, fmt.Errorf("%w: %s", ErrNotFound, clean)
		}
		return Note{}, fmt.Errorf("open note %q: %w", clean, err)
	}
	defer file.Close() //nolint:errcheck // read-only close

	data, err := io.ReadAll(io.LimitReader(file, MaxNoteBytes+1))
	if err != nil {
		return Note{}, fmt.Errorf("read note %q: %w", clean, err)
	}
	if int64(len(data)) > MaxNoteBytes {
		return Note{}, fmt.Errorf("%w: %s", ErrTooLarge, clean)
	}

	return Note{
		Vault:    vaultName,
		Path:     clean,
		Name:     path.Base(clean),
		Content:  string(data),
		Size:     info.Size(),
		Modified: info.ModTime(),
	}, nil
}
