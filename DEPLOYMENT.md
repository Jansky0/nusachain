# Panduan Deployment NusaChain

Dokumen ini menjelaskan konfigurasi environment **development**, **staging**, dan **production** untuk ketiga komponen NusaChain (`backend-pabw`, `frontend-pabw`, `mobile-dppb`). **Jangan pernah** commit file `.env`, keystore `.jks`, atau kredensial production ke GitHub.

---

## 1. Backend Laravel (`backend-pabw`)

1. Salin `deploy/backend.env.production.example` menjadi `backend-pabw/.env`, lalu isi `APP_KEY`, `DB_*`, `CORS_ALLOWED_ORIGINS`, `SANCTUM_TOKEN_EXPIRATION` (default `480` menit / 8 jam), dan `ADMIN_*`.
2. Instal dependensi & optimize:
   ```bash
   composer install --no-dev --optimize-autoloader
   php artisan key:generate
   php artisan migrate --force
   php artisan db:seed --class=ProductionAdminSeeder --force
   php artisan config:cache
   php artisan route:cache
   php artisan view:cache
   ```
   > **Catatan:** `DatabaseSeeder` demo **diblokir** otomatis di `APP_ENV=production`. Gunakan hanya `ProductionAdminSeeder` untuk membuat akun admin pertama dari environment variables.
3. Pastikan permission direktori `storage/` dan `bootstrap/cache/` dapat ditulis oleh user web server (`www-data`), dan backup rutin:
   - Database: `mysqldump` harian terenkripsi ke penyimpanan terpisah.
   - Lampiran persisten: `storage/app/private/bukti_harga`, `storage/app/private/bukti_tindak_lanjut`, `storage/app/private/ews_dokumen`.
4. Monitoring & health check:
   - `GET /api/health` → mengembalikan `200` (`status: ok`, `database: connected`) atau `503` bila database terputus.
   - Log aplikasi tersimpan per hari (`LOG_CHANNEL=daily`).
   - Audit keamanan tersimpan di tabel `audit_logs` (dapat dilihat admin di `GET /api/audit-logs`).
5. Konfigurasi web server: gunakan contoh di `deploy/nginx-nusachain.conf` dengan HTTPS (Certbot / Let's Encrypt).

---

## 2. Frontend Command Center (`frontend-pabw`)

1. Atur environment variable:
   ```env
   VITE_API_URL=https://nusachain.sikc.my.id/api
   ```
2. Build production:
   ```bash
   npm ci
   npm run lint
   npm run build
   ```
3. Hasil build ada di `frontend-pabw/dist/`.
   - Jika memakai **Vercel**, file `frontend-pabw/vercel.json` sudah menyediakan SPA fallback rewrite dan header keamanan (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`).
   - Jika memakai **Nginx VPS**, gunakan `deploy/nginx-nusachain.conf` agar refresh di route `/armada`, `/aduan/:id`, dll. tetap mengarah ke `index.html`.

---

## 3. Mobile Citizen App (`mobile-dppb`)

1. **HTTPS Only pada Release**:
   - `android/app/src/main/AndroidManifest.xml` sudah diset `android:usesCleartextTraffic="false"`.
   - HTTP lokal hanya diizinkan pada `android/app/src/debug/AndroidManifest.xml`.
   - Menu pengaturan server developer (`Pengaturan Server API`) otomatis **disembunyikan** di mode release (`!kReleaseMode`).
2. **Release Signing Android (tanpa commit secret)**:
   - Buat keystore lokal di luar repository:
     ```bash
     keytool -genkey -v -keystore ~/nusachain-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias nusachain
     ```
   - Buat `mobile-dppb/android/key.properties` (pastikan di-ignore Git):
     ```properties
     storePassword=ISI_PASSWORD_AMAN
     keyPassword=ISI_PASSWORD_AMAN
     keyAlias=nusachain
     storeFile=/path/aman/nusachain-release.jks
     ```
3. **Build Release APK / AAB**:
   ```bash
   flutter pub get
   flutter analyze --no-fatal-infos
   flutter test
   flutter build apk --release --dart-define=API_BASE_URL=https://nusachain.sikc.my.id/api/v1
   flutter build appbundle --release --dart-define=API_BASE_URL=https://nusachain.sikc.my.id/api/v1
   ```

---

## 4. Evaluasi Penyimpanan Sesi Web (`sessionStorage` vs Sanctum Cookie)

- **Implementasi saat ini (`sessionStorage` + Bearer Token 8 jam):** dipilih agar kompatibel sekaligus dengan deployment SPA lintas domain (misal Vercel + VPS API) maupun klien mobile Flutter Sanctum tanpa perubahan arsitektur autentikasi. Risiko sisa: token masih dapat diakses oleh JavaScript bila terjadi celah XSS (dimitigasi dengan zero `dangerouslySetInnerHTML`, escaping React, CSP/security headers, dan pencabutan token otomatis saat logout/nonaktif).
- **Opsi penguatan tambahan (same-origin):** bila React dan Laravel dijalankan di domain/subdomain induk yang sama (misal `https://nusachain.sikc.my.id` + `/api`), dapat beralih ke **Sanctum Stateful Cookie** (`HttpOnly`, `Secure`, `SameSite=Lax`, CSRF `/sanctum/csrf-cookie`).

---

## 5. Rollback & Pemisahan Staging vs Production

- **Staging** menggunakan database, `APP_URL`, `CORS_ALLOWED_ORIGINS`, dan folder `storage/` terpisah dari production.
- **Hasil uji upgrade & restore lokal (SQLite terisolasi):**
  - Upgrade migrasi `2026_12_25_000001_production_hardening_nusachain.php` (tanpa `migrate:fresh`): **16,64 ms** (`303 ms` wall clock).
  - Restore backup DB + lampiran ke direktori terpisah: **terverifikasi utuh** (`users`, `komoditas_hargas`, `aduan_hargas`, nomor telepon, dan file lampiran).
- **Prosedur Rollback jika migrasi bermasalah:**
  1. Aktifkan maintenance mode (`php artisan down`).
  2. Kembalikan kode ke commit stabil sebelumnya.
  3. Restore snapshot database (`mysql < backup.sql`) dan direktori `storage/app/private/`.
  4. Bersihkan cache (`php artisan optimize:clear`) lalu `php artisan up`.

---

## 6. Checklist Sebelum Go-Live
- [x] Jalankan `composer audit` & perbarui paket PHP (`74 advisories → 0 advisories`).
- [ ] Terima lisensi Android SDK (`flutter doctor --android-licenses`), siapkan `mobile-dppb/android/key.properties`, dan verifikasi artefak APK/AAB bertanda tangan resmi.
- [ ] Jalankan uji beban/concurrency paralel langsung di **MySQL production-equivalent** (uji lokal sejauh ini memakai SQLite).
- [ ] Ganti semua kredensial development; pastikan tidak ada akun demo di database production.
- [ ] Pastikan `APP_DEBUG=false`, `APP_ENV=production`, dan HTTPS aktif.
- [ ] Konfigurasi cron/scheduler untuk backup harian `mysqldump` + `storage/app/private/` serta monitoring uptime `/api/health`.
