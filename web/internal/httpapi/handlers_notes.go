package httpapi

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"path/filepath"
	"strings"
	"unicode/utf8"

	"github.com/andrescevp/notesmd-web/web/internal/cli"
)

const (
	// maxContentBytes keeps one argument below Linux MAX_ARG_STRLEN (128 KiB),
	// since create/daily pass the content as a single argv element.
	maxContentBytes  = 96 << 10
	maxMetadataBytes = 4 << 10
	maxRequestBody   = 1 << 20
	maxNameRunes     = 200
)

type createRequest struct {
	Name    string `json:"name"`
	Content string `json:"content"`
	Mode    string `json:"mode"`
}

type createResponse struct {
	OK    bool   `json:"ok"`
	Vault string `json:"vault"`
	Name  string `json:"name"`
}

type dailyRequest struct {
	Content string `json:"content"`
}

type dailyResponse struct {
	OK    bool   `json:"ok"`
	Vault string `json:"vault"`
}

func (s *Server) handleCreate(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("vault")
	var req createRequest
	if !decodeJSONBody(w, r, maxRequestBody, &req) {
		return
	}
	if len(req.Name)+len(req.Mode) > maxMetadataBytes {
		writeError(w, http.StatusBadRequest, "invalid_body", "metadata exceeds 4 KiB")
		return
	}
	if err := validateCreateName(req.Name); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_name", err.Error())
		return
	}
	mode := req.Mode
	if mode == "" {
		mode = cli.ModeError
	}
	if !validCreateMode(mode) {
		writeError(w, http.StatusBadRequest, "invalid_mode", "mode must be error, append or overwrite")
		return
	}
	if len(req.Content) > maxContentBytes {
		writeError(w, http.StatusRequestEntityTooLarge, "too_large", "content exceeds 96 KiB")
		return
	}
	if _, err := s.opts.Vaults.Resolve(r.Context(), name); err != nil {
		writeVaultError(w, err)
		return
	}
	if err := s.opts.CLI.Create(r.Context(), name, req.Name, req.Content, mode); err != nil {
		writeCLIError(w)
		return
	}
	writeJSON(w, http.StatusCreated, createResponse{OK: true, Vault: name, Name: req.Name})
}

func (s *Server) handleDaily(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("vault")
	var req dailyRequest
	if !decodeJSONBody(w, r, maxRequestBody, &req) {
		return
	}
	if len(req.Content) > maxContentBytes {
		writeError(w, http.StatusRequestEntityTooLarge, "too_large", "content exceeds 96 KiB")
		return
	}
	if _, err := s.opts.Vaults.Resolve(r.Context(), name); err != nil {
		writeVaultError(w, err)
		return
	}
	if err := s.opts.CLI.Daily(r.Context(), name, req.Content); err != nil {
		writeCLIError(w)
		return
	}
	writeJSON(w, http.StatusOK, dailyResponse{OK: true, Vault: name})
}

// decodeJSONBody caps the request body at limit bytes, requires exactly one
// JSON object and maps failures to the contract envelope. It reports whether
// decoding succeeded; on failure the response is already written.
func decodeJSONBody(w http.ResponseWriter, r *http.Request, limit int64, dst any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, limit)
	decoder := json.NewDecoder(r.Body)
	if err := decoder.Decode(dst); err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			writeError(w, http.StatusRequestEntityTooLarge, "too_large", fmt.Sprintf("request body exceeds %d MiB", limit>>20))
			return false
		}
		writeError(w, http.StatusBadRequest, "invalid_body", "request body must be a JSON object")
		return false
	}
	var extra any
	if err := decoder.Decode(&extra); !errors.Is(err, io.EOF) {
		writeError(w, http.StatusBadRequest, "invalid_body", "request body must contain exactly one JSON object")
		return false
	}
	return true
}

func validCreateMode(mode string) bool {
	switch mode {
	case cli.ModeError, cli.ModeAppend, cli.ModeOverwrite:
		return true
	default:
		return false
	}
}

// validateCreateName accepts a vault-relative note name; the CLI applies its
// default folder and .md suffix after this check.
func validateCreateName(name string) error {
	if name == "" {
		return errors.New("name must not be empty")
	}
	if utf8.RuneCountInString(name) > maxNameRunes {
		return fmt.Errorf("name must be at most %d characters", maxNameRunes)
	}
	for _, r := range name {
		if r < 0x20 || r == 0x7f {
			return errors.New("name must not contain control characters")
		}
	}
	if strings.HasPrefix(name, "/") || filepath.IsAbs(name) {
		return errors.New("name must be vault-relative")
	}
	if strings.ContainsRune(name, '\\') {
		return errors.New("name must use forward slashes")
	}
	if len(name) >= 2 && name[1] == ':' {
		return errors.New("name must not contain a drive letter")
	}
	for _, segment := range strings.Split(name, "/") {
		switch segment {
		case "":
			return errors.New("name must not contain empty segments")
		case ".", "..":
			return errors.New("name must not contain dot segments")
		}
	}
	return nil
}
