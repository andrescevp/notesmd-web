package httpapi

import (
	"mime"
	"net"
	"net/http"
	"net/url"
	"strings"
)

// securityHeaders applies the baseline hardening headers to every response.
func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		next.ServeHTTP(w, r)
	})
}

// recoverPanics keeps a handler bug from tearing down the connection with no
// response. The panic value is deliberately not echoed: it may hold user data.
func recoverPanics(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if recover() != nil {
				writeError(w, http.StatusInternalServerError, "internal_error", "internal error")
			}
		}()
		next.ServeHTTP(w, r)
	})
}

// hostAllowed implements the DNS-rebinding guard: Host must be a loopback name
// or the configured bind host.
func hostAllowed(hostport, bindHost string) bool {
	host := hostport
	if parsed, _, err := net.SplitHostPort(hostport); err == nil {
		host = parsed
	}
	host = strings.ToLower(strings.Trim(host, "[]"))
	switch host {
	case "localhost", "127.0.0.1", "::1":
		return true
	}
	if host == "" || bindHost == "" {
		return false
	}
	return host == strings.ToLower(strings.Trim(bindHost, "[]"))
}

// writeGuard enforces the write opt-in and the anti-CSRF headers.
func (s *Server) writeGuard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !s.opts.WriteEnabled {
			writeError(w, http.StatusForbidden, "writes_disabled", "writes are disabled; start with --allow-write")
			return
		}
		if !isJSONContentType(r.Header.Get("Content-Type")) {
			writeError(w, http.StatusBadRequest, "invalid_content_type", "Content-Type must be application/json")
			return
		}
		if r.Header.Get("X-NotesMD-Web") != "1" {
			writeError(w, http.StatusForbidden, "blocked_request", "X-NotesMD-Web: 1 header is required")
			return
		}
		if origin := r.Header.Get("Origin"); origin != "" && !isLoopbackOrigin(origin) {
			writeError(w, http.StatusForbidden, "blocked_request", "origin is not allowed")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func isJSONContentType(raw string) bool {
	if raw == "" {
		return false
	}
	mediaType, _, err := mime.ParseMediaType(raw)
	return err == nil && mediaType == "application/json"
}

// isLoopbackOrigin accepts the local Vite dev server and the served app while
// refusing any cross-site origin.
func isLoopbackOrigin(raw string) bool {
	parsed, err := url.Parse(raw)
	if err != nil {
		return false
	}
	if parsed.Scheme != "http" && parsed.Scheme != "https" {
		return false
	}
	switch parsed.Hostname() {
	case "localhost", "127.0.0.1", "::1":
		return true
	default:
		return false
	}
}
