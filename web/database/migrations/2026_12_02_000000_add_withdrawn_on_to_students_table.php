<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * 退会を論理削除ではなく退会日で扱うため、students.withdrawn_on（最後に在籍する日）を足す。
 * NULL なら在籍中。この日の次の日から、出席記録・一覧と定員の数から外れる。
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->date('withdrawn_on')->nullable()->after('leave_until');
        });
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropColumn('withdrawn_on');
        });
    }
};
