package vault

import (
	"strings"
	"testing"
)

func TestExtractLinksSkipsCode(t *testing.T) {
	content := strings.Join([]string{
		"[[Real]]",
		"",
		"```go",
		"[[Fenced]]",
		"[fenced](Fenced.md)",
		"```",
		"",
		"~~~",
		"[[Tilde]]",
		"~~~",
		"",
		"Inline `[[Inline]]` and ``[x](Inline.md)`` stay code.",
		"[md](Real.md)",
	}, "\n")

	links := extractLinks(content)
	got := make([]string, 0, len(links))
	for _, link := range links {
		got = append(got, link.Kind+"="+link.Target)
	}
	want := []string{"wiki=Real", "markdown=Real.md"}
	if strings.Join(got, ",") != strings.Join(want, ",") {
		t.Fatalf("links = %v, want %v", got, want)
	}
}

func TestStripInlineCode(t *testing.T) {
	cases := map[string]string{
		"a `b` c":          "a  c",
		"``x`` and `y`":    " and ",
		"keep `unmatched":  "keep `unmatched",
		"no code at all":   "no code at all",
		"``a `b` c`` tail": " tail",
	}
	for in, want := range cases {
		if got := stripInlineCode(in); got != want {
			t.Errorf("stripInlineCode(%q) = %q, want %q", in, got, want)
		}
	}
}
