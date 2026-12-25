# NusaChain — hasil verifikasi rilis

**Staging internal dengan data sintetis dapat dilanjutkan. Produksi masih NO-GO.** Perubahan dimulai dari `a052fc5` pada `audit/production-hardening`. Tidak ada push, merge atau deployment. Bagian ini menggantikan keputusan sebelumnya. Perintah uji tersedia di `DEPLOYMENT.md`.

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
| GitHub Actions | Belum diuji di server | Workflow memuat verifikasi SQLite, MySQL 8.4, Playwright dan Flutter. Perlu hasil remote setelah pemilik mengizinkan push. |
| Rilis resmi | Terblokir | Belum ada konfigurasi signing resmi. Belum ada bukti APK/AAB bertanda tangan resmi atau uji perangkat fisik. |

## Batas pengujian

- Pemulihan otomatis berlaku bila server telah menerima bukti perangkat sejak pengiriman pertama. Tiket lama yang tokennya hilang tidak dapat diambil alih hanya dengan mengetahui kode tiket atau ID pengiriman.
- Uji host membuka ulang basis data dan layanan. Penghentian paksa diuji terpisah pada emulator Android. Kamera perangkat fisik dan kehilangan sinyal seluler nyata masih perlu diuji.
- Gradle dan Kotlin memberikan peringatan kompatibilitas untuk versi Flutter mendatang. Jadwalkan pembaruan terpisah dan uji ulang sebelum tim menaikkan SDK.
- Backup sintetis membuktikan prosedur pada fixture pengujian. Tim operasi tetap perlu membuktikan pemulihan cadangan staging, konfigurasi HTTPS dan pemantauan sebelum rilis.


## Keputusan per komponen

| Komponen | Staging internal | Produksi | Bukti yang masih diperlukan |
|---|---|---|---|
| Laravel | GO | NO-GO | Validasi konfigurasi target, pemulihan backup staging dan CI remote |
| React | GO | NO-GO | Uji HTTPS di lingkungan target dengan API staging dan verifikasi CI |
| Flutter | GO untuk pengujian | NO-GO | APK dan AAB resmi, pengujian perangkat terbatas, kamera dan jaringan fisik |
| Sistem | GO dengan data sintetis | NO-GO | Seluruh pemeriksaan rilis di atas dan persetujuan pemilik |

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
