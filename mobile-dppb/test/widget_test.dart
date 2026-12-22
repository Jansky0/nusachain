import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nusachain_mobile/main.dart';
import 'package:nusachain_mobile/screens/beranda_page.dart';
import 'package:nusachain_mobile/services/api_service.dart';
import 'package:nusachain_mobile/widgets/nusachain_logo.dart';
import 'package:nusachain_mobile/widgets/price_trend_chart.dart';
import 'package:nusachain_mobile/widgets/styled_card.dart';

void main() {
  testWidgets(
      'Full NusaChain privacy-safe flow: Splash, Corridor Tracker, Chart, Berita, Notification, & Prefill Lapor',
      (WidgetTester tester) async {
    final api = ApiService(initialBaseUrl: 'http://127.0.0.1:9999/api/v1');

    await tester.pumpWidget(
      NusaChainApp(
        apiService: api,
        splashDuration: const Duration(milliseconds: 250),
      ),
    );
    await tester.pump();

    // 1. Splash screen
    expect(find.byType(NusaChainLogo), findsOneWidget);
    expect(find.text('NusaChain'), findsOneWidget);
    expect(find.textContaining('Pantau jadwal kapal Tol Laut'), findsOneWidget);

    await tester.pump(const Duration(milliseconds: 400));
    await tester.pump(const Duration(milliseconds: 450));

    // 2. Beranda + JAKI-style Layanan Warga + Privacy-safe Corridor Card (no map)
    expect(find.text('Beranda'), findsOneWidget);
    expect(find.text('Cek Kapal'), findsOneWidget);
    expect(find.text('Info Pangan'), findsOneWidget);
    expect(find.byType(CorridorStepper), findsWidgets);

    // 3. Notification Bell opens EWS sheet
    await tester.tap(find.byIcon(Icons.notifications_outlined));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Peringatan Dini & Aktivitas'), findsOneWidget);
    await tester.tap(find.byIcon(Icons.close));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    // Scroll to Berita carousel on Beranda
    final berandaScroll = find
        .descendant(
          of: find.byType(BerandaPage),
          matching: find.byType(Scrollable),
        )
        .first;
    await tester.drag(berandaScroll, const Offset(0, -520));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));
    expect(find.text('Berita & Hasil Laporan'), findsOneWidget);

    // 4. Kapal tab (Security banner + Corridor Boarding-Pass Cards)
    await tester.tap(find.text('Kapal'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Keamanan Pelayaran Aktif'), findsOneWidget);
    expect(find.text('KM Logistik Nusantara 3'), findsWidgets);

    // 5. Harga tab (Trend Chart + Cross-tab Report jump)
    await tester.tap(find.text('Harga'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byType(PriceTrendChart), findsOneWidget);

    await tester.ensureVisible(find.text('Laporkan Harga →').first);
    await tester.pump();
    await tester.tap(find.text('Laporkan Harga →').first);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('1. Pilih Komoditas'), findsOneWidget);

    // 6. Berita tab + Detail modal
    await tester.tap(find.text('Berita'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.textContaining('Operasi Pasar Beras SPHP'), findsWidgets);
    await tester.tap(find.text('Baca selengkapnya'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('DAMPAK TINDAK LANJUT'), findsOneWidget);
    await tester.tap(find.text('Tutup Berita'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
  });
}
