<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('wilayah_kerja', 100)->default('Nasional (Pusat)')->after('instansi');
        });

        Schema::table('kapal_logistiks', function (Blueprint $table) {
            $table->string('kawasan', 40)->default('Kawasan Tengah')->after('kode_kapal');
            $table->string('koridor_trayek', 80)->nullable()->after('nama_kapal');
            $table->string('lokasi_perairan', 100)->nullable()->after('rute_tujuan');
        });

        Schema::table('komoditas_hargas', function (Blueprint $table) {
            $table->string('kawasan', 40)->default('Kawasan Tengah')->after('satuan');
            $table->string('provinsi', 80)->default('Nusa Tenggara Timur')->after('kawasan');
            $table->string('zona_het', 20)->default('Zona 2')->after('het_resmi');
        });

        Schema::table('aduan_hargas', function (Blueprint $table) {
            $table->string('kawasan', 40)->default('Kawasan Tengah')->after('nama_pelapor');
            $table->string('provinsi', 80)->nullable()->after('kawasan');
        });

        Schema::table('peringatan_krisis_logs', function (Blueprint $table) {
            $table->string('kawasan', 40)->default('Kawasan Tengah')->after('user_id');
            $table->string('provinsi', 80)->nullable()->after('kawasan');
        });

        Schema::table('berita_laporans', function (Blueprint $table) {
            $table->string('kawasan', 40)->default('Kawasan Tengah')->after('kategori');
        });
    }

    public function down(): void
    {
        Schema::table('berita_laporans', function (Blueprint $table) {
            $table->dropColumn('kawasan');
        });

        Schema::table('peringatan_krisis_logs', function (Blueprint $table) {
            $table->dropColumn(['kawasan', 'provinsi']);
        });

        Schema::table('aduan_hargas', function (Blueprint $table) {
            $table->dropColumn(['kawasan', 'provinsi']);
        });

        Schema::table('komoditas_hargas', function (Blueprint $table) {
            $table->dropColumn(['kawasan', 'provinsi', 'zona_het']);
        });

        Schema::table('kapal_logistiks', function (Blueprint $table) {
            $table->dropColumn(['kawasan', 'koridor_trayek', 'lokasi_perairan']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('wilayah_kerja');
        });
    }
};
