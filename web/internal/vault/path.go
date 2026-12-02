package vault

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"strings"
)

// cleanRelative validates a vault-relative, slash-separated path and returns it
// cleaned. Absolute paths, ".." segments, backslashes, drive letters and
// control characters are rejected: the HTTP layer maps that to 400.
func cleanRelative(rel string) (string, error) {
	if rel == "" {
		return "", nil
	}
	for _, r := range rel {
		if r < 0x20 || r == 0x7f {
			return "", fmt.Errorf("%w: control character", ErrInvalidPath)
		}
	}
	if strings.ContainsRune(rel, '\\') {
		return "", fmt.Errorf("%w: backslashes are not supported", ErrInvalidPath)
	}
	if strings.HasPrefix(rel, "/") || filepath.IsAbs(rel) {
		return "", fmt.Errorf("%w: absolute path", ErrInvalidPath)
	}
	if len(rel) >= 2 && rel[1] == ':' {
		return "", fmt.Errorf("%w: drive letter", ErrInvalidPath)
	}
	for _, segment := range strings.Split(rel, "/") {
		if segment == ".." {
			return "", fmt.Errorf("%w: parent segment", ErrInvalidPath)
		}
	}
	cleaned := path.Clean(rel)
	if cleaned == "." || cleaned == "/" {
		return "", nil
	}
	return cleaned, nil
}

// join validates rel and returns the absolute candidate path before symlink
// resolution, plus a defence-in-depth containment check.
func (v Vault) join(rel string) (string, error) {
	clean, err := cleanRelative(rel)
	if err != nil {
		return "", err
	}
	joined := filepath.Join(v.Root, filepath.FromSlash(clean))
	if err := v.ensureInside(joined); err != nil {
		return "", err
	}
	return joined, nil
}

// ensureInside rejects any path that is not the root itself or a descendant.
func (v Vault) ensureInside(candidate string) error {
	inside, err := filepath.Rel(v.Root, candidate)
	if err != nil || filepath.IsAbs(inside) || inside == ".." || strings.HasPrefix(inside, ".."+string(filepath.Separator)) {
		return fmt.Errorf("%w: escapes the vault", ErrInvalidPath)
	}
	return nil
}

// locate resolves rel inside the vault. A final symlink is treated as not
// found (listings skip symlinks), but if it points outside the root the path is
// invalid. Symlinked parent directories that resolve outside are also rejected.
func (v Vault) locate(rel string) (string, error) {
	joined, err := v.join(rel)
	if err != nil {
		return "", err
	}
	info, err := os.Lstat(joined)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			return "", fmt.Errorf("%w: %s", ErrNotFound, rel)
		}
		return "", fmt.Errorf("inspect %q: %w", rel, err)
	}
	if info.Mode()&os.ModeSymlink != 0 {
		// Symlinks are skipped for reads and listings: never follow one, even
		// when its target would stay inside the vault.
		return "", fmt.Errorf("%w: symlink %s", ErrNotFound, rel)
	}
	real, err := filepath.EvalSymlinks(joined)
	if err != nil {
		if errors.Is(err, fs.ErrNotExist) {
			return "", fmt.Errorf("%w: %s", ErrNotFound, rel)
		}
		return "", fmt.Errorf("resolve %q: %w", rel, err)
	}
	if err := v.ensureInside(real); err != nil {
		return "", fmt.Errorf("%w: symlinked parent escapes the vault", ErrInvalidPath)
	}
	return real, nil
}
