<?php

namespace Database\Seeders;

use App\Models\BeritaLaporan;
use App\Models\PeringatanKrisisLog;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\AduanHarga\Models\AduanStatusHistory;
use Modules\Komoditas\Models\KomoditasHarga;
use Modules\Komoditas\Models\KomoditasHargaHistory;
use Modules\Logistik\Models\KapalLogistik;
use RuntimeException;

/**
 * Production-safe, idempotent operational showcase seeder.
 * Populates realistic Tol Laut vessels, buffer-stock commodities, price history,
 * sample citizen reports, crisis decision logs, and news announcements WITHOUT
 * creating any weak-password demo user accounts.
 */
class ShowcaseDataSeeder extends Seeder
{
    public function run(): void
    {
        $actor = User::query()
            ->where('is_active', true)
            ->orderByRaw("CASE WHEN role = 'admin' THEN 0 ELSE 1 END")
            ->orderBy('id')
            ->first();

        if (! $actor) {
            throw new RuntimeException(
                'Jalankan ProductionAdminSeeder terlebih dahulu sebelum ShowcaseDataSeeder.'
            );
        }

        $actorId = $actor->id;

        DB::transaction(function () use ($actorId): void {
            $now = now();

            // 1. Armada Tol Laut & Perintis Seluruh Indonesia (8 Kapal)
            $kapals = [
                // --- Kawasan Barat (Sumatera & Kepri) ---
                [
                    'kode_kapal' => 'TL-03-KM04',
                    'kawasan' => 'Kawasan Barat',
                    'mmsi' => '525034102',
                    'nama_kapal' => 'KM Logistik Nusantara 4',
                    'koridor_trayek' => 'Trayek T-3 Kepri',
                    'rute_asal' => 'Tanjung Priok (Jakarta)',
                    'pelabuhan_transit' => 'Kijang (Bintan)',
                    'rute_tujuan' => 'Ranai (Natuna)',
                    'lokasi_perairan' => 'Laut Natuna Utara',
                    'muatan_utama' => 'Beras Medium Bulog, Minyak Goreng Kita, Gula Pasir',
                    'kapasitas_ton' => 420,
                    'eta_tiba' => $now->copy()->addDays(2)->toDateString(),
                    'tinggi_gelombang_m' => 2.8,
                    'kecepatan_knot' => 3.5,
                    'haluan_derajat' => 22,
                    'status_pelayaran' => 'Tertunda Cuaca',
                    'persentase_progres' => 72,
                    'latitude' => 3.150000,
                    'longitude' => 107.620000,
                    'catatan' => 'Laju kapal diturunkan akibat gelombang 2,8 m di Laut Natuna Utara sesuai peringatan dini BMKG.',
                    'sumber_data' => 'Manual Petugas',
                    'data_updated_at' => $now,
                    'updated_by' => $actorId,
                ],
                [
                    'kode_kapal' => 'PR-01-SN88',
                    'kawasan' => 'Kawasan Barat',
                    'mmsi' => '525018842',
                    'nama_kapal' => 'KM Sabuk Nusantara 88',
                    'koridor_trayek' => 'Perintis R-12 Sumbar',
                    'rute_asal' => 'Teluk Bayur (Padang)',
                    'pelabuhan_transit' => null,
                    'rute_tujuan' => 'Tuapejat (Mentawai)',
                    'lokasi_perairan' => 'Selat Mentawai',
                    'muatan_utama' => 'Beras SPHP, LPG 3 Kg, Tepung Terigu',
                    'kapasitas_ton' => 210,
                    'eta_tiba' => $now->copy()->addDays(1)->toDateString(),
                    'tinggi_gelombang_m' => 1.6,
                    'kecepatan_knot' => 10.8,
                    'haluan_derajat' => 240,
                    'status_pelayaran' => 'Berlayar',
                    'persentase_progres' => 65,
                    'latitude' => -1.620000,
                    'longitude' => 99.850000,
                    'catatan' => 'Pelayaran normal di Selat Mentawai menuju Dermaga Tuapejat.',
                    'sumber_data' => 'Manual Petugas',
                    'data_updated_at' => $now,
                    'updated_by' => $actorId,
                ],

                // --- Kawasan Tengah (Kalimantan, Sulawesi & NTT) ---
                [
                    'kode_kapal' => 'TL-13-KM03',
                    'kawasan' => 'Kawasan Tengah',
                    'mmsi' => '525014389',
                    'nama_kapal' => 'KM Logistik Nusantara 3',
                    'koridor_trayek' => 'Trayek T-13 NTT',
                    'rute_asal' => 'Tenau (Kupang)',
                    'pelabuhan_transit' => 'Wini (TTU)',
                    'rute_tujuan' => 'Kalabahi (Alor)',
                    'lokasi_perairan' => 'Selat Pantar',
                    'muatan_utama' => 'Beras Medium Bulog, Minyak Goreng Kita, Gula Pasir',
                    'kapasitas_ton' => 320,
                    'eta_tiba' => $now->copy()->addDays(2)->toDateString(),
                    'tinggi_gelombang_m' => 2.7,
                    'kecepatan_knot' => 3.2,
                    'haluan_derajat' => 38,
                    'status_pelayaran' => 'Tertunda Cuaca',
                    'persentase_progres' => 62,
                    'latitude' => -8.520000,
                    'longitude' => 124.205000,
                    'catatan' => 'Tertahan sementara di perairan Selat Pantar akibat gelombang 2,7 m.',
                    'sumber_data' => 'Manual Petugas',
                    'data_updated_at' => $now,
                    'updated_by' => $actorId,
                ],
                [
                    'kode_kapal' => 'TL-05-SN69',
                    'kawasan' => 'Kawasan Tengah',
                    'mmsi' => '525069214',
                    'nama_kapal' => 'KM Sabuk Nusantara 69',
                    'koridor_trayek' => 'Trayek T-5 Sulut',
                    'rute_asal' => 'Bitung (Sulawesi Utara)',
                    'pelabuhan_transit' => null,
                    'rute_tujuan' => 'Tahuna (Kep. Sangihe)',
                    'lokasi_perairan' => 'Laut Sulawesi',
                    'muatan_utama' => 'Beras Medium, Minyak Goreng, Telur Ayam',
                    'kapasitas_ton' => 240,
                    'eta_tiba' => $now->copy()->addDays(1)->toDateString(),
                    'tinggi_gelombang_m' => 1.5,
                    'kecepatan_knot' => 11.4,
                    'haluan_derajat' => 12,
                    'status_pelayaran' => 'Berlayar',
                    'persentase_progres' => 70,
                    'latitude' => 2.680000,
                    'longitude' => 125.380000,
                    'catatan' => 'Melintasi Laut Sulawesi dengan kecepatan stabil 11,4 knot.',
                    'sumber_data' => 'Manual Petugas',
                    'data_updated_at' => $now,
                    'updated_by' => $actorId,
                ],
                [
                    'kode_kapal' => 'TL-11-KN07',
                    'kawasan' => 'Kawasan Tengah',
                    'mmsi' => '525128091',
                    'nama_kapal' => 'KM Kendhaga Nusantara 7',
                    'koridor_trayek' => 'Trayek T-11 Nusa Tenggara',
                    'rute_asal' => 'Tanjung Perak (Surabaya)',
                    'pelabuhan_transit' => 'Makassar (Sulawesi Selatan)',
                    'rute_tujuan' => 'Waingapu (Sumba Timur)',
                    'lokasi_perairan' => 'Laut Flores',
                    'muatan_utama' => 'Beras Medium, Minyak Goreng, Garam Konsumsi',
                    'kapasitas_ton' => 450,
                    'eta_tiba' => $now->copy()->addDays(3)->toDateString(),
                    'tinggi_gelombang_m' => 1.7,
                    'kecepatan_knot' => 11.0,
                    'haluan_derajat' => 148,
                    'status_pelayaran' => 'Berlayar',
                    'persentase_progres' => 58,
                    'latitude' => -7.450000,
                    'longitude' => 118.420000,
                    'catatan' => 'Melintas Laut Flores menuju Waingapu sesuai jadwal ETA.',
                    'sumber_data' => 'Manual Petugas',
                    'data_updated_at' => $now,
                    'updated_by' => $actorId,
                ],

                // --- Kawasan Timur (Maluku & Papua) ---
                [
                    'kode_kapal' => 'TL-27-KM02',
                    'kawasan' => 'Kawasan Timur',
                    'mmsi' => '525270112',
                    'nama_kapal' => 'KM Logistik Nusantara 2',
                    'koridor_trayek' => 'Trayek T-27 Maluku',
                    'rute_asal' => 'Tanjung Perak (Surabaya)',
                    'pelabuhan_transit' => 'Ambon (Maluku)',
                    'rute_tujuan' => 'Saumlaki (Kep. Tanimbar)',
                    'lokasi_perairan' => 'Laut Banda',
                    'muatan_utama' => 'Beras Medium Bulog, Gula Pasir, Minyak Goreng Kita',
                    'kapasitas_ton' => 380,
                    'eta_tiba' => $now->copy()->addDays(2)->toDateString(),
                    'tinggi_gelombang_m' => 2.6,
                    'kecepatan_knot' => 3.8,
                    'haluan_derajat' => 132,
                    'status_pelayaran' => 'Tertunda Cuaca',
                    'persentase_progres' => 74,
                    'latitude' => -6.280000,
                    'longitude' => 130.150000,
                    'catatan' => 'Perlambatan sementara di perairan selatan Laut Banda akibat gelombang 2,6 m.',
                    'sumber_data' => 'Manual Petugas',
                    'data_updated_at' => $now,
                    'updated_by' => $actorId,
                ],
                [
                    'kode_kapal' => 'TL-19-KN11',
                    'kawasan' => 'Kawasan Timur',
                    'mmsi' => '525190811',
                    'nama_kapal' => 'KM Kendhaga Nusantara 11',
                    'koridor_trayek' => 'Trayek T-19 Papua Utara',
                    'rute_asal' => 'Makassar (Sulawesi Selatan)',
                    'pelabuhan_transit' => 'Sorong (Papua Barat Daya)',
                    'rute_tujuan' => 'Biak (Papua)',
                    'lokasi_perairan' => 'Selat Dampier',
                    'muatan_utama' => 'Beras SPHP, Tepung Terigu, Susu & Minyak Goreng',
                    'kapasitas_ton' => 410,
                    'eta_tiba' => $now->copy()->addDays(2)->toDateString(),
                    'tinggi_gelombang_m' => 1.5,
                    'kecepatan_knot' => 11.6,
                    'haluan_derajat' => 94,
                    'status_pelayaran' => 'Berlayar',
                    'persentase_progres' => 81,
                    'latitude' => -0.780000,
                    'longitude' => 133.950000,
                    'catatan' => 'Perjalanan lancar melewati perairan utara Papua menuju Pelabuhan Biak.',
                    'sumber_data' => 'Manual Petugas',
                    'data_updated_at' => $now,
                    'updated_by' => $actorId,
                ],
                [
                    'kode_kapal' => 'TL-23-KM06',
                    'kawasan' => 'Kawasan Timur',
                    'mmsi' => '525230606',
                    'nama_kapal' => 'KM Logistik Nusantara 6',
                    'koridor_trayek' => 'Trayek T-23 Papua Selatan',
                    'rute_asal' => 'Makassar (Sulawesi Selatan)',
                    'pelabuhan_transit' => 'Tual (Maluku)',
                    'rute_tujuan' => 'Merauke (Papua Selatan)',
                    'lokasi_perairan' => 'Laut Arafuru',
                    'muatan_utama' => 'Beras Medium, Minyak Goreng, Pupuk Subsidi',
                    'kapasitas_ton' => 360,
                    'eta_tiba' => $now->toDateString(),
                    'tinggi_gelombang_m' => 1.3,
                    'kecepatan_knot' => 0.0,
                    'haluan_derajat' => 0,
                    'status_pelayaran' => 'Bersandar',
                    'persentase_progres' => 100,
                    'latitude' => -8.493000,
                    'longitude' => 140.401000,
                    'catatan' => 'Sudah bersandar di Pelabuhan Merauke dan proses bongkar muat menuju Gudang Bulog.',
                    'sumber_data' => 'Manual Petugas',
                    'data_updated_at' => $now,
                    'updated_by' => $actorId,
                ],
            ];

            foreach ($kapals as $kapal) {
                KapalLogistik::query()->updateOrCreate(
                    ['kode_kapal' => $kapal['kode_kapal']],
                    $kapal
                );
            }

            // 2. Data Master Komoditas, Regulasi HET Bapanas (Zona 1-3), & Gudang Penyangga (9 Item)
            $berlakuAcuan = $now->copy()->subMonths(3)->toDateString();
            $komoditas = [
                // Kawasan Barat (Zona 2 Sumatera & Kepri)
                [
                    'nama_komoditas' => 'Beras Medium',
                    'satuan' => 'kg',
                    'kawasan' => 'Kawasan Barat',
                    'provinsi' => 'Kepulauan Riau',
                    'wilayah' => 'Ranai (Natuna)',
                    'nama_gudang' => 'Gudang Bulog Ranai Natuna',
                    'het_resmi' => 13100,
                    'jenis_harga_acuan' => 'HET',
                    'zona_het' => 'Zona 2',
                    'nomor_sk_bapanas' => 'Perbadan Pangan No. 5/2024 (Zona 2)',
                    'sumber_harga' => 'Badan Pangan Nasional (Bapanas)',
                    'tanggal_berlaku_acuan' => $berlakuAcuan,
                    'tanggal_berakhir_acuan' => null,
                    'versi_acuan' => '2025.1',
                    'sumber_data' => 'Manual Petugas',
                    'harga_pasar' => 16800,
                    'stok_ton' => 21.0,
                    'kapasitas_gudang_ton' => 200.0,
                    'konsumsi_harian_ton' => 7.0,
                    'ketahanan_hari' => 3,
                    'status_stok' => 'Kritis',
                    'updated_by' => $actorId,
                ],
                [
                    'nama_komoditas' => 'Minyak Goreng Kita',
                    'satuan' => 'liter',
                    'kawasan' => 'Kawasan Barat',
                    'provinsi' => 'Sumatera Barat',
                    'wilayah' => 'Tuapejat (Mentawai)',
                    'nama_gudang' => 'Gudang Penyangga Tuapejat',
                    'het_resmi' => 15700,
                    'jenis_harga_acuan' => 'HET',
                    'zona_het' => 'Zona 2',
                    'nomor_sk_bapanas' => 'Permendag No. 18/2024 (Minyakita)',
                    'sumber_harga' => 'Kementerian Perdagangan (Kemendag)',
                    'tanggal_berlaku_acuan' => $berlakuAcuan,
                    'tanggal_berakhir_acuan' => null,
                    'versi_acuan' => '2025.1',
                    'sumber_data' => 'Manual Petugas',
                    'harga_pasar' => 16500,
                    'stok_ton' => 26.0,
                    'kapasitas_gudang_ton' => 80.0,
                    'konsumsi_harian_ton' => 2.5,
                    'ketahanan_hari' => 10,
                    'status_stok' => 'Aman',
                    'updated_by' => $actorId,
                ],

                // Kawasan Tengah (Zona 1 Sulawesi & Zona 2 NTT)
                [
                    'nama_komoditas' => 'Beras Medium',
                    'satuan' => 'kg',
                    'kawasan' => 'Kawasan Tengah',
                    'provinsi' => 'Nusa Tenggara Timur',
                    'wilayah' => 'Kalabahi (Alor)',
                    'nama_gudang' => 'Gudang Bulog Kancab Kalabahi',
                    'het_resmi' => 13100,
                    'jenis_harga_acuan' => 'HET',
                    'zona_het' => 'Zona 2',
                    'nomor_sk_bapanas' => 'Perbadan Pangan No. 5/2024 (Zona 2)',
                    'sumber_harga' => 'Badan Pangan Nasional (Bapanas)',
                    'tanggal_berlaku_acuan' => $berlakuAcuan,
                    'tanggal_berakhir_acuan' => null,
                    'versi_acuan' => '2025.1',
                    'sumber_data' => 'Manual Petugas',
                    'harga_pasar' => 17500,
                    'stok_ton' => 24.5,
                    'kapasitas_gudang_ton' => 250.0,
                    'konsumsi_harian_ton' => 8.0,
                    'ketahanan_hari' => 3,
                    'status_stok' => 'Kritis',
                    'updated_by' => $actorId,
                ],
                [
                    'nama_komoditas' => 'LPG 3 Kg',
                    'satuan' => 'tabung',
                    'kawasan' => 'Kawasan Tengah',
                    'provinsi' => 'Nusa Tenggara Timur',
                    'wilayah' => 'Kalabahi (Alor)',
                    'nama_gudang' => 'Sub-Depo Pertamina Kalabahi',
                    'het_resmi' => 20000,
                    'jenis_harga_acuan' => 'HET',
                    'zona_het' => 'Zona 2',
                    'nomor_sk_bapanas' => 'SK Gub. NTT HET Elpiji 3 Kg 2025',
                    'sumber_harga' => 'SK Gubernur NTT / Pertamina',
                    'tanggal_berlaku_acuan' => $berlakuAcuan,
                    'tanggal_berakhir_acuan' => null,
                    'versi_acuan' => '2025.1',
                    'sumber_data' => 'Manual Petugas',
                    'harga_pasar' => 26000,
                    'stok_ton' => 6.5,
                    'kapasitas_gudang_ton' => 45.0,
                    'konsumsi_harian_ton' => 2.1,
                    'ketahanan_hari' => 3,
                    'status_stok' => 'Kritis',
                    'updated_by' => $actorId,
                ],
                [
                    'nama_komoditas' => 'Beras Medium',
                    'satuan' => 'kg',
                    'kawasan' => 'Kawasan Tengah',
                    'provinsi' => 'Sulawesi Utara',
                    'wilayah' => 'Tahuna (Kep. Sangihe)',
                    'nama_gudang' => 'Gudang Bulog Tahuna',
                    'het_resmi' => 12500,
                    'jenis_harga_acuan' => 'HET',
                    'zona_het' => 'Zona 1',
                    'nomor_sk_bapanas' => 'Perbadan Pangan No. 5/2024 (Zona 1)',
                    'sumber_harga' => 'Badan Pangan Nasional (Bapanas)',
                    'tanggal_berlaku_acuan' => $berlakuAcuan,
                    'tanggal_berakhir_acuan' => null,
                    'versi_acuan' => '2025.1',
                    'sumber_data' => 'Manual Petugas',
                    'harga_pasar' => 13200,
                    'stok_ton' => 68.0,
                    'kapasitas_gudang_ton' => 140.0,
                    'konsumsi_harian_ton' => 5.5,
                    'ketahanan_hari' => 12,
                    'status_stok' => 'Aman',
                    'updated_by' => $actorId,
                ],
                [
                    'nama_komoditas' => 'Gula Pasir Curah',
                    'satuan' => 'kg',
                    'kawasan' => 'Kawasan Tengah',
                    'provinsi' => 'Nusa Tenggara Timur',
                    'wilayah' => 'Waingapu (Sumba Timur)',
                    'nama_gudang' => 'Gudang Bulog Waingapu',
                    'het_resmi' => 17500,
                    'jenis_harga_acuan' => 'HET',
                    'zona_het' => 'Zona 2',
                    'nomor_sk_bapanas' => 'Perbadan Pangan No. 5/2024 (Zona 2)',
                    'sumber_harga' => 'Badan Pangan Nasional (Bapanas)',
                    'tanggal_berlaku_acuan' => $berlakuAcuan,
                    'tanggal_berakhir_acuan' => null,
                    'versi_acuan' => '2025.1',
                    'sumber_data' => 'Manual Petugas',
                    'harga_pasar' => 19500,
                    'stok_ton' => 18.0,
                    'kapasitas_gudang_ton' => 90.0,
                    'konsumsi_harian_ton' => 3.0,
                    'ketahanan_hari' => 6,
                    'status_stok' => 'Waspada',
                    'updated_by' => $actorId,
                ],

                // Kawasan Timur (Zona 3 Maluku & Papua)
                [
                    'nama_komoditas' => 'Beras Medium',
                    'satuan' => 'kg',
                    'kawasan' => 'Kawasan Timur',
                    'provinsi' => 'Maluku',
                    'wilayah' => 'Saumlaki (Kep. Tanimbar)',
                    'nama_gudang' => 'Gudang Bulog Saumlaki',
                    'het_resmi' => 13500,
                    'jenis_harga_acuan' => 'HET',
                    'zona_het' => 'Zona 3',
                    'nomor_sk_bapanas' => 'Perbadan Pangan No. 5/2024 (Zona 3)',
                    'sumber_harga' => 'Badan Pangan Nasional (Bapanas)',
                    'tanggal_berlaku_acuan' => $berlakuAcuan,
                    'tanggal_berakhir_acuan' => null,
                    'versi_acuan' => '2025.1',
                    'sumber_data' => 'Manual Petugas',
                    'harga_pasar' => 18500,
                    'stok_ton' => 16.5,
                    'kapasitas_gudang_ton' => 160.0,
                    'konsumsi_harian_ton' => 5.5,
                    'ketahanan_hari' => 3,
                    'status_stok' => 'Kritis',
                    'updated_by' => $actorId,
                ],
                [
                    'nama_komoditas' => 'Minyak Goreng Kita',
                    'satuan' => 'liter',
                    'kawasan' => 'Kawasan Timur',
                    'provinsi' => 'Papua',
                    'wilayah' => 'Biak (Papua)',
                    'nama_gudang' => 'Gudang Bulog Kancab Biak',
                    'het_resmi' => 15700,
                    'jenis_harga_acuan' => 'HET',
                    'zona_het' => 'Zona 3',
                    'nomor_sk_bapanas' => 'Permendag No. 18/2024 (Minyakita)',
                    'sumber_harga' => 'Kementerian Perdagangan (Kemendag)',
                    'tanggal_berlaku_acuan' => $berlakuAcuan,
                    'tanggal_berakhir_acuan' => null,
                    'versi_acuan' => '2025.1',
                    'sumber_data' => 'Manual Petugas',
                    'harga_pasar' => 18000,
                    'stok_ton' => 21.0,
                    'kapasitas_gudang_ton' => 110.0,
                    'konsumsi_harian_ton' => 3.5,
                    'ketahanan_hari' => 6,
                    'status_stok' => 'Waspada',
                    'updated_by' => $actorId,
                ],
                [
                    'nama_komoditas' => 'Beras Medium',
                    'satuan' => 'kg',
                    'kawasan' => 'Kawasan Timur',
                    'provinsi' => 'Papua Selatan',
                    'wilayah' => 'Merauke (Papua Selatan)',
                    'nama_gudang' => 'Gudang Bulog Kancab Merauke',
                    'het_resmi' => 13500,
                    'jenis_harga_acuan' => 'HET',
                    'zona_het' => 'Zona 3',
                    'nomor_sk_bapanas' => 'Perbadan Pangan No. 5/2024 (Zona 3)',
                    'sumber_harga' => 'Badan Pangan Nasional (Bapanas)',
                    'tanggal_berlaku_acuan' => $berlakuAcuan,
                    'tanggal_berakhir_acuan' => null,
                    'versi_acuan' => '2025.1',
                    'sumber_data' => 'Manual Petugas',
                    'harga_pasar' => 13800,
                    'stok_ton' => 145.0,
                    'kapasitas_gudang_ton' => 300.0,
                    'konsumsi_harian_ton' => 9.0,
                    'ketahanan_hari' => 16,
                    'status_stok' => 'Aman',
                    'updated_by' => $actorId,
                ],
            ];

            $komoditasMap = [];
            foreach ($komoditas as $item) {
                $record = KomoditasHarga::query()->updateOrCreate(
                    [
                        'nama_komoditas' => $item['nama_komoditas'],
                        'wilayah' => $item['wilayah'],
                    ],
                    $item
                );
                $komoditasMap[$item['nama_komoditas'].'|'.$item['wilayah']] = $record;

                // Seed 5-day price history once per commodity
                if ($record->histories()->count() === 0) {
                    $baseHarga = (int) $record->harga_pasar;
                    $baseHet = (int) $record->het_resmi;
                    $deltas = [-1200, -800, -600, -300, 0];
                    foreach ($deltas as $idx => $delta) {
                        $daysAgo = count($deltas) - 1 - $idx;
                        KomoditasHargaHistory::query()->create([
                            'komoditas_harga_id' => $record->id,
                            'harga_pasar' => max($baseHet, $baseHarga + $delta),
                            'het_resmi' => $baseHet,
                            'jenis_harga_acuan' => $record->jenis_harga_acuan ?? 'HET',
                            'sumber_data' => 'Manual Petugas',
                            'updated_by' => $actorId,
                            'catatan' => $daysAgo === 0 ? 'Pemantauan terbaru pasar.' : "Survei pasar H-{$daysAgo}.",
                            'recorded_at' => $now->copy()->subDays($daysAgo),
                        ]);
                    }
                }
            }

            // 3. Data Aduan Warga Contoh (6 Laporan Lintas Kawasan, Snapshot Acuan Lengkap)
            $aduans = [
                [
                    'client_submission_id' => 'showcase-aduan-01',
                    'komoditas_key' => 'Beras Medium|Ranai (Natuna)',
                    'nama_pelapor' => 'Rizky Saputra',
                    'kawasan' => 'Kawasan Barat',
                    'provinsi' => 'Kepulauan Riau',
                    'wilayah' => 'Ranai (Natuna)',
                    'lokasi_pasar' => 'Pasar Ranai Natuna',
                    'nama_komoditas' => 'Beras Medium',
                    'satuan' => 'kg',
                    'kategori_penyebab' => 'Kendala Distribusi',
                    'harga_dilaporkan' => 17000,
                    'keterangan' => 'Harga naik sejak kapal Tol Laut T-3 tertahan gelombang di Laut Natuna Utara.',
                    'status_verifikasi' => 'Menunggu Verifikasi',
                    'catatan_disposisi' => null,
                    'ringkasan_publik' => 'Laporan diterima dan menunggu pemeriksaan petugas wilayah.',
                    'reported_at' => $now->copy()->subHours(6),
                    'verified_by' => null,
                    'verified_at' => null,
                ],
                [
                    'client_submission_id' => 'showcase-aduan-02',
                    'komoditas_key' => 'Minyak Goreng Kita|Tuapejat (Mentawai)',
                    'nama_pelapor' => 'Larasati',
                    'kawasan' => 'Kawasan Barat',
                    'provinsi' => 'Sumatera Barat',
                    'wilayah' => 'Tuapejat (Mentawai)',
                    'lokasi_pasar' => 'Pasar Tuapejat',
                    'nama_komoditas' => 'Minyak Goreng Kita',
                    'satuan' => 'liter',
                    'kategori_penyebab' => 'Kondisi Pasar Lainnya',
                    'harga_dilaporkan' => 16800,
                    'keterangan' => 'Selisih kecil karena biaya angkut lokal ke kios dalam pulau.',
                    'status_verifikasi' => 'Terverifikasi',
                    'catatan_disposisi' => 'Masih dalam batas kewajaran ongkos angkut antarkecamatan.',
                    'ringkasan_publik' => 'Hasil pemeriksaan menunjukkan selisih dipengaruhi biaya angkut lokal.',
                    'reported_at' => $now->copy()->subHours(18),
                    'verified_by' => $actorId,
                    'verified_at' => $now->copy()->subHours(10),
                ],
                [
                    'client_submission_id' => 'showcase-aduan-03',
                    'komoditas_key' => 'Beras Medium|Kalabahi (Alor)',
                    'nama_pelapor' => 'Rendi',
                    'kawasan' => 'Kawasan Tengah',
                    'provinsi' => 'Nusa Tenggara Timur',
                    'wilayah' => 'Kalabahi (Alor)',
                    'lokasi_pasar' => 'Pasar Inpres Lipa Kalabahi',
                    'nama_komoditas' => 'Beras Medium',
                    'satuan' => 'kg',
                    'kategori_penyebab' => 'Kendala Distribusi',
                    'harga_dilaporkan' => 18000,
                    'keterangan' => 'Pedagang beralasan kapal Tol Laut dari Kupang tertahan cuaca sehingga stok menipis.',
                    'status_verifikasi' => 'Terverifikasi',
                    'catatan_disposisi' => 'Bukti harga sesuai temuan lapangan. Diteruskan ke Satgas Pangan untuk Operasi Pasar SPHP.',
                    'ringkasan_publik' => 'Laporan terverifikasi; disiapkan penyaluran beras SPHP Bulog.',
                    'reported_at' => $now->copy()->subHours(14),
                    'verified_by' => $actorId,
                    'verified_at' => $now->copy()->subHours(5),
                ],
                [
                    'client_submission_id' => 'showcase-aduan-04',
                    'komoditas_key' => 'LPG 3 Kg|Kalabahi (Alor)',
                    'nama_pelapor' => 'Yusuf B.',
                    'kawasan' => 'Kawasan Tengah',
                    'provinsi' => 'Nusa Tenggara Timur',
                    'wilayah' => 'Kalabahi (Alor)',
                    'lokasi_pasar' => 'Pangkalan Kenari',
                    'nama_komoditas' => 'LPG 3 Kg',
                    'satuan' => 'tabung',
                    'kategori_penyebab' => 'Keterbatasan Stok',
                    'harga_dilaporkan' => 27000,
                    'keterangan' => 'Pembelian dibatasi 1 tabung per keluarga, harga eceran di atas HET.',
                    'status_verifikasi' => 'Menunggu Verifikasi',
                    'catatan_disposisi' => null,
                    'ringkasan_publik' => 'Laporan diterima dan menunggu pengecekan stok pangkalan.',
                    'reported_at' => $now->copy()->subHours(4),
                    'verified_by' => null,
                    'verified_at' => null,
                ],
                [
                    'client_submission_id' => 'showcase-aduan-05',
                    'komoditas_key' => 'Beras Medium|Saumlaki (Kep. Tanimbar)',
                    'nama_pelapor' => 'Marthinus L.',
                    'kawasan' => 'Kawasan Timur',
                    'provinsi' => 'Maluku',
                    'wilayah' => 'Saumlaki (Kep. Tanimbar)',
                    'lokasi_pasar' => 'Pasar Omele Saumlaki',
                    'nama_komoditas' => 'Beras Medium',
                    'satuan' => 'kg',
                    'kategori_penyebab' => 'Kendala Distribusi',
                    'harga_dilaporkan' => 19000,
                    'keterangan' => 'Pasokan beras medium di pasar terbatas menunggu kapal dari Ambon melewati Laut Banda.',
                    'status_verifikasi' => 'Dalam Tindak Lanjut',
                    'catatan_disposisi' => 'Dikoordinasikan dengan Kanwil BULOG Maluku untuk pelepasan stok cadangan pemerintah.',
                    'ringkasan_publik' => 'Petugas berkoordinasi dengan Bulog setempat untuk percepatan pasokan.',
                    'reported_at' => $now->copy()->subHours(20),
                    'verified_by' => $actorId,
                    'verified_at' => $now->copy()->subHours(8),
                ],
                [
                    'client_submission_id' => 'showcase-aduan-06',
                    'komoditas_key' => 'Beras Medium|Merauke (Papua Selatan)',
                    'nama_pelapor' => 'Yohana K.',
                    'kawasan' => 'Kawasan Timur',
                    'provinsi' => 'Papua Selatan',
                    'wilayah' => 'Merauke (Papua Selatan)',
                    'lokasi_pasar' => 'Pasar Wamanggu Merauke',
                    'nama_komoditas' => 'Beras Medium',
                    'satuan' => 'kg',
                    'kategori_penyebab' => 'Kondisi Pasar Lainnya',
                    'harga_dilaporkan' => 14000,
                    'keterangan' => 'Harga mulai stabil setelah KM Logistik Nusantara 6 bersandar di pelabuhan.',
                    'status_verifikasi' => 'Terverifikasi',
                    'catatan_disposisi' => 'Kondisi harga terkendali di kisaran HET Zona 3.',
                    'ringkasan_publik' => 'Harga pasar terpantau stabil mendekati harga acuan resmi.',
                    'reported_at' => $now->copy()->subDays(2),
                    'verified_by' => $actorId,
                    'verified_at' => $now->copy()->subDay(),
                ],
            ];

            foreach ($aduans as $aduanData) {
                $kom = $komoditasMap[$aduanData['komoditas_key']] ?? null;
                unset($aduanData['komoditas_key']);

                $aduan = AduanHarga::query()->updateOrCreate(
                    ['client_submission_id' => $aduanData['client_submission_id']],
                    array_merge($aduanData, [
                        'user_id' => null,
                        'komoditas_id' => $kom?->id,
                        'het_acuan' => $kom?->het_resmi,
                        'jenis_harga_acuan' => $kom?->jenis_harga_acuan ?? 'HET',
                        'sumber_harga_acuan' => $kom?->sumber_harga,
                        'dasar_regulasi_acuan' => $kom?->nomor_sk_bapanas,
                        'versi_acuan' => $kom?->versi_acuan ?? '2025.1',
                        'status_acuan' => $kom ? 'Tersedia' : 'Belum Tersedia',
                    ])
                );

                if ($aduan->statusHistories()->count() === 0) {
                    AduanStatusHistory::query()->create([
                        'aduan_harga_id' => $aduan->id,
                        'user_id' => $actorId,
                        'from_status' => null,
                        'to_status' => 'Menunggu Verifikasi',
                        'catatan' => 'Laporan awal diterima sistem.',
                        'created_at' => $aduan->reported_at ?? $now->copy()->subDays(2),
                    ]);

                    if ($aduan->status_verifikasi !== 'Menunggu Verifikasi') {
                        AduanStatusHistory::query()->create([
                            'aduan_harga_id' => $aduan->id,
                            'user_id' => $actorId,
                            'from_status' => 'Menunggu Verifikasi',
                            'to_status' => $aduan->status_verifikasi,
                            'catatan' => $aduan->catatan_disposisi ?: 'Status diperbarui petugas.',
                            'created_at' => $aduan->verified_at ?? $now->copy()->subDay(),
                        ]);
                    }
                }
            }

            // 4. Log Keputusan EWS Peringatan Krisis (3 Wilayah)
            $crisisLogs = [
                [
                    'user_id' => $actorId,
                    'kawasan' => 'Kawasan Barat',
                    'provinsi' => 'Kepulauan Riau',
                    'wilayah' => 'Ranai (Natuna)',
                    'level_krisis' => 'SIAGA KRISIS 1',
                    'tindakan' => 'Operasi Pasar Murah',
                    'komoditas_fokus' => 'Beras Medium',
                    'kuota_rekomendasi_ton' => 10.0,
                    'lokasi_intervensi' => 'Pasar Ranai Natuna',
                    'catatan_keputusan' => 'Pelepasan cadangan beras 10 ton akibat tertahannya KM Logistik Nusantara 4 di Laut Natuna Utara.',
                ],
                [
                    'user_id' => $actorId,
                    'kawasan' => 'Kawasan Tengah',
                    'provinsi' => 'Nusa Tenggara Timur',
                    'wilayah' => 'Kalabahi (Alor)',
                    'level_krisis' => 'SIAGA KRISIS 1',
                    'tindakan' => 'Operasi Pasar Murah',
                    'komoditas_fokus' => 'Beras Medium',
                    'kuota_rekomendasi_ton' => 12.0,
                    'lokasi_intervensi' => 'Pasar Inpres Lipa Kalabahi',
                    'catatan_keputusan' => 'Rekomendasi pelepasan 12 ton beras SPHP Bulog akibat penahanan KM Logistik Nusantara 3 di Selat Pantar.',
                ],
                [
                    'user_id' => $actorId,
                    'kawasan' => 'Kawasan Timur',
                    'provinsi' => 'Maluku',
                    'wilayah' => 'Saumlaki (Kep. Tanimbar)',
                    'level_krisis' => 'SIAGA KRISIS 1',
                    'tindakan' => 'Tunda Peringatan',
                    'komoditas_fokus' => 'Beras Medium',
                    'kuota_rekomendasi_ton' => 0,
                    'lokasi_intervensi' => 'Gudang Bulog Saumlaki',
                    'catatan_keputusan' => 'Menunggu laporan bongkar muat penyangga dari KM Logistik Nusantara 2 setelah gelombang Laut Banda mereda.',
                ],
            ];

            foreach ($crisisLogs as $log) {
                PeringatanKrisisLog::query()->firstOrCreate(
                    [
                        'wilayah' => $log['wilayah'],
                        'level_krisis' => $log['level_krisis'],
                        'komoditas_fokus' => $log['komoditas_fokus'],
                    ],
                    $log
                );
            }

            // 5. Berita & Hasil Tindak Lanjut Lintas Nusantara (5 Artikel)
            $beritas = [
                [
                    'judul' => 'Operasi Pasar Beras SPHP di Pasar Inpres Kalabahi Tekan Harga Jadi Rp 13.500/kg',
                    'kategori' => 'Operasi Pasar',
                    'kawasan' => 'Kawasan Tengah',
                    'wilayah' => 'Kalabahi (Alor)',
                    'ringkasan' => 'Menindaklanjuti laporan warga soal lonjakan beras akibat cuaca Selat Pantar, Disperindag & Bulog melepas 12 ton beras SPHP.',
                    'isi_lengkap' => 'Satgas Pangan Kabupaten Alor bersama Bulog menggelar Operasi Pasar Stabilisasi Pasokan dan Harga Pangan (SPHP). Penyaluran langsung 12 ton beras medium berhasil menekan harga eceran dari Rp 17.500/kg menjadi Rp 13.500/kg.',
                    'dampak_sebelum' => 'Rp 17.500/kg',
                    'dampak_sesudah' => 'Rp 13.500/kg',
                    'jumlah_aduan_terkait' => 14,
                    'sumber' => 'Disperindag & Bulog Alor',
                    'tanggal_terbit' => $now->toDateString(),
                ],
                [
                    'judul' => 'Mitigasi Gelombang Laut Natuna Utara: Bulog Ranai Siagakan Cadangan 10 Ton Beras',
                    'kategori' => 'Info Pelayaran',
                    'kawasan' => 'Kawasan Barat',
                    'wilayah' => 'Ranai (Natuna)',
                    'ringkasan' => 'Sembari menunggu KM Logistik Nusantara 4 melintas aman, stok penyangga Gudang Ranai dioptimalkan untuk kios pasar rakyat.',
                    'isi_lengkap' => 'Mengantisipasi gelombang 2,8 m di Laut Natuna Utara, kantor wilayah Bulog Kepulauan Riau berkoordinasi dengan Syahbandar Ranai guna menyiapkan penyaluran bertahap 10 ton beras medium agar harga di Pasar Ranai tetap terkendali.',
                    'dampak_sebelum' => 'Rp 16.800/kg',
                    'dampak_sesudah' => 'Stok +10 Ton',
                    'jumlah_aduan_terkait' => 5,
                    'sumber' => 'BULOG & Disperindag Kepri',
                    'tanggal_terbit' => $now->copy()->subDay()->toDateString(),
                ],
                [
                    'judul' => 'KM Logistik Nusantara 6 Bersandar di Merauke, Harga Beras Stabil di Zona 3',
                    'kategori' => 'Stabilisasi Harga',
                    'kawasan' => 'Kawasan Timur',
                    'wilayah' => 'Merauke (Papua Selatan)',
                    'ringkasan' => 'Bongkar muat 360 ton bahan pokok di Pelabuhan Merauke menjaga ketahanan stok Gudang Bulog tetap aman hingga 16 hari.',
                    'isi_lengkap' => 'Kedatangan KM Logistik Nusantara 6 tepat waktu melalui koridor Trayek T-23 memperkuat pasokan beras, minyak goreng, dan pupuk di Papua Selatan sehingga harga beras di Pasar Wamanggu stabil mendekati HET Zona 3 (Rp 13.500/kg).',
                    'dampak_sebelum' => 'Rp 15.200/kg',
                    'dampak_sesudah' => 'Rp 13.800/kg',
                    'jumlah_aduan_terkait' => 2,
                    'sumber' => 'Pelindo & BULOG Merauke',
                    'tanggal_terbit' => $now->copy()->subDays(2)->toDateString(),
                ],
                [
                    'judul' => 'Koordinasi Satgas Pangan Maluku Hadapi Lonjakan Harga Beras di Saumlaki',
                    'kategori' => 'Tindak Lanjut',
                    'kawasan' => 'Kawasan Timur',
                    'wilayah' => 'Saumlaki (Kep. Tanimbar)',
                    'ringkasan' => 'Verifikasi harga di Pasar Omele menindaklanjuti perlambatan kapal Tol Laut T-27 di Laut Banda.',
                    'isi_lengkap' => 'Menindaklanjuti laporan masyarakat melalui aplikasi NusaChain, tim pengawas pasar Kepulauan Tanimbar memverifikasi harga beras medium di Pasar Omele sekaligus mempersiapkan penjadwalan operasi pasar bersama BULOG Maluku.',
                    'dampak_sebelum' => 'Rp 19.000/kg',
                    'dampak_sesudah' => 'Rencana Intervensi',
                    'jumlah_aduan_terkait' => 4,
                    'sumber' => 'Disperindag Kep. Tanimbar',
                    'tanggal_terbit' => $now->copy()->subDays(3)->toDateString(),
                ],
                [
                    'judul' => 'Distribusi Tol Laut Sulawesi Utara ke Tahuna Berjalan Lancar',
                    'kategori' => 'Info Pelayaran',
                    'kawasan' => 'Kawasan Tengah',
                    'wilayah' => 'Tahuna (Kep. Sangihe)',
                    'ringkasan' => 'KM Sabuk Nusantara 69 menjaga stok pangan perbatasan utara Sulawesi aman 12 hari dengan harga mendekati HET Zona 1.',
                    'isi_lengkap' => 'Pelayaran rutin Trayek T-5 dari Bitung menuju Tahuna berlangsung normal di tengah gelombang 1,5 m Laut Sulawesi. Stok beras di Gudang Bulog Tahuna mencukupi kebutuhan masyarakat kepulauan perbatasan.',
                    'dampak_sebelum' => 'Stok 8 Hari',
                    'dampak_sesudah' => 'Stok 12 Hari',
                    'jumlah_aduan_terkait' => 0,
                    'sumber' => 'Syahbandar Bitung & Tahuna',
                    'tanggal_terbit' => $now->copy()->subDays(4)->toDateString(),
                ],
            ];

            foreach ($beritas as $berita) {
                BeritaLaporan::query()->updateOrCreate(
                    ['judul' => $berita['judul']],
                    $berita
                );
            }
        });
    }
}
