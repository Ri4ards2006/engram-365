#!/bin/sh
# Baut alle Release-Archive nach dist/. Erwartet das fertige Frontend (`make web`).
set -eu
VERSION=${1:-dev}
cd "$(dirname "$0")/.."
root=$PWD
[ -f server/web/dist/engram.wasm ] || { echo "Frontend fehlt, erst: make web" >&2; exit 1; }
rm -rf dist
mkdir dist

for target in linux/amd64 linux/arm64 linux/arm darwin/amd64 darwin/arm64 windows/amd64 windows/arm64; do
  os=${target%/*} arch=${target#*/}
  name=engram_${os}_${arch}
  exe=engram
  [ "$os" = windows ] && exe=engram.exe
  mkdir "dist/$name"
  (cd server && CGO_ENABLED=0 GOOS=$os GOARCH=$arch GOARM=6 \
    go build -trimpath -ldflags="-s -w -X main.version=$VERSION" -o "$root/dist/$name/$exe" .)
  cp LICENSE README.md "dist/$name/"
  if [ "$os" = windows ]; then
    (cd "dist/$name" && zip -q "../$name.zip" ./*)
  else
    tar -C "dist/$name" -czf "dist/$name.tar.gz" .
  fi
  rm -r "dist/$name"
done
cd dist
sha256sum -- * > checksums.txt
