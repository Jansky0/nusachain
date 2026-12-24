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

## 4. Checklist Sebelum Go-Live
- [ ] Jalankan `composer audit` & perbarui paket PHP yang memiliki advisory keamanan.
- [ ] Ganti semua kredensial development; pastikan tidak ada akun demo di database production.
- [ ] Pastikan `APP_DEBUG=false`, `APP_ENV=production`, dan HTTPS aktif.
- [ ] Uji end-to-end: lapor harga dari HP → verifikasi & tindak lanjut di Command Center → cek pembaruan status publik & penerimaan pasokan.
