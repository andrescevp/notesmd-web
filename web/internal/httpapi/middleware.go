package httpapi

import (
	"fmt"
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

// hostAllowed implements the DNS-rebinding guard: Host must be a loopback name,
// the configured bind host, or the host of an explicitly trusted origin.
func (s *Server) hostAllowed(hostport string) bool {
	host := hostName(hostport)
	if isLoopbackHost(host) {
		return true
	}
	bindHost := strings.ToLower(strings.Trim(s.opts.BindHost, "[]"))
	if host != "" && bindHost != "" && host == bindHost {
		return true
	}
	_, ok := s.trustedHosts[host]
	return ok
}

func hostName(hostport string) string {
	host := hostport
	if parsed, _, err := net.SplitHostPort(hostport); err == nil {
		host = parsed
	}
	return strings.ToLower(strings.Trim(host, "[]"))
}

func isLoopbackHost(host string) bool {
	switch strings.ToLower(strings.Trim(host, "[]")) {
	case "localhost", "127.0.0.1", "::1":
		return true
	default:
		return false
	}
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
		if origin := r.Header.Get("Origin"); origin != "" && !s.originAllowed(origin) {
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
	return isLoopbackHost(parsed.Hostname())
}

// originAllowed accepts loopback origins and exactly configured public origins.
func (s *Server) originAllowed(raw string) bool {
	origin, _, err := normalizeOrigin(raw)
	if err != nil {
		return false
	}
	if isLoopbackOrigin(origin) {
		return true
	}
	_, ok := s.trustedOrigins[origin]
	return ok
}

// normalizeOrigin validates scheme://host[:port] and returns the canonical
// origin plus its host for the Host guard.
func normalizeOrigin(raw string) (string, string, error) {
	parsed, err := url.Parse(strings.TrimSpace(raw))
	if err != nil {
		return "", "", err
	}
	scheme := strings.ToLower(parsed.Scheme)
	if scheme != "http" && scheme != "https" {
		return "", "", fmt.Errorf("scheme must be http or https")
	}
	if parsed.Host == "" || parsed.User != nil {
		return "", "", fmt.Errorf("origin must be scheme://host[:port]")
	}
	if (parsed.Path != "" && parsed.Path != "/") || parsed.RawQuery != "" || parsed.Fragment != "" {
		return "", "", fmt.Errorf("origin must not include a path, query or fragment")
	}
	host := strings.ToLower(parsed.Host)
	return scheme + "://" + host, strings.ToLower(parsed.Hostname()), nil
}
