# NusaChain — hasil verifikasi rilis

**Staging internal dengan data sintetis dapat dilanjutkan (`GO`). Merge ke `main` dapat dilanjutkan setelah CI commit terbaru hijau (`GO bersyarat`). Produksi masih `NO-GO`** sampai signing rilis Android resmi, uji perangkat Android fisik, dan konfigurasi server target diverifikasi. Perubahan putaran ini dilanjutkan dari `ac676ce` pada `audit/production-hardening` (tanpa merge baru, tanpa deployment live, tanpa membuat keystore resmi). Perintah operasional tersedia di `DEPLOYMENT.md`.

## Verifikasi GitHub Actions CI (`51721399259` pada `ac676ce`)

Seluruh **4/4 job** lulus pada [run `51721399259`](https://github.com/Jansky0/nusachain/actions/runs/51721399259):
- `Backend (Laravel + Composer Audit + SQLite)` — **PASSED** (`22s`)
- `Backend (MySQL 8.4 Upgrade, Restore & Concurrency)` — **PASSED** (`54s`)
- `Frontend (Lint, Audit, Build & Playwright E2E)` — **PASSED** (`2m15s`)
- `Mobile (Flutter Analyze, Test & Debug APK Test Build)` — **PASSED** (`6m7s`)

*(Catatan anotasi CI: `actions/setup-java@v4` sudah dinaikkan ke `@v5` pada putaran ini.)*

## Penguatan Production Environment & Android Release (setelah `ac676ce`)

| Area | Status | Perubahan / Bukti |
| :--- | :---: | :--- |
| Reverse-proxy HTTPS & CORS | Lulus | `$middleware->trustProxies(at: env('TRUSTED_PROXIES', '127.0.0.1'))` di `backend-pabw/bootstrap/app.php`. Uji regresi baru `test_health_and_cors_allow_submission_proof_header_and_proxy_https_scheme` di `SecurityAndDomainTest.php` lulus (`php artisan test`: **32/32 passed, 329 assertions, 1476ms**). |
| Konfigurasi Nginx produksi | Lulus | `deploy/nginx-nusachain.conf` diperbarui: `server_tokens off`, `Permissions-Policy`, `access_log off` khusus `/api/v1/aduan/track/`, `fastcgi_param HTTPS on` & `HTTP_X_FORWARDED_PROTO https`, serta blokir path `/(storage\|vendor\|\.env)`. |
| Template env & arsitektur queue | Lulus | `deploy/backend.env.production.example` diselaraskan ke `QUEUE_CONNECTION=sync` (tanpa worker/scheduler wajib saat ini), ditambah `TRUSTED_PROXIES`, `APP_TIMEZONE=Asia/Jakarta`, `LOG_DAILY_DAYS=30`, `DB_CHARSET=utf8mb4`. Ditambah `deploy/frontend.env.production.example`. |
| Backup & Disaster Recovery | Lulus sintaks | `deploy/backup-nusachain.sh` (`mysqldump --single-transaction --routines --triggers`, arsip `storage/app/private`, checksum `SHA256SUMS`, `chmod 600`, retensi 14 hari). Verifikasi `bash -n` lulus. *(Eksekusi di VPS produksi tetap harus diuji oleh tim operasi.)* |
| Perlindungan secret keystore | Lulus | `mobile-dppb/.gitignore` kini meng-ignore eksplisit `/android/key.properties`, `*.jks`, `*.keystore`, `*.p12`, `*.pem`. Ditambah template aman `mobile-dppb/android/key.properties.example`. |
| Release signing guard Android | Lulus penolakan / Rilis **TERBLOKIR** | `mobile-dppb/android/key.properties` tidak ada dan `build.gradle.kts` tidak memiliki fallback debug. Bukti dry-run sebelumnya (`release-check.log`, `BUILD FAILED in 19s`): `Build release diblokir: fallback signing debug telah dinonaktifkan. android/key.properties tidak ditemukan.` Percobaan ulang `--dry-run --offline` lokal terhenti oleh daemon Gradle di OpenJDK 25. `flutter doctor` masih mencatat lisensi Android SDK belum diterima dan 2 biner `adb`. |
| Perangkat Android fisik | **BELUM DIUJI** | `adb devices -l` menampilkan `0` perangkat fisik terhubung. Checklist QA manual disediakan di `deploy/mobile-physical-device-checklist.md`. |
| CI deprecation | Lulus | `.github/workflows/ci.yml` menaikkan `actions/setup-java@v4` → `@v5` (tanpa melemahkan pengujian). |

## Commit lokal

- `b9c62b7` memulihkan akses pemilik setelah respons hilang dan mengonfirmasi pengiriman dalam transaksi lokal.
- `0f67eb6` mengisolasi skema uji dan memperketat pengujian transaksi paralel.
- `7a0653d` menguji alur lintas aplikasi, pengambilan keputusan di React dan regresi tampilan.
- `a5734ed` menghapus HET bawaan dan kolom HET yang bisa diedit warga. Formulir menampilkan satuan barang dan membandingkan harga pada tiket setelah server menetapkan acuan.
- `3482b38` menaikkan Android Gradle Plugin dari 9.1.0 ke 9.1.1 sesuai persyaratan Flutter lokal.
- `004251a` menyelesaikan konflik manifest debug. Manifest utama tetap menolak HTTP.
- `6b4c465` memperbaiki tampilan antrean 320×640 dan perilaku tombol Sinkronkan saat sambungan kembali.

## Perubahan dan bukti

| Area | Hasil | Perilaku yang diperiksa |
|---|---|---|
| Akses pelapor | Lulus | Permintaan identik dengan bukti perangkat awal memulihkan token. Bukti salah atau kosong hanya memperoleh data publik. Aplikasi baru menggunakan header saat membaca status. |
| Pemulihan lokal | Lulus | SQLite menulis tiket dan menghapus antrean dalam satu transaksi. Simulasi gagal saat penghapusan membatalkan transaksi. Draf dan foto bertahan sampai percobaan berikutnya berhasil. |
| Backend | Lulus | Dua kali `php artisan test` dari arsip Git dengan pemasangan Composer bersih. Masing-masing 31 tes, 322 pemeriksaan. Audit Composer tidak menemukan advisory. |
| Flutter pada host | Lulus | 20 tes unit dan widget. Analisis statis tanpa error atau warning, dengan 17 catatan info. Tes lintas aplikasi dijalankan terpisah. |
| Flutter → Laravel → React → Flutter | Lulus di host | `test/live_delivery_test.dart` memakai SQLite FFI. Jaringan disimulasikan putus, basis data dibuka ulang, lalu respons HTTP 201 asli dibuang. Saat dicoba ulang, satu tiket berfoto berhasil dilacak. Playwright membuka tiket yang sama di React, menyimpan keputusan petugas, dan Flutter membaca status Selesai. |
| React dan Playwright | Lulus | Build dan lint berhasil. Audit npm bersih. Skenario stok kritis menambah stok dua ton. Stok aman tidak berubah saat investigasi. Alasan penolakan hanya terlihat oleh pelapor. Delapan tampilan diuji terhadap overflow halaman dan error console. Favicon yang sebelumnya 404 sudah tersedia. |
| Perlindungan skrip | Lulus | Kedua skrip menolak masukan nama database lama. SQLite menggunakan file sementara baru. MySQL menggunakan skema acak, akun uji lokal dan pembersihan terbatas pada skema yang dibuat oleh proses itu. |
| SQLite dan MariaDB 10.4.32 | Lulus | Lima skenario paralel lulus pada kedua mesin. Dua penerimaan berbeda menghasilkan HTTP 201 dan 201 dengan stok akhir 57 ton. Duplikat hanya menambah stok sekali. Transaksi melebihi kapasitas ditolak. Dua kiriman identik menghasilkan satu laporan dan satu riwayat. Konflik isi menghasilkan 409. |
| Pemulihan MariaDB | Lulus | Migrasi dari skema lama, dump, restore ke skema baru, verifikasi isi lampiran lewat Laravel, rollback dan migrasi ulang memakai data sintetis. |
| MySQL Community 8.4.13 | Lulus lokal | Instance lokal terisolasi tanpa port jaringan. Migrasi, dump, restore, pembacaan lampiran melalui Laravel dan rollback selesai dalam 21 detik. Lima skenario paralel lulus. Seluruh 31 tes Laravel dengan 322 pemeriksaan juga lulus pada skema uji MySQL baru. |
| Android 15, API 35, x86_64 | Lulus debug | Tes integrasi dengan foto dan respons hilang lulus di emulator. APK debug aplikasi biasa dibangun, tanda tangan debug diverifikasi dan aplikasi dijalankan dari awal. |
| Android → Laravel → React → Android | Lulus lokal | Formulir Android diisi tanpa lampiran dengan API lokal terputus. Aplikasi dihentikan paksa, dibuka lagi dan diperbarui tanpa menghapus data. Satu laporan tetap di antrean. Setelah API tersambung dan pengguna menekan Sinkronkan, tiket #NC-0029 muncul. Petugas menjalankan pemeriksaan, verifikasi dan penyelesaian di React. Tombol Perbarui Status di Android menampilkan Selesai. |
| Pemeriksaan signing | Lulus untuk penolakan konfigurasi | `./gradlew :app:assembleRelease --dry-run --offline` berhenti dengan pesan bahwa android/key.properties belum tersedia. APK debug memakai signing v2. |
| GitHub Actions | Lulus (`51721399259`) | Seluruh 4/4 job hijau pada `ac676ce` (SQLite 22s, MySQL 8.4 54s, Frontend+Playwright 2m15s, Mobile+Debug APK 6m7s). Run ulang untuk commit terbaru dipantau setelah push. |
| Rilis resmi | Terblokir | Belum ada konfigurasi signing resmi (`android/key.properties` & keystore di luar repo), lisensi Android SDK lokal belum diterima, dan belum ada bukti APK/AAB bertanda tangan resmi atau uji perangkat fisik. |

## Batas pengujian

- Pemulihan otomatis berlaku bila server telah menerima bukti perangkat sejak pengiriman pertama. Tiket lama yang tokennya hilang tidak dapat diambil alih hanya dengan mengetahui kode tiket atau ID pengiriman.
- Uji host membuka ulang basis data dan layanan. Penghentian paksa diuji terpisah pada emulator Android. Kamera perangkat fisik dan kehilangan sinyal seluler nyata masih perlu diuji.
- Gradle dan Kotlin memberikan peringatan kompatibilitas untuk versi Flutter mendatang. Jadwalkan pembaruan terpisah dan uji ulang sebelum tim menaikkan SDK.
- Backup sintetis membuktikan prosedur pada fixture pengujian. Tim operasi tetap perlu membuktikan pemulihan cadangan staging, konfigurasi HTTPS dan pemantauan sebelum rilis.


## Keputusan per komponen

| Komponen | Staging | Merge ke `main` | Produksi | Bukti yang masih diperlukan |
|---|---|---|---|---|
| Laravel | **GO** | **GO** (setelah CI hijau) | **NO-GO** | Konfigurasi `.env` produksi di VPS, uji `deploy/backup-nusachain.sh` + restore di target, dan monitoring `/api/health` |
| React | **GO** | **GO** (setelah CI hijau) | **NO-GO** | Uji HTTPS live di domain target (`VITE_API_URL`) setelah backend produksi siap |
| Flutter | **GO** (uji internal) | **GO** (setelah CI hijau) | **NO-GO** | Lisensi Android SDK + keystore & `key.properties` resmi, build & verifikasi signature APK/AAB (`apksigner verify`), dan checklist perangkat Android fisik (`deploy/mobile-physical-device-checklist.md`) |
| Sistem Keseluruhan | **GO** | **GO** (setelah CI hijau) | **NO-GO** | Seluruh prasyarat pemilik & lingkungan produksi di atas |

## Riwayat sebelum perbaikan

Laporan awal beserta matriks temuan sebelum putaran ini dapat dibaca dengan `git show a052fc5:PRODUCTION_READINESS.md`. Kegagalan SQLite, error favicon dan keterbatasan pemeriksaan MySQL dalam laporan lama sudah diuji ulang di atas.

### Perubahan sebelum a052fc5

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
