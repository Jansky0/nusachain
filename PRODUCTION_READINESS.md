# Laporan Kesiapan Rilis NusaChain (`PRODUCTION_READINESS.md`)

- **Branch Kerja:** `audit/production-hardening` (tanpa merge/push/deploy live)
- **HEAD Awal Sesi Ini:** `c948afb`
- **Commit Baru pada Sesi Ini:**
  - `5625431` — Workgroup A–B: Update Composer (0 advisory), read-time attachment revocation, MIME content validation, strict complaint state machine, `409` idempotency conflict, per-commodity priority isolation, `lockForUpdate` + `afterCommit` supply receipt, `SecurityAndDomainTest`, dan halaman admin `AuditLogsPage.jsx`.
  - `7af3e77` — Workgroup C: `OfflineAttachmentStore` (file privat terverifikasi menggantikan Base64 di `SharedPreferences`), migrasi aman queue lama, backoff retry (5x), stop retry pada `422`/`409`, pembatalan item queue, per-source `lastSyncedAt`, dan perbaikan 6 overflow `360×640` skala teks `1.3x` di `BerandaPage`.
  - `0c8f224` — Workgroup D: Pelebaran kolom tabel **Antrean Aduan Harga Terbaru** di `CommandCenterPage` agar tombol `Periksa` tidak terpotong pada `1440×900`.
- **Versi Alat Lokal:** PHP `8.5.10`, Composer `2.10.3`, Node `v26.1.0`, npm `11.14.1`, Flutter `3.50.3` (stable), Google Chrome (Playwright), SQLite3.

---

## 1. Perbandingan Audit Dependensi (Sebelum vs Sesudah)

| Ekosistem | Sebelum | Sesudah | Catatan |
| :--- | :--- | :--- | :--- |
| **Composer (`backend-pabw`)** | **74 advisories / 13 paket** (11 runtime: `guzzlehttp/guzzle`, `laravel/framework`, `league/commonmark`, `nesbot/carbon`, `symfony/*`, `vlucas/phpdotenv`; 2 dev: `laravel/mcp`, `laravel/pint`) | **0 advisories / 0 paket** | `composer update --with-all-dependencies` selesai (`laravel/framework` `v13.49.0`, `guzzlehttp/guzzle` `8.8.1`, Symfony `8.2.2`, `vlucas/phpdotenv` `v5.8.1`). `composer validate` valid. |
| **npm (`frontend-pabw`)** | **0 vulnerabilities** | **0 vulnerabilities** | Diperiksa via `npm audit` dan `npm audit --omit=dev`. |
| **Flutter (`mobile-dppb`)** | 1 upgradable minor (`http 1.6.0 → 1.7.0`), 1 major (`cupertino_icons`) | `path_provider 2.1.7` ditambahkan langsung | Tidak ada scanner advisory otomatis di `flutter pub`. |

---

## 2. Hasil Pengujian Aktual & Bukti

| Pengujian | Perintah | Hasil |
| :--- | :--- | :--- |
| **Laravel Tests** | `php artisan test` | **12/12 passed, 159 assertions (`856ms`)** (`NusaChainApiTest` + `SecurityAndDomainTest`) |
| **React Lint** | `npm run lint` (`oxlint`) | **0 warnings, 0 errors** (29 file) |
| **React Build** | `npm run build` | **Built in 233ms**, 0 peringatan chunk >500 kB (`index`: 288.80 kB, `CommandCenterPage`: 194.96 kB, `AuditLogsPage`: 4.73 kB) |
| **Flutter Analyze** | `flutter analyze --no-fatal-infos` | **Exit 0** (0 error, 0 warning; 14 `info` bawaan Flutter 3.50.3 terkait migrasi `package:flutter/material.dart` → `package:material_ui/material_ui.dart`) |
| **Flutter Tests** | `flutter test` | **10/10 passed** (termasuk `360×640` skala teks `1.3x`, offline queue, cancel/retry metadata, chart histori kosong jujur, onboarding, `FutureBuilder`, upload foto) |
| **Upgrade Migration & Restore** | Script SQLite terisolasi (`/tmp/nusachain_migration_test`) | **Berhasil**: upgrade 13→14 migrasi tanpa `migrate:fresh` dalam **16,64 ms** (`303 ms` wall clock), 100% data lama & file lampiran utuh, restore dari backup terverifikasi |
| **Performance Benchmark (501 aduan)** | Script Laravel `DB::enableQueryLog()` | Tanpa paginasi: **1 query, 64,66 ms, 423.680 bytes**. Dengan `?per_page=25`: **2 query, 4,33 ms, 22.583 bytes** (**15× lebih cepat, 94,7% lebih kecil**) |
| **Playwright Visual & E2E** | `node scratch/playwright_verify.mjs` (DB SQLite terisolasi) | 15 screenshot di `/home/jansky/.gemini/antigravity-cli/brain/1ee9ca50-8aa8-449b-8a65-8301c8ada9dd/scratch/playwright_evidence/`. `refresh_preserves_session: true`, `mobile_no_page_overflow: true`, citizen `POST /api/v1/aduan` → `201 #NC-0007` → tampil di detail petugas (`officer_sees_ticket: true`). |
| **Flutter Release APK Build** | `flutter build apk --release --dart-define=...` | **TERBLOKIR / Dibatalkan** (melewati batas waktu >5 menit; `flutter doctor` mencatat beberapa lisensi Android SDK belum diterima & `android/key.properties` belum tersedia). |
| **GitHub Actions Remote CI** | `.github/workflows/ci.yml` | **BELUM DIUJI di remote** (sesuai instruksi: dilarang push ke GitHub untuk memicu CI). Reproduksi lokal backend, frontend, dan mobile sudah lulus. |

---

## 3. Matriks Status Persyaratan

| Persyaratan | Status | Bukti / Catatan |
| :--- | :---: | :--- |
| Audit & update dependensi Composer/npm/Flutter | **LULUS** | Composer `74 → 0` advisories; npm `0` vulnerabilities. |
| Matriks otorisasi, regional scoping, pencabutan token & signed URL read-time | **LULUS** | `SecurityAndDomainTest::test_authorization_matrix_and_read_time_attachment_revocation` (termasuk `uid` nonaktif, pindah wilayah, expired URL → `403`). |
| Halaman Admin Audit Log (filter, pagination, masking IP) | **LULUS** | `AuditLogsPage.jsx` + screenshot `10_audit_logs_desktop.png`. |
| Evaluasi `sessionStorage` vs Sanctum Cookie | **LULUS** | Didokumentasikan di `DEPLOYMENT.md` Bagian 4 beserta mitigasi & risiko sisa. |
| State machine aduan ketat & snapshot HET historis | **LULUS** | Transisi tidak sah → `422`; ubah HET pasca-laporan tidak mengubah `het_acuan` laporan lama. |
| Idempotency `client_submission_id` & konflik isi (`409`) | **LULUS** | Pengiriman ulang identik → `200 duplicate:true`; isi berbeda → `409 Conflict`. |
| Prioritas per komoditas/satuan/wilayah & konsumsi nol | **LULUS** | Gula kritis tidak memengaruhi beras aman; konsumsi `0` ditandai `Data Belum Lengkap`. |
| Penerimaan pasokan atomik (`lockForUpdate` + `afterCommit`) | **LULUS** | `terima-pasokan` mencegah duplikasi `nomor_referensi` & rollback overflow tidak mempublikasikan berita palsu. |
| Uji concurrency paralel di **MySQL** (setara produksi) | **BELUM DIUJI** | Pengujian transaksi & lock sejauh ini berjalan di SQLite; wajib diuji di MySQL staging sebelum go-live. |
| File privat offline Flutter, migrasi Base64, backoff retry, & batas UI `360×640` | **LULUS** | `OfflineAttachmentStore` + 10/10 Flutter test lulus. |
| Pengujian fisik mode pesawat & perangkat Android terbatas | **BELUM DIUJI** | Belum ada perangkat/emulator Android terhubung selama audit. |
| Playwright visual 1440×900, 768×1024, 390×844 & E2E API→Web | **LULUS** | 15 screenshot terinspeksi; overflow tombol `Periksa` diperbaiki di `0c8f224`. |
| Build release APK/AAB bertanda tangan resmi | **TERBLOKIR** | Android licenses belum diterima & keystore produksi belum disediakan (jangan commit ke repo). |
| Upgrade migration & backup/restore (SQLite) | **LULUS** | `16,64 ms` upgrade tanpa kehilangan data & restore backup terverifikasi. |
| GitHub Actions CI run di server remote | **BELUM DIUJI** | Workflow `.github/workflows/ci.yml` valid di root repo; belum dijalankan di remote karena tidak melakukan push. |

*(Catatan: perbaikan baru di sesi ini terpisah dari fitur fase sebelumnya `3b4146d`–`c948afb` seperti HMVC, Leaflet OSM, code splitting, dan UX Flutter.)*

---

## 4. Keputusan Rilis (Berdasarkan Bukti)

| Komponen | Staging | Produksi | Alasan Utama |
| :--- | :---: | :---: | :--- |
| **`backend-pabw` (Laravel API)** | **GO** | **NO-GO** | Seluruh tes keamanan/domain hijau & 0 advisory Composer; butuh uji concurrency & upgrade migration pada **MySQL** target serta `.env` produksi. |
| **`frontend-pabw` (React SPA)** | **GO** | **GO (bersyarat HTTPS/same-origin)** | Lint bersih, 0 vulnerabilities, bundle code-split 233ms, visual & responsif Playwright lulus. |
| **`mobile-dppb` (Flutter)** | **GO** | **NO-GO** | Kode & offline-first siap (`10/10` test lulus, cleartext HTTP mati di release), namun **artefak APK/AAB rilis bertanda tangan resmi & uji perangkat fisik** belum tersedia. |
| **Sistem Keseluruhan** | **GO (Staging)** | **NO-GO (Produksi)** | Membutuhkan 3 prasyarat eksternal sebelum produksi: (1) uji concurrency & restore di MySQL target, (2) penerimaan lisensi Android + signing key resmi + build APK/AAB & uji HP fisik, (3) verifikasi CI GitHub Actions setelah pemilik proyek menyetujui push. |

### Prasyarat Eksternal & Cara Memverifikasi
1. **MySQL Staging Equivalence:** jalankan `php artisan migrate --force` pada salinan data staging MySQL + kirim 2 request paralel `POST /api/logistik/{id}/terima-pasokan`.
2. **Android Release Artifact:** jalankan `flutter doctor --android-licenses`, buat keystore di luar repo, isi `mobile-dppb/android/key.properties`, lalu jalankan `flutter build apk --release --dart-define=API_BASE_URL=https://nusachain.sikc.my.id/api/v1` dan `flutter build appbundle --release ...`.
3. **CI Remote & HTTPS Live:** setelah disetujui untuk push, pastikan seluruh job `.github/workflows/ci.yml` hijau dan `curl https://nusachain.sikc.my.id/api/health` mengembalikan `200 OK`.
