<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('nip', 30)->nullable()->unique()->after('id');
            $table->string('instansi', 120)->nullable()->after('role');
            $table->boolean('is_active')->default(true)->after('instansi');
        });

        Schema::table('kapal_logistiks', function (Blueprint $table) {
            $table->string('mmsi', 30)->nullable()->after('kode_kapal');
            $table->decimal('kecepatan_knot', 4, 1)->default(10.0)->after('tinggi_gelombang_m');
            $table->unsignedSmallInteger('haluan_derajat')->default(45)->after('kecepatan_knot');
            $table->string('pelabuhan_transit', 100)->nullable()->after('rute_asal');
            $table->foreignId('updated_by')->nullable()->after('catatan')->constrained('users')->nullOnDelete();
        });

        Schema::table('komoditas_hargas', function (Blueprint $table) {
            $table->string('nama_gudang', 120)->default('Gudang Bulog Kalabahi')->after('wilayah');
            $table->decimal('kapasitas_gudang_ton', 8, 1)->default(150.0)->after('stok_ton');
            $table->decimal('konsumsi_harian_ton', 8, 2)->default(6.00)->after('kapasitas_gudang_ton');
            $table->string('nomor_sk_bapanas', 120)->default('Kepbadan Pangan No. 299/2025 (Zona 2 NTT)')->after('het_resmi');
            $table->foreignId('updated_by')->nullable()->after('status_stok')->constrained('users')->nullOnDelete();
        });

        Schema::table('aduan_hargas', function (Blueprint $table) {
            $table->text('catatan_disposisi')->nullable()->after('status_verifikasi');
            $table->foreignId('verified_by')->nullable()->after('catatan_disposisi')->constrained('users')->nullOnDelete();
            $table->timestamp('verified_at')->nullable()->after('verified_by');
        });

        Schema::create('peringatan_krisis_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('wilayah', 100);
            $table->string('level_krisis', 50);
            $table->string('tindakan', 50);
            $table->string('komoditas_fokus', 120);
            $table->decimal('kuota_rekomendasi_ton', 8, 1)->default(0);
            $table->string('lokasi_intervensi', 150)->nullable();
            $table->text('catatan_keputusan');
            $table->string('dokumen_path')->nullable();
            $table->string('dokumen_nama')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('peringatan_krisis_logs');

        Schema::table('aduan_hargas', function (Blueprint $table) {
            $table->dropConstrainedForeignId('verified_by');
            $table->dropColumn(['catatan_disposisi', 'verified_at']);
        });

        Schema::table('komoditas_hargas', function (Blueprint $table) {
            $table->dropConstrainedForeignId('updated_by');
            $table->dropColumn(['nama_gudang', 'kapasitas_gudang_ton', 'konsumsi_harian_ton', 'nomor_sk_bapanas']);
        });

        Schema::table('kapal_logistiks', function (Blueprint $table) {
            $table->dropConstrainedForeignId('updated_by');
            $table->dropColumn(['mmsi', 'kecepatan_knot', 'haluan_derajat', 'pelabuhan_transit']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['nip', 'instansi', 'is_active']);
        });
    }
};
