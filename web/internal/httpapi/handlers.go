package httpapi

import (
	"context"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/andrescevp/notesmd-web/web/internal/cli"
	"github.com/andrescevp/notesmd-web/web/internal/vault"
)

type healthCLI struct {
	Path    string `json:"path"`
	Version string `json:"version"`
}

type healthResponse struct {
	Status       string    `json:"status"`
	Version      string    `json:"version"`
	WriteEnabled bool      `json:"writeEnabled"`
	CLI          healthCLI `json:"cli"`
}

type vaultItem struct {
	Name      string `json:"name"`
	Path      string `json:"path"`
	IsDefault bool   `json:"isDefault"`
}

type vaultsResponse struct {
	Vaults  []vaultItem `json:"vaults"`
	Default string      `json:"default"`
}

type treeEntry struct {
	Name     string  `json:"name"`
	Path     string  `json:"path"`
	Type     string  `json:"type"`
	Size     *int64  `json:"size,omitempty"`
	Modified *string `json:"modified,omitempty"`
}

type treeResponse struct {
	Vault     string      `json:"vault"`
	Path      string      `json:"path"`
	Entries   []treeEntry `json:"entries"`
	Truncated bool        `json:"truncated"`
}

type noteResponse struct {
	Vault    string `json:"vault"`
	Path     string `json:"path"`
	Name     string `json:"name"`
	Content  string `json:"content"`
	Size     int64  `json:"size"`
	Modified string `json:"modified"`
}

type searchMatch struct {
	File      string `json:"file"`
	Line      int    `json:"line"`
	Content   string `json:"content"`
	MatchType string `json:"matchType"`
}

type searchResponse struct {
	Vault    string        `json:"vault"`
	Query    string        `json:"query"`
	Page     int           `json:"page"`
	PageSize int           `json:"pageSize"`
	Total    int           `json:"total"`
	HasMore  bool          `json:"hasMore"`
	Results  []searchMatch `json:"results"`
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	version := ""
	ctx, cancel := context.WithTimeout(r.Context(), cliInfoTimeout)
	defer cancel()
	if value, err := s.opts.CLI.Version(ctx); err == nil {
		version = value
	}
	writeJSON(w, http.StatusOK, healthResponse{
		Status:       "ok",
		Version:      s.opts.Version,
		WriteEnabled: s.opts.WriteEnabled,
		CLI:          healthCLI{Path: s.opts.CLIPath, Version: version},
	})
}

func (s *Server) handleVaults(w http.ResponseWriter, r *http.Request) {
	vaults, err := s.opts.CLI.ListVaults(r.Context())
	if err != nil {
		writeCLIError(w)
		return
	}
	defaultName := s.defaultVaultName(r.Context(), vaults)
	items := make([]vaultItem, 0, len(vaults))
	for _, entry := range vaults {
		items = append(items, vaultItem{Name: entry.Name, Path: entry.Path, IsDefault: entry.Name == defaultName})
	}
	writeJSON(w, http.StatusOK, vaultsResponse{Vaults: items, Default: defaultName})
}

func (s *Server) defaultVaultName(ctx context.Context, vaults []cli.Vault) string {
	ctx, cancel := context.WithTimeout(ctx, cliInfoTimeout)
	defer cancel()
	path, err := s.opts.CLI.DefaultVaultPath(ctx)
	if err != nil {
		return ""
	}
	return matchDefaultVault(vaults, path)
}

// matchDefaultVault maps the CLI default path back to its registry name.
func matchDefaultVault(vaults []cli.Vault, defaultPath string) string {
	clean := filepath.Clean(defaultPath)
	for _, entry := range vaults {
		if filepath.Clean(entry.Path) == clean {
			return entry.Name
		}
	}
	return ""
}

func (s *Server) handleTree(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("vault")
	tree, err := s.opts.Vaults.Tree(r.Context(), name, r.URL.Query().Get("path"))
	if err != nil {
		writeVaultError(w, err)
		return
	}
	entries := make([]treeEntry, 0, len(tree.Entries))
	for _, entry := range tree.Entries {
		item := treeEntry{Name: entry.Name, Path: entry.Path, Type: string(entry.Type)}
		if entry.Type == vault.EntryNote {
			size, modified := entry.Size, formatTimestamp(entry.Modified)
			item.Size = &size
			item.Modified = &modified
		}
		entries = append(entries, item)
	}
	writeJSON(w, http.StatusOK, treeResponse{Vault: name, Path: tree.Path, Entries: entries, Truncated: tree.Truncated})
}

func (s *Server) handleNote(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("vault")
	note, err := s.opts.Vaults.ReadNote(r.Context(), name, r.URL.Query().Get("path"))
	if err != nil {
		writeVaultError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, noteResponse{
		Vault:    note.Vault,
		Path:     note.Path,
		Name:     note.Name,
		Content:  note.Content,
		Size:     note.Size,
		Modified: formatTimestamp(note.Modified),
	})
}

func (s *Server) handleSearch(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("vault")
	query := strings.TrimSpace(r.URL.Query().Get("q"))
	if query == "" {
		writeError(w, http.StatusBadRequest, "invalid_query", "q must not be empty")
		return
	}
	page, ok := pageParam(r.URL.Query().Get("page"))
	if !ok {
		writeError(w, http.StatusBadRequest, "invalid_query", "page must be a positive integer")
		return
	}
	pageSize, ok := pageSizeParam(r.URL.Query().Get("pageSize"))
	if !ok {
		writeError(w, http.StatusBadRequest, "invalid_query", "pageSize must be a positive integer")
		return
	}
	if _, err := s.opts.Vaults.Resolve(r.Context(), name); err != nil {
		writeVaultError(w, err)
		return
	}
	result, err := s.opts.CLI.SearchContent(r.Context(), name, query, page, pageSize)
	if err != nil {
		writeCLIError(w)
		return
	}
	results := make([]searchMatch, 0, len(result.Results))
	for _, match := range result.Results {
		results = append(results, searchMatch{
			File:      match.File,
			Line:      match.Line,
			Content:   match.Content,
			MatchType: match.MatchType,
		})
	}
	writeJSON(w, http.StatusOK, searchResponse{
		Vault:    name,
		Query:    query,
		Page:     page,
		PageSize: pageSize,
		Total:    result.TotalResults,
		HasMore:  result.HasMore,
		Results:  results,
	})
}

func pageParam(raw string) (int, bool) {
	if raw == "" {
		return 1, true
	}
	value, err := strconv.Atoi(raw)
	if err != nil || value < 1 {
		return 0, false
	}
	return value, true
}

func pageSizeParam(raw string) (int, bool) {
	if raw == "" {
		return cli.DefaultPageSize, true
	}
	value, err := strconv.Atoi(raw)
	if err != nil || value < 1 {
		return 0, false
	}
	if value > cli.MaxPageSize {
		value = cli.MaxPageSize
	}
	return value, true
}

func formatTimestamp(value time.Time) string {
	return value.UTC().Format(time.RFC3339)
}
