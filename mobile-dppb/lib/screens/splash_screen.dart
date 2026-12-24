import 'dart:async';
import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../widgets/nusachain_logo.dart';
import 'main_tab_page.dart';

class SplashScreen extends StatefulWidget {
  final ApiService? apiService;
  final Duration splashDuration;
  final String? initialKawasan;

  const SplashScreen({
    super.key,
    this.apiService,
    this.splashDuration = const Duration(milliseconds: 2200),
    this.initialKawasan,
  });

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen>
    with TickerProviderStateMixin {
  late final ApiService _api;
  late final AnimationController _introController;
  late final AnimationController _radarController;
  late final Animation<double> _fadeAnimation;
  late final Animation<double> _scaleAnimation;
  bool _navigated = false;

  @override
  void initState() {
    super.initState();
    _api = widget.apiService ?? ApiService();

    _introController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 700),
    );
    _fadeAnimation = CurvedAnimation(
      parent: _introController,
      curve: Curves.easeOut,
    );
    _scaleAnimation = Tween<double>(begin: 0.88, end: 1.0).animate(
      CurvedAnimation(parent: _introController, curve: Curves.easeOutBack),
    );
    _introController.forward();

    _radarController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2000),
    )..repeat();

    _bootstrapAndProceed();
  }

  Future<void> _bootstrapAndProceed() async {
    final selectedRegion = widget.initialKawasan ?? 'Semua Wilayah';
    final kawasanQuery =
        selectedRegion == 'Semua Wilayah' ? '' : selectedRegion;
    await Future.wait([
      _api.refreshAll(kawasan: kawasanQuery),
      Future<void>.delayed(widget.splashDuration),
    ]);
    if (!mounted || _navigated) return;
    _navigated = true;

    Navigator.of(context).pushReplacement(
      PageRouteBuilder<void>(
        transitionDuration: const Duration(milliseconds: 350),
        pageBuilder: (_, _, _) => MainTabPage(
          apiService: _api,
          initialRegion: selectedRegion,
        ),
        transitionsBuilder: (_, animation, _, child) =>
            FadeTransition(opacity: animation, child: child),
      ),
    );
  }

  @override
  void dispose() {
    _introController.dispose();
    _radarController.dispose();
    if (widget.apiService == null && !_navigated) {
      _api.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        width: double.infinity,
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [
              Color(0xFFE0F2FE),
              Color(0xFFF8FAFC),
              Color(0xFFFFFFFF),
            ],
          ),
        ),
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 28, vertical: 24),
            child: Column(
              children: [
                const Spacer(),
                FadeTransition(
                  opacity: _fadeAnimation,
                  child: ScaleTransition(
                    scale: _scaleAnimation,
                    child: Column(
                      children: [
                        SizedBox(
                          width: 146,
                          height: 146,
                          child: Stack(
                            alignment: Alignment.center,
                            children: [
                              AnimatedBuilder(
                                animation: _radarController,
                                builder: (context, _) {
                                  final t = _radarController.value;
                                  return Container(
                                    width: 100 + (44 * t),
                                    height: 100 + (44 * t),
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      border: Border.all(
                                        color: AppTheme.primary
                                            .withValues(alpha: (1 - t) * 0.35),
                                        width: 2,
                                      ),
                                    ),
                                  );
                                },
                              ),
                              const NusaChainLogo(size: 96),
                            ],
                          ),
                        ),
                        const SizedBox(height: 14),
                        const Text(
                          'NusaChain',
                          style: TextStyle(
                            fontSize: 31,
                            fontWeight: FontWeight.w800,
                            letterSpacing: -0.6,
                            color: AppTheme.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 5,
                          ),
                          decoration: BoxDecoration(
                            color: AppTheme.primarySoft,
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(
                              color: AppTheme.primary.withValues(alpha: 0.2),
                            ),
                          ),
                          child: const Text(
                            'LOGISTIK MARITIM & TRANSPARANSI HARGA 3T',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w700,
                              letterSpacing: 0.6,
                              color: AppTheme.primary,
                            ),
                          ),
                        ),
                        const SizedBox(height: 18),
                        const Text(
                          'Pantau jadwal kapal Tol Laut, cek kewajaran harga pasar terhadap HET, dan laporkan lonjakan harga wilayah 3T secara transparan.',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 14,
                            height: 1.55,
                            color: AppTheme.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const Spacer(),
                SizedBox(
                  width: 220,
                  child: Column(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(8),
                        child: const LinearProgressIndicator(
                          minHeight: 5,
                          backgroundColor: AppTheme.primarySoft,
                          color: AppTheme.primary,
                        ),
                      ),
                      const SizedBox(height: 12),
                      const Text(
                        'Memuat data pelayaran & harga pasar...',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 12,
                          color: AppTheme.textSecondary,
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
