import 'package:flutter/material.dart';
import '../models/nusachain_models.dart';
import '../services/api_service.dart';
import '../theme/app_theme.dart';
import '../widgets/styled_card.dart';

class BeritaPage extends StatefulWidget {
  final ApiService api;
  final String selectedRegion;

  const BeritaPage({
    super.key,
    required this.api,
    this.selectedRegion = 'Semua Wilayah',
  });

  @override
  State<BeritaPage> createState() => _BeritaPageState();
}

class _BeritaPageState extends State<BeritaPage> {
  String _selectedCategory = 'Semua';

  @override
  Widget build(BuildContext context) {
    final categories = [
      'Semua',
      'Operasi Pasar',
      'Tindak Lanjut',
      'Info Pelayaran',
      'Penyesuaian HET',
      'Stabilisasi Harga',
    ];

    final filtered = widget.api.beritas.where((b) {
      final matchesRegion = widget.selectedRegion == 'Semua Wilayah' ||
          b.kawasan == 'Nasional' ||
          b.kawasan == widget.selectedRegion;
      if (!matchesRegion) return false;
      if (_selectedCategory == 'Semua') return true;
      return b.kategori == _selectedCategory;
    }).toList();

    final verifiedAduans = widget.api.aduans
        .where((a) => a.statusVerifikasi != 'Menunggu Verifikasi')
        .toList();

    return Column(
      children: [
        Container(
          color: AppTheme.surface,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          child: SizedBox(
            height: 36,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: categories.length,
              separatorBuilder: (_, _) => const SizedBox(width: 8),
              itemBuilder: (context, index) {
                final cat = categories[index];
                final active = _selectedCategory == cat;
                return ChoiceChip(
                  label: Text(cat),
                  selected: active,
                  onSelected: (_) => setState(() => _selectedCategory = cat),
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
          child: RefreshIndicator(
            onRefresh: () => widget.api.refreshAll(),
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                if (filtered.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 48),
                    child: Center(
                      child: Text(
                        'Belum ada berita pada kategori ini.',
                        style: TextStyle(color: AppTheme.textSecondary),
                      ),
                    ),
                  )
                else ...[
                  _FeaturedNewsCard(
                    berita: filtered.first,
                    onTap: () => _showNewsDetail(context, filtered.first),
                  ),
                  const SizedBox(height: 14),
                  ...filtered.skip(1).map(
                        (berita) => Padding(
                          padding: const EdgeInsets.only(bottom: 13),
                          child: _NewsListCard(
                            berita: berita,
                            onTap: () => _showNewsDetail(context, berita),
                          ),
                        ),
                      ),
                ],
                const SizedBox(height: 8),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Expanded(
                      child: Text(
                        'Aduan Warga yang Sudah Ditindaklanjuti',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          color: AppTheme.textPrimary,
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                      decoration: BoxDecoration(
                        color: AppTheme.successSoft,
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        '${verifiedAduans.length} Tervalidasi',
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AppTheme.success,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                if (verifiedAduans.isEmpty)
                  const StyledCard(
                    padding: EdgeInsets.all(16),
                    child: Text(
                      'Belum ada aduan warga yang diverifikasi petugas.',
                      style: TextStyle(color: AppTheme.textSecondary, fontSize: 13),
                    ),
                  )
                else
                  ...verifiedAduans.map(
                    (aduan) {
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 11),
                        child: StyledCard(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 8,
                                      vertical: 2,
                                    ),
                                    decoration: BoxDecoration(
                                      color: AppTheme.background,
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: Text(
                                      aduan.kodeTiket,
                                      style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700,
                                        color: AppTheme.primaryDark,
                                      ),
                                    ),
                                  ),
                                  _VerifiedBadge(status: aduan.statusVerifikasi),
                                ],
                              ),
                              const SizedBox(height: 8),
                              Text(
                                '${aduan.namaKomoditas} · ${aduan.lokasiPasar}',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 14,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                aduan.hetAcuan != null
                                    ? 'Wilayah ${aduan.wilayah} · ${formatRupiah(aduan.hargaDilaporkan)} vs ${aduan.jenisHargaAcuan ?? 'HET'} ${formatRupiah(aduan.hetAcuan!)}'
                                    : 'Wilayah ${aduan.wilayah} · ${formatRupiah(aduan.hargaDilaporkan)} (Harga acuan belum tersedia)',
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: AppTheme.textSecondary,
                                ),
                              ),
                              if ((aduan.ringkasanPublik ?? aduan.keterangan) != null &&
                                  (aduan.ringkasanPublik ?? aduan.keterangan)!.isNotEmpty) ...[
                                const SizedBox(height: 8),
                                const DashedDivider(),
                                const SizedBox(height: 8),
                                Text(
                                  aduan.ringkasanPublik ?? aduan.keterangan!,
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    color: AppTheme.textPrimary,
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      );
                    },
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  void _showNewsDetail(BuildContext context, BeritaLaporan berita) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppTheme.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (context) {
        return DraggableScrollableSheet(
          initialChildSize: 0.68,
          minChildSize: 0.45,
          maxChildSize: 0.92,
          expand: false,
          builder: (context, scrollController) {
            return Column(
              children: [
                Expanded(
                  child: ListView(
                    controller: scrollController,
                    padding: const EdgeInsets.fromLTRB(20, 16, 20, 12),
                    children: [
                      Center(
                        child: Container(
                          width: 42,
                          height: 4,
                          margin: const EdgeInsets.only(bottom: 16),
                          decoration: BoxDecoration(
                            color: AppTheme.border,
                            borderRadius: BorderRadius.circular(4),
                          ),
                        ),
                      ),
                      Row(
                        children: [
                          _CategoryPill(kategori: berita.kategori),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              '${berita.tanggalTerbit} · ${berita.wilayah}',
                              style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Text(
                        berita.judul,
                        style: const TextStyle(
                          fontSize: 19,
                          fontWeight: FontWeight.w800,
                          height: 1.3,
                          color: AppTheme.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 14),
                      if (berita.dampakSebelum != null &&
                          berita.dampakSebelum!.isNotEmpty &&
                          berita.dampakSesudah != null &&
                          berita.dampakSesudah!.isNotEmpty)
                        Container(
                          padding: const EdgeInsets.all(14),
                          margin: const EdgeInsets.only(bottom: 14),
                          decoration: BoxDecoration(
                            color: AppTheme.background,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: AppTheme.border),
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'DAMPAK TINDAK LANJUT',
                                style: TextStyle(
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w700,
                                  letterSpacing: 0.5,
                                  color: AppTheme.textSecondary,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        const Text('Sebelum', style: TextStyle(fontSize: 11, color: AppTheme.textSecondary)),
                                        Text(
                                          berita.dampakSebelum!,
                                          style: const TextStyle(
                                            fontSize: 15,
                                            fontWeight: FontWeight.w700,
                                            color: AppTheme.danger,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  const Icon(Icons.arrow_forward_rounded, color: AppTheme.primary),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.end,
                                      children: [
                                        const Text('Sesudah', style: TextStyle(fontSize: 11, color: AppTheme.textSecondary)),
                                        Text(
                                          berita.dampakSesudah!,
                                          style: const TextStyle(
                                            fontSize: 15,
                                            fontWeight: FontWeight.w700,
                                            color: AppTheme.success,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      Text(
                        berita.isiLengkap,
                        style: const TextStyle(
                          fontSize: 14.5,
                          height: 1.65,
                          color: AppTheme.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 16),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppTheme.primarySoft,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Row(
                          children: [
                            const Icon(Icons.verified_outlined, size: 18, color: AppTheme.primary),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                'Sumber: ${berita.sumber}${berita.jumlahAduanTerkait > 0 ? ' · ${berita.jumlahAduanTerkait} aduan warga terkait' : ''}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w600,
                                  color: AppTheme.primaryDark,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 8, 20, 20),
                  child: SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: () => Navigator.pop(context),
                      child: const Text('Tutup Berita'),
                    ),
                  ),
                ),
              ],
            );
          },
        );
      },
    );
  }
}

class _FeaturedNewsCard extends StatelessWidget {
  final BeritaLaporan berita;
  final VoidCallback onTap;

  const _FeaturedNewsCard({required this.berita, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return StyledCard(
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: double.infinity,
            decoration: const BoxDecoration(
              color: Color(0xFF0F4C81),
            ),
            clipBehavior: Clip.antiAlias,
            child: Stack(
              children: [
                Positioned(
                  right: -20,
                  top: -20,
                  child: Icon(
                    Icons.verified_outlined,
                    size: 100,
                    color: Colors.white.withValues(alpha: 0.08),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.2),
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: Text(
                              berita.kategori.toUpperCase(),
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                                letterSpacing: 0.5,
                              ),
                            ),
                          ),
                          Text(
                            berita.tanggalTerbit,
                            style: TextStyle(
                              color: Colors.white.withValues(alpha: 0.9),
                              fontSize: 12,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Text(
                        berita.judul,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 16.5,
                          fontWeight: FontWeight.w800,
                          height: 1.3,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  berita.ringkasan,
                  style: const TextStyle(
                    fontSize: 13.5,
                    height: 1.45,
                    color: AppTheme.textSecondary,
                  ),
                ),
                if (berita.dampakSebelum != null &&
                    berita.dampakSebelum!.isNotEmpty &&
                    berita.dampakSesudah != null &&
                    berita.dampakSesudah!.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  _ImpactStrip(
                    before: berita.dampakSebelum!,
                    after: berita.dampakSesudah!,
                  ),
                ],
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Flexible(
                      child: Text(
                        berita.sumber,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: AppTheme.primary,
                        ),
                      ),
                    ),
                    const Row(
                      children: [
                        Text(
                          'Baca selengkapnya',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                            color: AppTheme.primary,
                          ),
                        ),
                        SizedBox(width: 4),
                        Icon(Icons.arrow_forward_ios_rounded, size: 12, color: AppTheme.primary),
                      ],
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

class _NewsListCard extends StatelessWidget {
  final BeritaLaporan berita;
  final VoidCallback onTap;

  const _NewsListCard({
    required this.berita,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return StyledCard(
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 9),
            color: AppTheme.background,
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                _CategoryPill(kategori: berita.kategori),
                const SizedBox(width: 8),
                Flexible(
                  child: Text(
                    '${berita.tanggalTerbit} · ${berita.wilayah}',
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 11.5, color: AppTheme.textSecondary),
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
                  berita.judul,
                  style: const TextStyle(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w800,
                    height: 1.3,
                    color: AppTheme.textPrimary,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  berita.ringkasan,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 12.5,
                    height: 1.4,
                    color: AppTheme.textSecondary,
                  ),
                ),
                if (berita.dampakSebelum != null &&
                    berita.dampakSebelum!.isNotEmpty &&
                    berita.dampakSesudah != null &&
                    berita.dampakSesudah!.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  _ImpactStrip(
                    before: berita.dampakSebelum!,
                    after: berita.dampakSesudah!,
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ImpactStrip extends StatelessWidget {
  final String before;
  final String after;

  const _ImpactStrip({required this.before, required this.after});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: AppTheme.background,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppTheme.border),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              before,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
                color: AppTheme.danger,
                decoration: TextDecoration.lineThrough,
              ),
            ),
          ),
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 6),
            child: Icon(Icons.arrow_forward_rounded, size: 15, color: AppTheme.textSecondary),
          ),
          Expanded(
            child: Text(
              after,
              maxLines: 1,
              textAlign: TextAlign.end,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w800,
                color: AppTheme.success,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CategoryPill extends StatelessWidget {
  final String kategori;

  const _CategoryPill({required this.kategori});

  @override
  Widget build(BuildContext context) {
    Color bg = AppTheme.primarySoft;
    Color fg = AppTheme.primary;
    if (kategori == 'Operasi Pasar' || kategori == 'Stabilisasi Harga') {
      bg = AppTheme.successSoft;
      fg = AppTheme.success;
    } else if (kategori == 'Tindak Lanjut') {
      bg = AppTheme.warningSoft;
      fg = AppTheme.warning;
    } else if (kategori == 'Penyesuaian HET') {
      bg = AppTheme.primarySoft;
      fg = AppTheme.primaryDark;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        kategori,
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg),
      ),
    );
  }
}

class _VerifiedBadge extends StatelessWidget {
  final String status;

  const _VerifiedBadge({required this.status});

  @override
  Widget build(BuildContext context) {
    final isDone = status == 'Ditindaklanjuti';
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: isDone ? AppTheme.successSoft : AppTheme.primarySoft,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        status,
        style: TextStyle(
          fontSize: 10.5,
          fontWeight: FontWeight.w700,
          color: isDone ? AppTheme.success : AppTheme.primary,
        ),
      ),
    );
  }
}
