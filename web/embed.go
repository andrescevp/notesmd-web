// Package web exposes the built single-page UI to the server binary.
package web

import "embed"

// DistFS is the Vite build output. The .gitkeep placeholder keeps the module
// buildable on a fresh clone before `make ui-build` runs; the HTTP layer
// reports a friendly 503 when index.html is absent.
//
//go:embed all:ui/dist
var DistFS embed.FS
