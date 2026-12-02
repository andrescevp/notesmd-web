package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/andrescevp/notesmd-web/web/internal/vault"
)

type apiError struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

type errorEnvelope struct {
	Error apiError `json:"error"`
}

// writeJSON writes a JSON body with the matching content type.
func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, errorEnvelope{Error: apiError{Code: code, Message: message}})
}

// writeVaultError maps the vault sentinels to the contract status codes.
func writeVaultError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, vault.ErrInvalidPath):
		writeError(w, http.StatusBadRequest, "invalid_path", "path must stay inside the vault")
	case errors.Is(err, vault.ErrVaultNotFound):
		writeError(w, http.StatusNotFound, "not_found", "vault not found")
	case errors.Is(err, vault.ErrNotFound):
		writeError(w, http.StatusNotFound, "not_found", "path not found")
	case errors.Is(err, vault.ErrTooLarge):
		writeError(w, http.StatusRequestEntityTooLarge, "too_large", "note exceeds the 2 MiB limit")
	case errors.Is(err, vault.ErrRegistry):
		writeCLIError(w)
	default:
		writeError(w, http.StatusInternalServerError, "internal_error", "internal error")
	}
}

// writeCLIError hides command output and arguments from the client.
func writeCLIError(w http.ResponseWriter) {
	writeError(w, http.StatusInternalServerError, "cli_error", "notesmd-cli command failed")
}
