<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('berita_laporans', function (Blueprint $table) {
            $table->id();
            $table->string('judul');
            $table->string('kategori');
            $table->string('wilayah');
            $table->text('ringkasan');
            $table->text('isi_lengkap');
            $table->string('dampak_sebelum')->nullable();
            $table->string('dampak_sesudah')->nullable();
            $table->integer('jumlah_aduan_terkait')->default(0);
            $table->string('sumber')->default('Disperindag & Satgas Pangan NTT');
            $table->date('tanggal_terbit');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('berita_laporans');
    }
};
