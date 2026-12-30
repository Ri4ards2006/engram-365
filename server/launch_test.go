package main

import (
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"testing/fstest"

	"engram/internal/api"
	"engram/internal/store"
)

func TestLocalURL(t *testing.T) {
	for in, want := range map[string]string{
		"127.0.0.1:8365": "http://127.0.0.1:8365",
		"0.0.0.0:8365":   "http://localhost:8365",
		":8365":          "http://localhost:8365",
		"[::]:8365":      "http://localhost:8365",
		"[::1]:8365":     "http://[::1]:8365",
	} {
		if got := localURL(in); got != want {
			t.Errorf("%s: got %s want %s", in, got, want)
		}
	}
}

func TestIsEngram(t *testing.T) {
	s, err := store.Open(filepath.Join(t.TempDir(), "x.db"))
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	own := httptest.NewServer(api.New(s, fstest.MapFS{}, ""))
	defer own.Close()
	other := httptest.NewServer(http.NotFoundHandler())
	defer other.Close()
	if !isEngram(own.URL) || isEngram(other.URL) || isEngram("http://127.0.0.1:1") {
		t.Fatal("eigener Server nicht erkannt oder fremder verwechselt")
	}
}

func TestDefaultDB(t *testing.T) {
	home := t.TempDir()
	for _, k := range []string{"HOME", "XDG_CONFIG_HOME", "AppData"} {
		t.Setenv(k, home)
	}
	t.Chdir(t.TempDir())
	path, err := defaultDB()
	if err != nil || !filepath.IsAbs(path) {
		t.Fatalf("%q %v", path, err)
	}
	s, err := store.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	s.Close()
}
