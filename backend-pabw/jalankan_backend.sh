#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo "Menjalankan NusaChain Backend (Laravel 13 REST API + Sanctum) di http://127.0.0.1:8000 ..."
php artisan serve --host=0.0.0.0 --port=8000
