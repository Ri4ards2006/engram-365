#!/bin/sh
# engram-365 für Linux und macOS:
#   curl -fsSL https://raw.githubusercontent.com/Ri4ards2006/engram-365/main/scripts/install.sh | sh
# Zielordner ändern: ENGRAM_BIN=/usr/local/bin
set -eu

main() {
  base=${ENGRAM_URL:-https://github.com/Ri4ards2006/engram-365/releases/latest/download}
  bin=${ENGRAM_BIN:-$HOME/.local/bin}

  case $(uname -s) in
    Linux) os=linux ;;
    Darwin) os=darwin ;;
    *) fail "Dieses System wird nicht unterstützt: $(uname -s)" ;;
  esac
  case $(uname -m) in
    x86_64 | amd64) arch=amd64 ;;
    aarch64 | arm64) arch=arm64 ;;
    armv6l | armv7l) arch=arm ;;
    *) fail "Diese Architektur wird nicht unterstützt: $(uname -m)" ;;
  esac
  file=engram_${os}_${arch}.tar.gz

  tmp=$(mktemp -d)
  trap 'rm -rf "$tmp"' EXIT
  echo "Lade $file"
  curl -fsSL "$base/$file" -o "$tmp/$file"
  curl -fsSL "$base/checksums.txt" -o "$tmp/checksums.txt"
  want=$(awk -v f="$file" '$2 == f { print $1 }' "$tmp/checksums.txt")
  if command -v sha256sum >/dev/null; then
    got=$(sha256sum "$tmp/$file" | cut -d' ' -f1)
  else
    got=$(shasum -a 256 "$tmp/$file" | cut -d' ' -f1)
  fi
  [ -n "$want" ] && [ "$want" = "$got" ] || fail "Prüfsumme stimmt nicht, Abbruch."

  tar -xzf "$tmp/$file" -C "$tmp"
  mkdir -p "$bin"
  # Erst daneben kopieren, dann umbenennen: klappt auch, wenn engram gerade läuft.
  cp "$tmp/engram" "$bin/.engram.new"
  chmod 755 "$bin/.engram.new"
  mv -f "$bin/.engram.new" "$bin/engram"
  echo "Installiert: $("$bin/engram" -version) in $bin"
  case ":$PATH:" in
    *":$bin:"*) echo "Starten mit: engram" ;;
    *) echo "Starten mit: $bin/engram" ;;
  esac
}

fail() {
  echo "$1" >&2
  exit 1
}

main
