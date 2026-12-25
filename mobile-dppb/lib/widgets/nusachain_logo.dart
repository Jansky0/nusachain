import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class NusaChainLogo extends StatelessWidget {
  final double size;
  final bool showShadow;

  const NusaChainLogo({
    super.key,
    this.size = 64,
    this.showShadow = true,
  });

  @override
  Widget build(BuildContext context) {
    final radius = size * 0.24;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: const Color(0xFF0F253D),
        borderRadius: BorderRadius.circular(radius),
        boxShadow: showShadow
            ? [
                BoxShadow(
                  color: AppTheme.primary.withValues(alpha: 0.26),
                  blurRadius: size * 0.26,
                  offset: Offset(0, size * 0.09),
                ),
              ]
            : null,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: Image.asset(
          'assets/images/nusachain_logo.png',
          width: size,
          height: size,
          fit: BoxFit.cover,
          filterQuality: FilterQuality.high,
          semanticLabel: 'Logo NusaChain',
          errorBuilder: (_, _, _) => const CustomPaint(
            painter: _NusaChainFallbackPainter(),
          ),
        ),
      ),
    );
  }
}

class _NusaChainFallbackPainter extends CustomPainter {
  const _NusaChainFallbackPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    final ringPaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.28)
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.05;
    canvas.drawCircle(Offset(w * 0.5, h * 0.45), w * 0.29, ringPaint);

    final needleTop = Path()
      ..moveTo(w * 0.5, h * 0.21)
      ..lineTo(w * 0.59, h * 0.45)
      ..lineTo(w * 0.41, h * 0.45)
      ..close();
    canvas.drawPath(needleTop, Paint()..color = Colors.white);

    final needleBottom = Path()
      ..moveTo(w * 0.5, h * 0.67)
      ..lineTo(w * 0.59, h * 0.45)
      ..lineTo(w * 0.41, h * 0.45)
      ..close();
    canvas.drawPath(
      needleBottom,
      Paint()..color = const Color(0xFFBAE6FD),
    );

    canvas.drawCircle(
      Offset(w * 0.5, h * 0.45),
      w * 0.055,
      Paint()..color = AppTheme.primaryDark,
    );

    final wavePaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.92)
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = w * 0.065;

    final wavePath = Path()
      ..moveTo(w * 0.22, h * 0.77)
      ..quadraticBezierTo(w * 0.36, h * 0.69, w * 0.50, h * 0.77)
      ..quadraticBezierTo(w * 0.64, h * 0.85, w * 0.78, h * 0.77);
    canvas.drawPath(wavePath, wavePaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
