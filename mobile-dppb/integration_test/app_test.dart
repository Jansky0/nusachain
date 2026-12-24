import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:nusachain_mobile/screens/lapor_page.dart';

import '../test/support/live_delivery.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets(
    'Offline photo survives restart, lost response and owner tracking',
    (tester) async {
      const base = String.fromEnvironment(
        'TEST_API_URL',
        defaultValue: 'http://10.0.2.2:8000/api/v1',
      );
      final api = await exerciseDelivery(base);
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: LaporPage(api: api, onGoHome: () {}),
          ),
        ),
      );
      await tester.pumpAndSettle();
      final code = find.text(api.savedTickets.single.kodeTiket);
      await tester.scrollUntilVisible(
        code,
        280,
        scrollable: find.byType(Scrollable).first,
      );
      expect(code, findsOneWidget);
      expect(find.text('Tiket Saya (1)'), findsOneWidget);
    },
  );
}
