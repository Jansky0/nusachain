import 'dart:math' as math;
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import '../models/nusachain_models.dart';
import '../theme/app_theme.dart';

class PriceTrendChart extends StatelessWidget {
  final KomoditasHarga komoditas;

  const PriceTrendChart({super.key, required this.komoditas});

  List<double> _buildSeries() {
    final het = komoditas.hetResmi.toDouble();
    final current = komoditas.hargaPasar.toDouble();
    final diff = current - het;

    if (diff <= 500) {
      return [
        het + 100,
        het + 200,
        het + 150,
        het + 300,
        het + 250,
        current,
        current,
      ];
    }

    return [
      het + diff * 0.15,
      het + diff * 0.25,
      het + diff * 0.42,
      het + diff * 0.65,
      het + diff * 0.85,
      het + diff * 0.94,
      current,
    ];
  }

  @override
  Widget build(BuildContext context) {
    final series = _buildSeries();
    final isOver = komoditas.selisihHet > 0;

    return Container(
      decoration: AppTheme.elevatedCardDecoration,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Tren 7 Hari · ${komoditas.namaKomoditas}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                    Text(
                      komoditas.wilayah,
                      style: const TextStyle(fontSize: 11.5, color: AppTheme.textSecondary),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: isOver ? AppTheme.dangerSoft : AppTheme.successSoft,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  isOver
                      ? '+${komoditas.persenDisparitas}% vs HET'
                      : 'Stabil Sesuai HET',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: isOver ? AppTheme.danger : AppTheme.success,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          SizedBox(
            height: 120,
            width: double.infinity,
            child: CustomPaint(
              painter: _PriceTrendPainter(
                series: series,
                het: komoditas.hetResmi.toDouble(),
                isOver: isOver,
              ),
            ),
          ),
          const SizedBox(height: 8),
          const Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text('H-6', style: TextStyle(fontSize: 10.5, color: AppTheme.textSecondary)),
              Text('H-4', style: TextStyle(fontSize: 10.5, color: AppTheme.textSecondary)),
              Text('H-2', style: TextStyle(fontSize: 10.5, color: AppTheme.textSecondary)),
              Text(
                'Hari Ini',
                style: TextStyle(
                  fontSize: 10.5,
                  fontWeight: FontWeight.w700,
                  color: AppTheme.textPrimary,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              _LegendItem(
                color: isOver ? AppTheme.danger : AppTheme.success,
                label: 'Harga Pasar (${formatRupiah(komoditas.hargaPasar)})',
              ),
              const SizedBox(width: 14),
              _LegendItem(
                color: AppTheme.primary,
                label: 'HET (${formatRupiah(komoditas.hetResmi)})',
                dashed: true,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _LegendItem extends StatelessWidget {
  final Color color;
  final String label;
  final bool dashed;

  const _LegendItem({
    required this.color,
    required this.label,
    this.dashed = false,
  });

  @override
  Widget build(BuildContext context) {
    return Flexible(
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 14,
            height: 3,
            decoration: BoxDecoration(
              color: color,
              borderRadius: BorderRadius.circular(2),
            ),
          ),
          const SizedBox(width: 6),
          Flexible(
            child: Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: AppTheme.textSecondary,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _PriceTrendPainter extends CustomPainter {
  final List<double> series;
  final double het;
  final bool isOver;

  _PriceTrendPainter({
    required this.series,
    required this.het,
    required this.isOver,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    final allVals = [...series, het];
    final minVal = allVals.reduce(math.min) * 0.94;
    final maxVal = allVals.reduce(math.max) * 1.05;
    final range = math.max(maxVal - minVal, 100.0);

    double yFor(double val) {
      return h - (((val - minVal) / range) * (h - 16)) - 8;
    }

    // Horizontal grid lines
    final gridPaint = Paint()
      ..color = AppTheme.border
      ..strokeWidth = 1;
    for (var i = 0; i < 3; i++) {
      final y = 8 + (h - 16) * (i / 2);
      canvas.drawLine(Offset(0, y), Offset(w, y), gridPaint);
    }

    // HET dashed reference line
    final hetY = yFor(het);
    final hetPaint = Paint()
      ..color = AppTheme.primary
      ..strokeWidth = 1.6;
    var xCursor = 0.0;
    while (xCursor < w) {
      canvas.drawLine(
        Offset(xCursor, hetY),
        Offset(math.min(xCursor + 6, w), hetY),
        hetPaint,
      );
      xCursor += 10;
    }

    final hetLabel = TextPainter(
      text: const TextSpan(
        text: 'HET',
        style: TextStyle(
          fontSize: 9.5,
          fontWeight: FontWeight.w700,
          color: AppTheme.primary,
        ),
      ),
      textDirection: ui.TextDirection.ltr,
    )..layout();
    hetLabel.paint(canvas, Offset(4, math.max(0, hetY - 13)));

    // Price curve points
    final lineColor = isOver ? AppTheme.danger : AppTheme.success;
    final points = <Offset>[];
    for (var i = 0; i < series.length; i++) {
      final x = (i / (series.length - 1)) * (w - 16) + 8;
      points.add(Offset(x, yFor(series[i])));
    }

    // Soft area gradient under curve
    final areaPath = Path()..moveTo(points.first.dx, h);
    for (final pt in points) {
      areaPath.lineTo(pt.dx, pt.dy);
    }
    areaPath.lineTo(points.last.dx, h);
    areaPath.close();
    canvas.drawPath(
      areaPath,
      Paint()
        ..shader = ui.Gradient.linear(
          const Offset(0, 0),
          Offset(0, h),
          [lineColor.withValues(alpha: 0.22), lineColor.withValues(alpha: 0.0)],
        ),
    );

    // Line stroke
    final linePath = Path()..moveTo(points.first.dx, points.first.dy);
    for (final pt in points.skip(1)) {
      linePath.lineTo(pt.dx, pt.dy);
    }
    canvas.drawPath(
      linePath,
      Paint()
        ..color = lineColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.6
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );

    // Points
    for (var i = 0; i < points.length; i++) {
      final pt = points[i];
      final isLast = i == points.length - 1;
      canvas.drawCircle(pt, isLast ? 4.5 : 3, Paint()..color = Colors.white);
      canvas.drawCircle(
        pt,
        isLast ? 4.5 : 3,
        Paint()
          ..color = lineColor
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _PriceTrendPainter oldDelegate) {
    return oldDelegate.het != het || oldDelegate.series != series;
  }
}
