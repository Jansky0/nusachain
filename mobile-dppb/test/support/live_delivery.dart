import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/io_client.dart';
import 'package:nusachain_mobile/services/api_service.dart';
import 'package:nusachain_mobile/services/offline_attachment_store.dart';
import 'package:nusachain_mobile/services/offline_queue_db.dart';
import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';

// Drop a real server response, not a fabricated receipt.
class InterruptedNetwork extends http.BaseClient {
  InterruptedNetwork(this.inner);
  final http.Client inner;
  bool offline = true;
  bool lost = false;
  int? deliveryStatus;
  String? trackedCode;

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) async {
    if (offline) throw const SocketException('Offline');
    final response = await inner.send(request);
    if (request.method == 'POST' && !lost) {
      deliveryStatus = response.statusCode;
      await response.stream.drain<void>();
      lost = true;
      throw const SocketException('Response lost after commit');
    }
    if (request.url.path.endsWith('/aduan/track')) {
      final bytes = await response.stream.toBytes();
      trackedCode = jsonDecode(utf8.decode(bytes))['kode_tiket'] as String?;
      return http.StreamedResponse(Stream.value(bytes), response.statusCode);
    }
    return response;
  }
}

Future<ApiService> exerciseDelivery(
  String base, {
  DatabaseFactory? factory,
}) async {
  final uri = Uri.parse(base);
  if (!['127.0.0.1', '10.0.2.2'].contains(uri.host) || uri.path != '/api/v1') {
    throw StateError('Use a local Laravel test server with synthetic data');
  }
  final dir = await Directory.systemTemp.createTemp('nc_it_');
  OfflineAttachmentStore.testDirectoryOverride = Directory(
    p.join(dir.path, 'files'),
  );
  OfflineQueueDb open() => OfflineQueueDb(
    factory: factory,
    customPath: p.join(dir.path, 'queue.db'),
  );
  final transport = IOClient(HttpClient()..findProxy = (_) => 'DIRECT');
  final network = InterruptedNetwork(transport);
  var db = open();
  ApiService start() =>
      ApiService(initialBaseUrl: base, queueDb: db, httpClient: network);
  addTearDown(() async {
    transport.close();
    await db.close();
    OfflineAttachmentStore.testDirectoryOverride = null;
    await dir.delete(recursive: true);
  });
  final initial = start();
  final result = await initial.submitAduan(
    namaPelapor: 'Warga Uji',
    wilayah: 'Kalabahi (Alor)',
    lokasiPasar: 'Pasar Uji',
    namaKomoditas: 'Beras Medium',
    hargaDilaporkan: 17100,
    fotoNama: 'nota.png',
    fotoBytes: base64Decode(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
    ),
  );
  expect(result.outcome, 'queued');
  final file = File((await db.getAllQueueItems()).single.fotoPath!);
  expect(await file.exists(), isTrue);
  await db.close();
  db = open();
  network.offline = false;
  expect(await start().syncPendingAduans(forceManual: true), 0);
  expect(network.deliveryStatus, 201);
  expect(await file.exists(), isTrue);
  await db.close();
  db = open();
  final resumed = start();
  expect(await resumed.syncPendingAduans(forceManual: true), 1);
  expect(await db.getAllQueueItems(), isEmpty);
  expect(await file.exists(), isFalse);
  final ticket = (await db.getSavedTickets()).single;
  expect(ticket.hasFoto, isTrue);
  expect(ticket.clientSubmissionId, result.clientSubmissionId);
  await resumed.refreshSavedTickets();
  expect(network.trackedCode, ticket.kodeTiket);
  expect(resumed.savedTickets.single.kodeTiket, ticket.kodeTiket);
  return resumed;
}
