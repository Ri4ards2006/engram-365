package api

import (
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"

	"pemento/internal/store"
)

const goodID = "3f2b8c1e-0000-4000-8000-000000000001"

func newHandler(t *testing.T, token string) http.Handler {
	t.Helper()
	s, err := store.Open(filepath.Join(t.TempDir(), "mit leer?zeichen.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { s.Close() })
	return New(s, fstest.MapFS{"index.html": {Data: []byte("hallo")}}, token)
}

func do(h http.Handler, method, path, body string, hdr ...string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	r.Host = "localhost:8365"
	r.Header.Set("Content-Type", "application/json")
	for i := 0; i+1 < len(hdr); i += 2 {
		if hdr[i] == "Host" {
			r.Host = hdr[i+1]
		} else {
			r.Header.Set(hdr[i], hdr[i+1])
		}
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	return w
}

func event(id, typ, at, data string) string {
	return fmt.Sprintf(`{"events":[{"id":%q,"type":%q,"at":%q,"data":%s}]}`, id, typ, at, data)
}

func TestAppendIsIdempotentAndListPages(t *testing.T) {
	h := newHandler(t, "")
	body := event(goodID, "task", "2026-01-01T10:00:00Z", `{"day":1}`)
	for range 2 {
		if w := do(h, "POST", "/api/events", body); w.Code != 204 {
			t.Fatalf("append: %d %s", w.Code, w.Body)
		}
	}
	got := do(h, "GET", "/api/events", "").Body.String()
	if strings.Count(got, goodID) != 1 || !strings.Contains(got, `{"day":1}`) {
		t.Fatalf("list: %s", got)
	}
	if got := do(h, "GET", "/api/events?since=1", "").Body.String(); !strings.Contains(got, `"events":[]`) {
		t.Fatalf("since: %s", got)
	}
	if w := do(h, "DELETE", "/api/events", ""); w.Code != 204 {
		t.Fatalf("delete: %d", w.Code)
	}
	if got := do(h, "GET", "/api/events", "").Body.String(); strings.Contains(got, goodID) {
		t.Fatalf("nach delete: %s", got)
	}
}

func TestRejectsInvalidEvents(t *testing.T) {
	h := newHandler(t, "")
	at := "2026-01-01T10:00:00Z"
	for name, body := range map[string]string{
		"id":    event("x", "task", at, `{}`),
		"type":  event(goodID, "evil", at, `{}`),
		"at":    event(goodID, "task", "gestern", `{}`),
		"data":  event(goodID, "task", at, `[]`),
		"json":  `{`,
		"batch": `{"events":[` + strings.TrimSuffix(strings.Repeat(`{},`, maxBatch+1), ",") + `]}`,
	} {
		if w := do(h, "POST", "/api/events", body); w.Code != 400 {
			t.Errorf("%s: %d", name, w.Code)
		}
	}
	if w := do(h, "POST", "/api/events", `{"events":["`+strings.Repeat("a", maxBody)+`"]}`); w.Code != 413 {
		t.Errorf("groß: %d", w.Code)
	}
}

func TestAccessControl(t *testing.T) {
	open, locked := newHandler(t, ""), newHandler(t, "geheim")
	cases := []struct {
		name string
		h    http.Handler
		m    string
		hdr  []string
		want int
	}{
		{"rebinding", open, "GET", []string{"Host", "evil.example"}, 403},
		{"loopback v6", open, "GET", []string{"Host", "[::1]:8365"}, 200},
		{"cross-origin", open, "DELETE", []string{"Origin", "https://evil.example"}, 403},
		{"ohne token", locked, "GET", nil, 401},
		{"falsches token", locked, "GET", []string{"Authorization", "Bearer nope"}, 401},
		{"token", locked, "GET", []string{"Authorization", "Bearer geheim", "Host", "pi.lan"}, 200},
	}
	for _, c := range cases {
		if w := do(c.h, c.m, "/api/events", "", c.hdr...); w.Code != c.want {
			t.Errorf("%s: got %d want %d", c.name, w.Code, c.want)
		}
	}
}

func TestServesFrontend(t *testing.T) {
	w := do(newHandler(t, ""), "GET", "/", "")
	b, _ := io.ReadAll(w.Body)
	if w.Code != 200 || string(b) != "hallo" || w.Header().Get("Content-Security-Policy") == "" {
		t.Fatalf("%d %q", w.Code, b)
	}
}
