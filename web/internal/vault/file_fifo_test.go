//go:build unix

package vault

import (
	"context"
	"errors"
	"path/filepath"
	"syscall"
	"testing"
	"time"
)

// TestOpenFileRejectsFIFOWithoutBlocking locks in the stat-before-open order: a
// FIFO with no writer blocks open(2) forever, so OpenFile must reject it before
// opening the file descriptor.
func TestOpenFileRejectsFIFOWithoutBlocking(t *testing.T) {
	root := t.TempDir()
	pipe := filepath.Join(root, "pipe.bin")
	if err := syscall.Mkfifo(pipe, 0o600); err != nil {
		t.Skipf("mkfifo unsupported: %v", err)
	}
	svc := newRootService(root)

	done := make(chan error, 1)
	go func() {
		_, err := svc.OpenFile(context.Background(), "v", "pipe.bin")
		done <- err
	}()
	select {
	case err := <-done:
		if !errors.Is(err, ErrNotFound) {
			t.Fatalf("error = %v, want ErrNotFound", err)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("OpenFile blocked on a FIFO")
	}
}
