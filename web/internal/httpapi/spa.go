package httpapi

import (
	"io/fs"
	"mime"
	"net/http"
	"path"
	"strings"
)

const missingBundlePage = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>notesmd-web</title></head>
<body style="font-family:system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1rem">
<h1>UI bundle is missing</h1>
<p>The server is running, but the embedded single-page app was not found.</p>
<p>Build it with <code>make -C web build</code> and restart the server.</p>
</body>
</html>`

// spaHandler serves the embedded Vite build with index.html fallback.
type spaHandler struct {
	fsys     fs.FS
	index    []byte
	hasIndex bool
}

func newSPA(dist fs.FS) *spaHandler {
	handler := &spaHandler{}
	if dist == nil {
		return handler
	}
	sub, err := fs.Sub(dist, "ui/dist")
	if err != nil {
		return handler
	}
	handler.fsys = sub
	index, err := fs.ReadFile(sub, "index.html")
	if err != nil {
		return handler
	}
	handler.index = index
	handler.hasIndex = true
	return handler
}

func (h *spaHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.Header().Set("Allow", "GET, HEAD")
		writeError(w, http.StatusMethodNotAllowed, "method_not_allowed", "method not allowed")
		return
	}
	if !h.hasIndex {
		h.writeMissing(w, r)
		return
	}
	name := strings.TrimPrefix(path.Clean(r.URL.Path), "/")
	if name == "" || name == "." {
		h.writeIndex(w, r)
		return
	}
	if data, ok := h.readAsset(name); ok {
		h.writeAsset(w, r, name, data)
		return
	}
	h.writeIndex(w, r)
}

func (h *spaHandler) readAsset(name string) ([]byte, bool) {
	if h.fsys == nil || !fs.ValidPath(name) {
		return nil, false
	}
	info, err := fs.Stat(h.fsys, name)
	if err != nil || info.IsDir() {
		return nil, false
	}
	data, err := fs.ReadFile(h.fsys, name)
	if err != nil {
		return nil, false
	}
	return data, true
}

func (h *spaHandler) writeIndex(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	writeAssetBody(w, r, http.StatusOK, h.index)
}

func (h *spaHandler) writeAsset(w http.ResponseWriter, r *http.Request, name string, data []byte) {
	contentType := mime.TypeByExtension(path.Ext(name))
	if contentType == "" {
		contentType = "application/octet-stream"
	}
	cache := "no-cache"
	if strings.HasPrefix(name, "assets/") {
		cache = "public, max-age=31536000, immutable"
	}
	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Cache-Control", cache)
	writeAssetBody(w, r, http.StatusOK, data)
}

func (h *spaHandler) writeMissing(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	writeAssetBody(w, r, http.StatusServiceUnavailable, []byte(missingBundlePage))
}

func writeAssetBody(w http.ResponseWriter, r *http.Request, status int, data []byte) {
	w.WriteHeader(status)
	if r.Method == http.MethodHead {
		return
	}
	_, _ = w.Write(data)
}
