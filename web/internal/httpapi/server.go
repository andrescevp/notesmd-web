// Package httpapi serves the JSON API and the embedded single-page UI.
package httpapi

import (
	"errors"
	"io/fs"
	"net/http"
	"strings"
	"time"

	"github.com/andrescevp/notesmd-web/web/internal/cli"
	"github.com/andrescevp/notesmd-web/web/internal/vault"
)

const cliInfoTimeout = 3 * time.Second

// Options wires the HTTP layer to its dependencies.
type Options struct {
	Version      string
	CLIPath      string
	BindHost     string
	WriteEnabled bool
	CLI          cli.Runner
	Vaults       *vault.Service
	Dist         fs.FS
}

// Server holds the route table and dependencies.
type Server struct {
	opts Options
	spa  *spaHandler
}

// New validates the dependencies and returns the root handler.
func New(opts Options) (http.Handler, error) {
	if opts.CLI == nil {
		return nil, errors.New("httpapi: CLI runner is required")
	}
	if opts.Vaults == nil {
		return nil, errors.New("httpapi: vault service is required")
	}
	s := &Server{opts: opts, spa: newSPA(opts.Dist)}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", s.handleHealth)
	mux.HandleFunc("GET /api/vaults", s.handleVaults)
	mux.HandleFunc("GET /api/vaults/{vault}/tree", s.handleTree)
	mux.HandleFunc("GET /api/vaults/{vault}/note", s.handleNote)
	mux.HandleFunc("GET /api/vaults/{vault}/search", s.handleSearch)
	mux.Handle("POST /api/vaults/{vault}/notes", s.writeGuard(http.HandlerFunc(s.handleCreate)))
	mux.Handle("POST /api/vaults/{vault}/daily", s.writeGuard(http.HandlerFunc(s.handleDaily)))
	mux.HandleFunc("/api", s.handleAPINotFound)
	mux.HandleFunc("/api/", s.handleAPINotFound)
	mux.Handle("/", s.spa)

	gate := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if isAPIPath(r.URL.Path) && !hostAllowed(r.Host, opts.BindHost) {
			writeError(w, http.StatusForbidden, "blocked_host", "host is not allowed")
			return
		}
		mux.ServeHTTP(w, r)
	})
	return securityHeaders(recoverPanics(gate)), nil
}

func (s *Server) handleAPINotFound(w http.ResponseWriter, _ *http.Request) {
	writeError(w, http.StatusNotFound, "not_found", "endpoint not found")
}

func isAPIPath(p string) bool {
	return p == "/api" || strings.HasPrefix(p, "/api/")
}
