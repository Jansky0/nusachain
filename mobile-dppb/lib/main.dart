import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'screens/splash_screen.dart';
import 'services/api_service.dart';
import 'theme/app_theme.dart';

void main() {
  runApp(const NusaChainApp());
}

class NusaChainApp extends StatelessWidget {
  final ApiService? apiService;
  final Duration splashDuration;

  const NusaChainApp({
    super.key,
    this.apiService,
    this.splashDuration = const Duration(milliseconds: 2200),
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
      home: SplashScreen(
        apiService: apiService,
        splashDuration: splashDuration,
      ),
    );
  }
}
