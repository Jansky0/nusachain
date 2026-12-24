<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('komoditas_hargas', function (Blueprint $table) {
            if (! Schema::hasColumn('komoditas_hargas', 'tanggal_berakhir_acuan')) {
                $table->date('tanggal_berakhir_acuan')->nullable()->after('tanggal_berlaku_acuan');
            }
            if (! Schema::hasColumn('komoditas_hargas', 'versi_acuan')) {
                $table->string('versi_acuan', 60)->nullable()->after('tanggal_berakhir_acuan');
            }
        });

        Schema::table('aduan_hargas', function (Blueprint $table) {
            $table->integer('het_acuan')->nullable()->change();

            if (! Schema::hasColumn('aduan_hargas', 'satuan')) {
                $table->string('satuan', 20)->default('kg')->after('nama_komoditas');
            }
            if (! Schema::hasColumn('aduan_hargas', 'jenis_harga_acuan')) {
                $table->string('jenis_harga_acuan', 30)->nullable()->after('het_acuan');
            }
            if (! Schema::hasColumn('aduan_hargas', 'sumber_harga_acuan')) {
                $table->string('sumber_harga_acuan', 150)->nullable()->after('jenis_harga_acuan');
            }
            if (! Schema::hasColumn('aduan_hargas', 'dasar_regulasi_acuan')) {
                $table->string('dasar_regulasi_acuan', 150)->nullable()->after('sumber_harga_acuan');
            }
            if (! Schema::hasColumn('aduan_hargas', 'versi_acuan')) {
                $table->string('versi_acuan', 60)->nullable()->after('dasar_regulasi_acuan');
            }
            if (! Schema::hasColumn('aduan_hargas', 'status_acuan')) {
                $table->string('status_acuan', 30)->default('Tersedia')->after('versi_acuan');
            }
            if (! Schema::hasColumn('aduan_hargas', 'reported_at')) {
                $table->timestamp('reported_at')->nullable()->after('status_acuan');
            }
            if (! Schema::hasColumn('aduan_hargas', 'tracking_token_hash')) {
                $table->string('tracking_token_hash', 64)->nullable()->unique()->after('client_submission_id');
            }
            if (! Schema::hasColumn('aduan_hargas', 'payload_hash')) {
                $table->string('payload_hash', 64)->nullable()->index()->after('tracking_token_hash');
            }
            if (! Schema::hasColumn('aduan_hargas', 'foto_sha256')) {
                $table->string('foto_sha256', 64)->nullable()->after('nama_foto');
            }
        });
    }

    public function down(): void
    {
        Schema::table('aduan_hargas', function (Blueprint $table) {
            if (Schema::hasColumn('aduan_hargas', 'payload_hash')) {
                $table->dropIndex(['payload_hash']);
            }
            if (Schema::hasColumn('aduan_hargas', 'tracking_token_hash')) {
                $table->dropUnique(['tracking_token_hash']);
            }

            $columns = array_filter([
                'satuan',
                'jenis_harga_acuan',
                'sumber_harga_acuan',
                'dasar_regulasi_acuan',
                'versi_acuan',
                'status_acuan',
                'reported_at',
                'tracking_token_hash',
                'payload_hash',
                'foto_sha256',
            ], fn (string $col) => Schema::hasColumn('aduan_hargas', $col));

            if (! empty($columns)) {
                $table->dropColumn($columns);
            }
        });

        Schema::table('komoditas_hargas', function (Blueprint $table) {
            $columns = array_filter([
                'tanggal_berakhir_acuan',
                'versi_acuan',
            ], fn (string $col) => Schema::hasColumn('komoditas_hargas', $col));

            if (! empty($columns)) {
                $table->dropColumn($columns);
            }
        });
    }
};
