package main

import (
	"errors"
	"flag"
	"log"
	"net/http"
	"os"
	"time"
)

var lesson []byte

var healthBody = []byte(`{"status":"ok"}`)

func writeJSON(w http.ResponseWriter, status int, body []byte) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	w.Write(body)
}

func handler(w http.ResponseWriter, r *http.Request) {
	switch r.URL.Path {
	case "/health", "/api/sample-lesson":
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", "GET")
			writeJSON(w, http.StatusMethodNotAllowed, []byte(`{"error":"method not allowed"}`))
			return
		}
		if r.URL.Path == "/health" {
			writeJSON(w, http.StatusOK, healthBody)
		} else {
			writeJSON(w, http.StatusOK, lesson)
		}
	default:
		writeJSON(w, http.StatusNotFound, []byte(`{"error":"not found"}`))
	}
}

func main() {
	dataPath := flag.String("data", "", "path to sample lesson JSON")
	addr := flag.String("addr", "127.0.0.1:18501", "listen address")
	flag.Parse()
	if *dataPath == "" {
		log.Fatal("-data is required")
	}
	b, err := os.ReadFile(*dataPath)
	if err != nil {
		log.Fatal(err)
	}
	lesson = b
	server := &http.Server{
		Addr:              *addr,
		Handler:           http.HandlerFunc(handler),
		ReadHeaderTimeout: 5 * time.Second,
	}
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
