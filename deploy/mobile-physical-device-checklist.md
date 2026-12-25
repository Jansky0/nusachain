# Checklist Pengujian Manual Perangkat Android Fisik (NusaChain Mobile)

Gunakan checklist ini saat menguji **APK/AAB rilis bertanda tangan resmi** pada minimal 1 perangkat Android fisik (disarankan perangkat spesifikasi rendah/menengah dengan jaringan seluler nyata).

## Prasyarat Artefak Rilis
- [ ] Lisensi Android SDK diterima pada mesin build resmi (`flutter doctor --android-licenses`).
- [ ] `mobile-dppb/android/key.properties` terisi lengkap dan menunjuk keystore resmi di luar repo.
- [ ] Build selesai dengan HTTPS production/staging URL:
  - `flutter build apk --release --dart-define=API_BASE_URL=https://nusachain.sikc.my.id/api/v1`
  - `flutter build appbundle --release --dart-define=API_BASE_URL=https://nusachain.sikc.my.id/api/v1`
- [ ] Signature APK terverifikasi bukan debug (`apksigner verify --print-certs build/app/outputs/flutter-apk/app-release.apk`).
- [ ] SHA-256 checksum artefak dicatat di log rilis internal.

## Skenario Uji Perangkat Fisik
- [ ] **Instalasi bersih & HTTPS only:** aplikasi terbuka tanpa menu pengaturan server developer, tanpa data demo terisi otomatis, dan gagal bila dipaksa memakai HTTP cleartext.
- [ ] **Onboarding wilayah:** pilih wilayah (misal Kawasan Tengah), tutup aplikasi, buka ulang → pilihan tersimpan.
- [ ] **Kamera & kompresi foto nyata:** buka formulir `Lapor`, ambil foto dari kamera belakang dan galeri, pastikan ukuran terkirim ≤ 5 MB dan pratinjau tampil tanpa crash/OOM.
- [ ] **Kirim laporan saat mode pesawat + force stop:** aktifkan mode pesawat, isi laporan lengkap dengan foto, kirim → status tampil tersimpan lokal. Tutup paksa aplikasi (dan uji ulang setelah *reboot* perangkat) → draf & foto tetap muncul di antrean.
- [ ] **Pemulihan jaringan & anti-duplikasi:** matikan mode pesawat (uji di sinyal seluler 3G/4G lambat), tekan **Sinkronkan** → hanya **1 tiket** dan **1 lampiran** tercipta di Command Center web; foto lokal terhapus hanya setelah tiket terkonfirmasi.
- [ ] **Tindak lanjut lintas aplikasi:** ubah status tiket di React Command Center (`Dalam Pemeriksaan` → `Selesai` dengan `ringkasan_publik`), tekan **Perbarui Status** di HP → status dan ringkasan aman tampil tanpa catatan internal petugas.
- [ ] **Harga acuan kosong & tampilan besar:** uji komoditas tanpa acuan resmi (harus tampil `"Harga acuan belum tersedia"`), aktifkan ukuran font sistem besar (`1.3x`–`1.6x`) → tidak ada teks terpotong atau overflow.
- [ ] **Regresi baterai/memori & error UX:** pastikan layar tidak macet saat API mati, pesan kesalahan mudah dipahami masyarakat umum.
