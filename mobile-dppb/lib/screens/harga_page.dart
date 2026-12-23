import 'package:flutter/material.dart';
import '../models/nusachain_models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../widgets/price_trend_chart.dart';
import '../widgets/styled_card.dart';

class HargaPage extends StatefulWidget {
  final ApiService api;
  final String selectedRegion;
  final void Function({
    required String komoditas,
    required String wilayah,
    required int het,
  }) onReportPrice;

  const HargaPage({
    super.key,
    required this.api,
    this.selectedRegion = 'Semua Wilayah',
    required this.onReportPrice,
  });

  @override
  State<HargaPage> createState() => _HargaPageState();
}

class _HargaPageState extends State<HargaPage> {
  String _search = '';
  String _statusFilter = 'Semua';
  int _selectedChartIndex = 0;

  @override
  Widget build(BuildContext context) {
    final statuses = ['Semua', 'Kritis', 'Waspada', 'Aman'];
    final allItems = widget.api.komoditas.where((item) {
      if (widget.selectedRegion == 'Semua Wilayah') return true;
      return item.kawasan == widget.selectedRegion;
    }).toList();
    final filtered = allItems.where((item) {
      final matchesStatus = _statusFilter == 'Semua' || item.statusStok == _statusFilter;
      final q = _search.trim().toLowerCase();
      final matchesSearch = q.isEmpty ||
          item.namaKomoditas.toLowerCase().contains(q) ||
          item.wilayah.toLowerCase().contains(q) ||
          (item.provinsi ?? '').toLowerCase().contains(q) ||
          (item.zonaHet ?? '').toLowerCase().contains(q);
      return matchesStatus && matchesSearch;
    }).toList();

    final chartItems = allItems.take(3).toList();
    final safeChartIndex =
        chartItems.isEmpty ? 0 : _selectedChartIndex.clamp(0, chartItems.length - 1);

    return Column(
      children: [
        Container(
          color: AppTheme.surface,
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
          child: Column(
            children: [
              TextField(
                decoration: const InputDecoration(
                  hintText: 'Cari komoditas atau wilayah...',
                  prefixIcon: Icon(Icons.search),
                  isDense: true,
                ),
                onChanged: (value) => setState(() => _search = value),
              ),
              const SizedBox(height: 10),
              SizedBox(
                height: 34,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: statuses.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 8),
                  itemBuilder: (context, index) {
                    final s = statuses[index];
                    final active = _statusFilter == s;
                    return ChoiceChip(
                      label: Text(s),
                      selected: active,
                      onSelected: (_) => setState(() => _statusFilter = s),
                      selectedColor: AppTheme.primarySoft,
                      labelStyle: TextStyle(
                        fontSize: 12,
                        fontWeight: active ? FontWeight.w600 : FontWeight.w500,
                        color: active ? AppTheme.primary : AppTheme.textSecondary,
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
        const Divider(height: 1, color: AppTheme.border),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () => widget.api.refreshAll(),
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (chartItems.isNotEmpty) ...[
                  PriceTrendChart(komoditas: chartItems[safeChartIndex]),
                  const SizedBox(height: 10),
                  SizedBox(
                    height: 34,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: chartItems.length,
                      separatorBuilder: (_, _) => const SizedBox(width: 8),
                      itemBuilder: (context, idx) {
                        final item = chartItems[idx];
                        final active = safeChartIndex == idx;
                        return ChoiceChip(
                          label: Text(item.namaKomoditas),
                          selected: active,
                          onSelected: (_) => setState(() => _selectedChartIndex = idx),
                          selectedColor: AppTheme.primarySoft,
                          labelStyle: TextStyle(
                            fontSize: 11.5,
                            fontWeight: active ? FontWeight.w700 : FontWeight.w500,
                            color: active ? AppTheme.primary : AppTheme.textSecondary,
                          ),
                        );
                      },
                    ),
                  ),
                  const SizedBox(height: 14),
                ],
                if (filtered.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 48),
                    child: Center(
                      child: Text(
                        'Komoditas tidak ditemukan.',
                        style: TextStyle(color: AppTheme.textSecondary),
                      ),
                    ),
                  )
                else
                  ...filtered.map(
                    (item) => Padding(
                      padding: const EdgeInsets.only(bottom: 13),
                      child: _KomoditasStyledCard(
                        item: item,
                        onReportTap: () => widget.onReportPrice(
                          komoditas: item.namaKomoditas,
                          wilayah: item.wilayah,
                          het: item.hetResmi,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _KomoditasStyledCard extends StatelessWidget {
  final KomoditasHarga item;
  final VoidCallback onReportTap;

  const _KomoditasStyledCard({
    required this.item,
    required this.onReportTap,
  });

  @override
  Widget build(BuildContext context) {
    final isOverHet = item.selisihHet > 0;
    Color statusBg = AppTheme.successSoft;
    Color statusFg = AppTheme.success;
    if (item.statusStok == 'Kritis') {
      statusBg = AppTheme.dangerSoft;
      statusFg = AppTheme.danger;
    } else if (item.statusStok == 'Waspada') {
      statusBg = AppTheme.warningSoft;
      statusFg = AppTheme.warning;
    }

    final hetRatio = item.hargaPasar > 0
        ? (item.hetResmi / item.hargaPasar).clamp(0.2, 1.0)
        : 1.0;

    return StyledCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 10),
            color: statusBg.withValues(alpha: 0.45),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Flexible(
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        AppTheme.commodityIcon(item.namaKomoditas),
                        size: 16,
                        color: statusFg,
                      ),
                      const SizedBox(width: 6),
                      Flexible(
                        child: Text(
                          item.zonaHet != null
                              ? '${item.wilayah} · ${item.zonaHet}'
                              : item.wilayah,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: AppTheme.textPrimary,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                  decoration: BoxDecoration(
                    color: AppTheme.surface,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    'Stok ${item.statusStok}',
                    style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: statusFg),
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(15),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${item.namaKomoditas} (per ${item.satuan})',
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.all(11),
                        decoration: BoxDecoration(
                          color: AppTheme.background,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'HET Resmi',
                              style: TextStyle(fontSize: 11, color: AppTheme.textSecondary),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              formatRupiah(item.hetResmi),
                              style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14.5),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Container(
                        padding: const EdgeInsets.all(11),
                        decoration: BoxDecoration(
                          color: isOverHet ? AppTheme.dangerSoft : AppTheme.successSoft,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              isOverHet
                                  ? 'Pasar (+${item.persenDisparitas}%)'
                                  : 'Pasar (Normal)',
                              style: TextStyle(
                                fontSize: 11,
                                color: isOverHet ? AppTheme.danger : AppTheme.success,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              formatRupiah(item.hargaPasar),
                              style: TextStyle(
                                fontWeight: FontWeight.w800,
                                fontSize: 14.5,
                                color: isOverHet ? AppTheme.danger : AppTheme.success,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                ClipRRect(
                  borderRadius: BorderRadius.circular(6),
                  child: LinearProgressIndicator(
                    value: hetRatio,
                    minHeight: 6,
                    backgroundColor: isOverHet ? AppTheme.dangerSoft : AppTheme.successSoft,
                    color: AppTheme.primary,
                  ),
                ),
                const SizedBox(height: 12),
                const DashedDivider(),
                const SizedBox(height: 10),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Flexible(
                      child: Text(
                        '${item.stokTon.toStringAsFixed(1)} ton · Cukup ${item.ketahananHari} hr',
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: AppTheme.textSecondary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Material(
                      color: AppTheme.primarySoft,
                      borderRadius: BorderRadius.circular(20),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(20),
                        onTap: onReportTap,
                        child: const Padding(
                          padding: EdgeInsets.symmetric(horizontal: 11, vertical: 6),
                          child: Text(
                            'Laporkan Harga →',
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: AppTheme.primaryDark,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
