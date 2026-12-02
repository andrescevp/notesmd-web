package vault

import (
	"errors"
	"testing"
)

func TestCleanRelative(t *testing.T) {
	valid := map[string]string{
		"":                "",
		".":               "",
		"./Inbox.md":      "Inbox.md",
		"a//b.md":         "a/b.md",
		"a/./b.md":        "a/b.md",
		"Projects/":       "Projects",
		"Folder/Note.md":  "Folder/Note.md",
		" spaced name.md": " spaced name.md",
	}
	for in, want := range valid {
		got, err := cleanRelative(in)
		if err != nil {
			t.Errorf("cleanRelative(%q) error: %v", in, err)
			continue
		}
		if got != want {
			t.Errorf("cleanRelative(%q) = %q, want %q", in, got, want)
		}
	}

	invalid := []string{
		"..",
		"../secret.md",
		"a/../../secret.md",
		"/etc/passwd",
		`a\b.md`,
		`C:/secret.md`,
		"a\x00b.md",
		"line\nbreak.md",
	}
	for _, in := range invalid {
		if _, err := cleanRelative(in); !errors.Is(err, ErrInvalidPath) {
			t.Errorf("cleanRelative(%q) error = %v, want ErrInvalidPath", in, err)
		}
	}
}
