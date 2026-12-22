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
    final radius = size * 0.28;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [AppTheme.primaryLight, AppTheme.primaryDark],
        ),
        borderRadius: BorderRadius.circular(radius),
        boxShadow: showShadow
            ? [
                BoxShadow(
                  color: AppTheme.primary.withValues(alpha: 0.28),
                  blurRadius: size * 0.28,
                  offset: Offset(0, size * 0.1),
                ),
              ]
            : null,
      ),
      child: CustomPaint(
        painter: _NusaChainMarkPainter(),
      ),
    );
  }
}

class _NusaChainMarkPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    // Subtle outer compass ring
    final ringPaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.28)
      ..style = PaintingStyle.stroke
      ..strokeWidth = w * 0.05;
    canvas.drawCircle(Offset(w * 0.5, h * 0.45), w * 0.29, ringPaint);

    // Compass diamond needle (top-right / bottom-left)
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

    // Center hub dot
    canvas.drawCircle(
      Offset(w * 0.5, h * 0.45),
      w * 0.055,
      Paint()..color = AppTheme.primaryDark,
    );

    // Clean maritime wave arc at bottom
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
