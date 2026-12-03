package httpapi

import (
	"mime"
	"net/http"
	"path"
	"strings"
)

// handleFile streams a raw vault file with Range/HEAD support. It removes
// X-Frame-Options so the SPA can embed PDF and HTML previews in frames; every
// other API response keeps DENY. Because the endpoint serves arbitrary files,
// anything a browser can render as a document also gets a sandbox CSP.
func (s *Server) handleFile(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("vault")
	file, err := s.opts.Vaults.OpenFile(r.Context(), name, r.URL.Query().Get("path"))
	if err != nil {
		writeVaultError(w, err)
		return
	}
	defer file.Reader.Close() //nolint:errcheck // read-only close

	contentType := fileContentType(file.Path)
	mediaType := contentType
	if parsed, _, err := mime.ParseMediaType(contentType); err == nil {
		mediaType = parsed
	}

	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Content-Disposition", inlineDisposition(file.Name))
	w.Header().Set("Cache-Control", "private, max-age=60")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Del("X-Frame-Options")
	if documentMediaType(mediaType) {
		w.Header().Set("Content-Security-Policy", "sandbox")
	}
	http.ServeContent(w, r, file.Name, file.Modified, file.Reader)
}

// fileContentType maps a vault file to its Content-Type. XHTML is mapped
// explicitly so the sandbox decision does not depend on the host mime database.
func fileContentType(name string) string {
	ext := strings.ToLower(path.Ext(name))
	if ext == ".xhtml" || ext == ".xht" {
		return "application/xhtml+xml"
	}
	if contentType := mime.TypeByExtension(ext); contentType != "" {
		return contentType
	}
	return "application/octet-stream"
}

// documentMediaType reports whether a browser can render the media type as a
// document. The XML family (including SVG, XHTML, RSS and Atom) is covered by
// its "+xml" suffix; HTML and bare XML types are listed explicitly.
func documentMediaType(mediaType string) bool {
	switch mediaType {
	case "text/html", "application/xml", "text/xml":
		return true
	default:
		return strings.HasSuffix(mediaType, "+xml")
	}
}

// inlineDisposition builds an inline Content-Disposition with a sanitized,
// quoted filename; control characters and quote characters are removed.
func inlineDisposition(name string) string {
	cleaned := strings.Map(func(r rune) rune {
		switch {
		case r == '"' || r == '\\':
			return '_'
		case r < 0x20 || r == 0x7f:
			return -1
		default:
			return r
		}
	}, name)
	return `inline; filename="` + cleaned + `"`
}
