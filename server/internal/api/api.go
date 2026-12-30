// Package api stellt Event-Sync und das eingebettete Frontend bereit.
package api

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"mime"
	"net"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"engram/internal/store"
)

// ServerName steht im Server-Header. Daran erkennt ein zweiter Start, dass auf
// dem Port schon engram läuft und kein fremdes Programm.
const ServerName = "engram-365"

const (
	maxBody  = 1 << 20
	maxBatch = 500
	pageSize = 500
)

var (
	idPattern  = regexp.MustCompile(`^[0-9a-f-]{36}$`)
	eventTypes = map[string]bool{"profile": true, "task": true, "session": true, "srs": true}
)

type server struct {
	store *store.Store
	token string
}

// New baut den Handler. Ohne Token sind nur Loopback-Hostnamen erlaubt, sonst
// könnte eine fremde Website per DNS-Rebinding die Daten auslesen.
func New(s *store.Store, web fs.FS, token string) http.Handler {
	srv := &server{store: s, token: token}
	api := http.NewServeMux()
	api.HandleFunc("GET /api/events", srv.list)
	api.HandleFunc("POST /api/events", srv.append)
	api.HandleFunc("DELETE /api/events", srv.clear)

	root := http.NewServeMux()
	root.Handle("/api/", srv.auth(api))
	root.Handle("/", static(web))
	return headers(srv.hostGuard(http.NewCrossOriginProtection().Handler(root)))
}

func (s *server) list(w http.ResponseWriter, r *http.Request) {
	var after int64
	if q := r.URL.Query().Get("since"); q != "" {
		n, err := strconv.ParseInt(q, 10, 64)
		if err != nil || n < 0 {
			fail(w, http.StatusBadRequest, "since muss eine Zahl >= 0 sein")
			return
		}
		after = n
	}
	events, err := s.store.Since(r.Context(), after, pageSize)
	if err != nil {
		internal(w, err)
		return
	}
	reply(w, map[string]any{"events": events, "more": len(events) == pageSize})
}

func (s *server) append(w http.ResponseWriter, r *http.Request) {
	if mt, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); mt != "application/json" {
		fail(w, http.StatusUnsupportedMediaType, "Content-Type muss application/json sein")
		return
	}
	var body struct {
		Events []store.Event `json:"events"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody)).Decode(&body); err != nil {
		var tooBig *http.MaxBytesError
		if errors.As(err, &tooBig) {
			fail(w, http.StatusRequestEntityTooLarge, "Request zu groß")
			return
		}
		fail(w, http.StatusBadRequest, "ungültiges JSON")
		return
	}
	if len(body.Events) > maxBatch {
		fail(w, http.StatusBadRequest, "zu viele Events")
		return
	}
	for _, e := range body.Events {
		if err := validate(e); err != nil {
			fail(w, http.StatusBadRequest, err.Error())
			return
		}
	}
	if err := s.store.Append(r.Context(), body.Events); err != nil {
		internal(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (s *server) clear(w http.ResponseWriter, r *http.Request) {
	if err := s.store.Clear(r.Context()); err != nil {
		internal(w, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func validate(e store.Event) error {
	if !idPattern.MatchString(e.ID) {
		return errors.New("ungültige Event-ID")
	}
	if !eventTypes[e.Type] {
		return errors.New("unbekannter Event-Typ")
	}
	if _, err := time.Parse(time.RFC3339, e.At); err != nil {
		return errors.New("at muss RFC 3339 sein")
	}
	if len(e.Data) == 0 || e.Data[0] != '{' {
		return errors.New("data muss ein Objekt sein")
	}
	return nil
}

func (s *server) auth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if s.token != "" {
			got, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
			if !ok || subtle.ConstantTimeCompare([]byte(got), []byte(s.token)) != 1 {
				fail(w, http.StatusUnauthorized, "Token fehlt oder ist falsch")
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

func (s *server) hostGuard(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if s.token == "" && !IsLoopback(r.Host) {
			fail(w, http.StatusForbidden, "ohne Token nur über localhost erreichbar")
			return
		}
		next.ServeHTTP(w, r)
	})
}

// IsLoopback prüft "host" oder "host:port" auf localhost bzw. eine Loopback-IP.
func IsLoopback(hostport string) bool {
	host := hostport
	if h, _, err := net.SplitHostPort(hostport); err == nil {
		host = h
	}
	host = strings.Trim(host, "[]")
	if host == "localhost" {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}

func static(web fs.FS) http.Handler {
	files := http.FileServerFS(web)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache") // Offline-Cache macht der Service Worker
		files.ServeHTTP(w, r)
	})
}

func headers(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Server", ServerName)
		h.Set("Content-Security-Policy",
			"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		next.ServeHTTP(w, r)
	})
}

func reply(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	if err := json.NewEncoder(w).Encode(v); err != nil {
		slog.Error("encode", "err", err)
	}
}

func fail(w http.ResponseWriter, code int, msg string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
}

func internal(w http.ResponseWriter, err error) {
	slog.Error("request", "err", err)
	fail(w, http.StatusInternalServerError, "interner Fehler")
}
