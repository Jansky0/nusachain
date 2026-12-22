import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../models/nusachain_models.dart';

class ApiService extends ChangeNotifier {
  String _baseUrl;
  bool isOffline = false;
  bool isLoading = false;

  DashboardSummary? summary;
  List<KapalLogistik> kapals = [];
  List<KomoditasHarga> komoditas = [];
  List<AduanHarga> aduans = [];
  List<BeritaLaporan> beritas = [];

  final List<AduanHarga> _localAddedAduans = [];

  ApiService({String? initialBaseUrl})
      : _baseUrl = initialBaseUrl ?? _defaultBaseUrl() {
    _loadOfflineSeed();
  }

  static String _defaultBaseUrl() {
    const envUrl = String.fromEnvironment('API_BASE_URL', defaultValue: '');
    if (envUrl.isNotEmpty) {
      return envUrl;
    }
    return 'http://127.0.0.1:8000/api/v1';
  }

  String get baseUrl => _baseUrl;

  void updateBaseUrl(String newUrl) {
    final cleaned = newUrl.trim().replaceAll(RegExp(r'/+$'), '');
    if (cleaned.isNotEmpty) {
      _baseUrl = cleaned;
      notifyListeners();
      refreshAll();
    }
  }

  Future<void> refreshAll() async {
    if (kIsWeb &&
        Uri.base.host != '127.0.0.1' &&
        Uri.base.host != 'localhost' &&
        _baseUrl.contains('127.0.0.1')) {
      _fallbackToOffline();
      isLoading = false;
      notifyListeners();
      return;
    }

    isLoading = true;
    notifyListeners();

    try {
      var loaded = await _fetchFrom(_baseUrl);
      if (!loaded &&
          !kIsWeb &&
          defaultTargetPlatform == TargetPlatform.android &&
          _baseUrl == 'http://127.0.0.1:8000/api/v1') {
        const emulatorUrl = 'http://10.0.2.2:8000/api/v1';
        loaded = await _fetchFrom(emulatorUrl);
        if (loaded) {
          _baseUrl = emulatorUrl;
        }
      }

      if (!loaded) {
        _fallbackToOffline();
      }
    } catch (_) {
      _fallbackToOffline();
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> _fetchFrom(String targetUrl) async {
    try {
      final responses = await Future.wait([
        http.get(Uri.parse('$targetUrl/summary')).timeout(const Duration(seconds: 3)),
        http.get(Uri.parse('$targetUrl/logistik')).timeout(const Duration(seconds: 3)),
        http.get(Uri.parse('$targetUrl/komoditas')).timeout(const Duration(seconds: 3)),
        http.get(Uri.parse('$targetUrl/aduan')).timeout(const Duration(seconds: 3)),
        http.get(Uri.parse('$targetUrl/berita')).timeout(const Duration(seconds: 3)),
      ]);

      if (responses.every((r) => r.statusCode == 200)) {
        summary = DashboardSummary.fromJson(
          jsonDecode(responses[0].body) as Map<String, dynamic>,
        );
        kapals = (jsonDecode(responses[1].body) as List<dynamic>)
            .map((e) => KapalLogistik.fromJson(e as Map<String, dynamic>))
            .toList();
        komoditas = (jsonDecode(responses[2].body) as List<dynamic>)
            .map((e) => KomoditasHarga.fromJson(e as Map<String, dynamic>))
            .toList();
        aduans = (jsonDecode(responses[3].body) as List<dynamic>)
            .map((e) => AduanHarga.fromJson(e as Map<String, dynamic>))
            .toList();
        beritas = (jsonDecode(responses[4].body) as List<dynamic>)
            .map((e) => BeritaLaporan.fromJson(e as Map<String, dynamic>))
            .toList();
        isOffline = false;
        return true;
      }
    } catch (_) {
      return false;
    }
    return false;
  }

  Future<bool> submitAduan({
    required String namaPelapor,
    required String wilayah,
    required String lokasiPasar,
    required String namaKomoditas,
    required int hargaDilaporkan,
    required int hetAcuan,
    String? keterangan,
  }) async {
    try {
      final response = await http
          .post(
            Uri.parse('$_baseUrl/aduan'),
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
            body: jsonEncode({
              'nama_pelapor': namaPelapor,
              'wilayah': wilayah,
              'lokasi_pasar': lokasiPasar,
              'nama_komoditas': namaKomoditas,
              'harga_dilaporkan': hargaDilaporkan,
              'het_acuan': hetAcuan,
              'keterangan': keterangan,
            }),
          )
          .timeout(const Duration(seconds: 4));

      if (response.statusCode == 201 || response.statusCode == 200) {
        await refreshAll();
        return true;
      }
    } catch (_) {
      // Fall through to offline local save so field demos never fail.
    }

    final localItem = AduanHarga(
      id: DateTime.now().millisecondsSinceEpoch,
      namaPelapor: namaPelapor,
      wilayah: wilayah,
      lokasiPasar: lokasiPasar,
      namaKomoditas: namaKomoditas,
      hargaDilaporkan: hargaDilaporkan,
      hetAcuan: hetAcuan,
      keterangan: keterangan,
      statusVerifikasi: 'Menunggu Verifikasi (Tersimpan Lokal)',
    );
    _localAddedAduans.insert(0, localItem);
    _fallbackToOffline();
    notifyListeners();
    return false;
  }

  void _fallbackToOffline() {
    isOffline = true;
    _loadOfflineSeed();
  }

  void _loadOfflineSeed() {
    final seedKapals = [
      const KapalLogistik(
        id: 1,
        kodeKapal: 'TL-13-KM03',
        namaKapal: 'KM Logistik Nusantara 3',
        ruteAsal: 'Tenau (Kupang)',
        ruteTujuan: 'Kalabahi (Alor)',
        muatanUtama: 'Beras Medium Bulog, Minyak Goreng Kita, Gula Pasir',
        kapasitasTon: 320,
        etaTiba: '09 Des 2026',
        tinggiGelombangM: 2.7,
        statusPelayaran: 'Tertunda Cuaca',
        persentaseProgres: 62,
        catatan: 'Tertahan sementara di Selat Pantar karena gelombang 2,7 m (BMKG).',
      ),
      const KapalLogistik(
        id: 2,
        kodeKapal: 'PR-09-AJ01',
        namaKapal: 'KM Perintis Alor Jaya',
        ruteAsal: 'Wini (TTU)',
        ruteTujuan: 'Kalabahi (Alor)',
        muatanUtama: 'Pasokan Darurat Beras 85 Ton & Telur Ayam',
        kapasitasTon: 120,
        etaTiba: '08 Des 2026',
        tinggiGelombangM: 2.1,
        statusPelayaran: 'Berlayar',
        persentaseProgres: 45,
        catatan: 'Kapal pengumpan bantuan cepat menyuplai buffer stock Alor.',
      ),
      const KapalLogistik(
        id: 3,
        kodeKapal: 'PR-02-SN43',
        namaKapal: 'KM Sabuk Nusantara 43',
        ruteAsal: 'Tenau (Kupang)',
        ruteTujuan: "Ba'a (Rote Ndao)",
        muatanUtama: 'Beras SPHP, LPG 3 Kg, Tepung Terigu',
        kapasitasTon: 180,
        etaTiba: '08 Des 2026',
        tinggiGelombangM: 1.4,
        statusPelayaran: 'Berlayar',
        persentaseProgres: 78,
        catatan: "Kecepatan normal 11 knot menuju Pelabuhan Ba'a.",
      ),
      const KapalLogistik(
        id: 4,
        kodeKapal: 'TL-14-KM05',
        namaKapal: 'KM Logistik Nusantara 5',
        ruteAsal: 'Tenau (Kupang)',
        ruteTujuan: 'Larantuka (Flores Timur)',
        muatanUtama: 'Beras Medium, Gula Pasir, Pupuk Subsidi',
        kapasitasTon: 300,
        etaTiba: '07 Des 2026',
        tinggiGelombangM: 1.1,
        statusPelayaran: 'Bersandar',
        persentaseProgres: 100,
        catatan: 'Sudah bersandar dan proses bongkar muat menuju Gudang Bulog.',
      ),
    ];

    final seedKomoditas = [
      const KomoditasHarga(
        id: 1,
        namaKomoditas: 'Beras Medium',
        satuan: 'kg',
        wilayah: 'Kalabahi (Alor)',
        hetResmi: 12500,
        hargaPasar: 17500,
        stokTon: 24.5,
        ketahananHari: 3,
        statusStok: 'Kritis',
      ),
      const KomoditasHarga(
        id: 2,
        namaKomoditas: 'LPG 3 Kg',
        satuan: 'tabung',
        wilayah: 'Kalabahi (Alor)',
        hetResmi: 20000,
        hargaPasar: 26000,
        stokTon: 6.5,
        ketahananHari: 3,
        statusStok: 'Kritis',
      ),
      const KomoditasHarga(
        id: 3,
        namaKomoditas: 'Minyak Goreng Kita',
        satuan: 'liter',
        wilayah: 'Kalabahi (Alor)',
        hetResmi: 15700,
        hargaPasar: 19000,
        stokTon: 9.2,
        ketahananHari: 4,
        statusStok: 'Waspada',
      ),
      const KomoditasHarga(
        id: 4,
        namaKomoditas: 'Gula Pasir Curah',
        satuan: 'kg',
        wilayah: 'Kalabahi (Alor)',
        hetResmi: 17500,
        hargaPasar: 20000,
        stokTon: 14.0,
        ketahananHari: 6,
        statusStok: 'Waspada',
      ),
      const KomoditasHarga(
        id: 5,
        namaKomoditas: 'Beras Medium',
        satuan: 'kg',
        wilayah: "Ba'a (Rote Ndao)",
        hetResmi: 12500,
        hargaPasar: 12800,
        stokTon: 58.0,
        ketahananHari: 14,
        statusStok: 'Aman',
      ),
    ];

    final seedAduans = [
      const AduanHarga(
        id: 1,
        namaPelapor: 'Rendi',
        wilayah: 'Kalabahi (Alor)',
        lokasiPasar: 'Pasar Inpres Lipa Kalabahi',
        namaKomoditas: 'Beras Medium',
        hargaDilaporkan: 18000,
        hetAcuan: 12500,
        keterangan: 'Pedagang beralasan kapal Tol Laut dari Kupang tertahan cuaca.',
        statusVerifikasi: 'Terverifikasi',
      ),
      const AduanHarga(
        id: 2,
        namaPelapor: 'Maria K.',
        wilayah: 'Kalabahi (Alor)',
        lokasiPasar: 'Kios Mutiara Tanjung',
        namaKomoditas: 'Minyak Goreng Kita',
        hargaDilaporkan: 19500,
        hetAcuan: 15700,
        keterangan: 'Harga naik Rp 3.800 di atas HET dalam 3 hari terakhir.',
        statusVerifikasi: 'Ditindaklanjuti',
      ),
      const AduanHarga(
        id: 3,
        namaPelapor: 'Yusuf B.',
        wilayah: 'Kalabahi (Alor)',
        lokasiPasar: 'Pangkalan Kenari',
        namaKomoditas: 'LPG 3 Kg',
        hargaDilaporkan: 27000,
        hetAcuan: 20000,
        keterangan: 'Pembelian dibatasi 1 tabung per keluarga.',
        statusVerifikasi: 'Menunggu Verifikasi',
      ),
    ];

    final seedBeritas = [
      const BeritaLaporan(
        id: 1,
        judul: 'Operasi Pasar Beras SPHP di Pasar Inpres Kalabahi Tekan Harga Jadi Rp 13.000/kg',
        kategori: 'Operasi Pasar',
        wilayah: 'Kalabahi (Alor)',
        ringkasan: 'Menindaklanjuti 14 laporan warga soal lonjakan beras akibat cuaca Selat Pantar, Disperindag & Bulog melepas 12 ton beras SPHP.',
        isiLengkap: 'Menindaklanjuti 14 aduan warga yang masuk melalui NusaChain dari kawasan Pasar Inpres Lipa Kalabahi, Satgas Pangan Kabupaten Alor bersama Bulog menggelar Operasi Pasar Stabilisasi Pasokan dan Harga Pangan (SPHP). Penyaluran langsung 12 ton beras medium berhasil memotong praktik spekulasi pedagang perantara sehingga harga eceran turun dari Rp 17.500/kg menjadi Rp 13.000/kg.',
        dampakSebelum: 'Rp 17.500/kg',
        dampakSesudah: 'Rp 13.000/kg',
        jumlahAduanTerkait: 14,
        sumber: 'Disperindag & Bulog Alor',
        tanggalTerbit: '07 Des 2026',
      ),
      const BeritaLaporan(
        id: 2,
        judul: 'Tindak Lanjut Aduan Warga: Satgas Pangan Sidak Pangkalan LPG 3 Kg di Kenari',
        kategori: 'Tindak Lanjut',
        wilayah: 'Kalabahi (Alor)',
        ringkasan: 'Pengecekan lapangan membuktikan adanya penimbunan stok di pengecer; harga kembali ditertibkan mendekati HET resmi.',
        isiLengkap: 'Berdasarkan laporan terverifikasi dari warga mengenai harga LPG 3 Kg yang menembus Rp 27.000 per tabung, tim gabungan Disperindag dan Polres Alor melakukan sidak ke pangkalan resmi di kawasan Kenari. Pengecer yang menjual di atas HET diberi teguran keras dan distribusi langsung dipantau dengan kuota KTP warga.',
        dampakSebelum: 'Rp 27.000/tabung',
        dampakSesudah: 'Rp 20.500/tabung',
        jumlahAduanTerkait: 9,
        sumber: 'Satgas Pangan Kab. Alor',
        tanggalTerbit: '06 Des 2026',
      ),
      const BeritaLaporan(
        id: 3,
        judul: 'KM Perintis Alor Jaya Berangkat dari Wini Bawa 85 Ton Beras Penyangga',
        kategori: 'Info Pelayaran',
        wilayah: 'Wini → Kalabahi',
        ringkasan: 'Kapal pengumpan cepat dikirim untuk menjaga ketahanan stok pangan selama kapal Tol Laut utama tertahan gelombang.',
        isiLengkap: 'Sebagai mitigasi status Waspada Logistik Tingkat II ketika KM Logistik Nusantara 3 tertahan gelombang 2,7 m di Selat Pantar, otoritas pelabuhan mengerahkan KM Perintis Alor Jaya dari Pelabuhan Wini (TTU) dengan muatan 85 ton beras dan bahan pokok tambahan guna menjaga ketahanan stok gudang tetap aman.',
        dampakSebelum: 'Stok 3 Hari',
        dampakSesudah: 'Tambahan +7 Hari',
        jumlahAduanTerkait: 0,
        sumber: 'Syahbandar & Pelindo NTT',
        tanggalTerbit: '05 Des 2026',
      ),
      const BeritaLaporan(
        id: 4,
        judul: 'Verifikasi Harga Minyak Goreng Kita di Kios Mutiara Tanjung Kembali Dekati HET',
        kategori: 'Stabilisasi Harga',
        wilayah: 'Kalabahi (Alor)',
        ringkasan: 'Pantauan ulang petugas menunjukkan pasokan minyak kemasan mulai normal usai pengiriman gelombang pertama.',
        isiLengkap: 'Setelah status aduan dari Kios Mutiara Tanjung dinaikkan menjadi Ditindaklanjuti oleh admin dinas, tim pengawas pasar melakukan verifikasi ulang stok distributor. Harga Minyak Goreng Kita yang sempat menyentuh Rp 19.500/liter kini turun menjadi Rp 16.000/liter dan terus dipantau setiap pagi.',
        dampakSebelum: 'Rp 19.500/liter',
        dampakSesudah: 'Rp 16.000/liter',
        jumlahAduanTerkait: 6,
        sumber: 'Disperindag & Satgas Pangan NTT',
        tanggalTerbit: '04 Des 2026',
      ),
    ];

    kapals = seedKapals;
    komoditas = seedKomoditas;
    aduans = [..._localAddedAduans, ...seedAduans];
    beritas = seedBeritas;
    summary = DashboardSummary(
      ewsLevel: 'waspada',
      ewsTitle: 'Status Waspada Tingkat II · Gelombang 2.7 m',
      ewsDescription: 'KM Logistik Nusantara 3 menuju Kalabahi (Alor) tertahan sementara di Selat Pantar.',
      totalKapal: seedKapals.length,
      kapalTertunda: 1,
      komoditasDiatasHet: 5,
      ketahananTerendahHari: 3,
      totalAduan: aduans.length,
      nextVessel: seedKapals.first,
      topDisparity: seedKomoditas.first,
    );
  }
}
