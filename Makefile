-include Makefile.env
export

.PHONY: $(wildcard *)

ROOT_DIR := $(CURDIR)
VSCODE_BIN ?= code
VSCODE_APP ?= Visual Studio Code

## help: show help
help:
	@echo ""
	@echo "Usage:"
	@echo ""
	@sed -n 's/^## //p' Makefile | column -t -s ':' | sed -e 's/^/\t/'
	@echo ""

ARGS := $(word 2,$(MAKECMDGOALS))
%:
	@:

## build: bundle extension and webview assets
build:
	bun run build

## dev: watch extension and webview bundles
dev:
	bun run dev

## typecheck: run TypeScript type checking
typecheck:
	bun run typecheck

## test: run unit tests
test:
	bun run test

## verify: run typecheck, tests, and build
verify:
	bun run verify

## clean: remove generated build output
clean:
	rm -rf dist

## vscode-run: build and open this workspace in an Extension Development Host window
vscode-run:
	bun run build
	@if command -v $(VSCODE_BIN) >/dev/null 2>&1; then \
		echo "Launching Extension Development Host via $(VSCODE_BIN)"; \
		$(VSCODE_BIN) --new-window --extensionDevelopmentPath="$(ROOT_DIR)" "$(ROOT_DIR)"; \
	elif command -v open >/dev/null 2>&1; then \
		echo "Launching Extension Development Host via macOS open"; \
		open -na "$(VSCODE_APP)" --args --new-window --extensionDevelopmentPath="$(ROOT_DIR)" "$(ROOT_DIR)"; \
	else \
		echo "Unable to find VS Code CLI. Set VSCODE_BIN=<path-to-code> and rerun."; \
		exit 1; \
	fi
