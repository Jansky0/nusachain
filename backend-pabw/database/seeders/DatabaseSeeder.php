<?php

namespace Database\Seeders;

use App\Models\BeritaLaporan;
use App\Models\PeringatanKrisisLog;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Modules\AduanHarga\Models\AduanHarga;
use Modules\Komoditas\Models\KomoditasHarga;
use Modules\Logistik\Models\KapalLogistik;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the NusaChain Command Center database with realistic Tol Laut NTT data.
     */
    public function run(): void
    {
        // 1. Akun Petugas Internal RBAC (3 Role + 1 Akun Nonaktif untuk uji UC-01)
        $admin = User::factory()->admin()->create([
            'nip' => '198204112008011004',
            'name' => 'Drs. Hendra Wijaya',
            'email' => 'admin@nusachain.id',
            'instansi' => 'Sekretariat Satgas Pangan & Maritim NTT',
            'is_active' => true,
            'password' => 'password',
        ]);

        $disperindag = User::factory()->disperindag()->create([
            'nip' => '199007152015032001',
            'name' => 'Ibu Sarah, S.E.',
            'email' => 'disperindag@nusachain.id',
            'instansi' => 'Dinas Perdagangan Kab. Alor',
            'is_active' => true,
            'password' => 'password',
        ]);

        $logistik = User::factory()->logistik()->create([
            'nip' => '199411022019021007',
            'name' => 'Yeremia Pratama',
            'email' => 'logistik@nusachain.id',
            'instansi' => 'Perum BULOG & Syahbandar Kalabahi',
            'is_active' => true,
            'password' => 'password',
        ]);

        User::factory()->logistik()->inactive()->create([
            'nip' => '199801012022031009',
            'name' => 'Ardiansyah (Nonaktif)',
            'email' => 'nonaktif@nusachain.id',
            'instansi' => 'Staf Magang Pelabuhan',
            'password' => 'password',
        ]);

        // 2. Data Armada Tol Laut & Perintis NTT lengkap dengan Telemetri AIS
        $kapals = [
            [
                'kode_kapal' => 'TL-13-KM03',
                'mmsi' => '525014389',
                'nama_kapal' => 'KM Logistik Nusantara 3',
                'rute_asal' => 'Tenau (Kupang)',
                'pelabuhan_transit' => 'Wini (TTU)',
                'rute_tujuan' => 'Kalabahi (Alor)',
                'muatan_utama' => 'Beras Medium Bulog, Minyak Goreng Kita, Gula Pasir',
                'kapasitas_ton' => 320,
                'eta_tiba' => now()->addDays(2)->toDateString(),
                'tinggi_gelombang_m' => 2.7,
                'kecepatan_knot' => 3.2,
                'haluan_derajat' => 38,
                'status_pelayaran' => 'Tertunda Cuaca',
                'persentase_progres' => 62,
                'latitude' => -8.520000,
                'longitude' => 124.205000,
                'catatan' => 'Kecepatan diturunkan & tertahan sementara di perairan Selat Pantar akibat gelombang 2,7 m (Peringatan Dini BMKG).',
                'updated_by' => $logistik->id,
            ],
            [
                'kode_kapal' => 'PR-02-SN43',
                'mmsi' => '525009124',
                'nama_kapal' => 'KM Sabuk Nusantara 43',
                'rute_asal' => 'Tenau (Kupang)',
                'pelabuhan_transit' => null,
                'rute_tujuan' => 'Ba\'a (Rote Ndao)',
                'muatan_utama' => 'Beras SPHP, LPG 3 Kg, Tepung Terigu',
                'kapasitas_ton' => 180,
                'eta_tiba' => now()->addDays(1)->toDateString(),
                'tinggi_gelombang_m' => 1.4,
                'kecepatan_knot' => 11.2,
                'haluan_derajat' => 218,
                'status_pelayaran' => 'Berlayar',
                'persentase_progres' => 78,
                'latitude' => -10.520000,
                'longitude' => 123.220000,
                'catatan' => 'Kecepatan normal 11,2 knot menuju Pelabuhan Ba\'a.',
                'updated_by' => $logistik->id,
            ],
            [
                'kode_kapal' => 'TL-11-KN07',
                'mmsi' => '525128091',
                'nama_kapal' => 'KM Kendhaga Nusantara 7',
                'rute_asal' => 'Tanjung Perak (Surabaya)',
                'pelabuhan_transit' => 'Labuan Bajo',
                'rute_tujuan' => 'Waingapu (Sumba Timur)',
                'muatan_utama' => 'Beras Medium, Minyak Goreng, Garam Konsumsi',
                'kapasitas_ton' => 450,
                'eta_tiba' => now()->addDays(3)->toDateString(),
                'tinggi_gelombang_m' => 1.8,
                'kecepatan_knot' => 10.6,
                'haluan_derajat' => 126,
                'status_pelayaran' => 'Berlayar',
                'persentase_progres' => 54,
                'latitude' => -9.210000,
                'longitude' => 119.950000,
                'catatan' => 'Memasuki Laut Sawu bagian barat, jadwal tetap sesuai estimasi.',
                'updated_by' => $logistik->id,
            ],
            [
                'kode_kapal' => 'TL-14-KM05',
                'mmsi' => '525114205',
                'nama_kapal' => 'KM Logistik Nusantara 5',
                'rute_asal' => 'Tenau (Kupang)',
                'pelabuhan_transit' => null,
                'rute_tujuan' => 'Larantuka (Flores Timur)',
                'muatan_utama' => 'Beras Medium, Gula Pasir, Pupuk Subsidi',
                'kapasitas_ton' => 300,
                'eta_tiba' => now()->toDateString(),
                'tinggi_gelombang_m' => 1.1,
                'kecepatan_knot' => 0.0,
                'haluan_derajat' => 0,
                'status_pelayaran' => 'Bersandar',
                'persentase_progres' => 100,
                'latitude' => -8.344000,
                'longitude' => 122.981000,
                'catatan' => 'Sudah bersandar di Dermaga Larantuka dan proses bongkar muat menuju Gudang Bulog.',
                'updated_by' => $logistik->id,
            ],
            [
                'kode_kapal' => 'PR-09-AJ01',
                'mmsi' => '525099812',
                'nama_kapal' => 'KM Perintis Alor Jaya',
                'rute_asal' => 'Wini (TTU)',
                'pelabuhan_transit' => null,
                'rute_tujuan' => 'Kalabahi (Alor)',
                'muatan_utama' => 'Pasokan Darurat Beras 85 Ton & Telur Ayam',
                'kapasitas_ton' => 120,
                'eta_tiba' => now()->addDays(1)->toDateString(),
                'tinggi_gelombang_m' => 2.1,
                'kecepatan_knot' => 9.4,
                'haluan_derajat' => 15,
                'status_pelayaran' => 'Berlayar',
                'persentase_progres' => 45,
                'latitude' => -8.780000,
                'longitude' => 124.360000,
                'catatan' => 'Kapal pengumpan bantuan cepat menyuplai buffer stock Alor.',
                'updated_by' => $logistik->id,
            ],
        ];

        foreach ($kapals as $kapal) {
            KapalLogistik::create($kapal);
        }

        // 3. Data Master Komoditas, Regulasi HET Bapanas, & Gudang Penyangga
        $komoditas = [
            [
                'nama_komoditas' => 'Beras Medium',
                'satuan' => 'kg',
                'wilayah' => 'Kalabahi (Alor)',
                'nama_gudang' => 'Gudang Bulog Kancab Kalabahi',
                'het_resmi' => 12500,
                'nomor_sk_bapanas' => 'Kepbadan Pangan No. 299/2025 (Zona 2 NTT)',
                'harga_pasar' => 17500,
                'stok_ton' => 24.5,
                'kapasitas_gudang_ton' => 250.0,
                'konsumsi_harian_ton' => 8.0,
                'ketahanan_hari' => 3,
                'status_stok' => 'Kritis',
                'updated_by' => $logistik->id,
            ],
            [
                'nama_komoditas' => 'Minyak Goreng Kita',
                'satuan' => 'liter',
                'wilayah' => 'Kalabahi (Alor)',
                'nama_gudang' => 'Gudang Bulog Kancab Kalabahi',
                'het_resmi' => 15700,
                'nomor_sk_bapanas' => 'Permendag No. 18/2024 (Minyakita)',
                'harga_pasar' => 19000,
                'stok_ton' => 9.2,
                'kapasitas_gudang_ton' => 60.0,
                'konsumsi_harian_ton' => 2.1,
                'ketahanan_hari' => 4,
                'status_stok' => 'Waspada',
                'updated_by' => $logistik->id,
            ],
            [
                'nama_komoditas' => 'Gula Pasir Curah',
                'satuan' => 'kg',
                'wilayah' => 'Kalabahi (Alor)',
                'nama_gudang' => 'Gudang Pelindo Kalabahi Blok B',
                'het_resmi' => 17500,
                'nomor_sk_bapanas' => 'Kepbadan Pangan No. 299/2025 (Zona 2 NTT)',
                'harga_pasar' => 20000,
                'stok_ton' => 14.0,
                'kapasitas_gudang_ton' => 80.0,
                'konsumsi_harian_ton' => 2.2,
                'ketahanan_hari' => 6,
                'status_stok' => 'Waspada',
                'updated_by' => $logistik->id,
            ],
            [
                'nama_komoditas' => 'LPG 3 Kg',
                'satuan' => 'tabung',
                'wilayah' => 'Kalabahi (Alor)',
                'nama_gudang' => 'Sub-Depo Pertamina Kalabahi',
                'het_resmi' => 20000,
                'nomor_sk_bapanas' => 'SK Gub. NTT HET Elpiji 3 Kg 2025',
                'harga_pasar' => 26000,
                'stok_ton' => 6.5,
                'kapasitas_gudang_ton' => 45.0,
                'konsumsi_harian_ton' => 2.1,
                'ketahanan_hari' => 3,
                'status_stok' => 'Kritis',
                'updated_by' => $logistik->id,
            ],
            [
                'nama_komoditas' => 'Beras Medium',
                'satuan' => 'kg',
                'wilayah' => 'Ba\'a (Rote Ndao)',
                'nama_gudang' => 'Gudang Penyangga Ba\'a',
                'het_resmi' => 12500,
                'nomor_sk_bapanas' => 'Kepbadan Pangan No. 299/2025 (Zona 2 NTT)',
                'harga_pasar' => 12800,
                'stok_ton' => 58.0,
                'kapasitas_gudang_ton' => 120.0,
                'konsumsi_harian_ton' => 4.0,
                'ketahanan_hari' => 14,
                'status_stok' => 'Aman',
                'updated_by' => $logistik->id,
            ],
            [
                'nama_komoditas' => 'Minyak Goreng Kita',
                'satuan' => 'liter',
                'wilayah' => 'Larantuka (Flores Timur)',
                'nama_gudang' => 'Gudang Bulog Larantuka',
                'het_resmi' => 15700,
                'nomor_sk_bapanas' => 'Permendag No. 18/2024 (Minyakita)',
                'harga_pasar' => 16000,
                'stok_ton' => 42.0,
                'kapasitas_gudang_ton' => 90.0,
                'konsumsi_harian_ton' => 3.5,
                'ketahanan_hari' => 12,
                'status_stok' => 'Aman',
                'updated_by' => $logistik->id,
            ],
        ];

        $komoditasMap = [];
        foreach ($komoditas as $item) {
            $created = KomoditasHarga::create($item);
            $komoditasMap[$item['nama_komoditas'].'|'.$item['wilayah']] = $created->id;
        }

        // 4. Data Aduan Warga dari Aplikasi Mobile Flutter (berelasi ke komoditas & verifier)
        $aduans = [
            [
                'user_id' => null,
                'komoditas_id' => $komoditasMap['Beras Medium|Kalabahi (Alor)'] ?? null,
                'nama_pelapor' => 'Rendi',
                'wilayah' => 'Kalabahi (Alor)',
                'lokasi_pasar' => 'Pasar Inpres Lipa Kalabahi',
                'nama_komoditas' => 'Beras Medium',
                'harga_dilaporkan' => 18000,
                'het_acuan' => 12500,
                'keterangan' => 'Pedagang beralasan kapal Tol Laut dari Kupang tertahan cuaca sehingga stok menipis.',
                'status_verifikasi' => 'Terverifikasi',
                'catatan_disposisi' => 'Bukti harga sesuai temuan lapangan. Diteruskan ke Satgas Pangan untuk penjadwalan Operasi Pasar SPHP.',
                'verified_by' => $disperindag->id,
                'verified_at' => now()->subHours(5),
            ],
            [
                'user_id' => null,
                'komoditas_id' => $komoditasMap['Minyak Goreng Kita|Kalabahi (Alor)'] ?? null,
                'nama_pelapor' => 'Maria K.',
                'wilayah' => 'Kalabahi (Alor)',
                'lokasi_pasar' => 'Kios Mutiara Tanjung',
                'nama_komoditas' => 'Minyak Goreng Kita',
                'harga_dilaporkan' => 19500,
                'het_acuan' => 15700,
                'keterangan' => 'Harga naik Rp 3.800 di atas HET dalam 3 hari terakhir.',
                'status_verifikasi' => 'Ditindaklanjuti',
                'catatan_disposisi' => 'Tim pengawas pasar sudah melakukan teguran tertulis dan verifikasi ulang stok distributor.',
                'verified_by' => $disperindag->id,
                'verified_at' => now()->subDay(),
            ],
            [
                'user_id' => null,
                'komoditas_id' => $komoditasMap['LPG 3 Kg|Kalabahi (Alor)'] ?? null,
                'nama_pelapor' => 'Yusuf B.',
                'wilayah' => 'Kalabahi (Alor)',
                'lokasi_pasar' => 'Pangkalan Kenari',
                'nama_komoditas' => 'LPG 3 Kg',
                'harga_dilaporkan' => 27000,
                'het_acuan' => 20000,
                'keterangan' => 'Pembelian dibatasi 1 tabung per keluarga, harga eceran melambung di atas HET.',
                'status_verifikasi' => 'Menunggu Verifikasi',
                'catatan_disposisi' => null,
                'verified_by' => null,
                'verified_at' => null,
            ],
            [
                'user_id' => null,
                'komoditas_id' => $komoditasMap['Beras Medium|Ba\'a (Rote Ndao)'] ?? null,
                'nama_pelapor' => 'Andi P.',
                'wilayah' => 'Ba\'a (Rote Ndao)',
                'lokasi_pasar' => 'Pasar Metina',
                'nama_komoditas' => 'Beras Medium',
                'harga_dilaporkan' => 13000,
                'het_acuan' => 12500,
                'keterangan' => 'Harga relatif stabil mendekati HET karena kapal Sabuk Nusantara lancar.',
                'status_verifikasi' => 'Terverifikasi',
                'catatan_disposisi' => 'Masih dalam batas kewajaran biaya angkut antarkecamatan. Tetap dipantau.',
                'verified_by' => $admin->id,
                'verified_at' => now()->subHours(18),
            ],
        ];

        foreach ($aduans as $aduan) {
            AduanHarga::create($aduan);
        }

        // 5. Log Keputusan EWS Peringatan Krisis
        PeringatanKrisisLog::create([
            'user_id' => $disperindag->id,
            'wilayah' => 'Kalabahi (Alor)',
            'level_krisis' => 'SIAGA KRISIS 1',
            'tindakan' => 'Operasi Pasar Murah',
            'komoditas_fokus' => 'Beras Medium',
            'kuota_rekomendasi_ton' => 12.0,
            'lokasi_intervensi' => 'Pasar Inpres Lipa Kalabahi',
            'catatan_keputusan' => 'Rekomendasi pelepasan 12 ton beras SPHP Bulog akibat penahanan KM Logistik Nusantara 3 di Selat Pantar.',
        ]);

        PeringatanKrisisLog::create([
            'user_id' => $admin->id,
            'wilayah' => 'Kalabahi (Alor)',
            'level_krisis' => 'WASPADA TINGKAT II',
            'tindakan' => 'Tunda Peringatan',
            'komoditas_fokus' => 'Gula Pasir Curah',
            'kuota_rekomendasi_ton' => 0,
            'lokasi_intervensi' => 'Gudang Pelindo Kalabahi Blok B',
            'catatan_keputusan' => 'Masih terdapat pasokan lokal penyangga 6 hari dan KM Perintis Alor Jaya sedang berlayar menuju Kalabahi.',
        ]);

        // 6. Data Berita & Hasil Tindak Lanjut Laporan Warga
        $beritas = [
            [
                'judul' => 'Operasi Pasar Beras SPHP di Pasar Inpres Kalabahi Tekan Harga Jadi Rp 13.000/kg',
                'kategori' => 'Operasi Pasar',
                'wilayah' => 'Kalabahi (Alor)',
                'ringkasan' => 'Menindaklanjuti 14 laporan warga soal lonjakan beras akibat cuaca Selat Pantar, Disperindag & Bulog melepas 12 ton beras SPHP.',
                'isi_lengkap' => 'Menindaklanjuti 14 aduan warga yang masuk melalui NusaChain dari kawasan Pasar Inpres Lipa Kalabahi, Satgas Pangan Kabupaten Alor bersama Bulog menggelar Operasi Pasar Stabilisasi Pasokan dan Harga Pangan (SPHP). Penyaluran langsung 12 ton beras medium berhasil memotong praktik spekulasi pedagang perantara sehingga harga eceran turun dari Rp 17.500/kg menjadi Rp 13.000/kg.',
                'dampak_sebelum' => 'Rp 17.500/kg',
                'dampak_sesudah' => 'Rp 13.000/kg',
                'jumlah_aduan_terkait' => 14,
                'sumber' => 'Disperindag & Bulog Alor',
                'tanggal_terbit' => now()->toDateString(),
            ],
            [
                'judul' => 'Tindak Lanjut Aduan Warga: Satgas Pangan Sidak Pangkalan LPG 3 Kg di Kenari',
                'kategori' => 'Tindak Lanjut',
                'wilayah' => 'Kalabahi (Alor)',
                'ringkasan' => 'Pengecekan lapangan membuktikan adanya penimbunan stok di pengecer; harga kembali ditertibkan mendekati HET resmi.',
                'isi_lengkap' => 'Berdasarkan laporan terverifikasi dari warga mengenai harga LPG 3 Kg yang menembus Rp 27.000 per tabung, tim gabungan Disperindag dan Polres Alor melakukan sidak ke pangkalan resmi di kawasan Kenari. Pengecer yang menjual di atas HET diberi teguran keras dan distribusi langsung dipantau dengan kuota KTP warga.',
                'dampak_sebelum' => 'Rp 27.000/tabung',
                'dampak_sesudah' => 'Rp 20.500/tabung',
                'jumlah_aduan_terkait' => 9,
                'sumber' => 'Satgas Pangan Kab. Alor',
                'tanggal_terbit' => now()->subDay()->toDateString(),
            ],
            [
                'judul' => 'KM Perintis Alor Jaya Berangkat dari Wini Bawa 85 Ton Beras Penyangga',
                'kategori' => 'Info Pelayaran',
                'wilayah' => 'Wini → Kalabahi',
                'ringkasan' => 'Kapal pengumpan cepat dikirim untuk menjaga ketahanan stok pangan selama kapal Tol Laut utama tertahan gelombang.',
                'isi_lengkap' => 'Sebagai mitigasi status Waspada Logistik Tingkat II ketika KM Logistik Nusantara 3 tertahan gelombang 2,7 m di Selat Pantar, otoritas pelabuhan mengerahkan KM Perintis Alor Jaya dari Pelabuhan Wini (TTU) dengan muatan 85 ton beras dan bahan pokok tambahan guna menjaga ketahanan stok gudang tetap aman.',
                'dampak_sebelum' => 'Stok 3 Hari',
                'dampak_sesudah' => 'Tambahan +7 Hari',
                'jumlah_aduan_terkait' => 0,
                'sumber' => 'Syahbandar & Pelindo NTT',
                'tanggal_terbit' => now()->subDays(2)->toDateString(),
            ],
            [
                'judul' => 'Verifikasi Harga Minyak Goreng Kita di Kios Mutiara Tanjung Kembali Dekati HET',
                'kategori' => 'Stabilisasi Harga',
                'wilayah' => 'Kalabahi (Alor)',
                'ringkasan' => 'Pantauan ulang petugas menunjukkan pasokan minyak kemasan mulai normal usai pengiriman gelombang pertama.',
                'isi_lengkap' => 'Setelah status aduan dari Kios Mutiara Tanjung dinaikkan menjadi Ditindaklanjuti oleh admin dinas, tim pengawas pasar melakukan verifikasi ulang stok distributor. Harga Minyak Goreng Kita yang sempat menyentuh Rp 19.500/liter kini turun menjadi Rp 16.000/liter dan terus dipantau setiap pagi.',
                'dampak_sebelum' => 'Rp 19.500/liter',
                'dampak_sesudah' => 'Rp 16.000/liter',
                'jumlah_aduan_terkait' => 6,
                'sumber' => 'Disperindag & Satgas Pangan NTT',
                'tanggal_terbit' => now()->subDays(3)->toDateString(),
            ],
        ];

        foreach ($beritas as $berita) {
            BeritaLaporan::create($berita);
        }
    }
}
