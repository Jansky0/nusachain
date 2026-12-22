# NusaChain — Command Center Logistik Maritim & Harga Pangan 3T Indonesia

Ekosistem terpadu **Frontend & Backend terpisah** skala nasional yang mencakup **Kawasan Barat (Sumatera & Kepri)**, **Kawasan Tengah (Kalimantan, Sulawesi & NTT)**, dan **Kawasan Timur (Maluku & Papua)** sesuai standar **Modul 11 (Laravel 13 REST API + Sanctum)** dan **Modul 12 (React 19 + Vite + Tailwind CSS v4)**.

---

## Arsitektur Sistem

```text
/home/jansky/tubes/nusachain/
├── README.md
├── jalankan_pabw.sh      # Jalankan Backend (8000) & Frontend (5173) bersamaan
├── backend-pabw/         # Laravel 13 HMVC Pure REST API + Sanctum + RBAC 3 Role (Port 8000)
│   ├── app/Http/Controllers/Api/
│   │   ├── AuthApiController.php          # Login NIP/Email (401/403 nonaktif), Me, Logout
│   │   ├── CommandCenterApiController.php # Overview EWS lintas kawasan, Log Keputusan, Berita CRUD
│   │   └── NusaChainApiController.php     # Kompatibilitas endpoint publik /api/v1/* untuk Flutter
│   └── Modules/
│       ├── UserManagement/   # Kelola Akun & Wilayah Penugasan Petugas (Admin Only)
│       ├── Logistik/         # Armada Tol Laut Nasional, Trayek & Perairan (Admin + Logistik)
│       ├── Komoditas/        # Stok Gudang (Admin + Logistik) & Master Zona HET 1/2/3 (Admin + Disperindag)
│       └── AduanHarga/       # Validasi Tiket #NC-[ID] + Foto Bukti Private (Admin + Disperindag)
├── frontend-pabw/        # Command Center Sederhana + Peta Leaflet OpenStreetMap Nasional (Port 5173)
│   └── src/
│       ├── components/       # Navbar Biru Maritim, MaritimeMap (OSM/Voyager/Satelit/Gelap), EwsDecisionModal
│       ├── utils/            # indonesiaRegions.js (28 pelabuhan Hub & 3T, bounds kawasan, zona HET)
│       └── pages/            # LoginPage, CommandCenterPage, ArmadaPage, StokGudangPage,
│                             # AduanPage/Detail/Form, KomoditasPage/Form (+ Tab Berita), UsersPage/Form
└── mobile-dppb/          # Aplikasi Mobile Warga Flutter (tanpa login, konek ke /api/v1/*)
```

---

## Fitur Skala Nasional Indonesia

- **Peta Leaflet Standar Indonesia (`MaritimeMap.jsx`)**: Menampilkan seluruh kepulauan Indonesia dengan default **OpenStreetMap**, switcher basemap (`OSM Standar`, `CARTO Voyager`, `Satelit Esri`, `Gelap`), kontrol zoom `+/-`, skala kilometer, popup interaktif pelabuhan & kapal, serta **zona peringatan gelombang tinggi BMKG dinamis** di perairan mana pun dengan gelombang `>= 2.0 m` (seperti *Laut Natuna Utara*, *Selat Pantar*, dan *Laut Banda*).
- **Filter Kawasan Terpadu**: `Seluruh Indonesia`, `Kawasan Barat`, `Kawasan Tengah`, dan `Kawasan Timur` memfilter metrik EWS, armada, stok gudang, aduan, serta berita sekaligus menggeser cakupan peta Leaflet secara otomatis.
- **Zonasi HET Bapanas (`Zona 1`, `Zona 2`, `Zona 3`)**: Membedakan acuan harga antara Jawa/Bali/NTB/Sulawesi (`Zona 1`), Sumatera/Kepri/Kalimantan/NTT (`Zona 2`), dan Maluku/Papua (`Zona 3`).
- **Penugasan Wilayah Petugas (`wilayah_kerja`)**: Setiap akun petugas memiliki wilayah kerja (`Nasional (Pusat)` atau kawasan regional).

---

## Pembagian Hak Akses (RBAC — Khusus Internal Petugas)

Web React **tidak menyediakan halaman Register publik atau Portal Warga** (warga memakai aplikasi Mobile Flutter `mobile-dppb`). Semua halaman Web wajib login menggunakan **NIP atau Email Dinas**.

| Role | Nama Demo | Email | NIP | Wilayah Kerja | Password |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Admin** | Drs. Hendra Wijaya | `admin@nusachain.id` | `198204112008011004` | Nasional (Pusat) | `password` |
| **Logistik** | Yeremia Pratama | `logistik@nusachain.id` | `199411022019021007` | Nasional (Pusat) | `password` |
| **Disperindag** | Ibu Sarah, S.E. | `disperindag@nusachain.id` | `199007152015032001` | Nasional (Pusat) | `password` |
| **Logistik (Regional)** | Rizal Pattinama | `timur@nusachain.id` | `199506182020121011` | Kawasan Timur | `password` |
| *(Nonaktif — Uji 403)* | Ardiansyah | `nonaktif@nusachain.id` | `199801012022031009` | Kawasan Tengah | `password` |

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
- Reset & Seed DB Lokal: `cd backend-pabw && php artisan migrate:fresh --seed`
- Frontend Lint & Build: `cd frontend-pabw && npm run lint && npm run build`
- Aplikasi Mobile Warga (`mobile-dppb`) tetap terhubung ke endpoint publik `/api/v1/*` (`summary`, `logistik`, `komoditas`, `aduan`, `berita`) dengan dukungan filter opsional `?kawasan=`.
