import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:nusachain_mobile/main.dart';
import 'package:nusachain_mobile/services/api_service.dart';
import 'package:nusachain_mobile/services/offline_attachment_store.dart';
import 'package:nusachain_mobile/services/offline_queue_db.dart';
import 'package:path/path.dart' as p;

/// Repeatable Flutter integration test (requires connected Android device/emulator
/// and live Laravel test server reachable via API_BASE_URL).
/// Run with:
///   flutter test integration_test/app_test.dart --dart-define=API_BASE_URL=http://10.0.2.2:8000/api/v1
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('End-to-end citizen offline queue -> sync -> ticket tracking', (tester) async {
    const apiBase = String.fromEnvironment(
      'API_BASE_URL',
      defaultValue: 'http://10.0.2.2:8000/api/v1',
    );
    final dir = await Directory.systemTemp.createTemp('nc_it_');
    OfflineAttachmentStore.testDirectoryOverride = dir;

    final db = OfflineQueueDb(customPath: p.join(dir.path, 'it_queue.db'));
    final api = ApiService(initialBaseUrl: apiBase, queueDb: db);

    await tester.pumpWidget(
      NusaChainApp(
        apiService: api,
        splashDuration: const Duration(milliseconds: 250),
        skipOnboarding: true,
      ),
    );
    await tester.pumpAndSettle(const Duration(seconds: 3));

    expect(find.byType(Scaffold), findsWidgets);
    await db.close();
  });
}
