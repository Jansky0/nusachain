# Panduan Deployment NusaChain

Dokumen ini menjelaskan konfigurasi environment **development**, **staging**, dan **production** untuk ketiga komponen NusaChain (`backend-pabw`, `frontend-pabw`, `mobile-dppb`). **Jangan pernah** commit file `.env`, keystore `.jks`, `android/key.properties`, atau kredensial production ke GitHub.

---

## 1. Backend Laravel (`backend-pabw`)

1. Salin `deploy/backend.env.production.example` menjadi `backend-pabw/.env`, lalu isi `APP_KEY`, `APP_ENV=production`, `APP_DEBUG=false`, `APP_TIMEZONE=Asia/Jakarta`, `DB_*` (`DB_CHARSET=utf8mb4`), `CORS_ALLOWED_ORIGINS`, `TRUSTED_PROXIES=127.0.0.1`, `LOG_DAILY_DAYS=30`, `QUEUE_CONNECTION=sync`, `SANCTUM_TOKEN_EXPIRATION` (default `480` menit / 8 jam), dan `ADMIN_*`.
   > **Queue worker & scheduler:** arsitektur saat ini memproses seluruh permintaan secara sinkron (`QUEUE_CONNECTION=sync`) tanpa job terjadwal wajib. Jika kelak menambahkan async job, ubah ke `QUEUE_CONNECTION=database` dan aktifkan Supervisor worker.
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
   > **Catatan:** `DatabaseSeeder` demo **diblokir** otomatis di `APP_ENV=production`. Gunakan hanya `ProductionAdminSeeder` untuk membuat akun admin pertama dari environment variables. Jika membutuhkan data awal tampilan (kapal, komoditas, aduan contoh, berita, log EWS) **tanpa** membuat akun demo berpassword lemah, jalankan `php artisan db:seed --class=ShowcaseDataSeeder --force` setelah `ProductionAdminSeeder`.
3. **Perilaku Harga Acuan & Privasi Tiket (terbaru sejak migrasi `2026_12_25_100001`):**
   - `ReferencePriceResolver` mencocokkan komoditas secara ketat berdasarkan `wilayah` + `nama_komoditas` + `satuan` + periode berlaku (`tanggal_berlaku_acuan` s.d. `tanggal_berakhir_acuan`). Nilai `het_acuan` dari klien **selalu diabaikan**. Bila tidak tersedia/ambigu, `het_acuan` disimpan `NULL` dengan status `Belum Tersedia` / `Ambigu` tanpa kesimpulan pelanggaran otomatis.
   - Flutter membuat rahasia acak 32 byte per draf dan menyimpannya sebelum POST pertama. Kirim ulang isi laporan, ID, foto dan header `X-Submission-Proof` yang sama jika respons terputus. Backend memeriksa kecocokan isi dan hash token sebelum memulihkan akses. Tanpa bukti yang benar, respons duplikat hanya berisi data publik. Laporan lama yang sudah masuk tanpa bukti ini tidak bisa dipulihkan otomatis bila token pertama hilang.
   - Pertahankan `APP_KEY` yang sama di seluruh replika. Rotasi kunci memengaruhi pemulihan respons yang hilang. Simpan token dan bukti secara privat. Gunakan HTTPS serta samarkan header, URL pelacakan dan log akses proxy. Daftar publik menggunakan `PublicAduanResource`. Pemilik membaca status melalui `GET /api/v1/aduan/track` dengan `Authorization: Bearer <tracking_token>`. Rute lama tetap tersedia selama transisi. Rilis backend sebelum memperbarui Flutter.
   - Idempotency menggunakan `payload_hash` kanonis (termasuk `foto_sha256` isi lampiran) dan penanganan race condition `QueryException` (`23000`/`23505`) baik pada `POST /api/v1/aduan` maupun `POST /api/logistik/{id}/terima-pasokan`.
4. **Backup & Pemulihan Wajib:**
   - Backup produksi harian (DB + lampiran privat + SHA-256 + retensi 14 hari): `deploy/backup-nusachain.sh` (`bash deploy/backup-nusachain.sh`).
   - Database harian: `mysqldump --single-transaction --routines --triggers`.
   - Lampiran persisten: `storage/app/private/bukti_harga`, `storage/app/private/bukti_tindak_lanjut`, `storage/app/private/ews_dokumen`.
   - Verifikasi pada instance database lokal khusus pengujian dengan akun `nc_test` (dibatasi ke skema `nctest%`, serta `nusachain_mariadb_test` untuk PHPUnit MariaDB). Pasok `MYSQL_PASSWORD` / `MARIADB_PASSWORD` dan `DB_PASSWORD` melalui lingkungan uji. Jangan tetapkan `DB_DATABASE`, `DB_URL`, `MYSQL_DATABASE`, `MYSQL_RESTORE_DATABASE`, `MARIADB_DATABASE`, atau `MARIADB_RESTORE_DATABASE` untuk skrip upgrade/restore/concurrency karena setiap skrip membuat nama acak dan hanya membersihkan skema yang berhasil dibuatnya. Uji ini menggunakan data sintetis; verifikasi backup operasional tetap dilakukan tersendiri.

     | Database | Kegunaan |
     | :--- | :--- |
     | SQLite Mobile | Penyimpanan antrean offline dan tiket lokal di aplikasi Flutter |
     | SQLite CI | PHPUnit dan pengujian cepat terisolasi |
     | MySQL 8.4 CI | Pengujian kompatibilitas tambahan (upgrade, backup, restore, concurrency) |
     | MariaDB 10.11 CI | Pengujian kompatibilitas mesin database produksi (PHPUnit, upgrade, backup, restore, concurrency) |
     | MariaDB Production | Penyimpanan utama aplikasi di CloudPanel VPS (`MariaDB 10.11.14`) |

     ```bash
     # SQLite
     cd backend-pabw && php artisan test && cd ..
     DB_CONNECTION=sqlite php scripts/verify_parallel_concurrency.php

     # MySQL 8.4
     MYSQL_HOST=127.0.0.1 MYSQL_USERNAME=nc_test bash scripts/verify_mysql_upgrade_and_restore.sh
     DB_CONNECTION=mysql DB_HOST=127.0.0.1 DB_USERNAME=nc_test php scripts/verify_parallel_concurrency.php

     # MariaDB 10.11 (container lokal terisolasi; jangan arahkan ke DB produksi)
     cd backend-pabw && APP_ENV=testing DB_CONNECTION=mariadb DB_HOST=127.0.0.1 DB_PORT=3306 DB_DATABASE=nusachain_mariadb_test DB_USERNAME=nc_test EXPECT_MARIADB_SERIES=10.11 php artisan test --configuration=phpunit.mariadb.xml && cd ..
     APP_ENV=testing MARIADB_HOST=127.0.0.1 MARIADB_PORT=3306 MARIADB_USERNAME=nc_test EXPECT_MARIADB_SERIES=10.11 bash scripts/verify_mariadb_upgrade_and_restore.sh
     APP_ENV=testing DB_CONNECTION=mariadb DB_HOST=127.0.0.1 DB_PORT=3306 DB_USERNAME=nc_test EXPECT_MARIADB_SERIES=10.11 php scripts/verify_parallel_concurrency.php
     ```
     > **Catatan batas pengujian CI:** Job `backend-mariadb` menjalankan container resmi `mariadb:10.11` pada runner Ubuntu untuk menguji kompatibilitas seri 10.11 (PHPUnit penuh, migrasi upgrade/rollback, `mariadb-dump`/restore, FK integrity, dan konkurensi paralel). Lingkungan CI ini tidak identik 1:1 dengan konfigurasi OS, patch minor (`10.11.14`), maupun tuning server pada CloudPanel VPS produksi, dan CI tidak pernah terhubung ke database produksi.
5. Monitoring & health check:
   - `GET /api/health` → `200` (`status: ok`, `database: connected`) atau `503` bila database terputus.
   - Audit keamanan tercatat di tabel `audit_logs` (khusus Admin melalui `GET /api/audit-logs`, tanpa password/token/PII mentah).
6. Konfigurasi web server: gunakan `deploy/nginx-nusachain.conf` dengan HTTPS (Certbot / Let's Encrypt). Config tersebut meneruskan `HTTPS on` dan `HTTP_X_FORWARDED_PROTO https` ke PHP-FPM (dipasangkan dengan `TRUSTED_PROXIES=127.0.0.1`), menonaktifkan `access_log` pada path legacy `/api/v1/aduan/track/`, mematikan `server_tokens`, dan menambahkan header keamanan termasuk `Permissions-Policy`.

---

## 2. Frontend Command Center (`frontend-pabw`)

1. Salin `deploy/frontend.env.production.example` menjadi `frontend-pabw/.env.production`, lalu atur environment variable (perhatikan nama variabel **`VITE_API_URL`**):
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
   - Siapkan keystore di luar repository, lalu salin `mobile-dppb/android/key.properties.example` menjadi `mobile-dppb/android/key.properties` (sudah di-ignore Git bersama `*.jks`, `*.keystore`, `*.p12`, `*.pem`):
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
   - Untuk pengujian perangkat Android fisik, ikuti checklist manual di `deploy/mobile-physical-device-checklist.md`.
5. **Uji lintas aplikasi**. Jalankan Laravel dengan database sintetis yang sudah di-seed dan React preview yang mengarah ke API tersebut. Dari direktori `mobile-dppb`, jalankan tes host terlebih dahulu. Tes kedua memerlukan emulator Android. Gunakan port sesuai server lokal.
   ```bash
   flutter test --dart-define=TEST_API_URL=http://127.0.0.1:8011/api/v1 --dart-define=TEST_WEB_URL=http://127.0.0.1:4173 test/live_delivery_test.dart
   flutter test --dart-define=TEST_API_URL=http://10.0.2.2:8011/api/v1 integration_test/app_test.dart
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
- [x] Verifikasi MySQL 8.4 upgrade/restore/concurrency & GitHub Actions CI (`51721399259`, `4/4 PASSED`).
- [x] `deploy/backup-nusachain.sh`, `deploy/frontend.env.production.example`, `deploy/mobile-physical-device-checklist.md`, `mobile-dppb/android/key.properties.example`, `TRUSTED_PROXIES`, dan redaksi log Nginx tersedia.
- [ ] Terima lisensi Android SDK (`flutter doctor --android-licenses`), siapkan keystore & `key.properties` resmi, bangun serta verifikasi sertifikat APK/AAB (`apksigner verify`), dan jalankan checklist perangkat Android fisik (`deploy/mobile-physical-device-checklist.md`).
- [ ] Pastikan seluruh job `.github/workflows/ci.yml` tetap hijau setelah perubahan terbaru di-push.
- [ ] Konfigurasi VPS target: `APP_DEBUG=false`, `APP_ENV=production`, HTTPS, `TRUSTED_PROXIES`, cron `deploy/backup-nusachain.sh`, dan tidak ada akun demo di DB produksi.
