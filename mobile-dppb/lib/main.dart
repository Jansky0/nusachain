import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'screens/onboarding_location_page.dart';
import 'screens/splash_screen.dart';
import 'services/api_service.dart';
import 'services/local_prefs_service.dart';
import 'theme/app_theme.dart';

void main() {
  runApp(const NusaChainApp());
}

class NusaChainApp extends StatelessWidget {
  final ApiService? apiService;
  final Duration splashDuration;
  final bool skipOnboarding;

  const NusaChainApp({
    super.key,
    this.apiService,
    this.splashDuration = const Duration(milliseconds: 2200),
    this.skipOnboarding = false,
  });

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'NusaChain Mobile',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      builder: (context, child) {
        if (!kIsWeb || child == null) {
          return child ?? const SizedBox.shrink();
        }
        return LayoutBuilder(
          builder: (context, constraints) {
            if (constraints.maxWidth <= 520) {
              return child;
            }
            return ColoredBox(
              color: const Color(0xFFE2E8F0),
              child: Center(
                child: Container(
                  constraints: const BoxConstraints(maxWidth: 430),
                  margin: const EdgeInsets.symmetric(vertical: 16),
                  decoration: BoxDecoration(
                    color: AppTheme.background,
                    borderRadius: BorderRadius.circular(24),
                    border: Border.all(color: const Color(0xFFCBD5E1)),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF0F172A).withValues(alpha: 0.14),
                        blurRadius: 32,
                        offset: const Offset(0, 12),
                      ),
                    ],
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: child,
                ),
              ),
            );
          },
        );
      },
      home: skipOnboarding
          ? SplashScreen(
              apiService: apiService,
              splashDuration: splashDuration,
            )
          : _StartupGate(
              apiService: apiService,
              splashDuration: splashDuration,
            ),
    );
  }
}

class _StartupGate extends StatefulWidget {
  final ApiService? apiService;
  final Duration splashDuration;

  const _StartupGate({
    this.apiService,
    required this.splashDuration,
  });

  @override
  State<_StartupGate> createState() => _StartupGateState();
}

class _StartupGateState extends State<_StartupGate> {
  late final Future<({bool done, String? kawasan})> _stateFuture;

  @override
  void initState() {
    super.initState();
    _stateFuture = _loadStartupState();
  }

  Future<({bool done, String? kawasan})> _loadStartupState() async {
    final done = await LocalPrefsService.sudahOnboarding();
    final kawasan = await LocalPrefsService.ambilKawasan();
    return (done: done, kawasan: kawasan);
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<({bool done, String? kawasan})>(
      future: _stateFuture,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const Scaffold(
            backgroundColor: AppTheme.background,
            body: Center(
              child: CircularProgressIndicator(),
            ),
          );
        }

        final data = snapshot.data ?? (done: false, kawasan: null);
        if (!data.done) {
          return OnboardingLocationPage(
            apiService: widget.apiService,
            splashDuration: widget.splashDuration,
          );
        }

        return SplashScreen(
          apiService: widget.apiService,
          splashDuration: widget.splashDuration,
          initialKawasan: data.kawasan,
        );
      },
    );
  }
}
