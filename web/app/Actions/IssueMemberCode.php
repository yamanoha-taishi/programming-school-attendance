<?php

namespace App\Actions;

use App\Models\Guardian;
use App\Models\Staff;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * 会員番号を振る。保護者は0001〜4999、スタッフは5001〜9999。
 *
 * 削除した人も含めた一番大きい番号の次を振り、削除した人の番号は使い回さない
 * （昔の会員番号で、別の人のアカウントに入れてしまうのを防ぐため）。
 * 保護者とスタッフで範囲を分けているので、テーブルをまたいで番号が重なることはない。
 *
 * 同時に登録しても同じ番号にならないよう、この処理と保存は1つのトランザクションの中で呼ぶ。
 */
class IssueMemberCode
{
    /** @var array<class-string<Guardian|Staff>, array{int, int}> */
    private const RANGES = [
        Guardian::class => [1, 4999],
        Staff::class => [5001, 9999],
    ];

    /**
     * 会員番号を数字に直す SQL（PostgreSQL・SQLite のどちらでも動く）
     */
    private const AS_NUMBER = 'CAST(member_code AS INTEGER)';

    /**
     * @param  class-string<Guardian|Staff>  $modelClass
     */
    public function handle(string $modelClass): string
    {
        [$min, $max] = self::RANGES[$modelClass];
        $table = (new $modelClass)->getTable();

        // ほかの登録が終わるまで待つ（PostgreSQLのとき。テストのSQLiteは書き込みが1つずつなので要らない）。
        // 読むのは止めず、同じ表への書き込みだけを止める
        if (DB::getDriverName() === 'pgsql') {
            DB::statement("LOCK TABLE {$table} IN SHARE ROW EXCLUSIVE MODE");
        }

        // member_code は文字列なので、数字に直してから範囲で絞り、一番大きい番号をデータベースで取る。
        // 4桁の0埋めにそろっている前提には頼らない（文字列のまま比べると「15」が「0100」より大きくなるため）
        $current = $modelClass::withTrashed()
            ->whereRaw(self::AS_NUMBER.' between ? and ?', [$min, $max])
            ->max(DB::raw(self::AS_NUMBER));

        $next = $current === null ? $min : (int) $current + 1;

        if ($next > $max) {
            throw ValidationException::withMessages([
                'member_code' => '会員番号を使い切ったため、これ以上登録できません。',
            ]);
        }

        return str_pad((string) $next, 4, '0', STR_PAD_LEFT);
    }
}
