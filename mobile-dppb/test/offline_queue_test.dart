import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:nusachain_mobile/services/api_service.dart';
import 'package:nusachain_mobile/services/local_prefs_service.dart';
import 'package:nusachain_mobile/services/offline_attachment_store.dart';
import 'package:nusachain_mobile/services/offline_queue_db.dart';
import 'package:path/path.dart' as p;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

void main() {
  sqfliteFfiInit();

  late Directory tempDir;
  late String dbPath;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    tempDir = await Directory.systemTemp.createTemp('nc_offline_test_');
    dbPath = p.join(tempDir.path, 'queue.db');
    OfflineAttachmentStore.testDirectoryOverride = Directory(p.join(tempDir.path, 'attachments'));
    OfflineAttachmentStore.simulateWriteFailure = false;
  });

  tearDown(() async {
    OfflineAttachmentStore.testDirectoryOverride = null;
    OfflineAttachmentStore.simulateWriteFailure = false;
    if (await tempDir.exists()) {
      await tempDir.delete(recursive: true);
    }
  });

  OfflineQueueDb createDb() => OfflineQueueDb(factory: databaseFactoryFfi, customPath: dbPath);

  test('1. Persists draft + photo BEFORE first HTTP request and survives restart', () async {
    final completer = Completer<http.Response>();
    final httpStarted = Completer<void>();
    final db1 = createDb();
    final photo = Uint8List.fromList([0x25, 0x50, 0x44, 0x46, 1, 2, 3, 4]);

    final client = MockClient((req) async {
      // Assert SQLite & attachment file already exist BEFORE HTTP finishes!
      final itemsMidFlight = await db1.getAllQueueItems();
      expect(itemsMidFlight.length, 1);
      expect(itemsMidFlight.first.requiresPhoto, isTrue);
      expect(File(itemsMidFlight.first.fotoPath!).existsSync(), isTrue);
      if (!httpStarted.isCompleted) httpStarted.complete();
      return completer.future;
    });

    final api1 = ApiService(
      initialBaseUrl: 'https://test.local/api/v1',
      httpClient: client,
      queueDb: db1,
    );

    final submitFuture = api1.submitAduan(
      namaPelapor: 'Warga Crash',
      wilayah: 'Kalabahi (Alor)',
      lokasiPasar: 'Pasar Inpres',
      namaKomoditas: 'Beras Medium',
      hargaDilaporkan: 18000,
      fotoBytes: photo,
      fotoNama: 'nota.pdf',
    );

    await httpStarted.future.timeout(const Duration(seconds: 5));

    // Simulate app killed before response returns -> close DB & reopen fresh ApiService
    await db1.close();
    final db2 = createDb();
    final api2 = ApiService(
      initialBaseUrl: 'https://test.local/api/v1',
      httpClient: MockClient((_) async => throw const SocketException('offline')),
      queueDb: db2,
    );
    await api2.loadSavedPreferences();
    expect(api2.pendingQueue.length, 1);
    expect(api2.pendingQueue.first.requiresPhoto, isTrue);
    expect(File(api2.pendingQueue.first.fotoPath!).existsSync(), isTrue);

    completer.complete(http.Response('timeout', 504));
    await submitFuture.catchError((_) => const SubmitResult(
          outcome: 'queued',
          clientSubmissionId: 'x',
          message: 'x',
        ));
    await db2.close();
  });

  test('2. Lost response after server commit retries same ID -> 200 duplicate -> single tracked ticket', () async {
    final seenIds = <String>[];
    final proofs = <String?>[];
    var callCount = 0;

    final client = MockClient((req) async {
      callCount++;
      final decodedBody = jsonDecode(req.body) as Map<String, dynamic>;
      final id = decodedBody['client_submission_id']?.toString() ?? 'missing';
      seenIds.add(id);
      proofs.add(req.headers['X-Submission-Proof']);
      expect(decodedBody.containsKey('_proof'), isFalse);

      if (callCount == 1) {
        // Server committed it, but client lost response
        throw const SocketException('Connection reset after commit');
      }

      return http.Response(
        jsonEncode({
          'duplicate': true,
          if (callCount >= 3) 'tracking_token': 'a' * 48,
          'message': 'Laporan sudah pernah diterima sebelumnya.',
          'data': {
            'kode_tiket': '#NC-0042',
            'wilayah': 'Kalabahi (Alor)',
            'lokasi_pasar': 'Pasar Lipa',
            'nama_komoditas': 'Beras Medium',
            'harga_dilaporkan': 17500,
            'het_acuan': 12500,
            'status_acuan': 'Tersedia',
            'status_verifikasi': 'Menunggu Verifikasi',
            'has_foto': false,
          },
        }),
        200,
      );
    });

    final db = createDb();
    final api = ApiService(
      initialBaseUrl: 'https://test.local/api/v1',
      httpClient: client,
      queueDb: db,
    );

    final first = await api.submitAduan(
      namaPelapor: 'Warga Retry',
      wilayah: 'Kalabahi (Alor)',
      lokasiPasar: 'Pasar Lipa',
      namaKomoditas: 'Beras Medium',
      hargaDilaporkan: 17500,
    );
    expect(first.outcome, 'queued');
    expect(api.pendingQueue.length, 1);

    final synced = await api.syncPendingAduans(forceManual: true);
    expect(synced, 0);
    expect((await db.getAllQueueItems()).single.status, 'Menunggu Konfirmasi');
    await db.close();
    final reopened = createDb();
    final restarted = ApiService(httpClient: client, queueDb: reopened);
    expect(await restarted.syncPendingAduans(forceManual: true), 1);
    expect(restarted.pendingQueue, isEmpty);
    expect((await reopened.getSavedTickets()).single.trackingToken, 'a' * 48);
    await reopened.close();
    expect(proofs.toSet().single, matches(RegExp(r'^[0-9a-f]{64}$')));
    expect(seenIds.length, 3);
    expect(seenIds[0], seenIds[1]);
    await db.close();
  });

  test('Failed ticket transaction preserves the queued report until retry', () async {
    final db = createDb();
    final api = ApiService(queueDb: db, httpClient: MockClient((_) async =>
      http.Response(jsonEncode({
        'tracking_token': 'b' * 48,
        'data': {'kode_tiket': '#NC-0001', 'has_foto': true},
      }), 201)));
    await db.getAllQueueItems();
    final raw = await databaseFactoryFfi.openDatabase(dbPath);
    await raw.execute("CREATE TRIGGER abort_confirm BEFORE DELETE ON ${OfflineQueueDb.tableQueue} BEGIN SELECT RAISE(ABORT, 'disk full'); END");
    final receipt = await api.submitAduan(namaPelapor: 'Uji', wilayah: 'Alor',
      lokasiPasar: 'Pasar', namaKomoditas: 'Beras', hargaDilaporkan: 15000,
      fotoBytes: Uint8List.fromList([1, 2, 3]), fotoNama: 'test.png');
    expect(receipt.outcome, 'queued');
    final file = File((await db.getAllQueueItems()).single.fotoPath!);
    expect(await file.exists(), isTrue);
    expect(await db.getSavedTickets(), isEmpty);
    await raw.execute('DROP TRIGGER abort_confirm');
    expect(await api.syncPendingAduans(forceManual: true), 1);
    expect(await file.exists(), isFalse);
    expect((await db.getSavedTickets()).single.kodeTiket, '#NC-0001');
    await db.close();
  });

  test('3. Disk full / write failure does NOT claim saved or enqueue corrupt entry', () async {
    OfflineAttachmentStore.simulateWriteFailure = true;
    final db = createDb();
    final api = ApiService(
      initialBaseUrl: 'https://test.local/api/v1',
      httpClient: MockClient((_) async => throw const SocketException('offline')),
      queueDb: db,
    );

    final res = await api.submitAduan(
      namaPelapor: 'Warga Disk',
      wilayah: 'Kalabahi (Alor)',
      lokasiPasar: 'Pasar Lipa',
      namaKomoditas: 'Beras Medium',
      hargaDilaporkan: 17500,
      fotoBytes: Uint8List.fromList([1, 2, 3, 4]),
      fotoNama: 'nota.jpg',
    );

    expect(res.outcome, 'storage_failed');
    expect(res.savedLocally, isFalse);
    expect(api.pendingQueue, isEmpty);
    expect(await db.getAllQueueItems(), isEmpty);
    await db.close();
  });

  test('4. Missing or corrupt required photo holds item as Foto Hilang and NEVER sends silently without photo', () async {
    var networkCalled = false;
    final db = createDb();
    final api = ApiService(
      initialBaseUrl: 'https://test.local/api/v1',
      httpClient: MockClient((_) async {
        networkCalled = true;
        return http.Response('{}', 201);
      }),
      queueDb: db,
    );

    await api.submitAduan(
      namaPelapor: 'Warga Foto',
      wilayah: 'Kalabahi (Alor)',
      lokasiPasar: 'Pasar Inpres',
      namaKomoditas: 'Beras Medium',
      hargaDilaporkan: 17500,
      fotoBytes: Uint8List.fromList([9, 8, 7, 6]),
      fotoNama: 'nota.jpg',
    );

    final item = api.pendingQueue.first;
    // Corrupt/delete file on disk before retry
    await File(item.fotoPath!).delete();
    networkCalled = false;

    final synced = await api.syncPendingAduans(forceManual: true);
    expect(synced, 0);
    expect(networkCalled, isFalse);
    expect(api.pendingQueue.first.status, 'Foto Hilang');
    await db.close();
  });

  test('5. Legacy Base64 migration is idempotent and leaves legacy key intact on write failure', () async {
    final photoBytes = Uint8List.fromList([11, 22, 33, 44, 55]);
    await LocalPrefsService.simpanAntreanAduan([
      {
        'client_submission_id': 'legacy-b64-001',
        'payload': {
          'client_submission_id': 'legacy-b64-001',
          'nama_pelapor': 'Warga Lama',
          'wilayah': 'Kalabahi (Alor)',
          'lokasi_pasar': 'Pasar Lama',
          'nama_komoditas': 'Beras Medium',
          'harga_dilaporkan': 16000,
        },
        'foto_base64': base64Encode(photoBytes),
        'foto_nama': 'legacy.jpg',
        'status': 'Menunggu Pengiriman',
        'created_at_iso': '2026-12-20T10:00:00Z',
      },
    ]);

    // First attempt fails due to disk full -> legacy key MUST stay intact
    OfflineAttachmentStore.simulateWriteFailure = true;
    final db = createDb();
    final failed = await db.migrateFromLegacyPrefs();
    expect(failed.clearedLegacy, isFalse);
    expect((await LocalPrefsService.ambilAntreanAduan()).length, 1);

    // Retry when storage recovers -> succeeds & clears legacy key
    OfflineAttachmentStore.simulateWriteFailure = false;
    final ok = await db.migrateFromLegacyPrefs();
    expect(ok.migrated, 1);
    expect(ok.clearedLegacy, isTrue);
    expect(await LocalPrefsService.ambilAntreanAduan(), isEmpty);

    // Re-running migration is idempotent
    final rerun = await db.migrateFromLegacyPrefs();
    expect(rerun.migrated, 0);
    final items = await db.getAllQueueItems();
    expect(items.length, 1);
    expect(items.first.requiresPhoto, isTrue);
    expect(await File(items.first.fotoPath!).readAsBytes(), photoBytes);
    await db.close();
  });

  test('6. Distinguishes 409 Conflict vs 422 Validation vs transient 503 and resets isSyncingQueue', () async {
    final db = createDb();
    var mode = 409;
    final api = ApiService(
      initialBaseUrl: 'https://test.local/api/v1',
      httpClient: MockClient((_) async {
        if (mode == 409) {
          return http.Response(jsonEncode({'message': 'ID pengiriman bentrok.'}), 409);
        }
        if (mode == 422) {
          return http.Response(jsonEncode({'message': 'Data tidak valid.'}), 422);
        }
        return http.Response(jsonEncode({'message': 'Server error.'}), 503);
      }),
      queueDb: db,
    );

    final r409 = await api.submitAduan(
      namaPelapor: 'A',
      wilayah: 'Alor',
      lokasiPasar: 'Pasar',
      namaKomoditas: 'Beras',
      hargaDilaporkan: 15000,
    );
    expect(r409.outcome, 'conflict');
    expect(api.pendingQueue.first.status, 'Konflik ID');

    mode = 422;
    final r422 = await api.submitAduan(
      namaPelapor: 'B',
      wilayah: 'Alor',
      lokasiPasar: 'Pasar',
      namaKomoditas: 'Beras',
      hargaDilaporkan: 15000,
    );
    expect(r422.outcome, 'validation_rejected');
    expect(api.pendingQueue.first.status, 'Perlu Perbaikan');

    mode = 503;
    final r503 = await api.submitAduan(
      namaPelapor: 'C',
      wilayah: 'Alor',
      lokasiPasar: 'Pasar',
      namaKomoditas: 'Beras',
      hargaDilaporkan: 15000,
    );
    expect(r503.outcome, 'queued');
    expect(api.pendingQueue.first.status, 'Gagal Dikirim');
    expect(api.isSyncingQueue, isFalse);

    // Clone 409 item gets fresh ID
    final oldId = r409.clientSubmissionId;
    await api.cloneQueuedItemWithNewId(oldId);
    expect(api.pendingQueue.any((e) => e.clientSubmissionId == oldId), isFalse);
    expect(api.pendingQueue.any((e) => e.status == 'Menunggu Pengiriman'), isTrue);
    await db.close();
  });

  test('7. Concurrent enqueue & cancel during active sync preserves new item and deletes cancelled', () async {
    final db = createDb();
    final gate = Completer<void>();
    final syncInFlight = Completer<void>();
    var firstSyncHit = false;
    var submitOneSeen = false;

    final api = ApiService(
      initialBaseUrl: 'https://test.local/api/v1',
      httpClient: MockClient((req) async {
        final body = req.body;
        if (body.contains('Pasar Satu')) {
          if (!submitOneSeen) {
            // Initial immediate attempt during submitAduan -> fail offline to queue it
            submitOneSeen = true;
            return http.Response('offline', 503);
          }
          if (!firstSyncHit) {
            firstSyncHit = true;
            if (!syncInFlight.isCompleted) syncInFlight.complete();
            await gate.future;
            return http.Response(
              jsonEncode({
                'tracking_token': 'a' * 48,
                'data': {
                  'kode_tiket': '#NC-0100',
                  'status_verifikasi': 'Menunggu Verifikasi',
                  'has_foto': false,
                },
              }),
              201,
            );
          }
        }
        return http.Response('offline', 503);
      }),
      queueDb: db,
    );

    await api.submitAduan(
      namaPelapor: 'Satu',
      wilayah: 'Alor',
      lokasiPasar: 'Pasar Satu',
      namaKomoditas: 'Beras',
      hargaDilaporkan: 15000,
    );
    final firstId = api.pendingQueue.first.clientSubmissionId;

    final syncFuture = api.syncPendingAduans(forceManual: true);
    await syncInFlight.future.timeout(const Duration(seconds: 5));
    expect(api.isSyncingQueue, isTrue);

    // Cancel first item & add second item WHILE sync is in flight
    await api.cancelQueuedAduan(firstId);
    await api.submitAduan(
      namaPelapor: 'Dua',
      wilayah: 'Alor',
      lokasiPasar: 'Pasar Dua',
      namaKomoditas: 'Gula',
      hargaDilaporkan: 19000,
    );

    gate.complete();
    await syncFuture;

    expect(api.isSyncingQueue, isFalse);
    expect(api.pendingQueue.any((e) => e.clientSubmissionId == firstId), isFalse);
    expect(api.pendingQueue.any((e) => e.payload['lokasi_pasar'] == 'Pasar Dua'), isTrue);
    await db.close();
  });
}
