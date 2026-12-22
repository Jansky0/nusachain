import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class StyledCard extends StatelessWidget {
  final Widget child;
  final Color? borderColor;
  final EdgeInsetsGeometry? padding;
  final VoidCallback? onTap;

  const StyledCard({
    super.key,
    required this.child,
    this.borderColor,
    this.padding,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final Widget body =
        padding != null ? Padding(padding: padding!, child: child) : child;

    return Container(
      decoration: BoxDecoration(
        color: AppTheme.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: borderColor ?? AppTheme.border),
        boxShadow: AppTheme.cardShadow,
      ),
      clipBehavior: Clip.antiAlias,
      child: onTap != null
          ? Material(
              color: Colors.transparent,
              child: InkWell(onTap: onTap, child: body),
            )
          : body,
    );
  }
}

class DashedDivider extends StatelessWidget {
  final Color color;
  final double height;

  const DashedDivider({
    super.key,
    this.color = AppTheme.border,
    this.height = 1,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      height: height,
      child: CustomPaint(
        painter: _DashedLinePainter(color: color, strokeWidth: height),
      ),
    );
  }
}

class _DashedLinePainter extends CustomPainter {
  final Color color;
  final double strokeWidth;

  _DashedLinePainter({required this.color, required this.strokeWidth});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = strokeWidth;
    const dashWidth = 5.0;
    const dashSpace = 4.0;
    var startX = 0.0;
    final y = size.height / 2;
    while (startX < size.width) {
      final endX = (startX + dashWidth).clamp(0.0, size.width);
      canvas.drawLine(Offset(startX, y), Offset(endX, y), paint);
      startX += dashWidth + dashSpace;
    }
  }

  @override
  bool shouldRepaint(covariant _DashedLinePainter oldDelegate) {
    return oldDelegate.color != color || oldDelegate.strokeWidth != strokeWidth;
  }
}

class CorridorStepper extends StatelessWidget {
  final String origin;
  final String destination;
  final int progress;
  final String status;

  const CorridorStepper({
    super.key,
    required this.origin,
    required this.destination,
    required this.progress,
    required this.status,
  });

  @override
  Widget build(BuildContext context) {
    final Color activeColor = status == 'Tertunda Cuaca'
        ? AppTheme.danger
        : (status == 'Bersandar' ? AppTheme.success : AppTheme.primary);
    final Color activeSoft = status == 'Tertunda Cuaca'
        ? AppTheme.dangerSoft
        : (status == 'Bersandar' ? AppTheme.successSoft : AppTheme.primarySoft);

    return Column(
      children: [
        Row(
          children: [
            Container(
              width: 10,
              height: 10,
              decoration: BoxDecoration(
                color: activeColor,
                shape: BoxShape.circle,
                border: Border.all(color: Colors.white, width: 2),
                boxShadow: [
                  BoxShadow(color: activeColor.withValues(alpha: 0.3), blurRadius: 4),
                ],
              ),
            ),
            Expanded(
              child: Container(
                height: 2.5,
                color: activeColor.withValues(alpha: 0.35),
              ),
            ),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
              decoration: BoxDecoration(
                color: activeSoft,
                borderRadius: BorderRadius.circular(20),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.directions_boat, size: 13, color: activeColor),
                  const SizedBox(width: 4),
                  Text(
                    '$progress%',
                    style: TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w800,
                      color: activeColor,
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: Container(
                height: 2.5,
                color: progress >= 100
                    ? activeColor.withValues(alpha: 0.35)
                    : AppTheme.border,
              ),
            ),
            Container(
              width: 10,
              height: 10,
              decoration: BoxDecoration(
                color: progress >= 100 ? activeColor : AppTheme.surface,
                shape: BoxShape.circle,
                border: Border.all(color: activeColor, width: 2),
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Flexible(
              child: Text(
                origin,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 11.5,
                  fontWeight: FontWeight.w600,
                  color: AppTheme.textSecondary,
                ),
              ),
            ),
            const SizedBox(width: 12),
            Flexible(
              child: Text(
                destination,
                maxLines: 1,
                textAlign: TextAlign.end,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                  color: activeColor,
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
