package main

import (
	"errors"
	"flag"
	"log"
	"net/http"
	"os"
)

var lesson []byte

func main() {
	dataPath := flag.String("data", "../contracts/sample-lesson.json", "path to sample lesson JSON")
	addr := flag.String("addr", "127.0.0.1:18501", "listen address")
	flag.Parse()
	b, err := os.ReadFile(*dataPath)
	if err != nil {
		log.Fatal(err)
	}
	lesson = b
	mux := http.NewServeMux()
	mux.HandleFunc("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"status":"ok"}`))
	})
	mux.HandleFunc("/api/sample-lesson", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write(lesson)
	})
	server := &http.Server{Addr: *addr, Handler: mux, ReadHeaderTimeout: 0}
	if err := server.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
