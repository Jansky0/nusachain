import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../models/nusachain_models.dart';
import 'local_prefs_service.dart';
import 'offline_attachment_store.dart';

class ApiService extends ChangeNotifier {
  static const List<Duration> _retryBackoffs = [
    Duration(seconds: 30),
    Duration(minutes: 2),
    Duration(minutes: 5),
    Duration(minutes: 10),
    Duration(minutes: 20),
  ];

  String _baseUrl;
  bool isOffline = false;
  bool isLoading = false;
  bool isSyncingQueue = false;
  bool hasCachedData = false;
  String? lastError;
  DateTime? lastSyncedAt;
  final Map<String, DateTime> lastSyncedBySource = {};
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
    await _migrateLegacyBase64Queue();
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

  /// Safely migrate legacy Base64 photos in SharedPreferences into private files.
  /// Clears Base64 ONLY after file copy size is verified.
  Future<void> _migrateLegacyBase64Queue() async {
    if (kIsWeb || pendingQueue.isEmpty) return;
    var changed = false;
    final updated = <OfflineAduanItem>[];

    for (final item in pendingQueue) {
      if (item.fotoPath == null && item.fotoBase64 != null && item.fotoBase64!.isNotEmpty) {
        try {
          final bytes = base64Decode(item.fotoBase64!);
          final savedPath = await OfflineAttachmentStore.saveBytes(
            item.clientSubmissionId,
            _sanitizePhotoFilename(item.fotoNama),
            bytes,
          );
          if (savedPath != null) {
            updated.add(item.copyWith(fotoPath: savedPath, clearBase64: true));
            changed = true;
            continue;
          }
        } catch (_) {
          // Keep original entry intact so data is never lost.
        }
      }
      updated.add(item);
    }

    if (changed) {
      pendingQueue = updated;
      await _saveQueueToDisk();
    }
  }

  Future<bool> _loadCacheFromDisk() async {
    final sRaw = await LocalPrefsService.ambilCache('summary');
    final kRaw = await LocalPrefsService.ambilCache('logistik');
    final cRaw = await LocalPrefsService.ambilCache('komoditas');
    final aRaw = await LocalPrefsService.ambilCache('aduan');
    final bRaw = await LocalPrefsService.ambilCache('berita');
    lastSyncedAt = await LocalPrefsService.ambilLastSyncedAt();

    for (final src in ['summary', 'logistik', 'komoditas', 'aduan', 'berita']) {
      final ts = await LocalPrefsService.ambilLastSyncedSource(src);
      if (ts != null) lastSyncedBySource[src] = ts;
    }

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
      await _migrateLegacyBase64Queue();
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

        final now = DateTime.now();
        await Future.wait([
          LocalPrefsService.simpanCache('summary', responses[0].body),
          LocalPrefsService.simpanCache('logistik', responses[1].body),
          LocalPrefsService.simpanCache('komoditas', responses[2].body),
          LocalPrefsService.simpanCache('aduan', responses[3].body),
          LocalPrefsService.simpanCache('berita', responses[4].body),
          LocalPrefsService.simpanLastSyncedAt(now),
          LocalPrefsService.simpanLastSyncedSource('summary', now),
          LocalPrefsService.simpanLastSyncedSource('logistik', now),
          LocalPrefsService.simpanLastSyncedSource('komoditas', now),
          LocalPrefsService.simpanLastSyncedSource('aduan', now),
          LocalPrefsService.simpanLastSyncedSource('berita', now),
        ]);

        lastSyncedAt = now;
        for (final src in ['summary', 'logistik', 'komoditas', 'aduan', 'berita']) {
          lastSyncedBySource[src] = now;
        }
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
        lastSyncedBySource['logistik'] = now;
        await LocalPrefsService.simpanCache('logistik', response.body);
        await LocalPrefsService.simpanLastSyncedSource('logistik', now);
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
    final hasPhoto = fotoBytes != null && fotoBytes.isNotEmpty;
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
      namaFoto: hasPhoto ? cleanFotoNama : null,
      hasFoto: hasPhoto,
      statusVerifikasi: 'Menunggu Verifikasi',
    );

    final payload = {
      ...aduanDraft.toJson(clientSubmissionId: submissionId),
      'reported_at': DateTime.now().toIso8601String(),
    };

    final result = await _sendAduanPayload(
      payload: payload,
      fotoBytes: fotoBytes,
      fotoNama: cleanFotoNama,
    );

    if (result.ok) {
      lastError = null;
      await refreshAll();
      return true;
    }

    // Store photo privately on disk (non-web), falling back to base64 only on Web.
    String? savedFotoPath;
    String? fallbackBase64;
    if (hasPhoto) {
      savedFotoPath = await OfflineAttachmentStore.saveBytes(
        submissionId,
        cleanFotoNama,
        fotoBytes,
      );
      if (savedFotoPath == null) {
        fallbackBase64 = base64Encode(fotoBytes);
      }
    }

    final queuedItem = OfflineAduanItem(
      clientSubmissionId: submissionId,
      payload: payload,
      fotoPath: savedFotoPath,
      fotoBase64: fallbackBase64,
      fotoNama: hasPhoto ? cleanFotoNama : null,
      status: result.validationRejected ? 'Ditolak Validasi' : 'Menunggu Pengiriman',
      lastError: result.validationRejected
          ? 'Data ditolak server (kode ${result.statusCode}). Perbaiki lalu kirim ulang.'
          : 'Koneksi tidak tersedia. Laporan disimpan aman di perangkat.',
      retryCount: result.validationRejected ? 5 : 0,
      nextRetryAtIso: DateTime.now().add(_retryBackoffs.first).toIso8601String(),
      createdAtIso: DateTime.now().toIso8601String(),
    );
    pendingQueue.insert(0, queuedItem);
    await _saveQueueToDisk();
    isOffline = !result.validationRejected;
    lastError = queuedItem.lastError;
    notifyListeners();
    return false;
  }

  Future<void> cancelQueuedAduan(String clientSubmissionId) async {
    final idx = pendingQueue.indexWhere((e) => e.clientSubmissionId == clientSubmissionId);
    if (idx < 0) return;
    final target = pendingQueue[idx];
    await OfflineAttachmentStore.deleteFile(target.fotoPath);
    pendingQueue.removeAt(idx);
    await _saveQueueToDisk();
    notifyListeners();
  }

  Future<int> syncPendingAduans({bool forceManual = false}) async {
    if (isSyncingQueue || pendingQueue.isEmpty) return 0;
    isSyncingQueue = true;
    notifyListeners();

    var syncedCount = 0;
    final remaining = <OfflineAduanItem>[];
    final now = DateTime.now();

    for (final item in pendingQueue) {
      if (!forceManual && item.status == 'Ditolak Validasi') {
        remaining.add(item);
        continue;
      }
      if (!forceManual && item.retryCount >= _retryBackoffs.length) {
        remaining.add(item);
        continue;
      }
      if (!forceManual && item.nextRetryAtIso != null) {
        final nextAt = DateTime.tryParse(item.nextRetryAtIso!);
        if (nextAt != null && now.isBefore(nextAt)) {
          remaining.add(item);
          continue;
        }
      }

      Uint8List? bytes;
      if (item.fotoPath != null && item.fotoPath!.isNotEmpty) {
        bytes = await OfflineAttachmentStore.readBytes(item.fotoPath!);
      }
      if (bytes == null && item.fotoBase64 != null && item.fotoBase64!.isNotEmpty) {
        try {
          bytes = base64Decode(item.fotoBase64!);
        } catch (_) {
          bytes = null;
        }
      }

      final result = await _sendAduanPayload(
        payload: item.payload,
        fotoBytes: bytes,
        fotoNama: item.fotoNama,
      );

      if (result.ok) {
        await OfflineAttachmentStore.deleteFile(item.fotoPath);
        syncedCount++;
      } else if (result.validationRejected) {
        remaining.add(
          item.copyWith(
            status: 'Ditolak Validasi',
            retryCount: _retryBackoffs.length,
            lastError: 'Ditolak server (kode ${result.statusCode}). Perlu perbaikan atau pembatalan.',
          ),
        );
      } else {
        final nextCount = item.retryCount + 1;
        final delayIdx = nextCount.clamp(1, _retryBackoffs.length) - 1;
        remaining.add(
          item.copyWith(
            status: 'Gagal Dikirim',
            retryCount: nextCount,
            nextRetryAtIso: now.add(_retryBackoffs[delayIdx]).toIso8601String(),
            lastError: 'Gagal terkirim (percobaan $nextCount/${_retryBackoffs.length}).',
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

  Future<({bool ok, bool validationRejected, int statusCode})> _sendAduanPayload({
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

      if (statusCode == 201 || statusCode == 200) {
        return (ok: true, validationRejected: false, statusCode: statusCode);
      }
      if (statusCode == 422 || statusCode == 409) {
        return (ok: false, validationRejected: true, statusCode: statusCode);
      }
      return (ok: false, validationRejected: false, statusCode: statusCode);
    } catch (_) {
      return (ok: false, validationRejected: false, statusCode: 0);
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
