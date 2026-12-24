# Laporan Kesiapan Rilis NusaChain (`PRODUCTION_READINESS.md`)

- **Branch Kerja:** `audit/production-hardening` (tanpa merge, push, reset, amend, atau deployment live)
- **HEAD Awal Tinjauan:** `d05b309`
- **Commit Perbaikan Baru (9 commit atomik di atas `d05b309`):**
  - `377583d` — `fix(testing)`: untrack PDF test disk, ignore `storage/framework/testing/*`, tambah `tests/Unit/DomainRulesTest.php`
  - `9ac4ec7` — `fix(pricing)`: migrasi `2026_12_25_100001`, `ReferencePriceResolver`, snapshot historis & `het_acuan` nullable (backend, React, Flutter)
  - `19983d8` — `fix(privacy)`: 5 API Resource allowlist eksplisit, `tracking_token` SHA-256 + `GET /api/v1/aduan/track/{token}`, `PrivacyResourcesTest`
  - `aee76dd` — `fix(idempotency)`: `payload_hash` kanonis + `foto_sha256`, penanganan race `QueryException`, pembersihan file tanpa yatim, `SubmissionIdempotencyTest`
  - `8905d13` — `fix(mobile)`: `OfflineQueueDb` (SQLite transaksional + `saved_tickets`), `OfflineAttachmentStore` atomik + SHA-256, `ApiService` persist-before-HTTP & guard `Foto Hilang`/`409`/`422`, `offline_queue_test.dart`
  - `b4c66aa` — `test(db)`: `scripts/verify_mysql_upgrade_and_restore.sh`, `scripts/verify_parallel_concurrency.php`, dan perbaikan race duplikasi `nomor_referensi` pada `LogistikController::terimaPasokan` (`500 → 409`)
  - `379eac3` — `fix(android)`: hapus fallback `signingConfigs.getByName("debug")` pada build `release` dan tambah validasi eksplisit `GradleException`
  - `78283f1` — `test(e2e)`: `scripts/e2e_web_playwright.mjs`, `mobile-dppb/integration_test/app_test.dart`, perbaikan `RenderFlex` overflow `LaporPage` (`360×640 @ 1.6x`), pembatasan quick-fill demo `LoginPage` hanya `import.meta.env.DEV`, perbaikan `<select>` mobile `AduanPage`, dan bukti screenshot `docs/evidence/*.png`
  - `14ac26f` — `ci`: perluasan `.github/workflows/ci.yml` (`composer validate --strict`, `composer audit`, `npm audit --audit-level=high`, job `mysql:8.4` upgrade/restore/concurrency, Playwright E2E, build APK debug uji)
- **Versi Alat Lokal:** PHP `8.5.10`, Composer `2.10.3`, Node `v26.1.0`, npm `11.14.1`, Flutter `3.50.3` (stable, Dart `3.14.3`), Android SDK `36.0.0` (platform `android-37.0`, OpenJDK `25.0.3`, Gradle `9.3.1`), Google Chrome (Playwright), SQLite3. **Tidak tersedia lokal:** `docker`, `podman`, `mysqld`, `mariadbd`.

---

## 1. Perbandingan Sebelum vs Sesudah

| Area | Kondisi Awal (`d05b309`) | Kondisi Terbaru (`14ac26f`) |
| :--- | :--- | :--- |
| **Clean Checkout `php artisan test`** | **GAGAL (exit 2)**: `Test directory ".../tests/Unit" not found` | **LULUS (exit 0)**: `30/30 passed, 309 assertions (1322ms)` dari `git archive HEAD` |
| **Git Hygiene (`storage/framework/testing`)** | PDF test terlacak berstatus `D` + folder `bukti_harga/` untracked | PDF di-untrack (`git rm --cached`), file lokal pengguna tetap utuh, folder di-ignore `.gitignore`; 2× run test berturut-turut tidak mengotori `git status` |
| **Sumber Harga Acuan (`aduanStore`)** | Fallback longgar ke komoditas lain/wilayah lain | `ReferencePriceResolver` ketat (`wilayah`+`nama_komoditas`+`satuan`+periode), abaikan `het_acuan` klien, `HET` ≠ `HAP`, `Belum Tersedia`/`Ambigu` tanpa tuduhan otomatis |
| **Privasi API & Kepemilikan Tiket** | `makeHidden(...)` pada model mentah; `nama_pelapor` & `keterangan` ikut tampil publik | 5 API Resource allowlist eksplisit; `tracking_token` acak 48-hex (hash SHA-256) + `GET /api/v1/aduan/track/{token}` |
| **Idempotency & Race Condition** | Hanya bandingkan pasar/komoditas/harga; duplikasi `terima-pasokan` paralel → `500` | `payload_hash` kanonis + `foto_sha256`, hapus file saat konflik/rollback, `409 Conflict` paralel pada `aduanStore` & `terimaPasokan` |
| **Antrean Offline Flutter** | Metadata di `SharedPreferences` JSON | `OfflineQueueDb` (SQLite transaksional + `saved_tickets`), tulis foto & DB **sebelum** request pertama, migrasi Base64 idempoten terverifikasi, tahan `Foto Hilang`/`409`/`422`, `finally` reset flag |
| **Android Release Signing** | Fallback ke `signingConfigs.getByName("debug")` | Fallback dihapus; release tanpa `key.properties` lengkap gagal eksplisit via `GradleException` |
| **Demo Quick-Fill Login Web** | Selalu tampil di `LoginPage.jsx` | Dibatasi `import.meta.env.DEV` (tersembunyi di production build) |

---

## 2. Hasil Pengujian Aktual (Dieksekusi Ulang pada Sesi Ini)

| Pemeriksaan | Perintah Aktual | Hasil |
| :--- | :--- | :--- |
| **Reproduksi Clean Checkout `d05b309`** | `git archive d05b309` → `composer install` → `php artisan test` | `EXIT_CODE=2` (`Test directory ".../tests/Unit" not found`) |
| **Clean Checkout Final (`14ac26f`) — Backend** | `composer validate --strict --no-check-publish && composer install --no-interaction --prefer-dist && composer audit && php artisan test` | **LULUS**: valid, `No security vulnerability advisories found`, **30/30 passed (309 assertions, 1322ms)** |
| **Clean Checkout Final (`14ac26f`) — Frontend** | `npm ci && npm audit --audit-level=high && npm run lint && npm run build` | **LULUS**: `0 vulnerabilities`, `oxlint` **0 warnings / 0 errors**, build **234ms** (`index-CGgjn-kp.js` 288.80 kB) |
| **Clean Checkout Final (`14ac26f`) — Mobile** | `flutter pub get && flutter analyze --no-fatal-infos && timeout 60 flutter test` | **LULUS**: 0 error, 0 warning (17 pre-existing `info` migrasi `material_ui` & initializing formals), **18/18 passed** (termasuk 7 tes SQLite FFI crash/recovery/migration/concurrency & `LaporPage` `360×640 @ 1.6x`) |
| **Parallel Concurrency Lokal (SQLite)** | `DB_CONNECTION=sqlite DB_DATABASE=/tmp/nc_parallel_local.sqlite php scripts/verify_parallel_concurrency.php` | `[1]` duplikat ref `[201,422] stok=30 receipts=1 new_berita=1`, `[2]` 2 ref berbeda `[201,500] stok=45` (**contention lock SQLite, wajib diuji ulang di MySQL!**), `[3]` overflow `422`, `[4]` aduan paralel identik `[200,201] 1 row/1 history`, `[5]` aduan paralel konflik `[201,409] 1 row` |
| **Playwright API–Web E2E + Visual** | `VITE_API_URL=http://127.0.0.1:8011/api npm run build` + `node scripts/e2e_web_playwright.mjs` | **LULUS** (exit 0): Skenario A (stok rendah + foto + tracking token + receipt), B (stok cukup), C (penolakan beralasan + blokir `403` lintas wilayah + `het_acuan=null`). `Desktop overflow=false`. `Console errors count=1`. 8 screenshot di `docs/evidence/` terinspeksi visual; perbaikan `<select>` mobile `AduanPage.jsx` sudah diverifikasi ulang. |
| **Android Release Signing & Gradle Diagnostic** | `flutter doctor -v`; `timeout 90 ./gradlew :app:assembleRelease --no-daemon` & `--offline` | **TERBLOKIR**: proses cold Gradle 9.3.1 + OpenJDK 25.0.3 melewati batas 90s saat `:gradle:compileKotlin` (`RELEASE_EXIT=124`). `flutter doctor -v` mencatat lisensi Android SDK belum diterima, 2 biner `adb` (`/home/jansky/Android/Sdk/platform-tools/adb` & `/usr/bin/adb`), dan belum ada `android/key.properties`. |
| **MySQL 8.4 Upgrade / Restore / Concurrency** | `bash scripts/verify_mysql_upgrade_and_restore.sh` (hanya `bash -n` lokal) | **TERBLOKIR LOKAL**: `docker`, `podman`, `mysqld`, dan `mariadbd` tidak terpasang di mesin lokal. Sudah disiapkan sebagai job `backend-mysql` (`mysql:8.4`) di `.github/workflows/ci.yml`. |
| **Flutter Device/Emulator Full E2E** | `mobile-dppb/integration_test/app_test.dart` | **BELUM DIUJI**: skrip tersedia dan bebas error `flutter analyze`, namun belum dijalankan pada emulator/HP fisik karena lisensi Android belum diterima & build Gradle lambat/terhenti di OpenJDK 25. *(Beda dari E2E API–Web Playwright yang sudah lulus.)* |
| **GitHub Actions Remote CI** | `.github/workflows/ci.yml` | **BELUM DIUJI di remote**: dilarang melakukan push untuk memicu CI. |

---

## 3. Status Per Temuan Tinjauan

| # | Temuan | Status | Bukti & Catatan |
| :-: | :--- | :---: | :--- |
| 1 | Clean checkout & Git hygiene | **LULUS** | Reproduksi gagal `d05b309` (exit 2) → lulus `14ac26f` (30/30, 0 dirty files) |
| 2 | Sumber harga acuan otoritatif | **LULUS** | `ReferencePriceResolver`, `ReferencePriceResolverTest`, `ReferencePriceTest`, screenshot `aduan-detail-no-ref-desktop.png` |
| 3 | Privasi pelapor & akses tiket | **LULUS** | 5 allowlist Resource, `tracking_token` SHA-256, `PrivacyResourcesTest` |
| 4 | Duplikasi & konflik pengiriman | **LULUS** | `payload_hash` + `foto_sha256`, `SubmissionIdempotencyTest`, paralel SQLite `[200,201]` & `[201,409]` |
| 5 | Antrean offline Flutter tahan gangguan | **LULUS** | `OfflineQueueDb` SQLite, 7/7 tes `offline_queue_test.dart` (crash, lost response, disk full, Foto Hilang, migrasi idempoten, 409/422/503, concurrent sync) |
| 6 | Android release signing resmi | **TERBLOKIR** | Fallback debug **sudah dihapus** (`379eac3`); artefak bertanda tangan resmi menunggu lisensi Android, JDK 17/Gradle, dan `key.properties` pemilik proyek |
| 7 | Integrasi, upgrade, restore & concurrency MySQL | **TERBLOKIR** | Skrip siap & `LogistikController` diperbaiki (`b4c66aa`); lokal tidak memiliki `mysqld`/`docker` (SQLite `[2]` menunjukkan perlunya MySQL InnoDB nyata) |
| 8 | Integrasi penuh Flutter–Laravel–React & regresi visual | **LULUS (API–Web)** / **BELUM DIUJI (Device Flutter)** | Playwright API–Web + 8 screenshot lulus & `LaporPage` `360×640 @ 1.6x` lulus; `integration_test/app_test.dart` siap dijalankan saat emulator/device siap |
| 9 | CI & validasi clean checkout | **LULUS (Lokal)** / **BELUM DIUJI (Remote)** | `.github/workflows/ci.yml` diperluas (`14ac26f`); validasi lokal dari `git archive HEAD` lulus penuh |
| 10 | Pembaruan laporan berbasis bukti | **LULUS** | `DEPLOYMENT.md` & `PRODUCTION_READINESS.md` diperbarui dari hasil aktual sesi ini |

---

## 4. Keputusan Rilis (GO / NO-GO)

| Komponen | Staging | Produksi | Alasan |
| :--- | :---: | :---: | :--- |
| **`backend-pabw` (Laravel API)** | **GO** | **NO-GO** | Seluruh 30 tes keamanan/privasi/idempotency lulus, `composer audit` 0 advisory, clean checkout lulus; wajib lulus uji `mysql:8.4` upgrade/restore/concurrency sebelum produksi. |
| **`frontend-pabw` (React SPA)** | **GO** | **NO-GO (menunggu backend & CI remote)** | `oxlint` bersih, `npm audit` 0 vulnerability, build 234ms, demo login terbatas `DEV`, Playwright & visual responsif lulus. |
| **`mobile-dppb` (Flutter)** | **GO (uji internal)** | **NO-GO** | 18/18 tes (termasuk 7 SQLite FFI & 1.6x scale) lulus, cleartext HTTP mati di release, fallback debug dihapus; wajib APK/AAB bertanda tangan resmi + uji perangkat/emulator fisik. |
| **Sistem Keseluruhan** | **GO (Staging)** | **NO-GO (Produksi)** | Prasyarat wajib produksi belum lengkap: (1) MySQL 8.4 upgrade/restore/concurrency, (2) lisensi Android + signing key resmi + JDK 17 build APK/AAB + uji HP fisik, (3) hasil hijau GitHub Actions remote setelah izin push. |

### Blocker Tersisa, Penanggung Jawab & Cara Verifikasi
1. **Verifikasi MySQL 8.4 (Infra/DevOps & Backend Owner):** jalankan CI job `backend-mysql` (atau jalankan `scripts/verify_mysql_upgrade_and_restore.sh` & `scripts/verify_parallel_concurrency.php` terhadap MySQL 8.4 terisolasi) dan pastikan `[2]` menghasilkan `[201,201] stok=57`.
2. **Build Rilis Android Resmi & Uji Perangkat (Mobile/Project Owner):** gunakan JDK 17, selesaikan `flutter doctor --android-licenses`, siapkan keystore di luar repo + `mobile-dppb/android/key.properties`, bangun `apk`/`appbundle` `--release`, verifikasi sertifikat (`apksigner verify`), dan jalankan `flutter test integration_test/app_test.dart` pada perangkat/emulator.
3. **GitHub Actions Remote (Project Owner):** setelah meninjau dan menyetujui push `audit/production-hardening`, pastikan keempat job di `.github/workflows/ci.yml` hijau.
4. **Hapus 1 Console Error Non-Kritis di Playwright (Opsional Frontend):** periksa 1 pesan console error browser (kemungkinan tile map OSM atau favicon offline saat headless) di environment staging dengan koneksi penuh.

*(Keputusan GO Staging tidak memberi izin untuk merge ke `main`, push, atau deployment live tanpa persetujuan pemilik proyek.)*
