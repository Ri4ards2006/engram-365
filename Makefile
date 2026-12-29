.PHONY: all wasm web server test run clean

# Braucht emcc im PATH (source emsdk_env.sh), Go, CMake und Node.
all: server

# `cd … && cmake` erzwingt die Shell: emsdk legt ein Verzeichnis namens cmake in
# den PATH, das make sonst direkt auszuführen versucht.
wasm:
	emcmake cmake -S core -B build/wasm
	cd build/wasm && cmake --build .

web/node_modules: web/package-lock.json
	cd web && npm ci
	touch $@

web: wasm web/node_modules
	cd web && npm run build

server: web
	cd server && CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o ../pemento .

test: wasm web/node_modules
	mkdir -p build/native && cd build/native && cmake ../../core && cmake --build .
	ctest --test-dir build/native --output-on-failure
	cd web && npm run check && npm test
	cd server && go vet ./... && go test ./...

run: server
	./pemento

clean:
	rm -rf build pemento
