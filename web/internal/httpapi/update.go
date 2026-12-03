package httpapi

import (
	"net/http"

	"github.com/andrescevp/notesmd-web/web/internal/vault"
)

// maxUpdateRequestBody bounds a PUT body. It is larger than the 2 MiB note cap
// because JSON escaping can expand the content.
const maxUpdateRequestBody = 4 << 20

type updateRequest struct {
	Path    string `json:"path"`
	Content string `json:"content"`
}

type updateResponse struct {
	OK    bool   `json:"ok"`
	Vault string `json:"vault"`
	Path  string `json:"path"`
}

// handleNoteUpdate replaces a note's raw content with a direct, confined,
// atomic write. It deliberately bypasses notesmd-cli: `create --overwrite` runs
// the CLI content normalizer, which unescapes literal \n, \t, \\ and quote
// sequences and would silently corrupt code, Windows paths, regexes and LaTeX.
// Path confinement, symlink/dot refusal and the .md check still come from the
// vault service, and the writeGuard keeps the API anti-CSRF rules in place.
func (s *Server) handleNoteUpdate(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("vault")
	var req updateRequest
	if !decodeJSONBody(w, r, maxUpdateRequestBody, &req) {
		return
	}
	if len(req.Content) > vault.MaxNoteBytes {
		writeError(w, http.StatusRequestEntityTooLarge, "too_large", "content exceeds 2 MiB")
		return
	}
	note, err := s.opts.Vaults.WriteNote(r.Context(), name, req.Path, req.Content)
	if err != nil {
		writeVaultError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, updateResponse{OK: true, Vault: name, Path: note.Path})
}
