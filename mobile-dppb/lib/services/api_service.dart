import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../models/nusachain_models.dart';
import 'local_prefs_service.dart';

class ApiService extends ChangeNotifier {
  String _baseUrl;
  bool isOffline = false;
  bool isLoading = false;
  String? lastError;
  DateTime? lastSyncedAt;
  String? activeKawasan;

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

  Future<String?> loadSavedPreferences() async {
    final savedUrl = await LocalPrefsService.ambilBaseUrl();
    if (savedUrl != null && savedUrl.isNotEmpty) {
      _baseUrl = savedUrl.replaceAll(RegExp(r'/+$'), '');
    }
    final savedKawasan = await LocalPrefsService.ambilKawasan();
    if (savedKawasan != null && savedKawasan.isNotEmpty) {
      activeKawasan =
          savedKawasan == 'Semua Wilayah' ? null : savedKawasan;
    }
    notifyListeners();
    return savedKawasan;
  }

  void updateBaseUrl(String newUrl) {
    final cleaned = newUrl.trim().replaceAll(RegExp(r'/+$'), '');
    if (cleaned.isNotEmpty) {
      _baseUrl = cleaned;
      LocalPrefsService.simpanBaseUrl(cleaned);
      notifyListeners();
      refreshAll();
    }
  }

  Future<List<KapalLogistik>> fetchDaftarKapal({
    String? kawasan,
    bool throwOnError = false,
  }) async {
    final normalized = (kawasan ?? activeKawasan ?? '').trim();
    final filterKawasan =
        (normalized.isEmpty || normalized == 'Semua Wilayah') ? null : normalized;
    final query = filterKawasan != null
        ? '?kawasan=${Uri.encodeQueryComponent(filterKawasan)}'
        : '';

    try {
      final response = await http
          .get(
            Uri.parse('$_baseUrl/logistik$query'),
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
          )
          .timeout(const Duration(seconds: 3));

      if (response.statusCode == 200) {
        final list = (jsonDecode(response.body) as List<dynamic>)
            .map((e) => KapalLogistik.fromJson(e as Map<String, dynamic>))
            .toList();
        kapals = list;
        isOffline = false;
        lastError = null;
        lastSyncedAt = DateTime.now();
        return list;
      }

      if (throwOnError) {
        throw Exception('Gagal memuat daftar kapal dari $_baseUrl (HTTP ${response.statusCode})');
      }
    } catch (e) {
      if (throwOnError) {
        throw Exception('Gagal memuat daftar kapal dari $_baseUrl');
      }
    }

    if (filterKawasan == null) return kapals;
    final filtered = kapals.where((k) => k.kawasan == filterKawasan).toList();
    return filtered;
  }

  Future<void> refreshAll({String? kawasan}) async {
    if (kawasan != null) {
      final normalized = kawasan.trim();
      activeKawasan =
          (normalized.isEmpty || normalized == 'Semua Wilayah') ? null : normalized;
    }

    final query = (activeKawasan != null && activeKawasan!.isNotEmpty)
        ? '?kawasan=${Uri.encodeQueryComponent(activeKawasan!)}'
        : '';

    if (kIsWeb &&
        Uri.base.host != '127.0.0.1' &&
        Uri.base.host != 'localhost' &&
        _baseUrl.contains('127.0.0.1')) {
      lastError = 'Tidak dapat terhubung ke $_baseUrl dari host web ini (mode offline aktif).';
      _fallbackToOffline();
      isLoading = false;
      notifyListeners();
      return;
    }

    isLoading = true;
    notifyListeners();

    try {
      var loaded = await _fetchFrom(_baseUrl, query);
      if (!loaded &&
          !kIsWeb &&
          defaultTargetPlatform == TargetPlatform.android &&
          _baseUrl == 'http://127.0.0.1:8000/api/v1') {
        const emulatorUrl = 'http://10.0.2.2:8000/api/v1';
        loaded = await _fetchFrom(emulatorUrl, query);
        if (loaded) {
          _baseUrl = emulatorUrl;
        }
      }

      if (!loaded) {
        lastError = 'Tidak dapat terhubung ke $_baseUrl (mode offline aktif).';
        _fallbackToOffline();
      }
    } catch (_) {
      lastError = 'Tidak dapat terhubung ke $_baseUrl (mode offline aktif).';
      _fallbackToOffline();
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> _fetchFrom(String targetUrl, String query) async {
    try {
      final responses = await Future.wait([
        http.get(Uri.parse('$targetUrl/summary$query')).timeout(const Duration(seconds: 3)),
        http.get(Uri.parse('$targetUrl/logistik$query')).timeout(const Duration(seconds: 3)),
        http.get(Uri.parse('$targetUrl/komoditas$query')).timeout(const Duration(seconds: 3)),
        http.get(Uri.parse('$targetUrl/aduan$query')).timeout(const Duration(seconds: 3)),
        http.get(Uri.parse('$targetUrl/berita$query')).timeout(const Duration(seconds: 3)),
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
        lastError = null;
        lastSyncedAt = DateTime.now();
        return true;
      }
    } catch (_) {
      return false;
    }
    return false;
  }

  Future<bool> submitAduan({
    required String namaPelapor,
    String? noTeleponPelapor,
    required String wilayah,
    required String lokasiPasar,
    required String namaKomoditas,
    required int hargaDilaporkan,
    required int hetAcuan,
    String? kawasan,
    String? keterangan,
    Uint8List? fotoBytes,
    String? fotoNama,
  }) async {
    final resolvedKawasan =
        (kawasan != null && kawasan.trim().isNotEmpty)
            ? kawasan.trim()
            : (activeKawasan ?? 'Kawasan Tengah');
    final cleanPhone =
        (noTeleponPelapor != null && noTeleponPelapor.trim().isNotEmpty)
            ? noTeleponPelapor.trim()
            : null;
    final cleanFotoNama = _sanitizePhotoFilename(fotoNama);

    final aduanDraft = AduanHarga(
      id: 0,
      namaPelapor: namaPelapor,
      noTeleponPelapor: cleanPhone,
      kawasan: resolvedKawasan,
      wilayah: wilayah,
      lokasiPasar: lokasiPasar,
      namaKomoditas: namaKomoditas,
      hargaDilaporkan: hargaDilaporkan,
      hetAcuan: hetAcuan,
      keterangan: keterangan,
      namaFoto: fotoBytes != null && fotoBytes.isNotEmpty ? cleanFotoNama : null,
      statusVerifikasi: 'Menunggu Verifikasi',
    );

    try {
      int statusCode;
      if (fotoBytes != null && fotoBytes.isNotEmpty) {
        final request = http.MultipartRequest(
          'POST',
          Uri.parse('$_baseUrl/aduan'),
        );
        request.headers['Accept'] = 'application/json';
        aduanDraft.toJson().forEach((key, value) {
          if (value != null) {
            request.fields[key] = value.toString();
          }
        });
        request.files.add(
          http.MultipartFile.fromBytes(
            'foto_bukti',
            fotoBytes,
            filename: cleanFotoNama,
          ),
        );
        final streamed = await request.send().timeout(const Duration(seconds: 8));
        statusCode = streamed.statusCode;
      } else {
        final response = await http
            .post(
              Uri.parse('$_baseUrl/aduan'),
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
              },
              body: jsonEncode(aduanDraft.toJson()),
            )
            .timeout(const Duration(seconds: 4));
        statusCode = response.statusCode;
      }

      if (statusCode == 201 || statusCode == 200) {
        lastError = null;
        await refreshAll();
        return true;
      }
    } catch (_) {
      // Fall through to offline local save so field demos never fail.
    }

    final nowId = DateTime.now().millisecondsSinceEpoch;
    final localItem = AduanHarga(
      id: nowId,
      kodeTiket: '#NC-${nowId % 100000}',
      namaPelapor: namaPelapor,
      noTeleponPelapor: cleanPhone,
      kawasan: resolvedKawasan,
      wilayah: wilayah,
      lokasiPasar: lokasiPasar,
      namaKomoditas: namaKomoditas,
      hargaDilaporkan: hargaDilaporkan,
      hetAcuan: hetAcuan,
      keterangan: keterangan,
      namaFoto: fotoBytes != null && fotoBytes.isNotEmpty ? cleanFotoNama : null,
      statusVerifikasi: 'Menunggu Verifikasi (Tersimpan Lokal)',
    );
    _localAddedAduans.insert(0, localItem);
    lastError = 'Aduan disimpan lokal karena $_baseUrl tidak terjangkau.';
    _fallbackToOffline();
    notifyListeners();
    return false;
  }

  static String _sanitizePhotoFilename(String? rawName) {
    final trimmed = rawName?.trim() ?? '';
    if (trimmed.isEmpty) return 'bukti_harga.jpg';
    final lower = trimmed.toLowerCase();
    const validExts = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
    if (validExts.any((ext) => lower.endsWith(ext))) {
      return trimmed;
    }
    return '$trimmed.jpg';
  }

  void _fallbackToOffline() {
    isOffline = true;
    _loadOfflineSeed();
  }

  void _loadOfflineSeed() {
    final seedKapals = [
      const KapalLogistik(
        id: 2,
        kodeKapal: 'TL-13-KM03',
        kawasan: 'Kawasan Tengah',
        namaKapal: 'KM Logistik Nusantara 3',
        koridorTrayek: 'Trayek T-13 NTT',
        ruteAsal: 'Tenau (Kupang)',
        ruteTujuan: 'Kalabahi (Alor)',
        lokasiPerairan: 'Selat Pantar',
        muatanUtama: 'Beras Medium Bulog, Minyak Goreng Kita, Gula Pasir',
        kapasitasTon: 320,
        etaTiba: '09 Des 2026',
        tinggiGelombangM: 2.7,
        statusPelayaran: 'Tertunda Cuaca',
        persentaseProgres: 62,
        catatan: 'Tertahan sementara di Selat Pantar karena gelombang 2,7 m (BMKG).',
      ),
      const KapalLogistik(
        id: 1,
        kodeKapal: 'TL-03-KM04',
        kawasan: 'Kawasan Barat',
        namaKapal: 'KM Logistik Nusantara 4',
        koridorTrayek: 'Trayek T-3 Kepri',
        ruteAsal: 'Tanjung Priok (Jakarta)',
        ruteTujuan: 'Ranai (Natuna)',
        lokasiPerairan: 'Laut Natuna Utara',
        muatanUtama: 'Beras Medium Bulog, Minyak Goreng Kita, Gula Pasir',
        kapasitasTon: 420,
        etaTiba: '10 Des 2026',
        tinggiGelombangM: 2.8,
        statusPelayaran: 'Tertunda Cuaca',
        persentaseProgres: 72,
        catatan: 'Laju kapal diturunkan akibat gelombang 2,8 m di Laut Natuna Utara (BMKG).',
      ),
      const KapalLogistik(
        id: 3,
        kodeKapal: 'PR-09-AJ01',
        kawasan: 'Kawasan Tengah',
        namaKapal: 'KM Perintis Alor Jaya',
        koridorTrayek: 'Pengumpan NTT',
        ruteAsal: 'Wini (TTU)',
        ruteTujuan: 'Kalabahi (Alor)',
        lokasiPerairan: 'Selat Ombai',
        muatanUtama: 'Pasokan Darurat Beras 85 Ton & Telur Ayam',
        kapasitasTon: 120,
        etaTiba: '08 Des 2026',
        tinggiGelombangM: 2.1,
        statusPelayaran: 'Berlayar',
        persentaseProgres: 45,
        catatan: 'Kapal pengumpan bantuan cepat menyuplai buffer stock Alor.',
      ),
      const KapalLogistik(
        id: 4,
        kodeKapal: 'TL-11-KM06',
        kawasan: 'Kawasan Timur',
        namaKapal: 'KM Logistik Nusantara 6',
        koridorTrayek: 'Trayek T-11 Maluku',
        ruteAsal: 'Tanjung Perak (Surabaya)',
        ruteTujuan: 'Saumlaki (Kep. Tanimbar)',
        lokasiPerairan: 'Laut Banda',
        muatanUtama: 'Beras SPHP, LPG 3 Kg, Minyak Goreng Kita',
        kapasitasTon: 380,
        etaTiba: '11 Des 2026',
        tinggiGelombangM: 1.9,
        statusPelayaran: 'Berlayar',
        persentaseProgres: 58,
        catatan: 'Pelayaran lancar melintasi perairan Laut Banda menuju Saumlaki.',
      ),
      const KapalLogistik(
        id: 5,
        kodeKapal: 'TL-14-KM05',
        kawasan: 'Kawasan Tengah',
        namaKapal: 'KM Logistik Nusantara 5',
        koridorTrayek: 'Trayek T-14 NTT',
        ruteAsal: 'Tenau (Kupang)',
        ruteTujuan: 'Larantuka (Flores Timur)',
        lokasiPerairan: 'Selat Flores',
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
        kawasan: 'Kawasan Tengah',
        provinsi: 'Nusa Tenggara Timur',
        zonaHet: 'Zona 2',
        namaGudang: 'Gudang Bulog Kalabahi',
        wilayah: 'Kalabahi (Alor)',
        hetResmi: 12500,
        hargaPasar: 17500,
        stokTon: 24.5,
        ketahananHari: 3,
        statusStok: 'Kritis',
      ),
      const KomoditasHarga(
        id: 2,
        namaKomoditas: 'Beras Medium',
        satuan: 'kg',
        kawasan: 'Kawasan Barat',
        provinsi: 'Kepulauan Riau',
        zonaHet: 'Zona 1',
        namaGudang: 'Gudang Bulog Natuna',
        wilayah: 'Ranai (Natuna)',
        hetResmi: 12500,
        hargaPasar: 15800,
        stokTon: 31.0,
        ketahananHari: 5,
        statusStok: 'Waspada',
      ),
      const KomoditasHarga(
        id: 3,
        namaKomoditas: 'Beras Medium',
        satuan: 'kg',
        kawasan: 'Kawasan Timur',
        provinsi: 'Maluku',
        zonaHet: 'Zona 3',
        namaGudang: 'Gudang Bulog Saumlaki',
        wilayah: 'Saumlaki (Kep. Tanimbar)',
        hetResmi: 13500,
        hargaPasar: 16200,
        stokTon: 28.0,
        ketahananHari: 6,
        statusStok: 'Waspada',
      ),
      const KomoditasHarga(
        id: 4,
        namaKomoditas: 'LPG 3 Kg',
        satuan: 'tabung',
        kawasan: 'Kawasan Tengah',
        provinsi: 'Nusa Tenggara Timur',
        zonaHet: 'Zona 2',
        namaGudang: 'SPPBE Kenari Alor',
        wilayah: 'Kalabahi (Alor)',
        hetResmi: 20000,
        hargaPasar: 26000,
        stokTon: 6.5,
        ketahananHari: 3,
        statusStok: 'Kritis',
      ),
      const KomoditasHarga(
        id: 5,
        namaKomoditas: 'Minyak Goreng Kita',
        satuan: 'liter',
        kawasan: 'Kawasan Timur',
        provinsi: 'Maluku',
        zonaHet: 'Zona 3',
        namaGudang: 'Gudang Bulog Saumlaki',
        wilayah: 'Saumlaki (Kep. Tanimbar)',
        hetResmi: 15700,
        hargaPasar: 18500,
        stokTon: 11.4,
        ketahananHari: 7,
        statusStok: 'Waspada',
      ),
      const KomoditasHarga(
        id: 6,
        namaKomoditas: 'Gula Pasir Curah',
        satuan: 'kg',
        kawasan: 'Kawasan Barat',
        provinsi: 'Kepulauan Riau',
        zonaHet: 'Zona 1',
        namaGudang: 'Gudang Bulog Natuna',
        wilayah: 'Ranai (Natuna)',
        hetResmi: 17500,
        hargaPasar: 17800,
        stokTon: 42.0,
        ketahananHari: 15,
        statusStok: 'Aman',
      ),
    ];

    final seedAduans = [
      const AduanHarga(
        id: 1,
        kodeTiket: '#NC-2026-001',
        namaPelapor: 'Rendi',
        kawasan: 'Kawasan Tengah',
        provinsi: 'Nusa Tenggara Timur',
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
        kodeTiket: '#NC-2026-002',
        namaPelapor: 'Hendra S.',
        kawasan: 'Kawasan Barat',
        provinsi: 'Kepulauan Riau',
        wilayah: 'Ranai (Natuna)',
        lokasiPasar: 'Pasar Ranai Natuna',
        namaKomoditas: 'Beras Medium',
        hargaDilaporkan: 16000,
        hetAcuan: 12500,
        keterangan: 'Antrean beras medium mulai panjang menunggu KM Logistik Nusantara 4.',
        statusVerifikasi: 'Ditindaklanjuti',
      ),
      const AduanHarga(
        id: 3,
        kodeTiket: '#NC-2026-003',
        namaPelapor: 'Yohana L.',
        kawasan: 'Kawasan Timur',
        provinsi: 'Maluku',
        wilayah: 'Saumlaki (Kep. Tanimbar)',
        lokasiPasar: 'Pasar Omele Saumlaki',
        namaKomoditas: 'Minyak Goreng Kita',
        hargaDilaporkan: 19000,
        hetAcuan: 15700,
        keterangan: 'Harga di atas HET karena ongkos angkut antar-pulau.',
        statusVerifikasi: 'Menunggu Verifikasi',
      ),
    ];

    final seedBeritas = [
      const BeritaLaporan(
        id: 1,
        judul: 'Operasi Pasar Beras SPHP di Pasar Inpres Kalabahi Tekan Harga Jadi Rp 13.000/kg',
        kategori: 'Operasi Pasar',
        kawasan: 'Kawasan Tengah',
        wilayah: 'Kalabahi (Alor)',
        ringkasan: 'Menindaklanjuti 14 laporan warga soal lonjakan beras akibat cuaca Selat Pantar, Disperindag & Bulog melepas 12 ton beras SPHP.',
        isiLengkap: 'Menindaklanjuti 14 aduan warga yang masuk melalui NusaChain dari kawasan Pasar Inpres Lipa Kalabahi, Satgas Pangan bersama Bulog menggelar Operasi Pasar Stabilisasi Pasokan dan Harga Pangan (SPHP). Penyaluran langsung 12 ton beras medium berhasil menekan harga eceran dari Rp 17.500/kg menjadi Rp 13.000/kg.',
        dampakSebelum: 'Rp 17.500/kg',
        dampakSesudah: 'Rp 13.000/kg',
        jumlahAduanTerkait: 14,
        sumber: 'Disperindag & Bulog',
        tanggalTerbit: '07 Des 2026',
      ),
      const BeritaLaporan(
        id: 2,
        judul: 'Info Pelayaran: KM Logistik Nusantara 4 Tunda Sandar di Ranai Akibat Gelombang Tinggi',
        kategori: 'Info Pelayaran',
        kawasan: 'Kawasan Barat',
        wilayah: 'Ranai (Natuna)',
        ringkasan: 'Gelombang Laut Natuna Utara mencapai 2,8 m; estimasi kedatangan bergeser 24 jam tanpa perubahan HET resmi.',
        isiLengkap: 'Syahbandar dan operator Tol Laut mengumumkan penundaan sementara keberangkatan lanjutan KM Logistik Nusantara 4 dari Kijang menuju Ranai demi keselamatan pelayaran. Stok beras penyangga di Gudang Bulog Natuna dipastikan masih mencukupi untuk 5 hari ke depan.',
        dampakSebelum: null,
        dampakSesudah: null,
        jumlahAduanTerkait: 0,
        sumber: 'Koordinator Tol Laut & BMKG',
        tanggalTerbit: '06 Des 2026',
      ),
      const BeritaLaporan(
        id: 3,
        judul: 'Penyesuaian HET Beras Medium Zona 3 Maluku & Papua Menjadi Rp 13.500/kg',
        kategori: 'Penyesuaian HET',
        kawasan: 'Kawasan Timur',
        wilayah: 'Saumlaki (Kep. Tanimbar)',
        ringkasan: 'Evaluasi biaya distribusi maritim antar-pulau mendorong penyesuaian HET Zona 3 agar pasokan tetap terjaga.',
        isiLengkap: 'Berdasarkan evaluasi berkala Satgas Pangan Nasional dan Ditjen Perdagangan Dalam Negeri, HET Beras Medium Zona 3 disesuaikan menjadi Rp 13.500/kg guna menyesuaikan ongkos logistik antarpulau serta memastikan ketersediaan stok di wilayah 3T.',
        dampakSebelum: 'Rp 12.500/kg',
        dampakSesudah: 'Rp 13.500/kg',
        jumlahAduanTerkait: 3,
        sumber: 'Ditjen PDN & Satgas Pangan',
        tanggalTerbit: '05 Des 2026',
      ),
      const BeritaLaporan(
        id: 4,
        judul: 'KM Perintis Alor Jaya Berangkat dari Wini Bawa 85 Ton Beras Penyangga',
        kategori: 'Info Pelayaran',
        kawasan: 'Kawasan Tengah',
        wilayah: 'Wini → Kalabahi',
        ringkasan: 'Kapal pengumpan cepat dikirim untuk menjaga ketahanan stok pangan selama kapal Tol Laut utama tertahan gelombang.',
        isiLengkap: 'Sebagai mitigasi status Waspada Logistik Tingkat II ketika KM Logistik Nusantara 3 tertahan gelombang 2,7 m di Selat Pantar, otoritas pelabuhan mengerahkan KM Perintis Alor Jaya dari Pelabuhan Wini (TTU) dengan muatan 85 ton beras.',
        dampakSebelum: null,
        dampakSesudah: null,
        jumlahAduanTerkait: 0,
        sumber: 'Syahbandar & Pelindo',
        tanggalTerbit: '04 Des 2026',
      ),
    ];

    final filterKawasan = activeKawasan;
    bool matches(String itemKawasan, {bool allowNasional = false}) {
      if (filterKawasan == null || filterKawasan.isEmpty) return true;
      if (allowNasional && itemKawasan == 'Nasional') return true;
      return itemKawasan == filterKawasan;
    }

    final mergedAduans = [..._localAddedAduans, ...seedAduans];

    kapals = seedKapals.where((k) => matches(k.kawasan)).toList();
    komoditas = seedKomoditas.where((c) => matches(c.kawasan)).toList();
    aduans = mergedAduans.where((a) => matches(a.kawasan)).toList();
    beritas = seedBeritas.where((b) => matches(b.kawasan, allowNasional: true)).toList();

    final delayed = kapals.where((k) => k.statusPelayaran == 'Tertunda Cuaca').toList();
    final minDays = komoditas.isEmpty
        ? 0
        : komoditas.map((c) => c.ketahananHari).reduce((a, b) => a < b ? a : b);
    final maxWave = kapals.isEmpty
        ? 1.0
        : kapals.map((k) => k.tinggiGelombangM).reduce((a, b) => a > b ? a : b);

    summary = DashboardSummary(
      ewsLevel: delayed.isNotEmpty ? 'waspada' : 'normal',
      ewsTitle: delayed.isNotEmpty
          ? 'Status Waspada Tingkat II · Gelombang ${maxWave.toStringAsFixed(1)} m'
          : 'Status Logistik Normal · Pelayaran Lancar',
      ewsDescription: delayed.isNotEmpty
          ? '${delayed.first.namaKapal} menuju ${delayed.first.ruteTujuan} tertahan sementara.'
          : 'Seluruh kapal logistik Tol Laut berlayar sesuai jadwal dan stok wilayah aman.',
      totalKapal: kapals.length,
      kapalTertunda: delayed.length,
      komoditasDiatasHet: komoditas.where((c) => c.selisihHet > 0).length,
      ketahananTerendahHari: minDays,
      totalAduan: aduans.length,
      nextVessel: delayed.isNotEmpty ? delayed.first : (kapals.isNotEmpty ? kapals.first : null),
      topDisparity: komoditas.isNotEmpty ? komoditas.first : null,
    );
  }
}
