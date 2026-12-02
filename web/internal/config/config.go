// Package config resolves the notesmd-web runtime configuration from command
// line flags and environment variables.
package config

import (
	"errors"
	"flag"
	"fmt"
	"io"
	"net"
	"os"
	"strings"
)

const (
	// DefaultAddr keeps the server on the loopback interface unless the
	// operator explicitly overrides it.
	DefaultAddr = "127.0.0.1:8787"
	// DefaultCLIPath is the notesmd-cli binary resolved through PATH.
	DefaultCLIPath = "notesmd-cli"

	envAddr       = "NOTESMD_WEB_ADDR"
	envCLIPath    = "NOTESMD_CLI_BIN"
	envAllowWrite = "NOTESMD_WEB_ALLOW_WRITE"
	envTrusted    = "NOTESMD_WEB_TRUSTED_ORIGINS"
)

// Config is the effective server configuration.
type Config struct {
	// Addr is the listen address, host:port.
	Addr string
	// CLIPath is the notesmd-cli binary name or absolute path.
	CLIPath string
	// AllowWrite enables the note creation and daily note endpoints.
	AllowWrite bool
	// TrustedOrigins are public origins (scheme://host[:port]) accepted by the
	// Host and Origin guards when the server is behind a reverse proxy.
	TrustedOrigins []string
}

// Parse reads environment defaults, then applies the given command line
// arguments. getenv may be nil, in which case defaults are used for every
// environment variable.
func Parse(args []string, getenv func(string) string) (Config, error) {
	if getenv == nil {
		getenv = os.Getenv
	}

	allowWrite, err := parseBoolEnv(getenv(envAllowWrite))
	if err != nil {
		return Config{}, err
	}

	addr := getenv(envAddr)
	if addr == "" {
		addr = DefaultAddr
	}
	cliPath := getenv(envCLIPath)
	if cliPath == "" {
		cliPath = DefaultCLIPath
	}
	trustedOrigins := stringList(splitList(getenv(envTrusted)))

	fs := flag.NewFlagSet("notesmd-web", flag.ContinueOnError)
	fs.SetOutput(io.Discard)
	fs.StringVar(&addr, "addr", addr, "listen address (host:port)")
	fs.StringVar(&cliPath, "cli", cliPath, "notesmd-cli binary")
	fs.BoolVar(&allowWrite, "allow-write", allowWrite, "enable note creation and daily notes")
	fs.Var(&trustedOrigins, "trusted-origin", "trusted public origin (repeatable)")
	if err := fs.Parse(args); err != nil {
		return Config{}, fmt.Errorf("flags: %w", err)
	}
	if fs.NArg() > 0 {
		return Config{}, fmt.Errorf("unexpected argument %q", fs.Arg(0))
	}

	if _, _, err := net.SplitHostPort(addr); err != nil {
		return Config{}, fmt.Errorf("addr %q must be host:port: %w", addr, err)
	}
	cliPath = strings.TrimSpace(cliPath)
	if cliPath == "" {
		return Config{}, errors.New("cli binary must not be empty")
	}

	return Config{
		Addr:           addr,
		CLIPath:        cliPath,
		AllowWrite:     allowWrite,
		TrustedOrigins: []string(trustedOrigins),
	}, nil
}

// Host returns the host part of the configured listen address without a port
// or IPv6 brackets. It returns "" for a wildcard-only address such as ":8787".
func (c Config) Host() string {
	host, _, err := net.SplitHostPort(c.Addr)
	if err != nil {
		return ""
	}
	return strings.Trim(host, "[]")
}

func parseBoolEnv(raw string) (bool, error) {
	switch strings.ToLower(strings.TrimSpace(raw)) {
	case "", "0", "false", "no", "off":
		return false, nil
	case "1", "true", "yes", "on":
		return true, nil
	default:
		return false, fmt.Errorf("%s must be one of 1,0,true,false,yes,no,on,off (got %q)", envAllowWrite, raw)
	}
}

// stringList is a repeatable flag value.
type stringList []string

func (l *stringList) String() string { return strings.Join(*l, ",") }

func (l *stringList) Set(value string) error {
	value = strings.TrimSpace(value)
	if value == "" {
		return errors.New("trusted origin must not be empty")
	}
	*l = append(*l, value)
	return nil
}

func splitList(raw string) []string {
	var values []string
	for _, part := range strings.Split(raw, ",") {
		if trimmed := strings.TrimSpace(part); trimmed != "" {
			values = append(values, trimmed)
		}
	}
	return values
}
