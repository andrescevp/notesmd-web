// Package httpapi serves the JSON API and the embedded single-page UI.
package httpapi

import (
	"errors"
	"fmt"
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
	Version        string
	CLIPath        string
	BindHost       string
	WriteEnabled   bool
	TrustedOrigins []string
	CLI            cli.Runner
	Vaults         *vault.Service
	Dist           fs.FS
}

// Server holds the route table and dependencies.
type Server struct {
	opts           Options
	spa            *spaHandler
	trustedHosts   map[string]struct{}
	trustedOrigins map[string]struct{}
}

// New validates the dependencies and returns the root handler.
func New(opts Options) (http.Handler, error) {
	if opts.CLI == nil {
		return nil, errors.New("httpapi: CLI runner is required")
	}
	if opts.Vaults == nil {
		return nil, errors.New("httpapi: vault service is required")
	}
	trustedHosts := make(map[string]struct{}, len(opts.TrustedOrigins))
	trustedOrigins := make(map[string]struct{}, len(opts.TrustedOrigins))
	for _, raw := range opts.TrustedOrigins {
		origin, host, err := normalizeOrigin(raw)
		if err != nil {
			return nil, fmt.Errorf("httpapi: trusted origin %q: %w", raw, err)
		}
		trustedOrigins[origin] = struct{}{}
		trustedHosts[host] = struct{}{}
	}
	s := &Server{
		opts:           opts,
		spa:            newSPA(opts.Dist),
		trustedHosts:   trustedHosts,
		trustedOrigins: trustedOrigins,
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", s.handleHealth)
	mux.HandleFunc("GET /api/vaults", s.handleVaults)
	mux.HandleFunc("GET /api/vaults/{vault}/tree", s.handleTree)
	mux.HandleFunc("GET /api/vaults/{vault}/note", s.handleNote)
	mux.HandleFunc("GET /api/vaults/{vault}/file", s.handleFile)
	mux.HandleFunc("GET /api/vaults/{vault}/graph", s.handleGraph)
	mux.HandleFunc("GET /api/vaults/{vault}/resolve", s.handleResolve)
	mux.HandleFunc("GET /api/vaults/{vault}/search", s.handleSearch)
	mux.Handle("POST /api/vaults/{vault}/notes", s.writeGuard(http.HandlerFunc(s.handleCreate)))
	mux.Handle("POST /api/vaults/{vault}/daily", s.writeGuard(http.HandlerFunc(s.handleDaily)))
	mux.Handle("PUT /api/vaults/{vault}/note", s.writeGuard(http.HandlerFunc(s.handleNoteUpdate)))
	mux.HandleFunc("/api", s.handleAPINotFound)
	mux.HandleFunc("/api/", s.handleAPINotFound)
	mux.Handle("/", s.spa)

	gate := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if isAPIPath(r.URL.Path) && !s.hostAllowed(r.Host) {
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
