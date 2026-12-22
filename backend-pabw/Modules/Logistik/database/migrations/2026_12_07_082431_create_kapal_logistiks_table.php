<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('kapal_logistiks', function (Blueprint $table) {
            $table->id();
            $table->string('kode_kapal')->unique();
            $table->string('nama_kapal');
            $table->string('rute_asal');
            $table->string('rute_tujuan');
            $table->string('muatan_utama');
            $table->integer('kapasitas_ton');
            $table->date('eta_tiba');
            $table->decimal('tinggi_gelombang_m', 4, 1)->default(1.0);
            $table->string('status_pelayaran')->default('Berlayar');
            $table->unsignedTinyInteger('persentase_progres')->default(0);
            $table->decimal('latitude', 10, 6)->nullable();
            $table->decimal('longitude', 10, 6)->nullable();
            $table->text('catatan')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kapal_logistiks');
    }
};
