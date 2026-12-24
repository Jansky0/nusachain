import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../models/nusachain_models.dart';
import 'local_prefs_service.dart';

class ApiService extends ChangeNotifier {
  String _baseUrl;
  bool isOffline = false;
  bool isLoading = false;
  bool isSyncingQueue = false;
  bool hasCachedData = false;
  String? lastError;
  DateTime? lastSyncedAt;
  String? activeKawasan;

  DashboardSummary? summary;
  List<KapalLogistik> kapals = [];
  List<KomoditasHarga> komoditas = [];
  List<AduanHarga> aduans = [];
  List<BeritaLaporan> beritas = [];
  List<OfflineAduanItem> pendingQueue = [];

  ApiService({String? initialBaseUrl})
      : _baseUrl = initialBaseUrl ?? _defaultBaseUrl();

  static String _defaultBaseUrl() {
    const envUrl = String.fromEnvironment('API_BASE_URL', defaultValue: '');
    if (envUrl.isNotEmpty) {
      return envUrl;
    }
    if (kReleaseMode) {
      return 'https://nusachain.sikc.my.id/api/v1';
    }
    return 'http://127.0.0.1:8000/api/v1';
  }

  String get baseUrl => _baseUrl;

  Future<String?> loadSavedPreferences() async {
    if (!kReleaseMode) {
      final savedUrl = await LocalPrefsService.ambilBaseUrl();
      if (savedUrl != null && savedUrl.isNotEmpty) {
        _baseUrl = savedUrl.replaceAll(RegExp(r'/+$'), '');
      }
    }
    final savedKawasan = await LocalPrefsService.ambilKawasan();
    if (savedKawasan != null && savedKawasan.isNotEmpty) {
      activeKawasan = savedKawasan == 'Semua Wilayah' ? null : savedKawasan;
    }
    await _loadCacheFromDisk();
    await _loadQueueFromDisk();
    notifyListeners();
    return savedKawasan;
  }

  Future<void> _loadQueueFromDisk() async {
    final raw = await LocalPrefsService.ambilAntreanAduan();
    pendingQueue = raw.map(OfflineAduanItem.fromStorageJson).toList();
  }

  Future<void> _saveQueueToDisk() async {
    await LocalPrefsService.simpanAntreanAduan(
      pendingQueue.map((e) => e.toStorageJson()).toList(),
    );
  }

  Future<bool> _loadCacheFromDisk() async {
    final sRaw = await LocalPrefsService.ambilCache('summary');
    final kRaw = await LocalPrefsService.ambilCache('logistik');
    final cRaw = await LocalPrefsService.ambilCache('komoditas');
    final aRaw = await LocalPrefsService.ambilCache('aduan');
    final bRaw = await LocalPrefsService.ambilCache('berita');
    lastSyncedAt = await LocalPrefsService.ambilLastSyncedAt();

    var loadedAny = false;
    try {
      if (sRaw != null) {
        summary = DashboardSummary.fromJson(jsonDecode(sRaw) as Map<String, dynamic>);
        loadedAny = true;
      }
      if (kRaw != null) {
        kapals = (jsonDecode(kRaw) as List<dynamic>)
            .map((e) => KapalLogistik.fromJson(e as Map<String, dynamic>))
            .toList();
        loadedAny = true;
      }
      if (cRaw != null) {
        komoditas = (jsonDecode(cRaw) as List<dynamic>)
            .map((e) => KomoditasHarga.fromJson(e as Map<String, dynamic>))
            .toList();
        loadedAny = true;
      }
      if (aRaw != null) {
        aduans = (jsonDecode(aRaw) as List<dynamic>)
            .map((e) => AduanHarga.fromJson(e as Map<String, dynamic>))
            .toList();
        loadedAny = true;
      }
      if (bRaw != null) {
        beritas = (jsonDecode(bRaw) as List<dynamic>)
            .map((e) => BeritaLaporan.fromJson(e as Map<String, dynamic>))
            .toList();
        loadedAny = true;
      }
    } catch (_) {
      loadedAny = false;
    }

    hasCachedData = loadedAny;
    return loadedAny;
  }

  void updateBaseUrl(String newUrl) {
    if (kReleaseMode) return;
    final cleaned = newUrl.trim().replaceAll(RegExp(r'/+$'), '');
    if (cleaned.isNotEmpty) {
      _baseUrl = cleaned;
      LocalPrefsService.simpanBaseUrl(cleaned);
      notifyListeners();
      refreshAll();
    }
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

    isLoading = true;
    notifyListeners();

    try {
      await _loadQueueFromDisk();
      var loaded = await _fetchFrom(_baseUrl, query);
      if (!loaded &&
          !kReleaseMode &&
          !kIsWeb &&
          defaultTargetPlatform == TargetPlatform.android &&
          _baseUrl == 'http://127.0.0.1:8000/api/v1') {
        const emulatorUrl = 'http://10.0.2.2:8000/api/v1';
        loaded = await _fetchFrom(emulatorUrl, query);
        if (loaded) {
          _baseUrl = emulatorUrl;
        }
      }

      if (loaded) {
        if (pendingQueue.isNotEmpty) {
          await syncPendingAduans();
        }
      } else {
        await _loadCacheFromDisk();
        isOffline = true;
        lastError = hasCachedData
            ? 'Koneksi ke server terputus. Menampilkan data tersimpan terakhir.'
            : 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.';
      }
    } catch (_) {
      await _loadCacheFromDisk();
      isOffline = true;
      lastError = hasCachedData
          ? 'Koneksi ke server terputus. Menampilkan data tersimpan terakhir.'
          : 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda lalu coba lagi.';
    } finally {
      isLoading = false;
      notifyListeners();
    }
  }

  Future<bool> _fetchFrom(String targetUrl, String query) async {
    try {
      final responses = await Future.wait([
        http.get(Uri.parse('$targetUrl/summary$query')).timeout(const Duration(seconds: 6)),
        http.get(Uri.parse('$targetUrl/logistik$query')).timeout(const Duration(seconds: 6)),
        http.get(Uri.parse('$targetUrl/komoditas$query')).timeout(const Duration(seconds: 6)),
        http.get(Uri.parse('$targetUrl/aduan$query')).timeout(const Duration(seconds: 6)),
        http.get(Uri.parse('$targetUrl/berita$query')).timeout(const Duration(seconds: 6)),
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

        await Future.wait([
          LocalPrefsService.simpanCache('summary', responses[0].body),
          LocalPrefsService.simpanCache('logistik', responses[1].body),
          LocalPrefsService.simpanCache('komoditas', responses[2].body),
          LocalPrefsService.simpanCache('aduan', responses[3].body),
          LocalPrefsService.simpanCache('berita', responses[4].body),
        ]);

        final now = DateTime.now();
        lastSyncedAt = now;
        await LocalPrefsService.simpanLastSyncedAt(now);

        hasCachedData = true;
        isOffline = false;
        lastError = null;
        return true;
      }
    } catch (_) {
      return false;
    }
    return false;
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
          .timeout(const Duration(seconds: 6));

      if (response.statusCode == 200) {
        final list = (jsonDecode(response.body) as List<dynamic>)
            .map((e) => KapalLogistik.fromJson(e as Map<String, dynamic>))
            .toList();
        kapals = list;
        isOffline = false;
        lastError = null;
        final now = DateTime.now();
        lastSyncedAt = now;
        await LocalPrefsService.simpanCache('logistik', response.body);
        await LocalPrefsService.simpanLastSyncedAt(now);
        hasCachedData = true;
        return list;
      }

      if (throwOnError) {
        throw Exception('Server mengembalikan kode ${response.statusCode}.');
      }
      await _loadCacheFromDisk();
    } catch (_) {
      await _loadCacheFromDisk();
      if (throwOnError && kapals.isEmpty) {
        throw Exception('Belum bisa mengambil data distribusi. Periksa koneksi internet Anda.');
      }
    }

    if (filterKawasan == null) return kapals;
    return kapals.where((k) => k.kawasan == filterKawasan).toList();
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
    final submissionId =
        'nc-${DateTime.now().microsecondsSinceEpoch}-${lokasiPasar.hashCode.abs()}';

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
      hasFoto: fotoBytes != null && fotoBytes.isNotEmpty,
      statusVerifikasi: 'Menunggu Verifikasi',
    );

    final payload = aduanDraft.toJson(clientSubmissionId: submissionId);
    final sent = await _sendAduanPayload(
      payload: payload,
      fotoBytes: fotoBytes,
      fotoNama: cleanFotoNama,
    );

    if (sent) {
      lastError = null;
      await refreshAll();
      return true;
    }

    // Persist to offline queue so report & attachment are never lost!
    final queuedItem = OfflineAduanItem(
      clientSubmissionId: submissionId,
      payload: payload,
      fotoBase64: (fotoBytes != null && fotoBytes.isNotEmpty)
          ? base64Encode(fotoBytes)
          : null,
      fotoNama: (fotoBytes != null && fotoBytes.isNotEmpty) ? cleanFotoNama : null,
      status: 'Menunggu Pengiriman',
      lastError: 'Koneksi tidak tersedia. Laporan akan dikirim ulang saat online.',
      createdAtIso: DateTime.now().toIso8601String(),
    );
    pendingQueue.insert(0, queuedItem);
    await _saveQueueToDisk();
    isOffline = true;
    lastError = 'Laporan tersimpan di antrean perangkat dan siap dikirim ulang.';
    notifyListeners();
    return false;
  }

  Future<int> syncPendingAduans() async {
    if (isSyncingQueue || pendingQueue.isEmpty) return 0;
    isSyncingQueue = true;
    notifyListeners();

    var syncedCount = 0;
    final remaining = <OfflineAduanItem>[];

    for (final item in pendingQueue) {
      Uint8List? bytes;
      if (item.fotoBase64 != null && item.fotoBase64!.isNotEmpty) {
        try {
          bytes = base64Decode(item.fotoBase64!);
        } catch (_) {
          bytes = null;
        }
      }

      final ok = await _sendAduanPayload(
        payload: item.payload,
        fotoBytes: bytes,
        fotoNama: item.fotoNama,
      );

      if (ok) {
        syncedCount++;
      } else {
        remaining.add(
          item.copyWith(
            status: 'Gagal Dikirim',
            lastError: 'Belum terkirim. Pastikan internet aktif lalu tekan Kirim Ulang.',
          ),
        );
      }
    }

    pendingQueue = remaining;
    await _saveQueueToDisk();
    isSyncingQueue = false;
    notifyListeners();
    return syncedCount;
  }

  Future<bool> _sendAduanPayload({
    required Map<String, dynamic> payload,
    Uint8List? fotoBytes,
    String? fotoNama,
  }) async {
    try {
      int statusCode;
      if (fotoBytes != null && fotoBytes.isNotEmpty) {
        final request = http.MultipartRequest(
          'POST',
          Uri.parse('$_baseUrl/aduan'),
        );
        request.headers['Accept'] = 'application/json';
        payload.forEach((key, value) {
          if (value != null) {
            request.fields[key] = value.toString();
          }
        });
        request.files.add(
          http.MultipartFile.fromBytes(
            'foto_bukti',
            fotoBytes,
            filename: _sanitizePhotoFilename(fotoNama),
          ),
        );
        final streamed = await request.send().timeout(const Duration(seconds: 10));
        statusCode = streamed.statusCode;
      } else {
        final response = await http
            .post(
              Uri.parse('$_baseUrl/aduan'),
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
              },
              body: jsonEncode(payload),
            )
            .timeout(const Duration(seconds: 6));
        statusCode = response.statusCode;
      }

      return statusCode == 201 || statusCode == 200;
    } catch (_) {
      return false;
    }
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
}
