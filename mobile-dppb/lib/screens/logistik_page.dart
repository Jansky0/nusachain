import 'package:flutter/material.dart';
import '../models/nusachain_models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../widgets/styled_card.dart';

class LogistikPage extends StatefulWidget {
  final ApiService api;
  final String selectedRegion;

  const LogistikPage({
    super.key,
    required this.api,
    this.selectedRegion = 'Semua Wilayah',
  });

  @override
  State<LogistikPage> createState() => _LogistikPageState();
}

class _LogistikPageState extends State<LogistikPage> {
  String _selectedFilter = 'Semua';
  late Future<List<KapalLogistik>> _futureKapal;

  @override
  void initState() {
    super.initState();
    _futureKapal = _loadKapal();
  }

  @override
  void didUpdateWidget(covariant LogistikPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.selectedRegion != oldWidget.selectedRegion) {
      _retryLoad();
    }
  }

  Future<List<KapalLogistik>> _loadKapal() {
    return widget.api.fetchDaftarKapal(
      kawasan: widget.selectedRegion == 'Semua Wilayah' ? '' : widget.selectedRegion,
    );
  }

  void _retryLoad() {
    setState(() {
      _futureKapal = _loadKapal();
    });
  }

  @override
  Widget build(BuildContext context) {
    final filters = ['Semua', 'Berlayar', 'Tertunda Cuaca', 'Bersandar'];

    return Column(
      children: [
        Container(
          color: AppTheme.surface,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          child: SizedBox(
            height: 36,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: filters.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (context, index) {
                final f = filters[index];
                final active = _selectedFilter == f;
                return ChoiceChip(
                  label: Text(f),
                  selected: active,
                  onSelected: (_) => setState(() => _selectedFilter = f),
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
        ),
        const Divider(height: 1, color: AppTheme.border),
        Expanded(
          child: FutureBuilder<List<KapalLogistik>>(
            future: _futureKapal,
            builder: (context, snapshot) {
              if (snapshot.connectionState == ConnectionState.waiting) {
                return const Center(
                  child: CircularProgressIndicator(),
                );
              }

              if (snapshot.hasError) {
                return Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Icon(Icons.wifi_off, size: 48, color: AppTheme.danger),
                        const SizedBox(height: 12),
                        Text(
                          snapshot.error.toString(),
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: AppTheme.textSecondary),
                        ),
                        const SizedBox(height: 16),
                        ElevatedButton.icon(
                          onPressed: _retryLoad,
                          icon: const Icon(Icons.refresh),
                          label: const Text('Coba Lagi'),
                        ),
                      ],
                    ),
                  ),
                );
              }

              final allVessels = (snapshot.data ?? widget.api.kapals).where((k) {
                if (widget.selectedRegion == 'Semua Wilayah') return true;
                return k.kawasan == widget.selectedRegion;
              }).toList();
              final filtered = allVessels.where((k) {
                if (_selectedFilter == 'Semua') return true;
                return k.statusPelayaran == _selectedFilter;
              }).toList();

              final countBerlayar =
                  allVessels.where((k) => k.statusPelayaran == 'Berlayar').length;
              final countTertunda =
                  allVessels.where((k) => k.statusPelayaran == 'Tertunda Cuaca').length;
              final countBersandar =
                  allVessels.where((k) => k.statusPelayaran == 'Bersandar').length;

              return RefreshIndicator(
                onRefresh: () async {
                  _retryLoad();
                  await _futureKapal;
                },
                child: ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    // Security & Corridor Summary Card (No GPS Map)
                    StyledCard(
                      padding: const EdgeInsets.all(15),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Container(
                                width: 36,
                                height: 36,
                                decoration: BoxDecoration(
                                  color: AppTheme.primarySoft,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: const Icon(
                                  Icons.verified_user_outlined,
                                  color: AppTheme.primary,
                                  size: 19,
                                ),
                              ),
                              const SizedBox(width: 10),
                              const Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Keamanan Pelayaran Aktif',
                                      style: TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                    Text(
                                      'Koordinat GPS disamarkan untuk cegah risiko pembajakan; warga memantau koridor & ETA sandar.',
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        color: AppTheme.textSecondary,
                                        height: 1.35,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          Row(
                            children: [
                              Expanded(
                                child: _CountPill(
                                  count: countBerlayar,
                                  label: 'Berlayar',
                                  bg: AppTheme.primarySoft,
                                  fg: AppTheme.primary,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: _CountPill(
                                  count: countTertunda,
                                  label: 'Tertunda',
                                  bg: AppTheme.dangerSoft,
                                  fg: AppTheme.danger,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: _CountPill(
                                  count: countBersandar,
                                  label: 'Bersandar',
                                  bg: AppTheme.successSoft,
                                  fg: AppTheme.success,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                    if (filtered.isEmpty)
                      const Padding(
                        padding: EdgeInsets.symmetric(vertical: 40),
                        child: Center(
                          child: Text(
                            'Tidak ada kapal dengan status ini.',
                            style: TextStyle(color: AppTheme.textSecondary),
                          ),
                        ),
                      )
                    else
                      ...filtered.map(
                        (kapal) => Padding(
                          padding: const EdgeInsets.only(bottom: 13),
                          child: _VesselBoardingCard(
                            kapal: kapal,
                            onTap: () => _showDetailSheet(context, kapal),
                          ),
                        ),
                      ),
                  ],
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  void _showDetailSheet(BuildContext context, KapalLogistik kapal) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AppTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      kapal.namaKapal,
                      style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                    ),
                  ),
                  Text(
                    kapal.kodeKapal,
                    style: const TextStyle(color: AppTheme.textSecondary, fontWeight: FontWeight.w600),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              _DetailRow(label: 'Kawasan', value: kapal.kawasan),
              _DetailRow(
                label: 'Koridor / Perairan',
                value: [
                  if (kapal.koridorTrayek != null) kapal.koridorTrayek!,
                  if (kapal.lokasiPerairan != null) kapal.lokasiPerairan!,
                ].isEmpty
                    ? '${kapal.ruteAsal} → ${kapal.ruteTujuan}'
                    : [
                        if (kapal.koridorTrayek != null) kapal.koridorTrayek!,
                        if (kapal.lokasiPerairan != null) kapal.lokasiPerairan!,
                      ].join(' · '),
              ),
              _DetailRow(label: 'Rute Pelayaran', value: '${kapal.ruteAsal} → ${kapal.ruteTujuan}'),
              _DetailRow(label: 'Muatan Utama', value: '${kapal.muatanUtama} (${kapal.kapasitasTon} ton)'),
              _DetailRow(label: 'Estimasi Tiba (ETA)', value: kapal.etaTiba),
              _DetailRow(label: 'Tinggi Gelombang', value: '${kapal.tinggiGelombangM.toStringAsFixed(1)} meter'),
              _DetailRow(label: 'Status', value: '${kapal.statusPelayaran} (${kapal.persentaseProgres}%)'),
              if (kapal.catatan != null && kapal.catatan!.isNotEmpty) ...[
                const SizedBox(height: 10),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppTheme.background,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: AppTheme.border),
                  ),
                  child: Text(
                    kapal.catatan!,
                    style: const TextStyle(fontSize: 13, color: AppTheme.textPrimary),
                  ),
                ),
              ],
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: () => Navigator.pop(context),
                  child: const Text('Tutup'),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class _VesselBoardingCard extends StatelessWidget {
  final KapalLogistik kapal;
  final VoidCallback onTap;

  const _VesselBoardingCard({
    required this.kapal,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    Color badgeBg = AppTheme.primarySoft;
    Color badgeFg = AppTheme.primary;
    if (kapal.statusPelayaran == 'Tertunda Cuaca') {
      badgeBg = AppTheme.dangerSoft;
      badgeFg = AppTheme.danger;
    } else if (kapal.statusPelayaran == 'Bersandar') {
      badgeBg = AppTheme.successSoft;
      badgeFg = AppTheme.success;
    }

    return StyledCard(
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 10),
            color: badgeBg.withValues(alpha: 0.45),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Flexible(
                  child: Text(
                    '${kapal.kodeKapal} · ${kapal.kawasan} · ${kapal.kapasitasTon} ton',
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: badgeFg,
                    ),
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
                    kapal.statusPelayaran,
                    style: TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w800,
                      color: badgeFg,
                    ),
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
                  kapal.namaKapal,
                  style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 12),
                CorridorStepper(
                  origin: kapal.ruteAsal,
                  destination: kapal.ruteTujuan,
                  progress: kapal.persentaseProgres,
                  status: kapal.statusPelayaran,
                ),
                const SizedBox(height: 12),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                  decoration: BoxDecoration(
                    color: AppTheme.background,
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    'Muatan: ${kapal.muatanUtama}',
                    style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                  ),
                ),
                const SizedBox(height: 12),
                const DashedDivider(),
                const SizedBox(height: 10),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.event_available, size: 15, color: AppTheme.primary),
                        const SizedBox(width: 5),
                        Text(
                          'ETA: ${kapal.etaTiba}',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                        ),
                      ],
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: kapal.tinggiGelombangM >= 2.5
                            ? AppTheme.warningSoft
                            : AppTheme.background,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        'Gelombang ${kapal.tinggiGelombangM.toStringAsFixed(1)} m',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: kapal.tinggiGelombangM >= 2.5
                              ? const Color(0xFF92400E)
                              : AppTheme.textSecondary,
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

class _CountPill extends StatelessWidget {
  final int count;
  final String label;
  final Color bg;
  final Color fg;

  const _CountPill({
    required this.count,
    required this.label,
    required this.bg,
    required this.fg,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        children: [
          Text(
            '$count',
            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: fg),
          ),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700, color: fg),
          ),
        ],
      ),
    );
  }
}

class _DetailRow extends StatelessWidget {
  final String label;
  final String value;

  const _DetailRow({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 130,
            child: Text(
              label,
              style: const TextStyle(fontSize: 13, color: AppTheme.textSecondary),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }
}
