class KapalLogistik {
  final int id;
  final String kodeKapal;
  final String namaKapal;
  final String ruteAsal;
  final String ruteTujuan;
  final String muatanUtama;
  final int kapasitasTon;
  final String etaTiba;
  final double tinggiGelombangM;
  final String statusPelayaran;
  final int persentaseProgres;
  final String? catatan;

  const KapalLogistik({
    required this.id,
    required this.kodeKapal,
    required this.namaKapal,
    required this.ruteAsal,
    required this.ruteTujuan,
    required this.muatanUtama,
    required this.kapasitasTon,
    required this.etaTiba,
    required this.tinggiGelombangM,
    required this.statusPelayaran,
    required this.persentaseProgres,
    this.catatan,
  });

  factory KapalLogistik.fromJson(Map<String, dynamic> json) {
    return KapalLogistik(
      id: (json['id'] as num?)?.toInt() ?? 0,
      kodeKapal: json['kode_kapal']?.toString() ?? '-',
      namaKapal: json['nama_kapal']?.toString() ?? '-',
      ruteAsal: json['rute_asal']?.toString() ?? '-',
      ruteTujuan: json['rute_tujuan']?.toString() ?? '-',
      muatanUtama: json['muatan_utama']?.toString() ?? '-',
      kapasitasTon: (json['kapasitas_ton'] as num?)?.toInt() ?? 0,
      etaTiba: _formatDate(json['eta_tiba']?.toString() ?? ''),
      tinggiGelombangM: (json['tinggi_gelombang_m'] as num?)?.toDouble() ?? 0.0,
      statusPelayaran: json['status_pelayaran']?.toString() ?? 'Berlayar',
      persentaseProgres: (json['persentase_progres'] as num?)?.toInt() ?? 0,
      catatan: json['catatan']?.toString(),
    );
  }
}

class KomoditasHarga {
  final int id;
  final String namaKomoditas;
  final String satuan;
  final String wilayah;
  final int hetResmi;
  final int hargaPasar;
  final double stokTon;
  final int ketahananHari;
  final String statusStok;

  const KomoditasHarga({
    required this.id,
    required this.namaKomoditas,
    required this.satuan,
    required this.wilayah,
    required this.hetResmi,
    required this.hargaPasar,
    required this.stokTon,
    required this.ketahananHari,
    required this.statusStok,
  });

  int get selisihHet => hargaPasar - hetResmi;

  double get persenDisparitas {
    if (hetResmi <= 0) return 0;
    return double.parse((((hargaPasar - hetResmi) / hetResmi) * 100).toStringAsFixed(1));
  }

  factory KomoditasHarga.fromJson(Map<String, dynamic> json) {
    return KomoditasHarga(
      id: (json['id'] as num?)?.toInt() ?? 0,
      namaKomoditas: json['nama_komoditas']?.toString() ?? '-',
      satuan: json['satuan']?.toString() ?? 'kg',
      wilayah: json['wilayah']?.toString() ?? '-',
      hetResmi: (json['het_resmi'] as num?)?.toInt() ?? 0,
      hargaPasar: (json['harga_pasar'] as num?)?.toInt() ?? 0,
      stokTon: (json['stok_ton'] as num?)?.toDouble() ?? 0,
      ketahananHari: (json['ketahanan_hari'] as num?)?.toInt() ?? 0,
      statusStok: json['status_stok']?.toString() ?? 'Aman',
    );
  }
}

class AduanHarga {
  final int id;
  final String namaPelapor;
  final String wilayah;
  final String lokasiPasar;
  final String namaKomoditas;
  final int hargaDilaporkan;
  final int hetAcuan;
  final String? keterangan;
  final String statusVerifikasi;

  const AduanHarga({
    required this.id,
    required this.namaPelapor,
    required this.wilayah,
    required this.lokasiPasar,
    required this.namaKomoditas,
    required this.hargaDilaporkan,
    required this.hetAcuan,
    this.keterangan,
    required this.statusVerifikasi,
  });

  int get selisihHet => hargaDilaporkan - hetAcuan;

  factory AduanHarga.fromJson(Map<String, dynamic> json) {
    return AduanHarga(
      id: (json['id'] as num?)?.toInt() ?? 0,
      namaPelapor: json['nama_pelapor']?.toString() ?? '-',
      wilayah: json['wilayah']?.toString() ?? '-',
      lokasiPasar: json['lokasi_pasar']?.toString() ?? '-',
      namaKomoditas: json['nama_komoditas']?.toString() ?? '-',
      hargaDilaporkan: (json['harga_dilaporkan'] as num?)?.toInt() ?? 0,
      hetAcuan: (json['het_acuan'] as num?)?.toInt() ?? 0,
      keterangan: json['keterangan']?.toString(),
      statusVerifikasi: json['status_verifikasi']?.toString() ?? 'Menunggu Verifikasi',
    );
  }
}

class BeritaLaporan {
  final int id;
  final String judul;
  final String kategori;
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
      wilayah: json['wilayah']?.toString() ?? '-',
      ringkasan: json['ringkasan']?.toString() ?? '',
      isiLengkap: json['isi_lengkap']?.toString() ?? '',
      dampakSebelum: json['dampak_sebelum']?.toString(),
      dampakSesudah: json['dampak_sesudah']?.toString(),
      jumlahAduanTerkait: (json['jumlah_aduan_terkait'] as num?)?.toInt() ?? 0,
      sumber: json['sumber']?.toString() ?? 'Disperindag & Satgas Pangan NTT',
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
      ewsLevel: json['ews_level']?.toString() ?? 'waspada',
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
