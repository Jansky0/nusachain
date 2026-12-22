<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BeritaLaporan extends Model
{
    protected $table = 'berita_laporans';

    protected $fillable = [
        'judul',
        'kategori',
        'kawasan',
        'wilayah',
        'ringkasan',
        'isi_lengkap',
        'dampak_sebelum',
        'dampak_sesudah',
        'jumlah_aduan_terkait',
        'sumber',
        'tanggal_terbit',
    ];

    protected $casts = [
        'jumlah_aduan_terkait' => 'integer',
        'tanggal_terbit' => 'date',
    ];
}
