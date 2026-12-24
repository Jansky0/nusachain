import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import 'support/live_delivery.dart';

void main() {
  const base = String.fromEnvironment('TEST_API_URL');
  if (base.isEmpty) return;
  sqfliteFfiInit();
  test(
    'Recover a Flutter photo ticket after an interrupted Laravel response',
    () async {
      final api = await exerciseDelivery(base, factory: databaseFactoryFfi);
      const web = String.fromEnvironment('TEST_WEB_URL');
      if (web.isEmpty) return;
      expect(Uri.parse(web).host, '127.0.0.1');
      final officer = await Process.run(
        'node',
        ['../scripts/e2e_web_playwright.mjs'],
        environment: {
          'MOBILE_TICKET': api.savedTickets.single.kodeTiket,
          'API_URL': Uri.parse(base).origin,
          'WEB_URL': web,
        },
      );
      expect(officer.exitCode, 0, reason: officer.stderr.toString());
      await api.refreshSavedTickets();
      expect(api.savedTickets.single.statusVerifikasi, 'Selesai');
    },
    timeout: const Timeout(Duration(minutes: 2)),
  );
}
