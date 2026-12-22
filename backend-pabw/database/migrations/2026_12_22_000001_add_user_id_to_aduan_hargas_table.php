<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('aduan_hargas', function (Blueprint $table) {
            $table->foreignId('user_id')->nullable()->after('id')->constrained('users')->nullOnDelete();
            $table->foreignId('komoditas_id')->nullable()->after('user_id')->constrained('komoditas_hargas')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('aduan_hargas', function (Blueprint $table) {
            $table->dropConstrainedForeignId('komoditas_id');
            $table->dropConstrainedForeignId('user_id');
        });
    }
};
