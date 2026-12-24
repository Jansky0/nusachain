import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../models/nusachain_models.dart';
import '../services/api_service.dart';
import '../services/local_prefs_service.dart';
import '../theme/app_theme.dart';
import '../widgets/styled_card.dart';

class LaporPage extends StatefulWidget {
  final ApiService api;
  final String selectedRegion;
  final String? prefillKomoditas;
  final String? prefillWilayah;
  final int? prefillHet;
  final int prefillTick;
  final VoidCallback onGoHome;

  const LaporPage({
    super.key,
    required this.api,
    this.selectedRegion = 'Semua Wilayah',
    this.prefillKomoditas,
    this.prefillWilayah,
    this.prefillHet,
    this.prefillTick = 0,
    required this.onGoHome,
  });

  @override
  State<LaporPage> createState() => _LaporPageState();
}

class _LaporPageState extends State<LaporPage> {
  final _formKey = GlobalKey<FormState>();
  final _namaController = TextEditingController();
  final _teleponController = TextEditingController();
  final _wilayahController = TextEditingController();
  final _pasarController = TextEditingController();
  final _hargaController = TextEditingController();
  final _hetController = TextEditingController(text: '12500');
  final _keteranganController = TextEditingController();

  final _picker = ImagePicker();
  String _selectedKomoditas = 'Beras Medium';
  Uint8List? _fotoBytes;
  String? _fotoNama;
  bool _submitting = false;

  static const Map<String, ({int het, IconData icon})> _komoditasCatalog = {
    'Beras Medium': (het: 12500, icon: Icons.rice_bowl_outlined),
    'Minyak Goreng Kita': (het: 15700, icon: Icons.water_drop_outlined),
    'Gula Pasir Curah': (het: 17500, icon: Icons.grain_outlined),
    'LPG 3 Kg': (het: 20000, icon: Icons.local_fire_department_outlined),
  };

  static const List<String> _conditionTags = [
    'Stok Menipis',
    'Pembelian Dibatasi',
    'Alasan Kapal Telat',
    'Nota Tersedia',
  ];

  static const Map<String, String> _defaultCityByKawasan = {
    'Kawasan Barat': 'Ranai (Natuna)',
    'Kawasan Tengah': 'Kalabahi (Alor)',
    'Kawasan Timur': 'Saumlaki (Kep. Tanimbar)',
  };

  @override
  void initState() {
    super.initState();
    _loadSavedProfile();
  }

  Future<void> _loadSavedProfile() async {
    final savedName = await LocalPrefsService.ambilNamaPelapor();
    final savedPhone = await LocalPrefsService.ambilNoTelepon();
    if (!mounted) return;
    if (savedName != null && savedName.isNotEmpty) {
      _namaController.text = savedName;
    }
    if (savedPhone != null && savedPhone.isNotEmpty) {
      _teleponController.text = savedPhone;
    }
  }

  @override
  void didUpdateWidget(covariant LaporPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.prefillTick != oldWidget.prefillTick) {
      if (widget.prefillKomoditas != null &&
          _komoditasCatalog.containsKey(widget.prefillKomoditas)) {
        _selectedKomoditas = widget.prefillKomoditas!;
      }
      if (widget.prefillWilayah != null && widget.prefillWilayah!.isNotEmpty) {
        _wilayahController.text = widget.prefillWilayah!;
      }
      if (widget.prefillHet != null && widget.prefillHet! > 0) {
        _hetController.text = widget.prefillHet.toString();
      }
    } else if (widget.selectedRegion != oldWidget.selectedRegion &&
        widget.selectedRegion != 'Semua Wilayah') {
      _wilayahController.text =
          _defaultCityByKawasan[widget.selectedRegion] ?? widget.selectedRegion;
    }
  }

  @override
  void dispose() {
    _namaController.dispose();
    _teleponController.dispose();
    _wilayahController.dispose();
    _pasarController.dispose();
    _hargaController.dispose();
    _hetController.dispose();
    _keteranganController.dispose();
    super.dispose();
  }

  void _appendTag(String tag) {
    final current = _keteranganController.text.trim();
    if (current.contains(tag)) return;
    _keteranganController.text = current.isEmpty ? tag : '$current, $tag';
    setState(() {});
  }

  Future<void> _pickPhoto(ImageSource source) async {
    try {
      final picked = await _picker.pickImage(
        source: source,
        maxWidth: 1600,
        imageQuality: 82,
      );
      if (picked == null) return;

      final bytes = await picked.readAsBytes();
      if (bytes.length > 5 * 1024 * 1024) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Ukuran foto maksimal 5 MB. Silakan pilih foto lain.'),
          ),
        );
        return;
      }

      if (!mounted) return;
      setState(() {
        _fotoBytes = bytes;
        _fotoNama = picked.name;
      });
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Tidak dapat membuka kamera atau galeri pada perangkat ini.'),
        ),
      );
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    final komoditas = _selectedKomoditas;
    final pasar = _pasarController.text.trim();
    final harga = int.parse(_hargaController.text.trim());
    final het = int.parse(_hetController.text.trim());

    final namaPelapor = _namaController.text.trim();
    final noTelepon = _teleponController.text.trim();
    await LocalPrefsService.simpanNamaPelapor(namaPelapor);
    if (noTelepon.isNotEmpty) {
      await LocalPrefsService.simpanNoTelepon(noTelepon);
    }

    setState(() => _submitting = true);
    final result = await widget.api.submitAduan(
      namaPelapor: namaPelapor,
      noTeleponPelapor: noTelepon.isEmpty ? null : noTelepon,
      wilayah: _wilayahController.text.trim(),
      lokasiPasar: pasar,
      namaKomoditas: komoditas,
      hargaDilaporkan: harga,
      hetAcuan: het,
      kawasan: widget.selectedRegion == 'Semua Wilayah' ? null : widget.selectedRegion,
      keterangan: _keteranganController.text.trim().isEmpty
          ? null
          : _keteranganController.text.trim(),
      fotoBytes: _fotoBytes,
      fotoNama: _fotoNama,
    );

    if (!mounted) return;
    setState(() {
      _submitting = false;
    });

    if (result.outcome == 'storage_failed') {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          backgroundColor: AppTheme.danger,
          content: Text('Gagal menyimpan laporan di perangkat: ${result.message}'),
        ),
      );
      return;
    }

    setState(() {
      _fotoBytes = null;
      _fotoNama = null;
    });

    _pasarController.clear();
    _hargaController.clear();
    _keteranganController.clear();

    final sentToServer = result.sent;
    final ticketCode = result.kodeTiket ??
        (sentToServer ? 'Terkonfirmasi Server' : 'Tersimpan di perangkat');
    final isConflictOrValidation =
        result.outcome == 'conflict' || result.outcome == 'validation_rejected';

    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                color: sentToServer
                    ? AppTheme.successSoft
                    : isConflictOrValidation
                        ? AppTheme.dangerSoft
                        : AppTheme.warningSoft,
                shape: BoxShape.circle,
              ),
              child: Icon(
                sentToServer
                    ? Icons.check_circle_outline
                    : isConflictOrValidation
                        ? Icons.error_outline
                        : Icons.cloud_off,
                color: sentToServer
                    ? AppTheme.success
                    : isConflictOrValidation
                        ? AppTheme.danger
                        : AppTheme.warning,
                size: 32,
              ),
            ),
            const SizedBox(height: 14),
            Text(
              sentToServer
                  ? 'Tiket Aduan Terkirim'
                  : isConflictOrValidation
                      ? 'Perlu Tindakan pada Antrean'
                      : 'Tersimpan Aman di Perangkat',
              style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 6),
            Text(
              'Kode Tiket: $ticketCode',
              style: const TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: AppTheme.primary,
              ),
            ),
            const SizedBox(height: 10),
            Text(
              result.message,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 13, color: AppTheme.textSecondary),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              widget.onGoHome();
            },
            child: const Text('Ke Beranda'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Lihat Riwayat'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final aduans = widget.api.aduans;
    final enteredHarga = int.tryParse(_hargaController.text.trim());
    final enteredHet = int.tryParse(_hetController.text.trim());
    final hasDiff = enteredHarga != null && enteredHet != null && enteredHet > 0;
    final diffAmount = hasDiff ? enteredHarga - enteredHet : 0;
    final diffPercent = hasDiff
        ? (((enteredHarga - enteredHet) / enteredHet) * 100).toStringAsFixed(1)
        : '0';

    return RefreshIndicator(
      onRefresh: () => widget.api.refreshAll(),
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Guided 3-step connected header (wraps cleanly at large text scales)
          StyledCard(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              spacing: 10,
              runSpacing: 8,
              children: const [
                _StepPill(step: '1', label: 'Komoditas'),
                _StepPill(step: '2', label: 'Harga'),
                _StepPill(step: '3', label: 'Tiket'),
              ],
            ),
          ),
          const SizedBox(height: 14),

          StyledCard(
            padding: const EdgeInsets.all(16),
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    '1. Pilih Komoditas',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 10),
                  LayoutBuilder(
                    builder: (context, constraints) {
                      final isVeryNarrow = constraints.maxWidth < 260;
                      final itemWidth = isVeryNarrow
                          ? constraints.maxWidth
                          : (constraints.maxWidth - 10) / 2;
                      return Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        children: _komoditasCatalog.entries.map((entry) {
                          final active = _selectedKomoditas == entry.key;
                          return SizedBox(
                            width: itemWidth,
                            child: InkWell(
                              borderRadius: BorderRadius.circular(12),
                              onTap: () {
                                setState(() {
                                  _selectedKomoditas = entry.key;
                                  _hetController.text = entry.value.het.toString();
                                });
                              },
                              child: Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
                                decoration: BoxDecoration(
                                  gradient: active
                                      ? const LinearGradient(
                                          colors: [AppTheme.primarySoft, Color(0xFFF0F9FF)],
                                        )
                                      : null,
                                  color: active ? null : AppTheme.background,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(
                                    color: active ? AppTheme.primary : AppTheme.border,
                                    width: active ? 1.6 : 1,
                                  ),
                                ),
                                child: Row(
                                  children: [
                                    Icon(
                                      entry.value.icon,
                                      size: 20,
                                      color: active ? AppTheme.primary : AppTheme.textSecondary,
                                    ),
                                    const SizedBox(width: 7),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Text(
                                            entry.key,
                                            maxLines: 2,
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(
                                              fontSize: 11.5,
                                              fontWeight: FontWeight.w700,
                                              color: active
                                                  ? AppTheme.primaryDark
                                                  : AppTheme.textPrimary,
                                            ),
                                          ),
                                          Text(
                                            'HET ${formatRupiah(entry.value.het)}',
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 10,
                                              color: AppTheme.textSecondary,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    if (active)
                                      const Icon(
                                        Icons.check_circle,
                                        size: 15,
                                        color: AppTheme.primary,
                                      ),
                                  ],
                                ),
                              ),
                            ),
                          );
                        }).toList(),
                      );
                    },
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    '2. Detail Temuan Harga',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: _namaController,
                    decoration: const InputDecoration(
                      labelText: 'Nama Pelapor',
                      hintText: 'Masukkan nama Anda',
                    ),
                    validator: (v) => (v == null || v.trim().isEmpty) ? 'Wajib diisi' : null,
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _teleponController,
                    keyboardType: TextInputType.phone,
                    decoration: const InputDecoration(
                      labelText: 'Nomor HP / WhatsApp (Opsional)',
                      hintText: 'Contoh: 081234567890',
                      helperText:
                          'Untuk konfirmasi petugas jika perlu tindak lanjut (tidak tampil publik)',
                    ),
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _wilayahController,
                    decoration: const InputDecoration(labelText: 'Wilayah / Kabupaten'),
                    validator: (v) => (v == null || v.trim().isEmpty) ? 'Wajib diisi' : null,
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _pasarController,
                    decoration: const InputDecoration(
                      labelText: 'Nama Pasar / Toko',
                      hintText: 'Contoh: Pasar Inpres Kalabahi',
                    ),
                    validator: (v) => (v == null || v.trim().isEmpty) ? 'Wajib diisi' : null,
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: TextFormField(
                          controller: _hargaController,
                          keyboardType: TextInputType.number,
                          onChanged: (_) => setState(() {}),
                          decoration: const InputDecoration(
                            labelText: 'Harga Pasar (Rp)',
                            hintText: '18500',
                          ),
                          validator: (v) {
                            final parsed = int.tryParse((v ?? '').trim());
                            if (parsed == null || parsed < 100) {
                              return 'Minimal Rp 100';
                            }
                            return null;
                          },
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextFormField(
                          controller: _hetController,
                          keyboardType: TextInputType.number,
                          onChanged: (_) => setState(() {}),
                          decoration: const InputDecoration(labelText: 'HET Acuan (Rp)'),
                          validator: (v) {
                            final parsed = int.tryParse((v ?? '').trim());
                            if (parsed == null || parsed < 100) {
                              return 'Minimal Rp 100';
                            }
                            return null;
                          },
                        ),
                      ),
                    ],
                  ),
                  if (hasDiff) ...[
                    const SizedBox(height: 10),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      decoration: BoxDecoration(
                        color: diffAmount > 0 ? AppTheme.dangerSoft : AppTheme.successSoft,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Text(
                        diffAmount > 0
                            ? 'Selisih: +${formatRupiah(diffAmount)} (+$diffPercent% di atas HET)'
                            : 'Harga masih sesuai/di bawah HET resmi',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: diffAmount > 0 ? AppTheme.danger : AppTheme.success,
                        ),
                      ),
                    ),
                  ],
                  const SizedBox(height: 12),
                  const Text(
                    'Tag Kondisi Cepat (Opsional):',
                    style: TextStyle(fontSize: 11.5, color: AppTheme.textSecondary),
                  ),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: _conditionTags
                        .map(
                          (tag) => ActionChip(
                            label: Text('+ $tag', style: const TextStyle(fontSize: 11)),
                            onPressed: () => _appendTag(tag),
                          ),
                        )
                        .toList(),
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: _keteranganController,
                    maxLines: 2,
                    decoration: const InputDecoration(
                      labelText: 'Keterangan Tambahan',
                      hintText: 'Contoh: Stok beras di pasar menipis karena kapal telat...',
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Text(
                    'Foto Bukti Harga / Nota (Opsional)',
                    style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 6),
                  if (_fotoBytes != null)
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: AppTheme.background,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppTheme.border),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(8),
                            child: Image.memory(
                              _fotoBytes!,
                              height: 150,
                              width: double.infinity,
                              fit: BoxFit.cover,
                            ),
                          ),
                          const SizedBox(height: 8),
                          Row(
                            children: [
                              const Icon(
                                Icons.photo_outlined,
                                size: 16,
                                color: AppTheme.primary,
                              ),
                              const SizedBox(width: 6),
                              Expanded(
                                child: Text(
                                  '${_fotoNama ?? 'bukti_harga.jpg'} (${(_fotoBytes!.length / 1024).toStringAsFixed(0)} KB)',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    color: AppTheme.textSecondary,
                                  ),
                                ),
                              ),
                              TextButton(
                                onPressed: () => _pickPhoto(ImageSource.gallery),
                                child: const Text('Ganti', style: TextStyle(fontSize: 12)),
                              ),
                              TextButton(
                                onPressed: () => setState(() {
                                  _fotoBytes = null;
                                  _fotoNama = null;
                                }),
                                style: TextButton.styleFrom(
                                  foregroundColor: AppTheme.danger,
                                ),
                                child: const Text('Hapus', style: TextStyle(fontSize: 12)),
                              ),
                            ],
                          ),
                        ],
                      ),
                    )
                  else
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppTheme.background,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: AppTheme.border),
                      ),
                      child: Column(
                        children: [
                          Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            alignment: WrapAlignment.center,
                            children: [
                              OutlinedButton.icon(
                                onPressed: () => _pickPhoto(ImageSource.gallery),
                                icon: const Icon(Icons.photo_library_outlined, size: 18),
                                label: const Text('Pilih Foto / Galeri'),
                              ),
                              if (!kIsWeb)
                                OutlinedButton.icon(
                                  onPressed: () => _pickPhoto(ImageSource.camera),
                                  icon: const Icon(Icons.camera_alt_outlined, size: 18),
                                  label: const Text('Kamera'),
                                ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'JPG, PNG, WEBP · maks 5 MB',
                            style: TextStyle(
                              fontSize: 11,
                              color: AppTheme.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      onPressed: _submitting ? null : _submit,
                      icon: _submitting
                          ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                            )
                          : const Icon(Icons.send_outlined),
                      label: Text(_submitting ? 'Mengirim...' : 'Kirim Aduan Harga'),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),
          if (widget.api.pendingQueue.isNotEmpty) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Antrean Belum Terkirim (${widget.api.pendingQueue.length})',
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                ),
                TextButton.icon(
                  onPressed: widget.api.isSyncingQueue
                      ? null
                      : () async {
                          await widget.api.syncPendingAduans(forceManual: true);
                        },
                  icon: const Icon(Icons.sync, size: 16),
                  label: Text(widget.api.isSyncingQueue ? 'Mengirim...' : 'Kirim Ulang'),
                ),
              ],
            ),
            const SizedBox(height: 8),
            ...widget.api.pendingQueue.map(
              (item) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: StyledCard(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            item.payload['nama_komoditas']?.toString() ?? 'Laporan Harga',
                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: item.status == 'Gagal Dikirim' ||
                                      item.status == 'Perlu Perbaikan' ||
                                      item.status == 'Konflik ID' ||
                                      item.status == 'Foto Hilang'
                                  ? AppTheme.dangerSoft
                                  : AppTheme.warningSoft,
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: Text(
                              item.status,
                              style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w600,
                                color: item.status == 'Gagal Dikirim' ||
                                        item.status == 'Perlu Perbaikan' ||
                                        item.status == 'Konflik ID' ||
                                        item.status == 'Foto Hilang'
                                    ? AppTheme.danger
                                    : AppTheme.warning,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${item.payload['lokasi_pasar'] ?? '-'} · ${item.payload['wilayah'] ?? '-'}',
                        style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                      ),
                      if (item.lastError != null) ...[
                        const SizedBox(height: 4),
                        Text(
                          item.lastError!,
                          style: const TextStyle(fontSize: 11.5, color: AppTheme.textSecondary),
                        ),
                      ],
                      const SizedBox(height: 6),
                      Wrap(
                        alignment: WrapAlignment.end,
                        spacing: 8,
                        children: [
                          if (item.status == 'Konflik ID')
                            TextButton(
                              onPressed: () => widget.api
                                  .cloneQueuedItemWithNewId(item.clientSubmissionId),
                              child: const Text(
                                'Kirim sebagai Laporan Baru',
                                style: TextStyle(fontSize: 11.5),
                              ),
                            ),
                          if (item.status == 'Foto Hilang')
                            TextButton(
                              onPressed: () async {
                                final picked = await _picker.pickImage(
                                  source: ImageSource.gallery,
                                  maxWidth: 1600,
                                  imageQuality: 82,
                                );
                                if (picked == null) return;
                                final b = await picked.readAsBytes();
                                await widget.api.reattachPhotoToQueueItem(
                                  item.clientSubmissionId,
                                  b,
                                  picked.name,
                                );
                              },
                              child: const Text(
                                'Pilih Ulang Foto',
                                style: TextStyle(fontSize: 11.5),
                              ),
                            ),
                          TextButton(
                            onPressed: () =>
                                widget.api.cancelQueuedAduan(item.clientSubmissionId),
                            style: TextButton.styleFrom(
                              foregroundColor: AppTheme.danger,
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                              minimumSize: Size.zero,
                            ),
                            child: const Text(
                              'Batalkan & Hapus Lokal',
                              style: TextStyle(fontSize: 11.5),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
          ],
          if (widget.api.savedTickets.isNotEmpty) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Tiket Saya (${widget.api.savedTickets.length})',
                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                ),
                TextButton.icon(
                  onPressed: () => widget.api.refreshSavedTickets(),
                  icon: const Icon(Icons.refresh, size: 16),
                  label: const Text('Perbarui Status'),
                ),
              ],
            ),
            const SizedBox(height: 8),
            ...widget.api.savedTickets.map(
              (ticket) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: StyledCard(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            ticket.kodeTiket,
                            style: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: AppTheme.primaryDark,
                            ),
                          ),
                          _ReportStatusPill(status: ticket.statusVerifikasi),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '${ticket.namaKomoditas} · ${ticket.lokasiPasar}',
                        style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        ticket.hetAcuan != null
                            ? '${formatRupiah(ticket.hargaDilaporkan)} (acuan ${formatRupiah(ticket.hetAcuan!)})'
                            : '${formatRupiah(ticket.hargaDilaporkan)} (Harga acuan belum tersedia)',
                        style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                      ),
                      if (ticket.ringkasanPublik != null &&
                          ticket.ringkasanPublik!.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(
                          ticket.ringkasanPublik!,
                          style: const TextStyle(fontSize: 12, color: AppTheme.primaryDark),
                        ),
                      ],
                      if (ticket.statusVerifikasi == 'Ditolak' &&
                          ticket.alasanPenolakan != null &&
                          ticket.alasanPenolakan!.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(
                          'Alasan penolakan: ${ticket.alasanPenolakan!}',
                          style: const TextStyle(fontSize: 12, color: AppTheme.danger),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
          ],
          Text(
            'Riwayat Tiket Aduan (${aduans.length})',
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 10),
          ...aduans.map(
            (aduan) {
              return Padding(
                padding: const EdgeInsets.only(bottom: 11),
                child: StyledCard(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        spacing: 8,
                        runSpacing: 6,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        alignment: WrapAlignment.spaceBetween,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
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
                          _ReportStatusPill(status: aduan.statusVerifikasi),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Text(
                        '${aduan.namaKomoditas} · ${aduan.lokasiPasar}',
                        style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        aduan.hetAcuan != null
                            ? 'Dilaporkan: ${formatRupiah(aduan.hargaDilaporkan)} (${aduan.jenisHargaAcuan ?? 'HET'} ${formatRupiah(aduan.hetAcuan!)})'
                            : 'Dilaporkan: ${formatRupiah(aduan.hargaDilaporkan)} (Harga acuan belum tersedia)',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: aduan.hetAcuan != null
                              ? AppTheme.danger
                              : AppTheme.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Wilayah: ${aduan.wilayah}',
                        style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                      ),
                      if (aduan.ringkasanPublik != null &&
                          aduan.ringkasanPublik!.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(9),
                          decoration: BoxDecoration(
                            color: AppTheme.primarySoft,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: Text(
                            'Perkembangan: ${aduan.ringkasanPublik!}',
                            style: const TextStyle(
                              fontSize: 11.5,
                              color: AppTheme.primaryDark,
                            ),
                          ),
                        ),
                      ],
                      if (aduan.hasFoto || aduan.fotoUrl != null || aduan.namaFoto != null) ...[
                        const SizedBox(height: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: AppTheme.primarySoft,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.photo_outlined,
                                size: 14,
                                color: AppTheme.primaryDark,
                              ),
                              SizedBox(width: 5),
                              Text(
                                'Foto bukti terlampir',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w600,
                                  color: AppTheme.primaryDark,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                      if (aduan.keterangan != null && aduan.keterangan!.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        const DashedDivider(),
                        const SizedBox(height: 8),
                        Text(
                          aduan.keterangan!,
                          style: const TextStyle(fontSize: 12, color: AppTheme.textPrimary),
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
    );
  }
}

class _StepPill extends StatelessWidget {
  final String step;
  final String label;

  const _StepPill({required this.step, required this.label});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        CircleAvatar(
          radius: 10,
          backgroundColor: AppTheme.primary,
          child: Text(
            step,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 10.5,
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
        const SizedBox(width: 5),
        Text(
          label,
          style: const TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w700,
            color: AppTheme.primaryDark,
          ),
        ),
      ],
    );
  }
}

class _ReportStatusPill extends StatelessWidget {
  final String status;

  const _ReportStatusPill({required this.status});

  @override
  Widget build(BuildContext context) {
    Color bg = AppTheme.warningSoft;
    Color fg = AppTheme.warning;
    if (status == 'Ditindaklanjuti') {
      bg = AppTheme.successSoft;
      fg = AppTheme.success;
    } else if (status == 'Terverifikasi') {
      bg = AppTheme.primarySoft;
      fg = AppTheme.primary;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(20)),
      child: Text(
        status,
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg),
      ),
    );
  }
}
