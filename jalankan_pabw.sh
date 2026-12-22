#!/usr/bin/env bash
set -e
ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"

cleanup() {
  echo ""
  echo "Menghentikan server Backend dan Frontend..."
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "============================================================"
echo "  NusaChain PABW — Separated Backend (8000) & Frontend (5173)"
echo "============================================================"

"$ROOT_DIR/backend-pabw/jalankan_backend.sh" &
BACKEND_PID=$!

"$ROOT_DIR/frontend-pabw/jalankan_frontend.sh" &
FRONTEND_PID=$!

wait "$BACKEND_PID" "$FRONTEND_PID"
