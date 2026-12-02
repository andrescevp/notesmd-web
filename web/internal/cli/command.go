package cli

import (
	"encoding/json"
	"errors"
	"fmt"
	"path/filepath"
	"strconv"
	"strings"
)

func buildSearchArgs(vault, query string, page, pageSize int) []string {
	return []string{
		"search-content",
		"--vault", vault,
		"--no-interactive",
		"--format", "json",
		"--page", strconv.Itoa(page),
		"--page-size", strconv.Itoa(pageSize),
		"--", query,
	}
}

func buildCreateArgs(vault, name, content, mode string) ([]string, error) {
	args := []string{"create", "--vault", vault, "--content", content}
	switch mode {
	case "", ModeError:
	case ModeAppend:
		args = append(args, "--append")
	case ModeOverwrite:
		args = append(args, "--overwrite")
	default:
		return nil, fmt.Errorf("invalid create mode %q", mode)
	}
	return append(args, "--", name), nil
}

func buildDailyArgs(vault, content string) []string {
	return []string{"daily", "--vault", vault, "--editor", "--content", content}
}

// dailyEnv makes the CLI's editor step a no-op: it applies its daily-note
// folder, format and template logic, then opens /bin/true.
func dailyEnv() []string { return []string{"EDITOR=/bin/true"} }

func normalizeSearch(page, pageSize int) (int, int) {
	if page < 1 {
		page = 1
	}
	if pageSize < 1 {
		pageSize = DefaultPageSize
	}
	if pageSize > MaxPageSize {
		pageSize = MaxPageSize
	}
	return page, pageSize
}

func parseVaults(data []byte) ([]Vault, error) {
	trimmed := strings.TrimSpace(string(data))
	vaults := []Vault{}
	if trimmed == "" {
		return vaults, nil
	}
	if strings.HasPrefix(trimmed, "No vaults registered") {
		return vaults, nil
	}
	if err := json.Unmarshal([]byte(trimmed), &vaults); err != nil {
		return nil, fmt.Errorf("parse list-vaults json: %w", err)
	}
	seen := make(map[string]struct{}, len(vaults))
	for _, v := range vaults {
		if strings.TrimSpace(v.Name) == "" || strings.TrimSpace(v.Path) == "" {
			return nil, errors.New("list-vaults returned an empty name or path")
		}
		if _, ok := seen[v.Name]; ok {
			return nil, fmt.Errorf("duplicate vault name %q in registry", v.Name)
		}
		seen[v.Name] = struct{}{}
	}
	return vaults, nil
}

func parseSearchPage(data []byte) (SearchPage, error) {
	var page SearchPage
	if err := json.Unmarshal(data, &page); err != nil {
		return SearchPage{}, fmt.Errorf("parse search-content json: %w", err)
	}
	if page.Results == nil {
		page.Results = []SearchMatch{}
	}
	return page, nil
}

func parseVersion(data []byte) (string, error) {
	fields := strings.Fields(string(data))
	if len(fields) == 0 {
		return "", errors.New("empty notesmd-cli --version output")
	}
	version := fields[len(fields)-1]
	if !strings.ContainsAny(version, "0123456789") || strings.ContainsAny(version, "/") {
		return "", fmt.Errorf("unexpected notesmd-cli --version output %q", truncate(string(data), 120))
	}
	return version, nil
}

func parseDefaultPath(data []byte) (string, error) {
	out := strings.TrimSpace(string(data))
	if out == "" {
		return "", errors.New("empty default vault output")
	}
	if strings.Contains(out, "\n") {
		return "", errors.New("default vault output is not a single path")
	}
	if !filepath.IsAbs(out) {
		return "", fmt.Errorf("default vault output is not an absolute path: %q", truncate(out, 120))
	}
	return filepath.Clean(out), nil
}

func truncate(s string, max int) string {
	if max <= 0 || len(s) <= max {
		return s
	}
	return s[:max] + "..."
}
