package main

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"time"
)

func main() {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"service": "vortex-go-events", "status": "ok"})
	})
	mux.HandleFunc("POST /internal/events", func(w http.ResponseWriter, r *http.Request) {
		defer r.Body.Close()
		var event map[string]any
		if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&event); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid event payload"})
			return
		}
		// Contract scaffold: persist/publish events before using this endpoint in production.
		writeJSON(w, http.StatusAccepted, map[string]any{
			"status": "accepted", "receivedAt": time.Now().UTC().Format(time.RFC3339),
		})
	})
	addr := os.Getenv("HOST")
	if addr == "" { addr = "0.0.0.0" }
	port := os.Getenv("PORT")
	if port == "" { port = "8092" }
	log.Printf("VORTEX Go event service listening on %s:%s", addr, port)
	log.Fatal(http.ListenAndServe(addr+":"+port, mux))
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
