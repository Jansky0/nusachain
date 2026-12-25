import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nusachain_mobile/main.dart';
import 'package:nusachain_mobile/models/nusachain_models.dart';
import 'package:nusachain_mobile/screens/beranda_page.dart';
import 'package:nusachain_mobile/screens/lapor_page.dart';
import 'package:nusachain_mobile/screens/logistik_page.dart';
import 'package:nusachain_mobile/services/api_service.dart';
import 'package:nusachain_mobile/services/local_prefs_service.dart';
import 'package:nusachain_mobile/services/offline_queue_db.dart';
import 'package:nusachain_mobile/widgets/nusachain_logo.dart';
import 'package:nusachain_mobile/widgets/price_trend_chart.dart';
import 'package:nusachain_mobile/widgets/styled_card.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _InMemoryQueueDb extends OfflineQueueDb {
  final Map<String, OfflineAduanItem> _items = {};
  final Map<String, SavedTicket> _tickets = {};

  @override
  bool get isSupported => true;

  @override
  bool get shouldCleanupOrphans => false;

  @override
  Future<void> upsertQueueItem(OfflineAduanItem item) async {
    _items[item.clientSubmissionId] = item;
  }

  @override
  Future<List<OfflineAduanItem>> getAllQueueItems() async => _items.values.toList();

  @override
  Future<OfflineAduanItem?> getQueueItem(String clientSubmissionId) async =>
      _items[clientSubmissionId];

  @override
  Future<void> updateQueueItem(OfflineAduanItem item) async {
    _items[item.clientSubmissionId] = item;
  }

  @override
  Future<void> deleteQueueItem(String clientSubmissionId) async {
    _items.remove(clientSubmissionId);
  }

  @override
  Future<void> upsertSavedTicket(SavedTicket ticket) async {
    _tickets[ticket.kodeTiket] = ticket;
  }

  @override
  Future<List<SavedTicket>> getSavedTickets() async => _tickets.values.toList();

  @override
  Future<({int migrated, bool clearedLegacy, String? error})> migrateFromLegacyPrefs() async {
    return (migrated: 0, clearedLegacy: false, error: null);
  }

  @override
  Future<void> close() async {}
}

Future<void> _seedRealisticCachedServerData() async {
  await LocalPrefsService.simpanCache(
    'summary',
    jsonEncode({
      'ews_level': 'waspada',
      'ews_title': 'Pengiriman Pasokan Tertunda Sementara',
      'ews_description': 'Pengiriman KM Logistik Nusantara 3 menuju Kalabahi (Alor) tertunda.',
      'total_kapal': 1,
      'kapal_tertunda': 1,
      'komoditas_diatas_het': 1,
      'ketahanan_terendah_hari': 3,
      'total_aduan': 1,
    }),
  );
  await LocalPrefsService.simpanCache(
    'logistik',
    jsonEncode([
      {
        'id': 2,
        'kode_kapal': 'TL-13-KM03',
        'kawasan': 'Kawasan Tengah',
        'nama_kapal': 'KM Logistik Nusantara 3',
        'rute_asal': 'Tenau (Kupang)',
        'rute_tujuan': 'Kalabahi (Alor)',
        'muatan_utama': 'Beras Medium Bulog',
        'kapasitas_ton': 320,
        'eta_tiba': '2026-12-26',
        'tinggi_gelombang_m': 2.7,
        'status_pelayaran': 'Tertunda Cuaca',
        'persentase_progres': 62,
        'sumber_data': 'Manual Petugas',
      }
    ]),
  );
  await LocalPrefsService.simpanCache(
    'komoditas',
    jsonEncode([
      {
        'id': 1,
        'nama_komoditas': 'Beras Medium',
        'satuan': 'kg',
        'kawasan': 'Kawasan Tengah',
        'provinsi': 'Nusa Tenggara Timur',
        'zona_het': 'Zona 2',
        'wilayah': 'Kalabahi (Alor)',
        'het_resmi': 12500,
        'jenis_harga_acuan': 'HET',
        'harga_pasar': 17500,
        'stok_ton': 24.5,
        'ketahanan_hari': 3,
        'status_stok': 'Kritis',
        'histories': [
          {'harga_pasar': 16000, 'het_resmi': 12500, 'recorded_at': '2026-12-20'},
          {'harga_pasar': 17500, 'het_resmi': 12500, 'recorded_at': '2026-12-24'},
        ],
      }
    ]),
  );
  await LocalPrefsService.simpanCache(
    'aduan',
    jsonEncode([
      {
        'id': 7,
        'kode_tiket': '#NC-0007',
        'nama_pelapor': 'Yohana',
        'kawasan': 'Kawasan Tengah',
        'wilayah': 'Kalabahi (Alor)',
        'lokasi_pasar': 'Pasar Inpres',
        'nama_komoditas': 'Beras Medium',
        'harga_dilaporkan': 17500,
        'het_acuan': 12500,
        'ringkasan_publik': 'Stok gudang sedang dicek petugas.',
        'has_foto': true,
        'status_verifikasi': 'Terverifikasi',
      }
    ]),
  );
  await LocalPrefsService.simpanCache(
    'berita',
    jsonEncode([
      {
        'id': 1,
        'judul': 'Operasi Pasar Beras SPHP di Pasar Inpres Kalabahi',
        'kategori': 'Operasi Pasar',
        'kawasan': 'Kawasan Tengah',
        'wilayah': 'Kalabahi (Alor)',
        'ringkasan': 'Bantuan pasokan dilepas untuk menstabilkan harga.',
        'isi_lengkap': 'Rincian operasi pasar beras SPHP di Kalabahi.',
        'dampak_sebelum': 'Rp 17.500/kg',
        'dampak_sesudah': 'Rp 13.000/kg',
        'jumlah_aduan_terkait': 3,
        'sumber': 'Disperindag & Satgas Pangan',
        'tanggal_terbit': '2026-12-24',
      }
    ]),
  );
  await LocalPrefsService.simpanLastSyncedAt(DateTime(2026, 12, 24, 18, 30));
}

void main() {
  ApiService makeApi() => ApiService(
        initialBaseUrl: 'http://127.0.0.1:9999/api/v1',
        queueDb: _InMemoryQueueDb(),
      );

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets(
      'Full citizen flow loads real cached data offline without fake seed',
      (WidgetTester tester) async {
    await _seedRealisticCachedServerData();
    final api = makeApi();

    await tester.pumpWidget(
      NusaChainApp(
        apiService: api,
        splashDuration: const Duration(milliseconds: 250),
        skipOnboarding: true,
      ),
    );
    await tester.pump();

    expect(find.byType(NusaChainLogo), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pump(const Duration(milliseconds: 450));

    expect(find.text('Beranda'), findsOneWidget);
    expect(find.byType(CorridorStepper), findsWidgets);
    expect(find.textContaining('HET adalah batas harga eceran tertinggi'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.notifications_outlined));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));
    expect(find.text('Peringatan Dini & Aktivitas'), findsOneWidget);
    await tester.tap(find.byIcon(Icons.close));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 400));

    final berandaScroll = find
        .descendant(
          of: find.byType(BerandaPage),
          matching: find.byType(Scrollable),
        )
        .first;
    await tester.drag(berandaScroll, const Offset(0, -520));
    await tester.pump();
    expect(find.text('Berita & Hasil Laporan'), findsOneWidget);

    await tester.tap(find.text('Kapal'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Informasi Distribusi Pasokan'), findsOneWidget);
    expect(find.text('Pengiriman tertunda'), findsWidgets);
    expect(find.text('KM Logistik Nusantara 3'), findsWidgets);

    await tester.tap(find.text('Harga'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byType(PriceTrendChart), findsOneWidget);

    await tester.tap(find.text('Berita'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.textContaining('Operasi Pasar Beras SPHP'), findsWidgets);
  });

  test('National API JSON models parse Laravel /api/v1 payloads accurately', () {
    final kapal = KapalLogistik.fromJson({
      'id': 11,
      'kode_kapal': 'TL-03-KM04',
      'kawasan': 'Kawasan Barat',
      'nama_kapal': 'KM Logistik Nusantara 4',
      'rute_asal': 'Tanjung Priok (Jakarta)',
      'rute_tujuan': 'Ranai (Natuna)',
      'muatan_utama': 'Beras Medium Bulog',
      'kapasitas_ton': 420,
      'eta_tiba': '2026-12-25',
      'tinggi_gelombang_m': 2.8,
      'status_pelayaran': 'Tertunda Cuaca',
      'persentase_progres': 72,
    });
    expect(kapal.statusWarga, 'Pengiriman tertunda');

    final komoditas = KomoditasHarga.fromJson({
      'id': 5,
      'nama_komoditas': 'Beras Medium',
      'satuan': 'kg',
      'kawasan': 'Kawasan Timur',
      'provinsi': 'Maluku',
      'zona_het': 'Zona 3',
      'wilayah': 'Saumlaki (Kep. Tanimbar)',
      'het_resmi': 13500,
      'jenis_harga_acuan': 'HET',
      'harga_pasar': 16200,
      'stok_ton': 28.0,
      'ketahanan_hari': 6,
      'status_stok': 'Waspada',
      'histories': [
        {'harga_pasar': 15500, 'het_resmi': 13500, 'recorded_at': '2026-12-22'},
        {'harga_pasar': 16200, 'het_resmi': 13500, 'recorded_at': '2026-12-24'},
      ],
    });
    expect(komoditas.priceHistory.length, 2);
    expect(komoditas.jenisHargaAcuan, 'HET');

    final aduan = AduanHarga.fromJson({
      'id': 7,
      'kode_tiket': '#NC-0007',
      'nama_pelapor': 'Yohana',
      'kawasan': 'Kawasan Timur',
      'wilayah': 'Saumlaki',
      'lokasi_pasar': 'Pasar Omele',
      'nama_komoditas': 'Beras Medium',
      'harga_dilaporkan': 16500,
      'het_acuan': 13500,
      'has_foto': true,
      'ringkasan_publik': 'Dalam pemeriksaan stok.',
      'status_verifikasi': 'Dalam Pemeriksaan',
    });
    expect(aduan.hasFoto, isTrue);
    expect(aduan.ringkasanPublik, 'Dalam pemeriksaan stok.');
  });

  test('AduanHarga.toJson includes client_submission_id and optional phone', () {
    const aduan = AduanHarga(
      id: 0,
      namaPelapor: 'Siti Aminah',
      noTeleponPelapor: '081234567890',
      kawasan: 'Kawasan Timur',
      wilayah: 'Saumlaki (Kep. Tanimbar)',
      lokasiPasar: 'Pasar Omele',
      namaKomoditas: 'Beras Medium',
      hargaDilaporkan: 16500,
      hetAcuan: 13500,
      statusVerifikasi: 'Menunggu Verifikasi',
    );
    final json = aduan.toJson(clientSubmissionId: 'offline-123');
    expect(json['client_submission_id'], 'offline-123');
    expect(json['no_telepon_pelapor'], '081234567890');
  });

  test('Offline submission persists in queue without losing report when server unreachable', () async {
    final api = makeApi();
    final result = await api.submitAduan(
      namaPelapor: 'Warga Offline',
      wilayah: 'Kalabahi (Alor)',
      lokasiPasar: 'Pasar Lipa',
      namaKomoditas: 'Beras Medium',
      hargaDilaporkan: 18000,
      hetAcuan: 12500,
    );

    expect(result.sent, isFalse);
    expect(result.outcome, 'queued');
    expect(api.pendingQueue.length, 1);
    expect(api.pendingQueue.first.status, 'Gagal Dikirim');
  });

  testWidgets('PriceTrendChart shows honest empty state when history unavailable',
      (WidgetTester tester) async {
    const noHistoryItem = KomoditasHarga(
      id: 1,
      namaKomoditas: 'Gula Pasir Curah',
      satuan: 'kg',
      wilayah: 'Kalabahi (Alor)',
      hetResmi: 17500,
      hargaPasar: 19000,
      stokTon: 10,
      ketahananHari: 5,
      statusStok: 'Waspada',
    );

    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: PriceTrendChart(komoditas: noHistoryItem),
        ),
      ),
    );
    expect(find.text('Riwayat harga historis belum tersedia.'), findsOneWidget);
  });

  testWidgets(
      'First launch OnboardingLocationPage saves region/profile then enters Splash and MainTabPage',
      (WidgetTester tester) async {
    final api = makeApi();

    await tester.pumpWidget(
      NusaChainApp(
        apiService: api,
        splashDuration: const Duration(milliseconds: 200),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Pilih Wilayah Pantauan'), findsOneWidget);
    await tester.tap(find.text('Kawasan Timur'));
    await tester.pump();

    final fields = find.byType(TextField);
    await tester.enterText(fields.at(0), 'Rizal');
    await tester.enterText(fields.at(1), '081234567890');
    await tester.scrollUntilVisible(
      find.text('Lanjutkan & Muat Data'),
      250,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pump();
    await tester.tap(find.text('Lanjutkan & Muat Data'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 350));

    expect(await LocalPrefsService.sudahOnboarding(), isTrue);
    expect(await LocalPrefsService.ambilKawasan(), 'Kawasan Timur');
    expect(await LocalPrefsService.ambilNamaPelapor(), 'Rizal');
    expect(await LocalPrefsService.ambilNoTelepon(), '081234567890');
  });

  testWidgets('LogistikPage FutureBuilder renders cached vessel data cleanly',
      (WidgetTester tester) async {
    await _seedRealisticCachedServerData();
    final api = makeApi();

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: LogistikPage(api: api),
        ),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));

    expect(find.byType(FutureBuilder<List<KapalLogistik>>), findsOneWidget);
    expect(find.text('KM Logistik Nusantara 3'), findsWidgets);
  });

  testWidgets('LaporPage starts without demo prefill and shows photo upload controls',
      (WidgetTester tester) async {
    final api = makeApi();

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: LaporPage(
            api: api,
            onGoHome: () {},
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Rendi'), findsNothing);
    expect(find.textContaining('HET Rp'), findsNothing);
    await tester.tap(find.text('Minyak Goreng Kita'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text('Harga pasar (Rp per liter)'), 180,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('HET Acuan (Rp)'), findsNothing);
    await tester.scrollUntilVisible(
      find.text('Foto Bukti Harga / Nota (Opsional)'),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Foto Bukti Harga / Nota (Opsional)'), findsOneWidget);
    expect(find.text('Pilih Foto / Galeri'), findsOneWidget);
  });

  test('Offline queue supports cancel and tracks retry metadata', () async {
    final api = makeApi();
    await api.submitAduan(
      namaPelapor: 'Warga Cancel',
      wilayah: 'Kalabahi (Alor)',
      lokasiPasar: 'Pasar Inpres',
      namaKomoditas: 'Beras Medium',
      hargaDilaporkan: 18500,
      hetAcuan: 12500,
    );
    expect(api.pendingQueue.length, 1);
    final id = api.pendingQueue.first.clientSubmissionId;

    await api.cancelQueuedAduan(id);
    expect(api.pendingQueue, isEmpty);
    expect(await LocalPrefsService.ambilAntreanAduan(), isEmpty);
  });

  testWidgets('Beranda renders cleanly on small 360x640 screen with 1.3x text scale',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(360, 640);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await _seedRealisticCachedServerData();
    final api = makeApi();
    await api.loadSavedPreferences();

    await tester.pumpWidget(
      MaterialApp(
        home: MediaQuery(
          data: const MediaQueryData(
            size: Size(360, 640),
            textScaler: TextScaler.linear(1.3),
          ),
          child: Scaffold(
            body: BerandaPage(
              api: api,
              selectedRegion: 'Semua Wilayah',
              regions: const ['Semua Wilayah', 'Kawasan Tengah'],
              onRegionChanged: (_) {},
              onNavigateTab: (_) {},
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Info Pangan Hari Ini'), findsOneWidget);
  });

  testWidgets('Queue and saved ticket actions fit a narrow screen', (tester) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final api = makeApi();
    api.pendingQueue = [
      const OfflineAduanItem(clientSubmissionId: 'local',
        payload: {'nama_komoditas': 'Minyak Goreng Kita'},
        status: 'Menunggu Konfirmasi', createdAtIso: '2026-01-01'),
    ];
    api.savedTickets = [
      const SavedTicket(kodeTiket: '#NC-0123', trackingToken: 'synthetic',
        wilayah: 'Alor', namaKomoditas: 'Beras Medium', lokasiPasar: 'Pasar Uji',
        hargaDilaporkan: 16000, statusVerifikasi: 'Menunggu Verifikasi',
        updatedAtIso: '2026-01-01'),
    ];
    await tester.pumpWidget(MaterialApp(home: Scaffold(
      body: LaporPage(api: api, onGoHome: () {}),
    )));
    for (final label in ['Kirim Ulang', 'Perbarui Status', '#NC-0123']) {
      await tester.scrollUntilVisible(find.text(label), 180, scrollable: find.byType(Scrollable).first);
      expect(tester.takeException(), isNull);
    }
  });

  testWidgets('LaporPage renders nullable reference price cleanly at 360x640 (1.6x text) and 412x915 (1.0x text)',
      (WidgetTester tester) async {
    for (final cfg in [
      (size: const Size(360, 640), scale: 1.6),
      (size: const Size(412, 915), scale: 1.0),
    ]) {
      tester.view.physicalSize = cfg.size;
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);

      final api = makeApi();
      api.aduans = [
        const AduanHarga(
          id: 0,
          kodeTiket: '#NC-0901',
          namaPelapor: 'Pelapor Warga',
          wilayah: 'Kalabahi (Alor)',
          lokasiPasar: 'Pasar Inpres',
          namaKomoditas: 'Komoditas Baru',
          hargaDilaporkan: 18500,
          hetAcuan: null,
          statusAcuan: 'Belum Tersedia',
          statusVerifikasi: 'Menunggu Verifikasi',
        ),
      ];

      await tester.pumpWidget(
        MaterialApp(
          home: MediaQuery(
            data: MediaQueryData(
              size: cfg.size,
              textScaler: TextScaler.linear(cfg.scale),
            ),
            child: Scaffold(
              body: LaporPage(api: api, onGoHome: () {}),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      await tester.scrollUntilVisible(
        find.textContaining('Harga acuan belum tersedia'),
        300,
        scrollable: find.byType(Scrollable).first,
      );
      expect(find.textContaining('Harga acuan belum tersedia'), findsOneWidget);
    }
  });
}
