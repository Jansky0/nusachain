import 'dart:math' as math;
import 'dart:ui' as ui;
import 'package:flutter/material.dart';
import '../models/nusachain_models.dart';
import '../theme/app_theme.dart';

class PriceTrendChart extends StatelessWidget {
  final KomoditasHarga komoditas;

  const PriceTrendChart({super.key, required this.komoditas});

  @override
  Widget build(BuildContext context) {
    final history = komoditas.priceHistory;
    final hasRealHistory = history.length >= 2;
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
                      'Riwayat Harga · ${komoditas.namaKomoditas}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w700,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                    Text(
                      '${komoditas.wilayah} · Acuan ${komoditas.jenisHargaAcuan}',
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
                      ? '+${komoditas.persenDisparitas}% vs ${komoditas.jenisHargaAcuan}'
                      : 'Sesuai ${komoditas.jenisHargaAcuan}',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: isOver ? AppTheme.danger : AppTheme.success,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (!hasRealHistory)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 20),
              decoration: BoxDecoration(
                color: AppTheme.background,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AppTheme.border),
              ),
              child: const Column(
                children: [
                  Icon(Icons.timeline_outlined, color: AppTheme.textSecondary, size: 26),
                  SizedBox(height: 6),
                  Text(
                    'Riwayat harga historis belum tersedia.',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: AppTheme.textPrimary,
                    ),
                  ),
                  SizedBox(height: 2),
                  Text(
                    'Grafik hanya menampilkan data pencatatan harga aktual dari petugas.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 11.5, color: AppTheme.textSecondary),
                  ),
                ],
              ),
            )
          else ...[
            SizedBox(
              height: 120,
              width: double.infinity,
              child: CustomPaint(
                painter: _PriceTrendPainter(
                  series: history.map((e) => e.hargaPasar.toDouble()).toList(),
                  het: komoditas.hetResmi.toDouble(),
                  isOver: isOver,
                  acuanLabel: komoditas.jenisHargaAcuan,
                ),
              ),
            ),
            const SizedBox(height: 8),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  history.first.recordedAt,
                  style: const TextStyle(fontSize: 10.5, color: AppTheme.textSecondary),
                ),
                Text(
                  history.last.recordedAt,
                  style: const TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w600,
                    color: AppTheme.textPrimary,
                  ),
                ),
              ],
            ),
          ],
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
                label: '${komoditas.jenisHargaAcuan} (${formatRupiah(komoditas.hetResmi)})',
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

  const _LegendItem({
    required this.color,
    required this.label,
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
                fontWeight: FontWeight.w500,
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
  final String acuanLabel;

  _PriceTrendPainter({
    required this.series,
    required this.het,
    required this.isOver,
    required this.acuanLabel,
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

    final gridPaint = Paint()
      ..color = AppTheme.border
      ..strokeWidth = 1;
    for (var i = 0; i < 3; i++) {
      final y = 8 + (h - 16) * (i / 2);
      canvas.drawLine(Offset(0, y), Offset(w, y), gridPaint);
    }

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
      text: TextSpan(
        text: acuanLabel,
        style: const TextStyle(
          fontSize: 9.5,
          fontWeight: FontWeight.w600,
          color: AppTheme.primary,
        ),
      ),
      textDirection: ui.TextDirection.ltr,
    )..layout();
    hetLabel.paint(canvas, Offset(4, math.max(0, hetY - 13)));

    final lineColor = isOver ? AppTheme.danger : AppTheme.success;
    final points = <Offset>[];
    for (var i = 0; i < series.length; i++) {
      final x = (i / (series.length - 1)) * (w - 16) + 8;
      points.add(Offset(x, yFor(series[i])));
    }

    final linePath = Path()..moveTo(points.first.dx, points.first.dy);
    for (final pt in points.skip(1)) {
      linePath.lineTo(pt.dx, pt.dy);
    }
    canvas.drawPath(
      linePath,
      Paint()
        ..color = lineColor
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.4
        ..strokeCap = StrokeCap.round
        ..strokeJoin = StrokeJoin.round,
    );

    for (var i = 0; i < points.length; i++) {
      final pt = points[i];
      final isLast = i == points.length - 1;
      canvas.drawCircle(pt, isLast ? 4.2 : 2.8, Paint()..color = Colors.white);
      canvas.drawCircle(
        pt,
        isLast ? 4.2 : 2.8,
        Paint()
          ..color = lineColor
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.8,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _PriceTrendPainter oldDelegate) {
    return oldDelegate.het != het || oldDelegate.series != series;
  }
}
