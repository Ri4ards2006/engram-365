package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"engram/internal/api"
	"engram/internal/store"
	"engram/web"
)

// Setzt der Release-Build per -ldflags.
var version = "dev"

func main() {
	if err := run(); err != nil {
		slog.Error("engram", "err", err)
		os.Exit(1)
	}
}

func run() error {
	addr := flag.String("addr", "127.0.0.1:8365", "Listen-Adresse")
	db := flag.String("db", "", "Pfad zur SQLite-Datei (Standard: Konfigurationsordner des Systems)")
	noOpen := flag.Bool("no-open", false, "Browser nicht automatisch öffnen")
	showVersion := flag.Bool("version", false, "Version ausgeben")
	flag.Parse()
	if *showVersion {
		fmt.Println("engram-365", version)
		return nil
	}

	token := os.Getenv("ENGRAM_TOKEN")
	if token == "" && !api.IsLoopback(*addr) {
		return errors.New("außerhalb von localhost ist ENGRAM_TOKEN Pflicht (Gesundheitsdaten)")
	}

	url := localURL(*addr)
	open := func() {
		if *noOpen || !hasDesktop() {
			return
		}
		if err := openBrowser(url); err != nil {
			slog.Warn("Browser ließ sich nicht öffnen", "err", err)
		}
	}

	// Erst den Port belegen, dann die Datenbank anfassen: ein zweiter Start soll
	// nur den Browser öffnen.
	ln, err := net.Listen("tcp", *addr)
	if err != nil {
		if isEngram(url) {
			slog.Info("engram läuft schon", "url", url)
			open()
			return nil
		}
		return fmt.Errorf("%w (anderer Port: -addr 127.0.0.1:8400)", err)
	}
	defer ln.Close()

	if *db == "" {
		if *db, err = defaultDB(); err != nil {
			return err
		}
	}
	s, err := store.Open(*db)
	if err != nil {
		return err
	}
	defer s.Close()

	srv := &http.Server{
		Handler:           api.New(s, web.Dist(), token),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       2 * time.Minute,
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	serveErr := make(chan error, 1)
	go func() { serveErr <- srv.Serve(ln) }()
	slog.Info("engram läuft, beenden mit Strg+C", "url", url, "db", *db, "version", version)
	open()

	select {
	case err := <-serveErr:
		return err
	case <-ctx.Done():
	}
	shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	return srv.Shutdown(shutdown)
}
