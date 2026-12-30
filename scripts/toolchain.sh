#!/bin/sh
# Installiert die festgelegte Emscripten-Version nach .emsdk/ (nichts global).
set -eu
VERSION=7.0.5
cd "$(dirname "$0")/.."
if [ ! -d .emsdk ]; then
  git clone -q --depth 1 --branch "$VERSION" https://github.com/emscripten-core/emsdk.git .emsdk
fi
.emsdk/emsdk install "$VERSION"
.emsdk/emsdk activate "$VERSION"
