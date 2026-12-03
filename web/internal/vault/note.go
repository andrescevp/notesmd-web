package vault

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"time"
)

// tempFilePrefix marks atomic-write temporary files. The leading dot keeps them
// out of every listing even if a crash leaves one behind.
const tempFilePrefix = ".notesmd-web-tmp-"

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

// WriteNote replaces an existing note's content byte-for-byte with a confined,
// atomic write (temporary file in the same directory, fsync, chmod, rename). It
// deliberately does not go through notesmd-cli: `create --overwrite` runs the
// CLI's content normalizer, which unescapes literal \n, \t, \\ and quote
// sequences and would corrupt code, Windows paths, regexes and LaTeX. The path
// is confined exactly like note reads and symlinks and dot entries are refused,
// so a write can never create a file or leave the vault.
func (s *Service) WriteNote(ctx context.Context, vaultName, rel, content string) (Note, error) {
	clean, err := cleanRelative(rel)
	if err != nil {
		return Note{}, err
	}
	if clean == "" {
		return Note{}, fmt.Errorf("%w: empty note path", ErrInvalidPath)
	}
	if path.Ext(clean) != ".md" {
		return Note{}, fmt.Errorf("%w: %s is not a Markdown note", ErrNotFound, clean)
	}
	if hiddenPath(clean) {
		return Note{}, fmt.Errorf("%w: hidden note %s", ErrNotFound, clean)
	}
	if len(content) > MaxNoteBytes {
		return Note{}, fmt.Errorf("%w: note exceeds the 2 MiB limit", ErrTooLarge)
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
	mode := info.Mode().Perm()
	if mode == 0 {
		mode = 0o644
	}
	if err := writeFileAtomic(real, []byte(content), mode); err != nil {
		return Note{}, err
	}
	written, err := os.Stat(real)
	if err != nil {
		return Note{}, fmt.Errorf("stat note %q after write: %w", clean, err)
	}
	return Note{
		Vault:    vaultName,
		Path:     clean,
		Name:     path.Base(clean),
		Content:  content,
		Size:     written.Size(),
		Modified: written.ModTime(),
	}, nil
}

// writeFileAtomic writes data to target by creating a temporary file in the same
// directory, syncing it, restoring mode, and renaming it over target. The
// temporary file is removed on every error path.
func writeFileAtomic(target string, data []byte, mode os.FileMode) error {
	dir := filepath.Dir(target)
	tmp, err := os.CreateTemp(dir, tempFilePrefix+"*")
	if err != nil {
		return fmt.Errorf("create temporary file: %w", err)
	}
	tmpName := tmp.Name()
	discard := func() {
		_ = tmp.Close()
		_ = os.Remove(tmpName)
	}
	if _, err := tmp.Write(data); err != nil {
		discard()
		return fmt.Errorf("write temporary file: %w", err)
	}
	if err := tmp.Sync(); err != nil {
		discard()
		return fmt.Errorf("sync temporary file: %w", err)
	}
	if err := tmp.Chmod(mode); err != nil {
		discard()
		return fmt.Errorf("chmod temporary file: %w", err)
	}
	if err := tmp.Close(); err != nil {
		_ = os.Remove(tmpName)
		return fmt.Errorf("close temporary file: %w", err)
	}
	if err := os.Rename(tmpName, target); err != nil {
		_ = os.Remove(tmpName)
		return fmt.Errorf("replace note: %w", err)
	}
	return nil
}
