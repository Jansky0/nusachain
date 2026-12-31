import 'dart:convert';
import 'dart:math';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import '../models/nusachain_models.dart';
import 'local_prefs_service.dart';
import 'offline_attachment_store.dart';
import 'offline_queue_db.dart';

class SubmitResult {
  final String outcome; // 'sent' | 'queued' | 'storage_failed' | 'validation_rejected' | 'conflict'
  final String clientSubmissionId;
  final String? kodeTiket;
  final String message;

  const SubmitResult({
    required this.outcome,
    required this.clientSubmissionId,
    this.kodeTiket,
    required this.message,
  });

  bool get sent => outcome == 'sent';
  bool get savedLocally => outcome == 'queued' || outcome == 'validation_rejected' || outcome == 'conflict';
}

class ApiService extends ChangeNotifier {
  static const List<Duration> _retryBackoffs = [
    Duration(seconds: 30),
    Duration(minutes: 2),
    Duration(minutes: 5),
    Duration(minutes: 10),
    Duration(minutes: 20),
  ];

  String _baseUrl;
  final http.Client _httpClient;
  final OfflineQueueDb _queueDb;
  final Set<String> _cancelledDuringSync = {};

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
  List<SavedTicket> savedTickets = [];

  ApiService({
    String? initialBaseUrl,
    http.Client? httpClient,
    OfflineQueueDb? queueDb,
  })  : _baseUrl = initialBaseUrl ?? _defaultBaseUrl(),
        _httpClient = httpClient ?? http.Client(),
        _queueDb = queueDb ?? OfflineQueueDb();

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

  OfflineQueueDb get queueDb => _queueDb;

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
    await _loadQueueAndTicketsFromDb();
    notifyListeners();
    return savedKawasan;
  }

  Future<void> _loadQueueAndTicketsFromDb() async {
    if (_queueDb.isSupported) {
      try {
        await _queueDb.migrateFromLegacyPrefs();
        pendingQueue = await _queueDb.getAllQueueItems();
        savedTickets = await _queueDb.getSavedTickets();
        if (_queueDb.shouldCleanupOrphans) {
          final activePaths = pendingQueue
              .map((e) => e.fotoPath)
              .whereType<String>()
              .where((p) => p.isNotEmpty)
              .toSet();
          await OfflineAttachmentStore.cleanupOrphanFiles(activePaths);
        }
        return;
      } catch (e) {
        lastError = 'Gagal memuat antrean lokal: $e';
      }
    }
    // Web fallback (sqflite unavailable on web)
    final raw = await LocalPrefsService.ambilAntreanAduan();
    pendingQueue = raw.map(OfflineAduanItem.fromStorageJson).toList();
  }

  Future<void> _persistQueueFallbackWeb() async {
    if (!_queueDb.isSupported) {
      await LocalPrefsService.simpanAntreanAduan(
        pendingQueue.map((e) => e.toStorageJson()).toList(),
      );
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

  Future<void> refreshAll({String? kawasan, bool retryNow = false}) async {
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
      await _loadQueueAndTicketsFromDb();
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
          await syncPendingAduans(forceManual: retryNow);
        }
        if (savedTickets.isNotEmpty) {
          await refreshSavedTickets();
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
        _httpClient.get(Uri.parse('$targetUrl/summary$query')).timeout(const Duration(seconds: 6)),
        _httpClient.get(Uri.parse('$targetUrl/logistik$query')).timeout(const Duration(seconds: 6)),
        _httpClient.get(Uri.parse('$targetUrl/komoditas$query')).timeout(const Duration(seconds: 6)),
        _httpClient.get(Uri.parse('$targetUrl/aduan$query')).timeout(const Duration(seconds: 6)),
        _httpClient.get(Uri.parse('$targetUrl/berita$query')).timeout(const Duration(seconds: 6)),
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

    int? httpErrorStatus;
    try {
      final response = await _httpClient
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

      await _loadCacheFromDisk();
      if (throwOnError && kapals.isEmpty) {
        httpErrorStatus = response.statusCode;
      }
    } catch (_) {
      await _loadCacheFromDisk();
      if (throwOnError && kapals.isEmpty) {
        throw Exception('Belum bisa mengambil data distribusi. Periksa koneksi internet Anda.');
      }
    }

    if (httpErrorStatus != null) {
      throw Exception('Server mengembalikan kode $httpErrorStatus.');
    }

    if (filterKawasan == null) return kapals;
    return kapals.where((k) => k.kawasan == filterKawasan).toList();
  }

  static String _newProof() {
    final random = Random.secure();
    return List.generate(32, (_) => random.nextInt(256).toRadixString(16).padLeft(2, '0')).join();
  }

  static String generateClientSubmissionId() {
    final rng = Random.secure();
    final bytes = List<int>.generate(16, (_) => rng.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    String hex(int start, int end) =>
        bytes.sublist(start, end).map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    return '${hex(0, 4)}-${hex(4, 6)}-${hex(6, 8)}-${hex(8, 10)}-${hex(10, 16)}';
  }

  /// Crash-safe submission: ALWAYS persists attachment + SQLite queue row BEFORE first HTTP request.
  /// Never reports saved if disk/DB persistence fails.
  Future<SubmitResult> submitAduan({
    required String namaPelapor,
    String? noTeleponPelapor,
    required String wilayah,
    required String lokasiPasar,
    required String namaKomoditas,
    required int hargaDilaporkan,
    int? hetAcuan,
    String satuan = 'kg',
    String? kawasan,
    String? keterangan,
    Uint8List? fotoBytes,
    String? fotoNama,
    String? existingSubmissionId,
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
    final submissionId = existingSubmissionId ?? generateClientSubmissionId();

    final aduanDraft = AduanHarga(
      id: 0,
      namaPelapor: namaPelapor,
      noTeleponPelapor: cleanPhone,
      kawasan: resolvedKawasan,
      wilayah: wilayah,
      lokasiPasar: lokasiPasar,
      namaKomoditas: namaKomoditas,
      satuan: satuan,
      hargaDilaporkan: hargaDilaporkan,
      hetAcuan: hetAcuan,
      keterangan: keterangan,
      namaFoto: hasPhoto ? cleanFotoNama : null,
      hasFoto: hasPhoto,
      statusVerifikasi: 'Menunggu Verifikasi',
    );

    final payload = {
      '_proof': _newProof(),
      ...aduanDraft.toJson(clientSubmissionId: submissionId),
      'reported_at': DateTime.now().toIso8601String(),
    };

    String? savedFotoPath;
    String? fotoSha256;
    String? fallbackBase64;

    // 1. Persist attachment privately FIRST before touching the network.
    if (hasPhoto) {
      try {
        if (_queueDb.isSupported || OfflineAttachmentStore.hasDirectoryOverride) {
          final saved = await OfflineAttachmentStore.saveBytesStrict(
            submissionId,
            cleanFotoNama,
            fotoBytes,
          );
          savedFotoPath = saved.path;
          fotoSha256 = saved.sha256Hex;
        } else {
          fallbackBase64 = base64Encode(fotoBytes);
          fotoSha256 = OfflineAttachmentStore.computeSha256(fotoBytes);
        }
      } on OfflineStorageException catch (e) {
        lastError = e.message;
        notifyListeners();
        return SubmitResult(
          outcome: 'storage_failed',
          clientSubmissionId: submissionId,
          message: e.message,
        );
      }
    }

    // 2. Persist queue item transactionally in SQLite BEFORE first network call.
    final queuedItem = OfflineAduanItem(
      clientSubmissionId: submissionId,
      payload: payload,
      fotoPath: savedFotoPath,
      fotoBase64: fallbackBase64,
      fotoNama: hasPhoto ? cleanFotoNama : null,
      fotoSha256: fotoSha256,
      requiresPhoto: hasPhoto,
      status: 'Menunggu Pengiriman',
      lastError: null,
      retryCount: 0,
      nextRetryAtIso: DateTime.now().toIso8601String(),
      createdAtIso: DateTime.now().toIso8601String(),
    );

    try {
      if (_queueDb.isSupported) {
        await _queueDb.upsertQueueItem(queuedItem);
        pendingQueue = await _queueDb.getAllQueueItems();
      } else {
        pendingQueue.insert(0, queuedItem);
        await _persistQueueFallbackWeb();
      }
    } catch (e) {
      await OfflineAttachmentStore.deleteFile(savedFotoPath);
      final msg = 'Gagal menyimpan draf ke database lokal: $e';
      lastError = msg;
      notifyListeners();
      return SubmitResult(
        outcome: 'storage_failed',
        clientSubmissionId: submissionId,
        message: msg,
      );
    }
    notifyListeners();

    // 3. Attempt immediate delivery using the persisted item & verified bytes.
    final result = await _sendAduanPayload(
      payload: payload,
      fotoBytes: fotoBytes,
      fotoNama: cleanFotoNama,
    );

    if (result.ok && _isServerReceiptVerified(result, requiresPhoto: hasPhoto)) {
      if (!await _recordConfirmedTicketAndRemoveQueueItem(queuedItem, result)) {
        notifyListeners();
        return SubmitResult(outcome: 'queued', clientSubmissionId: submissionId, message: lastError!);
      }
      isOffline = false;
      lastError = null;
      notifyListeners();
      return SubmitResult(
        outcome: 'sent',
        clientSubmissionId: submissionId,
        kodeTiket: result.kodeTiket,
        message: result.message ?? 'Aduan harga berhasil diterima server.',
      );
    }

    final updated = _buildFailedQueueState(queuedItem, result, DateTime.now());
    await _updateItemInStore(updated);

    final outcome = result.isConflict
        ? 'conflict'
        : result.validationRejected
            ? 'validation_rejected'
            : 'queued';
    isOffline = outcome == 'queued';
    lastError = updated.lastError;
    notifyListeners();

    return SubmitResult(
      outcome: outcome,
      clientSubmissionId: submissionId,
      message: updated.lastError ?? 'Laporan tersimpan lokal untuk dikirim ulang.',
    );
  }

  Future<void> _updateItemInStore(OfflineAduanItem updated) async {
    if (_queueDb.isSupported) {
      await _queueDb.updateQueueItem(updated);
      pendingQueue = await _queueDb.getAllQueueItems();
    } else {
      final idx = pendingQueue.indexWhere((e) => e.clientSubmissionId == updated.clientSubmissionId);
      if (idx >= 0) {
        pendingQueue[idx] = updated;
      }
      await _persistQueueFallbackWeb();
    }
  }

  bool _isServerReceiptVerified(_SendOutcome result, {required bool requiresPhoto}) {
    if (_queueDb.isSupported && !RegExp(r'^[0-9a-f]{48}$').hasMatch(result.trackingToken ?? '')) {
      return false;
    }
    if (result.kodeTiket == null || result.kodeTiket!.trim().isEmpty) {
      return false;
    }
    if (requiresPhoto && result.serverHasFoto != true) {
      return false;
    }
    return true;
  }

  Future<bool> _recordConfirmedTicketAndRemoveQueueItem(
    OfflineAduanItem item,
    _SendOutcome result,
  ) async {
    if (_queueDb.isSupported && result.kodeTiket != null && result.kodeTiket!.isNotEmpty) {
      final ticket = SavedTicket(
        kodeTiket: result.kodeTiket!,
        trackingToken: result.trackingToken ?? '',
        clientSubmissionId: item.clientSubmissionId,
        wilayah: item.payload['wilayah']?.toString() ?? '-',
        namaKomoditas: item.payload['nama_komoditas']?.toString() ?? '-',
        lokasiPasar: item.payload['lokasi_pasar']?.toString() ?? '-',
        hargaDilaporkan: (item.payload['harga_dilaporkan'] as num?)?.toInt() ?? 0,
        hetAcuan: result.serverHetAcuan,
        statusAcuan: result.serverStatusAcuan ?? 'Belum Tersedia',
        statusVerifikasi: result.serverStatusVerifikasi ?? 'Menunggu Verifikasi',
        ringkasanPublik: result.serverRingkasanPublik,
        hasFoto: result.serverHasFoto ?? item.requiresPhoto,
        updatedAtIso: DateTime.now().toIso8601String(),
      );
      try {
        await _queueDb.confirmDelivery(ticket);
      } catch (_) {
        lastError = 'Tiket belum tersimpan di perangkat. Laporan tetap di antrean untuk dicoba lagi.';
        return false;
      }
      pendingQueue = await _queueDb.getAllQueueItems();
      savedTickets = await _queueDb.getSavedTickets();
    } else {
      pendingQueue.removeWhere((e) => e.clientSubmissionId == item.clientSubmissionId);
      await _persistQueueFallbackWeb();
    }

    await OfflineAttachmentStore.deleteFile(item.fotoPath);
    return true;
  }

  OfflineAduanItem _buildFailedQueueState(
    OfflineAduanItem item,
    _SendOutcome result,
    DateTime now,
  ) {
    if (result.isConflict) {
      return item.copyWith(
        status: 'Konflik ID',
        retryCount: _retryBackoffs.length,
        lastError: result.message ??
            'ID pengiriman bentrok dengan laporan berbeda (409). Kirim sebagai laporan baru atau batalkan.',
      );
    }
    if (result.validationRejected) {
      return item.copyWith(
        status: 'Perlu Perbaikan',
        retryCount: _retryBackoffs.length,
        lastError: result.message ??
            'Data ditolak validasi server (${result.statusCode}). Perbaiki lalu kirim ulang.',
      );
    }
    if (result.ok && _queueDb.isSupported && (result.trackingToken ?? '').isEmpty) {
      return item.copyWith(
        status: 'Menunggu Konfirmasi',
        retryCount: item.retryCount + 1,
        nextRetryAtIso: now.add(_retryBackoffs.last).toIso8601String(),
        lastError: 'Server menerima laporan, tetapi akses tiket belum terkonfirmasi. Draf tetap tersimpan.',
      );
    }
    if (result.ok && result.kodeTiket == null) {
      return item.copyWith(
        status: 'Gagal Dikirim',
        retryCount: item.retryCount + 1,
        nextRetryAtIso: now.add(_retryBackoffs.first).toIso8601String(),
        lastError: 'Respons server tidak lengkap (tiket belum terkonfirmasi). Salinan lokal tetap disimpan aman.',
      );
    }
    if (result.ok && item.requiresPhoto && result.serverHasFoto != true) {
      return item.copyWith(
        status: 'Gagal Dikirim',
        retryCount: item.retryCount + 1,
        nextRetryAtIso: now.add(_retryBackoffs.first).toIso8601String(),
        lastError: 'Server belum mengonfirmasi lampiran foto. Salinan lokal tetap dipertahankan.',
      );
    }
    final nextCount = item.retryCount + 1;
    final delayIdx = nextCount.clamp(1, _retryBackoffs.length) - 1;
    return item.copyWith(
      status: 'Gagal Dikirim',
      retryCount: nextCount,
      nextRetryAtIso: now.add(_retryBackoffs[delayIdx]).toIso8601String(),
      lastError: 'Gagal terkirim (percobaan $nextCount/${_retryBackoffs.length}). Disimpan aman untuk dikirim ulang.',
    );
  }

  Future<void> cancelQueuedAduan(String clientSubmissionId) async {
    _cancelledDuringSync.add(clientSubmissionId);
    OfflineAduanItem? target;
    if (_queueDb.isSupported) {
      target = await _queueDb.getQueueItem(clientSubmissionId);
      await _queueDb.deleteQueueItem(clientSubmissionId);
      pendingQueue = await _queueDb.getAllQueueItems();
    } else {
      final idx = pendingQueue.indexWhere((e) => e.clientSubmissionId == clientSubmissionId);
      if (idx >= 0) {
        target = pendingQueue.removeAt(idx);
        await _persistQueueFallbackWeb();
      }
    }
    await OfflineAttachmentStore.deleteFile(target?.fotoPath);
    notifyListeners();
  }

  /// Clone a conflicted (409) item with a fresh client_submission_id so the original is never overwritten.
  Future<void> cloneQueuedItemWithNewId(String oldClientSubmissionId) async {
    final oldItem = _queueDb.isSupported
        ? await _queueDb.getQueueItem(oldClientSubmissionId)
        : pendingQueue.where((e) => e.clientSubmissionId == oldClientSubmissionId).firstOrNull;
    if (oldItem == null) return;

    final newId = generateClientSubmissionId();
    final newPayload = Map<String, dynamic>.from(oldItem.payload)
      ..['_proof'] = _newProof()
      ..['client_submission_id'] = newId
      ..['reported_at'] = DateTime.now().toIso8601String();

    String? newPath;
    String? newSha = oldItem.fotoSha256;
    if (oldItem.fotoPath != null && oldItem.fotoPath!.isNotEmpty) {
      final read = await OfflineAttachmentStore.readAndVerify(
        oldItem.fotoPath,
        expectedSha256: oldItem.fotoSha256,
      );
      if (read.missingOrCorrupt || read.bytes == null) {
        await _updateItemInStore(
          oldItem.copyWith(
            status: 'Foto Hilang',
            lastError: read.error ?? 'Foto tidak tersedia untuk disalin ulang.',
          ),
        );
        notifyListeners();
        return;
      }
      final saved = await OfflineAttachmentStore.saveBytesStrict(
        newId,
        oldItem.fotoNama ?? 'bukti_harga.jpg',
        read.bytes!,
      );
      newPath = saved.path;
      newSha = saved.sha256Hex;
    }

    final cloned = OfflineAduanItem(
      clientSubmissionId: newId,
      payload: newPayload,
      fotoPath: newPath,
      fotoNama: oldItem.fotoNama,
      fotoSha256: newSha,
      requiresPhoto: oldItem.requiresPhoto,
      status: 'Menunggu Pengiriman',
      retryCount: 0,
      nextRetryAtIso: DateTime.now().toIso8601String(),
      createdAtIso: DateTime.now().toIso8601String(),
    );

    if (_queueDb.isSupported) {
      await _queueDb.upsertQueueItem(cloned);
      await _queueDb.deleteQueueItem(oldClientSubmissionId);
      pendingQueue = await _queueDb.getAllQueueItems();
    } else {
      pendingQueue.removeWhere((e) => e.clientSubmissionId == oldClientSubmissionId);
      pendingQueue.insert(0, cloned);
      await _persistQueueFallbackWeb();
    }
    await OfflineAttachmentStore.deleteFile(oldItem.fotoPath);
    notifyListeners();
  }

  Future<bool> reattachPhotoToQueueItem(
    String clientSubmissionId,
    Uint8List bytes,
    String filename,
  ) async {
    final item = _queueDb.isSupported
        ? await _queueDb.getQueueItem(clientSubmissionId)
        : pendingQueue.where((e) => e.clientSubmissionId == clientSubmissionId).firstOrNull;
    if (item == null) return false;

    try {
      final cleanName = _sanitizePhotoFilename(filename);
      final saved = await OfflineAttachmentStore.saveBytesStrict(
        clientSubmissionId,
        cleanName,
        bytes,
      );
      final updated = item.copyWith(
        fotoPath: saved.path,
        fotoSha256: saved.sha256Hex,
        requiresPhoto: true,
        status: 'Menunggu Pengiriman',
        retryCount: 0,
        nextRetryAtIso: DateTime.now().toIso8601String(),
        lastError: null,
      );
      await _updateItemInStore(updated);
      notifyListeners();
      return true;
    } on OfflineStorageException catch (e) {
      lastError = e.message;
      notifyListeners();
      return false;
    }
  }

  Future<int> syncPendingAduans({bool forceManual = false}) async {
    if (isSyncingQueue) return 0;
    isSyncingQueue = true;
    _cancelledDuringSync.clear();
    notifyListeners();

    var syncedCount = 0;
    try {
      final snapshot = _queueDb.isSupported
          ? await _queueDb.getAllQueueItems()
          : List<OfflineAduanItem>.from(pendingQueue);
      if (snapshot.isEmpty) return 0;

      final now = DateTime.now();

      for (final item in snapshot) {
        if (_cancelledDuringSync.contains(item.clientSubmissionId)) {
          continue;
        }
        if (item.status == 'Perlu Perbaikan' ||
                item.status == 'Konflik ID' ||
                item.status == 'Foto Hilang') {
          continue;
        }
        if (!forceManual && item.retryCount >= _retryBackoffs.length) {
          continue;
        }
        if (!forceManual && item.nextRetryAtIso != null) {
          final nextAt = DateTime.tryParse(item.nextRetryAtIso!);
          if (nextAt != null && now.isBefore(nextAt)) {
            continue;
          }
        }

        Uint8List? bytes;
        if (item.requiresPhoto) {
          if (item.fotoPath != null && item.fotoPath!.isNotEmpty) {
            final read = await OfflineAttachmentStore.readAndVerify(
              item.fotoPath,
              expectedSha256: item.fotoSha256,
            );
            if (read.missingOrCorrupt || read.bytes == null) {
              // NEVER silently send without required photo!
              await _updateItemInStore(
                item.copyWith(
                  status: 'Foto Hilang',
                  lastError:
                      '${read.error ?? 'Foto tidak dapat dibaca.'} Pilih ulang foto atau batalkan laporan.',
                ),
              );
              continue;
            }
            bytes = read.bytes;
          } else if (item.fotoBase64 != null && item.fotoBase64!.isNotEmpty) {
            try {
              bytes = base64Decode(item.fotoBase64!);
            } catch (_) {
              await _updateItemInStore(
                item.copyWith(
                  status: 'Foto Hilang',
                  lastError: 'Foto lampiran rusak. Pilih ulang foto atau batalkan laporan.',
                ),
              );
              continue;
            }
          } else {
            await _updateItemInStore(
              item.copyWith(
                status: 'Foto Hilang',
                lastError: 'Foto bukti sebelumnya hilang. Pilih ulang foto atau batalkan laporan.',
              ),
            );
            continue;
          }
        }

        // A migrated draft may predate proof-based recovery.
        if (_queueDb.isSupported && item.payload['_proof'] == null) {
          item.payload['_proof'] = _newProof();
          await _queueDb.updateQueueItem(item);
        }
        final result = await _sendAduanPayload(
          payload: item.payload,
          fotoBytes: bytes,
          fotoNama: item.fotoNama,
        );

        // Respect concurrent cancellation that occurred during HTTP request.
        if (_cancelledDuringSync.contains(item.clientSubmissionId)) {
          continue;
        }

        if (result.ok && _isServerReceiptVerified(result, requiresPhoto: item.requiresPhoto)) {
          if (await _recordConfirmedTicketAndRemoveQueueItem(item, result)) syncedCount++;
        } else {
          final updated = _buildFailedQueueState(item, result, now);
          await _updateItemInStore(updated);
        }
      }

      if (_queueDb.isSupported) {
        pendingQueue = await _queueDb.getAllQueueItems();
      }
      return syncedCount;
    } finally {
      isSyncingQueue = false;
      notifyListeners();
    }
  }

  Future<void> refreshSavedTickets() async {
    if (!_queueDb.isSupported || savedTickets.isEmpty) return;
    var updatedAny = false;
    for (final ticket in List<SavedTicket>.from(savedTickets)) {
      if (ticket.trackingToken.isEmpty) continue;
      try {
        final res = await _httpClient
            .get(
              Uri.parse('$_baseUrl/aduan/track'),
              headers: {'Accept': 'application/json', 'Authorization': 'Bearer ${ticket.trackingToken}'},
            )
            .timeout(const Duration(seconds: 6));
        if (res.statusCode == 200) {
          final data = jsonDecode(res.body) as Map<String, dynamic>;
          await _queueDb.upsertSavedTicket(
            SavedTicket(
              kodeTiket: data['kode_tiket']?.toString() ?? ticket.kodeTiket,
              trackingToken: ticket.trackingToken,
              clientSubmissionId: ticket.clientSubmissionId,
              wilayah: data['wilayah']?.toString() ?? ticket.wilayah,
              namaKomoditas: data['nama_komoditas']?.toString() ?? ticket.namaKomoditas,
              lokasiPasar: data['lokasi_pasar']?.toString() ?? ticket.lokasiPasar,
              hargaDilaporkan: (data['harga_dilaporkan'] as num?)?.toInt() ?? ticket.hargaDilaporkan,
              hetAcuan: (data['het_acuan'] as num?)?.toInt() ?? ticket.hetAcuan,
              statusAcuan: data['status_acuan']?.toString() ?? ticket.statusAcuan,
              statusVerifikasi: data['status_verifikasi']?.toString() ?? ticket.statusVerifikasi,
              ringkasanPublik: data['ringkasan_publik']?.toString() ?? ticket.ringkasanPublik,
              alasanPenolakan: data['alasan_penolakan']?.toString(),
              hasFoto: (data['has_foto'] as bool?) ?? ticket.hasFoto,
              updatedAtIso: DateTime.now().toIso8601String(),
            ),
          );
          updatedAny = true;
        }
      } catch (_) {}
    }
    if (updatedAny) {
      savedTickets = await _queueDb.getSavedTickets();
      notifyListeners();
    }
  }

  Future<_SendOutcome> _sendAduanPayload({
    required Map<String, dynamic> payload,
    Uint8List? fotoBytes,
    String? fotoNama,
  }) async {
    try {
      final fields = Map<String, dynamic>.from(payload);
      final proof = fields.remove('_proof') as String?;
      final headers = {
        'Accept': 'application/json',
        'X-Submission-Proof': ?proof,
      };
      int statusCode;
      String body;
      if (fotoBytes != null && fotoBytes.isNotEmpty) {
        final request = http.MultipartRequest(
          'POST',
          Uri.parse('$_baseUrl/aduan'),
        );
        request.headers.addAll(headers);
        fields.forEach((key, value) {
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
        final streamed = await _httpClient.send(request).timeout(const Duration(seconds: 10));
        statusCode = streamed.statusCode;
        body = await streamed.stream.bytesToString();
      } else {
        final response = await _httpClient
            .post(
              Uri.parse('$_baseUrl/aduan'),
              headers: {
                'Content-Type': 'application/json',
                ...headers,
              },
              body: jsonEncode(fields),
            )
            .timeout(const Duration(seconds: 6));
        statusCode = response.statusCode;
        body = response.body;
      }

      Map<String, dynamic>? decoded;
      try {
        final parsed = jsonDecode(body);
        if (parsed is Map<String, dynamic>) decoded = parsed;
      } catch (_) {}

      if (statusCode == 201 || statusCode == 200) {
        final data = decoded?['data'];
        final dataMap = data is Map<String, dynamic> ? data : null;
        return _SendOutcome(
          ok: true,
          statusCode: statusCode,
          kodeTiket: dataMap?['kode_tiket']?.toString(),
          trackingToken: decoded?['tracking_token']?.toString(),
          message: decoded?['message']?.toString(),
          serverHasFoto: dataMap?['has_foto'] as bool?,
          serverHetAcuan: (dataMap?['het_acuan'] as num?)?.toInt(),
          serverStatusAcuan: dataMap?['status_acuan']?.toString(),
          serverStatusVerifikasi: dataMap?['status_verifikasi']?.toString(),
          serverRingkasanPublik: dataMap?['ringkasan_publik']?.toString(),
        );
      }

      if (statusCode == 409) {
        return _SendOutcome(
          ok: false,
          isConflict: true,
          statusCode: 409,
          message: decoded?['message']?.toString(),
        );
      }
      if (statusCode == 422) {
        return _SendOutcome(
          ok: false,
          validationRejected: true,
          statusCode: 422,
          message: decoded?['message']?.toString(),
        );
      }
      return _SendOutcome(ok: false, statusCode: statusCode, message: decoded?['message']?.toString());
    } catch (_) {
      return const _SendOutcome(ok: false, statusCode: 0);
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

class _SendOutcome {
  final bool ok;
  final bool validationRejected;
  final bool isConflict;
  final int statusCode;
  final String? kodeTiket;
  final String? trackingToken;
  final String? message;
  final bool? serverHasFoto;
  final int? serverHetAcuan;
  final String? serverStatusAcuan;
  final String? serverStatusVerifikasi;
  final String? serverRingkasanPublik;

  const _SendOutcome({
    required this.ok,
    this.validationRejected = false,
    this.isConflict = false,
    required this.statusCode,
    this.kodeTiket,
    this.trackingToken,
    this.message,
    this.serverHasFoto,
    this.serverHetAcuan,
    this.serverStatusAcuan,
    this.serverStatusVerifikasi,
    this.serverRingkasanPublik,
  });
}
