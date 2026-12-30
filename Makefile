.PHONY: all toolchain wasm web server test test-core test-web test-server release run clean

VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)
# Nimmt emcc aus dem PATH, sonst das von `make toolchain` angelegte .emsdk.
# Direkt per PATH statt über emsdk_env.sh: das findet unter dash sein Verzeichnis nicht.
EMSDK := if ! command -v emcmake >/dev/null; then export PATH="$$PWD/.emsdk/upstream/emscripten:$$PATH" EM_CONFIG="$$PWD/.emsdk/.emscripten"; fi

all: server

# Einmalig: Emscripten nach .emsdk/ laden.
toolchain:
	./scripts/toolchain.sh

wasm:
	$(EMSDK); emcmake cmake -S core -B build/wasm && cmake --build build/wasm

web/node_modules: web/package-lock.json
	cd web && npm ci
	touch $@

web: wasm web/node_modules
	cd web && npm run build

server: web
	cd server && CGO_ENABLED=0 go build -trimpath -ldflags="-s -w -X main.version=$(VERSION)" -o ../engram .

test: test-core test-web test-server

test-core:
	mkdir -p build/native && cd build/native && cmake ../../core && cmake --build . && ctest --output-on-failure

test-web: wasm web/node_modules
	cd web && npm run check && npm test

test-server:
	cd server && go vet ./... && go test ./...

# Archive für alle Plattformen nach dist/.
release: web
	./scripts/release.sh $(VERSION)

run: server
	./engram

clean:
	rm -rf build dist engram
