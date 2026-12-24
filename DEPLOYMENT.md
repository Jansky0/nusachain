# Panduan Deployment NusaChain

Dokumen ini menjelaskan konfigurasi environment **development**, **staging**, dan **production** untuk ketiga komponen NusaChain (`backend-pabw`, `frontend-pabw`, `mobile-dppb`). **Jangan pernah** commit file `.env`, keystore `.jks`, `android/key.properties`, atau kredensial production ke GitHub.

---

## 1. Backend Laravel (`backend-pabw`)

1. Salin `deploy/backend.env.production.example` menjadi `backend-pabw/.env`, lalu isi `APP_KEY`, `APP_ENV=production`, `APP_DEBUG=false`, `DB_*`, `CORS_ALLOWED_ORIGINS`, `SANCTUM_TOKEN_EXPIRATION` (default `480` menit / 8 jam), dan `ADMIN_*`.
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
3. **Perilaku Harga Acuan & Privasi Tiket (terbaru sejak migrasi `2026_12_25_100001`):**
   - `ReferencePriceResolver` mencocokkan komoditas secara ketat berdasarkan `wilayah` + `nama_komoditas` + `satuan` + periode berlaku (`tanggal_berlaku_acuan` s.d. `tanggal_berakhir_acuan`). Nilai `het_acuan` dari klien **selalu diabaikan**. Bila tidak tersedia/ambigu, `het_acuan` disimpan `NULL` dengan status `Belum Tersedia` / `Ambigu` tanpa kesimpulan pelanggaran otomatis.
   - `POST /api/v1/aduan` menerbitkan `tracking_token` acak (48 hex) **satu kali** (disimpan dalam bentuk hash SHA-256 pada kolom `tracking_token_hash`). Pemilik tiket memantau status lewat `GET /api/v1/aduan/track/{token}` yang mengembalikan `OwnerAduanResource`. Daftar publik `GET /api/v1/aduan` menggunakan `PublicAduanResource` (tanpa PII, `keterangan`, `id` internal, atau URL lampiran).
   - Idempotency menggunakan `payload_hash` kanonis (termasuk `foto_sha256` isi lampiran) dan penanganan race condition `QueryException` (`23000`/`23505`) baik pada `POST /api/v1/aduan` maupun `POST /api/logistik/{id}/terima-pasokan`.
4. **Backup & Pemulihan Wajib:**
   - Database harian: `mysqldump --single-transaction --routines --triggers`.
   - Lampiran persisten: `storage/app/private/bukti_harga`, `storage/app/private/bukti_tindak_lanjut`, `storage/app/private/ews_dokumen`.
   - **Verifikasi upgrade, backup, restore, dan concurrency paralel pada MySQL target** sebelum go-live:
     ```bash
     MYSQL_HOST=127.0.0.1 MYSQL_PORT=3306 MYSQL_DATABASE=nusachain_upgrade_test \
       MYSQL_RESTORE_DATABASE=nusachain_restore_test MYSQL_USERNAME=root MYSQL_PASSWORD=... \
       bash scripts/verify_mysql_upgrade_and_restore.sh

     DB_CONNECTION=mysql DB_HOST=127.0.0.1 DB_PORT=3306 DB_DATABASE=nusachain_upgrade_test \
       DB_USERNAME=root DB_PASSWORD=... php scripts/verify_parallel_concurrency.php
     ```
5. Monitoring & health check:
   - `GET /api/health` → `200` (`status: ok`, `database: connected`) atau `503` bila database terputus.
   - Audit keamanan tercatat di tabel `audit_logs` (khusus Admin melalui `GET /api/audit-logs`, tanpa password/token/PII mentah).
6. Konfigurasi web server: gunakan `deploy/nginx-nusachain.conf` dengan HTTPS (Certbot / Let's Encrypt).

---

## 2. Frontend Command Center (`frontend-pabw`)

1. Atur environment variable (perhatikan nama variabel **`VITE_API_URL`**):
   ```env
   VITE_API_URL=https://nusachain.sikc.my.id/api
   ```
   > **Catatan:** Tombol quick-fill akun demo pada `LoginPage.jsx` otomatis **disembunyikan** di production build (`import.meta.env.DEV`).
2. Build production:
   ```bash
   npm ci
   npm audit --audit-level=high
   npm run lint
   npm run build
   ```
3. Hasil build di `frontend-pabw/dist/`:
   - **Vercel:** `frontend-pabw/vercel.json` menyediakan SPA fallback rewrite dan security headers.
   - **Nginx VPS:** gunakan `deploy/nginx-nusachain.conf` agar refresh pada `/armada`, `/aduan/:id`, `/audit-logs` tetap mengarah ke `index.html`.
4. **Pengujian E2E & regresi visual (Playwright):**
   ```bash
   API_URL=http://127.0.0.1:8011 WEB_URL=http://127.0.0.1:4173 node scripts/e2e_web_playwright.mjs
   ```

---

## 3. Mobile Citizen App (`mobile-dppb`)

1. **HTTPS Only & Tanpa Menu Developer di Release:**
   - `android/app/src/main/AndroidManifest.xml` menetapkan `android:usesCleartextTraffic="false"`.
   - Menu pengaturan URL server otomatis disembunyikan saat `kReleaseMode`.
2. **Antrean Offline Transaksional (SQLite):**
   - Draf, `client_submission_id` UUID acak, `requires_photo`, `foto_sha256`, dan lampiran file privat disimpan **sebelum** request HTTP pertama (`OfflineQueueDb` + `OfflineAttachmentStore`).
   - Antrean lama berbasis `SharedPreferences` Base64/path dimigrasikan secara idempoten dan diverifikasi sebelum key lama dihapus.
   - Tiket terkonfirmasi beserta `tracking_token` disimpan di tabel `saved_tickets` sehingga warga tetap dapat memantau status di bagian **Tiket Saya**.
3. **Release Signing Android (tanpa fallback debug):**
   - Fallback `signingConfigs.getByName("debug")` pada `buildTypes.release` **telah dihapus** di `mobile-dppb/android/app/build.gradle.kts`.
   - Build `assembleRelease` / `bundleRelease` tanpa `mobile-dppb/android/key.properties` lengkap (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`) akan **gagal eksplisit** dengan `GradleException` tanpa membocorkan secret.
   - Siapkan keystore di luar repository, lalu buat `mobile-dppb/android/key.properties` (di-ignore Git):
     ```properties
     storePassword=ISI_PASSWORD_AMAN
     keyPassword=ISI_PASSWORD_AMAN
     keyAlias=nusachain
     storeFile=/path/aman/nusachain-release.jks
     ```
4. **Perintah Build Release (lingkungan resmi & berlisensi):**
   ```bash
   flutter doctor --android-licenses   # dijalankan pemilik lingkungan resmi
   flutter pub get
   flutter analyze --no-fatal-infos
   flutter test
   flutter build apk --release --dart-define=API_BASE_URL=https://nusachain.sikc.my.id/api/v1
   flutter build appbundle --release --dart-define=API_BASE_URL=https://nusachain.sikc.my.id/api/v1
   ```
5. **Integrasi Perangkat/Emulator (opsional saat emulator siap):**
   ```bash
   flutter test integration_test/app_test.dart --dart-define=API_BASE_URL=http://10.0.2.2:8000/api/v1
   ```

---

## 4. Evaluasi Penyimpanan Sesi Web (`sessionStorage` vs Sanctum Cookie)

- **Implementasi saat ini (`sessionStorage` + Bearer Token 8 jam):** kompatibel untuk deployment SPA lintas domain maupun klien Flutter tanpa perubahan arsitektur. Risiko sisa: potensi eksposur token bila terjadi XSS (dimitigasi dengan React escaping, tanpa `dangerouslySetInnerHTML`, security headers, pencabutan token otomatis saat logout/nonaktif).
- **Opsi penguatan tambahan (same-origin):** bila React & Laravel berada di domain/subdomain induk yang sama, disarankan beralih ke Sanctum Stateful Cookie (`HttpOnly`, `Secure`, `SameSite=Lax`, CSRF).

---

## 5. Prosedur Rollback Migrasi

1. Aktifkan maintenance mode (`php artisan down`).
2. Kembalikan kode ke commit stabil sebelumnya.
3. Restore snapshot database (`mysql < backup.sql`) dan direktori `storage/app/private/`.
4. Bersihkan cache (`php artisan optimize:clear`) lalu `php artisan up`.
   > Jangan pernah menjalankan `php artisan migrate:fresh` pada database staging/production yang berisi data yang perlu dipertahankan.

---

## 6. Checklist Sebelum Go-Live Produksi
- [x] `composer audit` bersih (`0` advisories) dan `npm audit --audit-level=high` bersih (`0` vulnerabilities).
- [x] Fallback debug signing Android dihapus; `LoginPage` demo quick-fill dibatasi `import.meta.env.DEV`.
- [ ] Jalankan `scripts/verify_mysql_upgrade_and_restore.sh` dan `scripts/verify_parallel_concurrency.php` pada **MySQL 8.4** (lokal tidak memiliki `mysqld`/`docker`).
- [ ] Terima lisensi Android SDK (`flutter doctor --android-licenses`), siapkan `key.properties` resmi, bangun serta verifikasi sertifikat APK/AAB, dan uji pada perangkat/emulator fisik.
- [ ] Pastikan seluruh job `.github/workflows/ci.yml` hijau pada GitHub Actions remote setelah pemilik proyek menyetujui push.
- [ ] Pastikan `APP_DEBUG=false`, `APP_ENV=production`, HTTPS aktif, dan tidak ada akun demo di DB produksi.
