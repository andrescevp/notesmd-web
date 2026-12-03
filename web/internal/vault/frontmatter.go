package vault

import "strings"

// parseFrontmatter extracts the title and tags of a leading YAML block. It is a
// deliberately tiny subset parser (no YAML dependency): inline lists, comma
// lists and block lists are understood, anything else is ignored.
func parseFrontmatter(content string) (string, []string) {
	lines := strings.Split(content, "\n")
	if len(lines) == 0 {
		return "", nil
	}
	first := strings.TrimRight(strings.TrimPrefix(lines[0], "\ufeff"), "\r")
	if first != "---" {
		return "", nil
	}
	end := -1
	for i := 1; i < len(lines); i++ {
		line := strings.TrimRight(lines[i], "\r")
		if line == "---" || line == "..." {
			end = i
			break
		}
	}
	if end < 0 {
		return "", nil
	}

	title := ""
	tags := make([]string, 0, 4)
	inTagBlock := false
	for _, raw := range lines[1:end] {
		line := strings.TrimRight(raw, "\r")
		if strings.TrimSpace(line) == "" {
			continue
		}
		if key, value, ok := splitYAMLKey(line); ok {
			inTagBlock = false
			switch strings.ToLower(key) {
			case "title":
				if title == "" {
					title = unquoteYAML(value)
				}
			case "tag", "tags":
				if strings.TrimSpace(value) == "" {
					inTagBlock = true
					continue
				}
				tags = appendTags(tags, value)
			}
			continue
		}
		if inTagBlock {
			if item, ok := yamlListItem(line); ok {
				tags = appendTags(tags, item)
			}
		}
	}
	return title, dedupeStrings(tags)
}

// splitYAMLKey splits one top-level `key: value` frontmatter line.
func splitYAMLKey(line string) (string, string, bool) {
	if line == "" {
		return "", "", false
	}
	switch line[0] {
	case ' ', '\t', '-', '#':
		return "", "", false
	}
	key, value, found := strings.Cut(line, ":")
	if !found {
		return "", "", false
	}
	key = strings.TrimSpace(key)
	if key == "" || !validYAMLKey(key) {
		return "", "", false
	}
	return key, strings.TrimSpace(value), true
}

func validYAMLKey(key string) bool {
	for _, r := range key {
		switch {
		case r >= 'a' && r <= 'z', r >= 'A' && r <= 'Z', r >= '0' && r <= '9', r == '_', r == '-':
		default:
			return false
		}
	}
	return true
}

// yamlListItem returns the item of a block-list line such as `  - project`.
func yamlListItem(line string) (string, bool) {
	trimmed := strings.TrimSpace(line)
	if !strings.HasPrefix(trimmed, "- ") {
		return "", false
	}
	return strings.TrimSpace(trimmed[2:]), true
}

// appendTags parses one inline value or list item into tags.
func appendTags(tags []string, raw string) []string {
	value := strings.TrimSpace(raw)
	value = strings.TrimSuffix(strings.TrimPrefix(value, "["), "]")
	for _, part := range strings.Split(value, ",") {
		tag := strings.TrimSpace(unquoteYAML(part))
		tag = strings.TrimSpace(strings.TrimPrefix(tag, "#"))
		if tag != "" {
			tags = append(tags, tag)
		}
	}
	return tags
}

func unquoteYAML(value string) string {
	value = strings.TrimSpace(value)
	if len(value) >= 2 {
		first, last := value[0], value[len(value)-1]
		if (first == '"' && last == '"') || (first == '\'' && last == '\'') {
			return value[1 : len(value)-1]
		}
	}
	return value
}

func dedupeStrings(values []string) []string {
	if len(values) < 2 {
		return values
	}
	seen := make(map[string]struct{}, len(values))
	deduped := make([]string, 0, len(values))
	for _, value := range values {
		if _, ok := seen[value]; ok {
			continue
		}
		seen[value] = struct{}{}
		deduped = append(deduped, value)
	}
	return deduped
}
