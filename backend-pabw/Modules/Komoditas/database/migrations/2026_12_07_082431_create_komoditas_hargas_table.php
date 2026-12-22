<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('komoditas_hargas', function (Blueprint $table) {
            $table->id();
            $table->string('nama_komoditas');
            $table->string('satuan')->default('kg');
            $table->string('wilayah');
            $table->integer('het_resmi');
            $table->integer('harga_pasar');
            $table->decimal('stok_ton', 8, 1)->default(0);
            $table->integer('ketahanan_hari')->default(7);
            $table->string('status_stok')->default('Aman');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('komoditas_hargas');
    }
};
