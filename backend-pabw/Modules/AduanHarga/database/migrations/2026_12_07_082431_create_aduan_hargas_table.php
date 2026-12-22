<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('aduan_hargas', function (Blueprint $table) {
            $table->id();
            $table->string('nama_pelapor');
            $table->string('wilayah');
            $table->string('lokasi_pasar');
            $table->string('nama_komoditas');
            $table->integer('harga_dilaporkan');
            $table->integer('het_acuan');
            $table->text('keterangan')->nullable();
            $table->string('foto_bukti')->nullable();
            $table->string('nama_foto')->nullable();
            $table->string('status_verifikasi')->default('Menunggu Verifikasi');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('aduan_hargas');
    }
};
