# NusaChain v2.0 — Command Center Logistik Maritim & Harga Pangan 3T

Ekosistem terpadu **Frontend & Backend terpisah** yang selaras dengan **PRD NusaChain v2.0**, **SRS DPPB**, **Laporan APSI**, serta standar teknis **Modul 11 (Laravel 13 REST API + Sanctum)** dan **Modul 12 (React 19 + Vite + Tailwind CSS v4)**.

---

## Arsitektur Sistem

```text
/home/jansky/tubes/nusachain/
├── README.md
├── jalankan_pabw.sh      # Jalankan Backend (8000) & Frontend (5173) bersamaan
├── backend-pabw/         # Laravel 13 HMVC Pure REST API + Sanctum + RBAC 3 Role (Port 8000)
│   ├── app/Http/Controllers/Api/
│   │   ├── AuthApiController.php          # Login NIP/Email (401/403 nonaktif), Me, Logout
│   │   ├── CommandCenterApiController.php # Overview EWS Siaga Krisis 1, Log Keputusan, Berita CRUD
│   │   └── NusaChainApiController.php     # Kompatibilitas endpoint publik /api/v1/* untuk Flutter
│   └── Modules/
│       ├── UserManagement/   # Kelola Akun Petugas (Admin Only)
│       ├── Logistik/         # Armada Tol Laut & Telemetri AIS (Admin + Logistik)
│       ├── Komoditas/        # Stok Gudang (Admin + Logistik) & Master SK HET (Admin + Disperindag)
│       └── AduanHarga/       # Validasi Tiket #NC-[ID] + Foto Bukti Private (Admin + Disperindag)
├── frontend-pabw/        # Clean Gov-Tech Command Center + Peta Maritim Gelap Leaflet (Port 5173)
│   └── src/
│       ├── components/       # Navbar SPBE, MaritimeMap (Leaflet Dark + Telemetry HUD), EwsDecisionModal
│       └── pages/            # LoginPage (NIP/Email), CommandCenterPage, ArmadaPage, StokGudangPage,
│                             # AduanPage/Detail/Form, KomoditasPage/Form (+ Tab Berita), UsersPage/Form
└── mobile-dppb/          # Aplikasi Mobile Warga Flutter (tanpa login, konek ke /api/v1/*)
```

---

## Pembagian Hak Akses (RBAC — Khusus Internal Petugas)

Web React **tidak menyediakan halaman Register publik atau Portal Warga** (warga memakai aplikasi Mobile Flutter `mobile-dppb`). Semua halaman Web wajib login menggunakan **NIP atau Email Dinas**.

| Role | Nama Demo | Email | NIP | Password | Wewenang Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Koordinator Admin** | Drs. Hendra Wijaya | `admin@nusachain.id` | `198204112008011004` | `password` | Akses penuh semua modul + **Kelola Akun Petugas** (`/petugas`) |
| **Petugas Logistik** | Yeremia Pratama | `logistik@nusachain.id` | `199411022019021007` | `password` | **Peta & Armada AIS** (`/armada`) + **Update Stok Fisik Gudang** (`/gudang`, validasi kapasitas) |
| **Petugas Disperindag** | Ibu Sarah, S.E. | `disperindag@nusachain.id` | `199007152015032001` | `password` | **Keputusan EWS Operasi Pasar & Cetak Berita Acara**, **Validasi Aduan `#NC-[ID]`**, **Master SK HET & Berita** (`/komoditas`) |
| *(Nonaktif — Uji 403)* | Ardiansyah | `nonaktif@nusachain.id` | `199801012022031009` | `password` | Menguji penolakan login akun nonaktif (`403 Forbidden`) |

---

## Cara Menjalankan Lokal

```bash
cd /home/jansky/tubes/nusachain
./jalankan_pabw.sh
```

Atau di 2 terminal terpisah:
- **Backend (`http://127.0.0.1:8000`):** `cd backend-pabw && ./jalankan_backend.sh`
- **Frontend (`http://localhost:5173`):** `cd frontend-pabw && ./jalankan_frontend.sh`

---

## Verifikasi
- Backend Feature Tests: `cd backend-pabw && php artisan test`
- Frontend Lint & Build: `cd frontend-pabw && npm run lint && npm run build`
- Aplikasi Mobile Warga (`mobile-dppb`) tetap terhubung ke endpoint publik `/api/v1/*` (`summary`, `logistik`, `komoditas`, `aduan`, `berita`).
