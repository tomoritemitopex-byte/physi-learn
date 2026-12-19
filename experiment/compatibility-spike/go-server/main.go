package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

type Lesson struct {
	Slug  string `json:"slug"`
	Title string `json:"title"`
	Topic string `json:"topic"`
}

type LessonRepo interface {
	GetBySlug(slug string) (Lesson, bool)
}

type UserRepo interface {
	Verify(username, password string) (userId string, ok bool)
}

type InMemoryLessonRepo struct{ lessons map[string]Lesson }

func (r InMemoryLessonRepo) GetBySlug(slug string) (Lesson, bool) {
	l, ok := r.lessons[slug]
	return l, ok
}

type InMemoryUserRepo struct {
	users    map[string]string
	password map[string]string
}

func (r InMemoryUserRepo) Verify(username, password string) (string, bool) {
	salt, ok := r.users[username]
	if !ok {
		return "", false
	}
	sum := sha256.Sum256([]byte(salt + ":" + password))
	stored, ok := r.password[username]
	if !ok {
		return "", false
	}
	if subtle.ConstantTimeCompare([]byte(hex.EncodeToString(sum[:])), []byte(stored)) != 1 {
		return "", false
	}
	return username, true
}

type SessionSigner struct {
	key    []byte
	cookie string
	ttl    int
}

func (s SessionSigner) sign(userId string, expiresAt int64) string {
	mac := hmac.New(sha256.New, s.key)
	fmt.Fprintf(mac, "%s.%d", userId, expiresAt)
	return hex.EncodeToString(mac.Sum(nil))
}

func (s SessionSigner) issue(userId string) string {
	expiresAt := time.Now().Add(time.Duration(s.ttl) * time.Second).Unix()
	return fmt.Sprintf("%s=%s.%d.%s; Path=/; HttpOnly; SameSite=Lax; Max-Age=%d", s.cookie, userId, expiresAt, s.sign(userId, expiresAt), s.ttl)
}

func (s SessionSigner) clear() string {
	return fmt.Sprintf("%s=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0", s.cookie)
}

func (s SessionSigner) verify(token string) (string, bool) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return "", false
	}
	userId, expiresRaw, mac := parts[0], parts[1], parts[2]
	if userId == "" {
		return "", false
	}
	expiresAt, err := strconv.ParseInt(expiresRaw, 10, 64)
	if err != nil {
		return "", false
	}
	expected := s.sign(userId, expiresAt)
	if subtle.ConstantTimeCompare([]byte(mac), []byte(expected)) != 1 {
		return "", false
	}
	if time.Now().Unix() > expiresAt {
		return "", false
	}
	return userId, true
}

func sessionTokenFromCookie(r *http.Request, cookieName string) string {
	for _, c := range strings.Split(r.Header.Get("Cookie"), ";") {
		c = strings.TrimSpace(c)
		if strings.HasPrefix(c, cookieName+"=") {
			value, err := url.QueryUnescape(c[len(cookieName)+1:])
			if err != nil {
				return ""
			}
			return value
		}
	}
	return ""
}

func writeJSON(w http.ResponseWriter, status int, body string) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	w.Write([]byte(body))
}

const maxLoginBodyBytes = 64 << 10

func main() {
	fixturesPath := flag.String("fixtures", "", "path to fixtures.json")
	addr := flag.String("addr", "127.0.0.1:18601", "listen address")
	flag.Parse()
	if *fixturesPath == "" {
		log.Fatal("-fixtures is required")
	}
	raw, err := os.ReadFile(*fixturesPath)
	if err != nil {
		log.Fatal(err)
	}
	var fxAll struct {
		FakeKeyHex string `json:"fake_hmac_key_hex"`
		Cookie     string `json:"session_cookie"`
		TTL        int    `json:"session_ttl_seconds"`
		Lesson     Lesson `json:"lesson"`
		Users      []struct {
			UserId          string `json:"userId"`
			Salt            string `json:"salt"`
			PasswordHashHex string `json:"password_hash_hex"`
		} `json:"users"`
	}
	if err := json.Unmarshal(raw, &fxAll); err != nil {
		log.Fatal(err)
	}
	lessonRepo := InMemoryLessonRepo{lessons: map[string]Lesson{fxAll.Lesson.Slug: fxAll.Lesson}}
	userRepo := InMemoryUserRepo{users: map[string]string{}, password: map[string]string{}}
	for _, u := range fxAll.Users {
		userRepo.users[u.UserId] = u.Salt
		userRepo.password[u.UserId] = u.PasswordHashHex
	}
	signerKey, err := hex.DecodeString(fxAll.FakeKeyHex)
	if err != nil {
		log.Fatal(err)
	}
	signer := SessionSigner{key: signerKey, cookie: fxAll.Cookie, ttl: fxAll.TTL}

	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 404, `{"error":"not found"}`)
	})
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", "GET")
			writeJSON(w, 405, `{"error":"method not allowed"}`)
			return
		}
		writeJSON(w, 200, `{"status":"ok"}`)
	})
	mux.HandleFunc("/api/sample-lesson", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", "GET")
			writeJSON(w, 405, `{"error":"method not allowed"}`)
			return
		}
		lesson, ok := lessonRepo.GetBySlug("sample-circuit-reasoning")
		if !ok {
			writeJSON(w, 500, `{"error":"fixture missing"}`)
			return
		}
		b, _ := json.Marshal(lesson)
		writeJSON(w, 200, string(b))
	})
	mux.HandleFunc("/api/auth/login", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST")
			writeJSON(w, 405, `{"error":"method not allowed"}`)
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, maxLoginBodyBytes)
		var body struct {
			Username string `json:"username"`
			Password string `json:"password"`
		}
		dec := json.NewDecoder(r.Body)
		if err := dec.Decode(&body); err != nil {
			var maxErr *http.MaxBytesError
			if errors.As(err, &maxErr) {
				writeJSON(w, 413, `{"error":"payload too large"}`)
			} else {
				writeJSON(w, 400, `{"error":"malformed json"}`)
			}
			return
		}
		userId, ok := userRepo.Verify(body.Username, body.Password)
		if !ok {
			writeJSON(w, 401, `{"error":"invalid credentials"}`)
			return
		}
		w.Header().Add("Set-Cookie", signer.issue(userId))
		writeJSON(w, 200, fmt.Sprintf(`{"ok":true,"userId":%q,"demo":true}`, userId))
	})
	mux.HandleFunc("/api/auth/session", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", "GET")
			writeJSON(w, 405, `{"error":"method not allowed"}`)
			return
		}
		userId, ok := signer.verify(sessionTokenFromCookie(r, fxAll.Cookie))
		if !ok {
			writeJSON(w, 401, `{"error":"unauthorized"}`)
			return
		}
		writeJSON(w, 200, fmt.Sprintf(`{"userId":%q,"demo":true}`, userId))
	})
	mux.HandleFunc("/api/auth/logout", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST")
			writeJSON(w, 405, `{"error":"method not allowed"}`)
			return
		}
		w.Header().Add("Set-Cookie", signer.clear())
		writeJSON(w, 200, `{"ok":true,"note":"stateless demo: no server-side revocation"}`)
	})
	server := &http.Server{Addr: *addr, Handler: mux, ReadHeaderTimeout: 5 * time.Second}
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
