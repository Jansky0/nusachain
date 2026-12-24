import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nusachain_mobile/main.dart';
import 'package:nusachain_mobile/models/nusachain_models.dart';
import 'package:nusachain_mobile/screens/beranda_page.dart';
import 'package:nusachain_mobile/screens/lapor_page.dart';
import 'package:nusachain_mobile/screens/logistik_page.dart';
import 'package:nusachain_mobile/services/api_service.dart';
import 'package:nusachain_mobile/services/local_prefs_service.dart';
import 'package:nusachain_mobile/widgets/nusachain_logo.dart';
import 'package:nusachain_mobile/widgets/price_trend_chart.dart';
import 'package:nusachain_mobile/widgets/styled_card.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });
  testWidgets(
      'Full NusaChain privacy-safe flow: Splash, Corridor Tracker, Chart, Berita, Notification, & Prefill Lapor',
      (WidgetTester tester) async {
    final api = ApiService(initialBaseUrl: 'http://127.0.0.1:9999/api/v1');

    await tester.pumpWidget(
      NusaChainApp(
        apiService: api,
        splashDuration: const Duration(milliseconds: 250),
        skipOnboarding: true,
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

  test('National API JSON models parse Laravel /api/v1 payloads accurately', () {
    final kapal = KapalLogistik.fromJson({
      'id': 11,
      'kode_kapal': 'TL-03-KM04',
      'kawasan': 'Kawasan Barat',
      'nama_kapal': 'KM Logistik Nusantara 4',
      'koridor_trayek': 'Trayek T-3 Kepri',
      'rute_asal': 'Tanjung Priok (Jakarta)',
      'rute_tujuan': 'Ranai (Natuna)',
      'lokasi_perairan': 'Laut Natuna Utara',
      'muatan_utama': 'Beras Medium Bulog',
      'kapasitas_ton': 420,
      'eta_tiba': '2026-12-25',
      'tinggi_gelombang_m': 2.8,
      'status_pelayaran': 'Tertunda Cuaca',
      'persentase_progres': 72,
      'catatan': 'Gelombang tinggi.',
    });
    expect(kapal.kawasan, 'Kawasan Barat');
    expect(kapal.koridorTrayek, 'Trayek T-3 Kepri');
    expect(kapal.lokasiPerairan, 'Laut Natuna Utara');

    final komoditas = KomoditasHarga.fromJson({
      'id': 5,
      'nama_komoditas': 'Beras Medium',
      'satuan': 'kg',
      'kawasan': 'Kawasan Timur',
      'provinsi': 'Maluku',
      'zona_het': 'Zona 3',
      'nama_gudang': 'Gudang Bulog Saumlaki',
      'wilayah': 'Saumlaki (Kep. Tanimbar)',
      'het_resmi': 13500,
      'harga_pasar': 16200,
      'stok_ton': 28.0,
      'ketahanan_hari': 6,
      'status_stok': 'Waspada',
    });
    expect(komoditas.kawasan, 'Kawasan Timur');
    expect(komoditas.provinsi, 'Maluku');
    expect(komoditas.zonaHet, 'Zona 3');
    expect(komoditas.namaGudang, 'Gudang Bulog Saumlaki');

    final aduanWithTicket = AduanHarga.fromJson({
      'id': 7,
      'kode_tiket': '#NC-2026-007',
      'nama_pelapor': 'Yohana',
      'kawasan': 'Kawasan Timur',
      'provinsi': 'Maluku',
      'wilayah': 'Saumlaki (Kep. Tanimbar)',
      'lokasi_pasar': 'Pasar Omele',
      'nama_komoditas': 'Beras Medium',
      'harga_dilaporkan': 16500,
      'het_acuan': 13500,
      'foto_url': 'http://127.0.0.1:8000/api/aduan/7/foto',
      'nama_foto': 'nota_beras.jpg',
      'status_verifikasi': 'Menunggu Verifikasi',
    });
    expect(aduanWithTicket.kodeTiket, '#NC-2026-007');
    expect(aduanWithTicket.kawasan, 'Kawasan Timur');
    expect(aduanWithTicket.fotoUrl, 'http://127.0.0.1:8000/api/aduan/7/foto');
    expect(aduanWithTicket.namaFoto, 'nota_beras.jpg');

    final aduanFallbackTicket = AduanHarga.fromJson({
      'id': 42,
      'nama_pelapor': 'Rendi',
      'wilayah': 'Kalabahi (Alor)',
      'lokasi_pasar': 'Pasar Inpres',
      'nama_komoditas': 'Beras Medium',
      'harga_dilaporkan': 17500,
      'het_acuan': 12500,
      'status_verifikasi': 'Terverifikasi',
    });
    expect(aduanFallbackTicket.kodeTiket, '#NC-42');
    expect(aduanFallbackTicket.kawasan, 'Kawasan Tengah');

    final beritaPelayaran = BeritaLaporan.fromJson({
      'id': 9,
      'judul': 'Info Pelayaran Natuna',
      'kategori': 'Info Pelayaran',
      'kawasan': 'Kawasan Barat',
      'wilayah': 'Ranai (Natuna)',
      'ringkasan': 'Kapal tunda sandar.',
      'isi_lengkap': 'Gelombang tinggi.',
      'dampak_sebelum': null,
      'dampak_sesudah': '',
      'jumlah_aduan_terkait': 0,
      'sumber': 'Koordinator Tol Laut',
      'tanggal_terbit': '2026-12-23',
    });
    expect(beritaPelayaran.kawasan, 'Kawasan Barat');
    expect(beritaPelayaran.dampakSebelum, isNull);
    expect(beritaPelayaran.dampakSesudah, isNull);
  });

  test('AduanHarga.toJson serializes payload cleanly for POST /api/v1/aduan', () {
    const aduan = AduanHarga(
      id: 0,
      namaPelapor: 'Siti Aminah',
      noTeleponPelapor: '081234567890',
      kawasan: 'Kawasan Timur',
      provinsi: 'Maluku',
      wilayah: 'Saumlaki (Kep. Tanimbar)',
      lokasiPasar: 'Pasar Omele',
      namaKomoditas: 'Beras Medium',
      hargaDilaporkan: 16500,
      hetAcuan: 13500,
      keterangan: 'Stok menipis',
      statusVerifikasi: 'Menunggu Verifikasi',
    );

    final json = aduan.toJson();
    expect(json['nama_pelapor'], 'Siti Aminah');
    expect(json['no_telepon_pelapor'], '081234567890');
    expect(json['kawasan'], 'Kawasan Timur');
    expect(json['provinsi'], 'Maluku');
    expect(json['wilayah'], 'Saumlaki (Kep. Tanimbar)');
    expect(json['lokasi_pasar'], 'Pasar Omele');
    expect(json['nama_komoditas'], 'Beras Medium');
    expect(json['harga_dilaporkan'], 16500);
    expect(json['het_acuan'], 13500);
    expect(json['keterangan'], 'Stok menipis');
    expect(json.containsKey('id'), isFalse);

    const aduanNoProv = AduanHarga(
      id: 0,
      namaPelapor: 'Budi',
      wilayah: 'Kalabahi (Alor)',
      lokasiPasar: 'Pasar Inpres',
      namaKomoditas: 'Gula Pasir',
      hargaDilaporkan: 19000,
      hetAcuan: 17500,
      statusVerifikasi: 'Menunggu Verifikasi',
    );
    expect(aduanNoProv.toJson().containsKey('provinsi'), isFalse);
    expect(aduanNoProv.toJson().containsKey('no_telepon_pelapor'), isFalse);
  });

  test('LocalPrefsService saves, reads, and clears preferences', () async {
    await LocalPrefsService.simpanBaseUrl('https://nusachain.sikc.my.id/api/v1');
    await LocalPrefsService.simpanKawasan('Kawasan Timur');
    await LocalPrefsService.simpanNamaPelapor('Andika');
    await LocalPrefsService.simpanNoTelepon('081299998888');
    await LocalPrefsService.setSudahOnboarding(true);

    expect(
      await LocalPrefsService.ambilBaseUrl(),
      'https://nusachain.sikc.my.id/api/v1',
    );
    expect(await LocalPrefsService.ambilKawasan(), 'Kawasan Timur');
    expect(await LocalPrefsService.ambilNamaPelapor(), 'Andika');
    expect(await LocalPrefsService.ambilNoTelepon(), '081299998888');
    expect(await LocalPrefsService.sudahOnboarding(), isTrue);

    await LocalPrefsService.hapusPreferensi();

    expect(await LocalPrefsService.ambilBaseUrl(), isNull);
    expect(await LocalPrefsService.ambilKawasan(), isNull);
    expect(await LocalPrefsService.ambilNamaPelapor(), isNull);
    expect(await LocalPrefsService.ambilNoTelepon(), isNull);
    expect(await LocalPrefsService.sudahOnboarding(), isFalse);
  });

  testWidgets(
      'First launch OnboardingLocationPage saves region/profile then enters Splash and MainTabPage',
      (WidgetTester tester) async {
    final api = ApiService(initialBaseUrl: 'http://127.0.0.1:9999/api/v1');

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

    expect(find.text('NusaChain'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pump(const Duration(milliseconds: 450));

    expect(find.text('Beranda'), findsOneWidget);
    expect(find.text('Kawasan Timur'), findsWidgets);
  });

  testWidgets('LogistikPage FutureBuilder renders vessel data cleanly',
      (WidgetTester tester) async {
    final api = ApiService(initialBaseUrl: 'http://127.0.0.1:9999/api/v1');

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

  testWidgets('LaporPage shows photo evidence upload controls',
      (WidgetTester tester) async {
    final api = ApiService(initialBaseUrl: 'http://127.0.0.1:9999/api/v1');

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

    await tester.scrollUntilVisible(
      find.text('Foto Bukti Harga / Nota (Opsional)'),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Foto Bukti Harga / Nota (Opsional)'), findsOneWidget);
    expect(find.text('Pilih Foto / Galeri'), findsOneWidget);
  });
}
