import 'package:flutter/material.dart';
import '../models/nusachain_models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../widgets/styled_card.dart';

class BerandaPage extends StatelessWidget {
  final ApiService api;
  final String selectedRegion;
  final List<String> regions;
  final ValueChanged<String> onRegionChanged;
  final void Function(int tabIndex) onNavigateTab;

  const BerandaPage({
    super.key,
    required this.api,
    required this.selectedRegion,
    required this.regions,
    required this.onRegionChanged,
    required this.onNavigateTab,
  });

  bool _matchesRegion(String kawasan, String fallbackValue) {
    if (selectedRegion == 'Semua Wilayah') return true;
    if (selectedRegion.startsWith('Kawasan')) {
      return kawasan == selectedRegion;
    }
    final keyword = selectedRegion.split(' ').first.toLowerCase();
    return fallbackValue.toLowerCase().contains(keyword) ||
        selectedRegion.toLowerCase().contains(fallbackValue.toLowerCase());
  }

  @override
  Widget build(BuildContext context) {
    final summary = api.summary;
    final regionKapals = api.kapals
        .where((k) => _matchesRegion(k.kawasan, '${k.ruteTujuan} ${k.ruteAsal}'))
        .toList();
    final activeKapals = regionKapals.isNotEmpty ? regionKapals : api.kapals;
    final featuredVessel = activeKapals.isNotEmpty ? activeKapals.first : null;

    final regionKomoditas =
        api.komoditas.where((c) => _matchesRegion(c.kawasan, c.wilayah)).toList();
    final activeKomoditas =
        regionKomoditas.isNotEmpty ? regionKomoditas : api.komoditas;

    final beritas = api.beritas;

    return RefreshIndicator(
      onRefresh: () => api.refreshAll(),
      child: ListView(
        padding: EdgeInsets.zero,
        children: [
          // JAKI-style Gentle-Curved Top Banner + Clearly Visible Floating Service Card
          Column(
            children: [
              Container(
                width: double.infinity,
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 36),
                decoration: const BoxDecoration(
                  color: Color(0xFF0F4C81),
                  borderRadius: BorderRadius.vertical(
                    bottom: Radius.circular(14),
                  ),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Flexible(
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.18),
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: DropdownButtonHideUnderline(
                              child: DropdownButton<String>(
                                value: selectedRegion,
                                isDense: true,
                                isExpanded: true,
                                dropdownColor: AppTheme.primaryDark,
                                icon: const Icon(
                                  Icons.keyboard_arrow_down,
                                  color: Colors.white,
                                  size: 16,
                                ),
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w700,
                                ),
                                items: regions
                                    .map(
                                      (r) => DropdownMenuItem(
                                        value: r,
                                        child: Text(r, overflow: TextOverflow.ellipsis),
                                      ),
                                    )
                                    .toList(),
                                onChanged: (val) {
                                  if (val != null) onRegionChanged(val);
                                },
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: summary?.ewsLevel == 'normal'
                                ? AppTheme.successSoft
                                : AppTheme.warningSoft,
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Text(
                            summary?.ewsLevel == 'normal'
                                ? 'Pasokan Normal'
                                : 'Perlu Perhatian',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: summary?.ewsLevel == 'normal'
                                  ? AppTheme.success
                                  : const Color(0xFF92400E),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 14),
                    const Text(
                      'Selamat Datang, Warga',
                      style: TextStyle(
                        color: Color(0xFFBAE6FD),
                        fontSize: 12.5,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      summary?.ewsTitle ?? 'Memuat status logistik...',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                        height: 1.25,
                      ),
                    ),
                    const SizedBox(height: 5),
                    Text(
                      summary?.ewsDescription ?? '',
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.92),
                        fontSize: 12.5,
                        height: 1.4,
                      ),
                    ),
                  ],
                ),
              ),
              Transform.translate(
                offset: const Offset(0, -18),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: Container(
                    decoration: BoxDecoration(
                      color: AppTheme.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: const Color(0xFFD5DFEA)),
                      boxShadow: [
                        BoxShadow(
                          color: const Color(0xFF0F172A).withValues(alpha: 0.09),
                          blurRadius: 18,
                          offset: const Offset(0, 6),
                        ),
                      ],
                    ),
                    padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 8),
                    child: Row(
                      children: [
                        Expanded(
                          child: _JakiServiceIcon(
                            icon: Icons.directions_boat_outlined,
                            label: 'Cek Kapal',
                            color: AppTheme.primary,
                            bg: AppTheme.primarySoft,
                            onTap: () => onNavigateTab(1),
                          ),
                        ),
                        Expanded(
                          child: _JakiServiceIcon(
                            icon: Icons.price_check_outlined,
                            label: 'Info Pangan',
                            color: AppTheme.danger,
                            bg: AppTheme.dangerSoft,
                            onTap: () => onNavigateTab(2),
                          ),
                        ),
                        Expanded(
                          child: _JakiServiceIcon(
                            icon: Icons.campaign_outlined,
                            label: 'Lapor Harga',
                            color: AppTheme.warning,
                            bg: AppTheme.warningSoft,
                            onTap: () => onNavigateTab(4),
                          ),
                        ),
                        Expanded(
                          child: _JakiServiceIcon(
                            icon: Icons.newspaper_outlined,
                            label: 'Kabar Pasar',
                            color: AppTheme.success,
                            bg: AppTheme.successSoft,
                            onTap: () => onNavigateTab(3),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),

          // Main Content Body
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Compact 3-Stat Bar
                StyledCard(
                  padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 8),
                  child: Row(
                    children: [
                      Expanded(
                        child: _MiniMetric(
                          value: '${activeKapals.length}',
                          label: 'Kapal Aktif',
                          color: AppTheme.primary,
                          onTap: () => onNavigateTab(1),
                        ),
                      ),
                      Container(width: 1, height: 34, color: AppTheme.border),
                      Expanded(
                        child: _MiniMetric(
                          value: '${activeKomoditas.where((c) => c.selisihHet > 0).length}',
                          label: 'Di Atas HET',
                          color: AppTheme.danger,
                          onTap: () => onNavigateTab(2),
                        ),
                      ),
                      Container(width: 1, height: 34, color: AppTheme.border),
                      Expanded(
                        child: _MiniMetric(
                          value: '${summary?.ketahananTerendahHari ?? 0} Hr',
                          label: 'Stok Kritis',
                          color: AppTheme.warning,
                          onTap: () => onNavigateTab(2),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),

                // Privacy-Safe Corridor & ETA Card
                if (featuredVessel != null) ...[
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Expanded(
                        child: Text(
                          'Info Pengiriman Terdekat',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 15.5,
                            fontWeight: FontWeight.w700,
                            color: AppTheme.textPrimary,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      GestureDetector(
                        onTap: () => onNavigateTab(1),
                        child: const Text(
                          'Semua Jadwal →',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w600,
                            color: AppTheme.primary,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  StyledCard(
                    padding: const EdgeInsets.all(16),
                    onTap: () => onNavigateTab(1),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(Icons.shield_outlined,
                                      size: 14, color: AppTheme.primary),
                                  const SizedBox(width: 5),
                                  Flexible(
                                    child: Text(
                                      featuredVessel.statusWarga,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w600,
                                        color: AppTheme.textSecondary,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            Flexible(
                              child: _StatusBadge(status: featuredVessel.statusPelayaran),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        Text(
                          featuredVessel.namaKapal,
                          style: const TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: AppTheme.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 14),
                        CorridorStepper(
                          origin: featuredVessel.ruteAsal,
                          destination: featuredVessel.ruteTujuan,
                          progress: featuredVessel.persentaseProgres,
                          status: featuredVessel.statusPelayaran,
                        ),
                        const SizedBox(height: 12),
                        const DashedDivider(),
                        const SizedBox(height: 10),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(
                              child: Text(
                                'Perkiraan tiba: ${featuredVessel.etaTiba}',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: AppTheme.textPrimary,
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Flexible(
                              child: Text(
                                featuredVessel.kawasan,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                textAlign: TextAlign.end,
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  color: AppTheme.textSecondary,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                ],

                // Info Pangan Hari Ini
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Expanded(
                      child: Text(
                        'Info Pangan Hari Ini',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 15.5,
                          fontWeight: FontWeight.w700,
                          color: AppTheme.textPrimary,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    GestureDetector(
                      onTap: () => onNavigateTab(2),
                      child: const Text(
                        'Lihat Semua →',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: AppTheme.primary,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 3),
                const Text(
                  'HET adalah batas harga eceran tertinggi resmi pemerintah sebagai acuan belanja.',
                  style: TextStyle(fontSize: 11.5, color: AppTheme.textSecondary),
                ),
                const SizedBox(height: 8),
                StyledCard(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    children: activeKomoditas.take(3).map((item) {
                      final over = item.selisihHet > 0;
                      return Padding(
                        padding: const EdgeInsets.symmetric(vertical: 5),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(12),
                          onTap: () => onNavigateTab(2),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 10,
                            ),
                            decoration: BoxDecoration(
                              color: AppTheme.background,
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 38,
                                  height: 38,
                                  decoration: BoxDecoration(
                                    color: over ? AppTheme.dangerSoft : AppTheme.successSoft,
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Icon(
                                    AppTheme.commodityIcon(item.namaKomoditas),
                                    size: 19,
                                    color: over ? AppTheme.danger : AppTheme.success,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        item.namaKomoditas,
                                        style: const TextStyle(
                                          fontSize: 13.5,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                      Text(
                                        '${item.wilayah} · HET ${formatRupiah(item.hetResmi)}',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          fontSize: 11.5,
                                          color: AppTheme.textSecondary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.end,
                                  children: [
                                    Text(
                                      formatRupiah(item.hargaPasar),
                                      style: TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w800,
                                        color: over ? AppTheme.danger : AppTheme.success,
                                      ),
                                    ),
                                    Text(
                                      over ? '+${item.persenDisparitas}%' : 'Sesuai HET',
                                      style: TextStyle(
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w700,
                                        color: over ? AppTheme.danger : AppTheme.success,
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ),
                      );
                    }).toList(),
                  ),
                ),
                const SizedBox(height: 18),

                // Berita & Hasil Laporan (JakWarta style)
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Expanded(
                      child: Text(
                        'Berita & Hasil Laporan',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 15.5,
                          fontWeight: FontWeight.w700,
                          color: AppTheme.textPrimary,
                        ),
                      ),
                    ),
                    TextButton(
                      onPressed: () => onNavigateTab(3),
                      child: const Text('Lihat Semua'),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                SizedBox(
                  height: 174,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: beritas.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 12),
                    itemBuilder: (context, index) {
                      final b = beritas[index];
                      return SizedBox(
                        width: 280,
                        child: StyledCard(
                          padding: const EdgeInsets.all(14),
                          onTap: () => onNavigateTab(3),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Flexible(
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 8,
                                        vertical: 3,
                                      ),
                                      decoration: BoxDecoration(
                                        color: AppTheme.primarySoft,
                                        borderRadius: BorderRadius.circular(20),
                                      ),
                                      child: Text(
                                        b.kategori,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          fontSize: 10.5,
                                          fontWeight: FontWeight.w700,
                                          color: AppTheme.primaryDark,
                                        ),
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Flexible(
                                    child: Text(
                                      b.tanggalTerbit,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 11,
                                        color: AppTheme.textSecondary,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 10),
                              Text(
                                b.judul,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w700,
                                  height: 1.3,
                                ),
                              ),
                              const Spacer(),
                              if (b.dampakSebelum != null &&
                                  b.dampakSebelum!.isNotEmpty &&
                                  b.dampakSesudah != null &&
                                  b.dampakSesudah!.isNotEmpty)
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 7,
                                  ),
                                  decoration: BoxDecoration(
                                    color: AppTheme.background,
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Row(
                                    children: [
                                      Expanded(
                                        child: Text(
                                          b.dampakSebelum!,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            fontSize: 11.5,
                                            color: AppTheme.danger,
                                            decoration: TextDecoration.lineThrough,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                      ),
                                      const Padding(
                                        padding: EdgeInsets.symmetric(horizontal: 4),
                                        child: Icon(Icons.arrow_forward_rounded, size: 13),
                                      ),
                                      Expanded(
                                        child: Text(
                                          b.dampakSesudah!,
                                          maxLines: 1,
                                          textAlign: TextAlign.end,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            fontSize: 11.5,
                                            color: AppTheme.success,
                                            fontWeight: FontWeight.w800,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _JakiServiceIcon extends StatelessWidget {
  final IconData icon;
  final String label;
  final Color color;
  final Color bg;
  final VoidCallback onTap;

  const _JakiServiceIcon({
    required this.icon,
    required this.label,
    required this.color,
    required this.bg,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Column(
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: bg,
                shape: BoxShape.circle,
              ),
              child: Icon(icon, color: color, size: 22),
            ),
            const SizedBox(height: 6),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: AppTheme.textPrimary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _MiniMetric extends StatelessWidget {
  final String value;
  final String label;
  final Color color;
  final VoidCallback onTap;

  const _MiniMetric({
    required this.value,
    required this.label,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: Column(
        children: [
          Text(
            value,
            style: TextStyle(
              fontSize: 17,
              fontWeight: FontWeight.w800,
              color: color,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: AppTheme.textSecondary,
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  final String status;

  const _StatusBadge({required this.status});

  @override
  Widget build(BuildContext context) {
    Color bg = AppTheme.primarySoft;
    Color fg = AppTheme.primary;
    if (status == 'Tertunda Cuaca') {
      bg = AppTheme.dangerSoft;
      fg = AppTheme.danger;
    } else if (status == 'Bersandar') {
      bg = AppTheme.successSoft;
      fg = AppTheme.success;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        status == 'Tertunda Cuaca'
            ? 'Pengiriman tertunda'
            : (status == 'Bersandar' ? 'Pasokan telah tiba' : 'Dalam perjalanan'),
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: fg),
      ),
    );
  }
}
