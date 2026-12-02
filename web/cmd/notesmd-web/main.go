// Command notesmd-web serves a local read-only (or opt-in writable) web UI for
// Obsidian vaults registered with notesmd-cli.
package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	webassets "github.com/andrescevp/notesmd-web/web"
	"github.com/andrescevp/notesmd-web/web/internal/cli"
	"github.com/andrescevp/notesmd-web/web/internal/config"
	"github.com/andrescevp/notesmd-web/web/internal/httpapi"
	"github.com/andrescevp/notesmd-web/web/internal/vault"
)

// version is set at build time with -ldflags "-X main.version=...".
var version = "dev"

const shutdownTimeout = 10 * time.Second

func usage() {
	fmt.Print(`usage: notesmd-web [--addr host:port] [--cli path] [--allow-write]

Serve a local web UI for Obsidian vaults registered with notesmd-cli.

  --addr string     listen address (default 127.0.0.1:8787)
  --cli string      notesmd-cli binary (default "notesmd-cli")
  --allow-write     enable note creation and daily notes (default false)
  --trusted-origin  public origin accepted behind a proxy (repeatable)
`)
}

func main() {
	for _, arg := range os.Args[1:] {
		if arg == "-h" || arg == "-help" || arg == "--help" {
			usage()
			return
		}
	}

	cfg, err := config.Parse(os.Args[1:], os.Getenv)
	if err != nil {
		log.Fatalf("notesmd-web: %v", err)
	}

	runner := cli.NewExecRunner(cfg.CLIPath)
	handler, err := httpapi.New(httpapi.Options{
		Version:        version,
		CLIPath:        cfg.CLIPath,
		BindHost:       cfg.Host(),
		WriteEnabled:   cfg.AllowWrite,
		TrustedOrigins: cfg.TrustedOrigins,
		CLI:            runner,
		Vaults:         vault.New(runner),
		Dist:           webassets.DistFS,
	})
	if err != nil {
		log.Fatalf("notesmd-web: %v", err)
	}

	server := &http.Server{
		Addr:              cfg.Addr,
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       30 * time.Second,
		WriteTimeout:      60 * time.Second,
		IdleTimeout:       90 * time.Second,
		MaxHeaderBytes:    64 << 10,
	}

	listener, err := net.Listen("tcp", cfg.Addr)
	if err != nil {
		log.Fatalf("notesmd-web: listen on %s: %v", cfg.Addr, err)
	}
	log.Printf("notesmd-web %s listening on http://%s (write=%v, cli=%s)", version, listener.Addr(), cfg.AllowWrite, cfg.CLIPath)

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	serveErr := make(chan error, 1)
	go func() { serveErr <- server.Serve(listener) }()

	select {
	case err := <-serveErr:
		if err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("notesmd-web: serve: %v", err)
		}
	case <-ctx.Done():
		log.Printf("notesmd-web: shutting down")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
		defer cancel()
		if err := server.Shutdown(shutdownCtx); err != nil {
			log.Printf("notesmd-web: graceful shutdown failed: %v", err)
			if closeErr := server.Close(); closeErr != nil {
				log.Printf("notesmd-web: close failed: %v", closeErr)
			}
		}
	}
}
