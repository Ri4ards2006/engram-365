package main

import (
	"context"
	"errors"
	"flag"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"pemento/internal/api"
	"pemento/internal/store"
	"pemento/web"
)

func main() {
	if err := run(); err != nil {
		slog.Error("pemento", "err", err)
		os.Exit(1)
	}
}

func run() error {
	addr := flag.String("addr", "127.0.0.1:8365", "Listen-Adresse")
	db := flag.String("db", "pemento.db", "Pfad zur SQLite-Datei")
	flag.Parse()

	token := os.Getenv("PEMENTO_TOKEN")
	if token == "" && !api.IsLoopback(*addr) {
		return errors.New("außerhalb von localhost ist PEMENTO_TOKEN Pflicht (Gesundheitsdaten)")
	}

	s, err := store.Open(*db)
	if err != nil {
		return err
	}
	defer s.Close()

	srv := &http.Server{
		Addr:              *addr,
		Handler:           api.New(s, web.Dist(), token),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       2 * time.Minute,
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	serveErr := make(chan error, 1)
	go func() { serveErr <- srv.ListenAndServe() }()
	slog.Info("pemento läuft", "url", "http://"+*addr, "db", *db)

	select {
	case err := <-serveErr:
		return err
	case <-ctx.Done():
	}
	shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	return srv.Shutdown(shutdown)
}
