<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('aduan_hargas', function (Blueprint $table) {
            $table->foreignId('assigned_to')->nullable()->after('verified_by')->constrained('users')->nullOnDelete();
            $table->string('kategori_penyebab', 60)->nullable()->after('nama_komoditas');
            $table->text('catatan_investigasi')->nullable()->after('catatan_disposisi');
            $table->text('alasan_penolakan')->nullable()->after('catatan_investigasi');
            $table->text('ringkasan_publik')->nullable()->after('alasan_penolakan');
            $table->string('bukti_tindak_lanjut_path')->nullable()->after('ringkasan_publik');
            $table->string('bukti_tindak_lanjut_nama')->nullable()->after('bukti_tindak_lanjut_path');
            $table->timestamp('selesai_at')->nullable()->after('verified_at');
            $table->string('client_submission_id', 100)->nullable()->unique()->after('id');

            $table->index('kawasan');
            $table->index('wilayah');
            $table->index('status_verifikasi');
            $table->index('created_at');
        });

        Schema::create('aduan_status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('aduan_harga_id')->constrained('aduan_hargas')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('from_status', 40)->nullable();
            $table->string('to_status', 40);
            $table->text('catatan')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['aduan_harga_id', 'created_at']);
        });

        Schema::table('komoditas_hargas', function (Blueprint $table) {
            $table->string('jenis_harga_acuan', 30)->default('HET')->after('het_resmi');
            $table->string('sumber_harga', 150)->nullable()->after('nomor_sk_bapanas');
            $table->date('tanggal_berlaku_acuan')->nullable()->after('sumber_harga');
            $table->string('sumber_data', 40)->default('Manual Petugas')->after('tanggal_berlaku_acuan');

            $table->index('kawasan');
            $table->index('wilayah');
            $table->index('status_stok');
        });

        Schema::create('komoditas_harga_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('komoditas_harga_id')->constrained('komoditas_hargas')->cascadeOnDelete();
            $table->integer('harga_pasar');
            $table->integer('het_resmi');
            $table->string('jenis_harga_acuan', 30)->default('HET');
            $table->string('sumber_data', 40)->default('Manual Petugas');
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('catatan', 255)->nullable();
            $table->timestamp('recorded_at')->useCurrent();
            $table->timestamps();

            $table->index(['komoditas_harga_id', 'recorded_at']);
        });

        Schema::table('kapal_logistiks', function (Blueprint $table) {
            $table->string('sumber_data', 40)->default('Manual Petugas')->after('catatan');
            $table->timestamp('data_updated_at')->nullable()->after('sumber_data');

            $table->index('kawasan');
            $table->index('status_pelayaran');
        });

        Schema::create('penerimaan_pasokans', function (Blueprint $table) {
            $table->id();
            $table->foreignId('kapal_logistik_id')->nullable()->constrained('kapal_logistiks')->nullOnDelete();
            $table->foreignId('komoditas_harga_id')->constrained('komoditas_hargas')->cascadeOnDelete();
            $table->string('kawasan', 40);
            $table->string('wilayah', 100);
            $table->decimal('jumlah_ton', 8, 2);
            $table->string('nomor_referensi', 80)->unique();
            $table->foreignId('diterima_oleh')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('diterima_at')->useCurrent();
            $table->text('catatan')->nullable();
            $table->timestamps();

            $table->index(['kawasan', 'wilayah']);
            $table->index('diterima_at');
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('action', 80)->index();
            $table->string('subject_type', 80)->nullable();
            $table->unsignedBigInteger('subject_id')->nullable();
            $table->string('kawasan', 40)->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->json('metadata')->nullable();
            $table->timestamp('created_at')->useCurrent()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('penerimaan_pasokans');

        Schema::table('kapal_logistiks', function (Blueprint $table) {
            $table->dropIndex(['kawasan']);
            $table->dropIndex(['status_pelayaran']);
            $table->dropColumn(['sumber_data', 'data_updated_at']);
        });

        Schema::dropIfExists('komoditas_harga_histories');

        Schema::table('komoditas_hargas', function (Blueprint $table) {
            $table->dropIndex(['kawasan']);
            $table->dropIndex(['wilayah']);
            $table->dropIndex(['status_stok']);
            $table->dropColumn(['jenis_harga_acuan', 'sumber_harga', 'tanggal_berlaku_acuan', 'sumber_data']);
        });

        Schema::dropIfExists('aduan_status_histories');

        Schema::table('aduan_hargas', function (Blueprint $table) {
            $table->dropIndex(['kawasan']);
            $table->dropIndex(['wilayah']);
            $table->dropIndex(['status_verifikasi']);
            $table->dropIndex(['created_at']);
            $table->dropConstrainedForeignId('assigned_to');
            $table->dropColumn([
                'client_submission_id',
                'kategori_penyebab',
                'catatan_investigasi',
                'alasan_penolakan',
                'ringkasan_publik',
                'bukti_tindak_lanjut_path',
                'bukti_tindak_lanjut_nama',
                'selesai_at',
            ]);
        });
    }
};
