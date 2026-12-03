package vault

import (
	"net/url"
	"path"
	"regexp"
	"strings"
)

// rawLink is a link target found in a note before resolution.
type rawLink struct {
	Target string
	Kind   string
}

var (
	wikiLinkRE = regexp.MustCompile(`\[\[([^\[\]\n]+)\]\]`)
	// Markdown targets are either angle-bracketed (spaces allowed) or a single
	// whitespace-free token (an optional "title" follows after whitespace).
	markdownLinkRE = regexp.MustCompile(`\]\((<[^>\n]+>|[^)\s]+)`)
)

// extractLinks returns wiki and Markdown .md targets in document order, with
// external URLs, anchors and attachment targets skipped. Fenced blocks and
// inline code spans are stripped first so code samples do not become edges.
func extractLinks(content string) []rawLink {
	content = stripCode(content)
	links := make([]rawLink, 0, 8)
	for _, match := range wikiLinkRE.FindAllStringSubmatch(content, -1) {
		if target := cleanWikiTarget(match[1]); target != "" {
			links = append(links, rawLink{Target: target, Kind: LinkWiki})
		}
	}
	for _, match := range markdownLinkRE.FindAllStringSubmatch(content, -1) {
		if target, ok := cleanMarkdownTarget(match[1]); ok {
			links = append(links, rawLink{Target: target, Kind: LinkMarkdown})
		}
	}
	return links
}

// stripCode removes fenced code blocks (``` or ~~~) and inline code spans so
// links quoted in code are ignored, matching what Obsidian renders.
func stripCode(content string) string {
	if !strings.ContainsAny(content, "`~") {
		return content
	}
	lines := strings.Split(content, "\n")
	kept := make([]string, 0, len(lines))
	fenceChar := byte(0)
	fenceLen := 0
	for _, line := range lines {
		trimmed := strings.TrimLeft(line, " \t")
		if fenceChar != 0 {
			if char, n := fenceRun(trimmed); char == fenceChar && n >= fenceLen {
				fenceChar, fenceLen = 0, 0
			}
			continue
		}
		if char, n := fenceRun(trimmed); n >= 3 {
			fenceChar, fenceLen = char, n
			continue
		}
		kept = append(kept, stripInlineCode(line))
	}
	return strings.Join(kept, "\n")
}

// fenceRun returns the fence character and run length at the start of a line.
func fenceRun(trimmed string) (byte, int) {
	if trimmed == "" {
		return 0, 0
	}
	char := trimmed[0]
	if char != '`' && char != '~' {
		return 0, 0
	}
	n := 0
	for n < len(trimmed) && trimmed[n] == char {
		n++
	}
	return char, n
}

// stripInlineCode removes inline code spans whose opening and closing backtick
// runs have equal length. Unmatched backticks are kept as plain text.
func stripInlineCode(line string) string {
	if !strings.ContainsRune(line, '`') {
		return line
	}
	var out strings.Builder
	for i := 0; i < len(line); {
		if line[i] != '`' {
			out.WriteByte(line[i])
			i++
			continue
		}
		open := i
		for i < len(line) && line[i] == '`' {
			i++
		}
		width := i - open
		closing := -1
		for j := i; j < len(line); {
			if line[j] != '`' {
				j++
				continue
			}
			start := j
			for j < len(line) && line[j] == '`' {
				j++
			}
			if j-start == width {
				closing = j
				break
			}
		}
		if closing < 0 {
			out.WriteString(line[open:])
			break
		}
		i = closing
	}
	return out.String()
}

// cleanWikiTarget strips an Obsidian alias and heading from a wiki target.
func cleanWikiTarget(raw string) string {
	target := raw
	if i := strings.IndexRune(target, '|'); i >= 0 {
		target = target[:i]
	}
	if i := strings.IndexRune(target, '#'); i >= 0 {
		target = target[:i]
	}
	return strings.TrimSpace(target)
}

// cleanMarkdownTarget keeps only relative .md link targets.
func cleanMarkdownTarget(raw string) (string, bool) {
	target := strings.TrimSpace(raw)
	if strings.HasPrefix(target, "<") && strings.HasSuffix(target, ">") {
		target = target[1 : len(target)-1]
	} else if fields := strings.Fields(target); len(fields) > 0 {
		target = fields[0]
	}
	target = strings.Trim(target, "<>")
	lower := strings.ToLower(target)
	if target == "" || strings.HasPrefix(target, "#") || strings.HasPrefix(target, "/") {
		return "", false
	}
	if strings.Contains(lower, "://") || strings.HasPrefix(lower, "mailto:") || strings.HasPrefix(lower, "data:") {
		return "", false
	}
	if i := strings.IndexAny(target, "#?"); i >= 0 {
		target = target[:i]
	}
	if !strings.HasSuffix(strings.ToLower(target), ".md") {
		return "", false
	}
	if decoded, err := url.PathUnescape(target); err == nil {
		target = decoded
	}
	return target, true
}

// noteIndex resolves link targets against the set of notes in a vault.
type noteIndex struct {
	paths  map[string]struct{}
	byBase map[string][]string
}

func newNoteIndex(paths []string) *noteIndex {
	index := &noteIndex{
		paths:  make(map[string]struct{}, len(paths)),
		byBase: make(map[string][]string, len(paths)),
	}
	for _, notePath := range paths {
		index.paths[notePath] = struct{}{}
		base := strings.ToLower(path.Base(notePath))
		index.byBase[base] = append(index.byBase[base], notePath)
	}
	return index
}

// resolve maps a target to a note path: an exact vault path first (with an
// implicit .md suffix), then the shortest case-insensitive basename match.
func (index *noteIndex) resolve(target string) (string, bool) {
	clean, err := cleanRelative(strings.TrimSpace(target))
	if err != nil || clean == "" {
		return "", false
	}
	candidates := []string{clean}
	if !strings.HasSuffix(strings.ToLower(clean), ".md") {
		candidates = append(candidates, clean+".md")
	}
	for _, candidate := range candidates {
		if _, ok := index.paths[candidate]; ok {
			return candidate, true
		}
	}
	for _, candidate := range candidates {
		if matches := index.byBase[strings.ToLower(path.Base(candidate))]; len(matches) > 0 {
			return shortestPath(matches), true
		}
	}
	return "", false
}

// shortestPath picks the shortest path, then the lexicographically smallest.
func shortestPath(paths []string) string {
	best := paths[0]
	for _, candidate := range paths[1:] {
		if len(candidate) < len(best) || (len(candidate) == len(best) && candidate < best) {
			best = candidate
		}
	}
	return best
}
