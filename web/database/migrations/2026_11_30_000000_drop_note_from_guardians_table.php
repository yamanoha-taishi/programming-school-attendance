<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * 保護者には特記事項を持たせないことにしたため、guardians.note を消す。
 * 気をつけることは、生徒の特記事項（students.note）に書く。
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('guardians', function (Blueprint $table) {
            $table->dropColumn('note');
        });
    }

    public function down(): void
    {
        Schema::table('guardians', function (Blueprint $table) {
            $table->text('note')->nullable()->after('password');
        });
    }
};
