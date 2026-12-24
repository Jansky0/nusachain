import 'dart:convert';

class PriceHistoryPoint {
  final int hargaPasar;
  final int hetResmi;
  final String recordedAt;
  final String? catatan;

  const PriceHistoryPoint({
    required this.hargaPasar,
    required this.hetResmi,
    required this.recordedAt,
    this.catatan,
  });

  factory PriceHistoryPoint.fromJson(Map<String, dynamic> json) {
    return PriceHistoryPoint(
      hargaPasar: (json['harga_pasar'] as num?)?.toInt() ?? 0,
      hetResmi: (json['het_resmi'] as num?)?.toInt() ?? 0,
      recordedAt: _formatDate(json['recorded_at']?.toString() ?? ''),
      catatan: _nonEmpty(json['catatan']),
    );
  }
}

class KapalLogistik {
  final int id;
  final String kodeKapal;
  final String kawasan;
  final String namaKapal;
  final String? koridorTrayek;
  final String ruteAsal;
  final String ruteTujuan;
  final String? lokasiPerairan;
  final String muatanUtama;
  final int kapasitasTon;
  final String etaTiba;
  final double tinggiGelombangM;
  final String statusPelayaran;
  final int persentaseProgres;
  final String? catatan;
  final String? sumberData;
  final String? dataUpdatedAt;

  const KapalLogistik({
    required this.id,
    required this.kodeKapal,
    this.kawasan = 'Kawasan Tengah',
    required this.namaKapal,
    this.koridorTrayek,
    required this.ruteAsal,
    required this.ruteTujuan,
    this.lokasiPerairan,
    required this.muatanUtama,
    required this.kapasitasTon,
    required this.etaTiba,
    required this.tinggiGelombangM,
    required this.statusPelayaran,
    required this.persentaseProgres,
    this.catatan,
    this.sumberData,
    this.dataUpdatedAt,
  });

  String get statusWarga {
    switch (statusPelayaran) {
      case 'Tertunda Cuaca':
        return 'Pengiriman tertunda';
      case 'Bersandar':
        return 'Pasokan telah tiba';
      default:
        return 'Pasokan dalam perjalanan';
    }
  }

  factory KapalLogistik.fromJson(Map<String, dynamic> json) {
    return KapalLogistik(
      id: (json['id'] as num?)?.toInt() ?? 0,
      kodeKapal: json['kode_kapal']?.toString() ?? '-',
      kawasan: _nonEmpty(json['kawasan']) ?? 'Kawasan Tengah',
      namaKapal: json['nama_kapal']?.toString() ?? '-',
      koridorTrayek: _nonEmpty(json['koridor_trayek']),
      ruteAsal: json['rute_asal']?.toString() ?? '-',
      ruteTujuan: json['rute_tujuan']?.toString() ?? '-',
      lokasiPerairan: _nonEmpty(json['lokasi_perairan']),
      muatanUtama: json['muatan_utama']?.toString() ?? '-',
      kapasitasTon: (json['kapasitas_ton'] as num?)?.toInt() ?? 0,
      etaTiba: _formatDate(json['eta_tiba']?.toString() ?? ''),
      tinggiGelombangM: (json['tinggi_gelombang_m'] as num?)?.toDouble() ?? 0.0,
      statusPelayaran: json['status_pelayaran']?.toString() ?? 'Berlayar',
      persentaseProgres: (json['persentase_progres'] as num?)?.toInt() ?? 0,
      catatan: _nonEmpty(json['catatan']),
      sumberData: _nonEmpty(json['sumber_data']),
      dataUpdatedAt: _nonEmpty(json['data_updated_at']) != null
          ? _formatDate(json['data_updated_at'].toString())
          : null,
    );
  }
}

class KomoditasHarga {
  final int id;
  final String namaKomoditas;
  final String satuan;
  final String kawasan;
  final String? provinsi;
  final String? zonaHet;
  final String? namaGudang;
  final String wilayah;
  final int hetResmi;
  final String jenisHargaAcuan;
  final String? nomorSkBapanas;
  final String? sumberHarga;
  final String? sumberData;
  final int hargaPasar;
  final double stokTon;
  final int ketahananHari;
  final String statusStok;
  final List<PriceHistoryPoint> priceHistory;

  const KomoditasHarga({
    required this.id,
    required this.namaKomoditas,
    required this.satuan,
    this.kawasan = 'Kawasan Tengah',
    this.provinsi,
    this.zonaHet,
    this.namaGudang,
    required this.wilayah,
    required this.hetResmi,
    this.jenisHargaAcuan = 'HET',
    this.nomorSkBapanas,
    this.sumberHarga,
    this.sumberData,
    required this.hargaPasar,
    required this.stokTon,
    required this.ketahananHari,
    required this.statusStok,
    this.priceHistory = const [],
  });

  int get selisihHet => hargaPasar - hetResmi;

  double get persenDisparitas {
    if (hetResmi <= 0) return 0;
    return double.parse((((hargaPasar - hetResmi) / hetResmi) * 100).toStringAsFixed(1));
  }

  factory KomoditasHarga.fromJson(Map<String, dynamic> json) {
    final rawHistories = json['histories'];
    final historyList = rawHistories is List
        ? rawHistories
            .whereType<Map<String, dynamic>>()
            .map(PriceHistoryPoint.fromJson)
            .toList()
        : const <PriceHistoryPoint>[];

    return KomoditasHarga(
      id: (json['id'] as num?)?.toInt() ?? 0,
      namaKomoditas: json['nama_komoditas']?.toString() ?? '-',
      satuan: json['satuan']?.toString() ?? 'kg',
      kawasan: _nonEmpty(json['kawasan']) ?? 'Kawasan Tengah',
      provinsi: _nonEmpty(json['provinsi']),
      zonaHet: _nonEmpty(json['zona_het']),
      namaGudang: _nonEmpty(json['nama_gudang']),
      wilayah: json['wilayah']?.toString() ?? '-',
      hetResmi: (json['het_resmi'] as num?)?.toInt() ?? 0,
      jenisHargaAcuan: _nonEmpty(json['jenis_harga_acuan']) ?? 'HET',
      nomorSkBapanas: _nonEmpty(json['nomor_sk_bapanas']),
      sumberHarga: _nonEmpty(json['sumber_harga']),
      sumberData: _nonEmpty(json['sumber_data']),
      hargaPasar: (json['harga_pasar'] as num?)?.toInt() ?? 0,
      stokTon: (json['stok_ton'] as num?)?.toDouble() ?? 0,
      ketahananHari: (json['ketahanan_hari'] as num?)?.toInt() ?? 0,
      statusStok: json['status_stok']?.toString() ?? 'Aman',
      priceHistory: historyList,
    );
  }
}

class AduanHarga {
  final int id;
  final String kodeTiket;
  final String namaPelapor;
  final String? noTeleponPelapor;
  final String kawasan;
  final String? provinsi;
  final String wilayah;
  final String lokasiPasar;
  final String namaKomoditas;
  final String? kategoriPenyebab;
  final int hargaDilaporkan;
  final int? hetAcuan;
  final String? jenisHargaAcuan;
  final String statusAcuan;
  final String satuan;
  final String? keterangan;
  final String? ringkasanPublik;
  final String? fotoUrl;
  final String? namaFoto;
  final bool hasFoto;
  final String statusVerifikasi;

  const AduanHarga({
    required this.id,
    String? kodeTiket,
    required this.namaPelapor,
    this.noTeleponPelapor,
    this.kawasan = 'Kawasan Tengah',
    this.provinsi,
    required this.wilayah,
    required this.lokasiPasar,
    required this.namaKomoditas,
    this.kategoriPenyebab,
    required this.hargaDilaporkan,
    this.hetAcuan,
    this.jenisHargaAcuan,
    this.statusAcuan = 'Tersedia',
    this.satuan = 'kg',
    this.keterangan,
    this.ringkasanPublik,
    this.fotoUrl,
    this.namaFoto,
    this.hasFoto = false,
    required this.statusVerifikasi,
  }) : kodeTiket = kodeTiket ?? '#NC-$id';

  int? get selisihHet => hetAcuan == null ? null : (hargaDilaporkan - hetAcuan!);

  factory AduanHarga.fromJson(Map<String, dynamic> json) {
    final id = (json['id'] as num?)?.toInt() ?? 0;
    final fotoUrl = _nonEmpty(json['foto_url']);
    final hasFoto = (json['has_foto'] as bool?) ?? (fotoUrl != null);
    final rawHet = json['het_acuan'];
    final parsedHet = rawHet is num ? rawHet.toInt() : null;
    return AduanHarga(
      id: id,
      kodeTiket: _nonEmpty(json['kode_tiket']) ?? '#NC-$id',
      namaPelapor: _nonEmpty(json['nama_pelapor']) ?? 'Pelapor Warga',
      noTeleponPelapor: _nonEmpty(json['no_telepon_pelapor']),
      kawasan: _nonEmpty(json['kawasan']) ?? 'Kawasan Tengah',
      provinsi: _nonEmpty(json['provinsi']),
      wilayah: json['wilayah']?.toString() ?? '-',
      lokasiPasar: json['lokasi_pasar']?.toString() ?? '-',
      namaKomoditas: json['nama_komoditas']?.toString() ?? '-',
      kategoriPenyebab: _nonEmpty(json['kategori_penyebab']),
      hargaDilaporkan: (json['harga_dilaporkan'] as num?)?.toInt() ?? 0,
      hetAcuan: parsedHet,
      jenisHargaAcuan: _nonEmpty(json['jenis_harga_acuan']),
      statusAcuan: _nonEmpty(json['status_acuan']) ??
          (parsedHet != null ? 'Tersedia' : 'Belum Tersedia'),
      satuan: _nonEmpty(json['satuan']) ?? 'kg',
      keterangan: _nonEmpty(json['keterangan']),
      ringkasanPublik: _nonEmpty(json['ringkasan_publik']),
      fotoUrl: fotoUrl,
      namaFoto: _nonEmpty(json['nama_foto']),
      hasFoto: hasFoto,
      statusVerifikasi: json['status_verifikasi']?.toString() ?? 'Menunggu Verifikasi',
    );
  }

  Map<String, dynamic> toJson({String? clientSubmissionId}) {
    final cleanPhone = noTeleponPelapor?.trim();
    return {
      if (clientSubmissionId != null && clientSubmissionId.isNotEmpty)
        'client_submission_id': clientSubmissionId,
      'nama_pelapor': namaPelapor,
      if (cleanPhone != null && cleanPhone.isNotEmpty)
        'no_telepon_pelapor': cleanPhone,
      'kawasan': kawasan,
      if (provinsi != null) 'provinsi': provinsi,
      'wilayah': wilayah,
      'lokasi_pasar': lokasiPasar,
      'nama_komoditas': namaKomoditas,
      'satuan': satuan,
      'harga_dilaporkan': hargaDilaporkan,
      'keterangan': keterangan,
    };
  }
}

class SavedTicket {
  final String kodeTiket;
  final String trackingToken;
  final String? clientSubmissionId;
  final String wilayah;
  final String namaKomoditas;
  final String lokasiPasar;
  final int hargaDilaporkan;
  final int? hetAcuan;
  final String statusAcuan;
  final String statusVerifikasi;
  final String? ringkasanPublik;
  final String? alasanPenolakan;
  final bool hasFoto;
  final String updatedAtIso;

  const SavedTicket({
    required this.kodeTiket,
    required this.trackingToken,
    this.clientSubmissionId,
    required this.wilayah,
    required this.namaKomoditas,
    required this.lokasiPasar,
    required this.hargaDilaporkan,
    this.hetAcuan,
    this.statusAcuan = 'Tersedia',
    required this.statusVerifikasi,
    this.ringkasanPublik,
    this.alasanPenolakan,
    this.hasFoto = false,
    required this.updatedAtIso,
  });

  factory SavedTicket.fromDbRow(Map<String, Object?> row) {
    return SavedTicket(
      kodeTiket: row['kode_tiket']?.toString() ?? '-',
      trackingToken: row['tracking_token']?.toString() ?? '',
      clientSubmissionId: _nonEmpty(row['client_submission_id']),
      wilayah: row['wilayah']?.toString() ?? '-',
      namaKomoditas: row['nama_komoditas']?.toString() ?? '-',
      lokasiPasar: row['lokasi_pasar']?.toString() ?? '-',
      hargaDilaporkan: (row['harga_dilaporkan'] as num?)?.toInt() ?? 0,
      hetAcuan: (row['het_acuan'] as num?)?.toInt(),
      statusAcuan: _nonEmpty(row['status_acuan']) ?? 'Belum Tersedia',
      statusVerifikasi: row['status_verifikasi']?.toString() ?? 'Menunggu Verifikasi',
      ringkasanPublik: _nonEmpty(row['ringkasan_publik']),
      alasanPenolakan: _nonEmpty(row['alasan_penolakan']),
      hasFoto: ((row['has_foto'] as num?)?.toInt() ?? 0) == 1,
      updatedAtIso: row['updated_at_iso']?.toString() ?? DateTime.now().toIso8601String(),
    );
  }

  Map<String, Object?> toDbRow() => {
        'kode_tiket': kodeTiket,
        'tracking_token': trackingToken,
        'client_submission_id': clientSubmissionId,
        'wilayah': wilayah,
        'nama_komoditas': namaKomoditas,
        'lokasi_pasar': lokasiPasar,
        'harga_dilaporkan': hargaDilaporkan,
        'het_acuan': hetAcuan,
        'status_acuan': statusAcuan,
        'status_verifikasi': statusVerifikasi,
        'ringkasan_publik': ringkasanPublik,
        'alasan_penolakan': alasanPenolakan,
        'has_foto': hasFoto ? 1 : 0,
        'updated_at_iso': updatedAtIso,
      };
}

class OfflineAduanItem {
  final String clientSubmissionId;
  final Map<String, dynamic> payload;
  final String? fotoPath;
  final String? fotoBase64; // legacy migration only
  final String? fotoNama;
  final String? fotoSha256;
  final bool requiresPhoto;
  final String status; // 'Menunggu Pengiriman' | 'Gagal Dikirim' | 'Perlu Perbaikan' | 'Konflik ID' | 'Foto Hilang'
  final String? lastError;
  final int retryCount;
  final String? nextRetryAtIso;
  final String createdAtIso;

  const OfflineAduanItem({
    required this.clientSubmissionId,
    required this.payload,
    this.fotoPath,
    this.fotoBase64,
    this.fotoNama,
    this.fotoSha256,
    this.requiresPhoto = false,
    required this.status,
    this.lastError,
    this.retryCount = 0,
    this.nextRetryAtIso,
    required this.createdAtIso,
  });

  OfflineAduanItem copyWith({
    String? fotoPath,
    String? fotoBase64,
    String? fotoSha256,
    bool? requiresPhoto,
    bool clearBase64 = false,
    String? status,
    String? lastError,
    int? retryCount,
    String? nextRetryAtIso,
  }) {
    return OfflineAduanItem(
      clientSubmissionId: clientSubmissionId,
      payload: payload,
      fotoPath: fotoPath ?? this.fotoPath,
      fotoBase64: clearBase64 ? null : (fotoBase64 ?? this.fotoBase64),
      fotoNama: fotoNama,
      fotoSha256: fotoSha256 ?? this.fotoSha256,
      requiresPhoto: requiresPhoto ?? this.requiresPhoto,
      status: status ?? this.status,
      lastError: lastError,
      retryCount: retryCount ?? this.retryCount,
      nextRetryAtIso: nextRetryAtIso ?? this.nextRetryAtIso,
      createdAtIso: createdAtIso,
    );
  }

  Map<String, dynamic> toStorageJson() => {
        'client_submission_id': clientSubmissionId,
        'payload': payload,
        'foto_path': fotoPath,
        'foto_base64': fotoBase64,
        'foto_nama': fotoNama,
        'foto_sha256': fotoSha256,
        'requires_photo': requiresPhoto,
        'status': status,
        'last_error': lastError,
        'retry_count': retryCount,
        'next_retry_at_iso': nextRetryAtIso,
        'created_at_iso': createdAtIso,
      };

  Map<String, Object?> toDbRow() => {
        'client_submission_id': clientSubmissionId,
        'payload_json': _encodePayload(payload),
        'foto_path': fotoPath,
        'foto_nama': fotoNama,
        'foto_sha256': fotoSha256,
        'requires_photo': requiresPhoto ? 1 : 0,
        'status': status,
        'last_error': lastError,
        'retry_count': retryCount,
        'next_retry_at_iso': nextRetryAtIso,
        'created_at_iso': createdAtIso,
      };

  factory OfflineAduanItem.fromDbRow(Map<String, Object?> row) {
    final decoded = _decodePayload(row['payload_json']?.toString());
    return OfflineAduanItem(
      clientSubmissionId: row['client_submission_id']?.toString() ?? '',
      payload: decoded,
      fotoPath: _nonEmpty(row['foto_path']),
      fotoNama: _nonEmpty(row['foto_nama']),
      fotoSha256: _nonEmpty(row['foto_sha256']),
      requiresPhoto: ((row['requires_photo'] as num?)?.toInt() ?? 0) == 1,
      status: _nonEmpty(row['status']) ?? 'Menunggu Pengiriman',
      lastError: _nonEmpty(row['last_error']),
      retryCount: (row['retry_count'] as num?)?.toInt() ?? 0,
      nextRetryAtIso: _nonEmpty(row['next_retry_at_iso']),
      createdAtIso: row['created_at_iso']?.toString() ?? DateTime.now().toIso8601String(),
    );
  }

  factory OfflineAduanItem.fromStorageJson(Map<String, dynamic> json) {
    final fp = _nonEmpty(json['foto_path']);
    final fb = _nonEmpty(json['foto_base64']);
    return OfflineAduanItem(
      clientSubmissionId: json['client_submission_id']?.toString() ?? '',
      payload: Map<String, dynamic>.from(
        (json['payload'] as Map?) ?? const {},
      ),
      fotoPath: fp,
      fotoBase64: fb,
      fotoNama: _nonEmpty(json['foto_nama']),
      fotoSha256: _nonEmpty(json['foto_sha256']),
      requiresPhoto: (json['requires_photo'] as bool?) ?? (fp != null || fb != null),
      status: _nonEmpty(json['status']) ?? 'Menunggu Pengiriman',
      lastError: _nonEmpty(json['last_error']),
      retryCount: (json['retry_count'] as num?)?.toInt() ?? 0,
      nextRetryAtIso: _nonEmpty(json['next_retry_at_iso']),
      createdAtIso: json['created_at_iso']?.toString() ?? DateTime.now().toIso8601String(),
    );
  }
}

class BeritaLaporan {
  final int id;
  final String judul;
  final String kategori;
  final String kawasan;
  final String wilayah;
  final String ringkasan;
  final String isiLengkap;
  final String? dampakSebelum;
  final String? dampakSesudah;
  final int jumlahAduanTerkait;
  final String sumber;
  final String tanggalTerbit;

  const BeritaLaporan({
    required this.id,
    required this.judul,
    required this.kategori,
    this.kawasan = 'Nasional',
    required this.wilayah,
    required this.ringkasan,
    required this.isiLengkap,
    this.dampakSebelum,
    this.dampakSesudah,
    required this.jumlahAduanTerkait,
    required this.sumber,
    required this.tanggalTerbit,
  });

  factory BeritaLaporan.fromJson(Map<String, dynamic> json) {
    return BeritaLaporan(
      id: (json['id'] as num?)?.toInt() ?? 0,
      judul: json['judul']?.toString() ?? '-',
      kategori: json['kategori']?.toString() ?? 'Tindak Lanjut',
      kawasan: _nonEmpty(json['kawasan']) ?? 'Nasional',
      wilayah: json['wilayah']?.toString() ?? '-',
      ringkasan: json['ringkasan']?.toString() ?? '',
      isiLengkap: json['isi_lengkap']?.toString() ?? '',
      dampakSebelum: _nonEmpty(json['dampak_sebelum']),
      dampakSesudah: _nonEmpty(json['dampak_sesudah']),
      jumlahAduanTerkait: (json['jumlah_aduan_terkait'] as num?)?.toInt() ?? 0,
      sumber: _nonEmpty(json['sumber']) ?? 'Disperindag & Satgas Pangan',
      tanggalTerbit: _formatDate(json['tanggal_terbit']?.toString() ?? ''),
    );
  }
}

class DashboardSummary {
  final String ewsLevel;
  final String ewsTitle;
  final String ewsDescription;
  final int totalKapal;
  final int kapalTertunda;
  final int komoditasDiatasHet;
  final int ketahananTerendahHari;
  final int totalAduan;
  final KapalLogistik? nextVessel;
  final KomoditasHarga? topDisparity;

  const DashboardSummary({
    required this.ewsLevel,
    required this.ewsTitle,
    required this.ewsDescription,
    required this.totalKapal,
    required this.kapalTertunda,
    required this.komoditasDiatasHet,
    required this.ketahananTerendahHari,
    required this.totalAduan,
    this.nextVessel,
    this.topDisparity,
  });

  factory DashboardSummary.fromJson(Map<String, dynamic> json) {
    return DashboardSummary(
      ewsLevel: json['ews_level']?.toString() ?? 'normal',
      ewsTitle: json['ews_title']?.toString() ?? '',
      ewsDescription: json['ews_description']?.toString() ?? '',
      totalKapal: (json['total_kapal'] as num?)?.toInt() ?? 0,
      kapalTertunda: (json['kapal_tertunda'] as num?)?.toInt() ?? 0,
      komoditasDiatasHet: (json['komoditas_diatas_het'] as num?)?.toInt() ?? 0,
      ketahananTerendahHari: (json['ketahanan_terendah_hari'] as num?)?.toInt() ?? 0,
      totalAduan: (json['total_aduan'] as num?)?.toInt() ?? 0,
      nextVessel: json['next_vessel'] is Map<String, dynamic>
          ? KapalLogistik.fromJson(json['next_vessel'] as Map<String, dynamic>)
          : null,
      topDisparity: json['top_disparity'] is Map<String, dynamic>
          ? KomoditasHarga.fromJson(json['top_disparity'] as Map<String, dynamic>)
          : null,
    );
  }
}

String formatRupiah(int amount) {
  final digits = amount.abs().toString();
  final buffer = StringBuffer();
  for (var i = 0; i < digits.length; i++) {
    final posFromRight = digits.length - i;
    buffer.write(digits[i]);
    if (posFromRight > 1 && posFromRight % 3 == 1) {
      buffer.write('.');
    }
  }
  return amount < 0 ? '-Rp $buffer' : 'Rp $buffer';
}

String _encodePayload(Map<String, dynamic> payload) => jsonEncode(payload);

Map<String, dynamic> _decodePayload(String? raw) {
  if (raw == null || raw.isEmpty) return {};
  final decoded = jsonDecode(raw);
  if (decoded is Map) return Map<String, dynamic>.from(decoded);
  return {};
}

String? _nonEmpty(dynamic value) {
  if (value == null) return null;
  final text = value.toString().trim();
  return text.isEmpty ? null : text;
}

String _formatDate(String raw) {
  if (raw.isEmpty) return '-';
  final clean = raw.split('T').first;
  final parts = clean.split('-');
  if (parts.length != 3) return clean;
  const months = [
    '',
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  final monthIndex = int.tryParse(parts[1]) ?? 0;
  final monthName = (monthIndex >= 1 && monthIndex <= 12) ? months[monthIndex] : parts[1];
  return '${parts[2]} $monthName ${parts[0]}';
}
