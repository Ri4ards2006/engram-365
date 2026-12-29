// Package web bettet das gebaute Frontend ein. dist wird von `make web` befüllt.
package web

import (
	"embed"
	"io/fs"
)

//go:embed all:dist
var files embed.FS

// Dist liefert den Inhalt von dist als Wurzelverzeichnis.
func Dist() fs.FS {
	sub, err := fs.Sub(files, "dist")
	if err != nil {
		panic(err) // nur bei ungültigem Pfad, also ein Build-Fehler
	}
	return sub
}
