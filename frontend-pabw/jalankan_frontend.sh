#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo "Menjalankan NusaChain Frontend (ReactJS + Vite + Tailwind CSS v4) di http://localhost:5173 ..."
npm run dev -- --host
