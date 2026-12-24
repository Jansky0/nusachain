import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../services/local_prefs_service.dart';
import '../theme/app_theme.dart';
import '../widgets/nusachain_logo.dart';
import '../widgets/styled_card.dart';
import 'splash_screen.dart';

class OnboardingLocationPage extends StatefulWidget {
  final ApiService? apiService;
  final Duration splashDuration;

  const OnboardingLocationPage({
    super.key,
    this.apiService,
    this.splashDuration = const Duration(milliseconds: 2200),
  });

  @override
  State<OnboardingLocationPage> createState() => _OnboardingLocationPageState();
}

class _OnboardingLocationPageState extends State<OnboardingLocationPage> {
  String _selectedKawasan = 'Kawasan Tengah';
  final _namaController = TextEditingController();
  final _teleponController = TextEditingController();
  bool _saving = false;

  static const List<({String value, String title, String subtitle, IconData icon})>
      _kawasanOptions = [
    (
      value: 'Kawasan Barat',
      title: 'Kawasan Barat',
      subtitle: 'Sumatera, Kep. Riau (Natuna) & sekitarnya',
      icon: Icons.explore_outlined,
    ),
    (
      value: 'Kawasan Tengah',
      title: 'Kawasan Tengah',
      subtitle: 'Kalimantan, Sulawesi, NTT (Alor, Rote) & sekitarnya',
      icon: Icons.location_on_outlined,
    ),
    (
      value: 'Kawasan Timur',
      title: 'Kawasan Timur',
      subtitle: 'Maluku (Tanimbar), Papua & wilayah 3T Timur',
      icon: Icons.sailing_outlined,
    ),
    (
      value: 'Semua Wilayah',
      title: 'Semua Wilayah',
      subtitle: 'Tampilkan seluruh koridor logistik nasional',
      icon: Icons.public_outlined,
    ),
  ];

  @override
  void dispose() {
    _namaController.dispose();
    _teleponController.dispose();
    super.dispose();
  }

  Future<void> _continue() async {
    if (_saving) return;
    setState(() => _saving = true);

    await LocalPrefsService.simpanKawasan(_selectedKawasan);
    final nama = _namaController.text.trim();
    if (nama.isNotEmpty) {
      await LocalPrefsService.simpanNamaPelapor(nama);
    }
    final telp = _teleponController.text.trim();
    if (telp.isNotEmpty) {
      await LocalPrefsService.simpanNoTelepon(telp);
    }
    await LocalPrefsService.setSudahOnboarding(true);

    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      PageRouteBuilder<void>(
        transitionDuration: const Duration(milliseconds: 300),
        pageBuilder: (_, _, _) => SplashScreen(
          apiService: widget.apiService,
          splashDuration: widget.splashDuration,
          initialKawasan: _selectedKawasan,
        ),
        transitionsBuilder: (_, animation, _, child) =>
            FadeTransition(opacity: animation, child: child),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppTheme.background,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 24, 20, 28),
          children: [
            const Row(
              children: [
                NusaChainLogo(size: 44, showShadow: false),
                SizedBox(width: 12),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'NusaChain',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                    Text(
                      'Pengaturan Awal Aplikasi',
                      style: TextStyle(
                        fontSize: 12,
                        color: AppTheme.textSecondary,
                      ),
                    ),
                  ],
                ),
              ],
            ),
            const SizedBox(height: 20),
            const Text(
              'Pilih Wilayah Pantauan',
              style: TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w800,
                color: AppTheme.textPrimary,
                letterSpacing: -0.3,
              ),
            ),
            const SizedBox(height: 6),
            const Text(
              'Pilih kawasan yang ingin langsung dimuat saat aplikasi dibuka. Kamu tetap bisa menggantinya kapan saja di Beranda.',
              style: TextStyle(
                fontSize: 13.5,
                height: 1.45,
                color: AppTheme.textSecondary,
              ),
            ),
            const SizedBox(height: 16),
            ..._kawasanOptions.map((opt) {
              final active = _selectedKawasan == opt.value;
              return Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Material(
                  color: active ? AppTheme.primarySoft : AppTheme.surface,
                  borderRadius: BorderRadius.circular(14),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(14),
                    onTap: () => setState(() => _selectedKawasan = opt.value),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 12,
                      ),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: active ? AppTheme.primary : AppTheme.border,
                          width: active ? 1.6 : 1,
                        ),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 40,
                            height: 40,
                            decoration: BoxDecoration(
                              color: active
                                  ? AppTheme.primary
                                  : AppTheme.background,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Icon(
                              opt.icon,
                              size: 20,
                              color: active
                                  ? Colors.white
                                  : AppTheme.textSecondary,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  opt.title,
                                  style: TextStyle(
                                    fontSize: 14.5,
                                    fontWeight: FontWeight.w700,
                                    color: active
                                        ? AppTheme.primaryDark
                                        : AppTheme.textPrimary,
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  opt.subtitle,
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: AppTheme.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Icon(
                            active
                                ? Icons.radio_button_checked
                                : Icons.radio_button_off,
                            color: active
                                ? AppTheme.primary
                                : AppTheme.textSecondary,
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            }),
            const SizedBox(height: 8),
            StyledCard(
              padding: const EdgeInsets.all(15),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Row(
                    children: [
                      Icon(
                        Icons.badge_outlined,
                        size: 18,
                        color: AppTheme.primary,
                      ),
                      SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'Identitas Pelapor (Template Laporan)',
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w700,
                            color: AppTheme.textPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    'Opsional. Akan terisi otomatis saat kamu mengirim aduan harga.',
                    style: TextStyle(
                      fontSize: 12,
                      color: AppTheme.textSecondary,
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _namaController,
                    textCapitalization: TextCapitalization.words,
                    decoration: const InputDecoration(
                      labelText: 'Nama Pelapor (Opsional)',
                      hintText: 'Contoh: Rendi Pratama',
                      prefixIcon: Icon(Icons.person_outline, size: 20),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _teleponController,
                    keyboardType: TextInputType.phone,
                    decoration: const InputDecoration(
                      labelText: 'Nomor HP / WhatsApp (Opsional)',
                      hintText: 'Contoh: 081234567890',
                      prefixIcon: Icon(Icons.phone_outlined, size: 20),
                      isDense: true,
                    ),
                  ),
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: AppTheme.primarySoft.withValues(alpha: 0.6),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(
                          Icons.lock_outline,
                          size: 15,
                          color: AppTheme.primaryDark,
                        ),
                        SizedBox(width: 7),
                        Expanded(
                          child: Text(
                            'Nomor HP hanya dilihat petugas Satgas Pangan jika perlu klarifikasi laporan.',
                            style: TextStyle(
                              fontSize: 11.5,
                              height: 1.35,
                              color: AppTheme.primaryDark,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: _saving ? null : _continue,
                style: FilledButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
                icon: const Icon(Icons.arrow_forward_rounded),
                label: const Text(
                  'Lanjutkan & Muat Data',
                  style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w700),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
