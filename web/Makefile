SHELL := /bin/bash
GO ?= go
PNPM ?= pnpm
VERSION ?= 0.1.0
BIN := bin/notesmd-web
LDFLAGS := -s -w -X main.version=$(VERSION)
GOFLAGS := -p 4

.PHONY: all build ui-install ui-build api ui-dev dev test test-ui test-go qa qa-full clean

all: build

ui-install:
	cd ui && ( $(PNPM) install --frozen-lockfile || $(PNPM) install )

ui-build: ui-install
	cd ui && $(PNPM) build
	touch ui/dist/.gitkeep

build: ui-build
	$(GO) build $(GOFLAGS) -trimpath -ldflags "$(LDFLAGS)" -o $(BIN) ./cmd/notesmd-web

api:
	$(GO) run ./cmd/notesmd-web

ui-dev:
	cd ui && $(PNPM) dev

dev:
	@echo "Run 'make api' and 'make ui-dev' in two terminals; Vite proxies /api to :8787."

test: test-go test-ui

test-go:
	$(GO) test ./...

test-ui: ui-install
	cd ui && $(PNPM) test

qa:
	./scripts/qa.sh fast

qa-full:
	./scripts/qa.sh full

clean:
	rm -rf bin ui/dist
	mkdir -p ui/dist
	touch ui/dist/.gitkeep
