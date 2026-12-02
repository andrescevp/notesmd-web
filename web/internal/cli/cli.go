// Package cli is the adapter over the notesmd-cli binary. The web module never
// imports the CLI Go packages: every interaction is an executed command with an
// argument array, a timeout, and capped output.
package cli

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"strings"
	"time"
)

// DefaultTimeout bounds a single CLI invocation.
const DefaultTimeout = 10 * time.Second

// DefaultMaxOutput caps captured stdout. stderr is capped separately.
const DefaultMaxOutput = 1 << 20

// Create modes accepted by the web API.
const (
	ModeError     = "error"
	ModeAppend    = "append"
	ModeOverwrite = "overwrite"
)

// DefaultPageSize mirrors the CLI search default.
const DefaultPageSize = 25

// MaxPageSize mirrors the CLI search page cap.
const MaxPageSize = 100

// Vault is one registry entry.
type Vault struct {
	Name string `json:"name"`
	Path string `json:"path"`
}

// SearchMatch is one CLI search hit.
type SearchMatch struct {
	File      string `json:"file"`
	Line      int    `json:"line"`
	Content   string `json:"content"`
	MatchType string `json:"match_type"`
}

// SearchPage is the CLI paginated search result.
type SearchPage struct {
	Page            int           `json:"page"`
	PageSize        int           `json:"page_size"`
	TotalResults    int           `json:"total_results"`
	ReturnedResults int           `json:"returned_results"`
	HasMore         bool          `json:"has_more"`
	Results         []SearchMatch `json:"results"`
}

// Runner is the port the HTTP layer uses to talk to notesmd-cli.
type Runner interface {
	Version(ctx context.Context) (string, error)
	ListVaults(ctx context.Context) ([]Vault, error)
	// DefaultVaultPath is best-effort: the CLI prints a human message with a
	// zero exit status when no default vault is configured.
	DefaultVaultPath(ctx context.Context) (string, error)
	SearchContent(ctx context.Context, vault, query string, page, pageSize int) (SearchPage, error)
	Create(ctx context.Context, vault, name, content, mode string) error
	Daily(ctx context.Context, vault, content string) error
}

// ExecRunner runs the real notesmd-cli binary.
type ExecRunner struct {
	Bin       string
	Timeout   time.Duration
	MaxOutput int
}

// NewExecRunner builds a runner for the given binary path with defaults.
func NewExecRunner(bin string) *ExecRunner {
	return &ExecRunner{Bin: bin, Timeout: DefaultTimeout, MaxOutput: DefaultMaxOutput}
}

// CommandError reports a failed CLI invocation without echoing its arguments:
// note content must not leak into logs or HTTP responses.
type CommandError struct {
	Subcommand string
	Stderr     string
	Err        error
}

func (e *CommandError) Error() string {
	msg := "notesmd-cli " + e.Subcommand + " failed"
	if e.Stderr != "" {
		msg += ": " + e.Stderr
	}
	return msg + ": " + e.Err.Error()
}

func (e *CommandError) Unwrap() error { return e.Err }

func (r *ExecRunner) Version(ctx context.Context) (string, error) {
	out, err := r.run(ctx, nil, "--version")
	if err != nil {
		return "", err
	}
	return parseVersion(out)
}

func (r *ExecRunner) ListVaults(ctx context.Context) ([]Vault, error) {
	out, err := r.run(ctx, nil, "list-vaults", "--json")
	if err != nil {
		return nil, err
	}
	return parseVaults(out)
}

func (r *ExecRunner) DefaultVaultPath(ctx context.Context) (string, error) {
	out, err := r.run(ctx, nil, "list-vaults", "--default", "--path-only")
	if err != nil {
		return "", err
	}
	return parseDefaultPath(out)
}

func (r *ExecRunner) SearchContent(ctx context.Context, vault, query string, page, pageSize int) (SearchPage, error) {
	page, pageSize = normalizeSearch(page, pageSize)
	out, err := r.run(ctx, nil, buildSearchArgs(vault, query, page, pageSize)...)
	if err != nil {
		return SearchPage{}, err
	}
	return parseSearchPage(out)
}

func (r *ExecRunner) Create(ctx context.Context, vault, name, content, mode string) error {
	args, err := buildCreateArgs(vault, name, content, mode)
	if err != nil {
		return err
	}
	_, err = r.run(ctx, nil, args...)
	return err
}

func (r *ExecRunner) Daily(ctx context.Context, vault, content string) error {
	_, err := r.run(ctx, dailyEnv(), buildDailyArgs(vault, content)...)
	return err
}

func (r *ExecRunner) run(ctx context.Context, extraEnv []string, args ...string) ([]byte, error) {
	if len(args) == 0 {
		return nil, errors.New("notesmd-cli: empty command")
	}
	timeout := r.Timeout
	if timeout <= 0 {
		timeout = DefaultTimeout
	}
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()

	cmd := exec.CommandContext(ctx, r.Bin, args...)
	cmd.Env = append(os.Environ(), extraEnv...)
	cmd.WaitDelay = 2 * time.Second
	cmd.Stdin = nil
	stdout := &cappedBuffer{max: r.maxOutput()}
	stderr := &cappedBuffer{max: r.maxOutput()}
	cmd.Stdout = stdout
	cmd.Stderr = stderr

	if err := cmd.Run(); err != nil {
		if errors.Is(ctx.Err(), context.DeadlineExceeded) {
			return nil, fmt.Errorf("notesmd-cli %s: timed out after %s", args[0], timeout)
		}
		return nil, &CommandError{
			Subcommand: args[0],
			Stderr:     truncate(strings.TrimSpace(string(stderr.Bytes())), 2<<10),
			Err:        err,
		}
	}
	return stdout.Bytes(), nil
}

func (r *ExecRunner) maxOutput() int {
	if r.MaxOutput > 0 {
		return r.MaxOutput
	}
	return DefaultMaxOutput
}

// cappedBuffer keeps at most max bytes and silently discards the rest, so a
// chatty CLI cannot exhaust memory. Write always reports the full length to
// honour the io.Writer contract.
type cappedBuffer struct {
	buf []byte
	max int
}

func (b *cappedBuffer) Write(p []byte) (int, error) {
	n := len(p)
	if b.max <= 0 || len(b.buf) >= b.max {
		return n, nil
	}
	remaining := b.max - len(b.buf)
	if len(p) > remaining {
		b.buf = append(b.buf, p[:remaining]...)
		return n, nil
	}
	b.buf = append(b.buf, p...)
	return n, nil
}

func (b *cappedBuffer) Bytes() []byte { return b.buf }
